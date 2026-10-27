import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { IconButton } from './ui'

export default function Drawer({ open, onClose, title, subtitle, icon: Icon, children }) {
  const panelRef = useRef(null)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onCloseRef.current()
    }

    const previousFocus = document.activeElement
    document.addEventListener('keydown', handleKeyDown)
    panelRef.current?.focus()

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      previousFocus?.focus?.()
    }
  }, [open])

  if (!open) return null

  return (
    <div className="no-print fixed inset-0 z-50">
      <div
        className="drawer-backdrop absolute inset-0 bg-black/70 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tool-drawer-title"
        tabIndex={-1}
        className="drawer-panel absolute inset-y-0 right-0 flex w-full max-w-[560px] flex-col border-l border-white/10 bg-[#0a101b] shadow-2xl shadow-black/60 outline-none"
      >
        <header className="flex items-start gap-3 border-b border-white/[0.08] px-5 py-4">
          {Icon && (
            <div className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-indigo-500/15 text-indigo-300">
              <Icon size={18} />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h2
              id="tool-drawer-title"
              className="text-[15px] font-semibold tracking-tight text-white"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-400">{subtitle}</p>
            )}
          </div>
          <IconButton label="Close panel" onClick={onClose}>
            <X size={18} />
          </IconButton>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  )
}
