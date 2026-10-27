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
    <h2 className="mb-2 flex items-center gap-2.5 text-[10.5px] font-bold uppercase tracking-[0.2em] accent-text">
      {children}
      <span className="h-px flex-1 accent-soft-bg" />
    </h2>
  )
}

function Body({ id, resume }) {
  switch (id) {
    case 'summary':
      return <p className="text-[11.5px] leading-[1.6] text-slate-700">{resume.summary}</p>

    case 'experience':
      return (
        <div className="space-y-3.5">
          {resume.experience.map((item) => (
            <div key={item.id}>
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-[12px] font-semibold text-slate-900">
                  {item.role || 'Role'}
                </h3>
                <span className="shrink-0 text-[9.5px] font-medium uppercase tracking-wide text-slate-400">
                  {formatDateRange(item.start, item.end)}
                </span>
              </div>
              <p className="mt-0.5 text-[10.5px] font-medium accent-dark-text">
                {[item.company, item.location].filter(hasText).join(' · ')}
              </p>
              <Bullets
                items={item.bullets}
                className="mt-1 space-y-0.5"
                itemClassName="flex gap-1.5 text-[10.5px] leading-[1.5] text-slate-600"
                markerClassName="accent-text"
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
                <h3 className="text-[11.5px] font-semibold text-slate-900">
                  {item.name || 'Project'}
                </h3>
                {hasText(item.link) && (
                  <span className="shrink-0 text-[9px] text-slate-400">{item.link}</span>
                )}
              </div>
              {hasText(item.tech) && (
                <p className="mt-0.5 text-[9.5px] font-medium accent-dark-text">{item.tech}</p>
              )}
              <Bullets
                items={item.bullets}
                className="mt-1 space-y-0.5"
                itemClassName="flex gap-1.5 text-[10.5px] leading-[1.5] text-slate-600"
                markerClassName="accent-text"
              />
            </div>
          ))}
        </div>
      )

    case 'skills':
      return (
        <div className="space-y-1">
          {resume.skills.map((group) => (
            <p key={group.id} className="text-[10.5px] leading-[1.55] text-slate-700">
              {hasText(group.category) && (
                <span className="font-semibold text-slate-900">{group.category}: </span>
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
                <h3 className="text-[11.5px] font-semibold text-slate-900">
                  {item.degree || 'Degree'}
                </h3>
                <span className="shrink-0 text-[9.5px] text-slate-400">
                  {formatDateRange(item.start, item.end)}
                </span>
              </div>
              <p className="text-[10.5px] text-slate-500">
                {[item.school, item.location].filter(hasText).join(' · ')}
              </p>
              {hasText(item.details) && (
                <p className="mt-0.5 text-[10px] text-slate-500">{item.details}</p>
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
              <p className="text-[10.5px] leading-[1.5] text-slate-700">
                <span className="font-semibold text-slate-900">{item.name || 'Certification'}</span>
                {hasText(item.issuer) && <span className="text-slate-500"> — {item.issuer}</span>}
              </p>
              {hasText(item.year) && (
                <span className="shrink-0 text-[9.5px] text-slate-400">{item.year}</span>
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
          itemClassName="flex gap-1.5 text-[10.5px] leading-[1.5] text-slate-600"
          markerClassName="accent-text"
        />
      )
    }
  }
}

export default function BoldTemplate({ resume }) {
  const personal = resume.personal
  const contact = contactItems(personal).map((item) => item.value)
  const order = orderedSections(resume)

  return (
    <div className="font-sans">
      <header className="accent-bg px-12 pb-7 pt-9 text-white">
        <h1 className="text-[33px] font-bold leading-tight tracking-tight">
          {personal.name || 'Your Name'}
        </h1>
        <p className="mt-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-white/80">
          {personal.title || 'Software Engineer'}
        </p>
        {contact.length > 0 && (
          <p className="mt-3.5 text-[10px] leading-relaxed text-white/85">
            {contact.join('  ·  ')}
          </p>
        )}
      </header>

      <div className="space-y-4 px-12 py-8">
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
