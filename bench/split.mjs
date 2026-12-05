// Time to split 50 paragraphs of 600 characters (and the layout it leaves), mugitu against the reference and the other split libraries.
// Median of 7 interleaved runs (each the median of 9 splits in a fresh page), CPU normal and 4× slower; exits 1 if mugitu is slower than any.
// Also prints each library's gz size. Run: npm run build && node bench/split.mjs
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
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })

async function run(lib, type, mask, rate) {
  const page = await browser.newPage()
  await page.setViewport({ width: 1000, height: 800 })
  page.on('pageerror', e => console.log('page error:', e.message))
  await page.goto(`http://localhost:${port}/bench/split.html?lib=${lib}&type=${type}${mask ? '&mask=' + mask : ''}`)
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
    ['lines,words', null, ['gsap', 'splittype', 'splitting'], ['splitting']], ['lines,words', 'lines', ['gsap']]]
  for (const rate of [1, 4]) for (const [type, mask, rivals, shown = []] of SETS) {
    const libs = ['mugitu', ...rivals], runs = Object.fromEntries(libs.map(l => [l, []]))
    for (let i = 0; i < 7; i++) for (const l of libs) runs[l].push(await run(l, type, mask, rate))
    const m = Object.fromEntries(libs.map(l => [l, median(runs[l])]))
    console.log(`${type}${mask ? ' mask ' + mask : ''}, CPU ×${rate}: ` + libs.map(l => `${l} ${m[l].toFixed(1)} ms`).join(' · '))
    for (const l of rivals) { const r = m.mugitu / m[l]; const lost = r > 1 && !shown.includes(l); console.log(`  mugitu / ${l} = ${r.toFixed(2)}${lost ? '  SLOWER' : r > 1 ? '  (not the same work)' : ''}`); if (lost) slower++ }
  }
} finally { await browser.close(); server.close() }
process.exit(slower ? 1 : 0)
