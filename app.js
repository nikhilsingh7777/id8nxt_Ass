import { group, summarize, changes } from './metrics.js'

const $ = id => document.getElementById(id)
const icons = {
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  layers: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  calendar: 'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16',
  down: 'M6 9l6 6 6-6',
  search: 'M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
  requests: 'M2 12h5l3-9 4 18 3-9h5',
  rate: 'M12 2 1 21h22zM12 9v5m0 3v.1',
  latency: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
  trend: 'M2 18l7-7 4 4 9-10m-7 0h7v7',
  arrow: 'M4 12h16m-6-6 6 6-6 6'
}
const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[name]}"/></svg>`
document.querySelectorAll('i').forEach(i => i.innerHTML = icon(i.dataset.icon))

const number = n => n.toLocaleString('en-US')
const percent = n => n == null ? '—' : n.toFixed(2) + '%'
const ms = n => n == null ? '—' : Math.round(n) + ' ms'
const date = (day, year = false) => new Date(day).toLocaleDateString('en-US',
  { month: 'short', day: 'numeric', year: year ? 'numeric' : undefined, timeZone: 'UTC' })
let rows, selected, services, from, to, days

function spark(values) {
  const valid = values.filter(v => v != null)
  if (!valid.length) return '—'
  const min = Math.min(...valid), span = Math.max(...valid) - min
  const points = values.map((v, i) => {
    if (v == null) return ''
    const x = values.length === 1 ? 50 : 2 + 96 * i / (values.length - 1)
    const y = span ? 31 - 27 * (v - min) / span : 17
    return `${values[i-1] == null ? 'M' : 'L'}${x},${y}l0.1,0`
  }).join('')
  return `<svg class="spark" viewBox="0 0 100 34" aria-hidden="true"><path d="${points}"/></svg>`
}

function chart(days) {
  const plot = $('plot')
  const w = plot.clientWidth - 94, h = 184, step = w / days.length
  const peak = Math.max(1, ...days.map(d => d.requests))
  const unit = 10 ** Math.floor(Math.log10(peak / 4))
  const max = Math.ceil(peak / 4 / unit) * unit * 4
  const rateMax = Math.max(0.4, Math.ceil(Math.max(...days.map(d => d.rate)) * 10 / 4) * 0.4)
  const x = i => (i + .5) * step, y = d => h * (1 - d.rate / rateMax)
  const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 })
  let svg = ''
  for (let i = 0; i <= 4; i++) {
    const top = h * (1 - i / 4)
    svg += `<path class="grid" d="M0 ${top}h${w}"/>
      <text x="-10" y="${top+4}" text-anchor="end">${compact.format(max*i/4)}</text>
      <text x="${w+10}" y="${top+4}">${(rateMax*i/4).toFixed(1)}%</text>`
  }
  const bar = Math.min(42, step * .62)
  const interval = Math.ceil(64 / step)
  days.forEach((d, i) => {
    const height = h * d.requests / max
    svg += `<rect fill="#9288ef" rx="3" x="${x(i)-bar/2}" y="${h-height}" width="${bar}" height="${height}"/>`
    if (i % interval === 0) svg += `<text x="${x(i)}" y="${h+24}" text-anchor="middle">${date(d.name)}</text>`
  })
  const path = days.map((d,i) => d.rate == null ? '' : `${days[i-1]?.rate == null ? 'M' : 'L'}${x(i)},${y(d)}`).join('')
  svg += `<path d="${path}" stroke="#ef713d" stroke-width="2.5" fill="none"/>`
  days.forEach((d,i) => {
    if (d.rate != null) svg += `<circle cx="${x(i)}" cy="${y(d)}" r="3.5" fill="#ef713d" stroke="white" stroke-width="1.5"/>`
  })
  plot.innerHTML = `<svg width="100%" height="228" aria-label="Daily requests and error rate"><g transform="translate(48 12)">${svg}</g></svg><output hidden></output>`
  const tip = plot.querySelector('output')
  days.forEach((d,i) => {
    const target = document.createElement('button')
    target.style.left = 48 + step*i + 'px'
    target.style.width = step + 'px'
    const label = `${date(d.name)} · ${number(d.requests ?? 0)} requests · ${percent(d.rate)} errors`
    target.ariaLabel = d.requests == null ? date(d.name) + ' · Missing record' : label
    target.onpointerenter = target.onfocus = () => {
      tip.hidden = false
      tip.textContent = target.ariaLabel
      tip.style.left = Math.max(0, Math.min(plot.clientWidth-tip.offsetWidth, 48+x(i)-tip.offsetWidth/2)) + 'px'
    }
    target.onpointerleave = target.onblur = () => tip.hidden = true
    plot.append(target)
  })
}

function filterService(name) {
  $('service').value = name
  $('query').value = ''
  render()
  window.scrollTo(0, 0)
}

