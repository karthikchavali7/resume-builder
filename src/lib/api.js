const HEALTH_TIMEOUT_MS = 2_500
const TAILOR_TIMEOUT_MS = 150_000

function makeTimedSignal(signal, timeoutMs) {
  const controller = new AbortController()
  let timedOut = false

  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)

  const forwardAbort = () => controller.abort()
  if (signal) {
    if (signal.aborted) controller.abort()
    else signal.addEventListener('abort', forwardAbort, { once: true })
  }

  return {
    signal: controller.signal,
    didTimeOut: () => timedOut,
    cleanup: () => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', forwardAbort)
    },
  }
}

async function readJson(response) {
  const text = await response.text()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

/**
 * Checks whether the optional server-side model proxy is running and configured.
 * A failed health check is not an error: the local agent is the fallback.
 */
export async function checkAgentBackend({ signal, timeoutMs = HEALTH_TIMEOUT_MS } = {}) {
  const request = makeTimedSignal(signal, timeoutMs)

  try {
    const response = await fetch('/api/health', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: request.signal,
    })
    const data = await readJson(response)
    const payload = data && typeof data === 'object' ? data : {}

    if (!response.ok) {
      return {
        reachable: false,
        configured: false,
        reason:
          payload.error ?? `The model backend health check returned HTTP ${response.status}.`,
      }
    }

    if (typeof payload.configured !== 'boolean' || payload.ok === false) {
      return {
        reachable: false,
        configured: false,
        reason: 'The model backend returned an invalid health response.',
      }
    }

    return { ...payload, reachable: true }
  } catch {
    return {
      reachable: false,
      configured: false,
      reason: request.didTimeOut()
        ? 'The model backend health check timed out.'
        : 'The model backend is not running.',
    }
  } finally {
    request.cleanup()
  }
}

/**
 * Sends the resume, optional job description, and mode to the server-side
 * proxy. `mode: 'resume'` improves ATS readability without a posting;
 * `mode: 'job'` runs the existing job-tailoring flow. The server always
 * returns a usable result or an HTTP error.
 */
export async function requestModelTailoring({
  mode = 'job',
  resume,
  jobDescription = '',
  templateId,
  includeUnsupportedSkills = false,
  includeExperienceAdditions = false,
  signal,
  timeoutMs = TAILOR_TIMEOUT_MS,
}) {
  const request = makeTimedSignal(signal, timeoutMs)

  try {
    const response = await fetch('/api/tailor', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        mode,
        resume,
        jobDescription,
        templateId,
        includeUnsupportedSkills: mode === 'job' && Boolean(includeUnsupportedSkills),
        includeExperienceAdditions:
          mode === 'job' && Boolean(includeExperienceAdditions),
      }),
      signal: request.signal,
    })

    const data = await readJson(response)
    if (!response.ok) {
      throw new Error(
        data?.error ?? `The optimization service returned HTTP ${response.status}.`,
      )
    }

    const resumeMode = data?.mode === 'resume' || mode === 'resume'
    if (
      !data ||
      typeof data !== 'object' ||
      !data.optimizedResume ||
      (!resumeMode && !data.plan) ||
      !data.summary ||
      !Array.isArray(data.changes) ||
      !Array.isArray(data.gaps)
    ) {
      throw new Error('The optimization service returned an invalid result.')
    }

    return data
  } catch (error) {
    if (request.didTimeOut()) {
      throw new Error('The model took too long to respond.')
    }
    if (error?.name === 'AbortError') throw error
    if (error instanceof Error && error.message) throw error
    throw new Error('Could not reach the model backend.')
  } finally {
    request.cleanup()
  }
}
