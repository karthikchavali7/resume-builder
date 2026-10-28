// Job-description understanding, skill taxonomy, and resume evidence mapping.
// This is the shared foundation for the ATS scorer and the resume agent.

export const STOPWORDS = new Set(
  `a an and are as at be been being but by can could did do does for from had has have he her
  here him his how i if in into is it its itself just may me might more most must my no nor
  not of on or our ours out over own same she should so some such than that the their them then
  there these they this those through to too under until up very was we were what when where
  which while who whom why will with would you your yours etc via per across within without
  among upon about above below off again further once only both each few other all any now
  experience years year skills skill work working works team teams role roles job jobs ability
  knowledge familiarity understanding strong plus preferred required requirements
  responsibilities responsibility candidate candidates company companies position apply
  applicants looking seeking join help make made new well also including include includes
  related relevant environment opportunity benefits salary using build building used use will
  want need needs like day days week weeks month months hiring hire improve improving
  design designing deploy deployed deploying implementation implement develop developing
  development engineer engineers engineering software technical technology technologies
  service services system systems solution solutions product products project projects
  business customer customers user users scale scaling support supporting ensure ensuring
  drive driving deliver delivering delivered create creating create maintain maintaining
  collaborate collaborating collaboration communicate communication cross functional
  high volume large scale world class fast paced self starter detail oriented
  preferred nice bonus desirable minimum qualifications qualification responsibilities
  work location remote hybrid onsite equal opportunity employer diversity inclusion
  visa sponsorship benefits perks compensation salary range about us you'll we're
  things thing way ways part time full`.split(/\s+/).filter(Boolean),
)

const SECTION_WEIGHTS = {
  title: 1.4,
  required: 1.35,
  responsibility: 1,
  preferred: 0.72,
  generic: 0.82,
  other: 0.4,
}

/**
 * Curated software-engineering taxonomy. Aliases are matched with word boundaries,
 * so "React" will not match "reactive" and "Java" will not match "JavaScript".
 */
