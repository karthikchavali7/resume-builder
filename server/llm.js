const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504])
const JSON_MODE_STATUS = new Set([400, 422])
const RETRY_DELAYS_MS = [1_000, 3_000]

export class LLMError extends Error {
  constructor(message, { status = null, code = null, cause } = {}) {
    super(message, cause ? { cause } : undefined)
    this.name = 'LLMError'
    this.status = status
    this.code = code
  }
}

function abortError() {
  const error = new Error('The model request was cancelled.')
  error.name = 'AbortError'
  return error
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError())
      return
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      reject(abortError())
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

function endpointFor(baseUrl) {
  const trimmed = String(baseUrl ?? '').trim().replace(/\/+$/, '')
  return /\/chat\/completions$/i.test(trimmed) ? trimmed : `${trimmed}/chat/completions`
}

function redactSecret(value, secret) {
  const text = String(value ?? '')
  if (!secret) return text
  return text.split(String(secret)).join('[redacted]')
}

function sanitizeMessage(value, fallback) {
  const text = String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!text) return fallback
  return text.length > 260 ? `${text.slice(0, 257)}...` : text
}

function providerError(data, rawText, status, secret = '') {
  let message =
    data?.error?.message ??
    data?.error?.detail ??
    data?.message ??
    (typeof data?.error === 'string' ? data.error : '')
  if (!message) message = rawText
  return sanitizeMessage(
    redactSecret(message, secret),
    `The model endpoint returned HTTP ${status}.`,
  )
}

function extractContent(data) {
  const choice = data?.choices?.[0]
  const content = choice?.message?.content

  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === 'string' ? part : part?.text ?? ''))
      .join('')
      .trim()
  }
  if (typeof content === 'string') return content.trim()
  if (typeof choice?.text === 'string') return choice.text.trim()
  return ''
}

async function requestOnce({ llm, url, headers, body, signal }) {
  const controller = new AbortController()
  let timedOut = false
  const timeoutMs = llm.timeoutMs
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)
  const onAbort = () => controller.abort()
  if (signal) {
    if (signal.aborted) controller.abort()
    else signal.addEventListener('abort', onAbort, { once: true })
  }

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    })

    let rawText = ''
    try {
      rawText = await response.text()
    } catch {
      rawText = ''
    }

    let data = null
    try {
      data = rawText ? JSON.parse(rawText) : null
    } catch {
      data = null
    }

    if (!response.ok) {
      const safeRawText = redactSecret(rawText, llm.apiKey)
      throw new LLMError(
        providerError(data, safeRawText.slice(0, 2_000), response.status, llm.apiKey),
        {
          status: response.status,
          code: 'provider_error',
        },
      )
    }

    if (!data) {
      throw new LLMError('The model endpoint returned a non-JSON response.', {
        code: 'invalid_response',
      })
    }

    const content = extractContent(data)
    if (!content) {
      throw new LLMError('The model returned an empty message.', { code: 'empty_response' })
    }

    return {
      content,
      model: typeof data.model === 'string' ? data.model : llm.model,
      usage: data.usage && typeof data.usage === 'object' ? data.usage : null,
    }
  } catch (error) {
    if (error instanceof LLMError) throw error
    if (signal?.aborted) throw abortError()
    if (timedOut) {
      throw new LLMError(
        `The model request timed out after ${Math.round(timeoutMs / 1000)} seconds.`,
        { code: 'timeout' },
      )
    }
    throw new LLMError(
      `Could not reach the model endpoint${
        llm.baseUrlHost ? ` at ${llm.baseUrlHost}` : ''
      }.`,
      { code: 'network_error', cause: error },
    )
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }
}

/**
 * Calls an OpenAI-compatible /chat/completions endpoint.
 *
 * Retries up to twice on 429/5xx and retries once without response_format when a
 * provider rejects JSON mode. API keys are only used in the Authorization
 * header and never appear in returned errors.
 */
export async function requestChatCompletion({ llm, messages, signal }) {
  const url = endpointFor(llm.baseUrl)
  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'User-Agent': 'ResumeBuilder/0.1',
  }
  if (llm.apiKey) headers.Authorization = `Bearer ${llm.apiKey}`

  const body = {
    model: llm.model,
    messages,
    temperature: llm.temperature,
    max_tokens: llm.maxTokens,
    stream: false,
  }
  if (llm.jsonMode) body.response_format = { type: 'json_object' }

  try {
    return await requestOnce({ llm, url, headers, body, signal })
  } catch (error) {
    if (error?.name === 'AbortError') throw error

    const canRetryWithoutJsonMode =
      Boolean(body.response_format) &&
      JSON_MODE_STATUS.has(error?.status) &&
      /response[_-\s]?format|json[_\s-]?mode|json[_\s-]?object|json output|structured output/i.test(
        error?.message ?? '',
      )

    if (canRetryWithoutJsonMode) {
      const { response_format: _ignored, ...rest } = body
      return requestOnce({ llm, url, headers, body: rest, signal })
    }

    // Busy providers (Gemini "high demand" 503s, 429s) answer at once, so a
    // couple of spaced retries usually succeed. Timeouts are not retried.
    let lastError = error
    for (const delay of RETRY_DELAYS_MS) {
      if (!RETRYABLE_STATUS.has(lastError?.status) || signal?.aborted) break
      await sleep(delay, signal)
      try {
        return await requestOnce({ llm, url, headers, body, signal })
      } catch (retryError) {
        if (retryError?.name === 'AbortError') throw retryError
        lastError = retryError
      }
    }

    throw lastError
  }
}
