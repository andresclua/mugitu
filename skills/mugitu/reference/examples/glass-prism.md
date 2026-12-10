---
title: Glass prism
lead: A piece of glass you can throw. Drag it and let go and it keeps spinning with the speed of your hand; click and it melts into the next shape. Red, green and blue bend by different amounts, so the stripes behind it split.
category: Gesture
tags: WebGL, Gesture, Drag
word: throw.
order: 25
---

```html demo
<main class="hero" data-drag-demo=".deg">
  <canvas aria-label="A glass cube over orange, blue and cream stripes; drag to spin it, click to change its shape" role="img"></canvas>
  <section class="copy">
    <p class="kicker">Facet · optical glass, cut to order</p>
    <h1>Bend the <em>light.</em></h1>
    <p class="sub">Prisms, lenses and paperweights, ground and polished in one piece.</p>
    <a class="cta" href="#" data-cta>Shop the glass</a>
  </section>
  <p class="hint">drag and throw · click to reshape · <span class="deg">000°</span></p>
</main>
```

```css demo
@font-face { font-family: Instrument; src: url(/examples/img/InstrumentSerif-Regular.ttf) }
@font-face { font-family: Instrument; font-style: italic; src: url(/examples/img/InstrumentSerif-Italic.ttf) }
body { padding: 0; display: block; overflow: hidden; background: #120a04 }
.hero { position: fixed; inset: 0; cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none }
.hero:active { cursor: grabbing }
canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block }
.copy { position: absolute; left: 6vw; bottom: 9vh; max-width: 480px; pointer-events: none; text-shadow: 0 1px 18px rgba(0, 0, 0, .5) }
.kicker { font: 13px ui-monospace, monospace; letter-spacing: .12em; text-transform: uppercase; color: #ff8a3d; margin: 0 0 12px }
h1 { font: 400 clamp(44px, 7vw, 96px)/.95 Instrument, Georgia, serif; letter-spacing: -.02em; margin: 0 }
.sub { color: #e6d8c8; margin: 14px 0 20px }
.cta { pointer-events: auto; display: inline-block; padding: 12px 22px; border-radius: 999px; background: #f4f1e6; color: #050505; font-weight: 700; text-decoration: none; text-shadow: none }
.hint { position: absolute; right: 6vw; bottom: 9vh; margin: 0; font: 12px ui-monospace, monospace; color: #ff8a3d; pointer-events: none }
@media (max-width: 640px) { .hint { top: 20px; bottom: auto } }
```

```js demo
import { sequence, tweenTo } from 'mugitu'
import { gesture } from 'mugitu/gesture'

const canvas = document.querySelector('canvas'), hero = document.querySelector('.hero'), deg = document.querySelector('.deg')
const still = matchMedia('(prefers-reduced-motion: reduce)').matches

// what mugitu moves: the tilt (rx, ry), the shape (0 cube, 1 diamond, 2 ring) and how much the colours split
const st = { rx: 0, ry: 0, shape: 0, disp: 1 }

let moved = false
gesture({ target: hero, input: 'pointer touch', dragThreshold: 4, ignore: 'a', on: {
  press: () => { moved = false },
  // while you drag, the glass is in your hand: no tween, just the distance
  drag: g => { moved = true; st.ry += g.dx * 0.01; st.rx += g.dy * 0.01 },
  // let go: the speed of your hand becomes how far it keeps turning
  end: g => tweenTo(st, { ry: `+=${g.vx * 0.0012}`, rx: `+=${g.vy * 0.0012}`, duration: still ? 0 : 1.4, easing: 'out3' }),
  // a click that was not a drag: the next shape, with an overshoot, and a burst of colour
  click: () => moved || sequence()
    .tweenTo(st, { shape: (Math.round(st.shape) + 1) % 3, duration: still ? 0 : 1.1, easing: 'outBack' })
    .tweenTo(st, { disp: [2.4, 1], duration: still ? 0 : 1.4, easing: 'out3' }, '<')
} })

// ---- WebGL: raymarch the shape, refract the stripes through it once per colour
const FS = `precision highp float;
uniform vec2 res; uniform float time, shape, rx, ry, disp;
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float box(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - .06; }
float oct(vec3 p, float s) { p = abs(p); return (p.x + p.y + p.z - s) * .57735; }
float tor(vec3 p, vec2 t) { return length(vec2(length(p.xz) - t.x, p.y)) - t.y; }
float map(vec3 p) { p.yz *= rot(rx + .35); p.xz *= rot(ry + time * .15);
  return mix(mix(box(p, vec3(.6)), oct(p, 1.05), clamp(shape, 0., 1.)), tor(p.xzy, vec2(.72, .28)), clamp(shape - 1., 0., 1.)); }
