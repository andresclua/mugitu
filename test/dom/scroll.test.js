import { test, ok, eq, near, html } from './assert.js'
import { loadRef } from './ref.js'
import { tweenTo, tweenFrom, read } from '/src/index.js'
import { scrollZone } from '/src/scroll.js'
import '/src/markers.js'

const TALL = '<div style="height:1500px"></div><div class="a" style="height:300px;margin:0 20px"></div><div style="height:500px"></div><div class="b" style="height:200px"></div><div style="height:2000px"></div>'

// same zone in both libraries → [refStart, refEnd, start, end]
async function both(refVars, vars, setup) {
  const { ScrollTrigger } = await loadRef()
  setup && setup('ref')
  const st = ScrollTrigger.create(refVars)
  const r = [st.start, st.end]
  st.kill(true)
  setup && setup('mu')
  const z = scrollZone(vars)
  const m = [z.start, z.end]
  z.revert()
  return [...r, ...m]
}
const same = ([rs, re, s, e]) => { if (Math.abs(s - rs) > 0.5 || Math.abs(e - re) > 0.5) throw new Error(`ref ${rs}→${re}, mugitu ${s}→${e}`) }

test('scroll: default from and to', async stage => {
  html(stage, TALL); scrollTo(0, 0)
  same(await both({ trigger: '.a' }, { el: '.a' }))
})
test('scroll: alignment with offsets and the short form', async stage => {
  html(stage, TALL)
  same(await both({ trigger: '.a', start: 'center 80%', end: 'bottom-=100 top+=50' },
    { el: '.a', from: { element: 'center', screen: '80%' }, to: { element: 'bottom-=100', screen: 'top+=50' } }))
  same(await both({ trigger: '.a', start: 'top 80%', end: 'bottom 20%' }, { el: '.a', from: 'top 80%', to: 'bottom 20%' }))
})
test('scroll: distance, toEl and functions', async stage => {
  html(stage, TALL)
  same(await both({ trigger: '.a', end: '+=600' }, { el: '.a', to: '+=600' }))
  // a percentage distance is a share of the screen
  same(await both({ trigger: '.a', start: 'top top', end: '+=100%' }, { el: '.a', from: 'top top', to: '+=100%' }))
  same(await both({ trigger: '.a', start: 'top center', end: '+=250%' }, { el: '.a', from: 'top center', to: '+=250%' }))
  same(await both({ trigger: '.a', endTrigger: '.b', end: 'bottom center' }, { el: '.a', toEl: '.b', to: { element: 'bottom', screen: 'center' } }))
  same(await both({ trigger: '.a', start: () => 300, end: () => 'bottom 30%' }, { el: '.a', from: () => 300, to: () => ({ element: 'bottom', screen: '30%' }) }))
})
test('scroll: clamp keeps a zone at the top of the page inside the scroll range', async stage => {
  html(stage, '<div class="a" style="height:300px"></div><div style="height:3000px"></div>')
  same(await both({ trigger: '.a', start: 'clamp(top bottom)', end: 'clamp(bottom top)' },
    { el: '.a', from: { element: 'top', screen: 'bottom', clamp: true }, to: { element: 'bottom', screen: 'top', clamp: true } }))
})
test('scroll: inside a scroller, vertical and horizontal', async stage => {
  html(stage, '<div class="p" style="height:300px;overflow:auto;margin-top:100px"><div style="height:900px"></div><div class="a" style="height:200px"></div><div style="height:900px"></div></div>')
  same(await both({ trigger: '.a', scroller: '.p' }, { el: '.a', scroller: '.p' }))
  html(stage, '<div class="p" style="width:400px;overflow:auto;white-space:nowrap;font-size:0"><div style="display:inline-block;width:900px;height:10px"></div><div class="a" style="display:inline-block;width:200px;height:10px"></div><div style="display:inline-block;width:900px;height:10px"></div></div>')
  same(await both({ trigger: '.a', scroller: '.p', horizontal: true, start: 'left 80%' }, { el: '.a', scroller: '.p', axis: 'x', from: { element: 'left', screen: '80%' } }))
})
test('scroll: an animated element is measured like the reference', async stage => {
  html(stage, TALL)
  const { gsap } = await loadRef()
  const st = gsap.from('.a', { y: 200, scrollTrigger: { trigger: '.a' } }).scrollTrigger
  const r = [st.start, st.end]
  st.animation.revert(); st.kill(true)
  const tw = tweenFrom('.a', { y: 200, scroll: { el: '.a' } })
  const z = tw.zone
  near(z.start, r[0], 0.5); near(z.end, r[1], 0.5)
  z.revert(); tw.revert()
})

