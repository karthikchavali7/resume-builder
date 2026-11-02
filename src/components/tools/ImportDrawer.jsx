import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardPaste,
  FileText,
  FileUp,
  Loader2,
  ShieldCheck,
  Sparkles,
  UploadCloud,
} from 'lucide-react'
import Drawer from '../Drawer'
import { Button, Textarea } from '../ui'
import { TEMPLATES, getTemplate } from '../../lib/templates'
import { extractTextFromFile, parseResumeText } from '../../lib/importResume'
import { cn } from '../../lib/utils'

const ACCEPTED = '.pdf,.docx,.txt,.md'

function countLabel(value, singular, plural = `${singular}s`) {
  return `${value} ${value === 1 ? singular : plural}`
}

function Stat({ value, label }) {
  return (
    <div className="rounded-lg border border-white/[0.07] bg-white/[0.025] px-2 py-1.5 text-center">
      <p className={cn('text-[15px] font-semibold tabular-nums', value ? 'text-white' : 'text-slate-600')}>
        {value}
      </p>
      <p className="text-[9px] uppercase tracking-wide text-slate-500">{label}</p>
    </div>
  )
}

function TemplateCard({ template, selected, onSelect }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(template.id)}
      aria-pressed={selected}
      className={cn(
        'min-h-[76px] rounded-xl border p-2.5 text-left transition',
        selected
          ? 'border-indigo-400/60 bg-indigo-500/[0.12] shadow-sm shadow-indigo-950/30'
          : 'border-white/10 bg-white/[0.025] hover:border-white/20 hover:bg-white/[0.05]',
      )}
    >
      <span className="flex items-center justify-between gap-1">
        <span className={cn('text-[12px] font-semibold', selected ? 'text-indigo-100' : 'text-slate-200')}>
          {template.name}
        </span>
        {template.safe && (
          <span className="rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-wide text-emerald-300">
            ATS-safe
          </span>
        )}
      </span>
      <span className="mt-1 block text-[10px] leading-snug text-slate-500">
        {template.description}
      </span>
    </button>
  )
}

