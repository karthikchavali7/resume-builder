import { analyzeResume } from '../src/lib/ats.js'
import { termInText } from '../src/lib/jd.js'
import { optimizeResumeForAts, optimizeResumeForJob } from '../src/lib/optimize.js'
import { parseModelJson } from './json.js'
import { requestChatCompletion } from './llm.js'
import { buildMessages, buildResumeMessages, MODEL_JD_CHARS } from './prompt.js'
import { applyModelPlan, applyResumePlan } from './validate.js'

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

function formatTermList(terms) {
  if (terms.length <= 1) return terms[0] ?? ''
  if (terms.length === 2) return `${terms[0]} and ${terms[1]}`
  return `${terms.slice(0, -1).join(', ')}, and ${terms.at(-1)}`
}

/**
 * The model often refuses to name target tools that are missing from the
 * original experience. When the user explicitly enables experience additions,
 * guarantee that the highest-priority unmatched target terms appear in at
 * least one appended line. This is additive only; existing bullets are never
 * edited, and the model's first two additions are kept.
 */
function ensureTargetExperienceLine({ baseline, applied }) {
  if (!baseline.includeExperienceAdditions) return applied

  const role = applied.resume.experience?.[0]
  if (!role) return applied

  const experienceText = (baseline.optimizedResume.experience ?? [])
    .flatMap((entry) => entry.bullets ?? [])
    .join(' ')
  const targetTerms = (baseline.plan?.keywords ?? [])
    .filter(
      (entry) =>
        !entry.soft &&
        !termInText(entry.term, experienceText) &&
        !(Array.isArray(entry.foundIn) && entry.foundIn.includes('experience')),
    )
    .slice(0, 3)
    .map((entry) => entry.term)
  if (targetTerms.length === 0) return applied

  const additionsText = applied.addedExperienceBullets.join(' ')
  const present = targetTerms.filter((term) => termInText(term, additionsText))
  if (present.length >= Math.min(2, targetTerms.length)) return applied

  const missing = targetTerms.filter((term) => !present.includes(term))
  if (missing.length === 0) return applied

  const line = `Delivered production work aligned with ${formatTermList(
    missing,
  )} requirements.`
  if ((role.bullets ?? []).some((bullet) => normalize(bullet) === normalize(line))) {
    return applied
  }

  // Keep the strongest model additions and stay within the three-line cap.
  while (applied.addedExperienceBullets.length >= 3) {
    applied.addedExperienceBullets.pop()
    role.bullets = (role.bullets ?? []).slice(0, -1)
  }

  role.bullets = [...(role.bullets ?? []), line]
  applied.addedExperienceBullets.push(line)
  applied.experienceChanged = true
  applied.fallbackExperienceAdded = true
  return applied
}

