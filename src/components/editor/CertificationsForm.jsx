import { createEmptyItem } from '../../data/resume'
import { moveItem } from '../../lib/utils'
import { AddButton, Input, ItemCard } from '../ui'

export default function CertificationsForm({ resume, update }) {
  const items = resume.certifications

  const mutate = (fn) =>
    update((state) => ({ ...state, certifications: fn(state.certifications) }))
  const patch = (id, value) =>
    mutate((list) => list.map((item) => (item.id === id ? { ...item, ...value } : item)))
  const remove = (id) => mutate((list) => list.filter((item) => item.id !== id))
  const add = () => mutate((list) => [...list, createEmptyItem('certifications')])

  return (
    <div className="space-y-2.5">
      {items.map((item, index) => (
        <ItemCard
          key={item.id}
          title={item.name || 'New certification'}
          subtitle={item.issuer}
          onMoveUp={() => mutate((list) => moveItem(list, index, -1))}
          onMoveDown={() => mutate((list) => moveItem(list, index, 1))}
          canMoveUp={index > 0}
          canMoveDown={index < items.length - 1}
          onRemove={() => remove(item.id)}
        >
          <div className="grid grid-cols-2 gap-2.5">
            <Input
              className="col-span-2"
              label="Certification"
              value={item.name}
              onChange={(event) => patch(item.id, { name: event.target.value })}
              placeholder="AWS Certified Solutions Architect"
            />
            <Input
              label="Issuer"
              value={item.issuer}
              onChange={(event) => patch(item.id, { issuer: event.target.value })}
              placeholder="Amazon Web Services"
            />
            <Input
              label="Year"
              value={item.year}
              onChange={(event) => patch(item.id, { year: event.target.value })}
              placeholder="2023"
            />
            <Input
              className="col-span-2"
              label="Link"
              value={item.link ?? ''}
              onChange={(event) => patch(item.id, { link: event.target.value })}
              placeholder="credential URL (optional)"
            />
          </div>
        </ItemCard>
      ))}
      <AddButton onClick={add}>Add certification</AddButton>
    </div>
  )
}