export const SKILL_TAXONOMY = [
  // Languages & core
  { term: 'JavaScript', aliases: ['javascript', 'js', 'ecmascript', 'es6'], category: 'Languages' },
  { term: 'TypeScript', aliases: ['typescript', 'ts'], category: 'Languages' },
  { term: 'Python', aliases: ['python', 'python3'], category: 'Languages' },
  { term: 'Java', aliases: ['java'], category: 'Languages' },
  { term: 'Go', aliases: ['golang', 'go lang', 'go'], category: 'Languages' },
  { term: 'Rust', aliases: ['rust'], category: 'Languages' },
  { term: 'C++', aliases: ['c++', 'cpp'], category: 'Languages' },
  { term: 'C#', aliases: ['c#', 'csharp', 'c sharp'], category: 'Languages' },
  { term: 'Ruby', aliases: ['ruby'], category: 'Languages' },
  { term: 'PHP', aliases: ['php'], category: 'Languages' },
  { term: 'Kotlin', aliases: ['kotlin'], category: 'Languages' },
  { term: 'Swift', aliases: ['swift'], category: 'Languages' },
  { term: 'Android', aliases: ['android', 'android development'], category: 'Frameworks' },
  { term: 'Scala', aliases: ['scala'], category: 'Languages' },
  { term: 'SQL', aliases: ['sql'], category: 'Languages' },
  { term: 'Bash', aliases: ['bash', 'shell scripting', 'shell'], category: 'Languages' },
  { term: 'HTML', aliases: ['html'], category: 'Frontend' },
  { term: 'CSS', aliases: ['css'], category: 'Frontend' },

  // Frontend
  { term: 'React', aliases: ['react', 'react.js', 'reactjs'], category: 'Frontend' },
  { term: 'Next.js', aliases: ['next.js', 'nextjs', 'next js'], category: 'Frontend' },
  { term: 'Vue', aliases: ['vue', 'vue.js', 'vuejs', 'nuxt'], category: 'Frontend' },
  { term: 'Angular', aliases: ['angular', 'angularjs'], category: 'Frontend' },
  { term: 'Svelte', aliases: ['svelte', 'sveltekit'], category: 'Frontend' },
  { term: 'Tailwind CSS', aliases: ['tailwind', 'tailwindcss', 'tailwind css'], category: 'Frontend' },
  { term: 'Accessibility', aliases: ['accessibility', 'a11y', 'wcag'], category: 'Frontend', weight: 0.8 },
  { term: 'Responsive design', aliases: ['responsive design', 'responsive ui'], category: 'Frontend', weight: 0.7 },

  // Backend / frameworks
  { term: 'Node.js', aliases: ['node.js', 'nodejs', 'node js'], category: 'Backend' },
  { term: 'Express', aliases: ['express.js', 'expressjs', 'express'], category: 'Backend' },
  { term: 'Django', aliases: ['django'], category: 'Backend' },
  { term: 'Flask', aliases: ['flask'], category: 'Backend' },
  { term: 'FastAPI', aliases: ['fastapi'], category: 'Backend' },
  { term: 'Spring Boot', aliases: ['spring boot', 'springboot'], category: 'Backend' },
  { term: 'Ruby on Rails', aliases: ['ruby on rails', 'rails'], category: 'Backend' },
  { term: '.NET', aliases: ['.net', 'dotnet', 'asp.net'], category: 'Backend' },
  { term: 'REST APIs', aliases: ['rest api', 'restful', 'rest apis', 'restful apis', 'rest endpoint', 'rest endpoints', 'restful endpoints'], category: 'Backend' },
  { term: 'GraphQL', aliases: ['graphql'], category: 'Backend' },
  { term: 'gRPC', aliases: ['grpc'], category: 'Backend' },
  { term: 'WebSockets', aliases: ['websocket', 'websockets'], category: 'Backend' },

  // Data & storage
  { term: 'PostgreSQL', aliases: ['postgresql', 'postgres'], category: 'Data & Storage' },
  { term: 'MySQL', aliases: ['mysql', 'mariadb'], category: 'Data & Storage' },
  { term: 'MongoDB', aliases: ['mongodb', 'mongo'], category: 'Data & Storage' },
  { term: 'Redis', aliases: ['redis'], category: 'Data & Storage' },
  { term: 'DynamoDB', aliases: ['dynamodb', 'dynamo db'], category: 'Data & Storage' },
  { term: 'Snowflake', aliases: ['snowflake'], category: 'Data & Storage' },
  { term: 'BigQuery', aliases: ['bigquery', 'big query'], category: 'Data & Storage' },
  { term: 'Redshift', aliases: ['redshift'], category: 'Data & Storage' },
  { term: 'Elasticsearch', aliases: ['elasticsearch', 'elastic search', 'opensearch'], category: 'Data & Storage' },
  { term: 'Kafka', aliases: ['kafka', 'apache kafka'], category: 'Data & Storage' },
  { term: 'RabbitMQ', aliases: ['rabbitmq', 'rabbit mq'], category: 'Data & Storage' },
  { term: 'Spark', aliases: ['spark', 'apache spark', 'pyspark'], category: 'Data & Storage' },
  { term: 'Airflow', aliases: ['airflow', 'apache airflow'], category: 'Data & Storage' },
  { term: 'dbt', aliases: ['dbt'], category: 'Data & Storage' },
  { term: 'Cassandra', aliases: ['cassandra'], category: 'Data & Storage' },
  { term: 'Data pipelines', aliases: ['data pipeline', 'data pipelines', 'etl', 'elt', 'ingestion pipeline', 'ingestion pipelines', 'ranking pipeline', 'ranking pipelines'], category: 'Data & Storage' },

  // Cloud / infrastructure
  { term: 'AWS', aliases: ['aws', 'amazon web services'], category: 'Cloud & Infrastructure' },
  { term: 'GCP', aliases: ['gcp', 'google cloud', 'google cloud platform'], category: 'Cloud & Infrastructure' },
  { term: 'Azure', aliases: ['azure', 'microsoft azure'], category: 'Cloud & Infrastructure' },
  { term: 'Kubernetes', aliases: ['kubernetes', 'k8s'], category: 'Cloud & Infrastructure' },
  { term: 'Docker', aliases: ['docker', 'containers'], category: 'Cloud & Infrastructure' },
  { term: 'Terraform', aliases: ['terraform', 'infrastructure as code', 'iac'], category: 'Cloud & Infrastructure' },
  { term: 'Ansible', aliases: ['ansible'], category: 'Cloud & Infrastructure' },
  { term: 'Serverless', aliases: ['serverless', 'aws lambda', 'lambda functions'], category: 'Cloud & Infrastructure' },
  { term: 'Cloud infrastructure', aliases: ['cloud infrastructure', 'cloud native', 'cloud-native'], category: 'Cloud & Infrastructure', weight: 0.9 },

  // DevOps / reliability
  { term: 'CI/CD', aliases: ['ci/cd', 'cicd', 'ci cd', 'continuous integration', 'continuous delivery', 'continuous deployment'], category: 'DevOps' },
  { term: 'GitHub Actions', aliases: ['github actions'], category: 'DevOps' },
  { term: 'Jenkins', aliases: ['jenkins'], category: 'DevOps' },
  { term: 'GitLab CI', aliases: ['gitlab ci', 'gitlab-ci'], category: 'DevOps' },
  { term: 'ArgoCD', aliases: ['argocd', 'argo cd'], category: 'DevOps' },
  { term: 'Observability', aliases: ['observability', 'telemetry'], category: 'DevOps' },
  { term: 'Prometheus', aliases: ['prometheus'], category: 'DevOps' },
  { term: 'Grafana', aliases: ['grafana'], category: 'DevOps' },
  { term: 'Datadog', aliases: ['datadog'], category: 'DevOps' },
  { term: 'Incident response', aliases: ['incident response', 'incident management', 'on-call', 'on call'], category: 'DevOps', weight: 0.85 },
  { term: 'SRE', aliases: ['site reliability', 'sre'], category: 'DevOps' },
  { term: 'Automation', aliases: ['automation', 'automate'], category: 'DevOps', weight: 0.75 },

  // Architecture / quality
  { term: 'Distributed systems', aliases: ['distributed system', 'distributed systems', 'distributed architecture'], category: 'Architecture' },
  { term: 'Microservices', aliases: ['microservice', 'microservices', 'micro-services'], category: 'Architecture' },
  { term: 'Event-driven architecture', aliases: ['event-driven', 'event driven', 'event-driven architecture'], category: 'Architecture' },
  { term: 'System design', aliases: ['system design', 'systems design', 'architecture design'], category: 'Architecture' },
  { term: 'Scalability', aliases: ['scalability', 'scalable', 'high-scale', 'high scale', 'at scale'], category: 'Architecture' },
  { term: 'Reliability', aliases: ['reliability', 'reliable'], category: 'Architecture' },
  { term: 'High availability', aliases: ['high availability', 'high-availability', 'highly available'], category: 'Architecture' },
  { term: 'Performance', aliases: ['performance', 'low latency', 'latency', 'throughput', 'performance tuning'], category: 'Architecture' },
  { term: 'Caching', aliases: ['caching', 'cache', 'cdn'], category: 'Architecture' },
  { term: 'Concurrency', aliases: ['concurrency', 'concurrent'], category: 'Architecture' },
  { term: 'Real-time systems', aliases: ['real-time', 'realtime', 'streaming'], category: 'Architecture' },
  { term: 'API design', aliases: ['api design', 'api development'], category: 'Architecture' },

  // Testing
  { term: 'Unit testing', aliases: ['unit testing', 'unit tests', 'unit test'], category: 'Testing', weight: 0.85 },
  { term: 'Integration testing', aliases: ['integration testing', 'integration tests', 'contract testing', 'contract tests'], category: 'Testing', weight: 0.8 },
  { term: 'TDD', aliases: ['tdd', 'test-driven development', 'test driven development'], category: 'Testing' },
  { term: 'Jest', aliases: ['jest'], category: 'Testing' },
  { term: 'Cypress', aliases: ['cypress'], category: 'Testing' },
  { term: 'Playwright', aliases: ['playwright'], category: 'Testing' },
  { term: 'Selenium', aliases: ['selenium'], category: 'Testing' },
  { term: 'QA', aliases: ['qa', 'quality assurance'], category: 'Testing', weight: 0.75 },

  // Security
  { term: 'Security', aliases: ['security', 'secure'], category: 'Security', weight: 0.85 },
  { term: 'OAuth', aliases: ['oauth', 'oauth2', 'openid connect', 'oidc'], category: 'Security' },
  { term: 'Authentication', aliases: ['authentication', 'auth'], category: 'Security', weight: 0.75 },
  { term: 'Authorization', aliases: ['authorization', 'rbac'], category: 'Security', weight: 0.75 },
  { term: 'Compliance', aliases: ['compliance', 'soc 2', 'soc2', 'hipaa', 'gdpr'], category: 'Security', weight: 0.8 },

  // AI / ML
  { term: 'Machine learning', aliases: ['machine learning', 'ml'], category: 'AI & ML' },
  { term: 'Deep learning', aliases: ['deep learning'], category: 'AI & ML' },
  { term: 'LLMs', aliases: ['llm', 'llms', 'large language model', 'large language models', 'generative ai', 'genai'], category: 'AI & ML' },
  { term: 'NLP', aliases: ['nlp', 'natural language processing'], category: 'AI & ML' },
  { term: 'PyTorch', aliases: ['pytorch'], category: 'AI & ML' },
  { term: 'TensorFlow', aliases: ['tensorflow'], category: 'AI & ML' },
  { term: 'MLOps', aliases: ['mlops', 'ml ops'], category: 'AI & ML' },
  { term: 'RAG', aliases: ['rag', 'retrieval augmented generation', 'retrieval-augmented generation'], category: 'AI & ML' },

  // Practices
  { term: 'Agile', aliases: ['agile', 'scrum', 'kanban'], category: 'Practices', weight: 0.7 },
  { term: 'Code review', aliases: ['code review', 'code reviews'], category: 'Practices', weight: 0.65 },
  { term: 'Documentation', aliases: ['documentation', 'technical writing'], category: 'Practices', weight: 0.6 },
  { term: 'Mentoring', aliases: ['mentoring', 'mentor', 'coaching'], category: 'Leadership', soft: true, weight: 0.55 },
  { term: 'Leadership', aliases: ['leadership', 'team lead', 'leading teams'], category: 'Leadership', soft: true, weight: 0.6 },
  { term: 'Cross-functional collaboration', aliases: ['cross-functional', 'cross functional', 'cross-functional collaboration'], category: 'Leadership', soft: true, weight: 0.5 },
  { term: 'Communication', aliases: ['communication', 'communicate'], category: 'Leadership', soft: true, weight: 0.45 },
  { term: 'Stakeholder management', aliases: ['stakeholder management', 'stakeholders'], category: 'Leadership', soft: true, weight: 0.5 },
  { term: 'Ownership', aliases: ['ownership', 'own'], category: 'Leadership', soft: true, weight: 0.45 },

  // Domain language
  { term: 'Fintech', aliases: ['fintech', 'financial technology'], category: 'Domain', weight: 0.55 },
  { term: 'Healthcare', aliases: ['healthcare', 'health care'], category: 'Domain', weight: 0.55 },
  { term: 'E-commerce', aliases: ['e-commerce', 'ecommerce', 'retail'], category: 'Domain', weight: 0.55 },
  { term: 'SaaS', aliases: ['saas', 'software as a service'], category: 'Domain', weight: 0.55 },
  { term: 'B2B', aliases: ['b2b', 'business to business'], category: 'Domain', weight: 0.5 },
  { term: 'Payments', aliases: ['payments', 'payment processing'], category: 'Domain', weight: 0.55 },
  { term: 'Fraud', aliases: ['fraud', 'fraud detection'], category: 'Domain', weight: 0.55 },
  { term: 'Marketplace', aliases: ['marketplace', 'marketplaces'], category: 'Domain', weight: 0.5 },
  { term: 'Enterprise', aliases: ['enterprise', 'enterprise software'], category: 'Domain', weight: 0.5 },
]

