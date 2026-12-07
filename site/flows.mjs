// Behaviour checks of the built site in headless Chrome: what a visitor does (navigate, scroll, click) and what must
// hold afterwards. Run after `npm run site`: node site/flows.mjs [name…]. Prints "ok: N flows" or the failures.
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { join, extname } from 'node:path'
import puppeteer from 'puppeteer-core'

const out = process.env.SITE_OUT || new URL('../_site/', import.meta.url).pathname
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.xml': 'application/xml', '.ico': 'image/x-icon' }
const server = createServer(async (req, res) => {
  let p = join(out, decodeURIComponent(req.url.split('?')[0]))
  try { if ((await stat(p)).isDirectory()) p = join(p, 'index.html'); res.writeHead(200, { 'content-type': type[extname(p)] || 'application/octet-stream' }); res.end(await readFile(p)) }
  catch { res.writeHead(404); res.end() }
}).listen(0)
const base = `http://localhost:${server.address().port}`
const wait = ms => new Promise(r => setTimeout(r, ms))
const must = (ok, msg) => { if (!ok) throw new Error(msg) }

const CHROME_PAGES = ['/', '/features/split', '/features/scroll.html', '/examples/', '/examples/slingshot.html', '/docs/', '/docs/tween', '/tools/easing', '/compare']
const NAV = ['mugitu', 'Features', 'Examples', 'Docs', 'Join Discord']
const EXTERNAL = ['https://discord.gg/Ffa4dqaUk', 'https://www.npmjs.com/package/mugitu']

