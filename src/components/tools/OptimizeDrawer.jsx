import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  Briefcase,
  Check,
  CheckCircle2,
  Cloud,
  Cpu,
  Download,
  FileText,
  Gauge,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Tags,
  Zap,
} from 'lucide-react'
import Drawer from '../Drawer'
import { Button, Textarea } from '../ui'
import { checkAgentBackend, requestModelTailoring } from '../../lib/api'
import { optimizeResumeForJob } from '../../lib/optimize'
import { getTemplate } from '../../lib/templates'
import { cn } from '../../lib/utils'

const CHANGE_ICONS = {
  summary: FileText,
  skills: Tags,
  experience: Briefcase,
  model: Sparkles,
}

function trimModelName(value) {
  const text = String(value ?? '').trim()
  if (!text) return 'configured model'
  return text.length > 34 ? `${text.slice(0, 31)}…` : text
}

function Stat({ value, label }) {
  return (
    <div className="rounded-lg bg-black/20 px-2 py-1.5 text-center">
      <p className="text-[15px] font-semibold tabular-nums text-white">{value}</p>
      <p className="text-[9px] uppercase tracking-wide text-slate-500">{label}</p>
    </div>
  )
}

function ScoreCard({ result, onDownload, onViewAts, onUndo, canUndo }) {
  const applied = result.changes.length > 0
  const weighted = Math.round((result.coverage.weighted ?? 0) * 100)
  const previousTemplate = getTemplate(result.previousTemplateId)
  const nextTemplate = getTemplate(result.templateId)
  const gapCount = result.gaps.length
  const priorityCount = result.priorityGaps?.length ?? 0
  const unsupportedAddedCount = result.unsupportedSkillsAdded?.length ?? 0
  const priorityNote =
    priorityCount > 0 && priorityCount < gapCount ? ` (${priorityCount} high priority)` : ''

  return (
    <div className="rounded-2xl border border-indigo-400/25 bg-gradient-to-br from-indigo-500/[0.18] via-white/[0.03] to-transparent p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-indigo-300">
              Projected ATS match
            </p>
            <span
              className={cn(
                'rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold',
                applied
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-white/[0.08] text-slate-300',
              )}
            >
              {applied ? 'Applied to resume' : 'Already optimized'}
            </span>
            <span
              title={
                result.source === 'llm'
                  ? `Summary polished by ${result.model || 'the configured model'}`
                  : 'Evidence-bound optimization ran locally'
              }
              className={cn(
                'rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold',
                result.source === 'llm'
                  ? 'bg-sky-500/15 text-sky-300'
                  : 'bg-white/[0.08] text-slate-300',
              )}
            >
              {result.source === 'llm' ? 'Model-polished' : 'Local agent'}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-end gap-2">
            <span className="text-[36px] font-semibold leading-none text-white">
              {result.scoreAfter}
            </span>
            <span className="mb-0.5 text-[12px] text-slate-500">/100</span>
            <span
              className={cn(
                'mb-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold',
                result.delta > 0
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : result.delta < 0
                    ? 'bg-rose-500/15 text-rose-300'
                    : 'bg-white/[0.08] text-slate-300',
              )}
            >
              {result.delta > 0 ? '+' : ''}
              {result.delta} vs before
            </span>
          </div>
          <p className="mt-1 text-[10.5px] leading-relaxed text-slate-400">
            {result.scoreBefore} · {previousTemplate.name}
            {result.templateChanged ? ` → ${nextTemplate.name}` : ` · ${nextTemplate.name}`}{' '}
            · targeted at “{result.plan.title || 'this role'}”
          </p>
        </div>
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-400/15 text-indigo-200">
          {applied ? <CheckCircle2 size={21} /> : <Gauge size={21} />}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <Stat
          value={`${result.coverage.matched}/${result.coverage.total}`}
          label="requirements"
        />
        <Stat value={result.coverage.backed} label="in work history" />
        <Stat value={priorityCount} label="priority gaps" />
      </div>

      <div className="mt-3">
        <div className="flex items-center justify-between text-[10px] text-slate-400">
          <span>Weighted keyword coverage</span>
          <span className="tabular-nums">{weighted}%</span>
        </div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-indigo-400 transition-all duration-500"
            style={{ width: `${weighted}%` }}
          />
        </div>
        <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500">
          {result.supportedTotal > 0
            ? `${result.matchedSupported}/${result.supportedTotal} supported requirements are represented.`
            : 'No requirements are supported by your resume.'}
          {gapCount > 0 ? (
            <>
              {' '}
              {gapCount} requirement{gapCount === 1 ? '' : 's'}{' '}
              {gapCount === 1 ? 'has' : 'have'} no evidence{priorityNote}, so{' '}
              {gapCount === 1 ? 'it honestly caps' : 'they honestly cap'} the score.
            </>
          ) : unsupportedAddedCount > 0 ? (
            ` ${unsupportedAddedCount} requirement${
              unsupportedAddedCount === 1 ? ' was' : 's were'
            } added to Skills without resume evidence. Review before exporting.`
          ) : (
            ' No unsupported requirements were found.'
          )}
        </p>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="primary" className="flex-1" onClick={onDownload}>
          <Download size={15} />
          Download PDF
        </Button>
        <Button variant="secondary" onClick={onViewAts}>
          <Gauge size={15} />
          ATS report
        </Button>
      </div>
      <p className="mt-1.5 text-[9.5px] text-slate-500">
        Downloads a clean, single-column PDF with selectable text — ready for ATS upload.
      </p>

      {applied && (
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          className="mt-2 inline-flex items-center gap-1.5 text-[10.5px] font-medium text-slate-400 transition hover:text-white disabled:opacity-40"
        >
          <RotateCcw size={12} />
          Undo this optimization
        </button>
      )}
    </div>
  )
}

