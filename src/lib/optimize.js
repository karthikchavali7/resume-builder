import { analyzeResume } from './ats.js'
import { buildJobPlan, canonicalizeSkill, termInText } from './jd.js'
import { buildSkillTerms, mergeSkillTerms } from './tailor.js'

const MAX_SUMMARY_WORDS = 110
const MAX_SUMMARY_TERMS = 7
const MAX_SKILL_ADDITIONS = 12

// Common nouns read better lowercase inside the summary sentence. Product
// names, languages, and acronyms (Kubernetes, TypeScript, AWS, REST APIs, Go)
// are intentionally not in this list.
const LOWERCASE_IN_PROSE = new Set([
  'Accessibility',
  'Agile delivery',
  'Communication',
  'Data modeling',
  'Data pipelines',
  'Distributed systems',
  'Event-driven architecture',
  'Integration testing',
  'Leadership',
  'Mentoring',
  'Microservices',
  'Observability',
  'Performance',
  'Reliability',
  'Scalability',
  'Security',
  'System design',
  'Testing',
  'Unit testing',
])

function proseTerm(term) {
  return LOWERCASE_IN_PROSE.has(term) ? term.charAt(0).toLowerCase() + term.slice(1) : term
}

const ROLE_NOUNS = [
  'engineer',
  'developer',
  'programmer',
  'sre',
  'architect',
  'manager',
  'scientist',
  'analyst',
  'consultant',
  'specialist',
  'administrator',
  'director',
  'designer',
]

const ENGINEERING_NOUNS = new Set(['engineer', 'developer', 'programmer', 'sre'])

const DOMAIN_RULES = [
  { tag: 'frontend', re: /\b(front[\s-]?end|ui|ux)\b/i },
  { tag: 'backend', re: /\b(back[\s-]?end|server[\s-]?side|api)\b/i },
  { tag: 'fullstack', re: /\bfull[\s-]?stack\b/i },
  { tag: 'data', re: /\b(data|analytics|etl|warehouse|bi)\b/i },
  { tag: 'ml', re: /\b(machine learning|ml|ai|artificial intelligence)\b/i },
  { tag: 'mobile', re: /\b(mobile|ios|android)\b/i },
  { tag: 'devops', re: /\b(devops|sre|site reliability|infrastructure|platform)\b/i },
  { tag: 'security', re: /\b(security|cyber|appsec)\b/i },
  { tag: 'cloud', re: /\bcloud\b/i },
  { tag: 'qa', re: /\b(qa|quality|test automation)\b/i },
  { tag: 'embedded', re: /\b(embedded|firmware)\b/i },
  { tag: 'game', re: /\b(game|graphics)\b/i },
]

const SENIORITY_RULES = [
  { re: /\b(vp|vice president)\b/i, rank: 7 },
  { re: /\b(director|head)\b/i, rank: 6 },
  { re: /\bprincipal\b/i, rank: 5 },
  { re: /\b(staff|manager)\b/i, rank: 4 },
  { re: /\blead\b/i, rank: 3.5 },
  { re: /\b(senior|sr\.?)\b/i, rank: 3 },
  { re: /\b(junior|jr\.?|entry|associate|intern)\b/i, rank: 1 },
]

const STRONG_STARTS = new Set(
  `led built designed developed shipped launched created implemented architected improved
  reduced increased optimized automated migrated delivered owned drove mentored managed scaled
  streamlined introduced established cut grew spearheaded collaborated partnered maintained
  refactored deployed integrated analyzed researched prototyped tested secured accelerated
  eliminated consolidated modernized orchestrated championed directed engineered founded
  generated negotiated prioritized produced rebuilt resolved restructured saved simplified
  transformed upgraded validated`.split(/\s+/),
)

const words = (text) => String(text ?? '').trim().split(/\s+/).filter(Boolean)
const wordCount = (text) => words(text).length
const normalize = (text) => String(text ?? '').replace(/\s+/g, ' ').trim()
const normalizeTitle = (text) => normalize(text).toLowerCase()
const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const splitItems = (value) =>
  String(value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)

