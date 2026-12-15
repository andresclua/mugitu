import { test, ok, eq, near, html, run } from './assert.js'
import { tweenTo, tweenFrom, tweenFromTo, sequence, set, read, scope, setter, follow, engine } from '/src/index.js'
import { loadRef } from './ref.js'
import { dom } from '/src/dom.js'

const lin = { duration: 1, easing: 'linear' }
const matrix = el => new DOMMatrix(getComputedStyle(el).transform)

test('x and rotate compose into one transform', stage => {
  const el = html(stage, '<div style="width:10px;height:10px"></div>')
  tweenTo(el, { x: 100, rotate: 90, ...lin })
  engine.tick(0.5)
  near(read(el, 'x'), 50)
  const m = matrix(el), r = Math.PI / 4
  near(m.e, 50); near(m.a, Math.cos(r)); near(m.b, Math.sin(r))
})

test('one transform write per tick with two tweens on one element', stage => {
  const el = html(stage, '<div></div>')
  tweenTo(el, { x: 100, ...lin }); tweenTo(el, { y: 100, ...lin })
  const mo = new MutationObserver(() => {}); mo.observe(el, { attributes: true })
  engine.tick(0.1)
  eq(mo.takeRecords().length, 1)
  mo.disconnect()
})

test('an existing CSS transform is read and kept', stage => {
  const el = html(stage, '<div style="transform: translateX(20px) rotate(10deg)"></div>')
  near(read(el, 'x'), 20); near(read(el, 'rotate'), 10)
  tweenTo(el, { y: 10, ...lin }); run(1)
  const m = matrix(el)
  near(m.e, 20); near(m.f, 10); near(Math.atan2(m.b, m.a) * 180 / Math.PI, 10)
})

test('autoAlpha toggles visibility', stage => {
  const el = html(stage, '<div></div>')
  set(el, { autoAlpha: 0 }); eq(el.style.opacity, '0'); eq(el.style.visibility, 'hidden')
  set(el, { autoAlpha: 1 }); eq(el.style.visibility, 'inherit')
})

test('colors interpolate', stage => {
  const el = html(stage, '<div style="background-color:#000"></div>')
  tweenTo(el, { backgroundColor: '#fff', ...lin }); engine.tick(0.5)
  eq(getComputedStyle(el).backgroundColor, 'rgb(128, 128, 128)')
})

test('units convert: px to %', stage => {
  const box = html(stage, '<div style="width:400px"><div style="width:100px;height:5px"></div></div>').firstElementChild
  tweenTo(box, { width: '50%', ...lin }); engine.tick(0.5)
  near(box.getBoundingClientRect().width, 150)
})

test('units convert: em, rem, vw, vh', stage => {
  const box = html(stage, '<div style="font-size:20px"><div style="width:0px;height:0px;margin-left:0px;margin-top:0px"></div></div>').firstElementChild
  tweenTo(box, { width: '10em', height: '10rem', marginLeft: '10vw', marginTop: '10vh', ...lin }); run(1)
  const cs = getComputedStyle(box)
  near(parseFloat(cs.width), 200); near(parseFloat(cs.height), 160)
  near(parseFloat(cs.marginLeft), 80); near(parseFloat(cs.marginTop), 60)
  const b2 = html(stage, '<div style="font-size:20px"><div style="width:100px"></div></div>').firstElementChild
  tweenTo(b2, { width: '10em', ...lin }); engine.tick(0.5)
  near(parseFloat(getComputedStyle(b2).width), 150)
})

test('CSS variables, SVG attributes and element properties', stage => {
  const el = html(stage, '<div style="--hue:0"></div>')
  tweenTo(el, { '--hue': 100, ...lin }); engine.tick(0.5)
  near(parseFloat(getComputedStyle(el).getPropertyValue('--hue')), 50)
  const c = html(stage, '<svg width="100" height="100"><circle cx="50" cy="50" r="0"/></svg>').firstElementChild
  tweenTo(c, { r: 40, ...lin }); engine.tick(0.5)
  near(+c.getAttribute('r'), 20)
  const sc = html(stage, '<div style="height:100px;overflow:auto"><div style="height:1000px"></div></div>')
  tweenTo(sc, { scrollTop: 400, ...lin }); engine.tick(0.5)
  near(sc.scrollTop, 200, 1)
})

test('transformOrigin center works on SVG', stage => {
  const r = html(stage, '<svg width="300" height="300"><rect x="100" y="100" width="100" height="20"/></svg>').firstElementChild
  set(r, { transformOrigin: 'center', rotate: 90 })
  const b = r.getBoundingClientRect(), s = r.ownerSVGElement.getBoundingClientRect()
  near(b.left - s.left + b.width / 2, 150, 0.5); near(b.top - s.top + b.height / 2, 110, 0.5)
  near(b.width, 20, 0.5)
})