export default function OptimizeDrawer({
  open,
  onClose,
  resume,
  templateId,
  jobDescription,
  onJobDescriptionChange,
  onApplyOptimized,
  onNoChanges,
  onUndo,
  canUndo,
  onViewAts,
  onDownload,
}) {
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [addMissingSkills, setAddMissingSkills] = useState(true)
  const [addExperienceLines, setAddExperienceLines] = useState(true)
  const [backend, setBackend] = useState({
    status: 'idle',
    reachable: false,
    configured: false,
  })
  const resultRef = useRef(null)
  const textareaRef = useRef(null)
  const requestRef = useRef(0)
  const abortRef = useRef(null)
  const busyRef = useRef(false)
  const latestRef = useRef({
    resume,
    jobDescription,
    templateId,
    addMissingSkills,
    addExperienceLines,
  })

  useEffect(() => {
    latestRef.current = {
      resume,
      jobDescription,
      templateId,
      addMissingSkills,
      addExperienceLines,
    }
  }, [resume, jobDescription, templateId, addMissingSkills, addExperienceLines])

  useEffect(() => {
    if (!open) {
      abortRef.current?.abort()
      abortRef.current = null
      requestRef.current += 1
      busyRef.current = false
      setBusy(false)
      return
    }

    setError('')
    setNotice('')
  }, [open])

  useEffect(() => {
    if (!open) return undefined

    const controller = new AbortController()
    let alive = true
    setBackend((current) => ({ ...current, status: 'checking' }))

    checkAgentBackend({ signal: controller.signal }).then((health) => {
      if (!alive) return
      setBackend({
        ...health,
        status: health.reachable ? 'ready' : 'offline',
      })
    })

    return () => {
      alive = false
      controller.abort()
    }
  }, [open])

  const activeResult =
    result &&
    jobDescription.trim() === result.jobDescription &&
    templateId === result.templateId &&
    JSON.stringify(resume) === JSON.stringify(result.optimizedResume)
      ? result
      : null

  useEffect(() => {
    if (activeResult) resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [activeResult])

  const handleOptimize = async () => {
    if (busyRef.current) return

    setError('')
    setNotice('')

    let localOutcome
    try {
      localOutcome = optimizeResumeForJob({
        resume,
        jobDescription,
        templateId,
        includeUnsupportedSkills: addMissingSkills,
        includeExperienceAdditions: addExperienceLines,
      })
    } catch (cause) {
      setResult(null)
      setError(
        cause instanceof Error
          ? cause.message
          : 'Could not optimize this job description. Try pasting the full posting.',
      )
      return
    }

    const useModel = backend.status === 'ready' && backend.configured
    if (!useModel) {
      setResult(localOutcome)
      if (localOutcome.changes.length > 0) onApplyOptimized(localOutcome)
      else onNoChanges?.('No changes were needed — your resume already covers this posting.')
      return
    }

    const requestId = ++requestRef.current
    const controller = new AbortController()
    abortRef.current = controller
    busyRef.current = true
    setBusy(true)

    const configuredTimeout = Number(backend.timeoutMs)
    const timeoutMs = Number.isFinite(configuredTimeout)
      ? Math.max(30_000, configuredTimeout + 15_000)
      : 150_000

    try {
      const remote = await requestModelTailoring({
        resume,
        jobDescription,
        templateId,
        includeUnsupportedSkills: addMissingSkills,
        includeExperienceAdditions: addExperienceLines,
        signal: controller.signal,
        timeoutMs,
      })
      if (requestRef.current !== requestId) return

      const latest = latestRef.current
      if (
        latest.jobDescription !== jobDescription ||
        latest.templateId !== templateId ||
        latest.addMissingSkills !== addMissingSkills ||
        latest.addExperienceLines !== addExperienceLines ||
        JSON.stringify(latest.resume) !== JSON.stringify(resume)
      ) {
        setNotice(
          'Your resume or job description changed while the model was working. Run the optimization again to apply the latest version.',
        )
        return
      }

      setResult(remote)
      if (remote.changes.length > 0) onApplyOptimized(remote)
      else
        onNoChanges?.(
          remote.fallbackReason ??
            'No changes were needed — your resume already covers this posting.',
        )

      if (remote.source === 'local' && remote.fallbackReason) {
        setNotice(remote.fallbackReason)
      }
    } catch (cause) {
      if (requestRef.current !== requestId) return
      if (cause?.name === 'AbortError') return

      setResult(localOutcome)
      if (localOutcome.changes.length > 0) onApplyOptimized(localOutcome)
      else
        onNoChanges?.(
          `The model backend could not be used, so the local agent was applied. ${
            localOutcome.fallbackReason ??
            'No additional changes were needed for this posting.'
          }`,
        )
      setNotice(
        `The model backend could not be used, so the local agent was applied. ${
          cause instanceof Error ? cause.message : 'The request failed.'
        }`,
      )
    } finally {
      if (requestRef.current === requestId) {
        busyRef.current = false
        setBusy(false)
        if (abortRef.current === controller) abortRef.current = null
      }
    }
  }

  const handleOptimizeAnother = () => {
    setResult(null)
    setError('')
    setNotice('')
    requestAnimationFrame(() => textareaRef.current?.focus())
  }

  const applied = Boolean(activeResult && activeResult.changes.length > 0)
  const gapDetails =
    activeResult?.gapDetails ??
    (activeResult?.gaps ?? []).map((term) => ({
      term,
      priority: activeResult?.priorityGaps?.includes(term) ?? false,
    }))
  const priorityGapCount =
    activeResult?.priorityGaps?.length ??
    gapDetails.filter((entry) => entry.priority).length
  const unsupportedSkillSet = new Set(
    (activeResult?.unsupportedSkillsAdded ?? []).map((term) => term.toLowerCase()),
  )

  const backendChecking = backend.status === 'checking'
  const modelConnected = backend.status === 'ready' && backend.configured
  const backendReachableUnconfigured =
    backend.status === 'ready' && backend.reachable && !backend.configured
  const modelName = trimModelName(backend.model)
  const subtitle = modelConnected
    ? `Model configured (${modelName}). The browser sends your full resume and posting to this app's server; the server sends the configured model a copy with structured contact fields omitted. The API key stays server-side.`
    : backendReachableUnconfigured
      ? 'The model backend is reachable but not configured. The local agent runs in your browser; add a model to .env to enable model-written wording.'
      : 'Built-in local agent. Paste a job description and it optimizes and tailors the resume in your browser — no upload, no API key, no external AI service.'
  const textareaHint = modelConnected
    ? 'Your full resume and this posting are sent to the app server. The server sends the model a copy with structured contact fields omitted; the API key stays server-side.'
    : 'More detail gives a better match. Nothing is sent anywhere; matching runs in this browser.'
  const honestyNote = modelConnected
    ? 'Applies immediately and is undoable. The model may polish the summary and append new experience lines when enabled; existing bullets are never edited. Skills can include job-description terms. Review before exporting.'
    : 'Applies immediately and is undoable. Only your summary and skills are tailored; jobs, existing bullets, projects, certifications, headline, and template stay unchanged.'

  return (
    <Drawer open={open} onClose={onClose} title="AI resume agent" subtitle={subtitle} icon={Zap}>
      {!activeResult ? (
        <div className="space-y-3">
          <div className="rounded-xl border border-indigo-400/20 bg-indigo-500/[0.08] p-3">
            <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-indigo-100">
              <Sparkles size={13} />
              What the agent does
            </p>
            <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[10.5px] leading-relaxed text-slate-400">
              <span className="flex items-start gap-1.5">
                <Check size={11} className="mt-0.5 shrink-0 text-emerald-400" />
                Rewrites your summary for the target role.
              </span>
              <span className="flex items-start gap-1.5">
                <Check size={11} className="mt-0.5 shrink-0 text-emerald-400" />
                Adds job requirements to your skills, including gaps when enabled.
              </span>
              <span className="flex items-start gap-1.5">
                <Check size={11} className="mt-0.5 shrink-0 text-emerald-400" />
                Keeps existing jobs, bullets, projects, certifications, and dates unchanged.
              </span>
              <span className="flex items-start gap-1.5">
                <Check size={11} className="mt-0.5 shrink-0 text-emerald-400" />
                Can append job-description lines to your latest role when enabled.
              </span>
              <span className="flex items-start gap-1.5">
                <Check size={11} className="mt-0.5 shrink-0 text-emerald-400" />
                Leaves your headline, contact details, and template untouched.
              </span>
            </div>
          </div>

          <div
            className={cn(
              'flex items-start gap-2 rounded-lg border px-2.5 py-2 text-[10px] leading-relaxed',
              modelConnected
                ? 'border-sky-400/20 bg-sky-500/[0.07] text-sky-100'
                : 'border-white/10 bg-white/[0.025] text-slate-400',
            )}
          >
            {backendChecking ? (
              <Loader2 size={13} className="mt-0.5 shrink-0 animate-spin text-indigo-300" />
            ) : modelConnected ? (
              <Cloud size={13} className="mt-0.5 shrink-0 text-sky-300" />
            ) : (
              <Cpu size={13} className="mt-0.5 shrink-0 text-emerald-400" />
            )}
            <span>
              <strong
                className={cn(
                  'font-semibold',
                  modelConnected ? 'text-sky-100' : 'text-slate-300',
                )}
              >
                {backendChecking
                  ? 'Checking model backend…'
                  : modelConnected
                    ? 'Model configured'
                    : 'Local agent'}
              </strong>
              {' · '}
              {backendChecking
                ? 'The local agent works even if the server is offline.'
                : modelConnected
                  ? `The summary and optional experience lines are written by ${modelName}. Structured contact fields are omitted from the prompt.`
                  : backendReachableUnconfigured
                    ? backend.reason ||
                      'The server is running but no model is configured. Add LLM_MODEL and, for remote providers, LLM_API_KEY to .env.'
                    : 'Everything runs in this browser; no resume text leaves this device.'}
            </span>
          </div>

          <Textarea
            ref={textareaRef}
            label="Job description"
            rows={9}
            value={jobDescription}
            onChange={(event) => onJobDescriptionChange(event.target.value)}
            placeholder="Paste the full posting here — title, required qualifications, preferred skills, and responsibilities."
            hint={textareaHint}
            disabled={busy}
          />

          <label
            className={cn(
              'flex cursor-pointer items-start gap-2 rounded-lg border px-2.5 py-2 text-[10px] leading-relaxed transition',
              addMissingSkills
                ? 'border-indigo-400/25 bg-indigo-500/[0.07] text-slate-300'
                : 'border-white/10 bg-white/[0.025] text-slate-400',
              busy && 'cursor-not-allowed opacity-60',
            )}
          >
            <input
              type="checkbox"
              checked={addMissingSkills}
              onChange={(event) => setAddMissingSkills(event.target.checked)}
              disabled={busy}
              className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-indigo-500"
            />
            <span>
              <span className="block font-semibold text-slate-200">
                Add missing job requirements to Skills
              </span>
              Adds the posting&apos;s requirement terms even when they are not found in your
              resume. Review the result before exporting.
            </span>
          </label>

          <label
            className={cn(
              'flex cursor-pointer items-start gap-2 rounded-lg border px-2.5 py-2 text-[10px] leading-relaxed transition',
              addExperienceLines && modelConnected
                ? 'border-amber-400/25 bg-amber-500/[0.06] text-slate-300'
                : 'border-white/10 bg-white/[0.025] text-slate-400',
              (busy || !modelConnected) && 'cursor-not-allowed opacity-60',
            )}
          >
            <input
              type="checkbox"
              checked={addExperienceLines}
              onChange={(event) => setAddExperienceLines(event.target.checked)}
              disabled={busy || !modelConnected}
              className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-amber-500"
            />
            <span>
              <span className="block font-semibold text-slate-200">
                Add job-description lines to experience
              </span>
              Appends up to 3 new bullets to your most recent role. Existing bullets are never
              edited. Requires the model backend; review before exporting.
            </span>
          </label>

          <Button
            variant="optimize"
            className="w-full"
            onClick={handleOptimize}
            disabled={!jobDescription.trim() || busy}
            aria-busy={busy}
          >
            {busy ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <Zap size={15} />
            )}
            {busy
              ? modelConnected
                ? 'Optimizing with model…'
                : 'Optimizing…'
              : 'Optimize & tailor'}
          </Button>

          <p className="flex items-start gap-1.5 text-[10px] leading-relaxed text-slate-500">
            <ShieldCheck size={12} className="mt-0.5 shrink-0 text-emerald-400" />
            {honestyNote}
          </p>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-400/20 bg-rose-500/[0.08] px-3 py-2 text-[11px] leading-relaxed text-rose-200">
              <AlertCircle size={14} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg border border-amber-400/20 bg-amber-500/[0.07] px-3 py-2 text-[11px] leading-relaxed text-amber-200"
            >
              <AlertTriangle size={14} className="mt-0.5 shrink-0" />
              <span>{notice}</span>
            </div>
          )}
        </div>
      ) : (
        <div ref={resultRef} className="scroll-mt-2 space-y-3" aria-live="polite">
          {notice && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg border border-amber-400/20 bg-amber-500/[0.07] px-3 py-2 text-[10.5px] leading-relaxed text-amber-200"
            >
              <AlertTriangle size={14} className="mt-0.5 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          <ScoreCard
            result={activeResult}
            onDownload={onDownload}
            onViewAts={onViewAts}
            onUndo={onUndo}
            canUndo={canUndo}
          />

          {activeResult.changes.length > 0 ? (
            <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3">
              <p className="text-[11.5px] font-semibold text-slate-100">What changed</p>
              <ul className="mt-2 space-y-2">
                {activeResult.changes.map((change) => {
                  const Icon = CHANGE_ICONS[change.id] ?? Check
                  return (
                    <li key={change.id} className="flex items-start gap-2">
                      <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-emerald-500/15 text-emerald-400">
                        <Icon size={10} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[10.5px] font-semibold text-slate-200">
                          {change.label}
                        </span>
                        <span className="block text-[10px] leading-relaxed text-slate-500">
                          {change.detail}
                        </span>
                      </span>
                    </li>
                  )
                })}
              </ul>
              {activeResult.notes.length > 0 && (
                <div className="mt-2.5 space-y-1 border-t border-white/[0.07] pt-2">
                  {activeResult.notes.map((note, index) => (
                    <p key={index} className="text-[10px] leading-relaxed text-slate-500">
                      {note}
                    </p>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-400/20 bg-emerald-500/[0.07] px-3 py-2.5 text-[10.5px] leading-relaxed text-emerald-200">
              <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
              <span>
                No changes were needed — this resume already surfaces every supported requirement
                for this posting.{' '}
                {activeResult.notes[0] ?? 'Download it as-is, or edit any remaining gaps manually.'}
              </span>
            </div>
          )}

          {activeResult.experienceAdded?.length > 0 && (
            <div className="rounded-xl border border-amber-400/20 bg-amber-500/[0.06] p-3">
              <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-amber-100">
                <Briefcase size={14} className="shrink-0 text-amber-300" />
                Experience lines added
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-[10.5px] leading-relaxed text-slate-300">
                {activeResult.experienceAdded.map((bullet, index) => (
                  <li key={`${index}-${bullet}`}>{bullet}</li>
                ))}
              </ul>
              <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500">
                Appended to your most recent role. Existing bullets were not edited. Review before
                exporting.
              </p>
            </div>
          )}

          {gapDetails.length > 0 && (
            <div className="rounded-xl border border-amber-400/20 bg-amber-500/[0.06] p-3">
              <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-amber-100">
                <AlertTriangle size={14} className="shrink-0 text-amber-300" />
                Requirements without evidence ({gapDetails.length})
              </p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-slate-400">
                These requirements were not found in your resume, so they remain unmatched. Add
                them manually only if they are genuinely true.
              </p>
              {priorityGapCount > 0 && priorityGapCount < gapDetails.length && (
                <p className="mt-1 text-[9.5px] text-slate-500">
                  {priorityGapCount} high priority · {gapDetails.length - priorityGapCount} lower
                  priority
                </p>
              )}
              <div className="mt-2 flex flex-wrap gap-1">
                {gapDetails.map((entry) => (
                  <span
                    key={entry.term}
                    title={entry.priority ? 'High priority' : 'Lower priority'}
                    className={cn(
                      'rounded-md px-1.5 py-0.5 font-mono text-[9.5px] ring-1 ring-inset',
                      entry.priority
                        ? 'bg-rose-500/10 text-rose-300 ring-rose-400/20'
                        : 'bg-amber-500/10 text-amber-200/90 ring-amber-400/20',
                    )}
                  >
                    {entry.term}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3">
            <p className="text-[11.5px] font-semibold text-slate-100">
              {activeResult.summary.changed ? 'Summary enriched' : 'Summary'}
            </p>
            {activeResult.summary.changed ? (
              <>
                <p className="mt-1.5 text-[9.5px] font-semibold uppercase tracking-wider text-slate-500">
                  Before
                </p>
                <p className="mt-0.5 text-[10.5px] leading-relaxed text-slate-500">
                  {activeResult.summary.before}
                </p>
                <p className="mt-2 text-[9.5px] font-semibold uppercase tracking-wider text-emerald-400/80">
                  After
                </p>
                <p className="mt-0.5 text-[10.5px] leading-relaxed text-slate-300">
                  {activeResult.summary.after}
                </p>
                {activeResult.summary.addedTerms.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {activeResult.summary.addedTerms.map((term) => (
                      <span
                        key={term}
                        className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[9.5px] text-emerald-300 ring-1 ring-inset ring-emerald-400/20"
                      >
                        {term}
                      </span>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <p className="mt-1 text-[10.5px] leading-relaxed text-slate-400">
                {activeResult.summary.after || 'No summary yet.'}
              </p>
            )}
          </div>

          {activeResult.skillsAdded.length > 0 && (
            <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3">
              <p className="text-[11.5px] font-semibold text-slate-100">
                {unsupportedSkillSet.size
                  ? 'Skills added for this job'
                  : 'Skills added from your own evidence'}
              </p>
              <div className="mt-2 flex flex-wrap gap-1">
                {activeResult.skillsAdded.map((term) => (
                  <span
                    key={term}
                    className={cn(
                      'rounded-md px-1.5 py-0.5 font-mono text-[9.5px] ring-1 ring-inset',
                      unsupportedSkillSet.has(term.toLowerCase())
                        ? 'bg-amber-500/10 text-amber-200 ring-amber-400/20'
                        : 'bg-indigo-500/10 text-indigo-200 ring-indigo-400/20',
                    )}
                  >
                    {term}
                  </span>
                ))}
              </div>
              <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500">
                {unsupportedSkillSet.size
                  ? `${unsupportedSkillSet.size} of these terms came from the job description and were not found in your resume. Verify them before exporting.`
                  : 'Each term already appears elsewhere in your experience, projects, or certifications. No new technologies were claimed.'}
              </p>
            </div>
          )}

          <p className="rounded-lg bg-white/[0.025] px-2.5 py-2 text-[10px] leading-relaxed text-slate-500">
            <strong className="font-semibold text-slate-400">Honest limit:</strong> ATS scoring is
            a heuristic — vendors weigh requirements differently. This maximizes matches and
            clean parsing, but no app can guarantee shortlisting or interviews. Skills added from
            the posting without resume evidence are your responsibility to verify. A high match
            rate is one input; qualifications, competition, and recruiter judgment decide the rest.
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3">
            <button
              type="button"
              onClick={handleOptimizeAnother}
              className="inline-flex items-center gap-1.5 text-[10.5px] font-medium text-slate-400 transition hover:text-white"
            >
              <RotateCcw size={12} />
              Tailor another job
            </button>
          </div>

          {applied && canUndo && (
            <p className="text-center text-[9.5px] text-slate-600">
              Applied automatically. Use “Undo this optimization” above or the toast to restore
              your previous resume.
            </p>
          )}
        </div>
      )}
    </Drawer>
  )
}
