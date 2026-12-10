---
title: Liquid chrome
lead: Raymarched liquid metal behind a product hero. One drop rides your pointer and melts into the rest, hovering turns on an oil-slick film, and a click splashes them apart and lets them wobble back.
category: Follow
tags: WebGL, Follow, Sequence
word: melt.
order: 24
---

```html demo
<main class="hero">
  <canvas aria-label="Liquid chrome blobs; one follows the pointer and melts into the others" role="img"></canvas>
  <section class="copy">
    <p class="kicker">Mercury · open-back headphones</p>
    <h1>Sound you can <em>pour.</em></h1>
    <p class="sub">Machined from one block of aluminium, polished by hand.</p>
    <a class="cta" href="#" data-cta>Pre-order</a>
  </section>
  <p class="hint">move · hover · click to splash</p>
</main>
```

```css demo
@font-face { font-family: Instrument; src: url(/examples/img/InstrumentSerif-Regular.ttf) }
@font-face { font-family: Instrument; font-style: italic; src: url(/examples/img/InstrumentSerif-Italic.ttf) }
body { padding: 0; display: block; overflow: hidden; background: #030807 }
.hero { position: fixed; inset: 0; cursor: crosshair }
canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block }
.copy { position: absolute; left: 6vw; bottom: 9vh; max-width: 520px; pointer-events: none }
.kicker { font: 13px ui-monospace, monospace; letter-spacing: .12em; text-transform: uppercase; color: #5fe0c8; margin: 0 0 12px }
h1 { font: 400 clamp(44px, 7vw, 96px)/.95 Instrument, Georgia, serif; letter-spacing: -.02em; margin: 0 }
.sub { color: #b4c9c4; margin: 14px 0 20px }
.cta { pointer-events: auto; display: inline-block; padding: 12px 22px; border-radius: 999px; background: #f4f1e6; color: #050505; font-weight: 700; text-decoration: none }
.hint { position: absolute; right: 6vw; bottom: 9vh; margin: 0; font: 12px ui-monospace, monospace; color: #5fe0c8; pointer-events: none }
@media (max-width: 640px) { .hint { top: 20px; bottom: auto } }
```

