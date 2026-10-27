import {
  createBlankResume,
  customSectionKey,
  DEFAULT_SECTION_ORDER,
  isCustomSectionKey,
  customSectionIdFromKey,
} from '../data/resume'
import { DEFAULT_ACCENT } from './accents'
import { TEMPLATES } from './templates'
import { uid } from './utils'

const STORAGE_KEY = 'resume-builder:v1'
const LEGACY_AI_SETTINGS_KEYS = ['resume-builder:ai-settings', 'resume-builder:ai-key']

const TEMPLATE_IDS = new Set(TEMPLATES.map((template) => template.id))

// Earlier builds stored provider credentials for an optional external AI step.
// Those settings are no longer used, so remove any leftovers on startup.
function removeLegacyAiSettings() {
  try {
    for (const key of LEGACY_AI_SETTINGS_KEYS) {
      localStorage.removeItem(key)
      sessionStorage.removeItem(key)
    }
  } catch {
    // Storage may be unavailable (private mode, SSR); nothing to clean up.
  }
}

function normalizeResume(resume) {
  const blank = createBlankResume()
  const next = { ...blank, ...resume }
  next.personal = { ...blank.personal, ...(resume?.personal ?? {}) }
  for (const key of ['experience', 'projects', 'skills', 'education', 'certifications']) {
    if (!Array.isArray(next[key])) next[key] = []
  }

  const seenSections = new Set()
  next.customSections = (Array.isArray(next.customSections) ? next.customSections : [])
    .filter((section) => section && typeof section === 'object')
    .map((section) => {
      let id = String(section.id ?? '').trim()
      if (!id || seenSections.has(id)) id = uid()
      seenSections.add(id)
      return {
        id,
        title: String(section.title ?? '').trim() || 'Additional section',
        items: (Array.isArray(section.items) ? section.items : [])
          .map((item) => String(item ?? '').trim())
          .filter(Boolean),
      }
    })

  const customKeys = next.customSections.map((section) => customSectionKey(section.id))
  const allowed = new Set([...DEFAULT_SECTION_ORDER, ...customKeys])
  const order = Array.isArray(next.sectionOrder) ? next.sectionOrder : []
  next.sectionOrder = [
    ...order.filter(
      (id, index) =>
        allowed.has(id) &&
        order.indexOf(id) === index &&
        (!isCustomSectionKey(id) || customSectionIdFromKey(id)),
    ),
    ...DEFAULT_SECTION_ORDER.filter((id) => !order.includes(id)),
    ...customKeys.filter((key) => !order.includes(key)),
  ]
  return next
}

export function loadState() {
  removeLegacyAiSettings()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || !parsed.resume) return null
    return {
      resume: normalizeResume(parsed.resume),
      templateId: TEMPLATE_IDS.has(parsed.templateId) ? parsed.templateId : 'modern',
      accent: typeof parsed.accent === 'string' ? parsed.accent : DEFAULT_ACCENT,
      jobDescription:
        typeof parsed.jobDescription === 'string' ? parsed.jobDescription : '',
    }
  } catch {
    return null
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

export function clearState() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // ignore
  }
}