function ParseSummary({ parsed }) {
  const { resume, stats } = parsed
  const roles = resume.experience.slice(0, 3)
  const skillGroups = resume.skills.slice(0, 3)
  const customSections = (resume.customSections ?? []).slice(0, 5)

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
        <Stat value={stats.experience} label="roles" />
        <Stat value={stats.projects} label="projects" />
        <Stat value={stats.skills} label="skills" />
        <Stat value={stats.education} label="education" />
        <Stat value={stats.certifications} label="certs" />
        <Stat value={stats.customSections ?? 0} label="extra" />
      </div>

      <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3">
        <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Detected header</p>
        <p className="mt-1 text-[13px] font-semibold text-white">
          {resume.personal.name || 'Name not detected'}
        </p>
        <p className="text-[11px] text-slate-400">
          {resume.personal.title || 'Title not detected'}
        </p>
        <p className="mt-1 truncate text-[10px] text-slate-500">
          {[resume.personal.email, resume.personal.phone, resume.personal.location]
            .filter(Boolean)
            .join(' · ') || 'No contact details detected — add them in the editor.'}
        </p>
      </div>

      {roles.length > 0 && (
        <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3">
          <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
            Detected experience
          </p>
          <div className="mt-1.5 space-y-1.5">
            {roles.map((role) => (
              <div key={role.id} className="flex items-baseline justify-between gap-2">
                <p className="min-w-0 truncate text-[11px] text-slate-300">
                  {[role.role, role.company].filter(Boolean).join(' · ') || 'Untitled role'}
                </p>
                <p className="shrink-0 text-[9.5px] tabular-nums text-slate-500">
                  {[role.start, role.end].filter(Boolean).join(' – ')}
                </p>
              </div>
            ))}
            {resume.experience.length > roles.length && (
              <p className="text-[9.5px] text-slate-500">
                +{resume.experience.length - roles.length} more
              </p>
            )}
          </div>
        </div>
      )}

      {skillGroups.length > 0 && (
        <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3">
          <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
            Detected skills
          </p>
          <p className="mt-1 line-clamp-3 text-[10.5px] leading-relaxed text-slate-400">
            {skillGroups.map((group) => `${group.category}: ${group.items}`).join(' · ')}
          </p>
        </div>
      )}

      {resume.education.length > 0 && (
        <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3">
          <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
            Detected education
          </p>
          <div className="mt-1.5 space-y-1">
            {resume.education.slice(0, 2).map((entry) => (
              <div key={entry.id}>
                <p className="truncate text-[10.5px] text-slate-300">
                  {entry.degree || 'Degree not detected'}
                </p>
                <p className="truncate text-[9.5px] text-slate-500">
                  {[entry.school, entry.location, [entry.start, entry.end].filter(Boolean).join(' – ')]
                    .filter(Boolean)
                    .join(' · ') || 'School and dates not detected'}
                </p>
              </div>
            ))}
            {resume.education.length > 2 && (
              <p className="text-[9.5px] text-slate-500">+{resume.education.length - 2} more</p>
            )}
          </div>
        </div>
      )}

      {resume.certifications.length > 0 && (
        <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3">
          <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
            Detected certifications
          </p>
          <p className="mt-1 line-clamp-2 text-[10.5px] leading-relaxed text-slate-400">
            {resume.certifications
              .slice(0, 3)
              .map((entry) => [entry.name, entry.year].filter(Boolean).join(' · '))
              .join(' · ')}
          </p>
        </div>
      )}

      {customSections.length > 0 && (
        <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3">
          <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
            Additional sections preserved
          </p>
          <div className="mt-1.5 space-y-1">
            {customSections.map((section) => (
              <p key={section.id} className="text-[10.5px] leading-relaxed text-slate-400">
                <span className="font-medium text-slate-300">{section.title}</span>
                {section.items?.length ? ` · ${section.items.length} item${section.items.length === 1 ? '' : 's'}` : ''}
              </p>
            ))}
            {(resume.customSections?.length ?? 0) > customSections.length && (
              <p className="text-[9.5px] text-slate-500">
                +{(resume.customSections?.length ?? 0) - customSections.length} more
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default function ImportDrawer({ open, onClose, templateId, onImport }) {
  const [mode, setMode] = useState('upload')
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState('')
  const [parsed, setParsed] = useState(null)
  const [fileName, setFileName] = useState('')
  const [pastedText, setPastedText] = useState('')
  const [selectedTemplate, setSelectedTemplate] = useState(templateId || 'modern')
  const [dragOver, setDragOver] = useState(false)
  const inputRef = useRef(null)
  const requestRef = useRef(0)

  useEffect(() => {
    if (!open) return undefined
    setMode('upload')
    setStatus('idle')
    setError('')
    setParsed(null)
    setFileName('')
    setPastedText('')
    setDragOver(false)
    setSelectedTemplate(templateId || 'modern')
    return () => {
      requestRef.current += 1
    }
  }, [open, templateId])

  const parseText = (text, source) => {
    const result = parseResumeText(text)
    setParsed(result)
    setFileName(source)
    setStatus('ready')
    setError('')
  }

  const readFile = async (file) => {
    if (!file) return
    const request = requestRef.current + 1
    requestRef.current = request
    setStatus('reading')
    setError('')
    setParsed(null)
    setFileName(file.name)

    try {
      const text = await extractTextFromFile(file)
      if (requestRef.current !== request) return
      if (text.trim().length < 40) {
        throw new Error(
          'No selectable text was found. If this is a scanned PDF, export a DOCX or paste the text instead.',
        )
      }
      const result = parseResumeText(text)
      if (requestRef.current !== request) return
      setParsed(result)
      setStatus('ready')
    } catch (nextError) {
      if (requestRef.current !== request) return
      setStatus('error')
      setError(nextError?.message || 'Could not read that file.')
    }
  }

  const handleFileInput = (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    readFile(file)
  }

  const handleDrop = (event) => {
    event.preventDefault()
    setDragOver(false)
    const file = event.dataTransfer.files?.[0]
    readFile(file)
  }

  const handlePasteParse = () => {
    if (pastedText.trim().length < 40) {
      setError('Paste a little more resume text first.')
      return
    }
    try {
      parseText(pastedText, 'Pasted resume text')
    } catch (nextError) {
      setStatus('error')
      setError(nextError?.message || 'Could not parse that text.')
    }
  }

  const handleImport = (next) => {
    if (!parsed) return
    onImport({
      resume: parsed.resume,
      templateId: selectedTemplate,
      next,
      sourceName: fileName || 'Resume',
    })
  }

  const selected = getTemplate(selectedTemplate)
  const isBusy = status === 'reading'

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Import an existing resume"
      subtitle="Upload a resume, check what we found, and choose a template. Parsing stays in your browser."
      icon={UploadCloud}
    >
      <div className="space-y-4">
        {!parsed && (
          <>
            <div className="flex rounded-lg border border-white/[0.07] bg-white/[0.025] p-1">
              <button
                type="button"
                onClick={() => setMode('upload')}
                className={cn(
                  'flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-medium transition',
                  mode === 'upload'
                    ? 'bg-slate-800 text-white shadow-sm shadow-black/30'
                    : 'text-slate-400 hover:text-slate-200',
                )}
              >
                <FileUp size={13} />
                Upload file
              </button>
              <button
                type="button"
                onClick={() => setMode('paste')}
                className={cn(
                  'flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-medium transition',
                  mode === 'paste'
                    ? 'bg-slate-800 text-white shadow-sm shadow-black/30'
                    : 'text-slate-400 hover:text-slate-200',
                )}
              >
                <ClipboardPaste size={13} />
                Paste text
              </button>
            </div>

            {mode === 'upload' ? (
              <div
                onDragOver={(event) => {
                  event.preventDefault()
                  setDragOver(true)
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                className={cn(
                  'rounded-2xl border border-dashed px-5 py-9 text-center transition',
                  dragOver
                    ? 'border-indigo-400/70 bg-indigo-500/10'
                    : 'border-white/15 bg-white/[0.02] hover:border-indigo-400/40 hover:bg-indigo-500/[0.04]',
                )}
              >
                <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-indigo-500/15 text-indigo-300">
                  {isBusy ? <Loader2 size={24} className="animate-spin" /> : <UploadCloud size={24} />}
                </div>
                <p className="mt-3 text-[13px] font-semibold text-slate-200">
                  {isBusy ? 'Reading your file locally…' : 'Drop your resume here'}
                </p>
                <p className="mt-1 text-[10.5px] text-slate-500">
                  PDF, DOCX, TXT, or Markdown · up to 10 MB
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-3"
                  onClick={() => inputRef.current?.click()}
                  disabled={isBusy}
                >
                  <FileText size={13} />
                  Choose file
                </Button>
                <input
                  ref={inputRef}
                  type="file"
                  accept={ACCEPTED}
                  onChange={handleFileInput}
                  className="hidden"
                />
                <p className="mt-4 flex items-center justify-center gap-1.5 text-[9.5px] text-slate-500">
                  <ShieldCheck size={12} className="text-emerald-400" />
                  Parsed on this device. Nothing is uploaded.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <Textarea
                  label="Resume text"
                  value={pastedText}
                  onChange={(event) => {
                    setPastedText(event.target.value)
                    if (error) setError('')
                  }}
                  rows={10}
                  placeholder={
                    'Paste your resume text here, including section headings such as SUMMARY, EXPERIENCE, SKILLS, and EDUCATION.'
                  }
                  hint="Use the same section headings as your resume so the parser can preserve the structure."
                />
                <Button variant="secondary" size="sm" onClick={handlePasteParse}>
                  <Sparkles size={13} />
                  Parse pasted text
                </Button>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-400/25 bg-rose-500/[0.07] p-3 text-[10.5px] leading-relaxed text-rose-200">
                <AlertCircle size={14} className="mt-0.5 shrink-0 text-rose-300" />
                <span>{error}</span>
              </div>
            )}

            <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3">
              <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
                What happens next
              </p>
              <ol className="mt-1.5 space-y-1 text-[10.5px] leading-relaxed text-slate-400">
                <li>1. We extract the text and detect your sections, roles, skills, and dates.</li>
                <li>2. You choose a template and review what was found.</li>
                <li>3. Edit manually, or paste a job description to optimize the imported resume.</li>
              </ol>
            </div>
          </>
        )}

        {parsed && (
          <>
            <div className="flex items-start justify-between gap-3 rounded-xl border border-emerald-400/20 bg-emerald-500/[0.06] p-3">
              <div className="flex min-w-0 items-start gap-2">
                <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-300" />
                <div className="min-w-0">
                  <p className="truncate text-[11.5px] font-semibold text-emerald-100">
                    {fileName || 'Resume parsed'}
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    {countLabel(parsed.sectionsFound, 'section')} detected. Check the details below.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setParsed(null)
                  setStatus('idle')
                  setError('')
                }}
                className="shrink-0 text-[10px] font-medium text-slate-400 underline-offset-2 hover:text-slate-200 hover:underline"
              >
                Start over
              </button>
            </div>

            <ParseSummary parsed={parsed} />

            {parsed.warnings.length > 0 && (
              <div className="rounded-xl border border-amber-400/20 bg-amber-500/[0.055] p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-100">
                  <AlertTriangle size={13} className="text-amber-300" />
                  Review before importing
                </p>
                <ul className="mt-1.5 space-y-1">
                  {parsed.warnings.map((warning) => (
                    <li key={warning} className="flex gap-1.5 text-[10px] leading-relaxed text-slate-400">
                      <span className="mt-[5px] h-1 w-1 shrink-0 rounded-full bg-amber-300/70" />
                      {warning}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <div className="flex items-end justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium text-slate-300">Choose a template</p>
                  <p className="mt-0.5 text-[10px] text-slate-500">
                    You can change this later from the top bar.
                  </p>
                </div>
                <span className="text-[9.5px] text-slate-500">{selected.name}</span>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {TEMPLATES.map((template) => (
                  <TemplateCard
                    key={template.id}
                    template={template}
                    selected={template.id === selectedTemplate}
                    onSelect={setSelectedTemplate}
                  />
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-amber-400/15 bg-amber-500/[0.04] px-3 py-2 text-[10px] leading-relaxed text-amber-100/80">
              This replaces the resume currently in the editor. The import is saved locally and can
              be undone from the toast. Nothing is uploaded.
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                variant="secondary"
                size="md"
                className="flex-1"
                onClick={() => handleImport('edit')}
              >
                <FileText size={14} />
                Import & edit
              </Button>
              <Button
                variant="optimize"
                size="md"
                className="flex-1"
                onClick={() => handleImport('optimize')}
              >
                <Sparkles size={14} />
                Import & optimize
                <ArrowRight size={14} />
              </Button>
            </div>
            <p className="text-center text-[9.5px] leading-relaxed text-slate-500">
              Import & optimize opens the optimizer. Paste a job description to tailor, or switch
              to Optimize resume to improve ATS readability without a posting. It runs locally, or
              uses your configured server-side model (with structured contact fields omitted) when
              available.
            </p>
          </>
        )}
      </div>
    </Drawer>
  )
}
