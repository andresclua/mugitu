// Phase 2 deferred minors, each measured on the reference first. Where the reference does the same
// (refresh listener, batch after kill, two scrollTo, scrollers in turn) the test pins that parity.
import { test, ok, eq, near, html } from './assert.js'
import { loadRef, frame } from './ref.js'
import { engine, scope } from '/src/index.js'
import { _stats } from '/src/engine.js'
import { scrollZone, scrollTo as glide } from '/src/scroll.js'
import '/src/pin.js'
import '/src/snap.js'

// real frames for the reference, ticks for mugitu (manual engine in tests)
const pass = async s => { for (let i = 0; i < s * 60; i++) { await frame(); engine.tick(1 / 60) } }
const PAGE = '<div style="height:1000px"></div><div class="p" style="height:400px">x</div><div style="height:3000px"></div>'
const go = async y => { scrollTo(0, y); await pass(2 / 60) }

test('parity: a refresh listener survives the scope it was added in (as the reference)', async () => {
  const { gsap, ScrollTrigger } = await loadRef()
  let ref = 0, mu = 0
  gsap.context(() => ScrollTrigger.addEventListener('refresh', () => ref++)).revert()
  ScrollTrigger.refresh()
  scope(() => scrollZone.onRefresh(() => mu++)).revert()
  scrollZone.refresh()
  eq(mu, ref)
})

test('parity: a batch still hands over what entered before its zones were reverted (as the reference)', async stage => {
  const { ScrollTrigger } = await loadRef()
  const items = '<div style="height:1000px"></div>' + '<div class="i" style="height:50px"></div>'.repeat(4) + '<div style="height:3000px"></div>'
  const run = async lib => {
    html(stage, items); await go(0)
    let n = 0
    const zs = lib === 'ref' ? ScrollTrigger.batch('.i', { interval: 0.2, onEnter: () => n++ }) : scrollZone.batch('.i', { interval: 0.2, on: { enter: () => n++ } })
    await go(800)
    zs.forEach(z => lib === 'ref' ? z.kill() : z.revert())
    await pass(0.4)
    await go(0)
    return n
  }
  eq(await run('mu'), await run('ref'))
})

test('parity: a second scrollTo writes last each frame; the first stays active (as the reference)', async stage => {
  const { gsap } = await loadRef()
  const run = async lib => {
    html(stage, PAGE); await go(0)
    const a = lib === 'ref' ? gsap.to(window, { scrollTo: 2000, duration: 0.5 }) : glide(2000, { duration: 0.5 })
    await pass(1 / 60)
    lib === 'ref' ? gsap.to(window, { scrollTo: 300, duration: 0.5 }) : glide(300, { duration: 0.5 })
    const ys = []
    for (let i = 0; i < 18; i++) { await pass(1 / 60); ys.push(scrollY) }
    const mid = a.isActive()
    await pass(0.6)
    return [scrollY, mid]
  }
  const ref = await run('ref'), mu = await run('mu')
  eq(JSON.stringify(mu), JSON.stringify(ref))
  await go(0)
})

test('minor: reverting a pin keeps inline style written after it was made', async stage => {
  const { ScrollTrigger } = await loadRef()
  const run = lib => {
    html(stage, PAGE)
    const el = document.querySelector('.p')
    el.style.marginTop = '7px'
    const z = lib === 'ref' ? ScrollTrigger.create({ trigger: el, pin: true, end: '+=500' }) : scrollZone({ el, pin: true, to: '+=500' })
    el.style.opacity = '0.5'
    lib === 'ref' ? z.revert() : z.revert()
    return [el.style.opacity, el.style.marginTop, el.style.position]
  }
  await go(0)
  eq(JSON.stringify(run('mu')), JSON.stringify(run('ref')))
})

test('parity: zones on two scrollers update in turn within a frame (as the reference)', async stage => {
  const { ScrollTrigger } = await loadRef()
  const box = '<div class="sc" style="height:300px;overflow:auto"><div style="height:400px"></div><div class="p" style="height:300px"></div><div style="height:2000px"></div></div>'
  const run = async lib => {
    html(stage, box + box)
    const [a, b] = document.querySelectorAll('.sc'), log = []
    const mk = (sc, other) => lib === 'ref'
      ? ScrollTrigger.create({ trigger: sc.querySelector('.p'), scroller: sc, onUpdate: () => log.push(Math.round(zs[other].progress * 1000)) })
      : scrollZone({ el: sc.querySelector('.p'), scroller: sc, on: { update: () => log.push(Math.round(zs[other].progress * 1000)) } })
    const zs = []
    zs[0] = mk(a, 1); zs[1] = mk(b, 0)
    await pass(1 / 60)
    a.scrollTop = b.scrollTop = 400; await pass(2 / 60)
    zs.forEach(z => z.kill())
    return log.sort((x, y) => x - y)
  }
  const ref = await run('ref'), mu = await run('mu')
  eq(JSON.stringify(mu), JSON.stringify(ref))
})

test('minor: snap keeps one wait while the scroll moves', async stage => {
  html(stage, PAGE); await go(1000)
  const z = scrollZone({ el: '.p', from: 'top top', to: '+=1000', snap: 0.5 })
  const n0 = _stats().roots
  for (let i = 0; i < 20; i++) z._snap.moved(1000 + i)
  ok(_stats().roots - n0 <= 1, `roots +${_stats().roots - n0}`)
  z.kill()
  engine.tick(1 / 60)
})
