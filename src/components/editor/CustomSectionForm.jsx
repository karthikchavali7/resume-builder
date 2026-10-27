import { Input, Textarea } from '../ui'

export default function CustomSectionForm({ section, update }) {
  const patch = (value) =>
    update((state) => ({
      ...state,
      customSections: (state.customSections ?? []).map((item) =>
        item.id === section.id ? { ...item, ...value } : item,
      ),
    }))

  const itemsText = (section.items ?? []).join('\n')

  return (
    <div className="space-y-2.5">
      <Input
        label="Section title"
        value={section.title}
        onChange={(event) => patch({ title: event.target.value })}
        placeholder="Publications, Languages, Volunteer Work…"
      />
      <Textarea
        rows={4}
        label="Content"
        value={itemsText}
        onChange={(event) =>
          patch({
            items: event.target.value
              .split('\n')
              .map((line) => line.trim())
              .filter(Boolean),
          })
        }
        placeholder={'One item per line\nExample: English (fluent)\nExample: Spanish (conversational)'}
        hint="Each line becomes one bullet in the preview and exported PDF."
      />
    </div>
  )
}
