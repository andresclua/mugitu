// QA of the built site: every /docs, /tools and /demos page in headless Chrome at 1440 and 390 px — no console errors, no
// horizontal overflow, and the page text is in the served HTML (checked without JS). Run after `npm run site`.
import { createServer } from 'node:http'
import { readFile, readdir, stat } from 'node:fs/promises'
import { join, extname } from 'node:path'
import puppeteer from 'puppeteer-core'

const out = process.env.SITE_OUT || new URL('../_site/', import.meta.url).pathname
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.xml': 'application/xml' }
const server = createServer(async (req, res) => {
  let p = join(out, decodeURIComponent(req.url.split('?')[0]))
  try { if ((await stat(p)).isDirectory()) p = join(p, 'index.html'); res.writeHead(200, { 'content-type': type[extname(p)] || 'application/octet-stream' }); res.end(await readFile(p)) }
  catch { res.writeHead(404); res.end() }
}).listen(0)
const base = `http://localhost:${server.address().port}`
const paths = ['/docs/', ...(await readdir(join(out, 'docs'), { withFileTypes: true })).filter(d => d.isDirectory()).map(d => `/docs/${d.name}`),
  ...(await readdir(join(out, 'tools'))).map(n => `/tools/${n}`), '/compare', ...['gsap', 'anime', 'motion'].map(n => `/compare/${n}`),
  '/', ...(await readdir(join(out, 'features'))).map(f => `/features/${f}`), '/examples/', '/cheatsheet/',
  // the scroll examples built from site/examples/*.md
  ...(await readdir(join(out, 'examples/scroll'), { withFileTypes: true }).catch(() => [])).filter(d => d.isDirectory() && d.name !== 'img').map(d => `/examples/scroll/${d.name}`),
  // every live demo of the docs, on its own (site/demo.mjs)
  ...(await readdir(join(out, 'demos'), { recursive: true })).filter(f => f.endsWith('.html')).map(f => `/demos/${f}`)]

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
const bad = []
for (const path of paths) {
  // the text is in the HTML: the first paragraph of the body must be there with JS off
  const html = await (await fetch(base + path)).text()
  if (!path.startsWith('/demos/') && !/<main[^>]*>[\s\S]*<p[ >]/.test(html)) bad.push(`${path}: no text in the served HTML`)
  for (const width of [1440, 390]) {
    const page = await browser.newPage()
    const errs = []
    page.on('console', m => m.type() === 'error' && errs.push(m.text()))
    page.on('pageerror', e => errs.push(e.message))
    page.on('response', r => r.status() >= 400 && errs.push(`${r.status()} ${r.url()}`))
    await page.setViewport({ width, height: 900 })
    await page.goto(base + path, { waitUntil: 'networkidle0' }).catch(e => errs.push(e.message))
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    const wide = over > 0 && await page.evaluate(() => [...document.querySelectorAll('main *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('pre,.tbl')).slice(0, 3).map(e => e.tagName + '.' + e.className).join(', '))
    // fonts from Google may fail offline; that is not the page's fault
    for (const e of errs.filter(e => !/Failed to load resource/.test(e)).filter(e => !/fonts\.(googleapis|gstatic)|ERR_INTERNET_DISCONNECTED/.test(e))) bad.push(`${path} @${width}: ${e}`)
    if (over > 0) bad.push(`${path} @${width}: overflows ${over}px (${wide})`)
    await page.close()
  }
}
await browser.close(); server.close()
console.log(bad.length ? `FAIL\n  ${bad.join('\n  ')}` : `ok: ${paths.length} pages × 2 widths`)
process.exit(bad.length ? 1 : 0)
