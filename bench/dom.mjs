// Script + style + layout time per frame with N DOM tweens (x, rotate, opacity), one per element: creation and 300 frames.
// Median of 7 interleaved runs per library and N, normal and with the CPU 4× slower; exits 1 if mugitu is slower.
// Run: npm run build && node bench/dom.mjs [N] [CPU rate]
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import puppeteer from 'puppeteer-core'

const root = new URL('../', import.meta.url).pathname
const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html' }
const server = createServer(async (req, res) => {
  const path = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)))
  if (!path.startsWith(root)) return res.writeHead(403).end()
  try { const b = await readFile(path); res.writeHead(200, { 'content-type': types[extname(path)] || 'text/plain' }).end(b) } catch { res.writeHead(404).end() }
}).listen(0)
const port = server.address().port
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
const FRAMES = 300

async function run(lib, rate, n) {
  const page = await browser.newPage()
  await page.setViewport({ width: 1000, height: 800 })
  page.on('pageerror', e => console.log('page error:', e.message))
  await page.goto(`http://localhost:${port}/bench/dom.html?lib=${lib}&n=${n}`)
  await page.waitForFunction(() => window.__ready)
  const cdp = await page.createCDPSession()
  await cdp.send('Performance.enable')
  await cdp.send('Emulation.setCPUThrottlingRate', { rate })
  const m = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]))
  // from the creation of the tweens on: their first reads (and any restyle they force) count too
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))
  const a = await m()
  await page.evaluate(() => window.__start())
  await page.evaluate(F => new Promise(done => { let f = 0; const step = () => ++f < F ? requestAnimationFrame(step) : done(); requestAnimationFrame(step) }), FRAMES)
  const b = await m()
  await page.close()
  const d = k => (b[k] - a[k]) * 1000 / FRAMES
  return { script: d('ScriptDuration'), style: d('RecalcStyleDuration'), layout: d('LayoutDuration') }
}

const median = a => a.slice().sort((x, y) => x - y)[a.length >> 1]
let slower = 0
try {
  const [an, ar] = process.argv.slice(2).map(Number) // optional: one N and one CPU rate
  for (const n of an ? [an] : [1000, 5000]) for (const rate of ar ? [ar] : [1, 4]) {
    const runs = { gsap: [], mugitu: [] }, out = {}
    for (let i = 0; i < 7; i++) for (const lib in runs) runs[lib].push(await run(lib, rate, n)) // interleaved
    for (const lib in runs) out[lib] = Object.fromEntries(['script', 'style', 'layout'].map(k => [k, median(runs[lib].map(r => r[k]))]))
    const tot = o => o.script + o.style + o.layout, ratio = tot(out.mugitu) / tot(out.gsap)
    console.log(`${n} tweens, CPU ×${rate}  (ms per frame: script / style / layout = total)`)
    for (const lib in out) { const o = out[lib]; console.log(`  ${lib.padEnd(7)} ${o.script.toFixed(3)} / ${o.style.toFixed(3)} / ${o.layout.toFixed(3)} = ${tot(o).toFixed(3)}`) }
    console.log(`  mugitu / gsap = ${ratio.toFixed(2)}${ratio > 1 ? '  SLOWER' : ''}`)
    if (ratio > 1) slower++
  }
} finally { await browser.close(); server.close() }
process.exit(slower ? 1 : 0)
