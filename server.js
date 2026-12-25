import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { usage } from './data.js'

const assets = new Map([
  ['/', 'text/html'], ['/style.css', 'text/css'],
  ['/app.js', 'text/javascript'], ['/metrics.js', 'text/javascript']
])

const port = Number(process.env.PORT || 3000)
createServer(async (req, res) => {
  const path = req.url.split('?')[0]
  if (!['GET', 'HEAD'].includes(req.method)) {
    return res.writeHead(405, { Allow: 'GET, HEAD' }).end()
  }
  if (path === '/api/usage.json') {
    return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(usage))
  }
  if (!assets.has(path)) return res.writeHead(404).end('Not found')
  try {
    const file = path === '/' ? '/index.html' : path
    const body = await readFile(new URL('./public' + file, import.meta.url))
    res.writeHead(200, { 'Content-Type': assets.get(path) + '; charset=utf-8' }).end(body)
  } catch {
    res.writeHead(500).end('Asset unavailable')
  }
}).listen(port, () => console.log('Pulse running at http://localhost:' + port))
