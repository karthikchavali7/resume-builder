export const ACCENTS = [
  { id: 'indigo', name: 'Indigo', main: '#4f46e5', dark: '#3730a3', soft: '#e0e7ff', light: '#a5b4fc' },
  { id: 'teal', name: 'Teal', main: '#0f766e', dark: '#115e59', soft: '#ccfbf1', light: '#5eead4' },
  { id: 'emerald', name: 'Emerald', main: '#047857', dark: '#065f46', soft: '#d1fae5', light: '#6ee7b7' },
  { id: 'rose', name: 'Rose', main: '#be123c', dark: '#9f1239', soft: '#ffe4e6', light: '#fda4af' },
  { id: 'amber', name: 'Amber', main: '#b45309', dark: '#92400e', soft: '#fef3c7', light: '#fcd34d' },
  { id: 'slate', name: 'Slate', main: '#334155', dark: '#0f172a', soft: '#e2e8f0', light: '#cbd5e1' },
]

export const DEFAULT_ACCENT = 'indigo'

export function getAccent(id) {
  return ACCENTS.find((accent) => accent.id === id) ?? ACCENTS[0]
}
