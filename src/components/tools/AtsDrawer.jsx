import { useMemo } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Gauge,
  Info,
  XCircle,
  Zap,
} from 'lucide-react'
import Drawer from '../Drawer'
import { analyzeResume } from '../../lib/ats'
import { cn } from '../../lib/utils'

const LEVEL_ICONS = {
  pass: CheckCircle2,
  warn: AlertTriangle,
  fail: XCircle,
  info: Info,
}

const LEVEL_STYLES = {
  pass: 'text-emerald-400',
  warn: 'text-amber-400',
  fail: 'text-rose-400',
  info: 'text-sky-400',
}

function ScoreRing({ score }) {
  const radius = 34
  const circumference = 2 * Math.PI * radius
  const color = score >= 80 ? '#34d399' : score >= 60 ? '#fbbf24' : '#fb7185'

  return (
    <div className="relative h-[92px] w-[92px] shrink-0">
      <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90">
        <circle cx="40" cy="40" r={radius} fill="none" stroke="#1e293b" strokeWidth="7" />
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - Math.min(100, Math.max(0, score)) / 100)}
          className="transition-[stroke-dashoffset] duration-500"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <div className="text-center leading-none">
          <span className="text-[24px] font-semibold tabular-nums" style={{ color }}>
            {score}
          </span>
          <span className="mt-0.5 block text-[8px] font-medium uppercase tracking-wider text-slate-500">
            score
          </span>
        </div>
      </div>
    </div>
  )
}

function Finding({ item }) {
  const Icon = LEVEL_ICONS[item.level] ?? Info

  return (
    <li className="flex items-start gap-1.5">
      <Icon size={13} className={cn('mt-0.5 shrink-0', LEVEL_STYLES[item.level])} />
      <div className="min-w-0">
        <p className="text-[11px] leading-[1.5] text-slate-300">{item.text}</p>
        {item.detail && (
          <p className="mt-0.5 text-[10px] leading-snug text-slate-500">{item.detail}</p>
        )}
      </div>
    </li>
  )
}

function GroupCard({ group }) {
  const ratio = group.max > 0 ? group.score / group.max : 0
  const barColor = ratio >= 0.8 ? 'bg-emerald-400' : ratio >= 0.5 ? 'bg-amber-400' : 'bg-rose-400'

  return (
    <section className="rounded-xl border border-white/10 bg-white/[0.025] p-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[12px] font-semibold text-slate-100">{group.title}</h3>
        {group.applicable === false ? (
          <span className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
            Optional
          </span>
        ) : (
          <span className="text-[10px] font-medium tabular-nums text-slate-400">
            {group.score}/{group.max}
          </span>
        )}
      </div>

      {group.applicable !== false && (
        <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10">
          <div
            className={cn('h-full rounded-full transition-all duration-500', barColor)}
            style={{ width: `${Math.max(0, Math.min(100, ratio * 100))}%` }}
          />
        </div>
      )}

      <ul className="mt-2.5 space-y-1.5">
        {group.items.map((item, index) => (
          <Finding key={index} item={item} />
        ))}
      </ul>
    </section>
  )
}

function Keywords({ keywords }) {
  const raw = keywords.terms ?? []
  const terms = raw.map((entry) =>
    typeof entry === 'string'
      ? { term: entry, matched: keywords.matched?.includes(entry), importance: 'medium', category: '' }
      : entry,
  )
  if (!terms.length) return null

  const matched = terms.filter((entry) => entry.matched)
  const missing = terms.filter((entry) => !entry.matched)
  const highPriority = new Set(
    (keywords.highPriorityMissing ?? []).map((entry) =>
      typeof entry === 'string' ? entry : entry.term,
    ),
  )
  const weighted = keywords.weightedRate

  return (
    <section className="rounded-xl border border-white/10 bg-white/[0.025] p-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[12px] font-semibold text-slate-100">
          Weighted job keywords
        </h3>
        <span className="text-[10px] font-medium tabular-nums text-slate-400">
          {matched.length}/{terms.length} matched
          {typeof weighted === 'number' ? ` · ${Math.round(weighted * 100)}% weighted` : ''}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        {matched.map((entry) => (
          <span
            key={entry.term}
            title={`${entry.category || 'Keyword'} · ${entry.importance || 'matched'} · ${
              entry.placementLabel ?? 'found'
            }`}
            className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[9.5px] text-emerald-300 ring-1 ring-inset ring-emerald-400/20"
          >
            {entry.term}
          </span>
        ))}
        {missing.map((entry) => {
          const critical = highPriority.has(entry.term)
          return (
            <span
              key={entry.term}
              title={`${entry.category || 'Keyword'} · ${
                critical ? 'high priority' : entry.importance || 'missing'
              }`}
              className={cn(
                'rounded-md px-1.5 py-0.5 font-mono text-[9.5px] ring-1 ring-inset',
                critical
                  ? 'bg-rose-500/10 text-rose-300 ring-rose-400/20'
                  : 'bg-amber-500/10 text-amber-300 ring-amber-400/20',
              )}
            >
              {entry.term}
            </span>
          )
        })}
      </div>
      <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
        Green terms appear in your resume. Amber terms are missing; rose terms are
        high-priority gaps. Add a term only where it honestly reflects your work.
      </p>
    </section>
  )
}

