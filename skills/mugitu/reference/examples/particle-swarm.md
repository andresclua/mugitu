---
title: Particle swarm
lead: Twenty-four thousand points that part around your pointer. Every click sends them to the next shape, sphere, word, knot and galaxy, and mugitu only tweens five numbers to get there.
category: Follow
tags: WebGL, Follow, Sequence
word: swarm.
order: 23
---

```html demo
<main class="hero">
  <canvas aria-label="A swarm of light blue points that dodges the pointer and changes shape on click" role="img"></canvas>
  <section class="copy">
    <p class="kicker">Murmur · live data, as a crowd</p>
    <h1>Every point is <em>somebody.</em></h1>
    <p class="sub">Watch your users arrive, gather and leave, as they happen.</p>
    <a class="cta" href="#" data-cta>Start free</a>
  </section>
  <p class="hint">move · click to change shape</p>
</main>
```

```css demo
@font-face { font-family: Instrument; src: url(/examples/img/InstrumentSerif-Regular.ttf) }
@font-face { font-family: Instrument; font-style: italic; src: url(/examples/img/InstrumentSerif-Italic.ttf) }
body { padding: 0; display: block; overflow: hidden; background: #050914 }
.hero { position: fixed; inset: 0; cursor: crosshair }
canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block }
.copy { position: absolute; left: 6vw; bottom: 9vh; max-width: 520px; pointer-events: none }
.kicker { font: 13px ui-monospace, monospace; letter-spacing: .12em; text-transform: uppercase; color: #8fdcff; margin: 0 0 12px }
h1 { font: 400 clamp(44px, 7vw, 96px)/.95 Instrument, Georgia, serif; letter-spacing: -.02em; margin: 0 }
.sub { color: #b9c6d6; margin: 14px 0 20px }
.cta { pointer-events: auto; display: inline-block; padding: 12px 22px; border-radius: 999px; background: #f4f1e6; color: #050505; font-weight: 700; text-decoration: none }
.hint { position: absolute; right: 6vw; bottom: 9vh; margin: 0; font: 12px ui-monospace, monospace; color: #8fdcff; pointer-events: none }
@media (max-width: 640px) { .hint { top: 20px; bottom: auto } }
```

