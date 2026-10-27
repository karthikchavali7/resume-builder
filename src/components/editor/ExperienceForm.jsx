import { createEmptyItem } from '../../data/resume'
import { moveItem } from '../../lib/utils'
import { AddButton, Input, ItemCard } from '../ui'
import BulletsEditor from './BulletsEditor'

export default function ExperienceForm({ resume, update }) {
  const items = resume.experience

  const mutate = (fn) => update((state) => ({ ...state, experience: fn(state.experience) }))
  const patch = (id, value) =>
    mutate((list) => list.map((item) => (item.id === id ? { ...item, ...value } : item)))
  const remove = (id) => mutate((list) => list.filter((item) => item.id !== id))
  const add = () => mutate((list) => [...list, createEmptyItem('experience')])

  return (
    <div className="space-y-2.5">
      {items.map((item, index) => (
        <ItemCard
          key={item.id}
          title={item.role || 'New role'}
          subtitle={item.company}
          onMoveUp={() => mutate((list) => moveItem(list, index, -1))}
          onMoveDown={() => mutate((list) => moveItem(list, index, 1))}
          canMoveUp={index > 0}
          canMoveDown={index < items.length - 1}
          onRemove={() => remove(item.id)}
        >
          <div className="grid grid-cols-2 gap-2.5">
            <Input
              className="col-span-2"
              label="Role"
              value={item.role}
              onChange={(event) => patch(item.id, { role: event.target.value })}
              placeholder="Senior Software Engineer"
            />
            <Input
              label="Company"
              value={item.company}
              onChange={(event) => patch(item.id, { company: event.target.value })}
              placeholder="Stripe"
            />
            <Input
              label="Location"
              value={item.location}
              onChange={(event) => patch(item.id, { location: event.target.value })}
              placeholder="Remote"
            />
            <Input
              label="Start"
              value={item.start}
              onChange={(event) => patch(item.id, { start: event.target.value })}
              placeholder="Mar 2021"
            />
            <Input
              label="End"
              value={item.end}
              onChange={(event) => patch(item.id, { end: event.target.value })}
              placeholder="Present"
            />
          </div>
          <BulletsEditor
            bullets={item.bullets}
            onChange={(bullets) => patch(item.id, { bullets })}
          />
        </ItemCard>
      ))}
      <AddButton onClick={add}>Add experience</AddButton>
    </div>
  )
}
