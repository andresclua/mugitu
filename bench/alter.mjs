// 300 cards from a grid to a list, mugitu against the reference and the other FLIP libraries: the start (capture, change, the first
// state and its layout) and the cost of a frame halfway (only the libraries one can seek). Median of 7 interleaved runs (each the
// median of 9 in a fresh page), CPU normal and 4× slower; exits 1 if mugitu is more than 3 % slower than any (within ±3 % is a tie).
// auto-animate starts by itself when it sees the change (and reorders, not a class): shown, not counted.
// Also prints each library's gz size. Run: npm run build && node bench/alter.mjs
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { gzipSync } from 'node:zlib'
import { build } from 'esbuild'
import puppeteer from 'puppeteer-core'

const root = new URL('../', import.meta.url).pathname
const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html' }
// flip-toolkit and auto-animate import bare names: bundled for the page on request
const VENDOR = { '/vendor/flip-toolkit.js': `export * from 'flip-toolkit'`, '/vendor/auto-animate.js': `export { default } from '@formkit/auto-animate'` }
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x').pathname
  if (VENDOR[url]) {
    const r = await build({ stdin: { contents: VENDOR[url], resolveDir: root }, bundle: true, format: 'esm', write: false, logLevel: 'silent' })
    return res.writeHead(200, { 'content-type': 'text/javascript' }).end(r.outputFiles[0].contents)
  }
  const path = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)))
  if (!path.startsWith(root)) return res.writeHead(403).end()
  try { const b = await readFile(path); res.writeHead(200, { 'content-type': types[extname(path)] || 'text/plain' }).end(b) } catch { res.writeHead(404).end() }
}).listen(0)
const port = server.address().port
const launch = () => puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, protocolTimeout: 60000 })
let browser = await launch()

// headless Chrome now and then closes or hangs a throttled page, or dies (a pass takes ~5 s): up to two more tries, with a
// fresh page, and a fresh browser if it died
const retry = async (e, a) => {
  if (!/Target closed|timed out|Connection closed/.test(e.message)) throw e
  if (!browser.connected) browser = await launch()
  return measure(...a)
}
const run = (...a) => measure(...a).catch(e => retry(e, a)).catch(e => retry(e, a))
async function measure(lib, kind, rate, simple) {
  const page = await browser.newPage()
  await page.setViewport({ width: 1000, height: 800 })
  page.on('pageerror', e => console.log('page error:', e.message))
  await page.goto(`http://localhost:${port}/bench/alter.html?lib=${lib}${simple ? '&simple' : ''}`)
  await page.waitForFunction(() => window.__ready)
  const cdp = await page.createCDPSession()
  await cdp.send('Emulation.setCPUThrottlingRate', { rate })
  const ms = await page.evaluate(async kind => { const r = []; for (let i = 0; i < 9; i++) r.push(await window[kind]()); return r.sort((a, b) => a - b)[4] }, kind)
  await page.close()
  return ms
}

const median = a => a.slice().sort((x, y) => x - y)[a.length >> 1]
const gz = async (code, name) => {
  const r = await build({ stdin: { contents: code, resolveDir: root }, bundle: true, minify: true, format: 'esm', write: false, logLevel: 'silent', ignoreAnnotations: true })
  return [name, gzipSync(r.outputFiles[0].contents, { level: 9 }).length / 1000]
}
let slower = 0
try {
  const sizes = await Promise.all([
    gz(`export { alter } from './dist/alter.mjs'`, 'mugitu (core + alter)'),
    gz(`import './node_modules/gsap/dist/gsap.min.js'; import './node_modules/gsap/dist/Flip.min.js'`, 'gsap + Flip'),
    gz(`import './node_modules/gsap/dist/Flip.min.js'`, 'Flip alone'),
    gz(`export * from 'flip-toolkit'`, 'flip-toolkit'),
    gz(`export { default } from '@formkit/auto-animate'`, 'auto-animate')])
  console.log('gz kB: ' + sizes.map(([n, k]) => `${n} ${k.toFixed(2)}`).join(' · '))
  // flip-toolkit reads only rects and scales (no size, no turn): against mugitu and Flip in that mode (simple + scale); in the
  // default mode it is shown, not counted
  const SETS = [['__start', ['gsap', 'fliptoolkit', 'autoanimate'], ['autoanimate', 'fliptoolkit']], ['__start', ['gsap', 'fliptoolkit'], [], true],
    ['__frame', ['gsap']], ['__frame', ['gsap'], [], true]]
  for (const rate of [1, 4]) for (const [kind, rivals, shown = [], simple] of SETS) {
    const libs = ['mugitu', ...rivals], runs = Object.fromEntries(libs.map(l => [l, []]))
    for (let i = 0; i < 7; i++) for (const l of libs) runs[l].push(await run(l, kind, rate, simple))
    const m = Object.fromEntries(libs.map(l => [l, median(runs[l])]))
    console.log(`${kind === '__start' ? 'start' : 'frame halfway'}${simple ? ' (simple + scale)' : ''}, CPU ×${rate}: ` + libs.map(l => `${l} ${m[l].toFixed(2)} ms`).join(' · '))
    for (const l of rivals) { const r = m.mugitu / m[l]; // within ±3 % is a tie: runs of the same code move that much
      const lost = r > 1.03 && !shown.includes(l), note = lost ? '  SLOWER' : shown.includes(l) ? '  (not the same work)' : r > 0.97 ? '  (tie)' : ''
      console.log(`  mugitu / ${l} = ${r.toFixed(2)}${note}`); if (lost) slower++ }
  }
} finally { await browser.close(); server.close() }
process.exit(slower ? 1 : 0)
