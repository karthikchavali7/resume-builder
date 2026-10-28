import { canonicalizeSkill, getResumeSections, termInText } from './jd.js'
import { uid } from './utils.js'

const GROUP_MATCHERS = {
  Languages: ['language', 'programming'],
  Frontend: ['front', 'framework'],
  Frameworks: ['framework', 'front'],
  Backend: ['backend', 'framework'],
  'Data & Storage': ['data', 'storage', 'database'],
  'Cloud & Infrastructure': ['cloud', 'infra'],
  DevOps: ['devops', 'infra', 'cloud', 'tool'],
  Testing: ['test', 'quality'],
  Security: ['security'],
  Architecture: ['architecture'],
  'AI & ML': ['ai', 'ml', 'machine'],
  Practices: ['practice', 'tool', 'delivery'],
  Leadership: ['leadership', 'practice'],
  Domain: ['domain', 'additional'],
}

const splitItems = (value) =>
  String(value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)

function allSkillItems(skills) {
  return (skills ?? [])
    .flatMap((group) => splitItems(group.items))
    .join(', ')
}

/**
 * Add validated skill terms to the most relevant existing group. Terms are
 * already backed by resume evidence; the caller validates them first.
 */
export function mergeSkillTerms(skills, terms) {
  let next = (skills ?? []).map((group) => ({ ...group }))
  const existingText = allSkillItems(next)
  const unique = []

  for (const raw of terms ?? []) {
    const value = canonicalizeSkill(raw)?.term ?? String(raw ?? '').trim()
    if (!value) continue
    if (
      termInText(value, existingText) ||
      unique.some((item) => item.toLowerCase() === value.toLowerCase())
    ) {
      continue
    }
    unique.push(value)
  }

  for (const value of unique.slice(0, 12)) {
    const entry = canonicalizeSkill(value)
    const category = entry?.category ?? 'Additional'
    const matchers = GROUP_MATCHERS[category] ?? ['additional']
    const target = next.find((group) => {
      const label = String(group.category ?? '').toLowerCase()
      return matchers.some((matcher) => label.includes(matcher))
    })

    if (target) {
      const items = splitItems(target.items)
      items.push(value)
      target.items = items.join(', ')
    } else {
      next.push({
        id: uid(),
        category: category === 'Additional' ? 'Additional' : category,
        items: value,
      })
    }
  }

  return next
}

function resumeEvidenceText(resume) {
  const sections = getResumeSections(resume)
  return [
    sections.title,
    sections.summary,
    sections.skills,
    sections.experience,
    sections.projects,
    sections.education,
    sections.certifications,
  ]
    .filter(Boolean)
    .join('\n')
}

/**
 * Keep only terms that are in the job plan's supported set AND appear somewhere
 * in the candidate's real resume. This blocks fabricated skill additions.
 */
export function validateSkillTerms(terms, plan, resume) {
  const supported = new Set((plan?.supported ?? []).map((entry) => entry.term.toLowerCase()))
  const text = resumeEvidenceText(resume)
  const out = []

  for (const raw of terms ?? []) {
    const entry = canonicalizeSkill(raw)
    const term = entry?.term ?? String(raw ?? '').trim()
    if (!term || (entry?.soft ?? false)) continue
    if (supported.size > 0 && !supported.has(term.toLowerCase())) continue
    if (!termInText(term, text)) continue
    if (!out.some((value) => value.toLowerCase() === term.toLowerCase())) out.push(term)
  }

  return out.slice(0, 12)
}

/**
 * Deterministic skill upgrades that are already supported by the posting and
 * already proven somewhere in the resume.
 */
export function buildSkillTerms(plan, resume) {
  const upgrades = (plan?.skillUpgrades ?? []).map((entry) => entry.term)
  return validateSkillTerms(upgrades, plan, resume)
}
