import { formatDateRange } from '../../../lib/utils'
import {
  Bullets,
  contactItems,
  customSectionFor,
  hasText,
  orderedSections,
  sectionHasContent,
  sectionHeading,
} from '../shared'

const TITLES = {
  summary: 'Summary',
  experience: 'Experience',
  projects: 'Projects',
  skills: 'Skills',
  education: 'Education',
  certifications: 'Certifications',
}

function Heading({ children }) {
  return (
    <h2 className="mb-2 border-b accent-border pb-0.5 text-[10.5px] font-bold uppercase tracking-[0.2em] accent-dark-text">
      {children}
    </h2>
  )
}

function Body({ id, resume }) {
  switch (id) {
    case 'summary':
      return <p className="text-[11.5px] leading-[1.55] text-slate-700">{resume.summary}</p>

    case 'experience':
      return (
        <div className="space-y-3">
          {resume.experience.map((item) => (
            <div key={item.id}>
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-[12px] font-bold text-slate-900">
                  {item.role || 'Role'}
                </h3>
                <span className="shrink-0 text-[10px] text-slate-500">
                  {formatDateRange(item.start, item.end)}
                </span>
              </div>
              <p className="text-[11px] italic text-slate-600">
                {[item.company, item.location].filter(hasText).join(', ')}
              </p>
              <Bullets
                items={item.bullets}
                className="mt-1 space-y-0.5"
                itemClassName="flex gap-1.5 text-[11px] leading-[1.45] text-slate-700"
                markerClassName="text-slate-500"
              />
            </div>
          ))}
        </div>
      )

    case 'projects':
      return (
        <div className="space-y-3">
          {resume.projects.map((item) => (
            <div key={item.id}>
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-[12px] font-bold text-slate-900">
                  {item.name || 'Project'}
                </h3>
                {hasText(item.link) && (
                  <span className="shrink-0 text-[10px] text-slate-500">{item.link}</span>
                )}
              </div>
              {hasText(item.tech) && (
                <p className="text-[11px] italic text-slate-600">{item.tech}</p>
              )}
              <Bullets
                items={item.bullets}
                className="mt-1 space-y-0.5"
                itemClassName="flex gap-1.5 text-[11px] leading-[1.45] text-slate-700"
                markerClassName="text-slate-500"
              />
            </div>
          ))}
        </div>
      )

    case 'skills':
      return (
        <div className="space-y-1">
          {resume.skills.map((group) => (
            <p key={group.id} className="text-[11px] leading-[1.5] text-slate-700">
              {hasText(group.category) && (
                <span className="font-bold text-slate-900">{group.category}: </span>
              )}
              {group.items}
            </p>
          ))}
        </div>
      )

    case 'education':
      return (
        <div className="space-y-2.5">
          {resume.education.map((item) => (
            <div key={item.id}>
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-[12px] font-bold text-slate-900">
                  {item.degree || 'Degree'}
                </h3>
                <span className="shrink-0 text-[10px] text-slate-500">
                  {formatDateRange(item.start, item.end)}
                </span>
              </div>
              <p className="text-[11px] italic text-slate-600">
                {[item.school, item.location].filter(hasText).join(', ')}
              </p>
              {hasText(item.details) && (
                <p className="mt-0.5 text-[10.5px] text-slate-600">{item.details}</p>
              )}
            </div>
          ))}
        </div>
      )

    case 'certifications':
      return (
        <div className="space-y-1">
          {resume.certifications.map((item) => (
            <div key={item.id} className="flex items-baseline justify-between gap-3">
              <p className="text-[11px] leading-[1.5] text-slate-700">
                <span className="font-bold text-slate-900">{item.name || 'Certification'}</span>
                {hasText(item.issuer) && <span> — {item.issuer}</span>}
              </p>
              {hasText(item.year) && (
                <span className="shrink-0 text-[10px] text-slate-500">{item.year}</span>
              )}
            </div>
          ))}
        </div>
      )

    default: {
      const custom = customSectionFor(resume, id)
      if (!custom) return null
      return (
        <Bullets
          items={custom.items}
          className="space-y-0.5"
          itemClassName="flex gap-1.5 text-[11px] leading-[1.45] text-slate-700"
          markerClassName="text-slate-500"
        />
      )
    }
  }
}

export default function ClassicTemplate({ resume }) {
  const personal = resume.personal
  const contact = contactItems(personal).map((item) => item.value)
  const order = orderedSections(resume)

  return (
    <div className="px-12 py-9 font-serif text-slate-900">
      <header className="border-b-2 border-slate-900 pb-5 text-center">
        <h1 className="text-[32px] font-bold leading-tight tracking-tight">
          {personal.name || 'Your Name'}
        </h1>
        <p className="mt-1 text-[14px] italic text-slate-600">
          {personal.title || 'Software Engineer'}
        </p>
        {contact.length > 0 && (
          <p className="mt-2.5 text-[10.5px] leading-relaxed text-slate-600">
            {contact.join('  ·  ')}
          </p>
        )}
      </header>

      <div className="mt-5 space-y-4">
        {order.map(
          (id) =>
            sectionHasContent(id, resume) && (
              <section key={id}>
                <Heading>{sectionHeading(id, TITLES, resume)}</Heading>
                <Body id={id} resume={resume} />
              </section>
            ),
        )}
      </div>
    </div>
  )
}
