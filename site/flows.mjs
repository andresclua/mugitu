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
