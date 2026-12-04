// Script + style + layout time while scrolling a page with 50 zones (and a pin with --pin), down and back up in 600 frames.
// Median of 7 interleaved runs per library, normal and with the CPU 4× slower. Run: npm run build && node bench/scroll.mjs [--pin]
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
const port = server.address().port, pin = process.argv.includes('--pin') ? 1 : 0
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
const FRAMES = 600 // down in 300 frames, then up in 300
async function run(lib, rate) {
  const page = await browser.newPage()
  await page.setViewport({ width: 1000, height: 800 })
  page.on('pageerror', e => console.log('page error:', e.message))
  await page.goto(`http://localhost:${port}/bench/scroll.html?lib=${lib}&pin=${pin}`)
  await page.waitForFunction(() => window.__ready)
  const cdp = await page.createCDPSession()
  await cdp.send('Performance.enable')
  await cdp.send('Emulation.setCPUThrottlingRate', { rate })
  const m = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]))
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))
  const a = await m()
  await page.evaluate(F => new Promise(done => {
    const max = document.documentElement.scrollHeight - innerHeight
    let f = 0
    const step = () => { ++f; window.scrollTo(0, max * (f <= F / 2 ? f : F - f) / (F / 2)); f < F ? requestAnimationFrame(step) : requestAnimationFrame(() => requestAnimationFrame(done)) }
    requestAnimationFrame(step)
  }), FRAMES)
  const b = await m()
  await page.close()
  const d = k => (b[k] - a[k]) * 1000 / FRAMES
  return { script: d('ScriptDuration'), style: d('RecalcStyleDuration'), layout: d('LayoutDuration') }
}
const median = a => a.slice().sort((x, y) => x - y)[a.length >> 1]
try {
  for (const rate of [1, 4]) {
    const runs = { gsap: [], mugitu: [] }, out = {}
    for (let i = 0; i < 7; i++) for (const lib in runs) runs[lib].push(await run(lib, rate)) // interleaved
    for (const lib in runs) out[lib] = Object.fromEntries(['script', 'style', 'layout'].map(k => [k, median(runs[lib].map(r => r[k]))]))
    const tot = o => o.script + o.style + o.layout
    console.log(`CPU ×${rate}${pin ? ' + pin' : ''}  (ms per frame: script / style / layout = total)`)
    for (const lib in out) { const o = out[lib]; console.log(`  ${lib.padEnd(7)} ${o.script.toFixed(3)} / ${o.style.toFixed(3)} / ${o.layout.toFixed(3)} = ${tot(o).toFixed(3)}`) }
    console.log(`  mugitu / gsap = ${(tot(out.mugitu) / tot(out.gsap)).toFixed(2)}`)
  }
} finally { await browser.close(); server.close() }