function joinList(items) {
  const list = items.filter(Boolean)
  if (list.length === 0) return ''
  if (list.length === 1) return list[0]
  if (list.length === 2) return `${list[0]} and ${list[1]}`
  return `${list.slice(0, -1).join(', ')}, and ${list[list.length - 1]}`
}

function splitSentences(text) {
  return String(text ?? '')
    .replace(/([.!?])\s+/g, '$1\n')
    .split('\n')
    .map((sentence) => sentence.trim())
    .filter(Boolean)
}

function sanitizeTargetTitle(value) {
  let title = normalize(value).replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim()

  const dashed = title.match(/^(.+?)\s*[—–|-]\s*(.+)$/)
  if (dashed) {
    const head = dashed[1].trim()
    const tail = dashed[2].trim()
    const headWords = words(head)
    if (
      /\b(engineer|developer|programmer|sre|architect|manager|scientist|analyst|designer|lead)\b/i.test(
        head,
      ) &&
      headWords.length >= 2 &&
      words(tail).length <= 5
    ) {
      title = head
    }
  }

  return title
    .replace(/\s+at\s+[A-Z].*$/, '')
    .replace(/[.,;:!?]+$/, '')
    .trim()
    .slice(0, 80)
}

function seniorityRank(title) {
  for (const rule of SENIORITY_RULES) {
    if (rule.re.test(title)) return rule.rank
  }
  return 2
}

function domainTags(title) {
  return DOMAIN_RULES.filter((rule) => rule.re.test(title)).map((rule) => rule.tag)
}

function roleNoun(title) {
  const lower = normalizeTitle(title)
  return ROLE_NOUNS.find((noun) => new RegExp(`\\b${noun}\\b`, 'i').test(lower)) ?? ''
}

function domainsCompatible(currentTags, targetTags) {
  if (!targetTags.length) return true
  if (!currentTags.length) return false
  if (
    currentTags.includes('fullstack') &&
    (targetTags.includes('frontend') || targetTags.includes('backend'))
  ) {
    return true
  }
  if (
    targetTags.includes('fullstack') &&
    (currentTags.includes('frontend') || currentTags.includes('backend'))
  ) {
    return true
  }
  return targetTags.some((tag) => currentTags.includes(tag))
}

/**
 * Adopt the exact target title only when it does not overstate seniority or
 * change the candidate's specialization. These are the rules job seekers are
 * told to follow: mirror the posting's title, but never claim a role you did
 * not hold.
 */
function chooseHeadline(resume, plan) {
  const current = normalize(resume.personal?.title)
  const target = sanitizeTargetTitle(plan.title)

  if (!target) {
    return {
      title: current,
      changed: false,
      kept: true,
      reason: 'No target title was detected in the posting.',
    }
  }

  if (!current) {
    return {
      title: target,
      changed: true,
      kept: false,
      reason: 'Your headline was empty, so the target title was filled in.',
    }
  }

  if (normalizeTitle(current) === normalizeTitle(target)) {
    return {
      title: target,
      changed: target !== current,
      kept: true,
      reason: 'Your headline already matches the target title.',
    }
  }

  const currentNoun = roleNoun(current)
  const targetNoun = roleNoun(target)
  const sameFamily =
    currentNoun === targetNoun ||
    (ENGINEERING_NOUNS.has(currentNoun) && ENGINEERING_NOUNS.has(targetNoun))

  if (currentNoun && targetNoun && !sameFamily) {
    return {
      title: current,
      changed: false,
      kept: true,
      reason: `Kept “${current}”: “${target}” is a different role family.`,
    }
  }

  const currentRank = seniorityRank(current)
  const targetRank = seniorityRank(target)
  if (targetRank > currentRank + 0.25) {
    return {
      title: current,
      changed: false,
      kept: true,
      reason: `Kept “${current}”: “${target}” is a level above your current title.`,
    }
  }

  const currentTags = domainTags(current)
  const targetTags = domainTags(target)
  if (!domainsCompatible(currentTags, targetTags)) {
    return {
      title: current,
      changed: false,
      kept: true,
      reason: `Kept “${current}”: “${target}” changes your specialization.`,
    }
  }

  return {
    title: target,
    changed: true,
    kept: false,
    reason:
      targetRank < currentRank
        ? `Aligned to “${target}” (a broader or more junior wording, so no overstatement).`
        : `Aligned to the posting’s exact title: “${target}”.`,
  }
}

