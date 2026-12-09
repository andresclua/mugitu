// Behaviour checks of the built site in headless Chrome: what a visitor does (navigate, scroll, click) and what must
// hold afterwards. Run after `npm run site`: node site/flows.mjs [name…]. Prints "ok: N flows" or the failures.
import { createServer } from 'node:http'
import { readFile, stat, writeFile, rm, mkdir } from 'node:fs/promises'
import { join, extname } from 'node:path'
import puppeteer from 'puppeteer-core'

const out = process.env.SITE_OUT || new URL('../_site/', import.meta.url).pathname
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.xml': 'application/xml', '.ico': 'image/x-icon' }
const server = createServer(async (req, res) => {
  let p = join(out, decodeURIComponent(req.url.split('?')[0]))
  try { if ((await stat(p)).isDirectory()) p = join(p, 'index.html'); const body = await readFile(p); res.writeHead(200, { 'content-type': type[extname(p)] || 'application/octet-stream' }); res.end(body) }
  catch { res.writeHead(404); res.end() }
}).listen(0)
const base = `http://localhost:${server.address().port}`
const wait = ms => new Promise(r => setTimeout(r, ms))
const must = (ok, msg) => { if (!ok) throw new Error(msg) }

const CHROME_PAGES = ['/', '/features/split', '/features/scroll.html', '/examples/', '/examples/expand/', '/docs/', '/docs/tween', '/tools/easing', '/compare']
const NAV = ['mugitu', 'Features', 'Examples', 'Docs', 'Skill', 'Join Discord']
const EXTERNAL = ['https://discord.gg/Zjr6KRKGGF', 'https://www.npmjs.com/package/mugitu', 'https://github.com/andresclua/mugitu', 'https://github.com/andresclua/mugitu/issues', 'https://github.com/andresclua/mugitu/blob/main/LICENSE', 'https://www.instagram.com/mugitujs/']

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
    await page.click('a[href="features/scroll.html"]'); await wait(3000)
    await settle('home → scroll feature', 1200)
    await page.goto(base + '/features/scroll.html', { waitUntil: 'networkidle0' }); await wait(1200)
    await page.click('#nav a.logo'); await wait(3000)
    await settle('scroll page → home', 1400)
  },
  'old-page-zones-die': async page => {
    await page.goto(base + '/features/gesture.html', { waitUntil: 'networkidle0' }); await wait(1200)
    const alone = await page.evaluate(() => mugitu.scrollZone.all().length)
    await page.goto(base + '/', { waitUntil: 'networkidle0' }); await wait(1200)
    await page.click('a[href="features/gesture.html"]'); await wait(3000)
    const after = await page.evaluate(() => mugitu.scrollZone.all().length)
    must(after <= alone, `gesture has ${alone} scroll zones alone but ${after} after leaving home`)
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
    await page.goto(base + '/docs/tween', { waitUntil: 'networkidle0' })
    await page.$eval('.demo', d => d.scrollIntoView({ block: 'center' })); await wait(800)
    must(!(await page.$eval('.demo iframe', f => f.getAttribute('src'))), 'reduced motion: demo loaded before Play')
    must(await page.$eval('.demo .replay', b => b.textContent) === 'Play', 'reduced motion: no Play button')
    await page.click('.demo .replay'); await wait(800)
    must(await page.$eval('.demo iframe', f => f.getAttribute('src')), 'Play did not load the demo')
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
  'demo-loads': async page => {
    await page.goto(base + '/docs/tween', { waitUntil: 'networkidle0' })
    must(await page.$('.demo'), 'no .demo on /docs/tween')
    must(!(await page.$eval('.demo:last-of-type iframe', f => f.getBoundingClientRect().top > innerHeight + 400 && f.getAttribute('src'))), 'a demo far below loaded before it was seen')
    await page.$eval('.demo', d => d.scrollIntoView({ block: 'center' })); await wait(1500)
    const moved = await page.$eval('.demo iframe', f => !!f.getAttribute('src') && [...f.contentDocument.querySelectorAll('body *')].some(e => getComputedStyle(e).transform !== 'none'))
    must(moved, 'the first demo did not load or nothing moved after 1.5 s')
  },
  'demo-scroll-tall': async page => {
    await page.goto(base + '/docs/scroll', { waitUntil: 'networkidle0' })
    const h = await page.$$eval('.demo', ds => { const d = ds.find(d => /scroll-hint/.test(d.querySelector('[id$=-html-p]')?.textContent || '')); return d ? d.querySelector('iframe').getBoundingClientRect().height : -1 })
    must(h >= 500, `the first scroll demo on /docs/scroll is ${h} px tall`)
    await page.goto(base + '/docs/tween', { waitUntil: 'networkidle0' })
    const t = await page.$eval('.demo iframe', f => f.getBoundingClientRect().height)
    must(Math.abs(t - 280) <= 2, `a plain demo is ${t} px tall`)
  },
  'example-page': async page => {
    await page.setViewport({ width: 1440, height: 900 })
    const r = await page.goto(base + '/examples/expand/', { waitUntil: 'networkidle0' })
    must(r.status() === 200, `/examples/expand/ answered ${r.status()}`)
    const got = await page.evaluate(() => {
      const d = document.querySelector('.demo.example'), f = d && d.querySelector('iframe'), tabs = d && d.querySelector('[role=tablist]')
      return { h1: document.querySelector('main h1')?.textContent.trim(), lead: !!document.querySelector('main .lead')?.textContent.trim(),
        cat: [...document.querySelectorAll('main .tag')].map(t => t.textContent), h: f ? f.getBoundingClientRect().height : 0,
        below: !!(f && tabs && f.getBoundingClientRect().bottom <= tabs.getBoundingClientRect().top + 1),
        next: [...document.querySelectorAll('main a')].some(a => /next example/i.test(a.textContent)) }
    })
    must(got.h1 && got.lead, `title ${got.h1}, lead ${got.lead}`)
    must(got.cat.includes('Expand'), `tags ${got.cat}`)
    must(got.h >= Math.max(480, 0.8 * 900) - 2, `the stage is ${got.h} px tall`)
    must(got.below, 'the code tabs are not below the stage')
    must(got.next, 'no Next example link')
  },
  'example-reduced-motion': async page => {
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
    const errs = []; page.on('pageerror', e => errs.push(e.message))
    await page.goto(base + '/examples/expand/', { waitUntil: 'networkidle0' }); await wait(800)
    must(await page.$eval('.demo.example iframe', f => !!f.getAttribute('src')), 'reduced motion: the example waits for Play')
    must(!errs.length, errs.join(' | '))
  },
  'example-pin-reduced-motion': async page => {
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
    await page.goto(base + '/demos/example-pin/1.html', { waitUntil: 'networkidle0' }); await wait(600)
    const seen = await page.evaluate(() => ['.step:nth-of-type(1)', '.step:nth-of-type(3)', '.s3'].map(q => getComputedStyle(document.querySelector(q)).visibility))
    must(seen.join() === 'hidden,visible,visible', `reduced motion shows the end state: step 1, step 3, .s3 = ${seen}`)
  },
  'cheatsheet': async page => {
    const errs = []; page.on('pageerror', e => errs.push(e.message))
    await page.goto(base + '/cheatsheet/', { waitUntil: 'networkidle0' })
    must(!errs.length, errs.join(' | '))
    must((await page.$$('.cs-card')).length >= 15, 'fewer than 15 module cards')
    const link = /^A \/docs\/[a-z-]+#[a-z0-9-]+$/
    const hrefs = await page.$$eval('.cs-line', ls => ls.map(l => l.tagName + ' ' + l.getAttribute('href')))
    must(hrefs.length > 80 && hrefs.every(h => link.test(h)), 'a line is not a docs link: ' + hrefs.find(h => !link.test(h)))
    for (const h of [hrefs[0], hrefs[30], hrefs[60], hrefs.at(-1)].map(h => h.slice(2))) {
      const [path, id] = h.split('#'); await page.goto(base + path, { waitUntil: 'domcontentloaded' })
      must(await page.$('#' + id), `${h}: no such section`)
    }
    await page.goto(base + '/cheatsheet/', { waitUntil: 'networkidle0' })
    await page.type('.cs-filter input', 'pin'); await wait(200)
    const shown = await page.$$eval('.cs-line', ls => ls.filter(l => !l.closest('[hidden]')).map(l => l.closest('.cs-card').dataset.name + ' ' + l.textContent.toLowerCase()))
    must(shown.length && shown.every(t => t.startsWith('Pin ') || t.includes('pin')), 'filter pin shows ' + shown.slice(0, 3))
    must(await page.$eval('.cs-empty', e => e.hidden), 'empty message shown with matches')
    await page.$eval('.cs-filter input', i => { i.value = '' }); await page.type('.cs-filter input', 'zzzz'); await wait(200)
    must(await page.$eval('.cs-empty', e => !e.hidden), 'no message when nothing matches')
    await page.$eval('.cs-filter input', i => { i.value = ''; i.dispatchEvent(new Event('input')) })
    for (let i = 0; i < 40; i++) { await page.keyboard.press('Tab'); if (await page.evaluate(() => document.activeElement.classList.contains('cs-line'))) break }
    must(await page.evaluate(() => document.activeElement.classList.contains('cs-line')), 'Tab never reaches a line')
  },
  'examples-index': async page => {
    await page.goto(base + '/examples/', { waitUntil: 'networkidle0' }); await wait(400)
    must(await page.$('body[data-no-pagefold]') && !(await page.$('#pagefold')), '/examples/ is still a Pagefold page')
    const names = await page.$$eval('.filters button', bs => bs.map(b => b.textContent))
    must(names[0] === 'All' && names.includes('Scroll') && !names.includes('CTA') && !names.includes('Canvas'), 'filters ' + names)
    const cards = await page.$$eval('.ex', cs => cs.map(c => c.getAttribute('href')))
    must(cards.length >= 6 && cards.every(h => /^\/examples\/[a-z-]+\/$/.test(h)), 'cards ' + cards.slice(0, 3))
    for (const slug of ['product-slider', 'pricing', 'launch-hero', 'checkout-done', 'kanban', 'swipe-reviews', 'onboarding-path', 'magnetic-buttons', 'gallery-to-detail'])
      must(cards.includes(`/examples/${slug}/`), `no card for ${slug}`)
    for (const [type, n] of [['scroll', 6], ['physics', 6]]) {
      await page.goto(base + '/examples/?type=' + type, { waitUntil: 'networkidle0' }); await wait(300)
      const shown = await page.$$eval('.ex', cs => cs.filter(c => !c.hidden).length)
      must(shown === n, `?type=${type} shows ${shown}, not ${n}`)
      must(await page.$eval(`.filters button[data-type=${type}]`, b => b.getAttribute('aria-pressed') === 'true'), `?type=${type} is not pressed`)
    }
    // old bookmarks land on the new pages (Netlify reads _site/_redirects)
    const red = await readFile(join(out, '_redirects'), 'utf8')
    for (const o of ['shake-to-reveal', 'drop-it-in', 'pull-to-reveal', 'knock-down-the-tower', 'clear-the-path', 'slingshot'])
      must(red.includes(`/examples/${o}.html /examples/${o}/ 301`), `no redirect for /examples/${o}.html`)
  },
  'examples-all': async page => {
    await page.goto(base + '/examples/', { waitUntil: 'networkidle0' })
    const hrefs = await page.$$eval('.ex', cs => cs.map(c => c.getAttribute('href')))
    for (const still of [false, true]) {
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: still ? 'reduce' : 'no-preference' }])
      for (const h of hrefs) {
        const errs = []; const on = e => errs.push(e.message); page.on('pageerror', on)
        await page.goto(base + h, { waitUntil: 'networkidle0' }); await wait(still ? 300 : 1200)
        const f = await (await page.$('.demo.example iframe')).contentFrame()
        const cta = await f.evaluate(() => { const c = document.querySelectorAll('[data-cta]'), r = c[0]?.getBoundingClientRect()
          return { n: c.length, tag: c[0]?.tagName, text: c[0]?.textContent.trim(), seen: !!r && r.width > 0 && r.height > 0 && getComputedStyle(c[0]).visibility !== 'hidden' } })
        page.off('pageerror', on)
        must(!errs.length, `${h}${still ? ' (reduced)' : ''}: ${errs.join(' | ')}`)
        must(cta.n === 1 && /^(A|BUTTON)$/.test(cta.tag) && cta.text && !/click me|locked/i.test(cta.text), `${h}: CTA ${JSON.stringify(cta)}`)
        if (still || !(await f.$('[data-cta-later]'))) must(cta.seen, `${h}${still ? ' (reduced)' : ''}: the CTA is not visible`)
        // nobody has to play to convert: with reduced motion the first click goes through, otherwise the second at most
        // (data-cta-action: the click is the action itself, like switching to dark mode)
        if (!(await f.$('[data-cta-later]'))) {
          const through = await f.evaluate(n => { const c = document.querySelector('[data-cta]'); if (c.hasAttribute('data-cta-action')) return true
            let ok = false; const spy = e => { ok = !e.defaultPrevented; e.preventDefault() }
            addEventListener('click', spy); for (let i = 0; i < n && !ok; i++) c.click(); removeEventListener('click', spy); return ok }, still ? 1 : 2)
          must(through, `${h}${still ? ' (reduced)' : ''}: clicking the CTA ${still ? 'once' : 'twice'} does not go through`)
        }
        const drag = await f.$('[data-drag-demo]')
        if (drag && !still) {
          // press in the middle of the part of it that is on screen (a track can be wider than the screen)
          // data-drag-demo="<selector>": the drag changes that element's text (a slide counter) instead of moving the element
          const look = e => { const s = e.getAttribute('data-drag-demo'); return s ? e.querySelector(s)?.textContent : getComputedStyle(e).transform }
          const b = await drag.boundingBox(), t0 = await drag.evaluate(look), vp = page.viewport()
          const cx = (Math.max(b.x, 0) + Math.min(b.x + b.width, vp.width)) / 2, cy = (Math.max(b.y, 0) + Math.min(b.y + b.height, vp.height)) / 2
          await page.mouse.move(cx, cy); await page.mouse.down()
          // a slider has to be dragged past a quarter of its width to change slide
          const step = await drag.evaluate(e => e.getAttribute('data-drag-demo') ? 40 : 15)
          for (let i = 1; i <= 8; i++) { await page.mouse.move(cx - i * step, cy); await wait(16) }
          await page.mouse.up(); await wait(400)
          // a slide counter changes when the transition lands: give it up to 2 s
          for (let t = 0; t < 2000 && t0 === await drag.evaluate(look); t += 100) await wait(100)
          must(t0 !== await drag.evaluate(look), `${h}: dragging [data-drag-demo] did not move it`)
        }
      }
    }
  },
  // dentro de /docs Pagefold cambia solo el artículo: sin recargar, la barra marca la página nueva y el texto acaba visible
  'docs-swap-article': async page => {
    await page.goto(base + '/docs/getting-started', { waitUntil: 'networkidle0' }); await wait(800)
    await page.evaluate(() => { window.__same = 1; document.querySelector('.side a[href="/docs/scroll"]').click() }); await wait(2000)
    must(await page.evaluate(() => window.__same), 'going from one docs page to another reloaded the page')
    must(await page.$eval('.doc-h h1', h => h.textContent) === 'Scroll', 'the article did not change to Scroll')
    must(await page.$eval('.side a[aria-current]', a => a.getAttribute('href')) === '/docs/scroll', 'the sidebar does not mark Scroll')
    must((await page.$$('#content')).length === 1, 'the old article stayed in the page')
    for (let i = 0; i < 40; i++) { await page.evaluate(() => scrollBy(0, 600)); await wait(80) }
    await wait(1200)
    const hid = await page.$$eval('.prose > *', es => es.filter(e => +getComputedStyle(e).opacity < 0.5).length)
    must(hid === 0, `${hid} blocks of the article are still hidden after scrolling to the end`)
  },
  // de la home a una feature (Pagefold, pila): la página vieja se va y la nueva queda sin estilos de transición
  'home-stack': async page => {
    await page.goto(base + '/', { waitUntil: 'networkidle0' }); await wait(1200)
    await page.evaluate(() => { window.__same = 1; document.querySelector('a.more[href="features/drag.html"]').click() }); await wait(3500)
    must(await page.evaluate(() => window.__same), 'home → drag reloaded the page')
    const st = await page.evaluate(() => [...document.querySelectorAll('#pagefold')].map(c => [c.dataset.page, c.style.transform, c.style.clipPath, c.className]))
    must(st.length === 1 && st[0][0] === 'drag' && !st[0][1] && !st[0][2] && !/pf-in/.test(st[0][3]), `after the stack: ${JSON.stringify(st)}`)
    must(!(await page.$('.pf-dim')), 'the dark layer of the stack stayed')
  },
  // el logo de la cabecera: quieto; se mueve con el ratón encima y en las transiciones; con movimiento reducido, nunca
  'logo-hover': async page => {
    await page.goto(base + '/docs/tween', { waitUntil: 'networkidle0' }); await wait(500)
    const d = () => page.$eval('#nav .logo svg path', p => p.getAttribute('d'))
    const a = await d(); await wait(600); must(a === await d(), 'the header logo moves on its own')
    await page.hover('#nav .logo'); await wait(600); must(a !== await d(), 'the header logo does not move on hover')
  },
  'logo-still': async page => {
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
    await page.goto(base + '/docs/tween', { waitUntil: 'networkidle0' }); await wait(300)
    const d = () => page.$eval('#nav .logo svg path', p => p.getAttribute('d')), a = await d()
    await page.hover('#nav .logo'); await wait(600); must(a === await d(), 'the header logo moves with reduced motion')
  },
  'logo-transition': async page => {
    await page.goto(base + '/docs/tween', { waitUntil: 'networkidle0' }); await wait(500)
    const a = await page.$eval('#nav .logo svg path', p => p.getAttribute('d'))
    await page.evaluate(() => document.querySelector('.side a[href="/docs/scroll"]').click()); await wait(500)
    must(a !== await page.$eval('#nav .logo svg path', p => p.getAttribute('d')), 'the header logo does not move during the transition')
  },
  // /brand: oculta a buscadores, sin errores, cada descarga existe y "Copy" copia el color
  'brand-page': async page => {
    const errs = []; page.on('pageerror', e => errs.push(e.message))
    await page.browserContext().overridePermissions(base, ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write'])
    await page.goto(base + '/brand/', { waitUntil: 'networkidle0' }); await wait(400)
    must(await page.$eval('meta[name=robots]', m => m.content) === 'noindex, nofollow', '/brand is not noindex')
    const files = await page.$$eval('a[download]', as => [...new Set(as.map(a => a.getAttribute('href')))])
    must(files.length >= 20, `only ${files.length} downloads`)
    for (const f of files) must((await fetch(base + f)).ok, `download ${f} is missing`)
    await page.click('[data-copy="#fff447"]'); await wait(200)
    must(await page.evaluate(() => navigator.clipboard.readText()) === '#fff447', 'Copy does not copy the hex')
    must(!errs.length, errs.join(' | '))
  },
  'product-slider-every-pack': async page => {
    await page.goto(base + '/demos/example-product-slider/1.html', { waitUntil: 'networkidle0' }); await wait(500)
    await page.mouse.move(700, 450)
    for (let i = 0; i < 6; i++) { await page.mouse.wheel({ deltaY: 120 }); await wait(800) }
    const t = await page.$eval('[data-cta]', c => c.textContent)
    must(/\$159/.test(t), `the wheel stops at "${t}", the last pack is $159`)
  },
  'examples-scroll-filter': async page => {
    await page.goto(base + '/examples/', { waitUntil: 'networkidle0' }); await wait(600)
    must(await page.$('.filters button[data-type=scroll]'), 'no Scroll filter on /examples/')
    await page.click('.filters button[data-type=scroll]'); await wait(400)
    const cards = await page.$$eval('.ex', cs => cs.filter(c => !c.hidden).map(c => ({ href: c.getAttribute('href'), np: c.hasAttribute('data-no-pagefold'), tags: c.querySelector('.tags')?.textContent || '' })))
    must(cards.length === 6, `Scroll shows ${cards.length} cards`)
    for (const c of cards) must(/^\/examples\/[a-z-]+\/$/.test(c.href) && c.np, `card ${JSON.stringify(c)}`)
    must(cards.every(c => /Expand|Pin|Reveal|Path|Horizontal|Text/.test(c.tags)), 'a card does not show its category')
    const errs = []; page.on('pageerror', e => errs.push(e.message))
    await page.goto(base + cards[0].href, { waitUntil: 'networkidle0' }); await wait(600)
    must(!errs.length, errs.join(' | '))
  },
  'demo-replay': async page => {
    await page.goto(base + '/docs/tween', { waitUntil: 'networkidle0' })
    await page.$eval('.demo', d => d.scrollIntoView({ block: 'center' })); await wait(1200)
    const n = await page.$eval('.demo iframe', f => new Promise(r => { f.addEventListener('load', () => r(1), { once: true }); f.closest('.demo').querySelector('.replay').click(); setTimeout(() => r(0), 3000) }))
    must(n, 'Replay did not reload the iframe')
  },
  'demo-tabs': async page => {
    await page.goto(base + '/docs/tween', { waitUntil: 'networkidle0' })
    const tabs = await page.$$eval('.demo:first-of-type [role=tab]', t => t.map(e => e.textContent))
    must(JSON.stringify(tabs) === '["HTML","CSS","JS"]', `tabs ${tabs}`)
    await page.focus('.demo [role=tab][aria-selected=true]'); await page.keyboard.press('ArrowRight')
    const [focus, shown] = await page.evaluate(() => { const t = document.activeElement; return [t.textContent, !document.getElementById(t.getAttribute('aria-controls')).hidden] })
    must(focus === 'HTML' && shown, `after ArrowRight focus is ${focus}, panel shown ${shown}`)
  },
  // a same-origin iframe's errors always show in the tab's DevTools; what must hold is that the docs page keeps working
  'demo-errors-stay-inside': async page => {
    await mkdir(join(out, 'demos/_flow'), { recursive: true })
    await writeFile(join(out, 'demos/_flow/err.html'), '<!DOCTYPE html><script>throw new Error("inside")</script>')
    try {
      await page.goto(base + '/docs/tween', { waitUntil: 'networkidle0' })
      await page.evaluate(() => { document.querySelector('.demo iframe').src = '/demos/_flow/err.html' }); await wait(1200)
      must(await page.$eval('.demo iframe', f => f.getAttribute('src')) === '/demos/_flow/err.html', 'test demo did not load')
      await page.click('.demo [role=tab]')
      must(await page.$eval('.demo [role=tab]', t => t.getAttribute('aria-selected')) === 'true', 'tabs stopped working after the demo threw')
      const n = await page.$eval('.demo iframe', f => new Promise(r => { f.addEventListener('load', () => r(1), { once: true }); f.closest('.demo').querySelector('.replay').click(); setTimeout(() => r(0), 3000) }))
      must(n, 'Replay stopped working after the demo threw')
      must(await page.$$eval('.demo', d => d.length) > 1 && await page.evaluate(() => !!document.querySelector('.demo:nth-of-type(2) iframe')), 'the other demos are gone')
    } finally { await rm(join(out, 'demos/_flow'), { recursive: true, force: true }) }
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
