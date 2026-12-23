// Phase 2 final review: each test reproduces one finding.
import { test, ok, eq, near, html } from './assert.js'
import { frame } from './ref.js'
import { engine, tweenTo, sequence } from '/src/index.js'
import { scrollZone, scrollTo as glide } from '/src/scroll.js'
import '/src/pin.js'
import '/src/snap.js'

const go = async (y, sc) => { sc ? sc.scrollTop = y : scrollTo(0, y); await frame(); engine.tick(1 / 60) }
const PAGE = '<div style="height:1000px"></div><div class="p" style="height:400px">x</div><div class="n" style="height:3000px"></div>'

test('review: killing or reverting a tween with scroll kills its zone and its pin', async stage => {
  for (const how of ['kill', 'revert']) {
    html(stage, PAGE); await go(0)
    const tw = tweenTo('.p', { x: 100, scroll: { el: '.p', pin: true, to: '+=1000' } })
    ok(tw.zone, 'tween.zone is public')
    await go(1500)
    tw[how]()
    const p = document.querySelector('.p')
    eq(getComputedStyle(p).position, 'static'); eq(p.closest('.pin-spacer'), null)
    await go(0); await go(1500); engine.tick(0.5)
    eq(tw.isActive(), false)
  }
})

test('review: inPin keeps the spacer of the pin it sits in', async stage => {
  html(stage, '<div style="height:1000px"></div><div class="p" style="height:400px"><div class="q" style="height:50px"></div></div><div style="height:3000px"></div>'); await go(0)
  const pin = scrollZone({ el: '.p', pin: true, to: '+=1000' }), sp = document.querySelector('.pin-spacer')
  const q = scrollZone({ el: '.q', inPin: '.p' })
  eq(sp.offsetHeight, 1400)
  await go(1500); scrollZone.refresh()
  eq(sp.offsetHeight, 1400)
  q.kill(); pin.revert()
})

test('review: a refresh near the end of a pin keeps the scroll position', async stage => {
  html(stage, '<div style="height:600px"></div><div class="p" style="height:600px">x</div><div style="height:300px"></div>'); await go(0)
  const z = scrollZone({ el: '.p', pin: true, to: '+=2000' })
  scrollTo(0, 2500); await frame(); await frame(); engine.tick(1 / 60)
  eq(scrollY, 2500) // an automatic refresh (the spacer resized the page) already ran here
  scrollZone.refresh()
  await frame(); await frame()
  eq(scrollY, 2500)
  z.revert()
})

test('review: content that grows inside a scroller, or under a 100%-high body, refreshes', async stage => {
  html(stage, '<div class="sc" style="height:300px;overflow:auto"><div class="g" style="height:400px"></div><div class="a" style="height:100px"></div><div style="height:2000px"></div></div>')
  const sc = document.querySelector('.sc'); await go(0, sc)
  await new Promise(r => setTimeout(r, 220)) // a queued refresh waits for the scroll to be still
  const z = scrollZone({ el: '.a', scroller: sc })
  const s0 = z.start
  document.querySelector('.g').style.height = '700px'
  await frame(); await frame(); engine.tick(1 / 60)
  eq(z.start, s0 + 300)
  z.kill()
  const de = document.documentElement, b = document.body
  de.style.height = b.style.height = '100%'
  try {
    html(stage, '<div class="g" style="height:1000px"></div><div class="a" style="height:100px"></div><div style="height:2000px"></div>'); await go(0)
    await new Promise(r => setTimeout(r, 220)) // a queued refresh waits for the scroll to be still
    const w = scrollZone({ el: '.a' }), w0 = w.start
    document.querySelector('.g').style.height = '1300px'
    await frame(); await frame(); engine.tick(1 / 60)
    eq(w.start, w0 + 300)
    w.kill()
  } finally { de.style.height = b.style.height = '' }
})

test('review: a function returning a distance works; a zone without el throws a clear error and leaves nothing behind', async stage => {
  html(stage, PAGE); await go(0)
  const z = scrollZone({ el: '.p', from: 'top top', to: () => '+=' + 500 })
  eq(z.end - z.start, 500)
  z.kill()
  let msg = ''
  try { tweenTo('.p', { x: 1, scroll: { from: 'top center' } }) } catch (e) { msg = e.message }
  ok(/el/.test(msg), msg)
  let calls = 0; const off = scrollZone.onRefresh(() => calls++)
  scrollZone.refresh(); eq(calls, 1); off()
})

test('review: with scroll-behavior: smooth, scrollTo with stopOnUser still arrives', async stage => {
  html(stage, PAGE); await go(0)
  document.documentElement.style.scrollBehavior = 'smooth'
  try {
    let stopped = 0
    glide(2000, { duration: 0.5, stopOnUser: true, on: { stopped: () => stopped++ } })
    for (let k = 0; k < 40; k++) { engine.tick(1 / 60); await frame() }
    eq(stopped, 0); eq(scrollY, 2000)
  } finally { document.documentElement.style.scrollBehavior = '' }
})

test('review: disable one zone, kill the other, enable the first: it still follows the scroll', async stage => {
  // its own scroller, so no other zone keeps the scroller's state alive
  html(stage, '<div class="sc" style="height:300px;overflow:auto"><div style="height:1000px"></div><div class="p" style="height:300px"></div><div style="height:3000px"></div></div>')
  const sc = document.querySelector('.sc'); await go(0, sc)
  const a = scrollZone({ el: '.p', scroller: sc }), b = scrollZone({ el: '.p', scroller: sc })
  a.disable(); b.kill(); a.enable()
  await go(1000, sc)
  ok(a.progress === 0.5, `progress ${a.progress}`)
  a.kill()
})

test('review: a zone killed by an earlier zone in the same frame does nothing; disable stops snap', async stage => {
  html(stage, PAGE); await go(0)
  let fired = 0
  const z2 = scrollZone({ el: '.p', on: { enter: () => fired++ } })
  const z1 = scrollZone({ el: '.p', on: { enter: () => {} } })
  // z1 is created after z2 but runs first scrolling up; make z1 kill z2 on the way down instead
  z1.kill()
  const k = scrollZone({ el: '.p', from: 'top bottom+=50', on: { enter: () => z2.kill() } })
  // k must run before z2: put it first in the list
  k._s.zones = [k, ...k._s.zones.filter(z => z !== k)]
  await go(700)
  eq(fired, 0)
  k.kill()
  html(stage, '<div style="height:1000px"></div><div class="a" style="height:1600px"></div><div style="height:3000px"></div>'); await go(1100)
  const s = scrollZone({ el: '.a', from: 'top top', to: '+=1000', snap: 0.5 })
  await go(1200); s.disable()
  for (let i = 0; i < 60; i++) { engine.tick(1 / 60); await frame() }
  eq(scrollY, 1200)
  s.kill()
})