function estimatePlacement(entry) {
  const found = new Set(entry.foundIn ?? [])
  let placement = 0
  if (found.has('headline')) placement = Math.max(placement, 0.7)
  if (found.has('summary')) placement = Math.max(placement, 0.82)
  if (found.has('skills')) placement = Math.max(placement, 0.64)
  if (found.has('projects')) placement = Math.max(placement, 0.9)
  if (found.has('experience')) placement = Math.max(placement, 0.96)
  if (found.has('education') || found.has('certifications')) {
    placement = Math.max(placement, 0.42)
  }

  const corroborating =
    (found.has('skills') &&
      (found.has('experience') || found.has('projects') || found.has('summary'))) ||
    (found.has('summary') && found.has('experience'))
  if (corroborating) placement = Math.min(1.12, placement + 0.04)
  return placement
}

function summaryPlacementGain(entry) {
  const current = estimatePlacement(entry)
  const withSummary = entry.inSkills ? 0.86 : 0.82
  return Math.max(0, withSummary - current)
}

/**
 * Rank terms by the actual score gain a summary mention would create. A term
 * already backed by quantified work history gains nothing from being repeated
 * in the summary; a skills-only term gains a lot. This avoids keyword stuffing.
 */
function rankSummaryTerms(plan, base, { emptySummary = false } = {}) {
  return plan.keywords
    .filter((entry) => entry.supported && !termInText(entry.term, base))
    .map((entry) => {
      const gain = emptySummary ? 1 : summaryPlacementGain(entry)
      return {
        term: entry.term,
        soft: Boolean(entry.soft),
        weight: entry.weight,
        gain,
        score: entry.weight * gain,
      }
    })
    .filter((entry) => entry.gain > 0)
    .sort((a, b) => b.score - a.score || b.weight - a.weight || a.term.localeCompare(b.term))
}

function sentenceScore(sentence, plan) {
  let score = /\d/.test(sentence) ? 1.2 : 0
  for (const entry of plan.supported) {
    if (termInText(entry.term, sentence)) score += entry.weight * 0.4
  }
  score -= Math.max(0, wordCount(sentence) - 32) * 0.02
  return score
}

