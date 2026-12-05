// Time to split 50 paragraphs of 600 characters (and the layout it leaves), mugitu against the reference and the other split libraries.
// Median of 7 interleaved runs (each the median of 9 splits in a fresh page), CPU normal and 4× slower; exits 1 if mugitu is more
// than 3 % slower than any (within ±3 % is a tie).
// Also prints each library's gz size. Run: npm run build && node bench/split.mjs [type]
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
async function measure(lib, type, mask, rate, flat) {
  const page = await browser.newPage()
  await page.setViewport({ width: 1000, height: 800 })
  page.on('pageerror', e => console.log('page error:', e.message))
  await page.goto(`http://localhost:${port}/bench/split.html?lib=${lib}&type=${type}${mask ? '&mask=' + mask : ''}${flat ? '&flat' : ''}`)
  await page.waitForFunction(() => window.__ready)
  const cdp = await page.createCDPSession()
  await cdp.send('Emulation.setCPUThrottlingRate', { rate })
  const ms = await page.evaluate(() => { const r = []; for (let i = 0; i < 9; i++) r.push(window.__run()); return r.sort((a, b) => a - b)[4] })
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
    gz(`export { split } from './dist/split.mjs'`, 'mugitu'),
    gz(`import './node_modules/gsap/dist/SplitText.min.js'`, 'gsap'),
    gz(`export { default } from './node_modules/split-type/dist/index.js'`, 'splittype'),
    gz(`import './node_modules/splitting/dist/splitting.min.js'`, 'splitting')])
  console.log('gz kB: ' + sizes.map(([n, k]) => `${n} ${k.toFixed(2)}`).join(' · '))
  // Splitting has no lines + chars together and no mask; SplitType has no mask. Splitting's lines make no line elements (only an
  // index on each word), less work than the others: shown, not counted as a loss (the 4th list)
  const SETS = [['lines,words,chars', null, ['gsap', 'splittype']], ['words,chars', null, ['gsap', 'splittype', 'splitting']],
    ['lines,words', null, ['gsap', 'splittype', 'splitting'], ['splitting']], ['lines,words', 'lines', ['gsap']],
    // 'flat': the same work as Splitting's lines, mugitu with lineBoxes: false
    ['lines,words', 'flat', ['splitting']]]
  // node bench/split.mjs lines,words → only the groups of that type
  const only = process.argv[2]
  for (const rate of [1, 4]) for (const [type, mask, rivals, shown = []] of SETS.filter(s => !only || s[0] === only)) {
    const libs = ['mugitu', ...rivals], runs = Object.fromEntries(libs.map(l => [l, []]))
    const flat = mask === 'flat'
    for (let i = 0; i < 7; i++) for (const l of libs) runs[l].push(await run(l, type, flat ? null : mask, rate, flat && l === 'mugitu'))
    const m = Object.fromEntries(libs.map(l => [l, median(runs[l])]))
    console.log(`${type}${flat ? ' (mugitu lineBoxes: false)' : mask ? ' mask ' + mask : ''}, CPU ×${rate}: ` + libs.map(l => `${l} ${m[l].toFixed(1)} ms`).join(' · '))
    for (const l of rivals) { const r = m.mugitu / m[l]; // within ±3 % is a tie: runs of the same code move that much
      const lost = r > 1.03 && !shown.includes(l), note = lost ? '  SLOWER' : shown.includes(l) && r > 1 ? '  (not the same work)' : r > 0.97 ? '  (tie)' : ''
      console.log(`  mugitu / ${l} = ${r.toFixed(2)}${note}`); if (lost) slower++ }
  }
} finally { await browser.close(); server.close() }
process.exit(slower ? 1 : 0)