test('clearProps', stage => {
  const el = html(stage, '<div></div>')
  tweenTo(el, { x: 10, opacity: 0.5, duration: 0.1, clearProps: 'all' }); run(0.1)
  eq(el.getAttribute('style') || '', '')
  const el2 = html(stage, '<div></div>')
  tweenTo(el2, { x: 10, opacity: 0.5, width: '10px', duration: 0.1, clearProps: 'x,opacity' }); run(0.1)
  eq(el2.style.transform, ''); eq(el2.style.opacity, ''); eq(el2.style.width, '10px')
})

// Diego's bug report (mugitu 0.0.5), confirmed and fixed:

test('clearProps "transform" clears every transform component, not just the literal CSS property (bug #2)', stage => {
  const el = html(stage, '<div></div>')
  tweenTo(el, { x: 100, duration: 0.1, clearProps: 'transform' }); run(0.1)
  eq(el.style.transform, '')
  tweenTo(el, { y: 50, duration: 0.1 }); run(0.1)
  near(matrix(el).e, 0); near(matrix(el).f, 50) // the old x does not come back
})

test('invalidate on a sequence child does not let it overwrite an active sibling when scrubbing backward (bug #3)', stage => {
  const el = html(stage, '<div></div>')
  const tl = sequence({ paused: true, defaults: { easing: 'linear' } })
  tl.tweenFromTo(el, { '--o': [1, 0.8], duration: 1, immediateRender: false }, 0)
  tl.tweenFromTo(el, { '--o': [0.8, 0.6], duration: 1, immediateRender: false }, 1)
  tl.tweenFromTo(el, { '--o': [0.6, 0.4], duration: 1, immediateRender: false }, 2)
  tl.time = 2.5
  near(parseFloat(getComputedStyle(el).getPropertyValue('--o')), 0.5)
  tl.children.forEach(c => c.invalidate())
  tl.time = 1.5
  near(parseFloat(getComputedStyle(el).getPropertyValue('--o')), 0.7)
})

test('tweenFrom keeps its own transformOrigin instead of the element\'s current one (bug #4)', stage => {
  const el = html(stage, '<div style="width:40px;height:40px"></div>')
  tweenFrom(el, { scale: 0.5, transformOrigin: 'left top', duration: 0.5 })
  eq(el.style.transformOrigin, 'left top')
})

test('clearProps of one transform component restores the CSS value it had, not a hardcoded neutral (bug #6)', stage => {
  if (!document.getElementById('pill-css')) document.head.insertAdjacentHTML('beforeend', '<style id="pill-css">.pill{translate:5px 0;rotate:10deg}</style>')
  const el = html(stage, '<div class="pill"></div>')
  tweenTo(el, { x: 10, duration: 0.1, clearProps: 'x' }); run(0.1)
  near(matrix(el).e, 5)
  near(Math.atan2(matrix(el).b, matrix(el).a) * 180 / Math.PI, 10)
})

test('y as a "%" string is a percent of the element\'s own size, like the reference (bug #8)', stage => {
  const el = html(stage, '<div style="width:40px;height:40px"></div>')
  set(el, { y: '100%' })
  near(matrix(el).f, 40)
})

test('clearing a transform component that was never animated does nothing, no throw (bug #9)', stage => {
  const el = html(stage, '<div></div>')
  set(el, { clearProps: 'y' })
  ok(true, 'did not throw')
})

test('a direct DOM write inside onComplete is not overwritten by this frame\'s own queued value (bug #5a)', stage => {
  const el = html(stage, '<div></div>')
  tweenFromTo(el, { '--p': [0, 1], duration: 0.2, onComplete: () => el.style.removeProperty('--p') })
  run(0.2)
  eq(el.style.getPropertyValue('--p'), '')
})

test('a set() inside a sequence\'s onStart is visible to a child tween rendered the same frame (bug #5b)', stage => {
  stage.innerHTML = '<div style="display:none"><div style="transform:translateY(-40px)"></div></div>'
  const wrap = stage.firstElementChild, panel = wrap.firstElementChild
  sequence({ onStart: () => set(wrap, { display: 'block' }) }).tweenTo(panel, { y: 0, duration: 0.6 })
  engine.tick(0.01)
  ok(matrix(panel).f < -30, `expected the panel near its -40px start, got ${matrix(panel).f}`)
})

