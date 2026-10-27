import { Github, Globe, Linkedin, Mail, MapPin, Phone } from 'lucide-react'
import { getCustomSection, isCustomSectionKey } from '../../data/resume'
import { cn } from '../../lib/utils'

export function contactItems(personal) {
  return [
    { icon: Mail, value: personal.email },
    { icon: Phone, value: personal.phone },
    { icon: MapPin, value: personal.location },
    { icon: Globe, value: personal.website },
    { icon: Github, value: personal.github },
    { icon: Linkedin, value: personal.linkedin },
  ].filter((item) => item.value && item.value.trim())
}

export const hasText = (value) => typeof value === 'string' && value.trim().length > 0

function itemHasText(item) {
  return Object.entries(item ?? {}).some(([key, value]) => {
    if (key === 'id') return false
    if (Array.isArray(value)) return value.some((entry) => hasText(entry))
    return hasText(value)
  })
}

export function customSectionFor(resume, id) {
  return isCustomSectionKey(id) ? getCustomSection(resume, id) : null
}

export function sectionHeading(id, titles, resume) {
  return titles[id] ?? customSectionFor(resume, id)?.title ?? ''
}

export function sectionHasContent(id, resume) {
  if (isCustomSectionKey(id)) {
    const section = customSectionFor(resume, id)
    return Boolean(section?.items?.some(hasText))
  }

  switch (id) {
    case 'summary':
      return hasText(resume.summary)
    case 'skills':
      return Boolean(resume.skills?.some((item) => hasText(item.category) || hasText(item.items)))
    case 'experience':
    case 'projects':
    case 'education':
    case 'certifications':
      return Boolean(resume[id]?.some(itemHasText))
    default:
      return false
  }
}

export function orderedSections(resume) {
  return Array.isArray(resume.sectionOrder) ? resume.sectionOrder : []
}

export function Bullets({
  items,
  className,
  itemClassName,
  markerClassName,
  marker = '•',
}) {
  const list = (Array.isArray(items) ? items : []).filter(hasText)
  if (!list.length) return null

  return (
    <ul className={className}>
      {list.map((item, index) => (
        <li key={index} className={itemClassName}>
          <span aria-hidden="true" className={cn('shrink-0', markerClassName)}>
            {marker}
          </span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  )
}
