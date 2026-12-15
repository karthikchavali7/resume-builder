import {
  createBlankResume,
  customSectionKey,
  DEFAULT_SECTION_ORDER,
  isCustomSectionKey,
} from '../data/resume'
import { uid } from './utils'

const SECTION_ALIASES = {
  summary: [
    'summary',
    'professional summary',
    'executive summary',
    'profile',
    'professional profile',
    'objective',
    'career objective',
    'professional objective',
    'career summary',
    'profile summary',
    'personal statement',
    'about',
    'about me',
  ],
  experience: [
    'experience',
    'work experience',
    'professional experience',
    'employment',
    'employment history',
    'work history',
    'career history',
    'relevant experience',
    'relevant work experience',
    'professional background',
    'industry experience',
    'employment experience',
  ],
  projects: [
    'projects',
    'personal projects',
    'selected projects',
    'project experience',
    'academic projects',
    'key projects',
    'technical projects',
    'side projects',
    'selected work',
    'personal work',
    'portfolio',
  ],
  skills: [
    'skills',
    'technical skills',
    'core skills',
    'key skills',
    'professional skills',
    'skills and tools',
    'skills & tools',
    'core competencies',
    'competencies',
    'technologies',
    'tools and technologies',
    'tools & technologies',
    'tech stack',
    'technology stack',
    'technical proficiencies',
    'proficiencies',
    'technical expertise',
    'technical skills and tools',
    'skills and expertise',
    'technical competencies',
    'core technical skills',
    'software skills',
    'tools',
    'expertise',
    'areas of expertise',
  ],
  education: [
    'education',
    'academic background',
    'educational background',
    'academics',
    'academic history',
    'academic qualifications',
    'education and training',
    'qualifications',
  ],
  certifications: [
    'certifications',
    'certification',
    'certificates',
    'licenses',
    'license',
    'licenses and certifications',
    'licenses & certifications',
    'certifications and licenses',
    'certifications & licenses',
    'professional certifications',
    'awards',
    'honors',
    'honors and awards',
    'honors & awards',
  ],
}

const HEADING_LOOKUP = new Map()
for (const [id, aliases] of Object.entries(SECTION_ALIASES)) {
  for (const alias of aliases) HEADING_LOOKUP.set(normalizeHeading(alias), id)
}

// Common headings that do not map to one of the app's structured sections.
// They are preserved as custom sections instead of being dropped.
const CUSTOM_HEADING_HINTS = new Set(
  [
    'publications',
    'publication',
    'research',
    'research experience',
    'languages',
    'language',
    'interests',
    'hobbies',
    'references',
    'volunteer',
    'volunteering',
    'volunteer experience',
    'volunteer work',
    'activities',
    'leadership',
    'leadership experience',
    'memberships',
    'affiliations',
    'professional affiliations',
    'speaking',
    'talks',
    'presentations',
    'patents',
    'training',
    'courses',
    'coursework',
    'open source',
    'open-source',
    'achievements',
    'key achievements',
    'selected achievements',
    'awards',
    'honors',
    'awards and honors',
    'honors and awards',
    'awards & honors',
    'honors & awards',
    'professional development',
    'additional information',
    'personal information',
  ].map(normalizeHeading),
)

const PERSONAL_HEADING_HINTS = new Set(
  ['contact', 'contact information', 'personal details', 'personal information'].map(normalizeHeading),
)

// A contact block is header information, not a resume section. Treat these
// headings as preamble so the contact fields can still be detected.
const CONTACT_HEADING_HINTS = new Set(
  ['contact', 'contact information', 'contact details', 'personal details', 'personal contact'].map(
    normalizeHeading,
  ),
)

const CUSTOM_HEADING_RE =
  /\b(publications?|research|languages?|interests?|hobbies|references?|volunteer(?:ing)?|activities|leadership|memberships?|affiliations?|speaking|talks|presentations|patents?|training|courses?|coursework|achievements?|awards?|honors?|open[\s-]source|additional information|personal information|writing|portfolio|licenses?)\b/i

const NAME_EXCLUDE_RE =
  /\b(resume|curriculum vitae|cv|contact|summary|profile|experience|employment|education|skills|projects|certifications?|publications?|research|languages?|interests?|hobbies|references|volunteer|activities|awards?|honors?|leadership|memberships?|affiliations?|speaking|patents?|training|courses?|additional information)\b/i

const MONTH =
  '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)'
const DATE_TOKEN = `(?:${MONTH}\\.?\\s+\\d{4}|\\d{1,2}\\/\\d{4}|(?:19|20)\\d{2})`
const DATE_RANGE_RE = new RegExp(
  `(${DATE_TOKEN})\\s*(?:-|–|—|to|through)\\s*(${DATE_TOKEN}|present|current|now)`,
  'i',
)
const DATE_TOKEN_RE = new RegExp(DATE_TOKEN, 'i')

const BULLET_RE = /^\s*(?:[-*•●▪◦‣·]|\d+[.)])\s+/u
const ROLE_RE =
  /\b(engineer|developer|manager|analyst|designer|scientist|consultant|architect|lead|director|specialist|associate|intern|founder|owner|administrator|coordinator|officer|executive|recruiter|marketer|accountant|attorney|nurse|teacher|professor|researcher|strategist|producer|editor|writer|artist|technician|supervisor|head|president|chief|cto|ceo|cfo|coo)\b/i
const ROLE_VERB_RE =
  /^(?:led|managed|built|developed|designed|collaborated|improved|created|implemented|owned|drove|partnered|supported|delivered|launched|reduced|increased|mentored|worked|architected|automated|migrated|scaled|optimized|maintained|coordinated|established|founded|spearheaded)\b/i
