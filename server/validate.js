const normalize = (value) => String(value ?? '').replace(/\s+/g, ' ').trim()

/**
 * Applies the model's summary directly. Fact-checking is intentionally disabled
 * at the user's request, so the model's wording is trusted here.
 *
 * The scope guard remains: only the summary can change. Experience, experience
 * bullets, projects, skills, education, certifications, contact fields,
 * headline, and template come from the local baseline unchanged.
 */
export function applyModelPlan({ baseline, candidate }) {
  const resume = structuredClone(baseline.optimizedResume)
  const warnings = []
  let summaryChanged = false
  let ignoredRewrites = 0

  if (typeof candidate?.summary === 'string') {
    const nextSummary = candidate.summary.trim()
    if (nextSummary) {
      summaryChanged = normalize(nextSummary) !== normalize(resume.summary)
      resume.summary = nextSummary
    }
  }

  if (Array.isArray(candidate?.bulletRewrites) && candidate.bulletRewrites.length > 0) {
    ignoredRewrites = candidate.bulletRewrites.length
    warnings.push(
      'Experience and project bullet rewrites were ignored; this agent only tailors the summary and skills.',
    )
  }

  return {
    resume,
    summaryChanged,
    acceptedRewrites: [],
    rejectedRewrites: [],
    warnings,
    ignoredRewrites,
  }
}