const TAXONOMY_BY_TERM = new Map()
for (const entry of SKILL_TAXONOMY) {
  TAXONOMY_BY_TERM.set(entry.term.toLowerCase(), entry)
  for (const alias of entry.aliases) {
    const key = alias.toLowerCase()
    if (!TAXONOMY_BY_TERM.has(key)) TAXONOMY_BY_TERM.set(key, entry)
  }
}

const TITLE_NOUNS =
  'engineer|developer|architect|manager|scientist|analyst|consultant|specialist|administrator|programmer|sre|director'
const TITLE_PREFIXES =
  'senior|staff|principal|lead|junior|mid[- ]level|entry[- ]level|associate|distinguished|chief|head'
const TITLE_DOMAINS =
  'software|backend|back[- ]end|frontend|front[- ]end|full[- ]stack|platform|infrastructure|devops|site reliability|sre|cloud|data|machine learning|ml|security|qa|test|mobile|ios|android|embedded|systems|solutions'

const TITLE_RE = new RegExp(
  `\\b(?:(?:${TITLE_PREFIXES})\\s+)?(?:(?:${TITLE_DOMAINS})\\s+)?(?:${TITLE_NOUNS})\\b`,
  'i',
)

const CONTEXT_TITLE_RE = new RegExp(
  `(?:hiring|looking for|seeking|join us as|role of|position of|job title\\s*[:\\-]?|title\\s*[:\\-]?)\\s+(?:an?\\s+)?((?:(?:${TITLE_PREFIXES})\\s+)?(?:(?:${TITLE_DOMAINS})\\s+)?(?:${TITLE_NOUNS}))`,
  'i',
)

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function aliasRegex(alias) {
  const body = escapeRegex(alias.toLowerCase()).replace(/\s+/g, '\\s+')
  return new RegExp(`(^|[^a-z0-9])${body}([^a-z0-9]|$)`, 'g')
}

