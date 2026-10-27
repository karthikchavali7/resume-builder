import { forwardRef, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, Plus, Trash2 } from 'lucide-react'
import { cn } from '../lib/utils'

export function Label({ children, className }) {
  return (
    <span className={cn('mb-1 block text-[11px] font-medium text-slate-400', className)}>
      {children}
    </span>
  )
}

const inputClass =
  'w-full rounded-lg border border-white/10 bg-[#070c16] px-2.5 py-1.5 text-[13px] text-slate-100 shadow-xs transition placeholder:text-slate-600 focus:border-indigo-400/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20'

export function Input({ label, hint, className, ...props }) {
  return (
    <label className={cn('block min-w-0', className)}>
      {label && <Label>{label}</Label>}
      <input className={inputClass} {...props} />
      {hint && <span className="mt-1 block text-[10.5px] text-slate-500">{hint}</span>}
    </label>
  )
}

export const Textarea = forwardRef(function Textarea(
  { label, hint, className, rows = 4, ...props },
  ref,
) {
  return (
    <label className={cn('block min-w-0', className)}>
      {label && <Label>{label}</Label>}
      <textarea
        ref={ref}
        rows={rows}
        className={cn(inputClass, 'resize-y leading-relaxed')}
        {...props}
      />
      {hint && <span className="mt-1 block text-[10.5px] text-slate-500">{hint}</span>}
    </label>
  )
})

const buttonVariants = {
  primary:
    'bg-indigo-600 text-white shadow-sm shadow-indigo-950/40 hover:bg-indigo-500 active:bg-indigo-700',
  secondary:
    'border border-white/10 bg-white/[0.04] text-slate-300 shadow-xs hover:border-white/20 hover:bg-white/[0.08] hover:text-white',
  ghost: 'text-slate-400 hover:bg-white/[0.06] hover:text-white',
  ai: 'border border-indigo-400/25 bg-indigo-500/15 text-indigo-200 shadow-sm shadow-indigo-950/40 hover:border-indigo-300/40 hover:bg-indigo-500/25 hover:text-white',
  optimize:
    'bg-gradient-to-r from-indigo-500 via-violet-500 to-indigo-500 text-white shadow-sm shadow-indigo-950/50 hover:from-indigo-400 hover:via-violet-400 hover:to-indigo-400 active:from-indigo-600 active:via-violet-600 active:to-indigo-600',
}

const buttonSizes = {
  sm: 'h-8 gap-1.5 px-2.5 text-xs',
  md: 'h-9 gap-2 px-3.5 text-[13px]',
}

export function Button({
  variant = 'secondary',
  size = 'md',
  type = 'button',
  className,
  ...props
}) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex select-none items-center justify-center whitespace-nowrap rounded-lg font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 disabled:pointer-events-none disabled:opacity-50',
        buttonVariants[variant],
        buttonSizes[size],
        className,
      )}
      {...props}
    />
  )
}

export function IconButton({
  label,
  variant = 'ghost',
  size = 'md',
  className,
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'grid shrink-0 place-items-center rounded-md text-slate-500 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 disabled:pointer-events-none disabled:opacity-30',
        size === 'sm' ? 'h-6 w-6' : 'h-7 w-7',
        variant === 'danger'
          ? 'hover:bg-rose-500/10 hover:text-rose-400'
          : 'hover:bg-white/[0.07] hover:text-slate-100',
        className,
      )}
      {...props}
    />
  )
}

export function SectionCard({
  title,
  icon: Icon,
  badge,
  children,
  onMoveUp,
  onMoveDown,
  canMoveUp = false,
  canMoveDown = false,
  onRemove,
  defaultOpen = true,
}) {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <section className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.025] shadow-sm shadow-black/20">
      <div className="flex items-center gap-1.5 py-2 pl-2 pr-1.5">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 py-1 text-left hover:bg-white/[0.04]"
        >
          {Icon && <Icon size={15} className="shrink-0 text-slate-500" />}
          <span className="truncate text-[13px] font-semibold text-slate-200">{title}</span>
          {badge !== undefined && badge !== null && (
            <span className="rounded-full bg-white/[0.07] px-1.5 py-0.5 text-[10px] font-semibold text-slate-400">
              {badge}
            </span>
          )}
          <ChevronDown
            size={15}
            className={cn(
              'ml-auto shrink-0 text-slate-500 transition-transform',
              open && 'rotate-180',
            )}
          />
        </button>
        <div className="flex shrink-0 items-center border-l border-white/[0.07] pl-1">
          <IconButton
            label={`Move ${title} section up`}
            onClick={onMoveUp}
            disabled={!canMoveUp}
          >
            <ArrowUp size={14} />
          </IconButton>
          <IconButton
            label={`Move ${title} section down`}
            onClick={onMoveDown}
            disabled={!canMoveDown}
          >
            <ArrowDown size={14} />
          </IconButton>
          {onRemove && (
            <IconButton label={`Delete ${title} section`} variant="danger" onClick={onRemove}>
              <Trash2 size={14} />
            </IconButton>
          )}
        </div>
      </div>
      {open && <div className="border-t border-white/[0.07] p-3">{children}</div>}
    </section>
  )
}

export function ItemCard({
  title,
  subtitle,
  children,
  onMoveUp,
  onMoveDown,
  canMoveUp = false,
  canMoveDown = false,
  onRemove,
}) {
  return (
    <div className="overflow-hidden rounded-lg border border-white/[0.08] bg-[#070c16]/70">
      <div className="flex items-center gap-1 border-b border-white/[0.07] px-2 py-1">
        <div className="min-w-0 flex-1 pl-0.5">
          <p className="truncate text-[11.5px] font-semibold text-slate-300">
            {title}
            {subtitle && (
              <span className="ml-1.5 font-normal text-slate-500">{subtitle}</span>
            )}
          </p>
        </div>
        <IconButton label="Move up" size="sm" onClick={onMoveUp} disabled={!canMoveUp}>
          <ArrowUp size={13} />
        </IconButton>
        <IconButton label="Move down" size="sm" onClick={onMoveDown} disabled={!canMoveDown}>
          <ArrowDown size={13} />
        </IconButton>
        <IconButton label="Delete" size="sm" variant="danger" onClick={onRemove}>
          <Trash2 size={13} />
        </IconButton>
      </div>
      <div className="space-y-2.5 p-2.5">{children}</div>
    </div>
  )
}

export function AddButton({ children, ...props }) {
  return (
    <button
      type="button"
      className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-white/15 py-2 text-xs font-medium text-slate-500 transition hover:border-indigo-400/40 hover:bg-indigo-500/[0.07] hover:text-indigo-300"
      {...props}
    >
      <Plus size={14} />
      {children}
    </button>
  )
}