test('an inline CSS % transform is read as xPercent/yPercent, not baked into fixed px (bug #6, the inline case)', stage => {
  const el = html(stage, '<div style="transform:translateY(100%);width:40px;height:40px"></div>')
  set(el, { yPercent: -100 })
  near(matrix(el).f, -40, 0.5, 'y')
})

test('an inline CSS % transform mixed with rotate falls back to the old (documented) behaviour, no throw', stage => {
  const el = html(stage, '<div style="transform:translateY(100%) rotate(10deg);width:40px;height:40px"></div>')
  set(el, { yPercent: -100 })
  ok(true, 'did not throw')
})

test('set writes at once', stage => {
  const el = html(stage, '<div></div>')
  set(el, { x: 10 })
  near(matrix(el).e, 10)
})

test('scope root limits selectors', stage => {
  stage.innerHTML = '<div id="a"><i class="box"></i></div><div id="b"><i class="box"></i></div>'
  const [a, b] = stage.querySelectorAll('.box')
  scope(() => { set('.box', { x: 5 }) }, { root: stage.querySelector('#a') })
  near(read(a, 'x'), 5); near(read(b, 'x'), 0)
})

test('display:none never writes NaN', stage => {
  const box = html(stage, '<div style="display:none"><div style="width:100px"></div></div>').firstElementChild
  tweenTo(box, { width: '50%', ...lin }); engine.tick(0.5)
  ok(!box.style.width.includes('NaN'), box.style.width)
})

test('revert restores inline styles, not computed values', stage => {
  if (!document.getElementById('rv-css')) document.head.insertAdjacentHTML('beforeend', '<style id="rv-css">.rv{opacity:.5;width:50%;transform:translateX(7px)}</style>')
  const box = html(stage, '<div style="width:400px"><div class="rv"></div></div>').firstElementChild
  const s = scope(() => { tweenTo(box, { opacity: 1, width: '10px', x: 50, ...lin }) })
  engine.tick(0.5)
  s.revert()
  eq(box.getAttribute('style') || '', '')
  const s2 = scope(() => set(box, { x: 3 }))
  s2.revert()
  eq(box.getAttribute('style') || '', '')
  near(new DOMMatrix(getComputedStyle(box).transform).e, 7)
})

test('writes from the render phase are flushed', stage => {
  const el = html(stage, '<div></div>')
  const off = engine.add(() => { setter(el, 'opacity')(0.3); return false }, 'render')
  engine.tick(1 / 60); off()
  eq(el.style.opacity, '0.3')
})

test('an all-zero transform is written as translate(0px, 0px), like the reference', stage => {
  const el = html(stage, '<div></div>')
  set(el, { x: 0, rotate: 0 })
  eq(el.style.transform, 'translate(0px, 0px)')
})

test('transform is 3D while a tween runs and 2D at rest, like the reference', async stage => {
  const { gsap } = await loadRef()
  const tf = el => el.style.transform
  const run = lib => {
    const [a, b, c] = html(stage, '<i></i><i></i><i></i>').parentNode.children
    const to = (el, v) => lib === 'ref' ? gsap.to(el, { ...v, duration: 1, ease: 'none', paused: true }) : tweenTo(el, { ...v, ...lin, paused: true })
    lib === 'ref' ? gsap.set(c, { x: 5 }) : set(c, { x: 5 })
    const t1 = to(a, { x: 100, rotate: 10 }), t2 = to(b, { rotate: 45 })
    const at = (t, p) => lib === 'ref' ? t.progress(p) : (t.progress = p)
    at(t1, 0.5); at(t2, 0.5)
    const mid = [tf(a), tf(b)]
    at(t1, 1); at(t2, 1)
    return [...mid, tf(a), tf(b), tf(c)]
  }
  eq(JSON.stringify(run('mu')), JSON.stringify(run('ref')))
})

test('styles wait for the end of the frame: no write between two tweens’ first reads', stage => {
  const [a, b] = html(stage, '<i></i><i></i>').parentNode.children
  tweenTo(a, { opacity: 0.5, ...lin }); tweenTo(b, { opacity: 0.5, ...lin })
  let seen
  engine.add(() => { seen = a.style.opacity; return false }) // update phase: after the tweens, before the writes
  engine.tick(0.5)
  eq(seen, '')
  eq(a.style.opacity, '0.75')
})

test('a transform goes back to 2D when its tween ends, even if the last frames did not change the value', stage => {
  const [a, b] = html(stage, '<i></i><i></i>').parentNode.children
  tweenTo(a, { x: 100, duration: 1, easing: 'out3' })
  tweenTo(b, { x: 0, duration: 1 }) // a value that never changes
  for (let i = 0; i < 70; i++) engine.tick(1 / 60)
  eq(a.style.transform, 'translate(100px, 0px)')
  eq(b.style.transform, 'translate(0px, 0px)')
})