```js demo
import { sequence, tweenTo } from 'mugitu'

const canvas = document.querySelector('canvas'), hero = document.querySelector('.hero')
const still = matchMedia('(prefers-reduced-motion: reduce)').matches

// what mugitu moves: the pointer drop, how far the drops spread, how soft they melt (k) and the oil film
const st = { mx: 0, my: 0, spread: 0.5, k: 0.3, film: 0 }

const pos = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2] }
hero.addEventListener('pointermove', e => {
  const [x, y] = pos(e)
  tweenTo(st, { mx: x, my: y, duration: 0.5, easing: 'out3' })
})
hero.addEventListener('pointerenter', () => tweenTo(st, { film: 1, duration: 0.8, easing: 'out2' }))
hero.addEventListener('pointerleave', () => tweenTo(st, { film: 0, mx: 0, my: 0, duration: 1.2, easing: 'inOut3' }))
hero.addEventListener('click', e => {
  if (e.target.closest('a') || still) return
  sequence()
    .tweenTo(st, { spread: 1.5, k: 0.05, duration: 0.25, easing: 'out2' }) // apart, hard edges
    .tweenTo(st, { spread: 0.5, k: 0.3, duration: 1.6, easing: 'outElastic' }) // back together, wobbling
})

// ---- WebGL: a full-screen triangle, the shader marches a ray into six blobs joined by a smooth min
const FS = `precision highp float;
uniform vec2 res, m; uniform float time, spread, k, film, off;
float smin(float a, float b, float k) { float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
float map(vec3 p) {
  vec2 ar = res / min(res.x, res.y);
  float d = smin(length(p - vec3(m * ar * 1.05, .2)) - .34, length(p - vec3(off, 0, 0)) - .55, k);
  for (int i = 0; i < 5; i++) { float fi = float(i), a = fi * 1.2566 + time * .35;
    vec3 c = vec3(cos(a), sin(a * 2. + time * .7) * .35, sin(a)) * spread * 1.1 + vec3(off, 0, 0);
    d = smin(d, length(p - c) - (.26 + .06 * sin(fi * 2.3)), k); }
  return d; }
vec3 nrm(vec3 p) { vec2 e = vec2(.002, 0); return normalize(vec3(map(p + e.xyy) - map(p - e.xyy), map(p + e.yxy) - map(p - e.yxy), map(p + e.yyx) - map(p - e.yyx))); }
vec3 env(vec3 r) {
  vec3 c = mix(vec3(.01, .04, .04), vec3(.05, .16, .15), smoothstep(-.6, .6, r.y));
  c += vec3(.95, 1, .98) * exp(-pow((r.y - .45 + m.y * .2) * 7., 2.)) * 1.5;
  return c + vec3(.37, .88, .78) * exp(-pow((r.x + .6 - m.x * .3) * 5., 2.)) * .8; }
void main() {
  vec2 uv = (gl_FragCoord.xy - .5 * res) / min(res.x, res.y);
  vec3 ro = vec3(0, 0, 3.6), rd = normalize(vec3(uv, -1.7));
  float t = 0., d; bool hit = false;
  for (int i = 0; i < 72; i++) { d = map(ro + rd * t); if (d < .001) { hit = true; break; } t += d; if (t > 8.) break; }
  vec3 col = vec3(.012, .03, .03) + vec3(.03, .12, .11) * (1. - length(uv)) * .7;
  if (hit) { vec3 p = ro + rd * t, n = nrm(p), r = reflect(rd, n);
    float fr = pow(1. - max(dot(n, -rd), 0.), 3.);
    vec3 base = env(r) * mix(vec3(.85, .9, .9), vec3(1), fr);
    vec3 ir = .5 + .5 * cos(6.2832 * (fr * 1.6 + dot(n, vec3(.3, .5, .2)) + vec3(0, .33, .67)));
    col = mix(base, base * ir * 1.6 + fr * .3, film); }
  gl_FragColor = vec4(pow(col, vec3(.9)), 1);
}`
const g = canvas.getContext('webgl')
const shader = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); return s }
const prog = g.createProgram()
g.attachShader(prog, shader(g.VERTEX_SHADER, 'attribute vec2 q; void main() { gl_Position = vec4(q, 0, 1); }'))
g.attachShader(prog, shader(g.FRAGMENT_SHADER, FS)); g.linkProgram(prog); g.useProgram(prog)
g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW)
g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0)
const U = name => g.getUniformLocation(prog, name)

const draw = now => {
  // raymarching is heavy: render at 70% of the screen and let CSS scale it up
  const d = Math.min(devicePixelRatio, 1.5) * 0.7, W = Math.round(canvas.clientWidth * d), H = Math.round(canvas.clientHeight * d)
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; g.viewport(0, 0, W, H) }
  g.uniform2f(U('res'), W, H); g.uniform2f(U('m'), st.mx, st.my); g.uniform1f(U('time'), still ? 0 : now / 1000)
  g.uniform1f(U('spread'), st.spread); g.uniform1f(U('k'), Math.max(st.k, 0.02)); g.uniform1f(U('film'), st.film)
  g.uniform1f(U('off'), W > H * 1.2 ? 0.75 : 0) // the drops sit beside the copy on wide screens
  g.drawArrays(g.TRIANGLES, 0, 3); requestAnimationFrame(draw)
}
requestAnimationFrame(draw)
```

The drops are signed distance functions joined by a smooth minimum: where two get close, `k` decides how much they melt into one. A large `k` is honey, a tiny one is ball bearings. The click is a two-step `sequence()`: `spread` jumps out and `k` drops in a quarter of a second, so the drops fly apart as hard beads, then both go back with `outElastic` and the metal wobbles as it pools again.

The pointer drop is the same `tweenTo` on every `pointermove`, so it trails your hand by half a second instead of sticking to it. `film` fades an iridescent layer in on `pointerenter` and out on `pointerleave`. The raymarcher renders at 70% of the screen to keep the frame rate, and with reduced motion the drops stand still and clicks do nothing.
