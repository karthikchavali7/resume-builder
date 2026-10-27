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

const MAIN_SECTIONS = ['summary', 'experience', 'projects']
const SIDE_SECTIONS = ['skills', 'education', 'certifications']

const TITLES = {
  summary: 'Profile',
  experience: 'Experience',
  projects: 'Projects',
  skills: 'Skills',
  education: 'Education',
  certifications: 'Certifications',
}

function MainHeading({ children }) {
  return (
    <h2 className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] accent-text">
      {children}
      <span className="h-px flex-1 accent-soft-bg" />
    </h2>
  )
}

function SideHeading({ children }) {
  return (
    <h2 className="mb-2.5 border-b border-white/10 pb-1.5 text-[9px] font-bold uppercase tracking-[0.2em] accent-light-text">
      {children}
    </h2>
  )
}

function MainBody({ id, resume }) {
  switch (id) {
    case 'summary':
      return <p className="text-[11.5px] leading-[1.6] text-slate-600">{resume.summary}</p>

    case 'experience':
      return (
        <div className="space-y-4">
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
                className="mt-1.5 space-y-1"
                itemClassName="flex gap-1.5 text-[10.5px] leading-[1.5] text-slate-600"
                markerClassName="accent-light-text"
              />
            </div>
          ))}
        </div>
      )

    case 'projects':
      return (
        <div className="space-y-3.5">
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
                markerClassName="accent-light-text"
              />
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
          className="space-y-1"
          itemClassName="flex gap-1.5 text-[10.5px] leading-[1.5] text-slate-600"
          markerClassName="accent-light-text"
        />
      )
    }
  }
}

function SideBody({ id, resume }) {
  switch (id) {
    case 'skills':
      return (
        <div className="space-y-2.5">
          {resume.skills.map((group) => (
            <div key={group.id}>
              {hasText(group.category) && (
                <p className="text-[9.5px] font-semibold uppercase tracking-[0.08em] text-white">
                  {group.category}
                </p>
              )}
              {hasText(group.items) && (
                <p className="mt-0.5 text-[10px] leading-[1.5] text-slate-400">{group.items}</p>
              )}
            </div>
          ))}
        </div>
      )

    case 'education':
      return (
        <div className="space-y-3">
          {resume.education.map((item) => (
            <div key={item.id}>
              {hasText(item.degree) && (
                <p className="text-[10.5px] font-semibold leading-snug text-white">
                  {item.degree}
                </p>
              )}
              {hasText(item.school) && (
                <p className="text-[10px] leading-snug text-slate-400">{item.school}</p>
              )}
              {hasText(formatDateRange(item.start, item.end)) && (
                <p className="mt-0.5 text-[9px] text-slate-400">
                  {formatDateRange(item.start, item.end)}
                </p>
              )}
              {hasText(item.details) && (
                <p className="mt-0.5 text-[9px] leading-snug text-slate-400">{item.details}</p>
              )}
            </div>
          ))}
        </div>
      )

    case 'certifications':
      return (
        <div className="space-y-2.5">
          {resume.certifications.map((item) => (
            <div key={item.id}>
              {hasText(item.name) && (
                <p className="text-[10px] font-medium leading-snug text-slate-200">
                  {item.name}
                </p>
              )}
              {(hasText(item.issuer) || hasText(item.year)) && (
                <p className="mt-0.5 text-[9px] text-slate-400">
                  {[item.issuer, item.year].filter(hasText).join(' · ')}
                </p>
              )}
            </div>
          ))}
        </div>
      )

    default:
      return null
  }
}

export default function ModernTemplate({ resume }) {
  const personal = resume.personal
  const contact = contactItems(personal)
  const order = orderedSections(resume)
  const mainOrder = order.filter(
    (id) => MAIN_SECTIONS.includes(id) || Boolean(customSectionFor(resume, id)),
  )
  const sideOrder = order.filter((id) => SIDE_SECTIONS.includes(id))

  return (
    <div className="flex min-h-[297mm] font-sans">
      <aside className="w-[262px] shrink-0 bg-slate-900 px-7 py-9 text-slate-300">
        <div className="mb-4 h-1 w-10 rounded-full accent-bg" />
        <h1 className="text-[27px] font-bold leading-[1.1] tracking-tight text-white">
          {personal.name || 'Your Name'}
        </h1>
        <p className="mt-2 text-[10.5px] font-semibold uppercase tracking-[0.16em] accent-light-text">
          {personal.title || 'Software Engineer'}
        </p>

        {contact.length > 0 && (
          <ul className="mt-6 space-y-2 border-t border-white/10 pt-5 text-[10px] leading-snug">
            {contact.map(({ icon: Icon, value }) => (
              <li key={value} className="flex items-start gap-2">
                <Icon size={11} className="mt-0.5 shrink-0 accent-light-text" />
                <span className="break-all text-slate-300">{value}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-7 space-y-5">
          {sideOrder.map(
            (id) =>
              sectionHasContent(id, resume) && (
                <section key={id}>
                  <SideHeading>{sectionHeading(id, TITLES, resume)}</SideHeading>
                  <SideBody id={id} resume={resume} />
                </section>
              ),
          )}
        </div>
      </aside>

      <div className="min-w-0 flex-1 px-8 py-9">
        <div className="space-y-6">
          {mainOrder.map(
            (id) =>
              sectionHasContent(id, resume) && (
                <section key={id}>
                  <MainHeading>{sectionHeading(id, TITLES, resume)}</MainHeading>
                  <MainBody id={id} resume={resume} />
                </section>
              ),
          )}
        </div>
      </div>
    </div>
  )
}