function aliasCount(alias, text) {
  const source = String(text ?? '')
  if (!source) return 0
  // The language "Go" collides with the verb; only accept the capitalized form.
  if (alias === 'go') {
    return (source.match(/(^|[^a-z0-9])Go([^a-z0-9]|$)/g) ?? []).length
  }
  return (source.toLowerCase().match(aliasRegex(alias)) ?? []).length
}

export function countTerm(term, text) {
  const haystack = String(text ?? '').toLowerCase()
  if (!haystack) return 0
  const entry = TAXONOMY_BY_TERM.get(String(term).toLowerCase())
  const aliases = entry ? entry.aliases : [String(term).toLowerCase()]
  let total = 0
  for (const alias of aliases) {
    if (!alias) continue
    total += aliasCount(alias, text)
  }
  return total
}

export function termInText(term, text) {
  return countTerm(term, text) > 0
}

export function canonicalizeSkill(term) {
  const key = String(term ?? '').trim().toLowerCase()
  if (!key) return null
  const entry = TAXONOMY_BY_TERM.get(key)
  if (entry) return entry
  // Accept natural variants that contain a known alias (e.g. "K8s orchestration").
  for (const [alias, candidate] of TAXONOMY_BY_TERM.entries()) {
    if (alias.length < 3) continue
    if (key === alias || key.includes(alias)) return candidate
  }
  return null
}