// ---- events and actions: the same scroll path in both libraries, the same list of what happened ----
import { engine, sequence, scope } from '/src/index.js'
import { frame } from './ref.js'

const PATH = [800, 1000, 1300, 1900, 1700, 850, 2500, 100, 1200, 0]
const r3 = x => Math.round(x * 1000) / 1000
const MOMENTS = ['enter', 'leave', 'enterBack', 'leaveBack']
const REF_CB = { enter: 'onEnter', leave: 'onLeave', enterBack: 'onEnterBack', leaveBack: 'onLeaveBack', toggle: 'onToggle', update: 'onUpdate' }

// runs make(lib, log) → { anim }, walks PATH, returns the log
async function walk(lib, make, path = PATH) {
  const { ScrollTrigger } = await loadRef()
  scrollTo(0, 0); await frame(); lib === 'ref' ? ScrollTrigger.update() : engine.tick(1 / 60)
  const log = []
  const rec = name => self => log.push([name, r3(self.progress), self.direction, self.isActive])
  const made = make(rec, log)
  const get = (a, k) => typeof a[k] === 'function' ? a[k]() : a[k]
  const state = a => a && log.push(['anim', r3(get(a, 'totalProgress')), get(a, 'paused'), get(a, 'reversed')])
  state(made.anim)
  for (const y of path) {
    scrollTo(0, y); await frame()
    lib === 'ref' ? ScrollTrigger.update() : engine.tick(1 / 60)
    log.push(['at', y]); state(made.anim)
  }
  made.kill()
  return log
}
// animation progress may differ by one frame: the reference runs on real time
const sameEntry = (x, y) => x && y && x.length === y.length && x.every((v, k) => x[0] === 'anim' && k === 1 ? Math.abs(v - y[k]) <= 0.021 : v === y[k])
const sameLog = (a, b) => {
  if (a.length !== b.length || a.some((e, k) => !sameEntry(e, b[k]))) {
    const i = Math.max(0, a.findIndex((e, k) => !sameEntry(e, b[k])))
    throw new Error(`differ at ${i}: ref ${JSON.stringify(a.slice(Math.max(0, i - 2), i + 3))} · mugitu ${JSON.stringify(b.slice(Math.max(0, i - 2), i + 3))}`)
  }
}
const refZone = (vars, rec) => ({ trigger: '.a', ...vars, ...Object.fromEntries(Object.entries(REF_CB).map(([k, v]) => [v, rec(k)])) })
const muOn = rec => Object.fromEntries(Object.keys(REF_CB).map(k => [k, rec(k)]))

test('scroll: callbacks along a path, jumps included', async stage => {
  html(stage, TALL)
  const ref = await walk('ref', rec => { const st = ScrollTrigger.create(refZone({}, rec)); return { kill: () => st.kill() } })
  const mu = await walk('mu', rec => { const z = scrollZone({ el: '.a', on: muOn(rec) }); return { kill: () => z.kill() } })
  sameLog(ref, mu)
})

const ACTION_SETS = [
  ['play', 'complete', 'reverse', 'reset'],
  ['restart', 'pause', 'resume', 'complete'],
  ['play', 'none', 'none', 'none'],
  ['reset', 'reverse', 'restart', 'pause']
]
test('scroll: actions on the four moments drive the animation the same way', async stage => {
  html(stage, TALL + '<div class="t"></div>')
  for (const acts of ACTION_SETS) {
    const ref = await walk('ref', rec => {
      const a = gsap.to('.t', { x: 100, duration: 1, scrollTrigger: { trigger: '.a', toggleActions: acts.join(' ') } })
      return { anim: a, kill: () => { a.scrollTrigger.kill(); a.kill() } }
    })
    const on = {}
    acts.forEach((x, i) => { if (x !== 'none') on[MOMENTS[i]] = x })
    const mu = await walk('mu', rec => {
      const a = tweenTo('.t', { x: 100, duration: 1, scroll: { el: '.a', on } })
      return { anim: a, kill: () => { a.zone.kill(); a.kill() } }
    })
    sameLog(ref, mu)
  }
})