function pickSentences(text, count, plan) {
  const sentences = splitSentences(text)
  if (sentences.length <= count) return sentences.join(' ')
  const ranked = sentences
    .map((sentence, index) => ({ sentence, index, score: sentenceScore(sentence, plan) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, count)
    .sort((a, b) => a.index - b.index)
  return ranked.map((entry) => entry.sentence).join(' ')
}

function relevanceScore(text, plan) {
  let score = 0
  for (const entry of plan.supported) {
    if (termInText(entry.term, text)) score += entry.weight
  }
  if (/\d/.test(text)) score += 0.35
  const first = words(text)[0]?.toLowerCase().replace(/[^a-z]/g, '') ?? ''
  if (STRONG_STARTS.has(first) || /ed$/.test(first)) score += 0.15
  if (wordCount(text) > 32) score -= 0.1
  return score
}

function bestBullet(resume, plan) {
  const bullets = []
  ;(resume.experience ?? []).forEach((role, roleIndex) => {
    ;(role.bullets ?? []).forEach((bullet, index) => {
      const text = String(bullet ?? '').trim()
      if (text) {
        bullets.push({
          text,
          order: roleIndex * 100 + index,
          score: relevanceScore(text, plan) + (/\d/.test(text) ? 0.4 : 0),
        })
      }
    })
  })
  bullets.sort((a, b) => b.score - a.score || a.order - b.order)
  return bullets[0]?.text ?? ''
}

function appendSummaryClause(base, terms) {
  if (!terms.length) return base
  const clause = `${terms.length === 1 ? 'Core strength' : 'Core strengths'}: ${joinList(
    terms.map((entry) => proseTerm(entry.term)),
  )}.`
  const trimmed = base.trim()
  if (!trimmed) return clause
  return `${trimmed}${/[.!?]$/.test(trimmed) ? ' ' : '. '}${clause}`
}

function buildSummary(resume, plan, headline, originalResume) {
  const original = String(resume.summary ?? '').trim()
  const originalTitle = normalize(originalResume.personal?.title)

  const restoreTitle = (text) => {
    if (!headline.changed || !originalTitle || wordCount(originalTitle) < 2) return text
    return text.replace(new RegExp(escapeRegex(originalTitle), 'i'), headline.title)
  }

  if (!original) {
    const leadTitle = headline.title || normalize(resume.personal?.title) || 'Software engineer'
    const leadTerms = rankSummaryTerms(plan, '', { emptySummary: true })
      .filter((entry) => !entry.soft)
      .slice(0, 6)
    let summary = leadTerms.length
      ? `${leadTitle} experienced in ${joinList(leadTerms.map((entry) => proseTerm(entry.term)))}.`
      : `${leadTitle}.`
    const impact = bestBullet(resume, plan)
    if (impact && wordCount(summary) + wordCount(impact) <= 75) {
      summary = `${summary} ${impact}`
    }
    return {
      summary,
      changed: summary !== original,
      addedTerms: leadTerms.map((entry) => entry.term),
    }
  }

  const ranked = rankSummaryTerms(plan, original)
  if (!ranked.length) {
    const summary = restoreTitle(original)
    return {
      summary,
      changed: summary !== original,
      addedTerms: [],
    }
  }

  const bases = []
  const full = restoreTitle(original)
  if (wordCount(full) <= 85) bases.push(full)
  bases.push(restoreTitle(pickSentences(original, 2, plan)))
  bases.push(restoreTitle(pickSentences(original, 1, plan)))

  for (const base of bases.filter(Boolean)) {
    const candidates = rankSummaryTerms(plan, base)
    const chosen = []
    for (const candidate of candidates) {
      if (chosen.length >= MAX_SUMMARY_TERMS) break
      const next = appendSummaryClause(base, [...chosen, candidate])
      if (wordCount(next) <= MAX_SUMMARY_WORDS) chosen.push(candidate)
      if (wordCount(appendSummaryClause(base, chosen)) > MAX_SUMMARY_WORDS) break
    }

    if (chosen.length >= 2) {
      const summary = appendSummaryClause(base, chosen)
      return {
        summary,
        changed: summary !== original,
        addedTerms: chosen.map((entry) => entry.term),
      }
    }
  }

  return {
    summary: full,
    changed: full !== original,
    addedTerms: [],
  }
}

function reorderBullets(bullets, plan) {
  const entries = (bullets ?? [])
    .map((bullet, index) => ({ text: String(bullet ?? '').trim(), index }))
    .filter((entry) => entry.text)
    .map((entry) => ({ ...entry, score: relevanceScore(entry.text, plan) }))

  if (entries.length < 2) {
    return { bullets: entries.map((entry) => entry.text), moved: 0 }
  }

  const sorted = [...entries].sort((a, b) => b.score - a.score || a.index - b.index)
  const moved = sorted.filter((entry, index) => entry.index !== index).length
  return { bullets: sorted.map((entry) => entry.text), moved }
}

function reorderExperience(experience, plan) {
  let moved = 0
  const next = (experience ?? []).map((role) => {
    const result = reorderBullets(role.bullets, plan)
    moved += result.moved
    return { ...role, bullets: result.bullets }
  })
  return { experience: next, moved }
}

function reorderProjects(projects, plan) {
  const entries = (projects ?? []).map((project, index) => ({
    project,
    index,
    score: relevanceScore(
      [project.name, project.tech, ...(project.bullets ?? [])].filter(Boolean).join(' '),
      plan,
    ),
  }))
  const sorted = [...entries].sort((a, b) => b.score - a.score || a.index - b.index)
  let bulletMoves = 0
  const next = sorted.map(({ project }) => {
    const result = reorderBullets(project.bullets, plan)
    bulletMoves += result.moved
    return { ...project, bullets: result.bullets }
  })
  return {
    projects: next,
    moved: sorted.filter((entry, index) => entry.index !== index).length,
    bulletMoves,
  }
}

function itemWeight(item, plan) {
  let best = 0
  for (const entry of plan.keywords) {
    if (termInText(entry.term, item)) best = Math.max(best, entry.weight)
  }
  return best
}

function reorderSkillGroup(group, plan) {
  const items = splitItems(group.items)
  if (items.length < 2) return { group, moved: 0 }
  const entries = items.map((item, index) => ({
    item,
    index,
    weight: itemWeight(item, plan),
  }))
  const sorted = [...entries].sort((a, b) => b.weight - a.weight || a.index - b.index)
  return {
    group: { ...group, items: sorted.map((entry) => entry.item).join(', ') },
    moved: sorted.filter((entry, index) => entry.index !== index).length,
  }
}

function upgradeSkills(skills, plan, resume, includeUnsupportedSkills = false) {
  const existingTerms = (skills ?? []).flatMap((group) => splitItems(group.items))
  const existing = existingTerms.join(', ')
  const existingSet = new Set(existingTerms.map((term) => term.toLowerCase()))
  const supported = buildSkillTerms(plan, resume).filter(
    (term) => !termInText(term, existing),
  )
  const unsupported = includeUnsupportedSkills
    ? (plan.gaps ?? [])
        .filter((entry) => !entry.soft)
        .map((entry) => canonicalizeSkill(entry.term)?.term ?? entry.term)
        .filter(
          (term) =>
            !termInText(term, existing) &&
            !supported.some((value) => value.toLowerCase() === term.toLowerCase()),
        )
    : []
  const upgrades = [...unsupported, ...supported].slice(0, MAX_SKILL_ADDITIONS)
  const merged = upgrades.length ? mergeSkillTerms(skills, upgrades) : skills ?? []

  let moved = 0
  const next = merged.map((group) => {
    const result = reorderSkillGroup(group, plan)
    moved += result.moved
    return result.group
  })

  const added = next
    .flatMap((group) => splitItems(group.items))
    .filter((term) => !existingSet.has(term.toLowerCase()))
  const addedSet = new Set(added.map((term) => term.toLowerCase()))
  const unsupportedAdded = unsupported.filter((term) =>
    addedSet.has(term.toLowerCase()),
  )

  return { skills: next, added, unsupportedAdded, reordered: moved }
}

/**
 * ATS-only optimization that does not require a job description. The local
 * pass only fills a missing summary from existing resume evidence; the model
 * path can also rewrite existing experience bullets without changing their
 * count or adding facts.
 */
export function optimizeResumeForAts({ resume, templateId }) {
  const before = analyzeResume(resume, '', templateId)
  const optimizedResume = { ...resume }
  const originalSummary = String(resume.summary ?? '').trim()
  let summaryChanged = false

  if (!originalSummary) {
    const title =
      normalize(resume.personal?.title) || normalize(resume.experience?.[0]?.role)
    const skills = []
    const seen = new Set()
    for (const group of resume.skills ?? []) {
      for (const raw of splitItems(group.items)) {
        const key = raw.toLowerCase()
        if (seen.has(key)) continue
        seen.add(key)
        skills.push(raw)
      }
    }
    const bullets = (resume.experience ?? [])
      .flatMap((role) => role.bullets ?? [])
      .map((bullet) => normalize(bullet))
      .filter(Boolean)
    const impact = bullets.find((bullet) => /\d/.test(bullet)) ?? bullets[0] ?? ''

    if (title && (skills.length > 0 || bullets.length > 0)) {
      let summary = skills.length
        ? `${title} with experience in ${joinList(skills.slice(0, 6))}.`
        : `${title} with experience delivering software projects.`
      if (impact && wordCount(summary) + wordCount(impact) <= 75) {
        summary = `${summary} ${impact}`
      }
      if (summary !== originalSummary) {
        optimizedResume.summary = summary
        summaryChanged = true
      }
    }
  }

  const after = analyzeResume(optimizedResume, '', templateId)
  const changes = []
  if (summaryChanged) {
    changes.push({
      id: 'summary',
      label: 'Summary added',
      detail: 'Built from your existing title, skills, and experience.',
    })
  }

  const notes = [
    'No job description was used. This pass only improves ATS readability from facts already in your resume.',
  ]
  if (!summaryChanged) {
    notes.push(
      'The local pass found no safe automatic changes. Connect a model backend to rewrite the existing summary and experience bullets.',
    )
  }
  notes.push(
    'Existing jobs, bullets, skills, projects, education, certifications, contact details, headline, and template were left untouched.',
  )

  return {
    mode: 'resume',
    optimizedResume,
    templateId,
    previousTemplateId: templateId,
    jobDescription: '',
    plan: null,
    before,
    after,
    summary: {
      before: originalSummary,
      after: String(optimizedResume.summary ?? '').trim(),
      addedTerms: [],
      changed: summaryChanged,
    },
    changes,
    notes,
    bulletsRewritten: 0,
    bulletChanges: [],
    skillsAdded: [],
    unsupportedSkillsAdded: [],
    gaps: [],
    gapDetails: [],
    priorityGaps: [],
    supportedTotal: 0,
    matchedSupported: 0,
    coverage: {
      matched: 0,
      total: 0,
      weighted: 0,
      backed: 0,
    },
    scoreBefore: before.score,
    scoreAfter: after.score,
    delta: after.score - before.score,
    includeExperienceAdditions: false,
  }
}

/**
 * Tailor the resume to a job description. By default the local agent uses
 * only evidence already present in the resume. When includeUnsupportedSkills
 * is enabled, missing non-soft job requirements are also added to Skills and
 * flagged for review.
 *
 * Scope is deliberately narrow: only the summary and skills are replaced.
 * Personal details, headline, experience (including bullets), projects,
 * education, certifications, custom sections, section order, and template are
 * preserved byte-for-byte.
 */
export function optimizeResumeForJob({
  resume,
  jobDescription,
  templateId,
  includeUnsupportedSkills = false,
  includeExperienceAdditions = false,
}) {
  const jd = String(jobDescription ?? '').trim()
  if (wordCount(jd) < 15) {
    throw new Error(
      'Paste a fuller job description — at least a few requirements and responsibilities.',
    )
  }

  const plan = buildJobPlan(jd, resume)
  if (!plan.keywords.length) {
    throw new Error(
      'Could not detect job requirements. Paste the full posting, including qualifications and responsibilities.',
    )
  }

  const before = analyzeResume(resume, jd, templateId)
  const summaryResult = buildSummary(
    resume,
    plan,
    { title: normalize(resume.personal?.title), changed: false },
    resume,
  )
  const skillResult = upgradeSkills(resume.skills, plan, resume, includeUnsupportedSkills)

  const optimizedResume = {
    ...resume,
    summary: summaryResult.summary,
    skills: skillResult.skills,
  }

  const after = analyzeResume(optimizedResume, jd, templateId)
  const optimizedSkillsText = (optimizedResume.skills ?? [])
    .flatMap((group) => splitItems(group.items))
    .join(', ')
  const gapRank = { critical: 0, high: 1, medium: 2, lower: 3 }
  const gapDetails = plan.gaps
    .filter((entry) => !termInText(entry.term, optimizedSkillsText))
    .map((entry) => {
      const importance = entry.importance ?? 'lower'
      return {
        term: entry.term,
        importance,
        soft: Boolean(entry.soft),
        priority: !entry.soft && ['critical', 'high'].includes(importance),
      }
    })
    .sort(
      (a, b) =>
        Number(b.priority) - Number(a.priority) ||
        (gapRank[a.importance] ?? 4) - (gapRank[b.importance] ?? 4) ||
        a.term.localeCompare(b.term),
    )
  const gaps = gapDetails.map((entry) => entry.term)
  const priorityGaps = gapDetails.filter((entry) => entry.priority).map((entry) => entry.term)
  const supportedTotal = plan.keywords.filter((entry) => entry.supported).length
  const matchedSupported = after.keywords.terms.filter(
    (entry) => entry.supported && entry.matched,
  ).length

  const changes = []
  if (summaryResult.changed) {
    changes.push({
      id: 'summary',
      label: 'Summary tailored',
      detail: summaryResult.addedTerms.length
        ? `Added ${summaryResult.addedTerms.length} already-proven keyword${
            summaryResult.addedTerms.length === 1 ? '' : 's'
          }.`
        : 'Tightened for this posting.',
    })
  }
  if (skillResult.added.length) {
    changes.push({
      id: 'skills',
      label: `${skillResult.added.length} skill${
        skillResult.added.length === 1 ? '' : 's'
      } added${
        skillResult.unsupportedAdded.length
          ? ` · ${skillResult.unsupportedAdded.length} without resume evidence`
          : ''
      }`,
      detail: skillResult.added.join(', '),
    })
  } else if (skillResult.reordered) {
    changes.push({
      id: 'skills',
      label: 'Skills reordered',
      detail: 'The most relevant existing skills now appear first.',
    })
  }

  const notes = []
  if (!summaryResult.changed) {
    notes.push('The summary already covered the strongest supported keywords.')
  }
  if (skillResult.added.length === 0) {
    notes.push('No skills were added; every supported skill was already listed.')
  }
  if (skillResult.unsupportedAdded.length) {
    notes.push(
      `${skillResult.unsupportedAdded.length} job requirement${
        skillResult.unsupportedAdded.length === 1 ? ' was' : 's were'
      } added to Skills without resume evidence. Review them before exporting.`,
    )
  }
  notes.push(
    'Only the summary and skills were changed. Experience, experience bullets, projects, education, certifications, headline, contact details, and the template were left untouched.',
  )

  return {
    mode: 'job',
    optimizedResume,
    templateId,
    previousTemplateId: templateId,
    jobDescription: jd,
    plan,
    before,
    after,
    summary: {
      before: String(resume.summary ?? '').trim(),
      after: summaryResult.summary,
      addedTerms: summaryResult.addedTerms,
      changed: summaryResult.changed,
    },
    skillsAdded: skillResult.added,
    unsupportedSkillsAdded: skillResult.unsupportedAdded,
    gaps,
    gapDetails,
    priorityGaps,
    supportedTotal,
    matchedSupported,
    changes,
    notes,
    templateChanged: false,
    includeExperienceAdditions: Boolean(includeExperienceAdditions),
    coverage: {
      matched: after.keywords.terms.filter((entry) => entry.matched).length,
      total: after.keywords.terms.length,
      weighted: after.keywords.weightedRate ?? 0,
      backed: after.keywords.backed ?? 0,
    },
    scoreBefore: before.score,
    scoreAfter: after.score,
    delta: after.score - before.score,
  }
}
