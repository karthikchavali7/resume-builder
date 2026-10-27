import {
  AlignLeft,
  BadgeCheck,
  Briefcase,
  Code2,
  FileText,
  FolderGit2,
  GraduationCap,
  Plus,
  User,
} from 'lucide-react'
import {
  SECTION_META,
  customSectionKey,
  getCustomSection,
  isCustomSectionKey,
} from '../../data/resume'
import { moveItem, uid } from '../../lib/utils'
import { SectionCard } from '../ui'
import CertificationsForm from './CertificationsForm'
import CustomSectionForm from './CustomSectionForm'
import EducationForm from './EducationForm'
import ExperienceForm from './ExperienceForm'
import PersonalForm from './PersonalForm'
import ProjectsForm from './ProjectsForm'
import SkillsForm from './SkillsForm'
import SummaryForm from './SummaryForm'

const ICONS = {
  summary: AlignLeft,
  experience: Briefcase,
  projects: FolderGit2,
  skills: Code2,
  education: GraduationCap,
  certifications: BadgeCheck,
}

export default function EditorPanel({ resume, update }) {
  const order = resume.sectionOrder

  const moveSection = (id, direction) =>
    update((state) => {
      const index = state.sectionOrder.indexOf(id)
      return { ...state, sectionOrder: moveItem(state.sectionOrder, index, direction) }
    })

  const badgeFor = (id) => {
    if (isCustomSectionKey(id)) return getCustomSection(resume, id)?.items?.length ?? 0
    switch (id) {
      case 'experience':
        return resume.experience.length
      case 'projects':
        return resume.projects.length
      case 'skills':
        return resume.skills.length
      case 'education':
        return resume.education.length
      case 'certifications':
        return resume.certifications.length
      default:
        return undefined
    }
  }

  const addCustomSection = () =>
    update((state) => {
      const section = { id: uid(), title: 'Additional section', items: [] }
      const key = customSectionKey(section.id)
      return {
        ...state,
        customSections: [...(state.customSections ?? []), section],
        sectionOrder: [...(state.sectionOrder ?? []), key],
      }
    })

  const removeCustomSection = (id) =>
    update((state) => {
      const key = customSectionKey(id)
      return {
        ...state,
        customSections: (state.customSections ?? []).filter((section) => section.id !== id),
        sectionOrder: (state.sectionOrder ?? []).filter((sectionId) => sectionId !== key),
      }
    })

  const renderSection = (id) => {
    switch (id) {
      case 'summary':
        return (
          <SummaryForm
            summary={resume.summary}
            onChange={(summary) => update((state) => ({ ...state, summary }))}
          />
        )
      case 'experience':
        return <ExperienceForm resume={resume} update={update} />
      case 'projects':
        return <ProjectsForm resume={resume} update={update} />
      case 'skills':
        return <SkillsForm resume={resume} update={update} />
      case 'education':
        return <EducationForm resume={resume} update={update} />
      case 'certifications':
        return <CertificationsForm resume={resume} update={update} />
      default: {
        const section = getCustomSection(resume, id)
        return section ? (
          <CustomSectionForm section={section} update={update} />
        ) : null
      }
    }
  }

  return (
    <aside className="editor-pane no-print flex h-[55vh] w-full shrink-0 flex-col border-b border-white/[0.08] bg-[#0a101b] lg:h-auto lg:w-[440px] lg:border-b-0 lg:border-r">
      <div className="editor-scroll min-h-0 flex-1 overflow-y-auto px-3.5 py-4">
        <div className="mb-3 flex items-end justify-between px-1">
          <div>
            <h2 className="text-[13px] font-semibold text-slate-100">Resume content</h2>
            <p className="text-[11px] text-slate-500">Edits save automatically on this device.</p>
          </div>
          <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
            Local only
          </span>
        </div>

        <div className="mb-2.5 overflow-hidden rounded-xl border border-white/10 bg-white/[0.025] shadow-sm shadow-black/20">
          <div className="flex items-center gap-2 px-3.5 py-2.5">
            <User size={15} className="text-slate-500" />
            <h3 className="text-[13px] font-semibold text-slate-200">Personal details</h3>
          </div>
          <div className="border-t border-white/[0.07] p-3">
            <PersonalForm
              personal={resume.personal}
              onChange={(patch) =>
                update((state) => ({
                  ...state,
                  personal: { ...state.personal, ...patch },
                }))
              }
            />
          </div>
        </div>

        <div className="space-y-2.5">
          {order.map((id, index) => {
            const custom = getCustomSection(resume, id)
            const meta = SECTION_META[id]
            if (!meta && !custom) return null
            const title = meta?.title ?? custom.title ?? 'Additional section'
            return (
              <SectionCard
                key={id}
                title={title}
                icon={ICONS[id] ?? FileText}
                badge={badgeFor(id)}
                onMoveUp={() => moveSection(id, -1)}
                onMoveDown={() => moveSection(id, 1)}
                canMoveUp={index > 0}
                canMoveDown={index < order.length - 1}
                onRemove={custom ? () => removeCustomSection(custom.id) : undefined}
              >
                {renderSection(id)}
              </SectionCard>
            )
          })}
          <button
            type="button"
            onClick={addCustomSection}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-white/15 py-2 text-xs font-medium text-slate-500 transition hover:border-indigo-400/40 hover:bg-indigo-500/[0.07] hover:text-indigo-300"
          >
            <Plus size={14} />
            Add another section
          </button>
        </div>

        <p className="px-2 pb-1 pt-4 text-center text-[10.5px] leading-relaxed text-slate-500">
          Reorder sections with the arrows. Everything stays in your browser — export a PDF
          when you are ready to share.
        </p>
      </div>
    </aside>
  )
}