const DEGREE_RE =
  /\b(?:bachelor(?:'s)?|master(?:'s)?|doctorate|ph\.?\s?d|mba|bca|mca|b\.?\s?s\.?\s?c|m\.?\s?s\.?\s?c|b\.?\s?s|m\.?\s?s|b\.?\s?tech|m\.?\s?tech|b\.?\s?e|m\.?\s?e|b\.?\s?com|m\.?\s?com|b\.?\s?a|m\.?\s?a|b\.?\s?ed|m\.?\s?ed|llb|llm|mbbs|b\.?\s?pharm|associate(?:'s)?|diploma|degree|graduated)\b/i
const SCHOOL_RE =
  /\b(university|college|institute|school|academy|polytechnic|faculty|department)\b/i
const COMPANY_SUFFIX_RE =
  /\b(inc|llc|ltd|corp|corporation|company|technologies|technology|solutions|systems|labs|group|consulting|agency|studio|partners|holdings|ventures)\b/i
const CERT_LEVEL_RE =
  /^(?:associate|professional|expert|specialist|specialty|level|foundation|practitioner|advanced|basic|intermediate)$/i
const ISSUER_RE =
  /\b(inc|llc|ltd|corp|corporation|company|technologies|technology|solutions|systems|labs|group|consulting|agency|studio|partners|holdings|ventures|institute|university|college|academy|foundation|association|society|services|networks|security|cloud)\b/i

const KNOWN_ISSUER_RE =
  /^(?:anthropic|openai|aws|amazon(?: web services)?|microsoft|google(?: cloud)?|oracle|cisco|comptia|ibm|meta|salesforce|hashicorp|cncf|linux foundation|isc2|\(isc\)2|isaca|pmi|red hat|vmware|databricks|snowflake|mongodb|docker|atlassian|scrum\.org|scrum alliance|axelos|udemy|coursera|edx|udacity|linkedin(?: learning)?|nptel|infosys(?: springboard)?|great learning|simplilearn|hackerrank|freecodecamp|datacamp|tableau|sap|servicenow|kubernetes|github|gitlab|nvidia|deeplearning\.ai)$/i

function cleanLine(value) {
  return String(value ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/[\u200b-\u200d\uFEFF]/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim()
}

function normalizeHeading(value) {
  return cleanLine(value)
    .replace(/^[#>*_\-–—\s•●▪◦‣·]+/, '')
    .replace(/^\d{1,2}[.)]\s+/, '')
    .replace(/[:\s]+$/, '')
    .replace(/&/g, 'and')
    .replace(/\s+/g, ' ')
    .toUpperCase()
}

function isBullet(value) {
  return BULLET_RE.test(String(value ?? '')) || /^\s*[–—]\s+/.test(String(value ?? ''))
}

function stripBullet(value) {
  return cleanLine(String(value ?? '').replace(BULLET_RE, '').replace(/^\s*[–—]\s+/, ''))
}

// PDF text comes out one visual line at a time, so a long bullet, skill list or
// tech stack that wrapped arrives as two lines. Rejoin a line with the one
// before it when it continues mid-sentence: it starts lowercase, is not a
// bullet, and the line before ran long without ending a sentence.
const WRAP_MIN_CHARS = 45

function joinWrappedLines(lines) {
  const out = []
  for (const raw of lines) {
    const line = cleanLine(raw)
    const previous = out[out.length - 1]
    if (
      line &&
      previous &&
      !isBullet(raw) &&
      /^[a-z(]/.test(line) &&
      stripBullet(previous).length >= WRAP_MIN_CHARS &&
      !/[.!?:]$/.test(previous)
    ) {
      out[out.length - 1] = `${previous} ${line}`
      continue
    }
    out.push(line)
  }
  return out
}

function wordCount(value) {
  const text = cleanLine(value)
  return text ? text.split(/\s+/).length : 0
}

function titleCaseIfShouting(value) {
  const text = cleanLine(value)
  if (!text || text !== text.toUpperCase() || text.length < 3) return text
  return text
    .toLocaleLowerCase()
    .replace(/(^|[\s'’.-])(\p{L})/gu, (_, separator, letter) => separator + letter.toLocaleUpperCase())
}

function displayHeading(value) {
  const text = cleanLine(value)
  if (!text || text !== text.toUpperCase()) return text
  return titleCaseIfShouting(text)
    .replace(/\bAi\b/g, 'AI')
    .replace(/\bApi\b/g, 'API')
    .replace(/\bApis\b/g, 'APIs')
    .replace(/\bAws\b/g, 'AWS')
    .replace(/\bCv\b/g, 'CV')
    .replace(/\bDevops\b/g, 'DevOps')
    .replace(/\bGcp\b/g, 'GCP')
    .replace(/\bHr\b/g, 'HR')
    .replace(/\bIt\b/g, 'IT')
    .replace(/\bMl\b/g, 'ML')
    .replace(/\bNlp\b/g, 'NLP')
    .replace(/\bSql\b/g, 'SQL')
    .replace(/\bUi\b/g, 'UI')
    .replace(/\bUx\b/g, 'UX')
}

function normalizeDate(value) {
  return cleanLine(value)
    .replace(/[.,;]+$/, '')
    .replace(/\s+/g, ' ')
    .replace(/^current$/i, 'Present')
    .replace(/^now$/i, 'Present')
}

function splitDates(value, mode = 'experience') {
  let rest = cleanLine(value)
  let start = ''
  let end = ''

  const range = rest.match(DATE_RANGE_RE)
  if (range) {
    start = normalizeDate(range[1])
    end = normalizeDate(range[2])
    rest = cleanLine(rest.replace(range[0], ' '))
    return { start, end, rest }
  }

  const single = rest.match(DATE_TOKEN_RE)
  if (single) {
    const date = normalizeDate(single[0])
    if (mode === 'education') end = date
    else start = date
    rest = cleanLine(rest.replace(single[0], ' '))
  }

  return { start, end, rest }
}

function normalizeUrl(value) {
  return cleanLine(value)
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/[),.;]+$/, '')
    .replace(/\/+$/, '')
}

function findUrl(value) {
  return findUrls(value)[0] ?? ''
}

function findUrls(value) {
  const text = cleanLine(value)
  const found = []
  const add = (candidate) => {
    const normalized = normalizeUrl(candidate)
    if (normalized && !found.includes(normalized)) found.push(normalized)
  }

  for (const match of text.matchAll(/(?:https?:\/\/|www\.)[^\s,;]+/gi)) {
    add(match[0])
  }
  for (const match of text.matchAll(/(?:linkedin\.com|github\.com)\/[^\s,;]+/gi)) {
    add(match[0])
  }
  for (const part of text.split(/\s*(?:\||,|;)\s*/)) {
    if (!/^(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s,;]*)?$/i.test(part)) continue
    const tld = part.split('.').pop()?.toLowerCase() ?? ''
    if (['js', 'ts', 'jsx', 'tsx', 'json', 'css', 'html', 'md', 'py', 'java', 'rb', 'go', 'rs', 'sh', 'yml', 'yaml', 'sql'].includes(tld)) {
      continue
    }
    add(part)
  }

  return found
}

const US_STATES = new Set(
  [
    'Alabama',
    'Alaska',
    'Arizona',
    'Arkansas',
    'California',
    'Colorado',
    'Connecticut',
    'Delaware',
    'Florida',
    'Georgia',
    'Hawaii',
    'Idaho',
    'Illinois',
    'Indiana',
    'Iowa',
    'Kansas',
    'Kentucky',
    'Louisiana',
    'Maine',
    'Maryland',
    'Massachusetts',
    'Michigan',
    'Minnesota',
    'Mississippi',
    'Missouri',
    'Montana',
    'Nebraska',
    'Nevada',
    'New Hampshire',
    'New Jersey',
    'New Mexico',
    'New York',
    'North Carolina',
    'North Dakota',
    'Ohio',
    'Oklahoma',
    'Oregon',
    'Pennsylvania',
    'Rhode Island',
    'South Carolina',
    'South Dakota',
    'Tennessee',
    'Texas',
    'Utah',
    'Vermont',
    'Virginia',
    'Washington',
    'West Virginia',
    'Wisconsin',
    'Wyoming',
    'District of Columbia',
    // Common non-US states/provinces/regions used in "City, Region" headers.
    'Andhra Pradesh',
    'Arunachal Pradesh',
    'Assam',
    'Bihar',
    'Chhattisgarh',
    'Goa',
    'Gujarat',
    'Haryana',
    'Himachal Pradesh',
    'Jharkhand',
    'Karnataka',
    'Kerala',
    'Madhya Pradesh',
    'Maharashtra',
    'Manipur',
    'Meghalaya',
    'Mizoram',
    'Nagaland',
    'Odisha',
    'Punjab',
    'Rajasthan',
    'Sikkim',
    'Tamil Nadu',
    'Telangana',
    'Tripura',
    'Uttar Pradesh',
    'Uttarakhand',
    'West Bengal',
    'Delhi',
    'Jammu and Kashmir',
    'Ladakh',
    'Puducherry',
    'Ontario',
    'Quebec',
    'British Columbia',
    'Alberta',
    'Manitoba',
    'Saskatchewan',
    'Nova Scotia',
    'New Brunswick',
    'Newfoundland and Labrador',
    'Prince Edward Island',
    'New South Wales',
    'Victoria',
    'Queensland',
    'Western Australia',
    'South Australia',
    'Tasmania',
    'Australian Capital Territory',
    'Northern Territory',
  ].map(normalizeHeading),
)

const COUNTRY_NAMES = new Set(
  [
    'United States',
    'United States of America',
    'USA',
    'US',
    'Canada',
    'Mexico',
    'Brazil',
    'Argentina',
    'Chile',
    'Colombia',
    'Peru',
    'United Kingdom',
    'UK',
    'England',
    'Scotland',
    'Wales',
    'Northern Ireland',
    'Ireland',
    'Germany',
    'France',
    'Spain',
    'Portugal',
    'Italy',
    'Netherlands',
    'Belgium',
    'Switzerland',
    'Austria',
    'Sweden',
    'Norway',
    'Denmark',
    'Finland',
    'Iceland',
    'Poland',
    'Czech Republic',
    'Czechia',
    'Slovakia',
    'Hungary',
    'Romania',
    'Bulgaria',
    'Greece',
    'Croatia',
    'Serbia',
    'Ukraine',
    'Turkey',
    'Russia',
    'India',
    'Pakistan',
    'Bangladesh',
    'Sri Lanka',
    'Nepal',
    'China',
    'Japan',
    'South Korea',
    'Korea',
    'Taiwan',
    'Hong Kong',
    'Singapore',
    'Malaysia',
    'Indonesia',
    'Philippines',
    'Thailand',
    'Vietnam',
    'Australia',
    'New Zealand',
    'South Africa',
    'Nigeria',
    'Kenya',
    'Egypt',
    'Morocco',
    'Ghana',
    'Israel',
    'United Arab Emirates',
    'UAE',
    'Saudi Arabia',
    'Qatar',
    'Kuwait',
    'Bahrain',
    'Oman',
    'Lebanon',
    'Jordan',
  ].map(normalizeHeading),
)

const SINGLE_LOCATIONS = new Set(
  [
    'Singapore',
    'London',
    'Berlin',
    'Toronto',
    'Vancouver',
    'Montreal',
    'Sydney',
    'Melbourne',
    'Auckland',
    'Dubai',
    'Abu Dhabi',
    'Tokyo',
    'Seoul',
    'Shanghai',
    'Beijing',
    'Hong Kong',
    'Bangkok',
    'Kuala Lumpur',
    'Jakarta',
    'Manila',
    'Mumbai',
    'Delhi',
    'Delhi NCR',
    'New Delhi',
    'Noida',
    'Gurugram',
    'Gurgaon',
    'Bengaluru',
    'Bangalore',
    'Hyderabad',
    'Chennai',
    'Pune',
    'Kolkata',
    'Ahmedabad',
    'Jaipur',
    'Kochi',
    'Thiruvananthapuram',
    'Coimbatore',
    'Indore',
    'Chandigarh',
    'Nagpur',
    'Surat',
    'Vadodara',
    'Lucknow',
    'Kanpur',
    'Bhopal',
    'Patna',
    'Ranchi',
    'Guwahati',
    'Bhubaneswar',
    'Visakhapatnam',
    'Mysuru',
    'Mangaluru',
    'Dehradun',
    'Madurai',
    'Kozhikode',
    'Thrissur',
    'Manchester',
    'Birmingham',
    'Edinburgh',
    'Glasgow',
    'Bristol',
    'Leeds',
    'Liverpool',
    'Newcastle',
    'Nottingham',
    'Cambridge',
    'Oxford',
    'Austin',
    'Seattle',
    'Boston',
    'New York',
    'San Francisco',
    'Los Angeles',
    'San Diego',
    'Chicago',
    'Dallas',
    'Houston',
    'Atlanta',
    'Denver',
    'Phoenix',
    'Portland',
    'Miami',
    'Washington DC',
    'Amsterdam',
    'Paris',
    'Dublin',
    'Zurich',
    'Geneva',
    'Munich',
    'Frankfurt',
    'Madrid',
    'Barcelona',
    'Lisbon',
    'Milan',
    'Rome',
    'Stockholm',
    'Oslo',
    'Copenhagen',
    'Helsinki',
    'Warsaw',
    'Prague',
    'Vienna',
    'Brussels',
    'Sao Paulo',
    'Mexico City',
    'Buenos Aires',
    'Cape Town',
    'Johannesburg',
  ].map(normalizeHeading),
)

function isLocation(value) {
  const text = cleanLine(value)
  if (!text) return false
  if (/^(?:remote|hybrid|on-?site)$/i.test(text)) return true
  if (/^(?:remote|hybrid)\s*[-–—]\s*/i.test(text)) return true
  if (SINGLE_LOCATIONS.has(normalizeHeading(text))) return true

  const parts = text.split(',').map((part) => part.trim())
  if (parts.length < 2 || parts.length > 3) return false
  const tail = parts[parts.length - 1]
  if (
    COMPANY_SUFFIX_RE.test(tail) ||
    ROLE_RE.test(tail) ||
    /^(?:inc|llc|ltd|corp|co|company)\.?$/i.test(tail) ||
    /^(?:jr|sr|ii|iii|iv|md|ph\.?d|esq)\.?$/i.test(tail)
  ) {
    return false
  }
  if (
    parts.length === 2 &&
    /^[A-Z][a-z]+(?:\s+[A-Z][a-z]+)+$/.test(parts[0]) &&
    /^[A-Z][a-z]+\.?$/.test(tail)
  ) {
    // Avoid treating "First Last, Jr." or "First Last, PhD" as a city/state.
    return false
  }
  if (
    parts.some((part) =>
      /^(?:inc|llc|ltd|corp|corporation|co|company)\.?$/i.test(part),
    )
  ) {
    return false
  }
  const usState = /^[A-Z]{2}$/.test(tail)
  const tailKnown =
    US_STATES.has(normalizeHeading(tail)) || COUNTRY_NAMES.has(normalizeHeading(tail))
  const firstKnown = SINGLE_LOCATIONS.has(normalizeHeading(parts[0]))
  if (!usState && !tailKnown && !firstKnown) return false
  if (ROLE_RE.test(text)) return false
  return parts.every((part) => /^[A-Za-z0-9 .'()/&-]+$/.test(part))
}

function findLocationInText(value) {
  const text = stripFieldLabels(cleanLine(value))
  if (!text) return ''
  const remote = text.match(/\b(?:remote|hybrid)\b/i)
  if (remote) return remote[0]

  const segments = text
    .split(/\s*(?:\||·|—|–|\t)\s*/)
    .map((part) => stripFieldLabels(part))
    .filter(Boolean)
  for (const part of segments) {
    if (isLocation(part)) return part
  }

  // A comma-separated header can contain name, title, and location. Test each
  // two- or three-part window rather than treating the whole line as a place.
  const commaParts = text
    .split(',')
    .map((part) => stripFieldLabels(part))
    .filter(Boolean)
  // Prefer the shortest window, so "Google, Mountain View, CA" yields
  // "Mountain View, CA" and leaves the company alone.
  for (let width = 2; width <= 3; width += 1) {
    for (let index = 0; index + width <= commaParts.length; index += 1) {
      const candidate = commaParts.slice(index, index + width).join(', ')
      if (isLocation(candidate)) return candidate
    }
  }
  // "Engineer, Infosys, Hyderabad": a known city on its own after the company.
  for (const segment of segments) {
    const parts = segment.split(',').map((part) => cleanLine(part)).filter(Boolean)
    const last = parts[parts.length - 1]
    if (parts.length > 1 && last && SINGLE_LOCATIONS.has(normalizeHeading(last))) return last
  }
  return ''
}

function extractLocation(value) {
  return findLocationInText(value)
}

function removeLocation(value) {
  const location = extractLocation(value)
  if (!location) return cleanLine(value)
  return cleanLine(
    value
      .replace(new RegExp(location.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '')
      .replace(/\s*\|\s*/g, ' | '),
  ).replace(/^[|,\s]+|[|,\s]+$/g, '')
}

function splitHeaderParts(value) {
  return cleanLine(value)
    .split(/\s*(?:\||—|–|\s-\s|\s+at\s+|\t)\s*/i)
    .map((part) => cleanLine(part))
    .filter(Boolean)
}

function looksLikeRoleTitle(value) {
  const text = cleanLine(value)
  if (!text || text.length > 90 || wordCount(text) > 12 || isBullet(text)) return false
  if (ROLE_VERB_RE.test(text)) return false
  return ROLE_RE.test(text) && !/[.!?]$/.test(text)
}

function looksLikeCompany(value) {
  const text = cleanLine(value)
  if (!text || text.length > 100 || wordCount(text) > 14 || isBullet(text)) return false
  if (COMPANY_SUFFIX_RE.test(text)) return true
  return text === text.toUpperCase() && /[A-Z]/.test(text) && wordCount(text) <= 6
}

function looksLikeHeader(value) {
  const text = cleanLine(value)
  if (!text || isBullet(text) || text.length > 120) return false
  return (
    looksLikeRoleTitle(text) ||
    looksLikeCompany(text) ||
    Boolean(splitDates(text).start || splitDates(text).end) ||
    /\s(?:\||—|–)\s|\s-\s/i.test(text)
  )
}

function looksLikeCustomHeading(line, hasCurrentSection) {
  const text = cleanLine(line)
  if (!text || text.length > 56 || isBullet(text) || /[.!?]$/.test(text)) return false
  if (/\d|@|https?:|www\.|\//i.test(text)) return false
  if (findUrl(text) || isLocation(text)) return false
  if (splitDates(text).start || splitDates(text).end) return false

  const normalized = normalizeHeading(text)
  if (HEADING_LOOKUP.has(normalized)) return false

  const words = wordCount(text)
  if (words > 5) return false
  if (/[,;]/.test(text)) return false
  if (text.endsWith(':')) return true

  const allCaps = text === text.toUpperCase() && /[A-Z]/.test(text)
  const titleCase = words > 1 && text
    .split(/\s+/)
    .every(
      (word) =>
        /^[A-Z]/.test(word) ||
        /^(?:and|or|of|the|for|in|to|with|&)$/i.test(word),
    )

  const exactHint =
    CUSTOM_HEADING_HINTS.has(normalized) || PERSONAL_HEADING_HINTS.has(normalized)

  // Known extra-section names are safe even before the first structured
  // section. Regex matches require heading-style capitalization so a line of
  // prose that happens to contain "languages" or "writing" is not split out.
  if (exactHint) {
    return !looksLikeRoleTitle(text)
  }
  if (CUSTOM_HEADING_RE.test(text) && (allCaps || titleCase)) {
    return !looksLikeRoleTitle(text)
  }

  if (!allCaps) return false
  if (looksLikeRoleTitle(text) || looksLikeCompany(text)) return false
  if (!hasCurrentSection) return text.length >= 8 && !isLikelyPersonName(text)
  return true
}

function parseExperienceHeader(headerLines) {
  const joined = headerLines.map(cleanLine).filter(Boolean).join(' | ')
  if (!joined) return { role: '', company: '', location: '', start: '', end: '' }

  const dateInfo = splitDates(joined, 'experience')
  const location = extractLocation(dateInfo.rest)
  const cleaned = removeLocation(dateInfo.rest)
  let parts = splitHeaderParts(cleaned)

  if (parts.length === 1 && parts[0].includes(',')) {
    const commaParts = parts[0]
      .split(',')
      .map((part) => cleanLine(part))
      .filter(Boolean)
    if (commaParts.length === 2 && (looksLikeRoleTitle(commaParts[0]) || looksLikeRoleTitle(commaParts[1]))) {
      parts = commaParts
    }
  }

  let role = ''
  let company = ''

  if (parts.length === 1) {
    if (looksLikeRoleTitle(parts[0])) role = parts[0]
    else company = parts[0]
  } else if (parts.length > 1) {
    const rolePart = parts.find((part) => looksLikeRoleTitle(part))
    if (rolePart) {
      role = rolePart
      company = parts.find((part) => part !== rolePart && !isLocation(part)) ?? ''
    } else {
      role = parts[0]
      company = parts[1] ?? ''
    }
  }

  if (role === company) company = ''
  if (!role && looksLikeRoleTitle(company)) {
    role = company
    company = ''
  }

  const trimConnector = (value) =>
    cleanLine(value)
      .replace(/\s+(?:at|from|in|with|for|to|of)$/i, '')
      .replace(/^[|,\s]+|[|,\s]+$/g, '')
      .trim()

  return {
    role: trimConnector(role),
    company: trimConnector(company),
    location: cleanLine(location),
    start: dateInfo.start,
    end: dateInfo.end,
  }
}

function finalizeExperience(entry) {
  if (!entry) return null
  const header = parseExperienceHeader(entry.headerLines)
  const bullets = entry.bullets
    .map(cleanLine)
    .filter(Boolean)
    .slice(0, 30)
  if (!header.role && !header.company && !bullets.length) return null
  return {
    id: uid(),
    role: header.role,
    company: header.company,
    location: header.location,
    start: header.start,
    end: header.end,
    bullets: bullets.length ? bullets : [''],
  }
}

function parseExperience(lines) {
  const entries = []
  let current = null

  const flush = () => {
    const parsed = finalizeExperience(current)
    if (parsed) entries.push(parsed)
    current = null
  }

  for (const raw of lines) {
    const line = cleanLine(raw)
    if (!line) {
      if (current?.bullets.length) flush()
      continue
    }

    if (isBullet(line)) {
      if (!current) current = { headerLines: [], bullets: [] }
      current.bullets.push(stripBullet(line))
      continue
    }

    if (
      current?.bullets.length &&
      /^(?:technologies|tech stack|tools|stack|environment|skills)\s*:/i.test(line)
    ) {
      current.bullets.push(line)
      continue
    }

    const dates = splitDates(line, 'experience')
    const startsNew =
      current &&
      current.bullets.length > 0 &&
      (Boolean(dates.start || dates.end) ||
        looksLikeRoleTitle(line) ||
        looksLikeCompany(line) ||
        /\s(?:\||—|–)\s|\s-\s/i.test(line))

    if (startsNew) flush()
    if (!current) current = { headerLines: [], bullets: [] }

    if (current.bullets.length) {
      if (looksLikeRoleTitle(line) || looksLikeCompany(line) || dates.start || dates.end) {
        flush()
        current = { headerLines: [line], bullets: [] }
      } else {
        current.bullets[current.bullets.length - 1] = cleanLine(
          `${current.bullets[current.bullets.length - 1]} ${line}`,
        )
      }
    } else if (current.headerLines.length < 4) {
      current.headerLines.push(line)
    } else {
      current.bullets.push(line)
    }
  }

  flush()

  const merged = []
  for (const entry of entries) {
    const blankHeader = !entry.role && !entry.company && !entry.start && !entry.end
    if (blankHeader && merged.length) {
      const previous = merged[merged.length - 1]
      previous.bullets = [
        ...previous.bullets.filter(Boolean),
        ...entry.bullets.filter(Boolean),
      ]
    } else {
      merged.push(entry)
    }
  }
  return merged
}

function parseSkills(lines) {
  const groups = []
  const byCategory = new Map()
  const seen = new Set()

  const addGroup = (category, items) => {
    const cleanCategory = cleanLine(category) || 'Skills'
    const key = cleanCategory.toLowerCase()
    if (!byCategory.has(key)) {
      const group = { id: uid(), category: cleanCategory, items: '' }
      byCategory.set(key, group)
      groups.push(group)
    }
    const group = byCategory.get(key)
    const current = group.items
      ? group.items
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
      : []
    for (const item of items) {
      const normalized = item.toLowerCase()
      if (seen.has(normalized)) continue
      seen.add(normalized)
      current.push(item)
    }
    group.items = current.join(', ')
  }

  for (const raw of joinWrappedLines(lines)) {
    let line = stripBullet(raw)
    if (!line) continue
    if (HEADING_LOOKUP.get(normalizeHeading(line)) === 'skills') continue

    let category = ''
    const colon = line.match(/^([A-Za-z][A-Za-z &/+.-]{0,34}):\s*(.+)$/)
    if (colon) {
      category = colon[1]
      line = colon[2]
    } else {
      const dash = line.match(/^([A-Za-z][A-Za-z &/+.-]{0,34})\s*[—–|]\s*(.+)$/)
      if (dash && !looksLikeRoleTitle(dash[1])) {
        category = dash[1]
        line = dash[2]
      }
    }

    const items = line
      .split(/\s*(?:,|;|\||•|·|\s\/\s|\t)\s*/)
      .map((item) => cleanLine(item).replace(/^(?:and|&)\s+/i, ''))
      .filter((item) => {
        if (!item || item.length > 70) return false
        if (!/[A-Za-z0-9]/.test(item)) return false
        if (/^(?:and|or|etc\.?)$/i.test(item)) return false
        if (/^(?:19|20)\d{2}$/.test(item)) return false
        return wordCount(item) <= 8
      })

    if (items.length) addGroup(category, items)
  }

  return groups
}

function splitDegreeAndSchool(value) {
  const text = cleanLine(value)
  if (!text || !DEGREE_RE.test(text)) return null
  const segments = text
    .split(/\s*(?:,|\||—|–|\s-\s)\s*/)
    .map((part) => cleanLine(part))
    .filter(Boolean)
  if (segments.length < 2) return null
  const looksLikeSchoolish = (part) => {
    if (DEGREE_RE.test(part)) return false
    if (SCHOOL_RE.test(part)) return true
    return (
      /^[A-Z][A-Za-z.'& -]{2,40}$/.test(part) &&
      !/\b(?:gpa|honors?|magna|summa|cum laude|minor|major|focus|thesis)\b/i.test(part)
    )
  }
  const schoolPart = segments.find(looksLikeSchoolish)
  const degreePart =
    segments.find((part) => DEGREE_RE.test(part) && part !== schoolPart) ??
    segments.find((part) => DEGREE_RE.test(part))
  if (!schoolPart || !degreePart) return null
  return {
    degree: degreePart,
    school: schoolPart,
    rest: segments
      .filter((part) => part !== schoolPart && part !== degreePart)
      .join(', '),
  }
}

function parseEducationBlock(lines) {
  const entry = {
    id: uid(),
    degree: '',
    school: '',
    location: '',
    start: '',
    end: '',
    details: '',
  }
  const details = []

  for (const raw of lines) {
    let line = stripBullet(raw)
    if (!line) continue

    const dates = splitDates(line, 'education')
    if (dates.start) entry.start = dates.start
    if (dates.end) entry.end = dates.end
    const rawRest = cleanLine(dates.rest)
    const wholeLineLocation = extractLocation(rawRest)
    const locationIsWholeLine =
      Boolean(wholeLineLocation) &&
      wholeLineLocation.toLowerCase() === rawRest.toLowerCase()
    const location = locationIsWholeLine ? '' : wholeLineLocation
    line = locationIsWholeLine ? rawRest : removeLocation(rawRest)

    const combined = splitDegreeAndSchool(line)
    if (combined && (!entry.degree || !entry.school)) {
      if (!entry.degree) entry.degree = combined.degree
      if (!entry.school) entry.school = combined.school
      if (combined.rest && !entry.location && isLocation(combined.rest)) {
        entry.location = combined.rest
      } else if (combined.rest) {
        details.push(combined.rest)
      }
      if (location && !entry.location) entry.location = location
      continue
    }

    if (!entry.degree && DEGREE_RE.test(line)) {
      entry.degree = line
      if (location && !entry.location) entry.location = location
      continue
    }
    if (!entry.school && SCHOOL_RE.test(line)) {
      entry.school = line
      if (location && !entry.location) entry.location = location
      continue
    }
    if (!entry.location && location && !line) {
      entry.location = location
      continue
    }
    if (!entry.degree && !entry.school && details.length === 0) {
      entry.degree = line
      if (location && !entry.location) entry.location = location
      continue
    }
    if (line) details.push(line)
  }

  if (!entry.degree && details.length) entry.degree = details.shift()
  if (!entry.school && details.length && SCHOOL_RE.test(details[0])) {
    entry.school = details.shift()
  }
  entry.details = details.join(' · ')
  if (!entry.degree && !entry.school && !entry.details) return null
  return entry
}

function parseEducation(lines) {
  const entries = []
  let current = []

  const flush = () => {
    const parsed = parseEducationBlock(current)
    if (parsed) entries.push(parsed)
    current = []
  }

  for (const raw of lines) {
    const line = cleanLine(raw)
    if (!line) continue

    const dates = splitDates(line, 'education')
    const hasDate = Boolean(dates.start || dates.end)
    const isDegree = DEGREE_RE.test(line)
    const isSchool = SCHOOL_RE.test(line)
    const currentHasDegree = current.some((item) => DEGREE_RE.test(item))
    const currentHasSchool = current.some((item) => SCHOOL_RE.test(item))

    if (
      current.length &&
      ((isDegree && currentHasDegree) ||
        (isSchool && currentHasSchool) ||
        (hasDate && current.some((item) => /(?:19|20)\d{2}/.test(item))))
    ) {
      flush()
    }

    current.push(line)
  }

  flush()
  return entries
}

function looksLikeTechList(value) {
  const text = cleanLine(value)
  if (!text) return false
  if (/^(?:tech(?:nologies)?|stack|built with|tools)\s*:/i.test(text)) return true
  if (looksLikeRoleTitle(text) || /[.!?]$/.test(text)) return false
  const items = text.split(/\s*(?:,|\||·|\s\/\s)\s*/).filter(Boolean)
  return items.length >= 2 && items.every((item) => wordCount(item) <= 6)
}

function looksLikeProjectTitle(value) {
  const text = cleanLine(value)
  if (!text || text.length < 2 || text.length > 70) return false
  if (wordCount(text) > 7 || /[.!?]$/.test(text)) return false
  if (!/^[A-Z0-9][A-Za-z0-9 &/+.'’()_-]*$/.test(text)) return false
  if (isLocation(text) || looksLikeRoleTitle(text)) return false
  if (/^(?:impact|result|results|role|tech|stack|tools|technologies|built with|achievements?|responsibilities|summary)\b/i.test(text)) {
    return false
  }
  return !ROLE_VERB_RE.test(text)
}

function parseProjectBlock(lines) {
  const project = {
    id: uid(),
    name: '',
    tech: '',
    link: '',
    bullets: [],
  }
  const leftover = []

  for (const raw of lines) {
    const bullet = isBullet(raw)
    const line = stripBullet(raw)
    if (!line) continue

    if (bullet) {
      const titled = line.match(/^([^:]{2,80}):\s+(.+)$/)
      if (!project.name && titled && !looksLikeRoleTitle(titled[1])) {
        project.name = cleanLine(titled[1])
        project.bullets.push(cleanLine(titled[2]))
      } else {
        project.bullets.push(line)
      }
      continue
    }

    // A bare "Node.js"-style token can look like a domain, so only trust a URL
    // in a tech-list-shaped line when it is unmistakably a link.
    const explicitUrl = /(?:https?:\/\/|www\.|github\.com\/|gitlab\.com\/|linkedin\.com\/)/i.test(line)
    const url = explicitUrl || !looksLikeTechList(line) ? findUrl(line) : ''
    if (url) {
      if (!project.link) project.link = url
      const withoutUrl = cleanLine(
        line
          .replace(new RegExp(`(?:https?:\\/\\/)?(?:www\\.)?${url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\/?`, 'i'), '')
          .replace(/^[\s|,;:–—-]+|[\s|,;:–—-]+$/g, ''),
      )
      if (withoutUrl && !project.name) {
        const parts = splitHeaderParts(withoutUrl)
        project.name = parts[0] ?? withoutUrl
        for (const part of parts.slice(1)) {
          if (looksLikeTechList(part)) project.tech = project.tech ? `${project.tech}, ${part}` : part
          else leftover.push(part)
        }
      }
      continue
    }

    if (!project.name) {
      if (looksLikeTechList(line)) {
        project.tech = project.tech ? `${project.tech}, ${line}` : line
        continue
      }
      const parts = splitHeaderParts(line)
      project.name = parts[0] ?? line
      for (const part of parts.slice(1)) {
        if (looksLikeTechList(part)) project.tech = project.tech ? `${project.tech}, ${part}` : part
        else leftover.push(part)
      }
      continue
    }

    if (!project.tech && (looksLikeTechList(line) || /^(?:tech|stack|built with)/i.test(line))) {
      project.tech = cleanLine(line.replace(/^(?:tech(?:nologies)?|stack|built with)\s*:\s*/i, ''))
      continue
    }

    leftover.push(line)
  }

  project.bullets = project.bullets.map(cleanLine).filter(Boolean)
  const otherBullets = leftover.map(cleanLine).filter(Boolean)
  project.bullets = [...project.bullets, ...otherBullets].slice(0, 20)
  if (!project.bullets.length) project.bullets = ['']
  if (!project.name && !project.tech && !project.bullets[0]) return null
  return project
}

function parseProjects(lines) {
  const blocks = []
  let current = []

  const flush = () => {
    const parsed = parseProjectBlock(current)
    if (parsed) blocks.push(parsed)
    current = []
  }

  for (const raw of joinWrappedLines(lines)) {
    const line = cleanLine(raw)
    if (!line) continue
    if (isBullet(line)) {
      const content = stripBullet(line)
      const titled = content.match(/^([^:]{2,80}):\s+(.+)$/)
      if (titled && looksLikeProjectTitle(titled[1])) {
        if (current.length) flush()
        current.push(`- ${content}`)
      } else {
        current.push(line)
      }
      continue
    }

    const isTech = looksLikeTechList(line) || Boolean(findUrl(line))
    const isSentence = /[.!?]$/.test(line) || wordCount(line) > 14
    if (current.length && !isTech && !isSentence && current.some((item) => isBullet(item))) {
      flush()
    }
    current.push(line)
  }

  flush()
  return blocks
}

function parseCertifications(lines) {
  const entries = []
  const seen = new Set()

  for (const raw of lines) {
    let line = stripBullet(raw)
    if (!line) continue
    if (HEADING_LOOKUP.get(normalizeHeading(line)) === 'certifications') continue

    const trimSeparators = (value) =>
      cleanLine(value.replace(/^[|,;:\s]+|[|,;:\s]+$/g, ''))

    // A date in brackets, "(Nov 2026, valid to Nov 2027)" or "(2023)", is
    // removed whole so the name is not left with "(Nov ,)" or "()".
    let year = ''
    const datedGroup = line.match(/\s*\(([^()]*\b(?:19|20)\d{2}\b[^()]*)\)/)
    if (datedGroup) {
      year = datedGroup[1].match(/\b(?:19|20)\d{2}\b/)[0]
      line = trimSeparators(line.replace(datedGroup[0], ' '))
    } else {
      const yearMatch = line.match(/\b(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+)?((?:19|20)\d{2})\b/i)
      if (yearMatch) {
        year = yearMatch[1]
        line = trimSeparators(line.replace(yearMatch[0], ' '))
      }
    }

    const url = findUrl(line)
    if (url) {
      line = trimSeparators(line.replace(url, ''))
    }

    // "| Verify on Credly" or "Credential ID ..." is a pointer, not an issuer.
    line = trimSeparators(
      line.replace(/\s*[|·—–-]?\s*(?:verify(?:\s+on\s+[\w .]+)?|credential\s+id\b[^|]*|license\s+(?:no\.?|number)\b[^|]*)\s*$/i, ''),
    )

    let name = line
    let issuer = ''
    const by = line.match(/^(.+?)\s+by\s+(.+)$/i)
    if (by) {
      name = by[1]
      issuer = by[2]
    } else {
      const isLevelPart = (value) =>
        CERT_LEVEL_RE.test(cleanLine(value).split(/[,—–-]/)[0].trim())
      const looksLikeIssuer = (value) => {
        const text = cleanLine(value)
        if (!text || isLevelPart(text)) return false
        if (ISSUER_RE.test(text) || KNOWN_ISSUER_RE.test(text)) return true
        return (
          /^[A-Z0-9][A-Z0-9&.' -]{1,18}$/.test(text) &&
          /[A-Z]/.test(text) &&
          wordCount(text) <= 4
        )
      }
      const pipeParts = line
        .split('|')
        .map((part) => cleanLine(part))
        .filter(Boolean)
      const commaParts = line
        .split(',')
        .map((part) => cleanLine(part))
        .filter(Boolean)
      const dashParts = line
        .split(/\s*(?:—|–|\s-\s)\s*/)
        .map((part) => cleanLine(part))
        .filter(Boolean)
      let parts = []
      if (pipeParts.length >= 2) {
        parts = pipeParts
      } else if (commaParts.length >= 2 && commaParts.slice(1).some(looksLikeIssuer)) {
        parts = commaParts
      } else if (dashParts.length >= 2 && dashParts.slice(1).some(looksLikeIssuer)) {
        parts = dashParts
      }
      if (parts.length >= 2) {
        name = parts[0]
        issuer = parts.slice(1).join(' · ')
      }
    }

    const cleanName = cleanLine(name)
    if (!cleanName) continue
    const key = `${cleanName.toLowerCase()}|${year}`
    if (seen.has(key)) continue
    seen.add(key)
    entries.push({
      id: uid(),
      name: cleanName,
      issuer: cleanLine(issuer),
      year,
      link: url,
    })
  }

  return entries
}

function extractContact(lines) {
  const text = lines.join('\n')
  const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] ?? ''
  let phone = ''
  for (const line of lines) {
    if (!/\d/.test(line) || email && line.includes(email)) {
      if (!/\d/.test(line)) continue
    }
    const match = line.match(/(?:\+?\(?\d[\d\s().-]{5,}\d)/)
    if (!match) continue
    const digits = match[0].replace(/\D/g, '')
    if (digits.length >= 7 && digits.length <= 15 && !/\b(?:19|20)\d{2}\b/.test(match[0])) {
      phone = cleanLine(match[0])
      break
    }
  }

  let linkedin = ''
  let github = ''
  let website = ''
  for (const line of lines) {
    const urls = findUrls(line)
    for (const url of urls) {
      if (/linkedin\.com/i.test(url) && !linkedin) linkedin = url
      else if (/github\.com/i.test(url) && !github) github = url
      else if (!website && !url.includes('@')) website = url
    }
  }

  const location =
    lines
      .map((line) => findLocationInText(cleanLine(line)))
      .find(Boolean) ?? ''

  return { email, phone, linkedin, github, website, location }
}

const FIELD_LABEL_RE =
  /^(?:name|full name|candidate name|title|job title|professional title|role|position|email|e-?mail|phone|mobile|telephone|location|address|city|linkedin|github|website|portfolio|contact)\s*:\s*/i

function stripFieldLabels(value) {
  let text = cleanLine(value)
  while (FIELD_LABEL_RE.test(text)) {
    text = cleanLine(text.replace(FIELD_LABEL_RE, ''))
  }
  return text
}

function removeContactTokens(value, contact) {
  let text = cleanLine(value)
  if (contact.email) text = text.split(contact.email).join(' ')
  if (contact.phone) text = text.split(contact.phone).join(' ')
  text = text.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, ' ')
  text = text.replace(/(?:https?:\/\/|www\.)[^\s,;]+/gi, ' ')
  text = text.replace(/(?:\+?\d[\d\s().-]{5,}\d)/g, (match) => {
    const digits = match.replace(/\D/g, '')
    return digits.length >= 7 && digits.length <= 15 && !/\b(?:19|20)\d{2}\b/.test(match)
      ? ' '
      : match
  })
  text = stripFieldLabels(text)
  return cleanLine(text.replace(/^[\s|,;·—–-]+|[\s|,;·—–-]+$/g, ''))
}

function splitHeaderCandidates(value) {
  const text = cleanLine(value)
  if (!text) return []
  const parts = text
    .split(/\s*(?:\||·|—|–|\t|\s{2,})\s*/)
    .map((part) => stripFieldLabels(part))
    .filter(Boolean)
  const expanded = []
  for (const part of parts) {
    const commaParts = part
      .split(',')
      .map((item) => stripFieldLabels(item))
      .filter(Boolean)
    if (commaParts.length > 1 && !isLocation(part) && commaParts.length <= 4) {
      const reversed = splitReversedName(part)
      if (reversed) expanded.push(reversed)
      else expanded.push(...commaParts)
    } else {
      expanded.push(part)
    }
  }
  return expanded
}

function isLikelyPersonName(value) {
  const text = titleCaseIfShouting(cleanLine(value))
  const count = wordCount(text)
  if (!text || count < 2 || count > 5) return false
  if (text.length > 64 || /\d|@|https?:|www\.|\//i.test(text)) return false
  if (isBullet(text) || NAME_EXCLUDE_RE.test(text)) return false
  if (HEADING_LOOKUP.has(normalizeHeading(text))) return false
  if (ROLE_RE.test(text) || COMPANY_SUFFIX_RE.test(text) || isLocation(text)) return false
  if (!/^\p{L}[\p{L}\p{M}.'’ -]+$/u.test(text)) return false
  const words = text.split(/\s+/)
  return words.every(
    (word) =>
      /^\p{Lu}[\p{L}\p{M}.'’'-]*$/u.test(word) ||
      /^(?:de|da|di|la|le|van|von|del|der|bin|al)$/i.test(word),
  )
}

const NAME_SUFFIX_RE = /^(?:jr|sr|ii|iii|iv|md|ph\.?d|mba|pmp|cpa|esq|pe|rn)\.?$/i

function splitReversedName(value) {
  const text = cleanLine(value)
  if (!text.includes(',')) return ''
  const parts = text
    .split(',')
    .map((part) => cleanLine(part))
    .filter(Boolean)
  if (parts.length !== 2) return ''
  if (NAME_SUFFIX_RE.test(parts[1]) || isLocation(text) || isLocation(parts[1])) return ''
  const candidate = `${parts[1]} ${parts[0]}`
  if (isLikelyPersonName(candidate) && !isLikelyPersonName(parts[0])) {
    return titleCaseIfShouting(candidate)
  }
  return ''
}

function splitNameAndTitle(value) {
  const words = cleanLine(value).split(/\s+/).filter(Boolean)
  for (let index = 1; index < words.length; index += 1) {
    const name = words.slice(0, index).join(' ')
    const title = words.slice(index).join(' ')
    if (isLikelyPersonName(name) && looksLikeRoleTitle(title)) return { name, title }
  }
  return null
}

function extractNameAndTitle(preamble, contact = {}) {
  let name = ''
  let title = ''
  const candidates = []

  for (const raw of preamble) {
    const line = removeContactTokens(raw, contact)
    if (!line) continue
    if (HEADING_LOOKUP.has(normalizeHeading(line))) continue
    if (PERSONAL_HEADING_HINTS.has(normalizeHeading(line))) continue
    if (isLocation(line) || isBullet(line)) continue
    candidates.push(line)

    const parts = splitHeaderCandidates(line)
    for (const part of parts) {
      if (!name) {
        const reversed = splitReversedName(part)
        if (reversed) {
          name = reversed
          continue
        }
      }
      if (!name && isLikelyPersonName(part)) {
        name = titleCaseIfShouting(part)
        continue
      }
      if (!title && looksLikeRoleTitle(part) && wordCount(part) <= 10) {
        title = cleanLine(part.split(/\s+at\s+/i)[0])
      }
    }

    if (!name) {
      const reversed = splitReversedName(line)
      if (reversed) name = reversed
    }

    if (!name) {
      const combined = splitNameAndTitle(line)
      if (combined) {
        name = combined.name
        if (!title) title = combined.title
      }
    }
    if (name && title) break
  }

  if (!name) {
    const fallback = candidates.find(
      (line) =>
        wordCount(line) >= 1 &&
        wordCount(line) <= 3 &&
        /^\p{L}[\p{L}\p{M}.'’ -]+$/u.test(line) &&
        !ROLE_RE.test(line),
    )
    if (fallback) name = titleCaseIfShouting(fallback)
  }

  return { name: cleanLine(name), title: cleanLine(title) }
}

function sectionsToMap(sections) {
  const map = new Map()
  for (const section of sections) {
    if (!map.has(section.id)) map.set(section.id, [])
    map.get(section.id).push(...section.lines)
  }
  return map
}

function collectPreambleExperienceLines(preamble, identity, contact) {
  const lines = preamble.map((line) => cleanLine(line))
  const hasDate = (value) => {
    const dates = splitDates(value, 'experience')
    return Boolean(dates.start || dates.end)
  }
  const isRole = (value) => looksLikeRoleTitle(value)
  const included = new Set()

  lines.forEach((line, index) => {
    if (!line) return
    if (identity.name && line.toLowerCase() === identity.name.toLowerCase()) return
    if (identity.title && line.toLowerCase() === identity.title.toLowerCase()) return
    if (contact.email && line.includes(contact.email)) return
    if (contact.phone && line.includes(contact.phone)) return
    if (findUrl(line) || isLocation(line)) return
    if (isBullet(line) || hasDate(line) || isRole(line) || looksLikeCompany(line)) {
      included.add(index)
      return
    }
    const previous = lines[index - 1] ?? ''
    const next = lines[index + 1] ?? ''
    const companyLike =
      wordCount(line) <= 3 &&
      /^[A-Z][A-Za-z0-9&.' -]*$/.test(line) &&
      !DEGREE_RE.test(line) &&
      !SCHOOL_RE.test(line)
    if (companyLike && (hasDate(previous) || hasDate(next) || isRole(previous) || isRole(next))) {
      included.add(index)
    }
  })

  return [...included].sort((a, b) => a - b).map((index) => lines[index])
}

function pdfItemText(items) {
  const ordered = [...items].sort((a, b) => a.x - b.x)
  let text = ''
  let previous = null
  for (const item of ordered) {
    if (previous) {
      const previousWidth = previous.width || previous.str.length * previous.height * 0.45
      const gap = item.x - (previous.x + previousWidth)
      const needsSpace = gap > Math.max(1.5, previous.height * 0.18) || gap < -0.5
      if (needsSpace && !/\s$/.test(text) && !/^\s/.test(item.str)) text += ' '
    }
    text += item.str
    previous = item
  }
  return text.replace(/\s+/g, ' ').trim()
}

function pdfLineSegments(items, gap) {
  const ordered = [...items].sort((a, b) => a.x - b.x)
  const segments = []
  let current = []
  let previous = null

  for (const item of ordered) {
    if (previous) {
      const previousWidth = previous.width || previous.str.length * previous.height * 0.45
      if (item.x - (previous.x + previousWidth) > gap && current.length) {
        segments.push(current)
        current = []
      }
    }
    current.push(item)
    previous = item
  }
  if (current.length) segments.push(current)

  return segments
    .map((segmentItems) => {
      const first = segmentItems[0]
      const last = segmentItems[segmentItems.length - 1]
      return {
        items: segmentItems,
        text: pdfItemText(segmentItems),
        x: first.x,
        width: Math.max(1, last.x + (last.width || 0) - first.x),
      }
    })
    .filter((segment) => segment.text)
}

function pdfIsDateLike(value) {
  return /(?:\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b|\b(?:19|20)\d{2}\b|\b(?:present|current|now)\b)/i.test(
    value,
  )
}

function pdfIsHeading(value) {
  const text = cleanLine(value)
  if (!text) return false
  if (HEADING_LOOKUP.has(normalizeHeading(text))) return true
  return looksLikeCustomHeading(text, false)
}

function pdfColumnSplit(rows, pageWidth) {
  const segments = []
  for (const row of rows) {
    for (const segment of row.segments) {
      segments.push({ ...segment, rowY: row.y })
    }
  }
  if (segments.length < 6) return null

  const starts = [...new Set(segments.map((segment) => Math.round(segment.x)))]
    .sort((a, b) => a - b)
  const minimumGap = Math.max(22, pageWidth * 0.035)
  let best = null

  for (let index = 0; index < starts.length - 1; index += 1) {
    const leftEdge = starts[index]
    const rightEdge = starts[index + 1]
    if (rightEdge - leftEdge < minimumGap) continue
    const split = (leftEdge + rightEdge) / 2
    if (split < pageWidth * 0.28 || split > pageWidth * 0.82) continue

    const left = segments.filter((segment) => segment.x < split)
    const right = segments.filter((segment) => segment.x >= split)
    if (left.length < 3 || right.length < 3) continue

    const rightNonDate = right.filter((segment) => !pdfIsDateLike(segment.text))
    const rightHeadings = right.filter((segment) => pdfIsHeading(segment.text))
    if (rightNonDate.length < 2) continue
    if (rightHeadings.length === 0 && rightNonDate.length < 5) continue

    const leftRows = new Set(left.map((segment) => segment.rowY))
    const rightRows = new Set(right.map((segment) => segment.rowY))
    const coRows = [...rightRows].filter((rowY) => leftRows.has(rowY)).length
    if (coRows < 2) continue

    const score = rightHeadings.length * 10 + coRows * 3 + rightNonDate.length
    if (!best || score > best.score) best = { split, score }
  }

  return best?.split ?? null
}

export function pdfPageLines(content) {
  const items = (content?.items ?? [])
    .filter((item) => typeof item?.str === 'string' && item.str.trim())
    .map((item) => {
      const transform = Array.isArray(item.transform) ? item.transform : []
      return {
        str: item.str,
        x: Number.isFinite(transform[4]) ? transform[4] : 0,
        y: Number.isFinite(transform[5]) ? transform[5] : 0,
        width: Number.isFinite(item.width) ? item.width : 0,
        height: Number.isFinite(item.height) && item.height > 0 ? item.height : 10,
        hasEOL: Boolean(item.hasEOL),
      }
    })

  if (!items.length) return []

  const rows = []
  for (const item of items.sort((a, b) => b.y - a.y || a.x - b.x)) {
    const tolerance = Math.max(2, item.height * 0.55)
    let row = rows.find((candidate) => Math.abs(candidate.y - item.y) <= tolerance)
    if (!row) {
      row = { y: item.y, items: [] }
      rows.push(row)
    }
    row.items.push(item)
  }
  rows.sort((a, b) => b.y - a.y)

  const pageWidth = Math.max(320, ...items.map((item) => item.x + (item.width || 0)))
  const segmentGap = Math.max(22, pageWidth * 0.035)
  const rowData = rows.map((row) => ({
    y: row.y,
    items: row.items.sort((a, b) => a.x - b.x),
    segments: pdfLineSegments(row.items, segmentGap),
  }))
  const fullLines = rowData.map((row) => pdfItemText(row.items)).filter(Boolean)
  if (!fullLines.length) return []

  const firstHeading = rowData.findIndex((row) =>
    row.segments.some((segment) => pdfIsHeading(segment.text)),
  )
  if (firstHeading < 0) return fullLines

  const headerLines = rowData
    .slice(0, firstHeading)
    .map((row) => pdfItemText(row.items))
    .filter(Boolean)
  const bodyRows = rowData.slice(firstHeading)
  const split = pdfColumnSplit(bodyRows, pageWidth)
  if (split === null) return fullLines

  const leftLines = []
  const rightLines = []
  for (const row of bodyRows) {
    const leftItems = row.segments
      .filter((segment) => segment.x < split)
      .flatMap((segment) => segment.items)
    const rightItems = row.segments
      .filter((segment) => segment.x >= split)
      .flatMap((segment) => segment.items)
    const leftText = pdfItemText(leftItems)
    const rightText = pdfItemText(rightItems)
    if (leftText) leftLines.push(leftText)
    if (rightText) rightLines.push(rightText)
  }

  return [...headerLines, ...leftLines, ...rightLines]
}

/**
 * Extract text from a resume file. This runs entirely in the browser; the file
 * is never uploaded. PDF and DOCX parsers are loaded lazily so the initial app
 * bundle stays small.
 */
export async function extractTextFromFile(file) {
  if (!file) throw new Error('Choose a resume file first.')
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('That file is larger than 10 MB. Try a smaller PDF or DOCX file.')
  }

  const name = String(file.name ?? '').toLowerCase()
  const type = String(file.type ?? '').toLowerCase()

  if (name.endsWith('.pdf') || type === 'application/pdf') {
    const pdfjs = await import('pdfjs-dist')
    const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default
    const data = new Uint8Array(await file.arrayBuffer())
    const document = await pdfjs.getDocument({ data }).promise
    const pages = []
    try {
      for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
        const page = await document.getPage(pageNumber)
        const content = await page.getTextContent()
        const lines = pdfPageLines(content)
        if (lines.length > 2) {
          pages.push(lines.join('\n'))
          continue
        }

        // Some PDF generators omit coordinates/EOL flags. Keep a conservative
        // fallback so those files still import instead of producing one blob.
        let line = ''
        const fallback = []
        for (const item of content.items) {
          if (typeof item.str !== 'string') continue
          line += item.str
          if (item.hasEOL) {
            fallback.push(line)
            line = ''
          } else {
            line += ' '
          }
        }
        if (line.trim()) fallback.push(line)
        pages.push(fallback.join('\n'))
      }
    } finally {
      await document.destroy()
    }
    return pages.join('\n\n')
  }

  if (
    name.endsWith('.docx') ||
    type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const mammoth = await import('mammoth')
    const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })
    return result.value ?? ''
  }

  if (name.endsWith('.txt') || name.endsWith('.md') || type.startsWith('text/')) {
    return file.text()
  }

  throw new Error('Unsupported file type. Upload a PDF, DOCX, TXT, or Markdown file.')
}

/**
 * Parse resume text into the app's schema. The parser is intentionally
 * conservative: it preserves the source text, never invents entries or dates,
 * and surfaces warnings when it has to guess.
 */
export function parseResumeText(rawText) {
  const text = String(rawText ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[\u200b-\u200d\uFEFF]/g, '')
    .replace(/[ \t]+/g, (match) => (match.length > 1 ? '  ' : ' '))
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  if (text.length < 20) {
    throw new Error('That file has almost no selectable text. Scanned PDFs need OCR; try DOCX or paste the text.')
  }

  const lines = text.split('\n')
  const sections = []
  const byId = new Map()
  const customSections = []
  const customByTitle = new Map()
  const order = []
  const preamble = []
  let current = null

  const startKnownSection = (id) => {
    if (!byId.has(id)) {
      const section = { id, lines: [] }
      sections.push(section)
      byId.set(id, section)
      order.push(id)
    }
    current = byId.get(id)
    return current
  }

  const startCustomSection = (title) => {
    const cleanTitle = displayHeading(cleanLine(title).replace(/:$/, '')) || 'Additional section'
    const key = normalizeHeading(cleanTitle)
    let section = customByTitle.get(key)
    if (!section) {
      section = { id: uid(), title: cleanTitle, lines: [] }
      customSections.push(section)
      customByTitle.set(key, section)
      order.push(customSectionKey(section.id))
    }
    current = section
    return section
  }

  for (const raw of lines) {
    const line = cleanLine(raw)
    if (!line) {
      if (current) current.lines.push('')
      else preamble.push('')
      continue
    }

    const normalized = normalizeHeading(line)
    const inline = line.match(/^([A-Za-z][A-Za-z &/]+):\s*(.+)$/)
    const inlineHeading = inline ? normalizeHeading(inline[1]) : ''
    const inlineId = inlineHeading ? HEADING_LOOKUP.get(inlineHeading) : null
    const sectionId = HEADING_LOOKUP.get(normalized)
    const inlineAllowed =
      !current ||
      (current.id === 'summary' &&
        ['projects', 'skills', 'education', 'certifications'].includes(inlineId))
    const id = sectionId ?? (inlineId && inlineAllowed ? inlineId : null)
    const hasCurrentSection = Boolean(current) || order.length > 0

    const inlineContact = inline ? normalizeHeading(inline[1]) : ''
    if (
      CONTACT_HEADING_HINTS.has(normalized) ||
      (inlineContact && CONTACT_HEADING_HINTS.has(inlineContact))
    ) {
      current = null
      if (inline?.[2]) preamble.push(inline[2])
      continue
    }

    if (id) {
      current = startKnownSection(id)
      if (inlineId && id === inlineId && inline?.[2]) current.lines.push(inline[2])
      continue
    }

    if (inline && current?.id !== 'skills' && looksLikeCustomHeading(inline[1], hasCurrentSection)) {
      current = startCustomSection(inline[1])
      if (inline[2]) current.lines.push(inline[2])
      continue
    }

    if (looksLikeCustomHeading(line, hasCurrentSection)) {
      current = startCustomSection(line)
      continue
    }

    if (current) current.lines.push(raw)
    else preamble.push(raw)
  }

  const sectionMap = sectionsToMap(sections)
  const recognized = sections.filter((section) =>
    section.lines.some((line) => cleanLine(line)),
  )
  const parsedCustomSections = customSections
    .map((section) => ({
      id: section.id,
      title: section.title,
      items: section.lines
        .map((line) => stripBullet(line))
        .map(cleanLine)
        .filter(Boolean),
    }))
    .filter((section) => section.items.length > 0)
  const customKeys = new Set(parsedCustomSections.map((section) => customSectionKey(section.id)))
  const sourceOrder = order.filter(
    (id) => !isCustomSectionKey(id) || customKeys.has(id),
  )
  const contact = extractContact(preamble)
  const earlyContact = extractContact(text.split('\n').slice(0, 24))
  // The early-lines fallback can reach into Projects, where a repository link
  // ("github.com/user/repo") is not the person's profile. Only borrow a
  // profile-shaped link from there.
  const isProfileLink = (value) => !/^(?:[^/]+)\/[^/]+\/[^/]+/.test(value)
  for (const key of ['email', 'phone', 'linkedin', 'github', 'location']) {
    if (contact[key] || !earlyContact[key]) continue
    if ((key === 'github' || key === 'linkedin') && !isProfileLink(earlyContact[key])) {
      if (!(key === 'linkedin' && /linkedin\.com\/in\/[^/]+$/i.test(earlyContact[key]))) continue
    }
    contact[key] = earlyContact[key]
  }
  const identity = extractNameAndTitle(preamble, contact)
  const isContactLine = (value) => {
    const line = cleanLine(value)
    if (!line) return true
    if (contact.email && line.includes(contact.email)) return true
    if (contact.phone && line.includes(contact.phone)) return true
    if (contact.linkedin && line.includes(contact.linkedin)) return true
    if (contact.github && line.includes(contact.github)) return true
    if (/@|https?:|www\./i.test(line)) return true
    return isLocation(line)
  }
  const summaryLines = sectionMap.get('summary') ?? []
  let summary = summaryLines
    .map(stripBullet)
    .filter((line) => line && !isContactLine(line))
    .join(' ')
  if (!summary) {
    const paragraphs = preamble
      .map((line) => stripBullet(line))
      .filter(
        (line) =>
          wordCount(line) >= 8 &&
          !findUrl(line) &&
          !/@/.test(line) &&
          !isContactLine(line) &&
          !looksLikeRoleTitle(line) &&
          !looksLikeCompany(line) &&
          !isBullet(line) &&
          !splitDates(line, 'experience').start &&
          !splitDates(line, 'experience').end,
      )
    summary = paragraphs.join(' ')
  }
  summary = cleanLine(summary)

  let experience = parseExperience(sectionMap.get('experience') ?? [])
  if (!experience.length) {
    const preambleLines = collectPreambleExperienceLines(preamble, identity, contact)
    if (preambleLines.length) experience = parseExperience(preambleLines)
  }
  const experienceFromPreamble = !sectionMap.has('experience') && experience.length > 0
  const projects = parseProjects(sectionMap.get('projects') ?? [])
  const skills = parseSkills(sectionMap.get('skills') ?? [])
  const education = parseEducation(sectionMap.get('education') ?? [])
  const certifications = parseCertifications(sectionMap.get('certifications') ?? [])

  let fallbackExperience = experience
  if (!fallbackExperience.length) {
    const fallbackLines = text
      .split('\n')
      .filter((line) => !line.includes(contact.email) && !line.includes(contact.phone))
      .filter((line) => !identity.name || line.toLowerCase() !== identity.name.toLowerCase())
    const parsedFallback = parseExperience(fallbackLines)
    if (parsedFallback.length) fallbackExperience = parsedFallback
  }

  const resume = createBlankResume()
  resume.personal = {
    name: identity.name,
    title: identity.title || fallbackExperience[0]?.role || '',
    email: contact.email,
    phone: contact.phone,
    location: contact.location,
    website: contact.website,
    github: contact.github,
    linkedin: contact.linkedin,
  }
  resume.summary = summary
  resume.experience = fallbackExperience
  resume.projects = projects
  resume.skills = skills
  resume.education = education
  resume.certifications = certifications
  resume.customSections = parsedCustomSections
  const orderedSource =
    summary && !sourceOrder.includes('summary') ? ['summary', ...sourceOrder] : sourceOrder
  resume.sectionOrder = [
    ...orderedSource,
    ...DEFAULT_SECTION_ORDER.filter((id) => !orderedSource.includes(id)),
    ...parsedCustomSections
      .map((section) => customSectionKey(section.id))
      .filter((key) => !orderedSource.includes(key)),
  ]

  const warnings = [
    'Check the parsed name, role/company order, dates, and bullets before relying on them.',
  ]
  if (!recognized.length && !parsedCustomSections.length) {
    warnings.push(
      'No standard section headings were detected. This is a best-effort import; use the editor to rebuild the sections.',
    )
  }
  if (experienceFromPreamble) {
    warnings.push(
      'Work experience was inferred without a clear heading. Check the role/company order and dates carefully.',
    )
  }
  if (!resume.experience.length) warnings.push('No work experience entries were detected.')
  if (!resume.skills.length) warnings.push('No skills section was detected.')
  if (!resume.education.length) warnings.push('No education section was detected.')

  return {
    resume,
    warnings,
    sectionsFound: recognized.length + parsedCustomSections.length,
    stats: {
      experience: resume.experience.length,
      projects: resume.projects.length,
      skills: resume.skills.reduce(
        (total, group) =>
          total +
          String(group.items ?? '')
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean).length,
        0,
      ),
      education: resume.education.length,
      certifications: resume.certifications.length,
      customSections: resume.customSections.length,
    },
  }
}
