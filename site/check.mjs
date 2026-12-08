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
  try { if ((await stat(p)).isDirectory()) p = join(p, 'index.html'); const body = await readFile(p); res.writeHead(200, { 'content-type': type[extname(p)] || 'application/octet-stream' }); res.end(body) }
  catch { res.writeHead(404); res.end() }
}).listen(0)
const base = `http://localhost:${server.address().port}`
const paths = ['/docs/', ...(await readdir(join(out, 'docs'), { withFileTypes: true })).filter(d => d.isDirectory()).map(d => `/docs/${d.name}`),
  ...(await readdir(join(out, 'tools'))).map(n => `/tools/${n}`), '/compare', ...['gsap', 'anime', 'motion'].map(n => `/compare/${n}`),
  '/', ...(await readdir(join(out, 'features'))).map(f => `/features/${f}`), '/examples/', '/cheatsheet/',
  // the examples built from site/examples/*.md
  ...(await readdir(join(out, 'examples'), { withFileTypes: true })).filter(d => d.isDirectory() && d.name !== 'img').map(d => `/examples/${d.name}/`),
  // every live demo of the docs, on its own (site/demo.mjs)
  ...(await readdir(join(out, 'demos'), { recursive: true })).filter(f => f.endsWith('.html')).map(f => `/demos/${f}`)]

// marca: cada página lleva su imagen OG y existe; robots.txt bloquea /brand; el sitemap no lo lista
const bad = []
for (const path of paths.filter(p => !p.startsWith('/demos/'))) {
  const html = await (await fetch(base + path)).text(), img = html.match(/<meta property="og:image" content="https:\/\/[^/]+(\/[^"]+)"/)
  if (!img) bad.push(`${path}: no og:image`)
  else if ((await fetch(base + img[1])).status !== 200) bad.push(`${path}: og:image ${img[1]} missing`)
}
const robots = await (await fetch(base + '/robots.txt')).text()
if (!/Disallow: \/brand/.test(robots) || !/Sitemap: /.test(robots)) bad.push('robots.txt: no Disallow /brand or Sitemap')
if ((await (await fetch(base + '/sitemap.xml')).text()).includes('/brand')) bad.push('sitemap.xml lists /brand')
const brand = await fetch(base + '/brand/')
if (!brand.ok || !(await brand.text()).includes('<meta name="robots" content="noindex, nofollow">')) bad.push('/brand: missing or not noindex')
for await (const f of (await import('node:fs/promises')).glob('**/*.html', { cwd: out })) if (!f.startsWith('brand') && /href="\/brand/.test(await readFile(join(out, f), 'utf8'))) bad.push(`${f} links to /brand`)
// the page transition between zones: opted into before any script, or a cold cache paints without it (build.mjs VT)
for await (const f of (await import('node:fs/promises')).glob('**/*.html', { cwd: out })) {
  const html = await readFile(join(out, f), 'utf8'), vt = html.indexOf('@view-transition{navigation:auto}'), js = html.search(/<script(?![^>]*\b(async|defer|type="module")\b)[^>]*\bsrc=/)
  if (html.includes('id="nav"') && (vt < 0 || (js >= 0 && js < vt))) bad.push(`${f}: page transition not opted into before the first blocking script`)
}

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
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
