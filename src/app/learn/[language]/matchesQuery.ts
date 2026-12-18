type Field = string | null | undefined

export function matchesQuery(fields: Field[], query: string): boolean {
  const q = query.trim().normalize('NFC').toLowerCase()
  if (!q) return true
  return fields.some(f => f != null && f.normalize('NFC').toLowerCase().includes(q))
}
