const normalize = (value) => String(value ?? '').replace(/\s+/g, ' ').trim()

const MAX_EXPERIENCE_ADDITIONS = 3
const MAX_BULLET_CHARS = 280

/**
 * Applies the model's summary directly. Fact-checking is intentionally disabled
 * at the user's request, so the model's wording is trusted here.
 *
 * The scope guard remains: only the summary and append-only experience lines
 * can change. Existing experience bullets, projects, skills, education,
 * certifications, contact fields, headline, and template come from the local
 * baseline unchanged.
 */
export function applyModelPlan({ baseline, candidate }) {
  const resume = structuredClone(baseline.optimizedResume)
  const warnings = []
  let summaryChanged = false
  let experienceChanged = false
  let ignoredRewrites = 0
  let ignoredExperienceAdditions = 0
  const addedExperienceBullets = []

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
      'Existing experience and project bullet rewrites were ignored; existing bullets are immutable.',
    )
  }

  const experienceAdditions = Array.isArray(candidate?.experienceAdditions)
    ? candidate.experienceAdditions
    : []
  const canAddExperience =
    baseline.includeExperienceAdditions === true &&
    Array.isArray(resume.experience) &&
    resume.experience.length > 0

  if (experienceAdditions.length > 0 && !canAddExperience) {
    ignoredExperienceAdditions = experienceAdditions.length
    warnings.push(
      'Experience additions were ignored because experience additions were not enabled.',
    )
  } else if (canAddExperience) {
    const targetRole = resume.experience[0]
    const existing = new Set(
      (targetRole.bullets ?? []).map((bullet) => normalize(bullet).toLowerCase()),
    )
    const nextBullets = []

    for (const entry of experienceAdditions) {
      if (addedExperienceBullets.length >= MAX_EXPERIENCE_ADDITIONS) break
      if (!entry || typeof entry !== 'object') {
        ignoredExperienceAdditions += 1
        continue
      }
      if (entry.roleId && entry.roleId !== targetRole.id) {
        ignoredExperienceAdditions += 1
        warnings.push('Experience additions for a non-current role were ignored.')
        continue
      }

      const bullets = Array.isArray(entry.bullets) ? entry.bullets : []
      for (const raw of bullets) {
        if (addedExperienceBullets.length >= MAX_EXPERIENCE_ADDITIONS) break
        if (typeof raw !== 'string') {
          ignoredExperienceAdditions += 1
          continue
        }
        const bullet = normalize(raw)
        const key = bullet.toLowerCase()
        if (!bullet || bullet.length > MAX_BULLET_CHARS || existing.has(key)) {
          ignoredExperienceAdditions += 1
          continue
        }
        existing.add(key)
        nextBullets.push(bullet)
        addedExperienceBullets.push(bullet)
      }
    }

    if (nextBullets.length > 0) {
      targetRole.bullets = [...(targetRole.bullets ?? []), ...nextBullets]
      experienceChanged = true
    }
  }

  return {
    resume,
    summaryChanged,
    experienceChanged,
    addedExperienceBullets,
    experienceRoleId: resume.experience?.[0]?.id ?? null,
    acceptedRewrites: [],
    rejectedRewrites: [],
    warnings,
    ignoredRewrites,
    ignoredExperienceAdditions,
  }
}
