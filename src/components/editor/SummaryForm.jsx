import { Textarea } from '../ui'

export default function SummaryForm({ summary, onChange }) {
  return (
    <Textarea
      rows={5}
      value={summary}
      onChange={(event) => onChange(event.target.value)}
      placeholder="Senior software engineer with 8+ years building web platforms at scale. Led teams, shipped products used by millions, and cut cloud costs by 40%."
      hint="2–3 sentences on your experience, strengths, and measurable impact. Keep it specific."
    />
  )
}
