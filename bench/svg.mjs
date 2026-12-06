// trace (500 paths drawn from nothing to whole) and morph (200 points to 200), mugitu against the reference (DrawSVG, MorphSVG)
// and the other libraries (anime.js, vivus, flubber): the start (make + first frame + its layout) and a frame halfway. Median of 7
// interleaved runs (each the median of 9 in a fresh page), CPU normal and 4× slower; exits 1 if mugitu is more than 3 % slower
// than any (within ±3 % is a tie). Also prints each library's gz size. Run: npm run build && node bench/svg.mjs (QUICK=1: one
// run, CPU ×1, to check the pages)
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { gzipSync } from 'node:zlib'
import { build } from 'esbuild'
import puppeteer from 'puppeteer-core'

const root = new URL('../', import.meta.url).pathname
const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html' }
// the rivals import bare names or are CommonJS: bundled for the page on request
const VENDOR = { '/vendor/anime.js': `export { animate, svg } from 'animejs'`, '/vendor/vivus.js': `export { default } from 'vivus'`, '/vendor/flubber.js': `export { interpolate } from 'flubber'` }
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
async function measure(lib, fn, rate, kind) {
  const page = await browser.newPage()
  await page.setViewport({ width: 1000, height: 800 })
  page.on('pageerror', e => console.log('page error:', e.message))
  await page.goto(`http://localhost:${port}/bench/svg.html?lib=${lib}&kind=${kind}`)
  await page.waitForFunction(() => window.__ready)
  const cdp = await page.createCDPSession()
  await cdp.send('Emulation.setCPUThrottlingRate', { rate })
  const ms = await page.evaluate(async fn => { const r = []; for (let i = 0; i < 9; i++) r.push(await window[fn]()); return r.sort((a, b) => a - b)[4] }, fn)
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
    gz(`export { tweenTo } from './dist/index.mjs'; export { svg } from './dist/svg.mjs'`, 'mugitu (core + svg)'),
    gz(`import './node_modules/gsap/dist/gsap.min.js'; import './node_modules/gsap/dist/DrawSVGPlugin.min.js'; import './node_modules/gsap/dist/MorphSVGPlugin.min.js'`, 'gsap + DrawSVG + MorphSVG'),
    gz(`export { animate, svg } from 'animejs'`, 'anime.js (animate + svg)'),
    gz(`export { default } from 'vivus'`, 'vivus'),
    gz(`export { interpolate } from 'flubber'`, 'flubber')])
  console.log('gz kB: ' + sizes.map(([n, k]) => `${n} ${k.toFixed(2)}`).join(' · '))
  // vivus only draws, flubber only morphs (and has no timeline: its frame is the d it returns, set by hand). Shown, not counted
  // (not the same work): anime.js's drawable reads no length (it sets pathLength); vivus's frame writes only the offset, and
  // flubber's frame a polygon of points, where the reference's values need the dash and the gap, and curves
  const SETS = [['trace', '__start', ['gsap', 'anime', 'vivus'], ['anime']], ['trace', '__frame', ['gsap', 'anime', 'vivus'], ['vivus']],
    ['morph', '__start', ['gsap', 'anime', 'flubber']], ['morph', '__frame', ['gsap', 'anime', 'flubber'], ['flubber']]]
  for (const rate of process.env.QUICK ? [1] : [1, 4]) for (const [kind, fn, rivals, shown = []] of SETS) {
    const libs = ['mugitu', ...rivals], runs = Object.fromEntries(libs.map(l => [l, []]))
    for (let i = 0; i < (process.env.QUICK ? 1 : 7); i++) for (const l of libs) runs[l].push(await run(l, fn, rate, kind))
    const m = Object.fromEntries(libs.map(l => [l, median(runs[l])]))
    console.log(`${kind} ${fn === '__start' ? 'start' : 'frame halfway'}, CPU ×${rate}: ` + libs.map(l => `${l} ${m[l].toFixed(2)} ms`).join(' · '))
    for (const l of rivals) { const r = m.mugitu / m[l] // within ±3 % is a tie: runs of the same code move that much
      const lost = r > 1.03 && !shown.includes(l), note = lost ? '  SLOWER' : shown.includes(l) ? '  (not the same work)' : r > 0.97 ? '  (tie)' : ''
      console.log(`  mugitu / ${l} = ${r.toFixed(2)}${note}`); if (lost) slower++ }
  }
} finally { await browser.close(); server.close() }
process.exit(slower ? 1 : 0)