export function taxonomyEntry(term) {
  return TAXONOMY_BY_TERM.get(String(term ?? '').trim().toLowerCase()) ?? null
}

function detectSection(line) {
  const text = line.toLowerCase()
  if (!text.trim()) return null
  if (
    /^(preferred|nice to have|nice-to-have|bonus|desirable|good to have|plus(es)?)\b/.test(text) ||
    /preferred qualifications|bonus points|nice to have|good to have/.test(text)
  ) {
    return 'preferred'
  }
  if (
    /requirement|qualification|must[- ]have|what you.?ll need|what you need|you have|minimum|basic qualifications|who you are/.test(
      text,
    )
  ) {
    return 'required'
  }
  if (
    /responsibilit|what you.?ll do|what you will do|the role|about the role|day[- ]to[- ]day|you will|impact|your work/.test(
      text,
    )
  ) {
    return 'responsibility'
  }
  if (/benefit|perk|compensation|salary|about us|equal opportunity|diversity|visa|sponsorship/.test(text)) {
    return 'other'
  }
  return null
}

function classifyLines(jobDescription) {
  const lines = String(jobDescription)
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter(Boolean)

  const classified = []
  let section = 'generic'

  for (const line of lines) {
    const detected = detectSection(line)
    const isShortHeader = line.length <= 90 && detected
    if (detected && isShortHeader) {
      section = detected
      // Keep the line text, but don't let a header skew generic keyword counts.
      classified.push({ text: line, section })
      continue
    }
    classified.push({ text: line, section })
  }

  return classified
}