```js demo
import { sequence, tweenTo } from 'mugitu'

const canvas = document.querySelector('canvas'), hero = document.querySelector('.hero')
const N = 24000, TAU = Math.PI * 2
const still = matchMedia('(prefers-reduced-motion: reduce)').matches

// everything mugitu moves: the weight of each shape (a, b, c, d), a scatter, a spin and the pointer
const st = { a: 1, b: 0, c: 0, d: 0, scatter: 0, spin: 0, mx: 0, my: 0, push: 0 }
const shapes = [{ a: 1, b: 0, c: 0, d: 0 }, { a: 0, b: 1, c: 0, d: 0 }, { a: 0, b: 0, c: 1, d: 0 }, { a: 0, b: 0, c: 0, d: 1 }]
let shape = 0

const pos = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2] }
hero.addEventListener('pointermove', e => {
  const [x, y] = pos(e)
  tweenTo(st, { mx: x, my: y, push: 1, duration: 0.6, easing: 'out3' })
})
hero.addEventListener('pointerleave', () => tweenTo(st, { push: 0, duration: 1, easing: 'inOut2' }))
hero.addEventListener('click', e => {
  if (e.target.closest('a')) return
  shape = (shape + 1) % 4
  sequence()
    .tweenTo(st, { scatter: 1, duration: still ? 0 : 0.35, easing: 'out2' })
    .tweenTo(st, { ...shapes[shape], scatter: 0, spin: `+=${still ? 0 : TAU}`, duration: still ? 0 : 1.6, easing: 'inOut4' }, '<0.15')
})

// ---- the four shapes, one vec3 per point each
function word(n) { // points inside the word, read from a 2D canvas
  const c = document.createElement('canvas'); c.width = 900; c.height = 260
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.font = '400 230px Instrument, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('hello', 450, 130)
  const d = x.getImageData(0, 0, 900, 260).data, on = []
  for (let y = 0; y < 260; y += 2) for (let i = 0; i < 900; i += 2) if (d[(y * 900 + i) * 4 + 3] > 128) on.push(i, y)
  const out = new Float32Array(n * 3)
  for (let k = 0; k < n && on.length; k++) { const j = (Math.random() * on.length / 2 | 0) * 2; out.set([(on[j] - 450) / 900 * 3.4, -(on[j + 1] - 130) / 900 * 3.4, (Math.random() - 0.5) * 0.12], k * 3) }
  return out
}
function build() {
  const sp = new Float32Array(N * 3), kn = new Float32Array(N * 3), ga = new Float32Array(N * 3), r = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    const y = 1 - (i + 0.5) / N * 2, rr = Math.sqrt(1 - y * y), t = i * 2.39996 // sphere
    sp.set([Math.cos(t) * rr * 1.1, y * 1.1, Math.sin(t) * rr * 1.1], i * 3)
    const v = Math.random() * TAU, j = () => (Math.random() - 0.5) * 0.12, q = 0.75 + 0.3 * Math.cos(3 * v) // knot
    kn.set([q * Math.cos(2 * v) + j(), q * Math.sin(2 * v) + j(), 0.35 * Math.sin(3 * v) + j()], i * 3)
    const R = Math.pow(Math.random(), 0.6) * 1.7, a = (i % 3) * TAU / 3 + R * 2.6 + (Math.random() - 0.5) * 0.5 / (R + 0.3) // galaxy
    ga.set([Math.cos(a) * R, (Math.random() - 0.5) * 0.1 * (1.8 - R), Math.sin(a) * R * 0.45], i * 3)
    r[i] = Math.random()
  }
  return [sp, word(N), kn, ga, r]
}

// ---- WebGL: each point mixes its four positions by st.a..d, then dodges the pointer
const VS = `attribute vec3 a0, a1, a2, a3; attribute float r;
uniform vec4 w; uniform float scatter, spin, time, aspect, size, push; uniform vec2 m;
varying float vR, vZ, vF;
void main() {
  vec3 p = a0 * w.x + a1 * w.y + a2 * w.z + a3 * w.w;
  p += scatter * (.4 + r) * vec3(sin(r * 91. + time), sin(r * 57. + time * 1.3), cos(r * 33. + time * .7));
  float c = cos(spin), s = sin(spin); p.xz = mat2(c, -s, s, c) * p.xz;
  float z = p.z + 3.4, fit = min(1., aspect / .95); vec2 q = vec2(p.x * 2.1 / aspect, p.y * 2.1) * fit / z + (aspect > 1.2 ? vec2(.3, .1) : vec2(0, .25)); // beside or above the copy
  vec2 d = q - m, e = d * vec2(aspect, 1); float f = exp(-dot(e, e) * 9.) * .22 * push; q += normalize(d + 1e-4) * f;
  vR = r; vZ = p.z; vF = f * 4.;
  gl_Position = vec4(q * z, 0, z); gl_PointSize = size * (.6 + r * .8) / z;
}`
const FS = `precision mediump float; varying float vR, vZ, vF;
void main() { float a = smoothstep(.5, 0., length(gl_PointCoord - .5));
  vec3 c = mix(vec3(.25, .55, 1), vec3(.75, .95, 1), clamp(vR * .6 + vZ * .4 + .3, 0., 1.)); c = mix(c, vec3(1), clamp(vF, 0., 1.));
  gl_FragColor = vec4(c * a * .85, 1); }`
const g = canvas.getContext('webgl')
const shader = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); return s }
const prog = g.createProgram()
g.attachShader(prog, shader(g.VERTEX_SHADER, VS)); g.attachShader(prog, shader(g.FRAGMENT_SHADER, FS)); g.linkProgram(prog); g.useProgram(prog)
const U = name => g.getUniformLocation(prog, name)
const attr = (name, data, size) => {
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, data, g.STATIC_DRAW)
  const l = g.getAttribLocation(prog, name); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, size, g.FLOAT, false, 0, 0)
}
g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE)

let idle = 0, last = 0
const draw = now => {
  const t = now / 1000, dt = Math.min(t - last, 0.05); last = t
  const d = Math.min(devicePixelRatio, 1.5), W = Math.round(canvas.clientWidth * d), H = Math.round(canvas.clientHeight * d)
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; g.viewport(0, 0, W, H) }
  // a slow idle spin that stops while the word shows, so it faces you
  if (!still) idle += dt * 0.25 * (1 - st.b)
  if (st.b > 0.5) idle += (Math.round(idle / TAU) * TAU - idle) * 0.06
  g.clearColor(0.02, 0.035, 0.08, 1); g.clear(g.COLOR_BUFFER_BIT)
  g.uniform4f(U('w'), st.a, st.b, st.c, st.d); g.uniform1f(U('scatter'), st.scatter); g.uniform1f(U('spin'), st.spin + idle)
  g.uniform1f(U('time'), t); g.uniform1f(U('aspect'), W / H); g.uniform1f(U('size'), H / 75); g.uniform2f(U('m'), st.mx, st.my); g.uniform1f(U('push'), st.push)
  g.drawArrays(g.POINTS, 0, N); requestAnimationFrame(draw)
}

document.fonts.load('400 230px Instrument').finally(() => {
  const [sp, wd, kn, ga, r] = build()
  attr('a0', sp, 3); attr('a1', wd, 3); attr('a2', kn, 3); attr('a3', ga, 3); attr('r', r, 1)
  if (!still) tweenTo(st, { scatter: [1.4, 0], duration: 1.8, easing: 'out3' }) // they gather on load
  requestAnimationFrame(draw)
})
```

Each point carries four positions, one per shape, and the vertex shader mixes them with the weights `a`, `b`, `c` and `d`. Changing shape is tweening those four numbers: one goes to 1, the others to 0. mugitu never sees a vertex; it moves the plain object `st`, and the draw loop sends it to the GPU every frame.

The click is a `sequence()`: first `scatter` goes up so the points break loose, then, 0.15 s later, the weights, `scatter` back to 0 and a full turn of `spin` all land together with `inOut4`. `spin: '+=…'` adds a turn to wherever the spin already is. The pointer is two more numbers, `mx` and `my`, tweened on every `pointermove`, so the hole the swarm opens trails your hand instead of jumping to it.
