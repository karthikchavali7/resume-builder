import { getTemplate, isAtsSafeTemplate } from './templates.js'
import { STOPWORDS, buildJobPlan, termInText } from './jd.js'

const ACTION_VERBS = new Set(
  `led built designed developed shipped launched created implemented architected improved
  reduced increased optimized automated migrated delivered owned drove mentored managed scaled
  streamlined introduced established cut grew spearheaded collaborated partnered maintained
  refactored deployed integrated analyzed researched prototyped tested secured accelerated
  eliminated consolidated modernized orchestrated championed directed engineered founded
  generated negotiated prioritized produced rebuilt resolved restructured saved simplified
  transformed upgraded validated`.split(/\s+/),
)

const WEAK_STARTS = [
  /^responsible for\b/i,
  /^worked on\b/i,
  /^helped( with| to)?\b/i,
  /^assisted( with| in)?\b/i,
  /^participated in\b/i,
  /^involved in\b/i,
  /^duties included\b/i,
  /^tasked with\b/i,
]

const words = (text) => String(text ?? '').trim().split(/\s+/).filter(Boolean)

const truncate = (text, max = 90) =>
  text.length > max ? `${text.slice(0, max - 1)}…` : text

const normalize = (text) => String(text ?? '').trim().toLowerCase()

const placementLabel = (value) => {
  if (value >= 0.95) return 'experience with impact'
  if (value >= 0.8) return 'summary'
  if (value >= 0.68) return 'headline'
  if (value >= 0.6) return 'skills'
  if (value >= 0.4) return 'education'
  return 'missing'
}