test('follow writes 3D while it moves and 2D once it arrives, like the reference', stage => {
  const el = html(stage, '<i></i>')
  const go = follow(el, 'x')
  go(100)
  for (let i = 0; i < 6; i++) engine.tick(1 / 60)
  ok(el.style.transform.startsWith('translate3d('), el.style.transform)
  go(40) // mid-way: starts again from here
  engine.tick(1 / 60)
  ok(el.style.transform.startsWith('translate3d('), el.style.transform)
  for (let i = 0; i < 30; i++) engine.tick(1 / 60)
  eq(el.style.transform, 'translate(40px, 0px)')
})

test('setter decides its writer once, not on every call', stage => {
  const el = html(stage, '<i></i>')
  const real = dom.writer
  let made = 0
  dom.writer = (...a) => { made++; return real.apply(dom, a) }
  try {
    const sx = setter(el, 'x', 'px'), so = setter(el, 'opacity')
    for (let i = 0; i < 100; i++) { sx(i); so(i / 100) }
  } finally { dom.writer = real }
  ok(made <= 2, `${made} writers made`)
  engine.tick(1 / 60)
  eq(el.style.transform, 'translate(99px, 0px)')
  eq(el.style.opacity, '0.99')
})

test('a unitless value read with an exponent (1e-05) animates as a number, like the reference', async stage => {
  const { gsap } = await loadRef()
  const [a, b] = html(stage, '<i style="opacity:0.00001"></i><i style="opacity:0.00001"></i>').parentNode.children
  eq(getComputedStyle(a).opacity, '1e-05')
  tweenTo(a, { opacity: 1, ...lin })
  const g = gsap.to(b, { opacity: 1, duration: 1, ease: 'none', paused: true })
  for (let f = 1; f <= 60; f++) {
    engine.tick(1 / 60); g.progress(f / 60)
    ok(Math.abs(a.style.opacity - b.style.opacity) < 1e-4, `frame ${f}: ${a.style.opacity} vs ${b.style.opacity}`)
  }
})

// one property, the same tween in both libraries, frame by frame: the inline style must match
async function sameStyle(stage, markup, vars, frames, prop) {
  const { gsap } = await loadRef()
  const [a, b] = html(stage, markup + markup).parentNode.children
  tweenTo(a, { ...vars, ...lin })
  const g = gsap.to(b, { ...vars, duration: 1, ease: 'none', paused: true })
  let t = 0
  for (const f of frames) {
    engine.tick(f - t); t = f; g.progress(Math.min(f, 1))
    eq(a.style[prop], b.style[prop], `${prop} at ${f}`)
  }
}

test('zIndex steps through whole numbers from auto or a number, like the reference', async stage => {
  await sameStyle(stage, '<i style="position:relative"></i>', { zIndex: 5 }, [0.3, 0.6, 1.01], 'zIndex')
  await sameStyle(stage, '<i style="position:relative;z-index:1"></i>', { zIndex: 5 }, [0.3, 0.6, 1.01], 'zIndex')
})

test('transformOrigin is set at the start, not animated, like the reference', async stage => {
  const box = '<div style="width:100px;height:50px"></div>'
  await sameStyle(stage, box, { transformOrigin: '0% 0%' }, [0.25, 0.5, 1.01], 'transformOrigin')
  await sameStyle(stage, box, { transformOrigin: '10px 20px' }, [0.25, 0.5, 1.01], 'transformOrigin')
})

test('clearProps in kebab-case clears, and clearProps autoAlpha leaves opacity, like the reference', async stage => {
  await sameStyle(stage, '<i style="color:red"></i>', { backgroundColor: 'rgb(255,0,0)', clearProps: 'background-color' }, [0.5, 1.01], 'backgroundColor')
  await sameStyle(stage, '<i style="opacity:.5"></i>', { autoAlpha: 0, clearProps: 'autoAlpha' }, [0.5, 1.01], 'opacity')
})

