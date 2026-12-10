---
title: Ripple pond
lead: Water over a lit grid. Moving leaves a trail of small ripples, a click drops a stone. Each ripple is a plain object whose strength mugitu tweens down to zero, and the shader adds them up.
category: Follow
tags: WebGL, Follow
word: ripple.
order: 26
---

```html demo
<main class="hero">
  <canvas aria-label="A dark green pond over a light grid that ripples where the pointer moves and clicks" role="img"></canvas>
  <section class="copy">
    <p class="kicker">Still · ten minutes a day</p>
    <h1>Let it <em>settle.</em></h1>
    <p class="sub">Short guided sessions to slow your breath and quiet your head.</p>
    <a class="cta" href="#" data-cta>Try a session</a>
  </section>
  <p class="hint">move to stir · click to drop a stone</p>
</main>
```

```css demo
@font-face { font-family: Instrument; src: url(/examples/img/InstrumentSerif-Regular.ttf) }
@font-face { font-family: Instrument; font-style: italic; src: url(/examples/img/InstrumentSerif-Italic.ttf) }
body { padding: 0; display: block; overflow: hidden; background: #03130c }
.hero { position: fixed; inset: 0; cursor: crosshair }
canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block }
.copy { position: absolute; left: 6vw; bottom: 9vh; max-width: 480px; pointer-events: none }
.kicker { font: 13px ui-monospace, monospace; letter-spacing: .12em; text-transform: uppercase; color: #c6ff6b; margin: 0 0 12px }
h1 { font: 400 clamp(44px, 7vw, 96px)/.95 Instrument, Georgia, serif; letter-spacing: -.02em; margin: 0 }
.sub { color: #c3d4c6; margin: 14px 0 20px }
.cta { pointer-events: auto; display: inline-block; padding: 12px 22px; border-radius: 999px; background: #f4f1e6; color: #050505; font-weight: 700; text-decoration: none }
.hint { position: absolute; right: 6vw; bottom: 9vh; margin: 0; font: 12px ui-monospace, monospace; color: #c6ff6b; pointer-events: none }
@media (max-width: 640px) { .hint { top: 20px; bottom: auto } }
```

```js demo
import { tweenTo } from 'mugitu'

const canvas = document.querySelector('canvas'), hero = document.querySelector('.hero')
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const clock = () => performance.now() / 1000

// twelve ripples, reused in turn; each one is where it fell, when, and how strong it still is
const drops = Array.from({ length: 12 }, () => ({ x: 0, y: 0, t0: 0, amp: 0 }))
let next = 0, last = 0

const pos = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2] }
function drop(e, amp, duration) {
  if (still) return
  const d = drops[next++ % drops.length], [x, y] = pos(e)
  Object.assign(d, { x, y, t0: clock() })
  tweenTo(d, { amp: [amp, 0], duration, easing: 'out2' }) // the ring spreads in the shader; mugitu only fades it
}
hero.addEventListener('pointermove', e => {
  if (clock() - last < 0.09) return // about eleven small ripples a second, not one per event
  last = clock(); drop(e, 0.25, 1.6)
})
hero.addEventListener('click', e => { if (!e.target.closest('a')) drop(e, 1, 4) })

// ---- WebGL: the height of the water is the sum of the rings; its slope bends the grid underneath
const FS = `precision highp float;
uniform vec2 res; uniform float time, aspect; uniform vec4 drops[12];
float h(vec2 p) { float s = 0.;
  for (int i = 0; i < 12; i++) { vec4 d = drops[i]; if (d.w < .001) continue;
    float r = length(p - d.xy) - d.z * .45; s += d.w * sin(r * 38.) * exp(-r * r * 40.) * exp(-d.z * .4); }
  return s; }
void main() {
  vec2 uv = gl_FragCoord.xy / res, p = (uv * 2. - 1.) * vec2(aspect, 1);
  vec2 e = vec2(.004, 0); vec2 n = vec2(h(p + e) - h(p - e), h(p + e.yx) - h(p - e.yx)) * 6., q = p + n * .12;
  vec2 g = abs(fract(q * 4. + vec2(time * .02, 0)) - .5); float line = smoothstep(.04, 0., min(g.x, g.y));
  vec3 col = mix(vec3(.02, .09, .06), vec3(.04, .2, .13), .5 + .5 * q.y) + vec3(.78, 1, .42) * line * .35;
  col += vec3(.78, 1, .42) * (1. - pow(max(0., 1. - length(n) * .6), 8.)) * .35;
  col += pow(max(0., dot(normalize(vec3(-n, 1)), normalize(vec3(.4, .6, 1)))), 60.) * .8;
  gl_FragColor = vec4(col, 1);
}`
const g = canvas.getContext('webgl')
const shader = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); return s }
const prog = g.createProgram()
g.attachShader(prog, shader(g.VERTEX_SHADER, 'attribute vec2 q; void main() { gl_Position = vec4(q, 0, 1); }'))
g.attachShader(prog, shader(g.FRAGMENT_SHADER, FS)); g.linkProgram(prog); g.useProgram(prog)
g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW)
g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0)
const U = name => g.getUniformLocation(prog, name)

const buf = new Float32Array(48)
const draw = () => {
  const d = Math.min(devicePixelRatio, 1.5) * 0.6, W = Math.round(canvas.clientWidth * d), H = Math.round(canvas.clientHeight * d)
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; g.viewport(0, 0, W, H) }
  const t = clock()
  drops.forEach((d, i) => buf.set([d.x * W / H, d.y, t - d.t0, d.amp], i * 4))
  g.uniform2f(U('res'), W, H); g.uniform1f(U('time'), still ? 0 : t); g.uniform1f(U('aspect'), W / H); g.uniform4fv(U('drops'), buf)
  g.drawArrays(g.TRIANGLES, 0, 3); requestAnimationFrame(draw)
}
requestAnimationFrame(draw)
```

A ripple here is four numbers: where it fell, when, and how strong it is. The shader turns the time since it fell into a ring that spreads outwards and adds every ring together into the height of the water; the slope of that height bends the grid underneath and lights the crests. mugitu has one job: `tweenTo(d, { amp: [amp, 0] })`, so each ring fades as it grows.

Twelve ripple objects are reused in turn, so the shader always gets a fixed-size array and nothing is created while you play. Moving the pointer drops a small ripple at most every 90 ms, which reads as a wake behind your hand; a click drops a stone four times stronger that takes four seconds to die out. With reduced motion the pond lies flat.