export function extractKeywords(text, limit = 24) {
  const tokens = String(text ?? '')
    .toLowerCase()
    .match(/[a-z][a-z0-9+#./-]*/g) ?? []

  const frequencies = new Map()
  for (const raw of tokens) {
    const token = raw.replace(/[.,;:!?]+$/, '')
    if (token.length < 2 || STOPWORDS.has(token) || /^\d+$/.test(token)) continue
    frequencies.set(token, (frequencies.get(token) ?? 0) + 1)
  }

  return [...frequencies.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([term, count]) => ({ term, count }))
}

export function resumeToText(resume) {
  const parts = []
  const personal = resume.personal ?? {}

  parts.push(personal.name, personal.title, resume.summary)

  for (const item of resume.experience ?? []) {
    parts.push(item.role, item.company, item.location, ...(item.bullets ?? []))
  }
  for (const item of resume.projects ?? []) {
    parts.push(item.name, item.tech, item.link, ...(item.bullets ?? []))
  }
  for (const item of resume.skills ?? []) {
    parts.push(item.category, item.items)
  }
  for (const item of resume.education ?? []) {
    parts.push(item.degree, item.school, item.location, item.details)
  }
  for (const item of resume.certifications ?? []) {
    parts.push(item.name, item.issuer, item.year)
  }
  for (const section of resume.customSections ?? []) {
    parts.push(section.title, ...(section.items ?? []))
  }

  return parts.filter(Boolean).join(' \n ').toLowerCase()
}

function collectSkills(resume) {
  const seen = new Set()
  const skills = []
  for (const group of resume.skills ?? []) {
    for (const raw of String(group.items ?? '').split(',')) {
      const value = raw.trim()
      const key = value.toLowerCase()
      if (!value || seen.has(key)) continue
      seen.add(key)
      skills.push(value)
    }
  }
  return skills
}

function bulletStats(experience) {
  const bullets = []
  for (const role of experience) {
    for (const raw of role.bullets ?? []) {
      const text = String(raw ?? '').trim()
      if (text) bullets.push(text)
    }
  }

  const quantified = bullets.filter((bullet) => /\d/.test(bullet))
  const weak = bullets.filter((bullet) => WEAK_STARTS.some((pattern) => pattern.test(bullet)))
  const long = bullets.filter((bullet) => words(bullet).length > 32)
  const strong = bullets.filter((bullet) => {
    if (weak.includes(bullet)) return false
    const first = words(bullet)[0]?.toLowerCase().replace(/[^a-z]/g, '') ?? ''
    return ACTION_VERBS.has(first) || /ed$/.test(first)
  })

  const seen = new Set()
  let duplicates = 0
  for (const bullet of bullets) {
    const key = bullet.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
    if (seen.has(key)) duplicates += 1
    else seen.add(key)
  }

  return {
    total: bullets.length,
    quantified: quantified.length,
    weak,
    strong: strong.length,
    long: long.length,
    duplicates,
  }
}

function titleTokens(value) {
  return normalize(value)
    .replace(/\bsr\b\.?/g, 'senior')
    .replace(/\bjr\b\.?/g, 'junior')
    .replace(/\bfull[\s-]?stack\b/g, 'fullstack')
    .replace(/[^a-z0-9+#./]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter((token) => token && token !== 'and')
}

function titleSimilarity(target, candidate) {
  const targetTokens = titleTokens(target)
  const candidateTokens = titleTokens(candidate)
  if (!targetTokens.length || !candidateTokens.length) return 0
  if (normalize(target).replace(/\s+/g, ' ') === normalize(candidate).replace(/\s+/g, ' ')) {
    return 1
  }
  const candidateSet = new Set(candidateTokens)
  const shared = targetTokens.filter((token) => candidateSet.has(token)).length
  return shared / Math.max(targetTokens.length, candidateTokens.length)
}

const ROLE_NOUNS = new Set([
  'engineer',
  'developer',
  'architect',
  'manager',
  'scientist',
  'analyst',
  'consultant',
  'specialist',
  'administrator',
  'programmer',
  'sre',
  'director',
])

function sharedRoleNoun(target, candidate) {
  const targetTokens = titleTokens(target)
  const candidateTokens = new Set(titleTokens(candidate))
  return targetTokens.some((token) => ROLE_NOUNS.has(token) && candidateTokens.has(token))
}

function scoreTitle(plan, resume) {
  const target = plan.title
  const headline = String(resume.personal?.title ?? '').trim()
  const latestRole = String(resume.experience?.[0]?.role ?? '').trim()

  if (!target) {
    return {
      score: 0,
      applicable: false,
      items: [
        {
          level: 'info',
          text: 'No target job title was detected. Add the role title to the job description for title alignment scoring.',
        },
      ],
    }
  }

  const headlineRatio = titleSimilarity(target, headline)
  const latestRatio = titleSimilarity(target, latestRole)
  const exactHeadline = headlineRatio >= 0.999
  const exactLatest = latestRatio >= 0.999
  const bestRatio = Math.max(headlineRatio, latestRatio)

  let score = 0
  if (exactHeadline) score = 5
  else if (exactLatest) score = 4
  else if (bestRatio >= 0.75) score = 4
  else if (bestRatio >= 0.5) score = 3
  else if (sharedRoleNoun(target, headline) || sharedRoleNoun(target, latestRole)) score = 2
  else if (headline || latestRole) score = 1

  const items = []
  if (exactHeadline) {
    items.push({
      level: 'pass',
      text: `Headline matches the target title: ${target}.`,
    })
  } else if (headline) {
    items.push({
      level: 'warn',
      text: `Headline is “${headline}”; the target title is “${target}”.`,
      detail:
        'Recruiters and Workday-style filters weigh title alignment. Use the target title only when it accurately describes your level and scope.',
    })
  } else {
    items.push({
      level: 'warn',
      text: `Add a headline that matches the target title: ${target}.`,
      detail: 'An empty headline makes title searches and recruiter scans harder.',
    })
  }

  if (latestRole && !exactLatest) {
    items.push({
      level: sharedRoleNoun(target, latestRole) ? 'info' : 'warn',
      text: `Most recent role title: “${latestRole}”.`,
      detail:
        'Do not change past employer titles. A target-role headline can bridge a reasonable wording difference.',
    })
  } else if (exactLatest) {
    items.push({
      level: 'pass',
      text: 'Your most recent role title also matches the target title.',
    })
  }

  return { score, applicable: true, items }
}

function scoreKeywords(plan, resume) {
  if (!plan.keywords.length) {
    return {
      score: 0,
      applicable: false,
      terms: [],
      matched: [],
      missing: [],
      matchRate: null,
      weightedRate: null,
      highPriorityMissing: [],
      items: [
        {
          level: 'info',
          text: 'No distinctive job keywords were detected. Add more detail to the job description.',
        },
      ],
    }
  }

  const sections = plan.sections
  const terms = plan.keywords.map((entry) => {
    const inHeadline = termInText(entry.term, sections.title)
    const inSummary = termInText(entry.term, sections.summary)
    const inSkills = termInText(entry.term, sections.skills)
    const inExperience = termInText(entry.term, sections.experience)
    const inProjects = termInText(entry.term, sections.projects)
    const inEducation =
      termInText(entry.term, sections.education) || termInText(entry.term, sections.certifications)

    let placement = 0
    if (inHeadline) placement = Math.max(placement, 0.7)
    if (inSummary) placement = Math.max(placement, 0.82)
    if (inSkills) placement = Math.max(placement, 0.64)
    if (inProjects) {
      const metricBullet = sections.projectBullets.find(
        (bullet) => termInText(entry.term, bullet.text) && /\d/.test(bullet.text),
      )
      placement = Math.max(placement, metricBullet ? 0.98 : 0.9)
    }
    if (inExperience) {
      const metricBullet = sections.experienceBullets.find(
        (bullet) => termInText(entry.term, bullet.text) && /\d/.test(bullet.text),
      )
      placement = Math.max(placement, metricBullet ? 1.08 : 0.96)
    }
    if (inEducation) placement = Math.max(placement, 0.42)

    if (placement > 0) {
      const corroborating =
        (inSkills && (inExperience || inProjects || inSummary)) ||
        (inSummary && inExperience)
      if (corroborating) placement = Math.min(1.12, placement + 0.04)
    }

    const foundIn = []
    if (inHeadline) foundIn.push('headline')
    if (inSummary) foundIn.push('summary')
    if (inSkills) foundIn.push('skills')
    if (inExperience) foundIn.push('experience')
    if (inProjects) foundIn.push('projects')
    if (inEducation) foundIn.push('education/certifications')

    return {
      term: entry.term,
      category: entry.category,
      weight: entry.weight,
      importance: entry.importance,
      soft: entry.soft,
      supported: entry.supported,
      matched: placement > 0,
      inExperience: inExperience || inProjects,
      inSkills,
      inSummary,
      foundIn,
      placement: Number(placement.toFixed(2)),
      placementLabel: placementLabel(placement),
    }
  })

  const maxPlacement = 1.12
  const maxWeight = terms.reduce((sum, entry) => sum + entry.weight * maxPlacement, 0)
  const earnedWeight = terms.reduce(
    (sum, entry) => sum + entry.weight * Math.min(entry.placement, maxPlacement),
    0,
  )
  const weightedRate = maxWeight > 0 ? earnedWeight / maxWeight : 0
  const matched = terms.filter((entry) => entry.matched)
  const missing = terms.filter((entry) => !entry.matched)
  const matchRate = terms.length ? matched.length / terms.length : 0
  const backed = matched.filter((entry) => entry.inExperience).length
  const highPriorityMissing = missing
    .filter((entry) => !entry.soft && ['critical', 'high'].includes(entry.importance))
    .sort((a, b) => b.weight - a.weight)

  const items = [
    {
      level: weightedRate >= 0.72 ? 'pass' : weightedRate >= 0.48 ? 'warn' : 'fail',
      text: `${matched.length} of ${terms.length} target keywords matched (${Math.round(
        matchRate * 100,
      )}%).`,
      detail: `Weighted coverage is ${Math.round(
        weightedRate * 100,
      )}% after accounting for keyword importance and placement.`,
    },
  ]

  if (matched.length > 0) {
    items.push({
      level: backed / matched.length >= 0.65 ? 'pass' : backed / matched.length >= 0.4 ? 'warn' : 'fail',
      text: `${backed} of ${matched.length} matched keywords are backed by work history.`,
      detail:
        backed / matched.length >= 0.65
          ? 'Strong: keywords appear in real achievement bullets, not just a skills list.'
          : 'Move the highest-value terms into relevant achievement bullets. Skills-only matches can look like keyword stuffing.',
    })
  }

  if (highPriorityMissing.length > 0) {
    items.push({
      level: highPriorityMissing.length > 4 ? 'fail' : 'warn',
      text: `${highPriorityMissing.length} high-priority keyword${
        highPriorityMissing.length === 1 ? ' is' : 's are'
      } missing.`,
      detail: highPriorityMissing
        .slice(0, 8)
        .map((entry) => entry.term)
        .join(', '),
    })
  } else if (matched.length > 0) {
    items.push({
      level: 'pass',
      text: 'All high-priority detected keywords are present.',
    })
  }

  return {
    score: Math.round(weightedRate * 30),
    applicable: true,
    terms,
    matched: matched.map((entry) => entry.term),
    missing: missing.map((entry) => entry.term),
    matchRate,
    weightedRate,
    highPriorityMissing,
    backed,
    items,
  }
}

export function analyzeResume(resume, jobDescription, templateId) {
  const groups = []
  const personal = resume.personal ?? {}
  const jobText = String(jobDescription ?? '').trim()
  const plan = jobText ? buildJobPlan(jobText, resume) : null

  // Contact & links — 8 points
  let contactScore = 0
  const contactItems = []

  if (personal.name?.trim()) {
    contactScore += 1
    contactItems.push({ level: 'pass', text: 'Name is present.' })
  } else {
    contactItems.push({ level: 'fail', text: 'Add your full name.' })
  }

  if (personal.email?.trim().includes('@')) {
    contactScore += 3
    contactItems.push({ level: 'pass', text: 'Professional email is present.' })
  } else {
    contactItems.push({ level: 'fail', text: 'Add a professional email address.' })
  }

  if ((personal.phone?.match(/\d/g) ?? []).length >= 7) {
    contactScore += 1
    contactItems.push({ level: 'pass', text: 'Phone number is present.' })
  } else {
    contactItems.push({ level: 'warn', text: 'Add a phone number recruiters can reach.' })
  }

  if (personal.location?.trim()) {
    contactScore += 1
    contactItems.push({ level: 'pass', text: 'Location is present.' })
  } else {
    contactItems.push({ level: 'warn', text: 'Add your city and state or region.' })
  }

  const links = [personal.website, personal.linkedin, personal.github].filter((value) =>
    value?.trim(),
  )
  if (links.length > 0) {
    contactScore += 2
    contactItems.push({
      level: 'pass',
      text: `${links.length} professional link${links.length > 1 ? 's' : ''} found.`,
    })
  } else {
    contactItems.push({
      level: 'warn',
      text: 'Add GitHub, LinkedIn, or a portfolio link.',
    })
  }

  groups.push({
    id: 'contact',
    title: 'Contact & links',
    score: contactScore,
    max: 8,
    items: contactItems,
  })

  // Summary — 8 points
  const summary = String(resume.summary ?? '').trim()
  const summaryWords = words(summary).length
  let summaryScore = 0
  const summaryItems = []

  if (!summary) {
    summaryItems.push({
      level: 'fail',
      text: 'Add a 2–3 sentence professional summary.',
    })
  } else {
    summaryScore += 5
    if (summaryWords >= 20 && summaryWords <= 110) {
      summaryScore += 3
      summaryItems.push({
        level: 'pass',
        text: `Summary is ${summaryWords} words — a good length.`,
      })
    } else if (summaryWords >= 12 && summaryWords <= 125) {
      summaryScore += 2
      summaryItems.push({
        level: 'warn',
        text: `Summary is ${summaryWords} words. Aim for 20–110 words for a tighter scan.`,
      })
    } else {
      summaryScore += 1
      summaryItems.push({
        level: 'warn',
        text:
          summaryWords < 12
            ? `Summary is short (${summaryWords} words). Aim for 20–110 words.`
            : `Summary is long (${summaryWords} words). Tighten it to 110 words or fewer.`,
      })
    }
  }

  groups.push({
    id: 'summary',
    title: 'Professional summary',
    score: summaryScore,
    max: 8,
    items: summaryItems,
  })

  // Job keywords — 30 points (optional)
  const keywordResult = plan
    ? scoreKeywords(plan, resume)
    : {
        score: 0,
        applicable: false,
        terms: [],
        matched: [],
        missing: [],
        matchRate: null,
        weightedRate: null,
        highPriorityMissing: [],
        items: [
          {
            level: 'info',
            text: 'Paste a job description to compare your resume against the role’s weighted keywords.',
          },
        ],
      }

  groups.push({
    id: 'keywords',
    title: 'Job keyword match',
    score: keywordResult.score,
    max: 30,
    applicable: keywordResult.applicable,
    items: keywordResult.items,
  })

  // Target title — 5 points (optional)
  const titleResult = plan
    ? scoreTitle(plan, resume)
    : {
        score: 0,
        applicable: false,
        items: [
          {
            level: 'info',
            text: 'Add a job description to check alignment with the target role title.',
          },
        ],
      }

  groups.push({
    id: 'title',
    title: 'Target title alignment',
    score: titleResult.score,
    max: 5,
    applicable: titleResult.applicable,
    items: titleResult.items,
  })

  // Experience — 27 points
  const experience = resume.experience ?? []
  const experienceItems = []
  let experienceScore = 0

  if (experience.length === 0) {
    experienceItems.push({
      level: 'fail',
      text: 'Add at least one role with 2–4 achievement bullets.',
    })
  } else {
    experienceScore += 5

    const wellCovered = experience.filter(
      (role) => (role.bullets ?? []).filter((bullet) => String(bullet).trim()).length >= 2,
    ).length
    experienceScore += Math.round((wellCovered / experience.length) * 4)
    experienceItems.push({
      level: wellCovered === experience.length ? 'pass' : 'warn',
      text: `${wellCovered} of ${experience.length} roles have at least 2 bullet points.`,
      detail:
        wellCovered === experience.length
          ? undefined
          : 'Add another bullet to the roles that are thin.',
    })

    const stats = bulletStats(experience)
    const expectedBullets = Math.max(1, experience.length * 2)
    const volumeRatio = Math.min(1, stats.total / expectedBullets)
    experienceScore += Math.round(volumeRatio * 3)

    if (stats.total === 0) {
      experienceItems.push({
        level: 'fail',
        text: 'Roles have no bullet points yet.',
      })
    } else {
      experienceItems.push({
        level: volumeRatio >= 0.99 ? 'pass' : 'warn',
        text: `${stats.total} total achievement bullets across ${experience.length} role${
          experience.length === 1 ? '' : 's'
        }.`,
        detail:
          volumeRatio >= 0.99
            ? undefined
            : 'Aim for 3–5 focused bullets per role, not a list of duties.',
      })

      const quantifiedRatio = stats.quantified / stats.total
      experienceScore += Math.round(quantifiedRatio * 6)
      experienceItems.push({
        level: quantifiedRatio >= 0.6 ? 'pass' : quantifiedRatio >= 0.3 ? 'warn' : 'fail',
        text: `${stats.quantified} of ${stats.total} bullets include a number or metric (${Math.round(
          quantifiedRatio * 100,
        )}%).`,
        detail:
          quantifiedRatio < 0.6
            ? 'Quantify impact with %, $, time saved, users, scale, or latency. Never invent a number.'
            : undefined,
      })

      const strongRatio = stats.strong / stats.total
      experienceScore += Math.round(strongRatio * 4)
      experienceItems.push({
        level: strongRatio >= 0.7 ? 'pass' : 'warn',
        text: `${Math.round(strongRatio * 100)}% of bullets start with a strong action verb.`,
        detail:
          strongRatio < 0.7
            ? 'Start with verbs such as Led, Built, Reduced, Shipped, or Designed.'
            : undefined,
      })

      const weakRatio = stats.weak.length / stats.total
      experienceScore += weakRatio === 0 ? 2 : weakRatio <= 0.2 ? 1 : 0
      if (stats.weak.length > 0) {
        experienceItems.push({
          level: 'warn',
          text: `${stats.weak.length} bullet${stats.weak.length > 1 ? 's use' : ' uses'} weak phrasing such as “Responsible for”.`,
          detail: `e.g. “${truncate(stats.weak[0])}”`,
        })
      } else {
        experienceItems.push({
          level: 'pass',
          text: 'No weak “responsible for” style phrasing.',
        })
      }

      const longRatio = stats.long / stats.total
      experienceScore += longRatio <= 0.1 ? 2 : longRatio <= 0.3 ? 1 : 0
      if (stats.long > 0) {
        experienceItems.push({
          level: 'warn',
          text: `${stats.long} bullet${stats.long > 1 ? 's exceed' : ' exceeds'} 32 words.`,
          detail: 'Keep each bullet to one idea and under ~30 words.',
        })
      }

      if (stats.duplicates > 0) {
        experienceItems.push({
          level: 'warn',
          text: `${stats.duplicates} duplicate bullet${stats.duplicates > 1 ? 's' : ''} detected.`,
        })
      } else {
        experienceScore += 1
      }
    }

    experienceScore = Math.min(27, experienceScore)
  }

  groups.push({
    id: 'experience',
    title: 'Experience & impact',
    score: experienceScore,
    max: 27,
    items: experienceItems,
  })

  // Skills — 8 points
  const skills = collectSkills(resume)
  const skillGroups = (resume.skills ?? []).filter(
    (group) => group.category?.trim() || group.items?.trim(),
  )
  let skillsScore = 0
  const skillsItems = []

  if (skills.length === 0) {
    skillsItems.push({ level: 'fail', text: 'Add a skills section with 8–16 relevant technical skills.' })
  } else {
    if (skills.length >= 8) skillsScore += 5
    else if (skills.length >= 5) skillsScore += 4
    else skillsScore += 2

    skillsItems.push({
      level: skills.length >= 8 ? 'pass' : 'warn',
      text: `${skills.length} skills listed across ${skillGroups.length} group${
        skillGroups.length === 1 ? '' : 's'
      }.`,
      detail:
        skills.length >= 8
          ? undefined
          : 'Aim for 8–16 relevant, role-specific skills. Quality matters more than volume.',
    })

    if (skillGroups.length >= 3) skillsScore += 2
    else if (skillGroups.length >= 1) skillsScore += 1
    skillsItems.push({
      level: skillGroups.length >= 3 ? 'pass' : 'warn',
      text:
        skillGroups.length >= 3
          ? 'Skills are grouped into clear categories.'
          : 'Group skills by category (Languages, Frameworks, Cloud, Practices).',
    })

    const namedGroups = skillGroups.filter((group) => group.category?.trim()).length
    if (namedGroups > 0) {
      skillsScore += 1
      skillsItems.push({
        level: 'pass',
        text: 'Skill groups have readable category labels.',
      })
    } else {
      skillsItems.push({
        level: 'warn',
        text: 'Add category names such as Languages, Frameworks, or Cloud.',
      })
    }
  }

  groups.push({
    id: 'skills',
    title: 'Skills',
    score: Math.min(8, skillsScore),
    max: 8,
    items: skillsItems,
  })

  // Education — 4 points
  const education = resume.education ?? []
  let educationScore = 0
  if (education.length > 0) {
    const complete = education.some((item) => item.degree?.trim() && item.school?.trim())
    educationScore = complete ? 4 : 2
  }
  groups.push({
    id: 'education',
    title: 'Education',
    score: educationScore,
    max: 4,
    items: [
      education.length > 0
        ? completeEducation(education)
          ? { level: 'pass', text: 'Education details are present.' }
          : {
              level: 'warn',
              text: 'Education is present but incomplete. Add the degree and school.',
            }
        : {
            level: 'warn',
            text: 'Add education, a bootcamp, or relevant formal training.',
          },
    ],
  })

  // ATS formatting — 10 points
  const template = getTemplate(templateId)
  const formattingItems = []
  let formattingScore = 0

  if (isAtsSafeTemplate(templateId)) {
    formattingScore += 4
    formattingItems.push({
      level: 'pass',
      text: `${template?.name ?? 'This template'} uses a single-column, ATS-friendly layout.`,
    })
  } else {
    formattingItems.push({
      level: 'warn',
      text: `${template?.name ?? 'This template'} uses a two-column layout. Some ATS parsers read columns out of order.`,
      detail: 'Technical, Classic, Minimal, or Bold are the safest choices for parsing.',
    })
  }

  formattingScore += 2
  formattingItems.push({
    level: 'pass',
    text: 'PDF export keeps real, selectable text — no images or text boxes.',
  })

  const standardHeadings =
    resume.sectionOrder?.includes('experience') && resume.sectionOrder?.includes('skills')
  if (standardHeadings) {
    formattingScore += 2
    formattingItems.push({
      level: 'pass',
      text: 'Standard section headings are present (Experience, Skills, Education).',
    })
  } else {
    formattingScore += 1
    formattingItems.push({
      level: 'warn',
      text: 'Keep standard headings such as Experience, Skills, and Education.',
    })
  }

  if (experience.length === 0) {
    formattingScore += 2
  } else {
    const completeDates = experience.filter((item) => item.start?.trim() && item.end?.trim()).length
    if (completeDates === experience.length) {
      formattingScore += 2
      formattingItems.push({
        level: 'pass',
        text: 'Every role has a start and end date.',
      })
    } else {
      formattingScore += completeDates > 0 ? 1 : 0
      formattingItems.push({
        level: 'warn',
        text: `${completeDates} of ${experience.length} roles have complete dates.`,
        detail: 'Use a consistent “Mon YYYY – Mon YYYY” format so parsers can read tenure.',
      })
    }
  }

  groups.push({
    id: 'formatting',
    title: 'ATS compatibility',
    score: Math.min(10, formattingScore),
    max: 10,
    items: formattingItems,
  })

  const groupOrder = [
    'contact',
    'summary',
    'keywords',
    'title',
    'experience',
    'skills',
    'education',
    'formatting',
  ]
  groups.sort((a, b) => groupOrder.indexOf(a.id) - groupOrder.indexOf(b.id))

  const applicableGroups = groups.filter((group) => group.applicable !== false)
  const earned = applicableGroups.reduce(
    (sum, group) => sum + Math.min(group.max, Math.max(0, group.score)),
    0,
  )
  const possible = applicableGroups.reduce((sum, group) => sum + group.max, 0)
  const score = possible > 0 ? Math.round((earned / possible) * 100) : 0

  const counts = { pass: 0, warn: 0, fail: 0, info: 0 }
  for (const group of groups) {
    for (const item of group.items) {
      counts[item.level] += 1
    }
  }

  const keywords = {
    terms: keywordResult.terms,
    matched: keywordResult.matched,
    missing: keywordResult.missing,
    matchRate: keywordResult.matchRate,
    weightedRate: keywordResult.weightedRate,
    highPriorityMissing: keywordResult.highPriorityMissing,
    backed: keywordResult.backed ?? 0,
    supported: keywordResult.terms.filter((entry) => entry.supported).length,
  }

  const job = plan
    ? {
        title: plan.title,
        seniority: plan.seniority,
        yearsRequired: plan.yearsRequired,
        keywordCount: plan.keywords.length,
        supportedCount: keywords.supported,
        matchedCount: keywordResult.matched.length,
        weightedRate: keywordResult.weightedRate ?? 0,
        highPriorityMissing: keywordResult.highPriorityMissing.map((entry) => entry.term),
        // Gap terms are intentionally exposed for the tailor UI.
        gaps: keywords.terms.filter((entry) => !entry.supported).map((entry) => entry.term),
      }
    : null

  return { score, groups, keywords, counts, job }
}

function completeEducation(education) {
  return education.some((item) => item.degree?.trim() && item.school?.trim())
}
