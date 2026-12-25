export function summarize(rows) {
  const sum = key => rows.reduce((total, row) => total + row[key], 0)
  const requests = sum('requests')
  const errors = sum('errors')
  const readings = rows.filter(r => r.p95_ms != null).length
  return {
    requests, errors,
    rate: requests ? 100 * errors / requests : null,
    latency: readings ? sum('p95_ms') / readings : null,
    cost: rows.some(r => r.cost_usd != null) ? sum('cost_usd') : null
  }
}

export function group(rows, key) {
  const groups = new Map()
  for (const row of rows) {
    if (!groups.has(row[key])) groups.set(row[key], [])
    groups.get(row[key]).push(row)
  }
  return [...groups].map(([name, items]) => ({ name, items, ...summarize(items) }))
}

// Compare equal windows within the selected range, up to one week each.
export function changes(rows) {
  const days = group(rows, 'date')
  const size = Math.min(7, Math.floor(days.length / 2))
  if (!size) return null
  const recent = days.slice(-size)
  const previous = days.slice(-2 * size, -size)
  return group(rows, 'service').flatMap(({ name, items }) => {
    const rate = window => summarize(items.filter(r => window.some(d => d.name === r.date))).rate
    const from = rate(previous), to = rate(recent)
    return from == null || to == null ? [] : [{ name, from, to, size, delta: to - from }]
  }).sort((a, b) => b.delta - a.delta)[0]
}