function extractTitle(jobDescription) {
  const text = String(jobDescription ?? '').trim()
  if (!text) return ''

  const explicit = text.match(
    /(?:job title|position|role)\s*[:\-]\s*([^\n]{3,80})/i,
  )
  if (explicit) return cleanTitle(explicit[1])

  const contextual = text.match(CONTEXT_TITLE_RE)
  if (contextual) return cleanTitle(contextual[1])

  const firstLines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).slice(0, 5)
  for (const line of firstLines) {
    if (line.length > 110) continue
    const match = line.match(TITLE_RE)
    if (match) {
      if (line.toLowerCase().includes('title') || line.toLowerCase().length < 80) {
        return cleanTitle(match[0])
      }
    }
  }

  const early = text.slice(0, 800)
  const match = early.match(TITLE_RE)
  return match ? cleanTitle(match[0]) : ''
}

function cleanTitle(value) {
  let title = String(value ?? '')
    .replace(/^[\s\-–—:]+/, '')
    .replace(/^(we(?:'re| are)?\s+(?:hiring|looking for|seeking)\s+(?:an?\s+)?)/i, '')
    .replace(/^(join us as\s+(?:an?\s+)?)/i, '')
    .replace(/\s+to\s+join.*$/i, '')
    .replace(/[.,;:!?]+$/, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (title.length > 80) title = title.slice(0, 80).trim()
  return title
}

function detectSeniority(title) {
  const lower = String(title ?? '').toLowerCase()
  if (/principal/.test(lower)) return 'Principal'
  if (/staff/.test(lower)) return 'Staff'
  if (/senior|sr\.?/.test(lower)) return 'Senior'
  if (/lead|manager|head|director/.test(lower)) return 'Lead'
  if (/junior|entry|associate|intern/.test(lower)) return 'Junior'
  if (lower) return 'Mid-level'
  return null
}

function findYearsRequired(text) {
  const match = String(text ?? '').match(/(\d{1,2})\s*\+?\s*(?:years?|yrs?)\b/i)
  return match ? Number(match[1]) : null
}

function baseWeightFor(entry) {
  if (entry.weight) return entry.weight
  if (entry.soft) return 0.5
  return 1
}

function importanceFor(weight) {
  if (weight >= 1.15) return 'critical'
  if (weight >= 0.85) return 'high'
  if (weight >= 0.6) return 'medium'
  return 'lower'
}

function extractGenericTerms(classified, matchedAliases, limit = 8) {
  const frequencies = new Map()

  for (const { text, section } of classified) {
    if (!['required', 'responsibility', 'preferred'].includes(section)) continue
    const tokens = text.toLowerCase().match(/[a-z][a-z0-9+#./-]*/g) ?? []
    for (const raw of tokens) {
      const token = raw.replace(/[.,;:!?]+$/, '')
      if (token.length < 4 || STOPWORDS.has(token) || /^\d+$/.test(token)) continue
      if (matchedAliases.has(token)) continue
      // Skip obvious fragments of known multi-word aliases.
      if (
        [...matchedAliases].some((alias) => alias.includes(' ') && alias.split(/\s+/).includes(token))
      ) {
        continue
      }
      frequencies.set(token, (frequencies.get(token) ?? 0) + 1)
    }
  }

  return [...frequencies.entries()]
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([term, count]) => ({
      term,
      aliases: [term],
      category: 'Domain',
      weight: Math.min(0.68, 0.4 + count * 0.04),
      soft: false,
      count,
      locations: ['Job description'],
    }))
}

/**
 * Extract a structured, weighted profile from a job description.
 */
export function analyzeJobDescription(jobDescription) {
  const jd = String(jobDescription ?? '').trim()
  if (!jd) {
    return {
      title: '',
      seniority: null,
      yearsRequired: null,
      keywords: [],
      mustHave: [],
      preferred: [],
      aliases: [],
    }
  }

  const classified = classifyLines(jd)
  const fullText = jd
  const title = extractTitle(jd)
  const matchedAliases = new Set()
  const circuits = []

  for (const entry of SKILL_TAXONOMY) {
    let count = 0
    let bestSection = 'generic'
    let bestSectionWeight = 0

    for (const line of classified) {
      let lineHits = 0
      for (const alias of entry.aliases) {
        const hits = aliasCount(alias, line.text)
        if (hits > 0) {
          lineHits += hits
          matchedAliases.add(alias.toLowerCase())
          for (const part of alias.toLowerCase().split(/\s+/)) matchedAliases.add(part)
        }
      }
      if (lineHits > 0) {
        count += lineHits
        const sectionWeight = SECTION_WEIGHTS[line.section] ?? SECTION_WEIGHTS.generic
        if (sectionWeight > bestSectionWeight) {
          bestSectionWeight = sectionWeight
          bestSection = line.section
        }
      }
    }

    if (count === 0) continue

    const titleBoost = title && termInText(entry.term, title) ? 1.18 : 1
    const frequencyBoost = Math.min(0.18, Math.max(0, count - 1) * 0.035)
    const weight =
      baseWeightFor(entry) * (bestSectionWeight || SECTION_WEIGHTS.generic) * titleBoost * (1 + frequencyBoost)

    circuits.push({
      term: entry.term,
      aliases: entry.aliases,
      category: entry.category,
      weight: Number(weight.toFixed(3)),
      importance: importanceFor(weight),
      soft: Boolean(entry.soft),
      count,
      sections: [bestSection],
    })
  }

  const generic = extractGenericTerms(classified, matchedAliases)
  const keywords = [...circuits, ...generic]
    .sort((a, b) => b.weight - a.weight || a.term.localeCompare(b.term))
    .slice(0, 26)
    .map((entry) => ({
      ...entry,
      importance: importanceFor(entry.weight),
    }))

  const hard = keywords.filter((entry) => !entry.soft)
  const soft = keywords.filter((entry) => entry.soft)

  return {
    title,
    seniority: detectSeniority(title || jd.slice(0, 200)),
    yearsRequired: findYearsRequired(jd),
    keywords,
    mustHave: hard.slice(0, 14),
    preferred: [...hard.slice(14), ...soft].slice(0, 10),
    aliases: keywords.map((entry) => entry.term),
  }
}

export function getResumeSections(resume) {
  const personal = resume.personal ?? {}
  const experienceBullets = []
  const projectBullets = []
  const experienceTitles = []
  const projectMeta = []

  for (const role of resume.experience ?? []) {
    const roleTitle = String(role.role ?? '').trim()
    if (roleTitle) experienceTitles.push(roleTitle)

    for (const bullet of role.bullets ?? []) {
      const text = String(bullet ?? '').trim()
      if (text) {
        experienceBullets.push({
          text,
          roleId: role.id,
          role: role.role,
          company: role.company,
        })
      }
    }
  }

  for (const project of resume.projects ?? []) {
    const meta = [project.name, project.tech]
      .map((value) => String(value ?? '').trim())
      .filter(Boolean)
      .join(' · ')
    if (meta) projectMeta.push(meta)

    for (const bullet of project.bullets ?? []) {
      const text = String(bullet ?? '').trim()
      if (text) {
        projectBullets.push({
          text,
          projectId: project.id,
          name: project.name,
        })
      }
    }
  }

  return {
    title: String(personal.title ?? '').trim(),
    summary: String(resume.summary ?? '').trim(),
    skills: (resume.skills ?? [])
      .map((group) => `${group.category ?? ''}: ${group.items ?? ''}`)
      .join('\n'),
    experience: [...experienceTitles, ...experienceBullets.map((entry) => entry.text)].join('\n'),
    experienceBullets,
    projects: [...projectMeta, ...projectBullets.map((entry) => entry.text)].join('\n'),
    projectBullets,
    education: (resume.education ?? [])
      .map((item) => `${item.degree ?? ''} ${item.school ?? ''} ${item.details ?? ''}`)
      .join('\n'),
    certifications: (resume.certifications ?? [])
      .map((item) => `${item.name ?? ''} ${item.issuer ?? ''}`)
      .join('\n'),
  }
}

function locationsForTerm(term, sections) {
  const found = []
  if (termInText(term, sections.experience)) found.push('experience')
  if (termInText(term, sections.projects)) found.push('projects')
  if (termInText(term, sections.summary)) found.push('summary')
  if (termInText(term, sections.skills)) found.push('skills')
  if (termInText(term, sections.title)) found.push('headline')
  if (termInText(term, sections.education)) found.push('education')
  if (termInText(term, sections.certifications)) found.push('certifications')
  return found
}

function strongestEvidence(locations) {
  if (locations.includes('experience')) return 1
  if (locations.includes('projects')) return 0.9
  if (locations.includes('summary')) return 0.75
  if (locations.includes('headline')) return 0.7
  if (locations.includes('skills')) return 0.55
  if (locations.includes('education') || locations.includes('certifications')) return 0.4
  return 0
}

/**
 * Add candidate evidence, supported/unsupported flags, and skill upgrades to a job profile.
 */
export function buildJobPlan(jobDescription, resume) {
  const profile = analyzeJobDescription(jobDescription)
  const sections = getResumeSections(resume)

  const keywords = profile.keywords.map((entry) => {
    const foundIn = locationsForTerm(entry.term, sections)
    return {
      ...entry,
      foundIn,
      supported: foundIn.length > 0,
      evidenceStrength: strongestEvidence(foundIn),
      inSkills: foundIn.includes('skills'),
      inExperience: foundIn.includes('experience') || foundIn.includes('projects'),
    }
  })

  const supported = keywords.filter((entry) => entry.supported)
  const gaps = keywords.filter((entry) => !entry.supported)
  const skillUpgrades = supported
    .filter((entry) => !entry.inSkills && !entry.soft)
    .slice(0, 12)

  return {
    ...profile,
    keywords,
    supported,
    gaps,
    skillUpgrades,
    sections,
  }
}

export function isResumeTitleMatch(profile, resume) {
  if (!profile.title) return { matched: true, target: '', current: resume.personal?.title ?? '' }
  const target = profile.title.toLowerCase()
  const current = String(resume.personal?.title ?? '').toLowerCase()

  if (!current) return { matched: false, target: profile.title, current: '' }
  if (target === current) return { matched: true, target: profile.title, current: resume.personal.title }

  const targetTokens = new Set(target.split(/[^a-z0-9+#./]+/).filter(Boolean))
  const currentTokens = new Set(current.split(/[^a-z0-9+#./]+/).filter(Boolean))
  const shared = [...targetTokens].filter((token) => currentTokens.has(token)).length
  const ratio = targetTokens.size ? shared / targetTokens.size : 0

  return {
    matched: ratio >= 0.6,
    target: profile.title,
    current: resume.personal?.title ?? '',
    ratio,
  }
}

/**
 * Validated skill additions: keywords that are supported by the resume but absent
 * from the skills section. Used by both ATS scoring and the resume agent.
 */
export function supportedSkillUpgrades(plan, resume) {
  return plan.skillUpgrades
    .map((entry) => entry.term)
    .filter((term, index, list) => list.indexOf(term) === index)
    .slice(0, 12)
}
