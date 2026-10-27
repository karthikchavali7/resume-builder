export const TEMPLATES = [
  {
    id: 'modern',
    name: 'Modern',
    description: 'Two-column layout with a dark sidebar',
    safe: false,
  },
  {
    id: 'classic',
    name: 'Classic',
    description: 'Traditional serif, ATS-friendly',
    safe: true,
  },
  {
    id: 'minimal',
    name: 'Minimal',
    description: 'Clean single-column layout',
    safe: true,
  },
  {
    id: 'bold',
    name: 'Bold',
    description: 'Colored header band, single column',
    safe: true,
  },
  {
    id: 'technical',
    name: 'Technical',
    description: 'Compact engineering-focused layout',
    safe: true,
  },
]

export const ATS_SAFE_TEMPLATE = 'technical'

export function isAtsSafeTemplate(templateId) {
  return TEMPLATES.find((template) => template.id === templateId)?.safe ?? false
}

export function getTemplate(templateId) {
  return TEMPLATES.find((template) => template.id === templateId) ?? TEMPLATES[0]
}