const FLOWS = {
  'chrome-same-everywhere': async page => {
    for (const p of CHROME_PAGES) {
      await page.goto(base + p, { waitUntil: 'domcontentloaded' })
      const links = await page.$$eval('#nav a', as => as.map(a => a.textContent.trim()))
      must(JSON.stringify(links) === JSON.stringify(NAV), `${p}: nav is ${JSON.stringify(links)}`)
      must(await page.$('footer'), `${p}: no footer`)
    }
  },
  'chrome-links-live': async page => {
    for (const p of CHROME_PAGES) {
      await page.goto(base + p, { waitUntil: 'domcontentloaded' })
      const hrefs = await page.$$eval('#nav a, footer a', as => as.map(a => a.getAttribute('href')))
      for (const h of hrefs) {
        if (/^https?:/.test(h)) { must(EXTERNAL.includes(h), `${p}: unknown external link ${h}`); continue }
        must(h.startsWith('/'), `${p}: relative link ${h}`)
        const r = await fetch(base + h.split('#')[0])
        must(r.ok, `${p}: ${h} → ${r.status}`)
      }
    }
  },
  'nav-fits-mobile': async page => {
    await page.setViewport({ width: 390, height: 800 })
    for (const p of ['/', '/docs/tween']) {
      await page.goto(base + p, { waitUntil: 'networkidle0' })
      const [sw, w] = await page.$eval('#nav', n => [n.scrollWidth, innerWidth])
      must(sw <= w, `${p}: nav ${sw}px wide in ${w}px`)
      const hit = await page.$$eval('#nav a, #nav button', es => { const r = es.filter(e => getComputedStyle(e).display !== 'none').map(e => e.getBoundingClientRect())
        const vis = es.filter(e => getComputedStyle(e).display !== 'none')
        return vis.some(e => e.scrollWidth > e.clientWidth + 1) || r.some((a, i) => r.some((b, j) => j > i && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)) })
      must(!hit, `${p}: nav items overlap at ${w}px`)
    }
  },
  'scroll-stays-home': async page => {
    await page.goto(base + '/', { waitUntil: 'networkidle0' }); await wait(1200)
    await page.mouse.move(700, 450)
    while (await page.evaluate(() => scrollY) < 1400) { await page.mouse.wheel({ deltaY: 120 }); await wait(40) }
    await wait(300); const y = await page.evaluate(() => scrollY); await wait(1500)
    const y2 = await page.evaluate(() => scrollY)
    must(Math.abs(y2 - y) <= 5, `home: let go at ${y}, then moved to ${y2}`)
  },
  'scroll-stays-after-visit': async page => {
    const settle = async (label, to) => {
      await page.mouse.move(700, 450)
      while (await page.evaluate(() => scrollY) < to) { await page.mouse.wheel({ deltaY: 120 }); await wait(40) }
      await wait(300); const y = await page.evaluate(() => scrollY); await wait(1500)
      const y2 = await page.evaluate(() => scrollY)
      must(Math.abs(y2 - y) <= 5, `${label}: let go at ${y}, then moved to ${y2}`)
    }
    await page.goto(base + '/', { waitUntil: 'networkidle0' }); await wait(1200)
    await page.click('#nav a[href="/examples/"]'); await wait(3000)
    await settle('home → examples', 1200)
    await page.goto(base + '/features/scroll.html', { waitUntil: 'networkidle0' }); await wait(1200)
    await page.click('#nav a.logo'); await wait(3000)
    await settle('scroll page → home', 1400)
  },
  'old-page-zones-die': async page => {
    await page.goto(base + '/examples/', { waitUntil: 'networkidle0' }); await wait(1200)
    const alone = await page.evaluate(() => mugitu.scrollZone.all().length)
    await page.goto(base + '/', { waitUntil: 'networkidle0' }); await wait(1200)
    await page.click('#nav a[href="/examples/"]'); await wait(3000)
    const after = await page.evaluate(() => mugitu.scrollZone.all().length)
    must(after <= alone, `examples has ${alone} scroll zones alone but ${after} after leaving home`)
  },
  'nav-steady': async page => {
    await page.goto(base + '/', { waitUntil: 'networkidle0' }); await wait(800)
    const look = () => page.$eval('#nav', n => n.className + '|' + getComputedStyle(n).backgroundColor + '|' + getComputedStyle(n).borderBottomColor)
    const h = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), seen = []
    for (const y of [0, h / 2, h]) { await page.evaluate(y => scrollTo(0, y), y); await wait(700); seen.push(await look()) }
    must(new Set(seen).size === 1, `nav changes while scrolling: ${seen.join(' / ')}`)
  },
  'reduced-motion-still': async page => {
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
    await page.goto(base + '/', { waitUntil: 'networkidle0' }); await wait(1200)
    const [n, seen] = await page.evaluate(() => {
      const s = [...document.querySelectorAll('.act1 .step')], r = s[0].getBoundingClientRect()
      return [s.filter(e => e.textContent.trim().length > 20).length, r.bottom > 0 && r.top < innerHeight && getComputedStyle(s[0]).visibility !== 'hidden' && +getComputedStyle(s[0]).opacity > 0.5]
    })
    must(n === 4, `story has ${n} steps with text`)
    must(seen, 'first step not visible with reduced motion')
  },
  'products-explore': async page => {
    await page.goto(base + '/', { waitUntil: 'networkidle0' }); await wait(800)
    const rows = await page.$$eval('.product', ps => ps.map(p => [p.dataset.k, p.querySelector('h3')?.textContent.trim(), p.querySelector('p')?.textContent.trim(), p.querySelector('a.btn')?.getAttribute('href'), p.querySelector('a.btn')?.hasAttribute('data-no-pagefold'), p.querySelector('a.btn')?.textContent.trim()]))
    const want = ['/docs/tween', '/docs/scroll', '/docs/split', '/docs/svg', '/docs/drag', '/docs/physics']
    must(rows.length === 6, `${rows.length} products`)
    must(JSON.stringify(rows.map(r => r[3])) === JSON.stringify(want), `explore links ${rows.map(r => r[3])}`)
    for (const [k, h, t, , nf, b] of rows) must(h && t && nf && b === `Explore ${h}`, `${k}: name "${h}", sentence "${t}", button "${b}", no-pagefold ${nf}`)
    must(await page.$('#compare a.btn[href="/compare"]'), 'no "See the full comparison" button in #compare')
    const top = await page.$eval('#features', s => s.getBoundingClientRect().top + scrollY)
    const x = async y => { await page.evaluate(y => scrollTo(0, y), y); await wait(900); return page.$eval('#track', t => new DOMMatrix(getComputedStyle(t).transform).m41) }
    const a = await x(top + 50), b = await x(top + 900)
    must(Math.abs(a - b) > 100, `#track does not move sideways (${a} → ${b})`)
  },
  'sidebar-groups': async page => {
    await page.goto(base + '/docs/tween', { waitUntil: 'domcontentloaded' })
    const hs = await page.$$eval('.side .side-h', h => h.map(e => e.textContent.trim()))
    const want = ['Start', 'Core', 'Scroll', 'Text', 'Shapes & motion', 'Interaction', 'Physics', 'Guides', 'Tools']
    must(JSON.stringify(hs) === JSON.stringify(want), `side groups ${JSON.stringify(hs)}`)
    const bad = await page.$$eval('.side a', as => as.map(a => a.getAttribute('href')).filter(h => h === '/' || h === '/examples/' || h.startsWith('/compare')))
    must(!bad.length, `side links ${bad}`)
    await page.goto(base + '/docs/frameworks', { waitUntil: 'domcontentloaded' })
    must(await page.$eval('.pn .nx', a => a.getAttribute('href')) === '/docs/tween', 'frameworks → next is not tween')
    await page.goto(base + '/compare', { waitUntil: 'domcontentloaded' })
    must(!(await page.$('.side')), '/compare still has the docs sidebar')
    await page.goto(base + '/docs/', { waitUntil: 'domcontentloaded' })
    const h2 = await page.$$eval('main h2', h => h.map(e => e.textContent.trim()))
    must(JSON.stringify(h2) === JSON.stringify(want.slice(0, -1)), `docs index groups ${JSON.stringify(h2)}`)
  },
  'no-snap-in-source': async () => {
    for (const f of ['site.js', 'ink.js', 'physics.js']) {
      const src = await (await fetch(`${base}/${f}`)).text()
      must(!/snap:\s*['"\d]/.test(src.replace(/\/\/.*$/gm, '')), `${f} still sets a scroll snap`)
    }
  }
}

const only = process.argv.slice(2)
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
const bad = []
let n = 0
for (const [name, flow] of Object.entries(FLOWS)) {
  if (only.length && !only.includes(name)) continue
  n++
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 900 })
  try { await flow(page, base) } catch (e) { bad.push(`${name}: ${e.message}`) }
  await page.close()
}
await browser.close(); server.close()
if (bad.length) { console.log(bad.join('\n')); process.exit(1) }
console.log(`ok: ${n} flows`)
