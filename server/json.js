/**
 * Models occasionally wrap JSON in Markdown fences or add a short preamble.
 * Accept strict JSON first, then the fenced object, then the outermost object.
 * Arrays and scalars are rejected because the tailoring schema is an object.
 */
export function parseModelJson(value) {
  const raw = String(value ?? '').trim()
  if (!raw) throw new Error('The model returned an empty response.')

  const candidates = [raw]

  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (fenced?.[1]) candidates.push(fenced[1].trim())

  const firstBrace = raw.indexOf('{')
  const lastBrace = raw.lastIndexOf('}')
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    candidates.push(raw.slice(firstBrace, lastBrace + 1))
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed
    } catch {
      // Try the next candidate.
    }
  }

  throw new Error('The model response was not valid JSON.')
}