vec3 nrm(vec3 p) { vec2 e = vec2(.002, 0); return normalize(vec3(map(p + e.xyy) - map(p - e.xyy), map(p + e.yxy) - map(p - e.yxy), map(p + e.yyx) - map(p - e.yyx))); }
vec3 bg(vec2 q) {
  float x = (q.x * .8 + q.y * .35) * 3. + time * .05, s = fract(x), id = mod(floor(x), 3.);
  vec3 c = id < 1. ? vec3(1, .54, .24) : id < 2. ? vec3(.18, .42, 1) : vec3(1, .93, .82);
  return mix(vec3(.07, .04, .02), c, smoothstep(0., .03, s) * smoothstep(.42, .39, s)); }
void main() {
  vec2 uv = (gl_FragCoord.xy - .5 * res) / min(res.x, res.y);
  uv.x -= res.x > res.y ? .35 : 0.; uv.y -= res.x > res.y ? 0. : .25; // leave room for the copy
  vec3 ro = vec3(0, 0, res.x > res.y ? 4.2 : 3.9), rd = normalize(vec3(uv, -1.6));
  float t = 0., d; bool hit = false;
  for (int i = 0; i < 80; i++) { d = map(ro + rd * t); if (d < .001) { hit = true; break; } t += d * .9; if (t > 8.) break; }
  vec3 col = bg(uv) * .45;
  if (hit) { vec3 p = ro + rd * t, n = nrm(p); float sp = .04 * disp;
    vec3 rr = refract(rd, n, .667 - sp), rg = refract(rd, n, .667), rb = refract(rd, n, .667 + sp);
    vec2 m = uv * .8; col = vec3(bg(m + rr.xy * 1.1).r, bg(m + rg.xy * 1.1).g, bg(m + rb.xy * 1.1).b);
    float fr = pow(1. - max(dot(n, -rd), 0.), 4.); vec3 r = reflect(rd, n);
    col = col * .92 + fr * .7 + pow(max(r.y, 0.), 24.) * .9; }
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

const draw = now => {
  const d = Math.min(devicePixelRatio, 1.5) * 0.75, W = Math.round(canvas.clientWidth * d), H = Math.round(canvas.clientHeight * d)
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; g.viewport(0, 0, W, H) }
  g.uniform2f(U('res'), W, H); g.uniform1f(U('time'), still ? 0 : now / 1000)
  for (const k of ['shape', 'rx', 'ry', 'disp']) g.uniform1f(U(k), st[k])
  deg.textContent = String(Math.round(((st.ry * 180 / Math.PI) % 360 + 360) % 360)).padStart(3, '0') + '°'
  g.drawArrays(g.TRIANGLES, 0, 3); requestAnimationFrame(draw)
}
requestAnimationFrame(draw)
```

While you drag, nothing is tweened: `drag` adds the distance straight to `rx` and `ry`, so the glass sits in your hand. On `end`, `gesture` hands over the velocity of the release, and one `tweenTo` with `'+=…'` keeps turning it by an amount proportional to that speed, slowing with `out3`. A slow release barely moves; a flick spins it twice.

The shape is a single number. The shader blends a rounded cube, a diamond and a ring by `shape` (0, 1, 2), so `outBack` overshoots into the next one and settles. `gesture` only calls `click` when the press didn't turn into a drag, and the same `sequence()` bursts `disp`, the gap between how red, green and blue bend, from 2.4 back to 1.
