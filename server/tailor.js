import { analyzeResume } from '../src/lib/ats.js'
import { termInText } from '../src/lib/jd.js'
import { optimizeResumeForJob } from '../src/lib/optimize.js'
import { parseModelJson } from './json.js'
import { requestChatCompletion } from './llm.js'
import { buildMessages, MODEL_JD_CHARS } from './prompt.js'
import { applyModelPlan } from './validate.js'

const normalize = (value) => String(value ?? '').replace(/\s+/g, ' ').trim()

function shortError(error, secret = '') {
  let message = normalize(error?.message ?? 'Unknown model error')
  if (secret) message = message.split(secret).join('[redacted]')
  return message.length > 240 ? `${message.slice(0, 237)}...` : message
}

function localResult(
  baseline,
  { reason = null, warnings = [], attempted = false, configured = true } = {},
) {
  return {
    ...baseline,
    source: 'local',
    model: null,
    fallbackReason: reason,
    warnings,
    llm: {
      attempted,
      configured,
      reason: reason ?? null,
      rewritesApplied: 0,
      rewritesRejected: 0,
      summaryChanged: false,
    },
  }
}

function hasBullets(resume) {
  return [...(resume.experience ?? []), ...(resume.projects ?? [])].some(
    (item) => (item.bullets ?? []).some((bullet) => String(bullet ?? '').trim()),
  )
}

/**
 * Runs the deterministic agent first, then optionally asks a configured
 * OpenAI-compatible model to polish the summary and existing bullets. Every
 * model rewrite is fact-checked and the local result remains the fallback.
 */
