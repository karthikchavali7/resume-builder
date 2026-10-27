import { SKILL_TAXONOMY, canonicalizeSkill, termInText } from '../src/lib/jd.js'

const MAX_REWRITES = 12
const MAX_BULLET_CHARS = 400
const MIN_SUMMARY_WORDS = 16
const MAX_SUMMARY_WORDS = 120
const MIN_BULLET_WORDS = 5
const MAX_BULLET_WORDS = 40

const SUPPLEMENTAL_TECH = [
  'JMeter',
  'LoadRunner',
  'Gatling',
  'BlazeMeter',
  'NeoLoad',
  'Locust',
  'k6',
  'AppDynamics',
  'Dynatrace',
  'New Relic',
  'Splunk',
  'Kibana',
  'Logstash',
  'Postman',
  'SoapUI',
  'TestNG',
  'JUnit',
  'PyTest',
  'Cucumber',
  'Appium',
  'Selenium Grid',
  'AWS Lambda',
  'Azure DevOps',
  'Google Cloud',
]

const COMMON_CAPITALIZED = new Set(
  `a an the this that these those i me my we our you your he she it they them
  and but or if then when where while with without from into over under across
  senior staff principal lead junior mid entry associate chief head director
  software backend frontend full stack full-stack platform infrastructure cloud
  data machine learning product engineering engineer developer development
  technical technology systems system solutions services service application
  applications web mobile distributed scalable reliable secure performance
  scalability reliability security quality testing automation observability
  architecture design api apis rest graphql microservices event-driven
  led built designed developed delivered shipped launched created implemented
  architected improved reduced increased optimized automated migrated modernized
  spearheaded owned drove managed mentored scaled streamlined transformed
  refactored consolidated established introduced maintained produced rebuilt
  resolved saved simplified upgraded validated championed directed engineered
  generated negotiated prioritized tested secured analyzed researched prototyped
  collaborated partnered focused experienced proven strong deep
  extensive seasoned accomplished adept passionate dynamic innovative strategic
  collaborative cross-functional cross functional results-driven results driven
  detail-oriented detail oriented highly hands-on hands on end-to-end end to end
  data-driven data driven customer-focused customer focused cloud-native
  cloud native high-performing high performing high-quality high quality
  fast-paced fast paced self-starter self starter remote hybrid onsite global former current
  versatile motivated curious adaptable pragmatic efficient effective impactful measurable
  practical organized meticulous thorough rigorous well-rounded results-oriented goal-oriented
  user-focused quality-driven customer-obsessed product-minded business-minded mission-driven
  impact-focused outcome-focused growth-minded fast-learning self-driven self-motivated
  team-oriented full-cycle back-end front-end leader leadership management officer
  administrator programmer project program account sales enterprise network test
  executive operating financial vice president business information science computer
  mathematics physics economics finance marketing law medicine nursing education
  university college school institute academy polytechnic degree master bachelor
  doctor doctorate inc llc corp corporation company ltd co gmbh plc`.split(/\s+/),
)

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const normalize = (value) => String(value ?? '').replace(/\s+/g, ' ').trim()

const lower = (value) => normalize(value).toLowerCase()

const wordCount = (value) => normalize(value).split(/\s+/).filter(Boolean).length

