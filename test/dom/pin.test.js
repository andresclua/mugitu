import { test, ok, eq, near, html } from './assert.js'
import { loadRef, frame } from './ref.js'
import { engine } from '/src/index.js'
import { scrollZone } from '/src/scroll.js'
import '/src/pin.js'

const PAGE = '<div style="height:1000px"></div><div class="p" style="height:400px;margin:10px 0;background:red">x</div><div class="n" style="height:3000px"></div>'
const r1 = x => Math.round(x * 10) / 10

// what the page looks like at each scroll position: pinned element, spacer, next element
async function geometry(lib, vars, path, opts = {}) {
  const { ScrollTrigger } = await loadRef()
  const sc = opts.scroller ? document.querySelector(opts.scroller) : null
  const go = async y => { sc ? sc.scrollTop = y : scrollTo(0, y); await frame(); lib === 'ref' ? ScrollTrigger.update() : engine.tick(1 / 60) }
  await go(0)
  const z = lib === 'ref' ? ScrollTrigger.create({ trigger: '.p', pin: true, scroller: opts.scroller, ...vars.ref }) : scrollZone({ el: '.p', pin: true, scroller: opts.scroller, ...vars.mu })
  const p = document.querySelector('.p'), log = [['zone', r1(z.start), r1(z.end)]]
  for (const y of path) {
    await go(y)
    const r = p.getBoundingClientRect(), sp = p.closest('.pin-spacer')
    log.push([y, r1(r.top), r1(r.left), opts.width === false ? 0 : r1(r.width), r1(r.height), r1(document.querySelector('.n').getBoundingClientRect().top),
      sp ? sp.offsetHeight : -1, getComputedStyle(p).position === 'fixed'])
  }
  lib === 'ref' ? z.kill(true) : z.revert()
  return log
}
const sameGeo = (a, b) => {
  const bad = a.findIndex((e, i) => e.some((v, k) => typeof v === 'number' ? Math.abs(v - b[i][k]) > 0.5 : v !== b[i][k]))
  if (bad >= 0) throw new Error(`row ${bad}: ref ${JSON.stringify(a[bad])} · mugitu ${JSON.stringify(b[bad])}`)
}
const PATH = [0, 1010, 1500, 2010, 2500, 1500, 0]
async function compare(stage, markup, vars, path = PATH, opts) {
  html(stage, markup); const ref = await geometry('ref', vars, path, opts)
  html(stage, markup); const mu = await geometry('mu', vars, path, opts)
  sameGeo(ref, mu)
}