export async function tailorResume({ resume, jobDescription, templateId, config, signal }) {
  let baseline
  try {
    baseline = optimizeResumeForJob({ resume, jobDescription, templateId })
  } catch (error) {
    if (error && typeof error === 'object' && !error.status) error.status = 400
    throw error
  }

  if (!config.llm.configured) {
    return localResult(baseline, { configured: false })
  }

  if (
    !normalize(baseline.optimizedResume.summary) &&
    !hasBullets(baseline.optimizedResume)
  ) {
    return localResult(baseline, {
      attempted: false,
      reason: 'There was no summary or bullet text for the model to rewrite, so the local result was used.',
    })
  }

  const messages = buildMessages({
    resume,
    baseline,
    jobDescription: baseline.jobDescription,
  })

  let response
  try {
    response = await requestChatCompletion({ llm: config.llm, messages, signal })
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    const reason = shortError(error, config.llm.apiKey)
    return localResult(baseline, {
      attempted: true,
      reason: `The model request failed: ${reason} The local agent was applied instead.`,
      warnings: [reason],
    })
  }

  let candidate
  try {
    candidate = parseModelJson(response.content)
  } catch (error) {
    return localResult(baseline, {
      attempted: true,
      reason: 'The model returned a response that was not valid JSON, so the local result was kept.',
      warnings: [shortError(error, config.llm.apiKey)],
    })
  }

  let applied
  try {
    applied = applyModelPlan({ baseline, originalResume: resume, candidate })
  } catch (error) {
    return localResult(baseline, {
      attempted: true,
      reason: 'The model response could not be validated, so the local result was kept.',
      warnings: [shortError(error, config.llm.apiKey)],
    })
  }

  if (!applied.summaryChanged && applied.acceptedRewrites.length === 0) {
    return localResult(baseline, {
      attempted: true,
      reason:
        applied.rejectedRewrites.length > 0
          ? 'The model proposed changes that failed the resume fact checks, so the local result was kept.'
          : 'The model returned no changes that improved the evidence-bound wording, so the local result was kept.',
      warnings: applied.warnings,
    })
  }

  const updatedResume = applied.resume
  const jd = baseline.jobDescription
  const after = analyzeResume(updatedResume, jd, baseline.templateId)
  const matchedSupported = after.keywords.terms.filter(
    (entry) => entry.supported && entry.matched,
  ).length

  if (after.score < baseline.scoreAfter) {
    return localResult(baseline, {
      attempted: true,
      reason: `The model wording reduced the local ATS score from ${baseline.scoreAfter} to ${after.score}, so the local version was kept.`,
      warnings: applied.warnings,
    })
  }

  if (matchedSupported < baseline.matchedSupported) {
    return localResult(baseline, {
      attempted: true,
      reason:
        'The model wording removed supported keyword evidence, so the local version was kept.',
      warnings: applied.warnings,
    })
  }

  const summaryBefore = String(resume.summary ?? '').trim()
  const summaryAfter = String(updatedResume.summary ?? '').trim()
  const finalSummaryChanged = normalize(summaryBefore) !== normalize(summaryAfter)
  const modelSummaryChanged = applied.summaryChanged

  const summaryAddedTerms = baseline.plan.keywords
    .filter(
      (entry) =>
        entry.supported &&
        termInText(entry.term, summaryAfter) &&
        !termInText(entry.term, summaryBefore),
    )
    .map((entry) => entry.term)
    .slice(0, 10)

  const changes = baseline.changes.filter((change) => change.id !== 'summary')
  if (finalSummaryChanged) {
    const summaryChange = {
      id: 'summary',
      label: 'Summary tailored',
      detail: modelSummaryChanged
        ? 'Model wording anchored to evidence already in your resume.'
        : 'Summary tailored with keywords already supported by your resume.',
    }
    const insertAt = changes.findIndex((change) =>
      ['skills', 'bullets', 'projects', 'template'].includes(change.id),
    )
    if (insertAt >= 0) changes.splice(insertAt, 0, summaryChange)
    else changes.push(summaryChange)
  }

  const acceptedCount = applied.acceptedRewrites.length
  if (acceptedCount > 0 || modelSummaryChanged) {
    let detail = 'Model wording tightened while preserving the original facts.'
    if (acceptedCount > 0 && modelSummaryChanged) {
      detail = `${acceptedCount} existing bullet${
        acceptedCount === 1 ? '' : 's'
      } and the summary rewritten without adding facts.`
    } else if (acceptedCount > 0) {
      detail = `${acceptedCount} existing bullet${
        acceptedCount === 1 ? '' : 's'
      } rewritten without adding numbers, tools, or achievements.`
    } else {
      detail = 'Summary wording tightened without adding facts.'
    }
    changes.push({
      id: 'model',
      label: 'Model-polished wording',
      detail,
    })
  }

  const notes = baseline.notes.filter(
    (note) => !finalSummaryChanged || !note.startsWith('The summary already covered'),
  )
  if (applied.rejectedRewrites.length > 0) {
    notes.push(
      `${applied.rejectedRewrites.length} model rewrite${
        applied.rejectedRewrites.length === 1 ? ' was' : 's were'
      } rejected by the fact checks; the local wording was kept for those.`,
    )
  }
  notes.push(
    'Model output was checked for new numbers, unsupported tools, names, credentials, and gap keywords before applying.',
  )
  notes.push(
    'Only the summary and existing bullets were eligible for rewriting; structured contact fields (name, email, phone, location, links) were omitted from the model prompt.',
  )
  if (baseline.jobDescription.length > MODEL_JD_CHARS) {
    notes.push(
      `The model saw the first ${MODEL_JD_CHARS.toLocaleString()} characters of the posting; the local analysis used the full text.`,
    )
  }

  return {
    ...baseline,
    optimizedResume: updatedResume,
    after,
    summary: {
      before: summaryBefore,
      after: summaryAfter,
      addedTerms: summaryAddedTerms,
      changed: finalSummaryChanged,
    },
    scoreAfter: after.score,
    delta: after.score - baseline.scoreBefore,
    coverage: {
      matched: after.keywords.terms.filter((entry) => entry.matched).length,
      total: after.keywords.terms.length,
      weighted: after.keywords.weightedRate ?? 0,
      backed: after.keywords.backed ?? 0,
    },
    matchedSupported,
    changes,
    notes,
    source: 'llm',
    model: response.model || config.llm.model,
    fallbackReason: null,
    warnings: applied.warnings,
    llm: {
      attempted: true,
      configured: true,
      reason: null,
      model: response.model || config.llm.model,
      rewritesApplied: acceptedCount,
      rewritesRejected: applied.rejectedRewrites.length,
      summaryChanged: modelSummaryChanged,
    },
  }
}
