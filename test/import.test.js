import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { createServer } from 'vite'

// Text as pdf.js hands it over: one visual line per line, so long bullets,
// skill lists and tech stacks arrive wrapped across two lines.
const WRAPPED_PDF_TEXT = `Alex Rao
Performance Test Engineer
alex.rao@example.com | +91 9000000000 | Hyderabad | github.com/alexrao
SUMMARY
Performance engineer working on load, stress and API testing with Splunk-based analysis of throughput.
SKILLS
Performance testing: Load testing, stress testing, UI flow testing, API testing, bottleneck analysis, performance
reporting
Tools: Apache JMeter, LoadRunner, Selenium, Postman
EXPERIENCE
Performance Test Engineer, Infosys, Hyderabad Jul 2025 - Present
• Performed API testing and validated downstream API integrations, including service communication and response
handling.
PROJECTS
Resume Builder | github.com/alexrao/resume-builder
React 19, Vite 6, Tailwind CSS 4, Node.js, JavaScript, lucide-react, OpenAI-compatible API, LocalStorage, PDF/DOCX
parsing
• Integrated an AI-powered resume optimization agent with local processing and an optional OpenAI-compatible
backend.
• Built an ATS scoring system to evaluate keyword coverage and readability.
EDUCATION
B.Tech in Computer Science, Vignan Institute of Information Technology | GPA 8.5 2021 - 2025
CERTIFICATIONS
• Claude Certified Architect - Professional, Anthropic (Nov 2026, valid to Nov 2027) | Verify on Credly
• CCNA, Cisco (2023)
• Full Stack Development, Udemy (2024)`

const US_TEXT = `Jordan Lee
Senior Software Engineer
jordan@example.com | (415) 555-0142 | San Francisco, CA | linkedin.com/in/jordanlee

EXPERIENCE
Senior Software Engineer | Stripe | San Francisco, CA | Jan 2021 – Present
- Led migration of the billing platform to event sourcing.
Software Engineer, Google, Mountain View, CA    2017 – 2020
- Designed data pipelines processing 2B events/day.

PROJECTS
Kanban Clone — github.com/jordan/kanban
TypeScript, Next.js, Postgres
- Real-time board with optimistic updates.

SKILLS
Languages: TypeScript, JavaScript, Python, Go, SQL

EDUCATION
B.S. Computer Science, Stanford University, 2013 – 2017

CERTIFICATIONS
Google Data Analytics Certificate, Coursera, 2022
Certified Kubernetes Administrator (CKA) | CNCF | 2021`

let vite
let parseResumeText

before(async () => {
  vite = await createServer({
    appType: 'custom',
    logLevel: 'silent',
    server: { middlewareMode: true },
  })
  ;({ parseResumeText } = await vite.ssrLoadModule('/src/lib/importResume.js'))
})

after(async () => {
  await vite?.close()
})

const parse = (text) => {
  const result = parseResumeText(text)
  return result.resume ?? result
}

test('wrapped skill lines stay in their group', () => {
  const resume = parse(WRAPPED_PDF_TEXT)
  assert.deepEqual(
    resume.skills.map((group) => group.category),
    ['Performance testing', 'Tools'],
  )
  assert.match(resume.skills[0].items, /performance reporting$/)
})

test('project title, link, wrapped tech and wrapped bullets', () => {
  const [project] = parse(WRAPPED_PDF_TEXT).projects
  assert.equal(project.name, 'Resume Builder')
  assert.equal(project.link, 'github.com/alexrao/resume-builder')
  assert.match(project.tech, /PDF\/DOCX parsing$/)
  assert.deepEqual(project.bullets, [
    'Integrated an AI-powered resume optimization agent with local processing and an optional OpenAI-compatible backend.',
    'Built an ATS scoring system to evaluate keyword coverage and readability.',
  ])
})

test('role, company and city split from a comma header', () => {
  const [role] = parse(WRAPPED_PDF_TEXT).experience
  assert.equal(role.role, 'Performance Test Engineer')
  assert.equal(role.company, 'Infosys')
  assert.equal(role.location, 'Hyderabad')
  assert.equal(role.bullets.length, 1)
  const [usRole, secondRole] = parse(US_TEXT).experience
  assert.equal(usRole.company, 'Stripe')
  assert.equal(secondRole.company, 'Google')
  assert.equal(secondRole.location, 'Mountain View, CA')
})

test('certification dates in brackets and issuers', () => {
  const certs = parse(WRAPPED_PDF_TEXT).certifications.map(({ name, issuer, year }) => ({
    name,
    issuer,
    year,
  }))
  assert.deepEqual(certs, [
    { name: 'Claude Certified Architect - Professional', issuer: 'Anthropic', year: '2026' },
    { name: 'CCNA', issuer: 'Cisco', year: '2023' },
    { name: 'Full Stack Development', issuer: 'Udemy', year: '2024' },
  ])
  const us = parse(US_TEXT).certifications
  assert.equal(us[0].issuer, 'Coursera')
  assert.equal(us[1].issuer, 'CNCF')
})

test('contact details: bracketed phone, no repo link as profile', () => {
  const { personal } = parse(US_TEXT)
  assert.equal(personal.phone, '(415) 555-0142')
  assert.equal(personal.github, '')
  assert.equal(personal.linkedin, 'linkedin.com/in/jordanlee')
  assert.equal(parse(WRAPPED_PDF_TEXT).personal.github, 'github.com/alexrao')
})
