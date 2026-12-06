// mugitu/physics against the reference (Physics2D for launch) and matter-js (the world): launch on 300 elements (start and a
// frame), a world of 300 boxes falling and piling up, and a stack of 10 settling and then resting. Median of 7 interleaved runs (each the
// median of 9 in a fresh page), CPU normal and 4× slower; exits 1 if mugitu is more than 3 % slower than any. Also prints
// gz sizes. Run: npm run build && node bench/physics.mjs (QUICK=1: one run, CPU ×1; ONLY=__world: one set)
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { gzipSync } from 'node:zlib'
import { build } from 'esbuild'
import puppeteer from 'puppeteer-core'

const root = new URL('../', import.meta.url).pathname
const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html' }
const server = createServer(async (req, res) => {
  const path = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)))
  if (!path.startsWith(root)) return res.writeHead(403).end()
  try { const b = await readFile(path); res.writeHead(200, { 'content-type': types[extname(path)] || 'text/plain' }).end(b) } catch { res.writeHead(404).end() }
}).listen(0)
const port = server.address().port
const launch = () => puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, protocolTimeout: 600000 })
let browser = await launch()
const retry = async (e, a) => {
  if (!/Target closed|timed out|Connection closed/.test(e.message)) throw e
  if (!browser.connected) browser = await launch()
  return measure(...a)
}
const run = (...a) => measure(...a).catch(e => retry(e, a)).catch(e => retry(e, a))
async function measure(lib, fn, rate) {
  const page = await browser.newPage()
  await page.setViewport({ width: 1100, height: 900 })
  page.on('pageerror', e => console.log('page error:', e.message))
  await page.goto(`http://localhost:${port}/bench/physics.html?lib=${lib}`)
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
  const CORE = `export { tweenTo } from './dist/index.mjs'`
  const sizes = await Promise.all([
    gz(`${CORE}; import './dist/launch.mjs'`, 'mugitu (core + launch)'),
    gz(`${CORE}; export * from './dist/physics.mjs'`, 'mugitu (core + world + bridge)'),
    gz(`import './node_modules/gsap/dist/gsap.min.js'; import './node_modules/gsap/dist/Physics2DPlugin.min.js'; import './node_modules/gsap/dist/PhysicsPropsPlugin.min.js'`, 'gsap + Physics2D + PhysicsProps'),
    gz(`import './node_modules/gsap/dist/Physics2DPlugin.min.js'; import './node_modules/gsap/dist/PhysicsPropsPlugin.min.js'`, 'Physics2D + PhysicsProps alone'),
    gz(`export * from 'matter-js'`, 'matter-js')])
  console.log('gz kB: ' + sizes.map(([n, k]) => `${n} ${k.toFixed(2)}`).join(' · '))
  const SETS = [['__lstart', ['gsap'], 'launch start (300)'], ['__lframe', ['gsap'], 'launch frame (300 flying)'], ['__world', ['matter'], 'world frame (300 boxes piling up)'], ['__stack', ['matter'], 'stack of 10 settling, a frame'], ['__rest', ['matter'], 'stack of 10 resting, a frame']]
  for (const rate of process.env.QUICK ? [1] : [1, 4]) for (const [fn, rivals, name] of SETS.filter(s => !process.env.ONLY || s[0] === process.env.ONLY)) {
    const libs = ['mugitu', ...rivals], runs = Object.fromEntries(libs.map(l => [l, []]))
    for (let i = 0; i < (process.env.QUICK ? 1 : 7); i++) for (const l of libs) runs[l].push(await run(l, fn, rate))
    const m = Object.fromEntries(libs.map(l => [l, median(runs[l])]))
    console.log(`${name}, CPU ×${rate}: ` + libs.map(l => `${l} ${m[l].toFixed(3)} ms`).join(' · '))
    for (const l of rivals) { const r = m.mugitu / m[l], lost = r > 1.03
      console.log(`  mugitu / ${l} = ${r.toFixed(2)}${lost ? '  SLOWER' : r > 0.97 ? '  (tie)' : ''}`); if (lost) slower++ }
  }
} finally { await browser.close(); server.close() }
process.exit(slower ? 1 : 0)