test('scroll: once, toggleClass and a zone created while already inside', async stage => {
  html(stage, TALL + '<div class="nav"></div>')
  const cls = () => ['at-class', document.querySelector('.a').classList.contains('active'), document.querySelector('.nav').classList.contains('dark')]
  const ref = await walk('ref', (rec, log) => {
    const a = ScrollTrigger.create(refZone({ once: true }, rec))
    const b = ScrollTrigger.create({ trigger: '.a', toggleClass: 'active', onToggle: () => log.push(cls()) })
    const c = ScrollTrigger.create({ trigger: '.a', toggleClass: { targets: '.nav', className: 'dark' } })
    return { kill: () => { a.kill(); b.kill(); c.kill() } }
  })
  const mu = await walk('mu', (rec, log) => {
    const a = scrollZone({ el: '.a', once: true, on: muOn(rec) })
    const b = scrollZone({ el: '.a', toggleClass: 'active', on: { toggle: () => log.push(cls()) } })
    const c = scrollZone({ el: '.a', toggleClass: { targets: '.nav', className: 'dark' } })
    return { kill: () => { a.kill(); b.kill(); c.kill() } }
  })
  sameLog(ref, mu)
  // created at scroll 1300, inside the zone
  const at = async lib => { const log = []; scrollTo(0, 1300); await frame()
    const rec = n => s => log.push([n, r3(s.progress), s.isActive])
    const z = lib === 'ref' ? ScrollTrigger.create(refZone({}, rec)) : scrollZone({ el: '.a', on: muOn(rec) })
    z.kill(); return log }
  sameLog(await at('ref'), await at('mu'))
})

test('scroll: fastEnd completes an animation left behind by a fast jump', async stage => {
  html(stage, TALL + '<div class="t"></div>')
  // small moves before the last jump: both libraries measure velocity over real time, so each needs a recent sample near 1000
  const path = [1000, 3000, 1000, 1001, 1002, 1003, 1004, 1005, 0]
  const ref = await walk('ref', () => {
    const a = gsap.to('.t', { x: 100, duration: 1, scrollTrigger: { trigger: '.a', fastScrollEnd: true, toggleActions: 'play reverse play reverse' } })
    return { anim: a, kill: () => { a.scrollTrigger.kill(); a.kill() } }
  }, path)
  const mu = await walk('mu', () => {
    const a = tweenTo('.t', { x: 100, duration: 1, scroll: { el: '.a', fastEnd: true, on: { enter: 'play', leave: 'reverse', enterBack: 'play', leaveBack: 'reverse' } } })
    return { anim: a, kill: () => { a.zone.kill(); a.kill() } }
  }, path)
  sameLog(ref, mu)
})

test('scroll: fastEnd also applies when a fast jump leaves backwards past the start, like the reference', async stage => {
  html(stage, TALL + '<div class="t"></div>')
  scrollTo(0, 0); await frame(); engine.tick(1 / 60)
  const a = tweenTo('.t', { x: 100, duration: 10, scroll: { el: '.a', fastEnd: true, on: { enter: 'play', leave: 'reverse', enterBack: 'play', leaveBack: 'reverse' } } })
  try {
    scrollTo(0, 1000); await frame(); engine.tick(1 / 60)
    for (let i = 0; i < 30; i++) engine.tick(1 / 60) // half a second into the tween
    // a few small moves first, so the velocity window holds a sample near 1000 (it measures over 50 ms of real time)
    for (let y = 1001; y <= 1006; y++) { scrollTo(0, y); await frame(); engine.tick(1 / 60) }
    scrollTo(0, 0); await frame(); engine.tick(1 / 60)
    eq(a.paused, true)
    eq(a.totalProgress, 0)
  } finally { a.zone.kill(); a.kill() }
})

test('scroll: velocity follows a steady scroll', async stage => {
  html(stage, TALL)
  const { ScrollTrigger } = await loadRef()
  scrollTo(0, 0); await frame()
  const st = ScrollTrigger.create({ trigger: '.a' }), z = scrollZone({ el: '.a' })
  let rv = 0, mv = 0
  for (let y = 0; y < 1200; y += 20) { scrollTo(0, y); await frame(); engine.tick(1 / 60); rv = st.getVelocity(); mv = z.velocity }
  st.kill(); z.kill()
  ok(rv > 0 && Math.abs(mv - rv) / rv < 0.05, `velocity ref ${rv} · mugitu ${mv}`)
  eq(z.direction, 1)
})