// Tailwind v4 and modern CSS use the translate / rotate / scale properties: the reference folds them into its transform
test('CSS translate, rotate and scale properties fold into the transform, like the reference', async stage => {
  const { gsap } = await loadRef()
  const rect = el => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(n => Math.round(n * 10) / 10).join(' ') }
  for (const css of ['translate:10px 20px', 'translate:-50% 0', 'scale:2 3', 'rotate:30deg', 'scale:1.5;translate:10px 0;rotate:5deg']) {
    stage.innerHTML = `<style>.p{${css};position:absolute;left:0;top:0;width:100px;height:40px}</style><div class="p"></div><div class="p"></div>`
    const [, a, b] = stage.children
    const before = rect(a)
    tweenTo(a, { x: 100, ...lin })
    const g = gsap.to(b, { x: 100, duration: 1, ease: 'none', paused: true })
    engine.tick(0.5); g.progress(0.5)
    eq(rect(a), rect(b), `${css} mid-way`)
    engine.tick(0.51); g.progress(1)
    eq(rect(a), rect(b), `${css} at the end`)
    eq(a.style.translate + a.style.rotate + a.style.scale, 'nonenonenone', css)
  }
})

test('a tween reverted gives back the CSS translate, rotate and scale it folded', stage => {
  stage.innerHTML = '<style>.p{scale:1.5;translate:10px 0;rotate:5deg;width:100px;height:40px}</style><div class="p"></div>'
  const el = stage.children[1], before = el.getBoundingClientRect().toJSON()
  const tw = tweenTo(el, { x: 100, ...lin })
  engine.tick(0.5)
  tw.revert()
  engine.tick(1 / 60)
  const after = el.getBoundingClientRect().toJSON()
  for (const k of ['left', 'top', 'width', 'height']) near(after[k], before[k])
  eq(el.getAttribute('style'), null)
})

test('a seek writes each element\'s style once, whatever the number of parts', async stage => {
  stage.innerHTML = '<div id="b" style="width:20px;height:20px"></div>'
  const b = stage.querySelector('#b'), { tweenFromTo } = await import('/src/index.js')
  const tw = tweenFromTo(b, { x: [0, 100], y: [0, 50], rotate: [0, 90], scale: [1, 2], width: [20, 60], duration: 1 })
  tw.pause(); tw.progress = 0.2
  const mo = new MutationObserver(() => {}); mo.observe(b, { attributes: true })
  tw.progress = 0.5
  const n = mo.takeRecords().length
  mo.disconnect(); tw.kill()
  ok(n <= 2, `style written ${n} times`) // the transform once, the width once
})

test('fromTo with both ends reads only the transform it keeps (no restyle between many tweens)', async stage => {
  stage.innerHTML = '<div id="b" style="width:20px;height:20px"></div>'
  const b = stage.querySelector('#b'), { tweenFromTo } = await import('/src/index.js'), real = window.getComputedStyle
  let n = 0
  window.getComputedStyle = (...a) => (n++, real(...a))
  try {
    const tw = tweenFromTo(b, { x: [0, 100], width: [20, 60], opacity: [1, 0.5], duration: 1 })
    tw.pause(); tw.progress = 0.5; tw.revert()
  } finally { window.getComputedStyle = real }
  eq(n, 1) // the transform's other parts are kept: read once; width and opacity are given
  eq(b.style.cssText, 'width: 20px; height: 20px;')
})

test('a tween that starts inside a seek reads what the seek wrote before it (autoAlpha, % of a parent)', async stage => {
  stage.innerHTML = '<div id="p" style="width:100px"><i id="c" style="display:block;width:10px;height:5px"></i></div>'
  const { sequence } = await import('/src/index.js'), p = stage.querySelector('#p'), c = stage.querySelector('#c')
  const a = sequence({ paused: true }).tweenTo(c, { opacity: 0.2, duration: 1, easing: 'linear' }, 0).tweenTo(c, { autoAlpha: 1, duration: 1, easing: 'linear' }, 1)
  a.progress = 1; a.progress = 0.75
  near(+getComputedStyle(c).opacity, 0.6, 0.01, 'opacity') // the reference: 0.6
  a.kill()
  c.removeAttribute('style'); c.style.cssText = 'display:block;width:10px;height:5px'
  const b = sequence({ paused: true }).tweenTo(p, { width: 300, duration: 1, easing: 'linear' }, 0).tweenTo(c, { width: '50%', duration: 1, easing: 'linear' }, 1)
  b.progress = 1; b.progress = 0.75
  near(parseFloat(getComputedStyle(c).width), 80, 0.5, 'width') // the reference: 80px
  b.kill()
})

test('dom: a named color tweens on an element', async stage => {
  stage.innerHTML = '<p style="color:rgb(0, 0, 255)">x</p>'
  const p = stage.firstChild
  tweenTo(p, { color: 'red', duration: 1, easing: 'linear' })
  engine.tick(0); engine.tick(0.5)
  eq(getComputedStyle(p).color, 'rgb(128, 0, 128)')
  engine.tick(1)
})