const evidenceKey = (value) =>
  lower(value)
    .replace(/[^a-z0-9+#.%/ ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

function collectEvidenceText(resume) {
  const parts = [
    resume?.summary,
    ...(resume?.experience ?? []).flatMap((role) => [
      role.role,
      role.company,
      role.location,
      role.start,
      role.end,
      ...(role.bullets ?? []),
    ]),
    ...(resume?.projects ?? []).flatMap((project) => [
      project.name,
      project.tech,
      project.link,
      ...(project.bullets ?? []),
    ]),
    ...(resume?.skills ?? []).flatMap((group) => [group.category, group.items]),
    ...(resume?.education ?? []).flatMap((item) => [
      item.degree,
      item.school,
      item.location,
      item.start,
      item.end,
      item.details,
    ]),
    ...(resume?.certifications ?? []).flatMap((item) => [
      item.name,
      item.issuer,
      item.year,
      item.link,
    ]),
    ...(resume?.customSections ?? []).flatMap((section) => [
      section.title,
      ...(section.items ?? []),
    ]),
  ]

  return parts.map(normalize).filter(Boolean).join('\n')
}

function numberSet(value) {
  const found = new Set()
  for (const match of String(value ?? '').matchAll(/\d[\d,]*(?:\.\d+)?/g)) {
    const parsed = Number(match[0].replace(/,/g, ''))
    found.add(Number.isFinite(parsed) ? String(parsed) : match[0].replace(/,/g, ''))
  }
  return found
}

function hasNewNumbers(after, before) {
  const allowed = numberSet(before)
  for (const number of numberSet(after)) {
    if (!allowed.has(number)) return number
  }
  return null
}

function hasMissingNumbers(after, before) {
  const present = numberSet(after)
  for (const number of numberSet(before)) {
    if (!present.has(number)) return number
  }
  return null
}

function containsToken(term, text) {
  const body = escapeRegex(String(term).toLowerCase()).replace(/\s+/g, '\\s+')
  return new RegExp(`(^|[^a-z0-9])${body}s?([^a-z0-9]|$)`, 'i').test(String(text ?? ''))
}

function taxonomyTermsIn(text) {
  const found = new Set()
  for (const entry of SKILL_TAXONOMY) {
    if (termInText(entry.term, text)) found.add(entry.term)
  }
  for (const term of SUPPLEMENTAL_TECH) {
    if (containsToken(term, text)) found.add(term)
  }
  return found
}

function firstNewTechnology(after, originalText) {
  const original = taxonomyTermsIn(originalText)
  for (const term of taxonomyTermsIn(after)) {
    if (!original.has(term)) return term
  }
  return null
}

function firstGapTerm(after, gaps) {
  for (const entry of gaps ?? []) {
    if (entry?.term && termInText(entry.term, after)) return entry.term
  }
  return null
}

function unknownAcronym(after, originalText) {
  const original = String(originalText ?? '')
  for (const match of String(after ?? '').matchAll(/\b[A-Z][A-Za-z0-9.+#/-]*\b/g)) {
    const token = match[0]
    if (token.length < 2) continue
    if (COMMON_CAPITALIZED.has(token.toLowerCase())) continue

    const letters = token.replace(/[^A-Za-z0-9]/g, '')
    const capitals = (token.match(/[A-Z]/g) ?? []).length
    const looksLikeAcronym =
      (letters.length >= 2 && letters === letters.toUpperCase()) ||
      /\d/.test(token) ||
      capitals >= 2
    if (!looksLikeAcronym) continue

    if (containsToken(token, original)) continue
    if (taxonomySupportsToken(token, original)) continue
    return token
  }
  return null
}

function isSentenceStart(text, index) {
  for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
    if (/\s/.test(text[cursor])) continue
    return /[.!?]/.test(text[cursor])
  }
  return true
}

function taxonomySupportsToken(token, originalText) {
  const canonical = canonicalizeSkill(token)
  if (canonical && termInText(canonical.term, originalText)) return true

  const needle = token.toLowerCase()
  for (const entry of SKILL_TAXONOMY) {
    const parts = [entry.term, ...(entry.aliases ?? [])]
    const appearsInName = parts.some((part) =>
      String(part)
        .toLowerCase()
        .split(/[^a-z0-9+#.]+/)
        .includes(needle),
    )
    if (appearsInName && termInText(entry.term, originalText)) return true
  }
  return false
}

const SENTENCE_START_ROLE_WORDS = new Set(
  `engineer engineering developer development manager management architect architecture
  scientist analyst consultant specialist director lead sre programmer graduate student
  alumni software backend frontend platform data cloud security mobile computer systems
  devops product technical staff principal senior junior head chief officer administrator
  university college school institute academy polytechnic degree master bachelor doctor
  doctorate business information science mathematics physics economics finance marketing
  law medicine nursing education project program account sales enterprise network test
  executive operating financial vice president`.split(/\s+/),
)

function firstUnknownProperNoun(text, originalText) {
  const source = String(text ?? '')

  for (const match of source.matchAll(/\b[A-Z][A-Za-z0-9.+#/-]*\b/g)) {
    const token = match[0]
    if (token.length < 2) continue
    if (COMMON_CAPITALIZED.has(token.toLowerCase())) continue
    if (containsToken(token, originalText)) continue
    if (taxonomySupportsToken(token, originalText)) continue

    if (isSentenceStart(source, match.index)) {
      const nextWord = source
        .slice(match.index + token.length)
        .match(/^\s+([A-Za-z][A-Za-z0-9.+#/-]*)/)?.[1]
        ?.toLowerCase()
      if (!nextWord || !SENTENCE_START_ROLE_WORDS.has(nextWord)) continue
    }

    return token
  }

  return null
}

const hasBachelorDegree = (text) =>
  /\bbachelors?\b|\bb\s*\.?\s*[sa]\b/i.test(text)

const hasMasterDegree = (text) =>
  /\bmasters?\b|\bm\s*\.?\s*[sa]\b/i.test(text)

const hasDoctorDegree = (text) =>
  /\bdoctor(?:ate|al)?s?\b|\bp\s*\.?\s*h\s*\.?\s*d\b/i.test(text)

const hasMba = (text) =>
  /\bmba\b|\bm\s*\.?\s*b\s*\.?\s*a\b|master of business administration/i.test(text)

const hasDegreeWord = (text) =>
  /\bdegrees?\b|\bbachelors?\b|\bmasters?\b|\bdoctor(?:ate|al)?s?\b|\bassociates?\b/i.test(
    text,
  )

function firstUnsupportedCredential(after, originalEvidenceText, originalResume) {
  const text = lower(after)
  const source = lower(originalEvidenceText)
  const hasCertification = (originalResume?.certifications ?? []).some((item) =>
    Boolean(normalize(item?.name)),
  )
  const hasDegree = (originalResume?.education ?? []).some((item) => {
    const degree = normalize(item?.degree)
    return (
      Boolean(degree) &&
      (hasDegreeWord(degree) ||
        hasBachelorDegree(degree) ||
        hasMasterDegree(degree) ||
        hasDoctorDegree(degree) ||
        hasMba(degree))
    )
  })

  if (/\b(certified|certification|certificate)\b/.test(text)) {
    if (
      !hasCertification &&
      !/\b(certified|certification|certificate)\b/.test(source)
    ) {
      return 'a certification'
    }
  }

  if (/\bdegrees?\b/.test(text)) {
    if (
      !hasDegree &&
      !hasDegreeWord(source) &&
      !hasBachelorDegree(source) &&
      !hasMasterDegree(source) &&
      !hasDoctorDegree(source) &&
      !hasMba(source)
    ) {
      return 'a degree'
    }
  }

  if (
    /\bbachelors?\b/.test(text) &&
    !(/\bbachelors?\b/.test(source) || hasBachelorDegree(source))
  ) {
    return 'a bachelor’s degree'
  }

  if (
    /\bmasters?\b/.test(text) &&
    !(/\bmasters?\b/.test(source) || hasMasterDegree(source) || hasMba(source))
  ) {
    return 'a master’s degree'
  }

  if (/\bmba\b/.test(text) && !(/\bmba\b/.test(source) || hasMba(source))) {
    return 'an MBA'
  }

  if (
    /\bdoctor(?:ate|al)?s?\b/.test(text) &&
    !(/\bdoctor(?:ate|al)?s?\b/.test(source) || hasDoctorDegree(source))
  ) {
    return 'a doctorate'
  }

  if (/\bph\.?\s?d\b/.test(text) && !hasDoctorDegree(source)) {
    return 'a PhD'
  }

  return null
}

function hasPlaceholder(value) {
  return /\[[^\]]*\]|\{[^}]*\}|\bTODO\b|\bTBD\b|\bN\/A\b/i.test(value)
}

function evidenceIsValid(phrases, originalEvidenceKey) {
  if (!Array.isArray(phrases) || phrases.length === 0) {
    return { ok: false, reason: 'the summary had no evidence phrase' }
  }

  for (const phrase of phrases) {
    const key = evidenceKey(phrase)
    if (key.length < 8) {
      return { ok: false, reason: 'an evidence phrase was too short to verify' }
    }
    if (!originalEvidenceKey.includes(key)) {
      return { ok: false, reason: 'an evidence phrase was not found in the original resume' }
    }
  }

  return { ok: true }
}

function validateSummary({
  candidate,
  baseline,
  originalResume,
  originalEvidenceText,
  originalEvidenceKey,
  gaps,
}) {
  const value = normalize(candidate?.summary)
  const baselineSummary = normalize(baseline.optimizedResume.summary)

  if (!value) return { ok: false, reason: 'the summary was empty' }
  if (value === baselineSummary) return { ok: true, text: value, changed: false }
  if (value.length > 900) return { ok: false, reason: 'the summary was too long' }
  if (hasPlaceholder(value)) return { ok: false, reason: 'the summary contained a placeholder' }

  const words = wordCount(value)
  if (words < MIN_SUMMARY_WORDS || words > MAX_SUMMARY_WORDS) {
    return { ok: false, reason: `the summary had ${words} words` }
  }

  const newNumber = hasNewNumbers(value, originalEvidenceText)
  if (newNumber) return { ok: false, reason: `the summary introduced the number ${newNumber}` }

  const newTech = firstNewTechnology(value, originalEvidenceText)
  if (newTech) return { ok: false, reason: `the summary introduced the unsupported tool ${newTech}` }

  const gap = firstGapTerm(value, gaps)
  if (gap) return { ok: false, reason: `the summary claimed the unsupported gap ${gap}` }

  const acronym = unknownAcronym(value, originalEvidenceText)
  if (acronym) return { ok: false, reason: `the summary introduced the unsupported term ${acronym}` }

  const properNoun = firstUnknownProperNoun(value, originalEvidenceText)
  if (properNoun) {
    return { ok: false, reason: `the summary introduced the unsupported name ${properNoun}` }
  }

  const credential = firstUnsupportedCredential(value, originalEvidenceText, originalResume)
  if (credential) {
    return { ok: false, reason: `the summary claimed ${credential} without resume evidence` }
  }

  const evidence = evidenceIsValid(candidate?.evidence, originalEvidenceKey)
  if (!evidence.ok) return evidence

  return { ok: true, text: value, changed: true }
}

function findBulletIndex(bullets, rewrite) {
  const before = evidenceKey(rewrite?.before)
  if (!before) return null

  const claimedIndex = Number(rewrite?.index)
  if (
    Number.isInteger(claimedIndex) &&
    claimedIndex >= 0 &&
    claimedIndex < bullets.length &&
    evidenceKey(bullets[claimedIndex]) === before
  ) {
    return claimedIndex
  }

  const matches = []
  bullets.forEach((bullet, index) => {
    if (evidenceKey(bullet) === before) matches.push(index)
  })
  return matches.length === 1 ? matches[0] : null
}

function validateBullet({
  bullet,
  originalResume,
  originalEvidenceText,
  originalEvidenceKey,
  gaps,
}) {
  const after = normalize(bullet?.after)
  if (!after) return { ok: false, reason: 'the rewrite was empty' }
  if (after.length > MAX_BULLET_CHARS) {
    return { ok: false, reason: 'the rewrite was too long' }
  }
  if (hasPlaceholder(after)) {
    return { ok: false, reason: 'the rewrite contained a placeholder' }
  }

  const words = wordCount(after)
  if (words < MIN_BULLET_WORDS || words > MAX_BULLET_WORDS) {
    return { ok: false, reason: `the rewrite had ${words} words` }
  }

  const newNumber = hasNewNumbers(after, bullet?.before)
  if (newNumber) {
    return { ok: false, reason: `the rewrite introduced the number ${newNumber}` }
  }

  const missingNumber = hasMissingNumbers(after, bullet?.before)
  if (missingNumber) {
    return { ok: false, reason: `the rewrite removed the original number ${missingNumber}` }
  }

  const newTech = firstNewTechnology(after, originalEvidenceText)
  if (newTech) {
    return { ok: false, reason: `the rewrite introduced the unsupported tool ${newTech}` }
  }

  const gap = firstGapTerm(after, gaps)
  if (gap) return { ok: false, reason: `the rewrite claimed the unsupported gap ${gap}` }

  const acronym = unknownAcronym(after, originalEvidenceText)
  if (acronym) return { ok: false, reason: `the rewrite introduced the unsupported term ${acronym}` }

  const properNoun = firstUnknownProperNoun(after, originalEvidenceText)
  if (properNoun) {
    return { ok: false, reason: `the rewrite introduced the unsupported name ${properNoun}` }
  }

  const credential = firstUnsupportedCredential(after, originalEvidenceText, originalResume)
  if (credential) {
    return { ok: false, reason: `the rewrite claimed ${credential} without resume evidence` }
  }

  if (bullet?.evidence) {
    const key = evidenceKey(bullet.evidence)
    if (key.length < 8 || !originalEvidenceKey.includes(key)) {
      return { ok: false, reason: 'the bullet evidence phrase was not found in the original resume' }
    }
  }

  return { ok: true, text: after }
}

/**
 * Applies only model rewrites that survive fact checks. The model cannot add
 * bullets, roles, companies, dates, skills, education, or certifications.
 */
export function applyModelPlan({ baseline, originalResume, candidate }) {
  const resume = structuredClone(baseline.optimizedResume)
  const originalEvidenceText = collectEvidenceText(originalResume)
  const originalEvidenceKey = evidenceKey(originalEvidenceText)
  const gaps = baseline.plan?.gaps ?? []

  const acceptedRewrites = []
  const rejectedRewrites = []
  const warnings = []
  const seen = new Set()

  let summaryChanged = false
  if (typeof candidate?.summary === 'string') {
    const result = validateSummary({
      candidate: {
        summary: candidate.summary,
        evidence: candidate.summaryEvidence,
      },
      baseline,
      originalResume,
      originalEvidenceText,
      originalEvidenceKey,
      gaps,
    })
    if (result.ok) {
      resume.summary = result.text
      summaryChanged = result.changed
    } else if (normalize(candidate.summary) !== normalize(resume.summary)) {
      rejectedRewrites.push({ section: 'summary', reason: result.reason })
      warnings.push(`Summary rewrite skipped: ${result.reason}.`)
    }
  }

  const rawRewrites = Array.isArray(candidate?.bulletRewrites)
    ? candidate.bulletRewrites.slice(0, 24)
    : []

  for (const rewrite of rawRewrites) {
    if (acceptedRewrites.length >= MAX_REWRITES) break

    const section =
      rewrite?.section === 'experience'
        ? 'experience'
        : rewrite?.section === 'projects'
          ? 'projects'
          : null
    if (!section) {
      rejectedRewrites.push({ section: rewrite?.section ?? 'unknown', reason: 'unknown section' })
      continue
    }

    const id = typeof rewrite.id === 'string' ? rewrite.id : ''
    const list = section === 'experience' ? resume.experience ?? [] : resume.projects ?? []
    const item = list.find((entry) => entry.id === id)
    if (!item) {
      rejectedRewrites.push({ section, reason: 'unknown item id' })
      continue
    }

    const bullets = Array.isArray(item.bullets) ? item.bullets : []
    const index = findBulletIndex(bullets, rewrite)
    if (index === null) {
      rejectedRewrites.push({ section, reason: 'the before text did not match an existing bullet' })
      continue
    }

    const key = `${section}:${id}:${index}`
    if (seen.has(key)) continue

    const before = normalize(bullets[index])
    const after = normalize(rewrite.after)
    if (!after || lower(before) === lower(after)) continue

    const checked = validateBullet({
      bullet: { before, after, evidence: rewrite.evidence },
      originalResume,
      originalEvidenceText,
      originalEvidenceKey,
      gaps,
    })

    if (!checked.ok) {
      rejectedRewrites.push({ section, id, index, reason: checked.reason })
      warnings.push(
        `${section === 'experience' ? 'Experience' : 'Project'} bullet ${index + 1} skipped: ${
          checked.reason
        }.`,
      )
      continue
    }

    seen.add(key)
    item.bullets[index] = checked.text
    acceptedRewrites.push({
      section,
      id,
      index,
      before,
      after: checked.text,
    })
  }

  return {
    resume,
    summaryChanged,
    acceptedRewrites,
    rejectedRewrites,
    warnings,
  }
}