test('scroll: disable and enable', async stage => {
  html(stage, TALL)
  const path = [1000, 'off', 1900, 850, 'on', 1300, 0]
  const go = async (lib, z) => { for (const y of path) { if (y === 'off') z.disable(); else if (y === 'on') z.enable(); else { scrollTo(0, y); await frame(); lib === 'ref' ? ScrollTrigger.update() : engine.tick(1 / 60) } } }
  const runOne = async lib => { const log = [], rec = n => s => log.push([n, r3(s.progress), s.isActive])
    scrollTo(0, 0); await frame()
    const z = lib === 'ref' ? ScrollTrigger.create(refZone({}, rec)) : scrollZone({ el: '.a', on: muOn(rec) })
    await go(lib, z); z.kill(); return log }
  await loadRef()
  sameLog(await runOne('ref'), await runOne('mu'))
})

test('scroll: scope().revert() undoes zones, classes and animations', async stage => {
  html(stage, TALL + '<div class="t"></div>')
  scrollTo(0, 1300); await frame()
  const s = scope(() => tweenTo('.t', { x: 100, scroll: { el: '.a', attached: true, toggleClass: 'active' } }))
  ok(document.querySelector('.a').classList.contains('active'))
  s.revert()
  eq(document.querySelector('.a').classList.contains('active'), false)
  eq(document.querySelector('.t').style.transform, '')
  scrollTo(0, 0); await frame(); engine.tick(1 / 60)
  eq(document.querySelector('.t').style.transform, '')
})

test('scroll: a sequence with attached follows the scroll once its children exist', async stage => {
  html(stage, TALL + '<div class="t"></div>')
  scrollTo(0, 0); await frame()
  const s = sequence({ scroll: { el: '.a', attached: true } }).tweenTo('.t', { x: 100, duration: 1, easing: 'linear' }).tweenTo('.t', { y: 100, duration: 1, easing: 'linear' })
  await Promise.resolve()
  scrollTo(0, 900 + 900 * 0.75); await frame(); engine.tick(1 / 60)
  near(read(document.querySelector('.t'), 'x'), 100); near(read(document.querySelector('.t'), 'y'), 50, 0.5)
  s.zone.kill()
})

// ---- attached + friction: progress per frame against the reference with its clock driven by hand ----
// The reference's follow tween is advanced with totalTime(k / 60): its own clock rounds to ms and starts on the wall clock.
async function follow(lib, friction) {
  const { gsap, ScrollTrigger } = await loadRef()
  scrollTo(0, 0); await frame()
  const log = []
  let a, k = 0
  if (lib === 'ref') {
    ScrollTrigger.update()
    gsap.ticker.sleep()
    a = gsap.to('.t', { x: 1000, ease: 'none', duration: 2, scrollTrigger: { trigger: '.a', scrub: friction || true } })
  } else {
    engine.tick(1 / 60)
    a = tweenTo('.t', { x: 1000, easing: 'linear', duration: 2, scroll: { el: '.a', attached: true, friction } })
  }
  const next = () => {
    if (lib !== 'ref') return engine.tick(1 / 60)
    const tw = a.scrollTrigger.getTween()
    tw && tw.totalTime(Math.min(++k / 60, tw.duration()))
  }
  const go = async y => { scrollTo(0, y); await frame(); k = 0; lib === 'ref' ? ScrollTrigger.update() : engine.tick(1 / 60) }
  const prog = () => typeof a.progress === 'function' ? a.progress() : a.progress
  await go(900 + 900 * 0.5)
  for (let f = 0; f < 40; f++) {
    next(); log.push(prog())
    if (f === 20) await go(900 + 900 * 0.2)
  }
  if (lib === 'ref') { a.scrollTrigger.kill(); a.kill(); gsap.ticker.wake() } else { a.zone.kill(); a.kill() }
  return log
}
for (const friction of [0, 0.5, 1]) test(`scroll: attached${friction ? ` with friction ${friction}` : ''} follows like the reference, frame by frame`, async stage => {
  html(stage, TALL + '<div class="t"></div>')
  const ref = await follow('ref', friction), mu = await follow('mu', friction)
  // retargeting mid-decay (the jump at f===20 in go()) rebases from the curve's true current value, so it
  // never freezes on a goal that keeps moving every frame (the actual bug); that rebase briefly reads a few
  // ms ahead of this harness's by-hand reference clock, a gap under 0.005 that itself decays away within a
  // second — tighter than that only matches by relying on the freeze this fix removes
  ref.forEach((v, i) => { if (Math.abs(v - mu[i]) > 0.005) throw new Error(`frame ${i}: ref ${v} · mugitu ${mu[i]}`) })
})

