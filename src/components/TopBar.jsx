import {
  Check,
  Download,
  FileText,
  Gauge,
  Loader2,
  RotateCcw,
  Sparkles,
  Undo2,
  Upload,
  WandSparkles,
  Zap,
} from 'lucide-react'
import AccentPicker from './AccentPicker'
import { Button } from './ui'
import { TEMPLATES } from '../lib/templates'
import { cn } from '../lib/utils'

function SaveBadge({ status }) {
  const saving = status === 'saving'
  const error = status === 'error'
  return (
    <div
      className="hidden items-center gap-1.5 pr-1 text-[11px] font-medium text-slate-500 md:flex"
      title="Your resume is saved in this browser"
    >
      {saving ? (
        <Loader2 size={13} className="animate-spin text-indigo-400" />
      ) : (
        <Check size={13} className={error ? 'text-rose-400' : 'text-emerald-400'} />
      )}
      <span className={error ? 'text-rose-400' : undefined}>
        {saving ? 'Saving…' : error ? 'Not saved' : 'Saved locally'}
      </span>
    </div>
  )
}

export default function TopBar({
  templateId,
  onTemplateChange,
  accentId,
  onAccentChange,
  saveStatus,
  onLoadSample,
  onClear,
  onExport,
  onOpenAts,
  onOpenImport,
  onOpenOptimize,
  onOpenQuickOptimize,
  canUndo,
  onUndo,
}) {
  return (
    <header className="no-print z-20 flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-white/[0.08] bg-[#070c16]/95 px-4 py-2.5 backdrop-blur lg:px-6">
      <div className="flex items-center gap-2.5">
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-950/50">
          <FileText size={18} />
        </div>
        <div className="leading-tight">
          <p className="text-[13.5px] font-semibold tracking-tight text-slate-100">
            Resume Builder
          </p>
          <p className="hidden text-[10.5px] text-slate-500 sm:block">
            Engineer edition · local + optional model
          </p>
        </div>
      </div>

      <div className="order-3 flex w-full min-w-0 items-center justify-center gap-2 sm:order-none sm:w-auto">
        <div className="hide-scrollbar min-w-0 flex-1 overflow-x-auto sm:flex-none sm:overflow-visible">
          <div className="inline-flex w-max items-center gap-1 rounded-lg border border-white/[0.06] bg-white/[0.04] p-1">
            {TEMPLATES.map((template) => {
              const active = template.id === templateId
              return (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => onTemplateChange(template.id)}
                  title={`${template.description}${template.safe ? ' · ATS-safe' : ''}`}
                  aria-pressed={active}
                  className={cn(
                    'rounded-md px-2.5 py-1.5 text-[11.5px] font-medium transition sm:px-3',
                    active
                      ? 'bg-slate-800 text-white shadow-sm shadow-black/30'
                      : 'text-slate-400 hover:text-slate-100',
                  )}
                >
                  {template.name}
                </button>
              )
            })}
          </div>
        </div>
        <AccentPicker accentId={accentId} onChange={onAccentChange} />
      </div>

      <div className="ml-auto flex items-center gap-1.5">
        <SaveBadge status={saveStatus} />
        {canUndo && (
          <Button
            variant="secondary"
            size="sm"
            onClick={onUndo}
            aria-label="Undo the last resume change"
            title="Restore the resume from before the last import, optimization, sample or clear"
          >
            <Undo2 size={14} />
            <span className="hidden sm:inline">Undo</span>
          </Button>
        )}
        <Button
          variant="secondary"
          size="sm"
          onClick={onOpenQuickOptimize}
          aria-label="Optimize resume without a job description"
          title="Improve ATS readability from your current resume — no job description needed"
        >
          <WandSparkles size={14} />
          <span className="hidden xl:inline">Optimize</span>
        </Button>
        <Button
          variant="optimize"
          size="sm"
          onClick={onOpenOptimize}
          aria-label="Optimize resume for a job description"
          title="Optimize and tailor your resume for a job description"
        >
          <Zap size={14} />
          <span className="hidden xl:inline">AI agent</span>
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={onOpenAts}
          title="Analyze your resume against a job description"
        >
          <Gauge size={14} />
          <span className="hidden xl:inline">ATS check</span>
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={onOpenImport}
          aria-label="Import an existing resume"
          title="Import a PDF, DOCX, TXT, or Markdown resume"
        >
          <Upload size={14} />
          <span className="hidden xl:inline">Import</span>
        </Button>
        <Button
          variant="secondary"
          size="sm"
          className="max-sm:hidden"
          onClick={onLoadSample}
          title="Replace with sample resume"
        >
          <Sparkles size={14} />
          <span className="hidden xl:inline">Sample</span>
        </Button>
        <Button
          variant="secondary"
          size="sm"
          className="max-sm:hidden"
          onClick={onClear}
          title="Clear all content"
        >
          <RotateCcw size={14} />
          <span className="hidden xl:inline">Clear</span>
        </Button>
        <Button
          variant="primary"
          size="sm"
          onClick={onExport}
          title="Download the resume as a PDF"
        >
          <Download size={14} />
          Download PDF
        </Button>
      </div>
    </header>
  )
}
