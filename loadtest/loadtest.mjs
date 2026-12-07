// Repeatable load test for the Lost & Found API (no packages needed, Node 18+).
//
// Usage (from the repo folder, with the API running):
//   node loadtest/loadtest.mjs baseline     <- run with "UseCache": false
//   node loadtest/loadtest.mjs optimized    <- run with "UseCache": true
//
// Workload: 20 virtual users for 30 seconds, after a 5-second warm-up, calling the
// two busiest read endpoints a visitor hits: the home page and a search.
// Reports requests/second, error rate and latency (avg, p50, p95, p99), and saves
// the results to loadtest/results/<label>.json so runs can be compared.
import https from 'node:https'
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs'
import os from 'node:os'

const label = process.argv[2] || 'run'
const BASE = process.env.API_URL || 'https://localhost:7088'
const USERS = Number(process.env.USERS || 20)
const SECONDS = Number(process.env.SECONDS || 30)
const WARMUP_SECONDS = 5
const PATHS = [
  '/api/home',
  '/api/items?status=Open&page=1&pageSize=12',
  '/api/items?search=phone&status=All&page=1&pageSize=12'
]

// Local development certificate: accept it for this test only.
const agent = new https.Agent({ keepAlive: true, maxSockets: USERS, rejectUnauthorized: false })

function call(path) {
  return new Promise((resolve) => {
    const start = process.hrtime.bigint()
    const req = https.get(BASE + path, { agent }, (res) => {
      res.resume()
      res.on('end', () => resolve({ ok: res.statusCode < 400, ms: Number(process.hrtime.bigint() - start) / 1e6 }))
    })
    req.on('error', () => resolve({ ok: false, ms: Number(process.hrtime.bigint() - start) / 1e6 }))
    req.setTimeout(10000, () => req.destroy())
  })
}

async function runFor(seconds, record) {
  const end = Date.now() + seconds * 1000
  let i = 0
  const user = async () => {
    while (Date.now() < end) {
      const r = await call(PATHS[i++ % PATHS.length])
      if (record) record(r)
    }
  }
  await Promise.all(Array.from({ length: USERS }, user))
}

const pct = (sorted, p) => sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)] : 0

console.log(`Load test "${label}": ${USERS} users, ${SECONDS}s, target ${BASE}`)
console.log('Warming up...')
await runFor(WARMUP_SECONDS, null)

console.log('Measuring...')
const times = []
let errors = 0
const started = Date.now()
await runFor(SECONDS, (r) => { times.push(r.ms); if (!r.ok) errors++ })
const elapsed = (Date.now() - started) / 1000

times.sort((a, b) => a - b)
const result = {
  label,
  date: new Date().toISOString(),
  environment: { machine: os.cpus()[0]?.model, cpus: os.cpus().length, node: process.version, target: BASE },
  workload: { users: USERS, seconds: SECONDS, endpoints: PATHS },
  requests: times.length,
  requestsPerSecond: +(times.length / elapsed).toFixed(1),
  errorRatePercent: +((errors / Math.max(1, times.length)) * 100).toFixed(2),
  latencyMs: {
    avg: +(times.reduce((a, b) => a + b, 0) / Math.max(1, times.length)).toFixed(1),
    p50: +pct(times, 50).toFixed(1),
    p95: +pct(times, 95).toFixed(1),
    p99: +pct(times, 99).toFixed(1)
  }
}

console.table({
  'Requests': result.requests,
  'Requests / second': result.requestsPerSecond,
  'Error rate %': result.errorRatePercent,
  'Avg ms': result.latencyMs.avg,
  'p50 ms': result.latencyMs.p50,
  'p95 ms': result.latencyMs.p95,
  'p99 ms': result.latencyMs.p99
})

const dir = new URL('./results/', import.meta.url)
mkdirSync(dir, { recursive: true })
writeFileSync(new URL(`${label}.json`, dir), JSON.stringify(result, null, 2))
console.log(`Saved loadtest/results/${label}.json`)

// If both runs exist, print the comparison.
const b = new URL('baseline.json', dir), o = new URL('optimized.json', dir)
if (existsSync(b) && existsSync(o)) {
  const B = JSON.parse(readFileSync(b)), Op = JSON.parse(readFileSync(o))
  const change = (x, y) => `${(((y - x) / x) * 100).toFixed(0)}%`
  console.log('\nBaseline vs optimized:')
  console.table({
    'Requests / second': { baseline: B.requestsPerSecond, optimized: Op.requestsPerSecond, change: change(B.requestsPerSecond, Op.requestsPerSecond) },
    'p95 ms': { baseline: B.latencyMs.p95, optimized: Op.latencyMs.p95, change: change(B.latencyMs.p95, Op.latencyMs.p95) },
    'Avg ms': { baseline: B.latencyMs.avg, optimized: Op.latencyMs.avg, change: change(B.latencyMs.avg, Op.latencyMs.avg) },
    'Error rate %': { baseline: B.errorRatePercent, optimized: Op.errorRatePercent, change: '' }
  })
}