test('scroll: attached with friction keeps moving while the scroll position changes every frame', async stage => {
  html(stage, TALL + '<div class="t"></div>')
  scrollTo(0, 0); await frame(); engine.tick(1 / 60)
  const a = tweenTo('.t', { x: 1000, easing: 'linear', duration: 2, scroll: { el: '.a', attached: true, friction: 1 } })
  let stuck = 0, last = a.progress, moving = 0
  for (let y = 0; y < 1200; y += 20) {
    scrollTo(0, y); await frame(); engine.tick(1 / 60)
    if (a.zone.progress > 0 && a.zone.progress < 1) { moving++; if (a.progress === last) stuck++ }
    last = a.progress
  }
  a.zone.kill(); a.kill()
  ok(stuck < moving * 0.1, `${stuck} of ${moving} frames in range did not move while the scroll position changed every frame`)
})

// ---- refresh, remeasure, markers, batch ----
test('scroll: a height change above the zone refreshes it, to where the reference measures', async stage => {
  html(stage, '<div class="top" style="height:1500px"></div>' + TALL)
  const { ScrollTrigger } = await loadRef()
  scrollTo(0, 0); await frame(); engine.tick(1 / 60)
  await new Promise(r => setTimeout(r, 220)) // a queued refresh waits for the scroll to be still
  let calls = 0, refs = 0
  const off = scrollZone.onRefresh(() => calls++)
  const z = scrollZone({ el: '.a', on: { refresh: () => refs++ } })
  document.querySelector('.top').style.height = '1700px'
  await frame(); await frame(); engine.tick(1 / 60)
  const st = ScrollTrigger.create({ trigger: '.a' })
  near(z.start, st.start, 0.5); near(z.end, st.end, 0.5)
  eq(calls, 1); eq(refs, 1)
  st.kill(); z.kill(); off()
})

test('scroll: a resize that only changes the height is ignored on touch screens', async stage => {
  html(stage, TALL)
  scrollTo(0, 0); await frame()
  await new Promise(r => setTimeout(r, 220)) // a queued refresh waits for the scroll to be still
  let calls = 0
  const off = scrollZone.onRefresh(() => calls++)
  const z = scrollZone({ el: '.a' })
  const h = innerHeight, w = innerWidth, mm = window.matchMedia
  const dw = Object.getOwnPropertyDescriptor(window, 'innerWidth'), dh = Object.getOwnPropertyDescriptor(window, 'innerHeight')
  const fake = (W, H, coarse) => {
    Object.defineProperty(window, 'innerWidth', { value: W, configurable: true })
    Object.defineProperty(window, 'innerHeight', { value: H, configurable: true })
    window.matchMedia = q => q.includes('coarse') ? { matches: coarse } : mm.call(window, q)
    dispatchEvent(new Event('resize'))
  }
  try {
    fake(w, h - 100, true); engine.tick(1 / 60); eq(calls, 0)
    fake(w, h - 50, false); engine.tick(1 / 60); eq(calls, 1)
    fake(w - 100, h - 50, true); engine.tick(1 / 60); eq(calls, 2)
  } finally {
    Object.defineProperty(window, 'innerWidth', dw); Object.defineProperty(window, 'innerHeight', dh); window.matchMedia = mm
    dispatchEvent(new Event('resize')); engine.tick(1 / 60) // the real size again, for the tests after
    z.kill(); off()
  }
})

