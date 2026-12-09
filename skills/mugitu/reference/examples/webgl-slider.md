---
title: WebGL slider
lead: Five pictures, one shader. Drag and the wipe follows your hand, let go and it finishes. The text comes in letter by letter, and the bar fills until the next slide plays on its own.
category: Gesture
tags: WebGL, Split, Gesture, Autoplay
word: slide.
order: 22
---

```html demo
<main class="slider" data-drag-demo=".num" tabindex="0" aria-roledescription="carousel" aria-label="Field Notes: drag, swipe or use the arrow keys">
  <canvas aria-hidden="true"></canvas>
  <div class="shade"></div>
  <section class="copy" aria-live="polite">
    <p class="kicker"></p>
    <h1 class="title"></h1>
    <p class="sub"></p>
    <p class="desc"></p>
    <a class="cta" href="#" data-cta>Plan this trip</a>
  </section>
  <div class="bar">
    <div class="count" aria-hidden="true"><b><span class="num">01</span></b> / 05</div>
    <ol class="steps"></ol>
    <div class="arrows"><button class="prev" aria-label="Previous slide">←</button><button class="next" aria-label="Next slide">→</button></div>
  </div>
</main>
```

```css demo
@font-face { font-family: Instrument; src: url(/examples/img/InstrumentSerif-Regular.ttf) }
@font-face { font-family: Instrument; font-style: italic; src: url(/examples/img/InstrumentSerif-Italic.ttf) }
body { padding: 0; display: block; overflow: hidden }
.slider { position: fixed; inset: 0; touch-action: pan-y; cursor: grab; user-select: none; -webkit-user-select: none }
.slider:active { cursor: grabbing }
canvas, .shade { position: absolute; inset: 0; width: 100%; height: 100% }
.shade { background: linear-gradient(to top, rgba(0, 0, 0, .65), rgba(0, 0, 0, .1) 55%) }
.copy { position: absolute; left: 6vw; right: 6vw; bottom: 140px; max-width: 720px; text-shadow: 0 1px 18px rgba(0, 0, 0, .35) }
.kicker { font: 13px ui-monospace, monospace; letter-spacing: .12em; text-transform: uppercase; color: #d8d4c8; margin: 0 0 12px }
.title { font: 400 clamp(56px, 10vw, 150px)/.92 Instrument, Georgia, serif; letter-spacing: -.02em; margin: 0 }
.sub { font-size: clamp(17px, 2vw, 22px); font-weight: 600; margin: 16px 0 8px }
.desc { max-width: 460px; color: #d8d4c8; margin: 0 0 20px }
.cta { display: inline-block; padding: 12px 22px; border-radius: 999px; background: #f4f1e6; color: #050505; font-weight: 700; text-decoration: none }
.bar { position: absolute; left: 6vw; right: 6vw; bottom: 36px; display: flex; align-items: flex-end; gap: 28px }
.count { font: 13px ui-monospace, monospace }
.count b { display: inline-block; height: 40px; overflow: clip; font: 400 40px/1 Instrument, Georgia, serif }
.count b span { display: block }
.steps { flex: 1; display: flex; gap: 10px; margin: 0; padding: 0; list-style: none }
.steps li { flex: 1; min-width: 0 }
.steps button { all: unset; cursor: pointer; display: block; width: 100%; padding-top: 10px; font: 12px ui-monospace, monospace; text-transform: uppercase; color: #b3ae9f; overflow: hidden; text-overflow: ellipsis }
.steps i { display: block; height: 2px; margin-bottom: 10px; background: rgba(244, 241, 230, .25); position: relative; overflow: hidden }
.steps i::after { content: ""; position: absolute; inset: 0; background: #f4f1e6; transform: scaleX(var(--fill, 0)); transform-origin: left }
.steps [aria-current=true] { color: #f4f1e6 }
.arrows { display: flex; gap: 10px }
.arrows button { width: 52px; height: 52px; padding: 0; font-size: 18px; border-color: rgba(244, 241, 230, .45); background: rgba(0, 0, 0, .2) }
.arrows button:hover { background: #f4f1e6; color: #050505 }
@media (max-width: 640px) { .steps button { font-size: 0 } .copy { bottom: 110px } }
```

