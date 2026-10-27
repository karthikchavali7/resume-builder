import { createEmptyItem } from '../../data/resume'
import { moveItem } from '../../lib/utils'
import { AddButton, Input, ItemCard, Textarea } from '../ui'

export default function EducationForm({ resume, update }) {
  const items = resume.education

  const mutate = (fn) => update((state) => ({ ...state, education: fn(state.education) }))
  const patch = (id, value) =>
    mutate((list) => list.map((item) => (item.id === id ? { ...item, ...value } : item)))
  const remove = (id) => mutate((list) => list.filter((item) => item.id !== id))
  const add = () => mutate((list) => [...list, createEmptyItem('education')])

  return (
    <div className="space-y-2.5">
      {items.map((item, index) => (
        <ItemCard
          key={item.id}
          title={item.degree || 'New degree'}
          subtitle={item.school}
          onMoveUp={() => mutate((list) => moveItem(list, index, -1))}
          onMoveDown={() => mutate((list) => moveItem(list, index, 1))}
          canMoveUp={index > 0}
          canMoveDown={index < items.length - 1}
          onRemove={() => remove(item.id)}
        >
          <div className="grid grid-cols-2 gap-2.5">
            <Input
              className="col-span-2"
              label="Degree"
              value={item.degree}
              onChange={(event) => patch(item.id, { degree: event.target.value })}
              placeholder="B.S. in Computer Science"
            />
            <Input
              className="col-span-2"
              label="School"
              value={item.school}
              onChange={(event) => patch(item.id, { school: event.target.value })}
              placeholder="University of Texas at Austin"
            />
            <Input
              className="col-span-2"
              label="Location"
              value={item.location}
              onChange={(event) => patch(item.id, { location: event.target.value })}
              placeholder="Austin, TX"
            />
            <Input
              label="Start"
              value={item.start}
              onChange={(event) => patch(item.id, { start: event.target.value })}
              placeholder="2012"
            />
            <Input
              label="End"
              value={item.end}
              onChange={(event) => patch(item.id, { end: event.target.value })}
              placeholder="2016"
            />
            <Textarea
              className="col-span-2"
              rows={2}
              label="Details"
              value={item.details}
              onChange={(event) => patch(item.id, { details: event.target.value })}
              placeholder="GPA 3.8 · Dean’s List · Relevant coursework"
            />
          </div>
        </ItemCard>
      ))}
      <AddButton onClick={add}>Add education</AddButton>
    </div>
  )
}