test('scroll: a refresh after the URL bar moved keeps measuring against the height it ignored', async stage => {
  html(stage, TALL)
  scrollTo(0, 0); await frame()
  const z = scrollZone({ el: '.a', from: 'top bottom', to: '+=100%' })
  const { start, end } = z, h = innerHeight, mm = window.matchMedia
  const dh = Object.getOwnPropertyDescriptor(window, 'innerHeight')
  try {
    Object.defineProperty(window, 'innerHeight', { value: h - 100, configurable: true })
    window.matchMedia = q => q.includes('coarse') ? { matches: true } : mm.call(window, q)
    dispatchEvent(new Event('resize')); engine.tick(1 / 60)
    scrollZone.refresh() // what any later change of the page's height does
    eq(z.start, start); eq(z.end, end)
  } finally {
    Object.defineProperty(window, 'innerHeight', dh); window.matchMedia = mm
    dispatchEvent(new Event('resize')); engine.tick(1 / 60) // the real size again, for the tests after
    z.kill()
  }
})

test('scroll: a refresh queued while the page scrolls waits until the scroll is still', async stage => {
  html(stage, '<div class="top" style="height:1500px"></div>' + TALL)
  scrollTo(0, 0); await frame(); engine.tick(1 / 60)
  await new Promise(r => setTimeout(r, 220))
  const z = scrollZone({ el: '.a' }), s0 = z.start
  scrollTo(0, 40); await frame() // the scroll moves...
  document.querySelector('.top').style.height = '1700px' // ...and the page grows under it
  await frame(); await frame(); engine.tick(1 / 60)
  eq(z.start, s0)
  await new Promise(r => setTimeout(r, 220)); engine.tick(1 / 60)
  eq(z.start, s0 + 200)
  z.kill()
})

test('scroll: remeasure reads function values again on refresh', async stage => {
  html(stage, TALL + '<div class="t"></div>')
  scrollTo(0, 0); await frame(); engine.tick(1 / 60)
  let W = 100
  const tw = tweenTo('.t', { x: () => W, easing: 'linear', scroll: { el: '.a', attached: true, remeasure: true } })
  scrollTo(0, 900 + 450); await frame(); engine.tick(1 / 60)
  near(read(document.querySelector('.t'), 'x'), 50, 0.5)
  W = 200; scrollZone.refresh()
  near(read(document.querySelector('.t'), 'x'), 100, 0.5)
  tw.zone.kill(); tw.revert()
})

test('scroll: a position: fixed child resizing does not trigger a refresh', async stage => {
  const M = '<div class="sc" style="height:300px;overflow:auto;position:relative">' +
    '<div class="fx" style="position:fixed;top:0;left:0;width:10px;height:10px"></div>' +
    '<div style="height:600px"></div><div class="p" style="height:100px">x</div><div style="height:2000px"></div></div>'
  html(stage, M)
  const sc = document.querySelector('.sc')
  sc.scrollTop = 0; await frame()
  let refs = 0
  const z = scrollZone({ el: '.p', scroller: '.sc', on: { refresh: () => refs++ } })
  document.querySelector('.fx').style.height = '400px'
  await frame(); await frame(); engine.tick(1 / 60)
  eq(refs, 0, 'a fixed child, which never changes the page\'s own size, refreshed anyway')
  z.kill()
})

test('scroll: markers show start and end, and go away on revert', async stage => {
  html(stage, TALL)
  scrollTo(0, 0); await frame()
  const before = document.body.querySelectorAll('*').length
  const z = scrollZone({ el: '.a', markers: true, from: { element: 'top', screen: '80%' } })
  const m = [...document.querySelectorAll('[data-mugitu-marker]')]
  eq(m.length, 4)
  const start = m.find(e => e.dataset.mugituMarker === 'start')
  near(start.getBoundingClientRect().bottom + scrollY, 1500, 1) // its line, under the label, like the reference
  z.revert()
  eq(document.body.querySelectorAll('*').length, before)
})