function verdictFor(score) {
  if (score >= 85)
    return {
      title: 'Strong ATS match',
      note: 'Your resume covers the essentials. Optimize for this exact role to strengthen supported matches; unsupported gaps stay visible.',
    }
  if (score >= 70)
    return {
      title: 'Good foundation',
      note: 'Solid structure and content. A targeted rewrite of the summary and skills will sharpen the match.',
    }
  if (score >= 50)
    return {
      title: 'Needs some work',
      note: 'Fix the highest-impact warnings below, then tailor for the specific posting.',
    }
  return {
    title: 'Significant gaps',
    note: 'Start with the red items — they make the biggest difference to ATS parsing and matching.',
  }
}

export default function AtsDrawer({
  open,
  onClose,
  resume,
  templateId,
  jobDescription,
  onJobDescriptionChange,
  onOpenOptimize,
  onOpenQuickOptimize,
}) {
  const analysis = useMemo(
    () => analyzeResume(resume, jobDescription, templateId),
    [resume, jobDescription, templateId],
  )
  const verdict = verdictFor(analysis.score)
  const jdWords = jobDescription.trim() ? jobDescription.trim().split(/\s+/).length : 0
  const hasJob = Boolean(jobDescription.trim())
  const optimizeAction = hasJob
    ? onOpenOptimize
    : onOpenQuickOptimize ?? onOpenOptimize

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="ATS resume check"
      subtitle="Hybrid keyword + evidence analysis. Runs locally in your browser."
      icon={Gauge}
    >
      <div className="space-y-4">
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-400">Job description</span>
            <span className="text-[10px] tabular-nums text-slate-500">
              {jdWords > 0 ? `${jdWords} words` : 'optional'}
            </span>
          </div>
          <textarea
            rows={5}
            value={jobDescription}
            onChange={(event) => onJobDescriptionChange(event.target.value)}
            placeholder="Paste a job description to check weighted keyword and title match…"
            className="w-full resize-y rounded-lg border border-white/10 bg-[#070c16] px-2.5 py-2 text-[12px] leading-relaxed text-slate-100 shadow-xs transition placeholder:text-slate-600 focus:border-indigo-400/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
          <p className="mt-1 text-[10.5px] leading-relaxed text-slate-500">
            Shared with the resume agent. ATS analysis stays in this browser; if the optional model
            backend is configured and you run the agent, the server sends the model a copy of the
            resume with structured contact fields omitted, plus the posting when provided.
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.07] via-white/[0.03] to-transparent p-4">
          <div className="flex items-center gap-4">
            <ScoreRing score={analysis.score} />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-white">{verdict.title}</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
                {verdict.note}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-medium">
                <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
                  {analysis.counts.pass} passed
                </span>
                <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-amber-300">
                  {analysis.counts.warn} warning{analysis.counts.warn === 1 ? '' : 's'}
                </span>
                <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-rose-300">
                  {analysis.counts.fail} to fix
                </span>
              </div>
              {(analysis.job?.title || typeof analysis.keywords.weightedRate === 'number') && (
                <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
                  {analysis.job?.title && (
                    <span className="rounded-full bg-indigo-500/10 px-2 py-0.5 text-indigo-300 ring-1 ring-inset ring-indigo-400/20">
                      Target: {analysis.job.title}
                    </span>
                  )}
                  {typeof analysis.keywords.weightedRate === 'number' && (
                    <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-slate-300">
                      {Math.round(analysis.keywords.weightedRate * 100)}% weighted keyword
                      coverage
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {optimizeAction && (
            <button
              type="button"
              onClick={optimizeAction}
              className="mt-3 flex w-full items-center justify-between gap-3 rounded-xl border border-indigo-400/35 bg-gradient-to-r from-indigo-500/25 via-violet-500/15 to-transparent px-3 py-2.5 text-left transition hover:border-indigo-300/50 hover:from-indigo-500/35 hover:via-violet-500/25"
            >
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-[12px] font-semibold text-white">
                  <Zap size={14} />
                  {hasJob
                    ? 'Optimize & tailor for this job'
                    : 'Optimize resume without a job description'}
                </span>
                <span className="mt-0.5 block text-[10.5px] leading-relaxed text-slate-300/80">
                  {hasJob
                    ? 'Rewrites the summary, applies posting requirements, and can append job-aligned experience lines. Runs locally, with optional server-side model wording.'
                    : 'Rewrites the existing summary and bullets for ATS readability without changing roles, bullet counts, skills, or facts. Runs locally, with optional server-side model wording.'}
                </span>
              </span>
              <ArrowRight size={16} className="shrink-0 text-indigo-200" />
            </button>
          )}
        </div>

        <Keywords keywords={analysis.keywords} />

        <div className="space-y-2.5">
          {analysis.groups.map((group) => (
            <GroupCard key={group.id} group={group} />
          ))}
        </div>

        <p className="pb-2 text-center text-[10px] leading-relaxed text-slate-500">
          Guidance only — no checker can guarantee how a specific ATS will parse or rank
          your resume. Always review the exported PDF yourself.
        </p>
      </div>
    </Drawer>
  )
}
