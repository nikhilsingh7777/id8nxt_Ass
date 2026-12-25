import { cpSync, mkdirSync, writeFileSync } from 'node:fs'
import { usage } from './data.js'

cpSync('public', 'dist', { recursive: true })
mkdirSync('dist/api', { recursive: true })
writeFileSync('dist/api/usage.json', JSON.stringify(usage))
