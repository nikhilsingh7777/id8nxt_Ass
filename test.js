import test from 'node:test'
import assert from 'node:assert/strict'
import { clean, usage } from './data.js'
import { changes, summarize } from './public/metrics.js'

test('keeps valid counts when optional measurements are invalid', () => {
  const row = { date: '2026-10-01', service: ' Search ', region: 'us', requests: 100,
    errors: 3, p95_ms: null, cost_usd: -10 }
  const { rows, issues } = clean([row, row, { ...row, requests: 105 },
    { ...row, date: '2026-02-30' }, { ...row, errors: -1 }])
  assert.deepEqual(rows, [{ ...row, service: 'search', cost_usd: null }])
  assert.equal(issues.length, 6)
  assert.equal(summarize(rows).latency, null)
})

test('weights error rates by requests and excludes missing latency', () => {
  const result = summarize([{requests: 10, errors: 5, p95_ms: null, cost_usd: null},
    {requests: 990, errors: 5, p95_ms: 50, cost_usd: 10}])
  assert.deepEqual(result, { requests: 1000, errors: 10, rate: 1, latency: 50, cost: 10 })
  assert.equal(summarize([]).rate, null)
})

test('October snapshot keeps the canonical payments row and surfaces Search', () => {
  assert.equal(usage.rows.length, 239)
  assert.equal(usage.issues.length, 5)
  assert.equal(summarize(usage.rows).requests, 44229319)
  const change = changes(usage.rows)
  assert.equal(change.name, 'search')
  assert.equal(change.to.toFixed(2), '2.70')
  assert.equal(change.from.toFixed(2), '0.84')
  assert.equal(changes(usage.rows.slice(0, 8)), null)
})