test('pin: spacer, fixed and released like the reference', async stage => {
  await compare(stage, PAGE, { ref: { start: 'top top', end: '+=1000' }, mu: { to: '+=1000' } })
})
test('pin: default from and to with a pin', async stage => {
  await compare(stage, PAGE, { ref: {}, mu: {} }, [0, 1010, 1300, 1500])
})
test('pin: pinSpacing false lets the next content move up under it', async stage => {
  await compare(stage, PAGE, { ref: { end: '+=1000', pinSpacing: false }, mu: { to: '+=1000', pinSpacing: false } })
})
test('pin: side margins keep their place (width differs by design, see DIFERENCIAS.md)', async stage => {
  await compare(stage, PAGE.replace('margin:10px 0', 'margin:10px 20px'), { ref: { end: '+=1000' }, mu: { to: '+=1000' } }, PATH, { width: false })
})
test('pin: a full-width element in a centered flex column keeps its width, like the reference', async stage => {
  const page = '<div style="display:flex;flex-direction:column;align-items:center"><div style="height:1000px;width:10px"></div><div class="p" style="height:400px;width:100%;background:red">x</div><div class="n" style="height:3000px;width:10px"></div></div>'
  await compare(stage, page, { ref: { start: 'top top', end: '+=1000' }, mu: { from: { element: 'top', screen: 'top' }, to: '+=1000' } })
})
test('pin: in an inline-flex parent, spacing like the reference', async stage => {
  const page = '<div style="display:inline-flex;flex-direction:column;width:100%"><div style="height:1000px;width:10px"></div><div class="p" style="height:400px;width:300px;background:red">x</div><div class="n" style="height:3000px;width:10px"></div></div>'
  await compare(stage, page, { ref: { start: 'top top', end: '+=1000' }, mu: { from: { element: 'top', screen: 'top' }, to: '+=1000' } })
})
test('pin: inside a scroller it moves with translate', async stage => {
  const M = '<div class="sc" style="height:300px;overflow:auto"><div style="height:600px"></div><div class="p" style="height:100px">x</div><div class="n" style="height:2000px"></div></div>'
  html(stage, M)
  const ref = await geometry('ref', { ref: { end: '+=500' } }, [0, 600, 900, 1500, 900, 0], { scroller: '.sc' })
  html(stage, M)
  const mu = await geometry('mu', { mu: { to: '+=500' } }, [0, 600, 900, 1500, 900, 0], { scroller: '.sc' })
  sameGeo(ref.map(r => r.slice(0, 7)), mu.map(r => r.slice(0, 7)))
})
test('pin: pinReparent moves it to the body while pinned, and back', async stage => {
  html(stage, '<div style="transform:translateX(0)"><div style="height:1000px"></div><div class="p" style="height:400px">x</div><div class="n" style="height:3000px"></div></div>')
  scrollTo(0, 0); await frame(); engine.tick(1 / 60)
  const z = scrollZone({ el: '.p', pin: true, pinReparent: true, to: '+=1000' }), p = document.querySelector('.p')
  scrollTo(0, 1500); await frame(); engine.tick(1 / 60)
  eq(p.parentElement, document.body); near(p.getBoundingClientRect().top, 0, 0.5)
  scrollTo(0, 2500); await frame(); engine.tick(1 / 60)
  eq(p.parentElement.className, 'pin-spacer'); near(p.getBoundingClientRect().top, -500, 0.5)
  z.revert()
})
test('pin: anticipatePin fixes it early when scrolling fast, near where the reference does', async stage => {
  const { ScrollTrigger } = await loadRef()
  for (const step of [60, 120]) {
    const first = async lib => {
      html(stage, PAGE); scrollTo(0, 0); await frame(); lib === 'ref' ? ScrollTrigger.update() : engine.tick(1 / 60)
      const z = lib === 'ref' ? ScrollTrigger.create({ trigger: '.p', pin: true, end: '+=1000', anticipatePin: 1 }) : scrollZone({ el: '.p', pin: true, to: '+=1000', anticipatePin: 1 })
      let y0 = null
      for (let y = 0; y < 1200 && y0 == null; y += step) {
        scrollTo(0, y); await frame(); lib === 'ref' ? ScrollTrigger.update() : engine.tick(1 / 60)
        if (getComputedStyle(document.querySelector('.p')).position === 'fixed') y0 = y
      }
      lib === 'ref' ? z.kill(true) : z.revert()
      return y0
    }
    const r = await first('ref'), m = await first('mu')
    ok(m < 1010 && Math.abs(m - r) <= step, `step ${step}: ref ${r} · mugitu ${m}`)
  }
})
test('pin: inPin measures a zone inside the pin as if it were in place', async stage => {
  const M = '<div style="height:1000px"></div><div class="p" style="height:400px"><div style="height:200px"></div><div class="q" style="height:50px"></div></div><div class="n" style="height:3000px"></div>'
  html(stage, M); scrollTo(0, 0); await frame(); engine.tick(1 / 60)
  const pin = scrollZone({ el: '.p', pin: true, to: '+=1000' })
  const q = scrollZone({ el: '.q', inPin: '.p', from: 'top center' })
  scrollTo(0, 1500); await frame(); engine.tick(1 / 60)
  scrollZone.refresh()
  eq([q.start, q.end].join(), '900,1250')
  eq(getComputedStyle(document.querySelector('.p')).position, 'fixed')
  q.kill(); pin.revert()
})
test('pin: refresh does not scrollTo when the page did not actually shift', async stage => {
  html(stage, PAGE); scrollTo(0, 0); await frame(); engine.tick(1 / 60)
  const z = scrollZone({ el: '.p', pin: true, to: '+=1000' })
  scrollTo(0, 1500); await frame(); engine.tick(1 / 60) // mid-pin: unpinning-and-repinning should land back exactly here
  let calls = 0
  const native = window.scrollTo
  window.scrollTo = (...a) => { calls++; native.apply(window, a) }
  scrollZone.refresh()
  window.scrollTo = native
  eq(calls, 0, 'scrollTo was called on a refresh that did not need to correct the scroll position')
  z.revert()
})

test('pin: refresh holds the page at its height while a pin is briefly undone to remeasure', async stage => {
  html(stage, '<section id="s" style="height:700px"></section><div style="height:2000px"></div>')
  const z = scrollZone({ el: '#s', pin: true, to: '+=1000' })
  scrollTo(0, 1e6); await frame(); engine.tick(1 / 60)
  const before = document.documentElement.scrollHeight
  const pin = z._pin, reset = pin.reset.bind(pin)
  let duringReset = null
  pin.reset = () => { reset(); duringReset = document.documentElement.scrollHeight }
  z.refresh()
  pin.reset = reset
  ok(duringReset >= before, `the page dropped from ${before} to ${duringReset} while the pin was undone to remeasure`)
  z.revert()
})

test('pin: revert in the middle leaves the page as it was', async stage => {
  html(stage, PAGE); scrollTo(0, 0); await frame(); engine.tick(1 / 60)
  // the same nodes and the same inline style (the attribute text may be written again, normalized)
  const snap = () => [...stage.querySelectorAll('*')].map(e => e.tagName + '.' + e.className + '{' + e.style.cssText + '}').join(' ')
  const before = snap()
  const z = scrollZone({ el: '.p', pin: true, to: '+=1000' })
  scrollTo(0, 1500); await frame(); engine.tick(1 / 60)
  z.revert()
  eq(snap(), before)
})
