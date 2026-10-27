import { Fragment } from 'react'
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
    <h2 className="mb-2.5 flex items-center gap-3 text-[9px] font-semibold uppercase tracking-[0.24em] text-slate-400">
      {children}
      <span className="h-px flex-1 bg-slate-200" />
    </h2>
  )
}

function Body({ id, resume }) {
  switch (id) {
    case 'summary':
      return <p className="text-[11px] leading-[1.7] text-slate-600">{resume.summary}</p>

    case 'experience':
      return (
        <div className="space-y-3.5">
          {resume.experience.map((item) => (
            <div key={item.id}>
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-[11.5px] leading-snug text-slate-900">
                  <span className="font-semibold">{item.role || 'Role'}</span>
                  {hasText(item.company) && (
                    <span className="text-slate-500"> · {item.company}</span>
                  )}
                </p>
                <span className="shrink-0 text-[9.5px] tabular-nums text-slate-400">
                  {formatDateRange(item.start, item.end)}
                </span>
              </div>
              {hasText(item.location) && (
                <p className="text-[9.5px] text-slate-400">{item.location}</p>
              )}
              <Bullets
                items={item.bullets}
                marker="–"
                className="mt-1 space-y-0.5"
                itemClassName="flex gap-2 text-[10.5px] leading-[1.55] text-slate-600"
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
                <p className="text-[11.5px] leading-snug text-slate-900">
                  <span className="font-semibold">{item.name || 'Project'}</span>
                  {hasText(item.tech) && (
                    <span className="font-normal text-slate-400"> · {item.tech}</span>
                  )}
                </p>
                {hasText(item.link) && (
                  <span className="shrink-0 text-[9px] accent-text">{item.link}</span>
                )}
              </div>
              <Bullets
                items={item.bullets}
                marker="–"
                className="mt-0.5 space-y-0.5"
                itemClassName="flex gap-2 text-[10.5px] leading-[1.55] text-slate-600"
                markerClassName="accent-text"
              />
            </div>
          ))}
        </div>
      )

    case 'skills':
      return (
        <div className="grid grid-cols-[112px_1fr] gap-x-5 gap-y-1.5">
          {resume.skills.map((group) => (
            <Fragment key={group.id}>
              <p className="text-[9.5px] font-medium uppercase tracking-[0.08em] text-slate-400">
                {group.category}
              </p>
              <p className="text-[10.5px] leading-snug text-slate-700">{group.items}</p>
            </Fragment>
          ))}
        </div>
      )

    case 'education':
      return (
        <div className="space-y-2.5">
          {resume.education.map((item) => (
            <div key={item.id}>
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-[11.5px] leading-snug text-slate-900">
                  <span className="font-semibold">{item.degree || 'Degree'}</span>
                  {hasText(item.school) && (
                    <span className="text-slate-500"> · {item.school}</span>
                  )}
                </p>
                <span className="shrink-0 text-[9.5px] tabular-nums text-slate-400">
                  {formatDateRange(item.start, item.end)}
                </span>
              </div>
              {(hasText(item.location) || hasText(item.details)) && (
                <p className="mt-0.5 text-[10px] text-slate-500">
                  {[item.location, item.details].filter(hasText).join(' · ')}
                </p>
              )}
            </div>
          ))}
        </div>
      )

    case 'certifications':
      return (
        <div className="space-y-1.5">
          {resume.certifications.map((item) => (
            <div key={item.id} className="flex items-baseline justify-between gap-3">
              <p className="text-[10.5px] leading-snug text-slate-700">
                <span className="font-medium text-slate-900">
                  {item.name || 'Certification'}
                </span>
                {hasText(item.issuer) && (
                  <span className="text-slate-500"> · {item.issuer}</span>
                )}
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
          marker="–"
          className="space-y-0.5"
          itemClassName="flex gap-2 text-[10.5px] leading-[1.55] text-slate-600"
          markerClassName="accent-text"
        />
      )
    }
  }
}

export default function MinimalTemplate({ resume }) {
  const personal = resume.personal
  const contact = contactItems(personal).map((item) => item.value)
  const order = orderedSections(resume)

  return (
    <div className="px-12 py-11 font-sans text-slate-800">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[30px] font-semibold leading-none tracking-[-0.02em] text-slate-900">
            {personal.name || 'Your Name'}
          </h1>
          <p className="mt-2 text-[10.5px] font-medium uppercase tracking-[0.18em] accent-text">
            {personal.title || 'Software Engineer'}
          </p>
        </div>
        {contact.length > 0 && (
          <div className="text-right text-[9.5px] leading-[1.7] text-slate-500">
            {contact.map((value) => (
              <p key={value}>{value}</p>
            ))}
          </div>
        )}
      </header>

      <div className="mt-8 space-y-6">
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