function renderTable() {
  const matches = services.filter(s => s.name.includes($('query').value.trim().toLowerCase()))
  $('body').innerHTML = matches.map(s => `<tr>
    <td><button>${s.name}</button><small>${s.items[0].region}</small></td>
    <td>${number(s.requests)}</td><td>${number(s.errors)}</td><td>${percent(s.rate)}</td>
    <td>${ms(s.latency)}</td><td>${s.cost == null ? '—' : '$'+s.cost.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}${s.items.some(r => r.cost_usd == null) ? '*' : ''}</td>
    <td>${spark(s.items.map(r => summarize([r]).rate))}</td></tr>`).join('') ||
    '<tr><td colspan="7">No matching services</td></tr>'
  $('body').querySelectorAll('button').forEach(btn => btn.onclick = () => filterService(btn.textContent))
  const missing = services.filter(s => s.items.length < days.length).map(s => s.name)
  const warning = missing.length ? 'Incomplete coverage for ' + missing.join(', ') + '. ' : ''
  $('note').textContent = warning + 'Sorted by error rate. Averages exclude missing readings. * Partial cost.'
}

function render() {
  const service = $('service').value
  selected = rows.filter(r => (!service || r.service === service) && r.date >= from && r.date <= to)
  $('range').textContent = date(from) + ' – ' + date(to, true)
  const byDate = new Map(group(selected, 'date').map(day => [day.name, day]))
  days = [...new Set(rows.map(r => r.date))].filter(day => day >= from && day <= to)
    .map(name => byDate.get(name) ?? { name, requests: null, rate: null, latency: null })
  services = group(selected, 'service').sort((a,b) => b.rate - a.rate)
  const total = summarize(selected)
  $('cards').innerHTML = [
    ['requests', 'Total requests', number(total.requests)],
    ['rate', 'Error rate', percent(total.rate)],
    ['latency', 'Avg daily p95', ms(total.latency)]
  ].map(([key,label,value]) => `<article class="${key}"><div>${icon(key)}${label}</div>
    <strong>${selected.length ? value : '—'}</strong>${spark(days.map(d => d[key]))}</article>`).join('')
  if (selected.length) chart(days)
  else $('plot').textContent = 'No records for this selection.'
  const change = changes(selected)
  const insight = $('insight')
  if (change) {
    const { name, from, to, size, delta } = change
    const direction = delta > 0 ? 'rose' : 'fell'
    insight.innerHTML = `${icon('trend')}<span><b>${name}</b> error rate ${direction} from <b>${percent(from)}</b> to <b>${percent(to)}</b> in the last ${size} ${size === 1 ? 'day' : 'days'} with data.</span>
      <button>${service ? 'All services' : 'View service'} ${icon('arrow')}</button>`
    insight.querySelector('button').onclick = () => filterService(service ? '' : name)
  } else insight.textContent = 'Select at least two days with data to compare error rates.'
  renderTable()
}

$('period').onsubmit = event => {
  event.preventDefault()
  from = $('start').value
  to = $('end').value
  $('picker').close()
  render()
}
$('start').oninput = () => $('end').min = $('start').value || rows[0].date
function fillDates(a,b) {
  $('start').value = a
  $('end').value = b
  $('start').oninput()
}
$('reset').onclick = () => fillDates(rows[0].date, rows.at(-1).date)
$('dates').onclick = () => { fillDates(from,to); $('picker').showModal() }
$('close').onclick = () => $('picker').close()
$('query').oninput = renderTable
$('service').onchange = () => filterService($('service').value)
$('quality').onclick = () => $('audit').showModal()
$('download').onclick = () => {
  const keys = Object.keys(rows[0])
  const csv = [keys.join(','), ...selected.map(r => keys.map(k => r[k]).join(','))].join('\n')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([csv], {type:'text/csv'}))
  link.download = `usage-${from}-${to}.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

async function init() {
  const response = await fetch('api/usage.json')
  if (!response.ok) throw Error(response.status)
  const data = await response.json()
  rows = data.rows
  from = rows[0].date
  to = rows.at(-1).date
  for (const field of [$('start'), $('end')]) {
    field.min = from
    field.max = to
  }
  for (const name of [...new Set(rows.map(r => r.service))].sort()) $('service').add(new Option(name,name))
  for (const issue of data.issues) {
    const p = document.createElement('p')
    p.textContent = `${issue.date} · ${issue.service} — ${issue.reason}`
    $('issues').append(p)
  }
  $('count').textContent = data.issues.length
  $('dashboard').hidden = false
  render()
  $('loading').hidden = true
  new ResizeObserver(() => { if (selected.length) chart(days) }).observe($('plot'))
}
init().catch(error => {
  console.error(error)
  $('loading').textContent = 'Could not load service usage. Refresh to retry.'
})
