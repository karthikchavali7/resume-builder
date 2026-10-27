import {
  DEFAULT_SECTION_ORDER,
  customSectionKey,
  getCustomSection,
  isCustomSectionKey,
} from '../data/resume'

const PAGE_WIDTH = 210
const PAGE_HEIGHT = 297
const MARGIN = 15
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2

const clean = (value) =>
  String(value ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[•●▪◦‣·]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()

const hasText = (value) => clean(value).length > 0

const dateRange = (start, end) => {
  const from = clean(start)
  const to = clean(end)
  if (!from && !to) return ''
  if (!to) return from
  if (!from) return to
  return `${from} - ${to}`
}

function sectionKeys(resume) {
  const allowed = new Set([
    ...DEFAULT_SECTION_ORDER,
    ...(resume.customSections ?? []).map((section) => customSectionKey(section.id)),
  ])
  const order = Array.isArray(resume.sectionOrder) ? resume.sectionOrder : []
  return [
    ...order.filter((id, index) => allowed.has(id) && order.indexOf(id) === index),
    ...DEFAULT_SECTION_ORDER.filter((id) => !order.includes(id)),
    ...(resume.customSections ?? [])
      .map((section) => customSectionKey(section.id))
      .filter((key) => !order.includes(key)),
  ]
}

function sectionHasContent(id, resume) {
  if (isCustomSectionKey(id)) return Boolean(getCustomSection(resume, id)?.items?.length)
  if (id === 'summary') return hasText(resume.summary)
  if (id === 'skills') {
    return Boolean(
      (resume.skills ?? []).some((group) => hasText(group.category) || hasText(group.items)),
    )
  }
  return Boolean((resume[id] ?? []).length)
}

function fileName(resume) {
  const base = clean(resume.personal?.name) || 'resume'
  return `${base.replace(/[^a-z0-9._-]+/gi, '-').replace(/^-+|-+$/g, '') || 'resume'}.pdf`
}

/**
 * Build a clean, selectable, single-column A4 PDF from the resume data.
 * It intentionally avoids a screenshot so ATS parsers can read the text.
 */
export async function buildResumePdf(resume) {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  let y = MARGIN

  const ensureSpace = (height) => {
    if (y + height <= PAGE_HEIGHT - MARGIN) return
    doc.addPage()
    y = MARGIN
  }

  const write = (value, { size = 10, style = 'normal', color = [55, 65, 81], indent = 0, gap = 1.2 } = {}) => {
    const text = clean(value)
    if (!text) return
    doc.setFont('helvetica', style)
    doc.setFontSize(size)
    doc.setTextColor(...color)
    const width = CONTENT_WIDTH - indent
    const lines = doc.splitTextToSize(text, width)
    const lineHeight = Math.max(3.7, size * 0.42)
    for (const line of lines) {
      ensureSpace(lineHeight)
      doc.text(line, MARGIN + indent, y)
      y += lineHeight
    }
    y += gap
  }

  const sectionHeading = (title) => {
    const text = clean(title)
    if (!text) return
    ensureSpace(8)
    y += 1.5
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.setTextColor(30, 41, 59)
    doc.text(text.toUpperCase(), MARGIN, y)
    y += 1.5
    doc.setDrawColor(190, 198, 210)
    doc.setLineWidth(0.25)
    doc.line(MARGIN, y, PAGE_WIDTH - MARGIN, y)
    y += 4
  }

  const bullet = (value) => {
    const text = clean(value)
    if (!text) return
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.2)
    doc.setTextColor(65, 75, 90)
    const lines = doc.splitTextToSize(text, CONTENT_WIDTH - 5)
    const lineHeight = 4
    for (let index = 0; index < lines.length; index += 1) {
      ensureSpace(lineHeight)
      if (index === 0) doc.text('-', MARGIN + 1, y)
      doc.text(lines[index], MARGIN + 5, y)
      y += lineHeight
    }
    y += 0.8
  }

  const personal = resume.personal ?? {}
  const name = clean(personal.name) || 'Your Name'
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(21)
  doc.setTextColor(15, 23, 42)
  doc.text(name, MARGIN, y)
  y += 7

  const title = clean(personal.title)
  if (title) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10.5)
    doc.setTextColor(79, 70, 229)
    doc.text(title, MARGIN, y)
    y += 4.5
  }

  const contact = [
    personal.email,
    personal.phone,
    personal.location,
    personal.website,
    personal.github,
    personal.linkedin,
  ]
    .map(clean)
    .filter(Boolean)
    .join('  |  ')
  if (contact) write(contact, { size: 8.5, color: [90, 100, 115], gap: 1 })
  y += 2

  for (const id of sectionKeys(resume)) {
    if (!sectionHasContent(id, resume)) continue

    if (id === 'summary') {
      sectionHeading('Summary')
      write(resume.summary, { size: 9.8, gap: 1.5 })
    } else if (id === 'experience') {
      sectionHeading('Experience')
      for (const item of resume.experience ?? []) {
        ensureSpace(12)
        const role = clean(item.role) || 'Role'
        const dates = dateRange(item.start, item.end)
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(10.2)
        doc.setTextColor(15, 23, 42)
        const dateWidth = dates ? doc.getTextWidth(dates) + 4 : 0
        const roleLines = doc.splitTextToSize(role, CONTENT_WIDTH - dateWidth)
        doc.text(roleLines[0], MARGIN, y)
        if (dates) {
          doc.setFont('helvetica', 'normal')
          doc.setFontSize(8.5)
          doc.setTextColor(100, 110, 125)
          doc.text(dates, PAGE_WIDTH - MARGIN, y, { align: 'right' })
        }
        y += 4.2
        const company = [clean(item.company), clean(item.location)].filter(Boolean).join(' | ')
        if (company) write(company, { size: 9, style: 'italic', color: [80, 90, 105], gap: 1 })
        for (const itemBullet of item.bullets ?? []) bullet(itemBullet)
        y += 1.2
      }
    } else if (id === 'projects') {
      sectionHeading('Projects')
      for (const item of resume.projects ?? []) {
        ensureSpace(10)
        const nameText = clean(item.name) || 'Project'
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(10)
        doc.setTextColor(15, 23, 42)
        doc.text(nameText, MARGIN, y)
        y += 4
        const tech = [clean(item.tech), clean(item.link)].filter(Boolean).join(' | ')
        if (tech) write(tech, { size: 8.8, color: [80, 90, 105], gap: 0.8 })
        for (const itemBullet of item.bullets ?? []) bullet(itemBullet)
        y += 1.2
      }
    } else if (id === 'skills') {
      sectionHeading('Skills')
      for (const group of resume.skills ?? []) {
        const category = clean(group.category)
        const items = clean(group.items)
        if (!category && !items) continue
        ensureSpace(5)
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(9.2)
        doc.setTextColor(30, 41, 59)
        const prefix = category ? `${category}: ` : ''
        const lines = doc.splitTextToSize(`${prefix}${items}`, CONTENT_WIDTH)
        doc.text(lines[0], MARGIN, y)
        y += 4
        for (const line of lines.slice(1)) {
          ensureSpace(4)
          doc.setFont('helvetica', 'normal')
          doc.setTextColor(65, 75, 90)
          doc.text(line, MARGIN, y)
          y += 4
        }
      }
      y += 1
    } else if (id === 'education') {
      sectionHeading('Education')
      for (const item of resume.education ?? []) {
        ensureSpace(9)
        const degree = clean(item.degree) || 'Degree'
        const dates = dateRange(item.start, item.end)
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(9.8)
        doc.setTextColor(15, 23, 42)
        doc.text(degree, MARGIN, y)
        if (dates) {
          doc.setFont('helvetica', 'normal')
          doc.setFontSize(8.5)
          doc.setTextColor(100, 110, 125)
          doc.text(dates, PAGE_WIDTH - MARGIN, y, { align: 'right' })
        }
        y += 4
        const school = [clean(item.school), clean(item.location)].filter(Boolean).join(' | ')
        if (school) write(school, { size: 9, color: [80, 90, 105], gap: 0.6 })
        if (hasText(item.details)) write(item.details, { size: 8.8, color: [90, 100, 115], gap: 1 })
        y += 1
      }
    } else if (id === 'certifications') {
      sectionHeading('Certifications')
      for (const item of resume.certifications ?? []) {
        const nameText = clean(item.name)
        if (!nameText) continue
        const suffix = [clean(item.issuer), clean(item.year)].filter(Boolean).join(' | ')
        write(suffix ? `${nameText} - ${suffix}` : nameText, { size: 9.2, gap: 1 })
      }
    } else if (isCustomSectionKey(id)) {
      const section = getCustomSection(resume, id)
      if (!section) continue
      sectionHeading(section.title)
      for (const item of section.items ?? []) bullet(item)
    }
  }

  return doc
}

export async function downloadResumePdf(resume) {
  const doc = await buildResumePdf(resume)
  doc.save(fileName(resume))
}
