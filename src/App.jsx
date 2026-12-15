import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import EditorPanel from './components/editor/EditorPanel'
import PreviewToolbar from './components/preview/PreviewToolbar'
import ResumePreview from './components/preview/ResumePreview'
import TopBar from './components/TopBar'
import AtsDrawer from './components/tools/AtsDrawer'
import OptimizeDrawer from './components/tools/OptimizeDrawer'
import ImportDrawer from './components/tools/ImportDrawer'
import { createBlankResume, createSampleResume } from './data/resume'
import { DEFAULT_ACCENT } from './lib/accents'
import { downloadResumePdf } from './lib/exportPdf'
import { loadState, saveState } from './lib/storage'

const DEFAULT_ZOOM = 0.85
const A4_WIDTH_PX = 794

// On a phone the A4 sheet at 85% is wider than the screen; start zoomed to fit.
function initialZoom() {
  if (typeof window === 'undefined') return DEFAULT_ZOOM
  const fit = Math.floor(((window.innerWidth - 40) / A4_WIDTH_PX) * 20) / 20
  return Math.min(DEFAULT_ZOOM, Math.max(0.35, fit))
}

export default function App() {
  const [state, setState] = useState(
    () =>
      loadState() ?? {
        resume: createSampleResume(),
        templateId: 'modern',
        accent: DEFAULT_ACCENT,
        jobDescription: '',
      },
  )
  const [zoom, setZoom] = useState(initialZoom)
  const [saveStatus, setSaveStatus] = useState('saved')
  const [activeTool, setActiveTool] = useState(null)
  const [optimizeMode, setOptimizeMode] = useState('job')
  const [toast, setToast] = useState(null)
  const [snapshot, setSnapshot] = useState(null)
  const previewScrollRef = useRef(null)

  const { resume, templateId, accent, jobDescription } = state

  const openOptimize = (mode = 'job') => {
    setOptimizeMode(mode)
    setActiveTool('optimize')
  }

  const update = (updater) =>
    setState((current) => ({
      ...current,
      resume:
        typeof updater === 'function'
          ? updater(current.resume)
          : { ...current.resume, ...updater },
    }))

  const handleTemplateChange = (nextId) =>
    setState((current) => ({ ...current, templateId: nextId }))

  const handleAccentChange = (nextAccent) =>
    setState((current) => ({ ...current, accent: nextAccent }))

  const handleJobDescriptionChange = (value) =>
    setState((current) => ({ ...current, jobDescription: value }))

  useEffect(() => {
    setSaveStatus('saving')
    const timer = setTimeout(() => {
      const ok = saveState({ resume, templateId, accent, jobDescription })
      setSaveStatus(ok ? 'saved' : 'error')
    }, 400)
    return () => clearTimeout(timer)
  }, [resume, templateId, accent, jobDescription])

  useEffect(() => {
    const name = resume.personal.name.trim()
    document.title = name ? `${name} — Resume` : 'Resume Builder'
  }, [resume.personal.name])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 8000)
    return () => clearTimeout(timer)
  }, [toast])

  const handleLoadSample = () => {
    if (!window.confirm('Replace the current resume with the sample resume?')) return
    setSnapshot({ resume, templateId, source: 'sample' })
    setState((current) => ({ ...current, resume: createSampleResume() }))
    setToast({ message: 'Sample resume loaded', undo: true })
  }

  const handleClear = () => {
    if (!window.confirm('Clear all resume content? You can undo this right after.')) return
    setSnapshot({ resume, templateId, source: 'clear' })
    setState((current) => ({ ...current, resume: createBlankResume() }))
    setToast({ message: 'Resume cleared', undo: true })
  }

  const handleImport = ({ resume: importedResume, templateId: importedTemplate, next, sourceName }) => {
    setSnapshot({ resume, templateId, source: 'import' })
    setState((current) => ({
      ...current,
      resume: importedResume,
      templateId: importedTemplate,
    }))
    if (next === 'optimize') openOptimize('job')
    else setActiveTool(null)
    setToast({
      message: `Imported ${sourceName} · ${
        next === 'optimize'
          ? 'paste a job description to tailor, or switch to Optimize resume'
          : 'review the parsed details'
      }`,
      undo: true,
    })
  }

  const scrollPreviewToTop = () => {
    requestAnimationFrame(() => {
      previewScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
    })
  }

  const handleExport = async () => {
    try {
      await downloadResumePdf(resume)
      setToast({ message: 'PDF downloaded. Check your Downloads folder.' })
      return true
    } catch (error) {
      setToast({
        message:
          error instanceof Error
            ? `Could not create the PDF: ${error.message}`
            : 'Could not create the PDF.',
      })
      return false
    }
  }

  const handleAgentDownload = async () => {
    const ok = await handleExport()
    if (!ok) return

    setActiveTool(null)
    scrollPreviewToTop()
    setToast({
      message: 'PDF downloaded. The optimized resume is shown in the editor and preview.',
      undo: true,
    })
  }

  const applyOptimized = (optimization) => {
    if (!optimization?.optimizedResume) return

    const resumeOnly = optimization.mode === 'resume'
    const optimized = optimization.optimizedResume
    const currentExperience = resume.experience ?? []
    const optimizedExperience = optimized.experience ?? []

    // Job tailoring is append-only and limited to summary, skills, and new
    // experience lines. Resume-only optimization may rewrite existing bullets,
    // but only when the role IDs and bullet counts/order match exactly. Merge
    // onto the current resume so an unexpected result cannot alter other data.
    const experience = currentExperience.map((role) => {
      const nextRole = optimizedExperience.find((entry) => entry.id === role.id)
      if (!nextRole || !Array.isArray(nextRole.bullets)) return role

      const currentBullets = role.bullets ?? []
      const nextBullets = nextRole.bullets
      if (resumeOnly) {
        if (nextBullets.length !== currentBullets.length) return role
        return {
          ...role,
          bullets: nextBullets.map((bullet, index) =>
            typeof bullet === 'string' && bullet.trim() ? bullet : currentBullets[index],
          ),
        }
      }

      const samePrefix =
        nextBullets.length >= currentBullets.length &&
        currentBullets.every(
          (bullet, index) =>
            String(bullet).replace(/\s+/g, ' ').trim() ===
            String(nextBullets[index] ?? '').replace(/\s+/g, ' ').trim(),
        )

      if (!samePrefix || nextBullets.length === currentBullets.length) return role
      return {
        ...role,
        bullets: [...currentBullets, ...nextBullets.slice(currentBullets.length)],
      }
    })

    const tailoredResume = {
      ...resume,
      summary:
        typeof optimized.summary === 'string' ? optimized.summary : resume.summary,
      skills:
        !resumeOnly && Array.isArray(optimized.skills) ? optimized.skills : resume.skills,
      experience,
    }

    setSnapshot({ resume, templateId, source: 'optimize' })
    setState((current) => ({
      ...current,
      resume: tailoredResume,
      templateId,
    }))

    // Close the agent panel as soon as the resume is optimized so the result is
    // visible in the main editor/preview. Downloading is a separate action from
    // the top bar.
    setActiveTool(null)
    scrollPreviewToTop()

    const gapCount = optimization.gaps?.length ?? 0
    const priorityCount = optimization.priorityGaps?.length ?? 0
    const priorityNote =
      priorityCount > 0 && priorityCount < gapCount ? ` (${priorityCount} priority)` : ''
    const gapNote =
      !resumeOnly && gapCount
        ? ` · ${gapCount} gap${gapCount === 1 ? '' : 's'} left${priorityNote}`
        : ''
    const sourceNote = optimization.source === 'llm' ? ' · model-polished' : ''
    const bulletsNote =
      resumeOnly && optimization.bulletsRewritten > 0
        ? ` · ${optimization.bulletsRewritten} bullet${
            optimization.bulletsRewritten === 1 ? '' : 's'
          } rewritten`
        : ''
    setToast({
      message: `${
        resumeOnly ? 'Resume optimized' : 'Resume tailored'
      }${sourceNote}${bulletsNote} · projected ATS ${
        optimization.scoreAfter
      }/100${gapNote} · shown in the editor and preview`,
      undo: true,
    })
  }

  const handleNoChanges = (message) => {
    setActiveTool(null)
    scrollPreviewToTop()
    setToast({
      message:
        message ||
        'No changes were needed — the current resume already covers this posting.',
    })
  }

  const handleUndo = () => {
    if (!snapshot) return
    const previous = snapshot
    setState((current) => ({
      ...current,
      resume: previous.resume,
      templateId: previous.templateId,
    }))
    setSnapshot(null)
    setActiveTool(null)
    setToast({
      message:
        previous.source === 'import'
          ? 'Reverted imported resume'
          : previous.source === 'clear'
            ? 'Cleared resume restored'
            : 'Previous resume restored',
    })
  }

  return (
    <div className="app-shell flex h-full flex-col overflow-hidden bg-[#060a13] text-slate-200">
      <TopBar
        templateId={templateId}
        onTemplateChange={handleTemplateChange}
        accentId={accent}
        onAccentChange={handleAccentChange}
        saveStatus={saveStatus}
        onLoadSample={handleLoadSample}
        onClear={handleClear}
        onExport={handleExport}
        onOpenAts={() => setActiveTool('ats')}
        onOpenImport={() => setActiveTool('import')}
        onOpenOptimize={() => openOptimize('job')}
        onOpenQuickOptimize={() => openOptimize('resume')}
        canUndo={Boolean(snapshot)}
        onUndo={handleUndo}
      />

      <div className="app-body flex min-h-0 flex-1 flex-col lg:flex-row">
        <EditorPanel resume={resume} update={update} />

        <main
          className="preview-pane relative min-h-0 flex-1 overflow-hidden bg-[#080d18]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, rgb(148 163 184 / 0.16) 1px, transparent 0)',
            backgroundSize: '18px 18px',
          }}
        >
          <div ref={previewScrollRef} className="preview-scroll h-full overflow-auto">
            <PreviewToolbar
              zoom={zoom}
              onZoomChange={setZoom}
              templateId={templateId}
            />
            <div className="preview-canvas flex justify-center px-5 pb-16 pt-1">
              <ResumePreview
                resume={resume}
                templateId={templateId}
                accent={accent}
                zoom={zoom}
              />
            </div>
          </div>
        </main>
      </div>

      <ImportDrawer
        open={activeTool === 'import'}
        onClose={() => setActiveTool(null)}
        templateId={templateId}
        onImport={handleImport}
      />

      <AtsDrawer
        open={activeTool === 'ats'}
        onClose={() => setActiveTool(null)}
        resume={resume}
        templateId={templateId}
        jobDescription={jobDescription}
        onJobDescriptionChange={handleJobDescriptionChange}
        onOpenOptimize={() => openOptimize('job')}
        onOpenQuickOptimize={() => openOptimize('resume')}
      />

      <OptimizeDrawer
        open={activeTool === 'optimize'}
        onClose={() => setActiveTool(null)}
        resume={resume}
        templateId={templateId}
        jobDescription={jobDescription}
        onJobDescriptionChange={handleJobDescriptionChange}
        onApplyOptimized={applyOptimized}
        onNoChanges={handleNoChanges}
        onUndo={handleUndo}
        canUndo={Boolean(snapshot)}
        onViewAts={() => setActiveTool('ats')}
        onDownload={handleAgentDownload}
        initialMode={optimizeMode}
      />

      {toast && (
        <div className="no-print pointer-events-none fixed inset-x-0 bottom-5 z-[60] flex justify-center px-4">
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-auto flex items-center gap-3 rounded-xl border border-white/15 bg-[#0b1220] px-4 py-2.5 text-[12px] text-white shadow-2xl shadow-black/50"
          >
            <span>{toast.message}</span>
            {toast.undo && snapshot && (
              <button
                type="button"
                onClick={handleUndo}
                className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-semibold transition hover:bg-white/20"
              >
                Undo
              </button>
            )}
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="text-slate-400 transition hover:text-white"
            >
              <X size={13} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