```js demo
import { tweenTo, tweenFromTo } from 'mugitu'
import { gesture } from 'mugitu/gesture'
import { split } from 'mugitu/split'

const slides = [
  { img: 'aurora', name: 'Aurora', kicker: '68° N · Winter', title: 'Northern <em>light</em>', sub: 'Six nights under a moving sky.', desc: 'Green curtains roll over the ridges after midnight. Bring a thermos and stay out longer than you planned.' },
  { img: 'salt', name: 'Salt', kicker: '3,600 m · Dry season', title: 'Salt <em>mirror</em>', sub: 'Where the ground holds the sky.', desc: 'After the first rain the flats turn into a mirror. Walk at dawn, before the wind breaks it.' },
  { img: 'canyon', name: 'Canyon', kicker: 'Desert · Late afternoon', title: 'Red <em>layers</em>', sub: 'A million years in a single wall.', desc: 'The rock goes from rust to rose as the sun drops. Each band is a different century of sand.' },
  { img: 'market', name: 'Market', kicker: 'Old town · After dark', title: 'Night <em>market</em>', sub: 'Lanterns, steam and noise.', desc: 'Stalls open when the shops close. Follow the smoke, eat standing up, and get lost on purpose.' },
  { img: 'reef', name: 'Reef', kicker: '12 m deep · Calm water', title: 'Blue <em>hour</em>', sub: 'Light in long falling rays.', desc: 'Below the surface the sun breaks into columns. Everything slows down, including you.' }
]
const $ = s => document.querySelector(s), slider = $('.slider'), canvas = $('canvas')
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const AUTO = 6 // seconds per slide

// ---- WebGL: picture a, picture b, and a noisy wipe between them at p (0..1)
const FS = `precision highp float; varying vec2 v;
uniform sampler2D a, b; uniform float p, dir, time, zoom; uniform vec2 res, m;
float h(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
vec2 cover(vec2 u, float z) { float r = res.x / res.y; vec2 s = r > 1.6 ? vec2(1, 1.6 / r) : vec2(r / 1.6, 1);
  return (u - .5) * s / z + .5 + m * .012; }
vec3 pic(sampler2D t, vec2 u, float k) { return vec3(texture2D(t, u + vec2(k, 0)).r, texture2D(t, u).g, texture2D(t, u - vec2(k, 0)).b); }
void main() {
  vec2 u = vec2(v.x, 1. - v.y);
  float noise = n(u * vec2(3, 5) + time * .05) * .6 + n(u * 9.) * .4;
  float edge = (dir > 0. ? u.x : 1. - u.x) * .55 + noise * .45, t = p * 1.6 - .3;
  float mk = 1. - smoothstep(t - .18, t + .18, 1. - edge), wave = sin(p * 3.1416);
  vec2 push = vec2(dir * .18, 0) * wave;
  vec3 col = mix(pic(a, cover(u + push * mk * (.6 + noise), zoom + p * .08), .012 * wave),
                 pic(b, cover(u - push * (1. - mk) * (.6 + noise), 1.16 - p * .08), .012 * wave), mk);
  vec2 c = v - .5; col *= 1. - dot(c, c) * .7; col += (h(v * res + time) - .5) * .06;
  gl_FragColor = vec4(col, 1);
}`
const g = canvas.getContext('webgl')
const shader = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); return s }
const prog = g.createProgram()
g.attachShader(prog, shader(g.VERTEX_SHADER, 'attribute vec2 q; varying vec2 v; void main() { v = q * .5 + .5; gl_Position = vec4(q, 0, 1); }'))
g.attachShader(prog, shader(g.FRAGMENT_SHADER, FS)); g.linkProgram(prog); g.useProgram(prog)
g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW)
g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0)
const U = name => g.getUniformLocation(prog, name)
g.uniform1i(U('a'), 0); g.uniform1i(U('b'), 1)
const textures = slides.map(s => {
  const t = g.createTexture(), img = new Image()
  img.onload = () => {
    g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, img)
    for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE)
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR)
  }
  img.src = `/examples/img/field-${s.img}.jpg`
  return t
})

// everything mugitu moves is in this one object; the loop hands it to the shader
const st = { p: 0, dir: 1, zoom: 1, mx: 0, my: 0 }
let cur = 0, to = 1
const draw = now => {
  const w = canvas.clientWidth, h = canvas.clientHeight
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; g.viewport(0, 0, w, h) }
  g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, textures[cur])
  g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, textures[to])
  g.uniform1f(U('p'), st.p); g.uniform1f(U('dir'), st.dir); g.uniform1f(U('zoom'), st.zoom); g.uniform1f(U('time'), now / 1000)
  g.uniform2f(U('res'), w, h); g.uniform2f(U('m'), st.mx, st.my)
  g.drawArrays(g.TRIANGLES, 0, 3); requestAnimationFrame(draw)
}

// ---- text, counter and progress
const steps = $('.steps')
steps.innerHTML = slides.map((s, i) => `<li><button aria-label="Slide ${i + 1}: ${s.name}"><i></i>${s.name}</button></li>`).join('')
const bars = [...steps.querySelectorAll('i')], dots = [...steps.querySelectorAll('button')]
let pieces = []
function write(i, dir) {
  const s = slides[i]
  pieces.forEach(p => p.revert()) // split again from the new text, not the first one
  $('.kicker').textContent = s.kicker; $('.title').innerHTML = s.title; $('.sub').textContent = s.sub; $('.desc').textContent = s.desc
  const t = split('.title', 'words,chars', { mask: 'words' }), u = split('.sub', 'words', { mask: 'words' }), d = split('.desc', 'lines', { mask: 'lines' })
  pieces = [t, u, d]
  const time = still ? 0 : 1
  tweenFromTo(t.chars, { yPercent: [110 * dir, 0], rotate: [8 * dir, 0], duration: 1.1 * time, easing: 'out4', lag: 0.025 * time })
  tweenFromTo(u.words, { yPercent: [110, 0], duration: 0.9 * time, easing: 'out4', lag: 0.04 * time, delay: 0.15 * time })
  tweenFromTo(d.lines, { yPercent: [110, 0], duration: 0.9 * time, easing: 'out4', lag: 0.06 * time, delay: 0.25 * time })
  $('.num').textContent = String(i + 1).padStart(2, '0')
  tweenFromTo('.num', { yPercent: [100 * dir, 0], duration: 0.7 * time, easing: 'out4' })
}
// the active bar fills in AUTO seconds, then plays the next slide
// with reduced motion nothing plays on its own; keyboard focus inside the slider pauses it
let auto, held = false
function autoplay(i) {
  bars.forEach((b, k) => (still || k !== i) && tweenTo(b, { '--fill': k <= i && (still || k < i) ? 1 : 0, duration: still ? 0 : 0.4 }))
  dots.forEach((d, k) => d.setAttribute('aria-current', k === i))
  if (still) return
  auto = tweenFromTo(bars[i], { '--fill': [0, 1], duration: AUTO, easing: 'linear', onComplete: () => go(cur + 1, 1) })
  if (held) auto.pause()
}
slider.addEventListener('focusin', () => { held = true; auto?.pause() })
slider.addEventListener('focusout', e => { if (!slider.contains(e.relatedTarget)) { held = false; auto?.resume() } })

// ---- one change: fade the old text, wipe the picture (from where a drag left it), write the new text
let busy = false
async function go(i, dir = i > cur ? 1 : -1, from = 0) {
  i = (i + slides.length) % slides.length
  if (busy || i === cur) return
  busy = true; to = i; st.dir = dir
  tweenTo(bars[i], { '--fill': 0, duration: 0.3 })
  const wipe = new Promise(done => tweenFromTo(st, { p: [from, 1], duration: still ? 0 : 1.5 * (1 - from) + 0.3, easing: from ? 'out3' : 'inOut3', onComplete: done }))
  await new Promise(done => tweenTo('.copy', { y: -30 * dir, autoAlpha: 0, duration: 0.45, easing: 'in3', onComplete: done }))
  tweenTo('.copy', { y: 0, autoAlpha: 1, duration: 0 })
  write(i, dir)
  await wipe
  cur = i; st.p = 0; st.zoom = 1.08
  tweenTo(st, { zoom: 1, duration: AUTO + 2, easing: 'out2' }) // a slow push-in while it sits
  busy = false; autoplay(i)
}

// ---- input: arrows, names, keys, pointer parallax, drag, trackpad swipe
$('.next').addEventListener('click', () => go(cur + 1, 1))
$('.prev').addEventListener('click', () => go(cur - 1, -1))
steps.addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(dots.indexOf(b)) })
slider.addEventListener('keydown', e => { if (e.key === 'ArrowRight') go(cur + 1, 1); if (e.key === 'ArrowLeft') go(cur - 1, -1) })
slider.addEventListener('pointermove', e => tweenTo(st, { mx: e.clientX / innerWidth - 0.5, my: e.clientY / innerHeight - 0.5, duration: 1.2, easing: 'out3' }))

let dx = 0
gesture({ target: slider, input: 'pointer touch', dragThreshold: 8, ignore: 'button, a', on: {
  start: () => { dx = 0; if (!busy) tweenTo(bars[cur], { '--fill': 0, duration: 0.3 }) },
  drag: e => { // the wipe follows the hand
    if (busy) return
    dx += e.dx; st.dir = dx < 0 ? 1 : -1; to = (cur + st.dir + slides.length) % slides.length
    tweenTo(st, { p: Math.min(Math.abs(dx) / slider.clientWidth * 1.4, 0.95), duration: 0.25, easing: 'out2' })
  },
  end: e => { // past a quarter, or a flick: finish it; else slide back
    if (busy) return
    if (st.p > 0.25 || Math.abs(e.vx) > 600) go(cur + st.dir, st.dir, st.p)
    else { tweenTo(st, { p: 0, duration: 0.6, easing: 'out3' }); autoplay(cur) }
  }
} })
gesture({ target: slider, input: 'wheel', threshold: 40, filter: e => Math.abs(e.deltaX) > Math.abs(e.deltaY), on: {
  right: () => go(cur + 1, 1), left: () => go(cur - 1, -1)
} })

document.fonts.load('400 64px Instrument').finally(() => {
  write(0, 1); autoplay(0); requestAnimationFrame(draw)
  tweenFromTo(st, { zoom: [1.15, 1], duration: AUTO + 2, easing: 'out3' })
})
```

The pictures are plain JPGs; the shader blends two of them at `p`, through a wipe whose edge is pushed around by noise, with a little red and blue split while it moves. mugitu never touches WebGL: it tweens the numbers in `st` (`p`, `dir`, `zoom`, the pointer), and the draw loop hands them to the shader each frame.

`gesture` drives the wipe by hand. While you drag, `p` follows the distance; on release, past a quarter or with a fast flick, `go()` finishes from where you left it, otherwise `p` tweens back to 0. `split` breaks the title into letters and the description into lines for each slide, and `revert()` puts the text back before the next one. Each progress bar is a CSS variable, `--fill`, tweened from 0 to 1 over six seconds; its `onComplete` plays the next slide, so touching anything restarts the count.
