import { Plus, X } from 'lucide-react'
import { IconButton, Label } from '../ui'

export default function BulletsEditor({ bullets = [], onChange, label = 'Highlights' }) {
  const list = Array.isArray(bullets) ? bullets : []

  const updateAt = (index, value) =>
    onChange(list.map((bullet, i) => (i === index ? value : bullet)))

  const add = () => onChange([...list, ''])

  const remove = (index) => onChange(list.filter((_, i) => i !== index))

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <Label className="mb-0">{label}</Label>
        <button
          type="button"
          onClick={add}
          className="inline-flex items-center gap-0.5 rounded px-1 text-[10.5px] font-medium text-indigo-400 hover:text-indigo-300"
        >
          <Plus size={12} />
          Add
        </button>
      </div>
      <div className="space-y-1.5">
        {list.map((bullet, index) => (
          <div key={index} className="flex items-start gap-1">
            <span className="mt-1.5 select-none pl-0.5 text-xs text-slate-600">•</span>
            <textarea
              rows={2}
              value={bullet}
              onChange={(event) => updateAt(index, event.target.value)}
              placeholder="Led a project that improved X by Y% using Z."
              className="min-h-[32px] flex-1 resize-y rounded-md border border-white/10 bg-[#070c16] px-2 py-1.5 text-[12px] leading-snug text-slate-100 shadow-xs transition placeholder:text-slate-600 focus:border-indigo-400/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <IconButton label="Remove highlight" size="sm" variant="danger" onClick={() => remove(index)}>
              <X size={13} />
            </IconButton>
          </div>
        ))}
        {list.length === 0 && (
          <p className="rounded-md border border-dashed border-white/10 px-2 py-2 text-[11px] text-slate-500">
            No highlights yet — add one to show impact.
          </p>
        )}
      </div>
    </div>
  )
}
