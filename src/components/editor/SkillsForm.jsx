import { createEmptyItem } from '../../data/resume'
import { moveItem } from '../../lib/utils'
import { AddButton, Input, ItemCard, Textarea } from '../ui'

export default function SkillsForm({ resume, update }) {
  const items = resume.skills

  const mutate = (fn) => update((state) => ({ ...state, skills: fn(state.skills) }))
  const patch = (id, value) =>
    mutate((list) => list.map((item) => (item.id === id ? { ...item, ...value } : item)))
  const remove = (id) => mutate((list) => list.filter((item) => item.id !== id))
  const add = () => mutate((list) => [...list, createEmptyItem('skills')])

  return (
    <div className="space-y-2.5">
      <p className="text-[11px] leading-relaxed text-slate-400">
        Group skills by category (Languages, Frameworks, Cloud…). Separate each skill
        with a comma. Skills already proven in your experience are strong ATS signals.
      </p>
      {items.map((item, index) => (
        <ItemCard
          key={item.id}
          title={item.category || 'New category'}
          onMoveUp={() => mutate((list) => moveItem(list, index, -1))}
          onMoveDown={() => mutate((list) => moveItem(list, index, 1))}
          canMoveUp={index > 0}
          canMoveDown={index < items.length - 1}
          onRemove={() => remove(item.id)}
        >
          <Input
            label="Category"
            value={item.category}
            onChange={(event) => patch(item.id, { category: event.target.value })}
            placeholder="Languages"
          />
          <Textarea
            rows={2}
            label="Skills"
            value={item.items}
            onChange={(event) => patch(item.id, { items: event.target.value })}
            placeholder="TypeScript, Python, Go, SQL"
          />
        </ItemCard>
      ))}
      <AddButton onClick={add}>Add skill category</AddButton>
    </div>
  )
}
