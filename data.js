import { readFileSync } from 'node:fs'

export function clean(records) {
  const rows = [], issues = [], seen = new Map()
  for (const record of records) {
    const { date, region, requests, errors } = record
    const service = record.service.trim().toLowerCase()
    const report = reason => issues.push({ date, service: record.service, reason })
    const timestamp = Date.parse(date)
    if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== date ||
        !service || !region || !Number.isSafeInteger(requests) || !Number.isSafeInteger(errors) ||
        requests < 0 || errors < 0 || errors > requests) {
      report('Invalid date, identity or counts. Row excluded.')
      continue
    }
    const row = { ...record, service }
    const key = JSON.stringify([date, service, region])
    const previous = seen.get(key)
    if (previous) {
      report(JSON.stringify(previous) === JSON.stringify(row)
        ? 'Duplicate removed.'
        : 'Conflicting counts. Kept the first row and excluded this one. Daily totals are incomplete.')
      continue
    }
    seen.set(key, row)
    for (const field of ['p95_ms', 'cost_usd']) {
      if (!Number.isFinite(row[field]) || row[field] < 0) {
        report(field === 'p95_ms' ? 'Missing or invalid latency. Omitted from latency metrics.'
          : 'Invalid cost. Omitted from cost totals.')
        row[field] = null
      }
    }
    rows.push(row)
  }
  rows.sort((a, b) => a.date.localeCompare(b.date))
  return { rows, issues }
}

export const usage = clean(JSON.parse(readFileSync(new URL('service-usage.json', import.meta.url))))