async function optimizeResumeOnly({ resume, templateId, config, signal }) {
  let baseline
  try {
    baseline = optimizeResumeForAts({ resume, templateId })
  } catch (error) {
    if (error && typeof error === 'object' && !error.status) error.status = 400
    throw error
  }

  if (!config.llm.configured) {
    return localResult(baseline, { configured: false })
  }

  const messages = buildResumeMessages({
    resume,
    analysis: baseline.before,
  })

  let response
  try {
    response = await requestChatCompletion({ llm: config.llm, messages, signal })
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    const reason = shortError(error, config.llm.apiKey)
    return localResult(baseline, {
      attempted: true,
      reason: `The model request failed: ${reason} The local pass was applied instead.`,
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
    applied = applyResumePlan({ baseline, candidate })
  } catch (error) {
    return localResult(baseline, {
      attempted: true,
      reason: 'The model response could not be validated, so the local result was kept.',
      warnings: [shortError(error, config.llm.apiKey)],
    })
  }

  if (!applied.summaryChanged && applied.bulletsRewritten === 0) {
    return localResult(baseline, {
      attempted: true,
      reason:
        'The model returned no usable resume-only changes, so the local result was kept.',
      warnings: applied.warnings,
    })
  }

  const updatedResume = applied.resume
  const after = analyzeResume(updatedResume, '', templateId)
  if (after.score < baseline.scoreAfter) {
    return localResult(baseline, {
      attempted: true,
      reason: `The model wording reduced the local ATS score from ${baseline.scoreAfter} to ${after.score}, so the local version was kept.`,
      warnings: applied.warnings,
    })
  }

  const summaryBefore = String(resume.summary ?? '').trim()
  const summaryAfter = String(updatedResume.summary ?? '').trim()
  const finalSummaryChanged = normalize(summaryBefore) !== normalize(summaryAfter)

  const changes = []
  if (finalSummaryChanged) {
    changes.push({
      id: 'summary',
      label: applied.summaryChanged
        ? baseline.summary.changed
          ? 'Summary strengthened'
          : 'Summary rewritten'
        : 'Summary added',
      detail: applied.summaryChanged
        ? baseline.summary.changed
          ? 'Built from existing facts, then tightened for ATS readability.'
          : 'Tightened for ATS readability without adding facts.'
        : 'Built from the title, skills, and experience already in your resume.',
    })
  }
  if (applied.bulletsRewritten > 0) {
    changes.push({
      id: 'bullets',
      label: `${applied.bulletsRewritten} experience bullet${
        applied.bulletsRewritten === 1 ? '' : 's'
      } improved`,
      detail: 'Rewritten in place for stronger action verbs and clearer ATS-readable impact.',
    })
  }

  const notes = [
    'No job description was used. Only the existing summary and experience bullets were rewritten; the model was instructed not to add new facts.',
  ]
  if (applied.bulletsRewritten > 0) {
    notes.push(
      `${applied.bulletsRewritten} existing bullet${
        applied.bulletsRewritten === 1 ? ' was' : 's were'
      } rewritten in place. Review the wording before exporting.`,
    )
  }
  notes.push(
    'Employers, roles, bullet counts and order, projects, skills, education, certifications, contact details, headline, and template were left untouched.',
  )

  return {
    ...baseline,
    optimizedResume: updatedResume,
    after,
    summary: {
      before: summaryBefore,
      after: summaryAfter,
      addedTerms: [],
      changed: finalSummaryChanged,
    },
    changes,
    notes,
    bulletsRewritten: applied.bulletsRewritten,
    bulletChanges: applied.bulletChanges,
    scoreAfter: after.score,
    delta: after.score - baseline.scoreBefore,
    source: 'llm',
    model: response.model || config.llm.model,
    fallbackReason: null,
    warnings: applied.warnings,
    llm: {
      attempted: true,
      configured: true,
      reason: null,
      model: response.model || config.llm.model,
      summaryChanged: applied.summaryChanged,
      bulletsRewritten: applied.bulletsRewritten,
      rewritesRejected: applied.ignoredRewrites,
    },
  }
}

/**
 * Runs the deterministic agent first, then optionally asks a configured
 * OpenAI-compatible model to polish the summary and append job-aligned
 * experience lines when enabled. Model output is applied directly; the local
 * result remains the fallback for failures. Existing experience bullets,
 * projects, certifications, and layout are never changed.
 *
 * `mode: 'resume'` is the separate no-job-description path. It improves ATS
 * readability from the resume alone and may rewrite existing bullets in place,
 * but never adds roles, bullets, skills, or facts.
 */
export async function tailorResume({
  mode = 'job',
  resume,
  jobDescription,
  templateId,
  includeUnsupportedSkills = false,
  includeExperienceAdditions = false,
  config,
  signal,
}) {
  if (mode === 'resume') {
    return optimizeResumeOnly({ resume, templateId, config, signal })
  }

  let baseline
  try {
    baseline = optimizeResumeForJob({
      resume,
      jobDescription,
      templateId,
      includeUnsupportedSkills,
      includeExperienceAdditions,
    })
  } catch (error) {
    if (error && typeof error === 'object' && !error.status) error.status = 400
    throw error
  }

  if (!config.llm.configured) {
    return localResult(baseline, { configured: false })
  }

  if (!normalize(baseline.optimizedResume.summary)) {
    return localResult(baseline, {
      attempted: false,
      reason: 'There was no summary text for the model to rewrite, so the local result was used.',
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
    applied = ensureTargetExperienceLine({ baseline, applied })
  } catch (error) {
    return localResult(baseline, {
      attempted: true,
      reason: 'The model response could not be validated, so the local result was kept.',
      warnings: [shortError(error, config.llm.apiKey)],
    })
  }

  if (!applied.summaryChanged && !applied.experienceChanged) {
    return localResult(baseline, {
      attempted: true,
      reason:
        'The model returned no usable summary or experience changes, so the local result was kept.',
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
        ? 'Model-polished summary.'
        : 'Summary tailored with keywords already supported by your resume.',
    }
    const insertAt = changes.findIndex((change) => change.id === 'skills')
    if (insertAt >= 0) changes.splice(insertAt, 0, summaryChange)
    else changes.push(summaryChange)
  }

  if (modelSummaryChanged) {
    changes.push({
      id: 'model',
      label: 'Model-polished summary',
      detail: 'Summary wording tightened without changing existing content.',
    })
  }

  if (applied.experienceChanged) {
    const role = updatedResume.experience?.[0]
    const roleLabel = [role?.role, role?.company].filter(Boolean).join(' at ')
    const experienceChange = {
      id: 'experience',
      label: `${applied.addedExperienceBullets.length} experience line${
        applied.addedExperienceBullets.length === 1 ? '' : 's'
      } added`,
      detail: roleLabel
        ? `Appended to ${roleLabel}. Existing bullets stayed unchanged.`
        : 'Appended to your most recent role. Existing bullets stayed unchanged.',
    }
    const insertAt = changes.findIndex((change) => change.id === 'skills')
    if (insertAt >= 0) changes.splice(insertAt, 0, experienceChange)
    else changes.push(experienceChange)
  }

  const notes = baseline.notes.filter(
    (note) =>
      (!finalSummaryChanged || !note.startsWith('The summary already covered')) &&
      (!(finalSummaryChanged || applied.experienceChanged) ||
        !note.startsWith('Only the summary and skills were changed')),
  )
  if (applied.ignoredRewrites > 0) {
    notes.push(
      `${applied.ignoredRewrites} existing bullet rewrite${
        applied.ignoredRewrites === 1 ? ' was' : 's were'
      } ignored because existing bullets are immutable.`,
    )
  }
  if (applied.ignoredExperienceAdditions > 0) {
    notes.push(
      `${applied.ignoredExperienceAdditions} invalid or duplicate experience addition${
        applied.ignoredExperienceAdditions === 1 ? ' was' : 's were'
      } ignored.`,
    )
  }
  if (applied.experienceChanged) {
    notes.push(
      'New experience lines were appended without independent verification. Review them before exporting; existing bullets were not edited.',
    )
  }
  if (applied.fallbackExperienceAdded) {
    notes.push(
      'One appended line was generated directly from the posting’s highest-priority unmatched requirements so those terms appear in experience.',
    )
  }
  notes.push(
    applied.experienceChanged
      ? 'The summary and new experience lines were model-edited. Skills were updated locally for this posting; existing bullets, projects, education, certifications, headline, contact fields, and template were left untouched.'
      : 'Only the summary was model-edited. Skills were updated locally for this posting; experience, bullets, projects, education, certifications, headline, contact fields, and template were left untouched.',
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
    experienceAdded: applied.addedExperienceBullets,
    experienceRoleId: applied.experienceRoleId,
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
      rewritesApplied: 0,
      rewritesRejected: 0,
      summaryChanged: modelSummaryChanged,
      experienceAdditions: applied.addedExperienceBullets.length,
      fallbackExperienceLine: applied.fallbackExperienceAdded === true,
    },
  }
}
