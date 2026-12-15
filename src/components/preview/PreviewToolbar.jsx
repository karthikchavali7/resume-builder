import { Minus, Plus } from 'lucide-react'
import { IconButton } from '../ui'
import { TEMPLATES } from '../../lib/templates'

const MIN_ZOOM = 0.35
const MAX_ZOOM = 1.25
const DEFAULT_ZOOM = 0.85

const clamp = (value) =>
  Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(value * 20) / 20))

export default function PreviewToolbar({ zoom, onZoomChange, templateId }) {
  const template = TEMPLATES.find((item) => item.id === templateId)

  return (
    <div className="no-print pointer-events-none sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-3">
      <div className="pointer-events-auto flex items-center gap-0.5 rounded-lg border border-white/10 bg-[#0b1220]/90 p-1 shadow-lg shadow-black/30 backdrop-blur">
        <IconButton
          label="Zoom out"
          onClick={() => onZoomChange(clamp(zoom - 0.1))}
          disabled={zoom <= MIN_ZOOM}
        >
          <Minus size={14} />
        </IconButton>
        <button
          type="button"
          onClick={() => onZoomChange(DEFAULT_ZOOM)}
          title="Reset zoom"
          className="min-w-[44px] rounded px-1 py-0.5 text-center text-[11px] font-medium tabular-nums text-slate-300 transition hover:bg-white/[0.07]"
        >
          {Math.round(zoom * 100)}%
        </button>
        <IconButton
          label="Zoom in"
          onClick={() => onZoomChange(clamp(zoom + 0.1))}
          disabled={zoom >= MAX_ZOOM}
        >
          <Plus size={14} />
        </IconButton>
      </div>

      <div className="pointer-events-auto flex items-center gap-2 rounded-lg border border-white/10 bg-[#0b1220]/90 px-2.5 py-1.5 text-[10.5px] font-medium text-slate-400 shadow-lg shadow-black/30 backdrop-blur">
        <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
        A4 · {template?.name ?? 'Modern'}
      </div>
    </div>
  )
}