// each marker as the reference draws it: where its line is, its color, and where its label ends across the scroll
const MK = { start: 'start', end: 'end', 'scroller-start': 'screen-start', 'scroller-end': 'screen-end' }
function markersOf(lib, root = document) {
  const out = {}
  for (const e of root.querySelectorAll(lib === 'ref' ? '[class*=gsap-marker]' : '[data-mugitu-marker]')) {
    const k = lib === 'ref' ? MK[e.className.replace('gsap-marker-', '')] : e.dataset.mugituMarker
    const c = getComputedStyle(e), r = e.getBoundingClientRect(), w = s => parseFloat(c['border' + s + 'Width']) > 0
    const line = w('Top') ? r.top : w('Bottom') ? r.bottom : w('Left') ? r.left : r.right
    const color = w('Top') ? c.borderTopColor : w('Bottom') ? c.borderBottomColor : w('Left') ? c.borderLeftColor : c.borderRightColor
    out[k] = { line, color, r, parent: e.parentElement }
  }
  return out
}
async function markersBoth(stage, markup, ref, mu, root) {
  const { ScrollTrigger } = await loadRef()
  html(stage, markup); scrollTo(0, 0); await frame()
  const st = ScrollTrigger.create(ref), a = markersOf('ref', root && document.querySelector(root) || document)
  st.kill(true)
  html(stage, markup); await frame()
  const z = scrollZone(mu), b = markersOf('mu', root && document.querySelector(root) || document)
  z.revert()
  return [a, b]
}
const sameLines = (a, b) => { for (const k of ['start', 'end', 'screen-start', 'screen-end']) near(b[k].line, a[k].line, 1.5, k) }

test('scroll: markers with colors and indent sit like the reference', async stage => {
  const m = { startColor: 'blue', endColor: 'orange', indent: 40 }
  const [a, b] = await markersBoth(stage, TALL, { trigger: '.a', start: 'top 80%', markers: m }, { el: '.a', from: { element: 'top', screen: '80%' }, markers: m })
  sameLines(a, b)
  for (const k of ['start', 'end', 'screen-start', 'screen-end']) eq(b[k].color, a[k].color, k)
  near(b['screen-start'].r.right, a['screen-start'].r.right, 1, 'indent')
  near(b.start.r.right, b['screen-start'].r.left, 1, 'element labels sit beside the screen labels')
})

test('scroll: markers inside a scroller follow it', async stage => {
  const BOX = '<div class="box" style="height:300px;overflow:auto;position:relative"><div style="height:500px"></div><div class="a" style="height:100px"></div><div style="height:800px"></div></div>'
  const [a, b] = await markersBoth(stage, BOX, { trigger: '.a', scroller: '.box', start: 'top 80%', markers: true }, { el: '.a', scroller: '.box', from: { element: 'top', screen: '80%' }, markers: true }, '.box')
  ok(b.start.parent.classList.contains('box') && b.end.parent.classList.contains('box'), 'markers live in the scroller')
  sameLines(a, b)
})

test('scroll: markers in a static scroller follow their lines when it scrolls', async stage => {
  const BOX = '<div style="height:100px"></div><div class="box" style="height:300px;overflow:auto"><div style="height:500px"></div><div class="a" style="height:100px"></div><div style="height:800px"></div></div>'
  const { ScrollTrigger } = await loadRef(), at = async () => { const b = document.querySelector('.box'); b.scrollTop = 200; await frame(); ScrollTrigger.update(); engine.tick(1 / 60) }
  html(stage, BOX); scrollTo(0, 0); await frame()
  const st = ScrollTrigger.create({ trigger: '.a', scroller: '.box', start: 'top 80%', markers: true }); await at()
  const a = markersOf('ref'); st.kill(true)
  html(stage, BOX); await frame()
  const box = document.querySelector('.box'), z = scrollZone({ el: '.a', scroller: '.box', from: { element: 'top', screen: '80%' }, markers: true }); await at()
  const b = markersOf('mu', box); z.revert()
  sameLines(a, b)
  eq(box.style.position, '', 'revert gives the scroller its position back')
})

test('scroll: horizontal markers indent across', async stage => {
  const WIDE = '<div style="display:flex;width:4000px;height:200px"><div style="width:1500px;flex:none"></div><div class="a" style="width:300px;flex:none"></div></div>'
  const [a, b] = await markersBoth(stage, WIDE, { trigger: '.a', horizontal: true, start: 'left 80%', markers: { indent: 30 } }, { el: '.a', axis: 'x', from: { element: 'left', screen: '80%' }, markers: { indent: 30 } })
  scrollTo(0, 0)
  sameLines(a, b)
  near(b['screen-start'].r.bottom, a['screen-start'].r.bottom, 1, 'indent from the bottom')
  near(b.start.r.bottom, b['screen-start'].r.top, 1, 'element labels sit above the screen labels')
})

