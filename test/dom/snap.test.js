import { test, ok, eq, near, html } from './assert.js'
import { loadRef, frame } from './ref.js'
import { engine, sequence, scope } from '/src/index.js'
import { scrollZone } from '/src/scroll.js'
import '/src/snap.js'

const PAGE = '<div style="height:1000px"></div><div class="a" style="height:1600px"></div><div style="height:3000px"></div>'
const ticks = n => { for (let i = 0; i < n; i++) engine.tick(1 / 60) }

// scroll by 10 px a frame from `from` to `to`, stop, wait; where does it land?
async function land(lib, snap, from, to, labels, settle) {
  const { gsap, ScrollTrigger } = await loadRef()
  scrollTo(0, from); await frame(); await frame(); lib === 'ref' ? ScrollTrigger.update() : ticks(1)
  let z, tl
  if (lib === 'ref') {
    tl = labels && gsap.timeline().addLabel('a', 0).addLabel('b', 1).addLabel('c', 3).to({}, { duration: 4 })
    z = ScrollTrigger.create({ trigger: '.a', start: 'top top', end: '+=1000', snap: snap.ref, animation: tl })
  } else {
    tl = labels && sequence({ scroll: { el: '.a', from: 'top top', to: '+=1000', snap: snap.mu, attached: true } }).label('a', 0).label('b', 1).label('c', 3).tweenTo({}, { x: 1, duration: 1 }, 3)
    z = labels ? tl.zone : scrollZone({ el: '.a', from: 'top top', to: '+=1000', snap: snap.mu })
  }
  // settle: wait past the reference's 0.5 s after a refresh, when its snap starts following the scroll's direction
  if (settle) lib === 'ref' ? await new Promise(r => setTimeout(r, 700)) : ticks(42)
  const dir = to > from ? 1 : -1
  for (let y = from; dir * (to - y) > 0; y += dir * 10) { scrollTo(0, y); await frame(); lib !== 'ref' && ticks(1) }
  scrollTo(0, to); await frame()
  if (lib === 'ref') await new Promise(r => setTimeout(r, 2600))
  else for (let i = 0; i < 200; i++) { ticks(1); await frame() }
  const y = scrollY
  z.kill(); tl && tl.kill()
  return y
}
const CASES = [
  ['step, scrolling down', { ref: 0.25, mu: 0.25 }, 1100, 1300],
  ['step, scrolling up', { ref: 0.25, mu: 0.25 }, 1600, 1300],
  ['array', { ref: [0, 0.5, 1], mu: [0, 0.5, 1] }, 1900, 1700],
  ['array, scrolling up a little', { ref: [0, 0.5, 1], mu: [0, 0.5, 1] }, 1600, 1420],
  ['array, scrolling down a little', { ref: [0, 0.5, 1], mu: [0, 0.5, 1] }, 1100, 1120],
  ['array, scrolling down past the middle', { ref: [0, 0.5, 1], mu: [0, 0.5, 1] }, 1100, 1300],
  // directional: past the first 0.5 s both go to the next point the way the scroll went
  ['directional array, scrolling down a little', { ref: [0, 0.25, 0.5, 0.75, 1], mu: [0, 0.25, 0.5, 0.75, 1] }, 1250, 1330, false, true],
  ['directional array, scrolling up a little', { ref: [0, 0.5, 1], mu: [0, 0.5, 1] }, 1600, 1420, false, true],
  ['directional step, scrolling down a little', { ref: 0.25, mu: 0.25 }, 1250, 1330, false, true],
  ['directional off', { ref: { snapTo: [0, 0.5, 1], directional: false }, mu: { to: [0, 0.5, 1], directional: false } }, 1600, 1420, false, true],
  ['labelsDirectional', { ref: 'labelsDirectional', mu: 'labelsDirectional' }, 1300, 1350, true, true],
  ['labels stay nearest', { ref: 'labels', mu: 'labels' }, 1300, 1350, true, true],
  ['array, nearest point', { ref: { snapTo: [0, 0.5, 1], directional: false }, mu: { to: [0, 0.5, 1], directional: false } }, 1600, 1300],
  ['step, nearest point', { ref: { snapTo: 0.25, directional: false }, mu: { to: 0.25, directional: false } }, 1600, 1300],
  ['function, scrolling up', { ref: v => Math.round(v * 10) / 10, mu: v => Math.round(v * 10) / 10 }, 1600, 1330],
  ['function', { ref: v => Math.round(v * 10) / 10, mu: v => Math.round(v * 10) / 10 }, 1100, 1330],
  ['labels, a tie', { ref: 'labels', mu: 'labels' }, 1700, 1500, true],
  ['object', { ref: { snapTo: 0.5, duration: { min: 0.2, max: 0.6 }, delay: 0.3, ease: 'power1.inOut' }, mu: { to: 0.5, duration: { min: 0.2, max: 0.6 }, delay: 0.3, easing: 'inOut1' } }, 1100, 1150]
]
for (const [name, snap, from, to, labels, settle] of CASES) test(`snap: ${name} lands where the reference does`, async stage => {
  html(stage, PAGE)
  const r = await land('ref', snap, from, to, labels, settle)
  html(stage, PAGE)
  const m = await land('mu', snap, from, to, labels, settle)
  near(m, r, 1)
})

test('snap: waits for the delay, takes the max duration at rest, and stays off outside the zone', async stage => {
  html(stage, PAGE); scrollTo(0, 1100); await frame(); ticks(1)
  const z = scrollZone({ el: '.a', from: 'top top', to: '+=1000', snap: { to: 0.5, delay: 0.3, duration: { min: 0.2, max: 0.6 } } })
  scrollTo(0, 1300); await frame(); ticks(1)
  for (let i = 0; i < 15; i++) { ticks(1); await frame() } // 0.25 s
  eq(scrollY, 1300)
  for (let i = 0; i < 8; i++) { ticks(1); await frame() } // past 0.3 s: moving
  ok(scrollY > 1300 && scrollY < 1500, `moving: ${scrollY}`)
  for (let i = 0; i < 40; i++) { ticks(1); await frame() } // 0.6 s more: there
  eq(scrollY, 1500)
  scrollTo(0, 600); await frame(); ticks(1)
  for (let i = 0; i < 60; i++) { ticks(1); await frame() }
  eq(scrollY, 600)
  z.kill()
})

test('snap: a wait killed from outside (a scope reverted while it ran) is armed again on the next move', async stage => {
  html(stage, PAGE); scrollTo(0, 1100); await frame(); ticks(1)
  const z = scrollZone({ el: '.a', from: 'top top', to: '+=1000', snap: { to: 0.5, delay: 0.1, duration: 0.2 } })
  scrollTo(0, 1300); await frame()
  const s = scope()
  s.add(() => ticks(1)) // the frame that reads the move runs inside the scope: the snap's wait is collected there
  s.revert()
  scrollTo(0, 1320); await frame(); ticks(1)
  for (let i = 0; i < 40; i++) { ticks(1); await frame() }
  eq(scrollY, 1500)
  z.kill()
})
