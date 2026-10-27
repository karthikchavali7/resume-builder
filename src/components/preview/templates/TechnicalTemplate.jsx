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
  summary: 'Profile',
  experience: 'Experience',
  projects: 'Projects',
  skills: 'Skills',
  education: 'Education',
  certifications: 'Certifications',
}

function Heading({ children }) {
  return (
    <h2 className="mb-2.5 flex items-center gap-2 font-mono text-[9.5px] font-semibold uppercase tracking-[0.2em] text-slate-500">
      <span className="h-1.5 w-1.5 shrink-0 accent-bg" />
      {children}
      <span className="ml-1 h-px flex-1 bg-slate-200" />
    </h2>
  )
}

function Body({ id, resume }) {
  switch (id) {
    case 'summary':
      return <p className="text-[10.5px] leading-[1.65] text-slate-600">{resume.summary}</p>

    case 'experience':
      return (
        <div className="space-y-3">
          {resume.experience.map((item) => (
            <div key={item.id}>
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-[11px] font-semibold leading-snug text-slate-900">
                  {item.role || 'Role'}
                  {hasText(item.company) && (
                    <span className="font-normal text-slate-500"> @ {item.company}</span>
                  )}
                </p>
                <span className="shrink-0 font-mono text-[9px] text-slate-400">
                  {formatDateRange(item.start, item.end)}
                </span>
              </div>
              {hasText(item.location) && (
                <p className="font-mono text-[8.5px] uppercase tracking-wide text-slate-400">
                  {item.location}
                </p>
              )}
              <Bullets
                items={item.bullets}
                marker="▹"
                className="mt-1 space-y-0.5"
                itemClassName="flex gap-2 text-[10.5px] leading-[1.45] text-slate-600"
                markerClassName="accent-text font-mono"
              />
            </div>
          ))}
        </div>
      )

    case 'projects':
      return (
        <div className="space-y-2.5">
          {resume.projects.map((item) => (
            <div key={item.id}>
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-[11px] font-semibold leading-snug text-slate-900">
                  {item.name || 'Project'}
                  {hasText(item.tech) && (
                    <span className="font-normal text-slate-500"> · {item.tech}</span>
                  )}
                </p>
                {hasText(item.link) && (
                  <span className="shrink-0 font-mono text-[8.5px] accent-text">{item.link}</span>
                )}
              </div>
              <Bullets
                items={item.bullets}
                marker="▹"
                className="mt-0.5 space-y-0.5"
                itemClassName="flex gap-2 text-[10.5px] leading-[1.45] text-slate-600"
                markerClassName="accent-text font-mono"
              />
            </div>
          ))}
        </div>
      )

    case 'skills':
      return (
        <div className="grid grid-cols-2 gap-x-8 gap-y-2">
          {resume.skills.map((group) => (
            <div key={group.id}>
              {hasText(group.category) && (
                <p className="font-mono text-[8.5px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                  {group.category}
                </p>
              )}
              {hasText(group.items) && (
                <p className="mt-0.5 text-[10px] leading-[1.45] text-slate-700">{group.items}</p>
              )}
            </div>
          ))}
        </div>
      )

    case 'education':
      return (
        <div className="space-y-2.5">
          {resume.education.map((item) => (
            <div key={item.id}>
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-[11px] font-semibold leading-snug text-slate-900">
                  {item.degree || 'Degree'}
                  {hasText(item.school) && (
                    <span className="font-normal text-slate-500"> · {item.school}</span>
                  )}
                </p>
                <span className="shrink-0 font-mono text-[9px] text-slate-400">
                  {formatDateRange(item.start, item.end)}
                </span>
              </div>
              {(hasText(item.location) || hasText(item.details)) && (
                <p className="mt-0.5 text-[9.5px] text-slate-500">
                  {[item.location, item.details].filter(hasText).join(' · ')}
                </p>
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
              <p className="text-[10.5px] leading-snug text-slate-700">
                <span className="font-semibold text-slate-900">{item.name || 'Certification'}</span>
                {hasText(item.issuer) && (
                  <span className="text-slate-500"> · {item.issuer}</span>
                )}
              </p>
              {hasText(item.year) && (
                <span className="shrink-0 font-mono text-[9px] text-slate-400">{item.year}</span>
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
          marker="▹"
          className="space-y-0.5"
          itemClassName="flex gap-2 text-[10.5px] leading-[1.45] text-slate-600"
          markerClassName="accent-text font-mono"
        />
      )
    }
  }
}

export default function TechnicalTemplate({ resume }) {
  const personal = resume.personal
  const contact = contactItems(personal)
  const order = orderedSections(resume)

  return (
    <div className="px-12 py-9 font-sans">
      <header className="flex items-start justify-between gap-6 border-b-2 accent-border pb-4">
        <div className="flex min-w-0 items-start gap-3.5">
          <span className="mt-1 h-7 w-1.5 shrink-0 rounded-full accent-bg" />
          <div className="min-w-0">
            <h1 className="text-[29px] font-semibold leading-none tracking-tight text-slate-900">
              {personal.name || 'Your Name'}
            </h1>
            <p className="mt-2 font-mono text-[10px] font-medium uppercase tracking-[0.16em] accent-text">
              {personal.title || 'Software Engineer'}
            </p>
          </div>
        </div>
        {contact.length > 0 && (
          <div className="shrink-0 text-right font-mono text-[8.5px] leading-[1.8] text-slate-500">
            {contact.map(({ value }) => (
              <p key={value}>{value}</p>
            ))}
          </div>
        )}
      </header>

      <div className="mt-6 space-y-5">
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