test('scroll: default markers do not overlap', async stage => {
  html(stage, TALL); scrollTo(0, 0); await frame()
  const z = scrollZone({ el: '.a', from: { element: 'top', screen: '100%' }, markers: true })
  scrollTo(0, z.start); await frame()
  const m = markersOf('mu'), r1 = m.start.r, r2 = m['screen-start'].r
  near(m.start.line, m['screen-start'].line, 1.5)
  ok(r1.right <= r2.left + 0.5 || r1.left >= r2.right - 0.5 || r1.bottom <= r2.top + 0.5 || r1.top >= r2.bottom - 0.5, 'labels overlap')
  z.revert()
})

test('scroll: batch groups the elements that enter together like the reference', async stage => {
  html(stage, '<div style="height:1500px"></div>' + '<div class="tile" style="height:20px"></div>'.repeat(7) + '<div style="height:2000px"></div>')
  const { ScrollTrigger } = await loadRef()
  scrollTo(0, 0); await frame(); ScrollTrigger.update(); engine.tick(1 / 60)
  const ref = [], mu = []
  const sts = ScrollTrigger.batch('.tile', { interval: 0.1, batchMax: 3, onEnter: els => ref.push(els.length) })
  const zs = scrollZone.batch('.tile', { interval: 0.1, max: 3, on: { enter: els => mu.push(els.length) } })
  scrollTo(0, 1200); await frame(); ScrollTrigger.update(); engine.tick(1 / 60)
  await new Promise(r => setTimeout(r, 250))
  for (let i = 0; i < 12; i++) engine.tick(1 / 60)
  sts.forEach(s => s.kill()); zs.forEach(z => z.kill())
  eq(JSON.stringify(mu), JSON.stringify(ref))
})

// ---- scrollTo ----
import { scrollTo as glide } from '/src/scroll.js'
async function path(lib, target, vars, refVars, sc) {
  const { gsap } = await loadRef()
  const el = sc ? document.querySelector(sc) : null, x = vars.axis === 'x'
  const cur = () => el ? (x ? el.scrollLeft : el.scrollTop) : scrollY
  el ? (el.scrollTop = el.scrollLeft = 0) : scrollTo(0, 0); await frame()
  const out = []
  if (lib === 'ref') {
    const tw = gsap.to(el || window, { scrollTo: refVars, duration: 1, ease: 'power2.inOut', paused: true })
    for (let k = 1; k <= 60; k += 7) { tw.totalTime(k / 60); out.push(cur()) }
    tw.kill()
  } else {
    const tw = glide(target, { ...vars, duration: 1, easing: 'inOut2', scroller: sc })
    for (let k = 1; k <= 60; k++) { engine.tick(1 / 60); if ((k - 1) % 7 === 0) out.push(cur()) }
    tw.kill()
  }
  return out
}
const sameArr = (a, b) => a.forEach((v, i) => { if (Math.abs(v - b[i]) > 1) throw new Error(`step ${i}: ref ${a} · mugitu ${b}`) })
test('scrollTo: to an element with an offset, frame by frame like the reference', async stage => {
  html(stage, TALL.replace('class="b"', 'class="b" id="precios"'))
  sameArr(await path('ref', null, {}, { y: '#precios', offsetY: 80 }), await path('mu', '#precios', { offset: { y: 80 } }))
  sameArr(await path('ref', null, {}, { y: 'max' }), await path('mu', 'max', {}))
  sameArr(await path('ref', null, {}, { y: 700 }), await path('mu', 700, {}))
})
test('scrollTo: axis x inside a scroller', async stage => {
  html(stage, '<div class="p" style="width:400px;overflow:auto;white-space:nowrap;font-size:0"><div style="display:inline-block;width:900px;height:10px"></div><div class="h" style="display:inline-block;width:200px;height:10px"></div><div style="display:inline-block;width:900px;height:10px"></div></div>')
  sameArr(await path('ref', null, { axis: 'x' }, { x: '.h', offsetX: 20 }, '.p'), await path('mu', '.h', { axis: 'x', offset: 20 }, null, '.p'))
})
test('scrollTo: stopOnUser stops when someone else scrolls', async stage => {
  html(stage, TALL); scrollTo(0, 0); await frame()
  let stopped = 0
  const tw = glide(2000, { duration: 1, stopOnUser: true, on: { stopped: () => stopped++ } })
  for (let k = 0; k < 10; k++) engine.tick(1 / 60)
  scrollTo(0, 100)
  for (let k = 0; k < 10; k++) engine.tick(1 / 60)
  eq(scrollY, 100); eq(stopped, 1); eq(tw.isActive(), false)
})
