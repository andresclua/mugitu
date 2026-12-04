import { test, ok, eq, near, html } from './assert.js'
import { loadRef } from './ref.js'
import { tweenTo, tweenFrom } from '/src/index.js'
import { scrollZone } from '/src/scroll.js'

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
  const z = tw._zone
  near(z.start, r[0], 0.5); near(z.end, r[1], 0.5)
  z.revert(); tw.revert()
})
