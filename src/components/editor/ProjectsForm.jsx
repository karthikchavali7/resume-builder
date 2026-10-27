import { createEmptyItem } from '../../data/resume'
import { moveItem } from '../../lib/utils'
import { AddButton, Input, ItemCard } from '../ui'
import BulletsEditor from './BulletsEditor'

export default function ProjectsForm({ resume, update }) {
  const items = resume.projects

  const mutate = (fn) => update((state) => ({ ...state, projects: fn(state.projects) }))
  const patch = (id, value) =>
    mutate((list) => list.map((item) => (item.id === id ? { ...item, ...value } : item)))
  const remove = (id) => mutate((list) => list.filter((item) => item.id !== id))
  const add = () => mutate((list) => [...list, createEmptyItem('projects')])

  return (
    <div className="space-y-2.5">
      {items.map((item, index) => (
        <ItemCard
          key={item.id}
          title={item.name || 'New project'}
          subtitle={item.tech}
          onMoveUp={() => mutate((list) => moveItem(list, index, -1))}
          onMoveDown={() => mutate((list) => moveItem(list, index, 1))}
          canMoveUp={index > 0}
          canMoveDown={index < items.length - 1}
          onRemove={() => remove(item.id)}
        >
          <div className="grid grid-cols-2 gap-2.5">
            <Input
              className="col-span-2"
              label="Project name"
              value={item.name}
              onChange={(event) => patch(item.id, { name: event.target.value })}
              placeholder="DevPulse"
            />
            <Input
              className="col-span-2"
              label="Tech stack"
              value={item.tech}
              onChange={(event) => patch(item.id, { tech: event.target.value })}
              placeholder="TypeScript, Next.js, PostgreSQL"
            />
            <Input
              className="col-span-2"
              label="Link"
              value={item.link}
              onChange={(event) => patch(item.id, { link: event.target.value })}
              placeholder="github.com/you/project"
            />
          </div>
          <BulletsEditor
            bullets={item.bullets}
            onChange={(bullets) => patch(item.id, { bullets })}
          />
        </ItemCard>
      ))}
      <AddButton onClick={add}>Add project</AddButton>
    </div>
  )
}
