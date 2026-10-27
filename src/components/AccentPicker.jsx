import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Palette } from 'lucide-react'
import { ACCENTS, getAccent } from '../lib/accents'
import { cn } from '../lib/utils'

export default function AccentPicker({ accentId, onChange }) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)
  const accent = getAccent(accentId)

  useEffect(() => {
    if (!open) return

    const handlePointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) setOpen(false)
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label="Choose accent color"
        title="Accent color"
        className="flex h-[34px] items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2 text-slate-400 shadow-xs transition hover:border-white/20 hover:bg-white/[0.08] hover:text-slate-200"
      >
        <span
          className="h-4 w-4 rounded-full shadow-sm ring-2 ring-white/20"
          style={{ backgroundColor: accent.main }}
        />
        <Palette size={14} className="hidden sm:block" />
        <ChevronDown
          size={12}
          className={cn('text-slate-500 transition-transform', open && 'rotate-180')}
        />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-40 mt-2 w-[196px] rounded-xl border border-white/10 bg-[#0b1220] p-2 shadow-2xl shadow-black/50">
          <p className="px-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Accent color
          </p>
          <div className="grid grid-cols-2 gap-1">
            {ACCENTS.map((item) => {
              const active = item.id === accentId
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onChange(item.id)
                    setOpen(false)
                  }}
                  className={cn(
                    'flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11.5px] transition hover:bg-white/[0.07]',
                    active ? 'bg-white/[0.09] font-medium text-white' : 'text-slate-400',
                  )}
                >
                  <span
                    className="grid h-4 w-4 shrink-0 place-items-center rounded-full"
                    style={{ backgroundColor: item.main }}
                  >
                    {active && <Check size={10} className="text-white" />}
                  </span>
                  {item.name}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
