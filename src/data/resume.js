import { uid } from '../lib/utils'

export const SECTION_META = {
  summary: { title: 'Summary' },
  experience: { title: 'Experience' },
  projects: { title: 'Projects' },
  skills: { title: 'Skills' },
  education: { title: 'Education' },
  certifications: { title: 'Certifications' },
}

export const DEFAULT_SECTION_ORDER = [
  'summary',
  'experience',
  'projects',
  'skills',
  'education',
  'certifications',
]

export const CUSTOM_SECTION_PREFIX = 'custom:'

export const customSectionKey = (id) => `${CUSTOM_SECTION_PREFIX}${id}`

export const isCustomSectionKey = (value) =>
  typeof value === 'string' && value.startsWith(CUSTOM_SECTION_PREFIX)

export const customSectionIdFromKey = (value) =>
  isCustomSectionKey(value) ? value.slice(CUSTOM_SECTION_PREFIX.length) : ''

export function getCustomSection(resume, key) {
  const id = customSectionIdFromKey(key)
  if (!id) return null
  return (resume?.customSections ?? []).find((section) => section.id === id) ?? null
}

export function createSampleResume() {
  return {
    personal: {
      name: 'Jordan Lee',
      title: 'Senior Software Engineer',
      email: 'jordan.lee@example.com',
      phone: '+1 (415) 555-0142',
      location: 'San Francisco, CA',
      website: 'jordanlee.dev',
      github: 'github.com/jordanlee',
      linkedin: 'linkedin.com/in/jordanlee',
    },
    summary:
      'Senior full-stack engineer with 8+ years of experience building reliable web platforms at scale. Led teams to ship products used by millions, cut infrastructure costs by 40%, and mentor engineers into senior roles. Deep expertise in TypeScript, React, Node.js, and cloud-native systems.',
    experience: [
      {
        id: uid(),
        role: 'Senior Software Engineer',
        company: 'Stripe',
        location: 'San Francisco, CA',
        start: 'Mar 2021',
        end: 'Present',
        bullets: [
          'Led a team of 5 engineers to rebuild the merchant dashboard in React and TypeScript, reducing page load time by 63%.',
          'Designed an event-driven payout service on AWS that processes $2B+ annually with 99.99% uptime.',
          'Introduced contract testing across 14 services, cutting integration failures in production by 45%.',
          'Mentored 4 engineers through promotion cycles and established the frontend architecture guild.',
        ],
      },
      {
        id: uid(),
        role: 'Software Engineer',
        company: 'Airbnb',
        location: 'San Francisco, CA',
        start: 'Jun 2018',
        end: 'Feb 2021',
        bullets: [
          'Built a search ranking pipeline in Python and Spark serving 100M+ monthly searches, improving booking conversion by 8%.',
          'Migrated legacy REST endpoints to GraphQL, reducing client payload size by 35% and shipping time by 2 weeks per quarter.',
          'Owned the booking flow, driving improvements that lifted checkout completion by 11%.',
        ],
      },
      {
        id: uid(),
        role: 'Software Engineer',
        company: 'Cognizant',
        location: 'Austin, TX',
        start: 'Jul 2016',
        end: 'May 2018',
        bullets: [
          'Developed internal tooling in Node.js and React that saved operations teams 20+ hours per week.',
          'Automated CI/CD pipelines with Jenkins and Docker, reducing release time from hours to under 15 minutes.',
        ],
      },
    ],
    projects: [
      {
        id: uid(),
        name: 'DevPulse',
        tech: 'TypeScript, Next.js, PostgreSQL, Redis',
        link: 'github.com/jordanlee/devpulse',
        bullets: [
          'Open-source uptime and latency monitor with 2.4k GitHub stars and 40+ contributors.',
          'Built a time-series ingestion pipeline handling 50M events/day on a single VPS.',
        ],
      },
      {
        id: uid(),
        name: 'ResumeLM',
        tech: 'React, FastAPI, OpenAI API',
        link: 'resumelm.app',
        bullets: [
          'AI resume assistant used by 10k+ job seekers to tailor applications to job descriptions.',
          'Shipped in 6 weeks as a solo developer; maintained 99.9% uptime on Render.',
        ],
      },
    ],
    skills: [
      { id: uid(), category: 'Languages', items: 'TypeScript, JavaScript, Python, Go, SQL' },
      { id: uid(), category: 'Frameworks', items: 'React, Next.js, Node.js, Express, FastAPI' },
      { id: uid(), category: 'Infrastructure', items: 'AWS, Docker, Kubernetes, Terraform, PostgreSQL, Redis' },
      { id: uid(), category: 'Practices', items: 'System design, CI/CD, observability, mentoring, agile delivery' },
    ],
    education: [
      {
        id: uid(),
        degree: 'B.S. in Computer Science',
        school: 'University of Texas at Austin',
        location: 'Austin, TX',
        start: 'Aug 2012',
        end: 'May 2016',
        details: 'GPA 3.8/4.0 · Dean’s List · ACM Programming Team',
      },
    ],
    certifications: [
      { id: uid(), name: 'AWS Certified Solutions Architect – Associate', issuer: 'Amazon Web Services', year: '2023' },
      { id: uid(), name: 'Certified Kubernetes Application Developer', issuer: 'CNCF', year: '2022' },
    ],
    customSections: [],
    sectionOrder: DEFAULT_SECTION_ORDER,
  }
}

export function createBlankResume() {
  return {
    personal: {
      name: '',
      title: '',
      email: '',
      phone: '',
      location: '',
      website: '',
      github: '',
      linkedin: '',
    },
    summary: '',
    experience: [],
    projects: [],
    skills: [],
    education: [],
    certifications: [],
    customSections: [],
    sectionOrder: DEFAULT_SECTION_ORDER,
  }
}

export function createEmptyItem(type) {
  const base = { id: uid() }
  switch (type) {
    case 'experience':
      return { ...base, role: '', company: '', location: '', start: '', end: '', bullets: [''] }
    case 'projects':
      return { ...base, name: '', tech: '', link: '', bullets: [''] }
    case 'skills':
      return { ...base, category: '', items: '' }
    case 'education':
      return { ...base, degree: '', school: '', location: '', start: '', end: '', details: '' }
    case 'certifications':
      return { ...base, name: '', issuer: '', year: '', link: '' }
    case 'custom':
      return { ...base, title: '', items: [] }
    default:
      return base
  }
}
