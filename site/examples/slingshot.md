---
title: Slingshot
lead: Pull the stone back and let go. Knock three cans off the shelf and the coupon is yours. Drawn on a canvas.
category: Physics
tags: Physics
word: aim.
order: 12
---

```html demo
<section class="arcade">
  <canvas></canvas>
  <div class="card">
    <p class="kicker">Popfizz · summer cans</p>
    <p class="msg">Knock 3 cans off</p>
    <p class="score"><b>0</b> / 3</p>
    <a class="cta" href="#" data-cta>Use coupon</a>
  </div>
</section>
```

```css demo
body { padding: 0 }
.arcade { position: relative; width: 100%; height: 100vh; overflow: hidden }
canvas { display: block; width: 100%; height: 100%; touch-action: none; cursor: grab }
.card { position: absolute; left: 6vw; top: 7vh; pointer-events: none }
.kicker { font: 600 12px ui-monospace, monospace; color: #b3ae9f; margin: 0 0 8px }
.msg { font-size: clamp(24px, 4vw, 40px); font-weight: 800; letter-spacing: -.02em; margin: 0 }
.score { font: 700 18px ui-monospace, monospace; color: #fff447; margin: 6px 0 14px }
.score b { display: inline-block }
.cta { pointer-events: auto; display: inline-block; padding: 12px 20px; border-radius: 999px; background: #3a3830; color: #f4f1e6; font: 700 15px system-ui, sans-serif; text-decoration: none }
.won .cta { background: #fff447; color: #050505 }
```

```js demo
import { engine, tweenFromTo } from 'mugitu'
import { physics } from 'mugitu/physics'

const cv = document.querySelector('canvas'), ctx = cv.getContext('2d')
const card = document.querySelector('.card'), msg = card.querySelector('.msg'), score = card.querySelector('.score b')
const w = cv.width = cv.clientWidth, h = cv.height = cv.clientHeight

// the world is plain objects; the canvas draws them
const fork = { x: Math.max(w * 0.18, 90), y: h * 0.66 }
const stone = { x: fork.x, y: fork.y, radius: 16, density: 5 }
const shelf = { width: Math.min(240, w * 0.4), height: 14, y: h * 0.74 }
shelf.x = Math.min(w * 0.74, w - shelf.width / 2 - 60) // room to fall off
const cans = Array.from({ length: 6 }, (_, i) => ({ x: shelf.x + (i % 3 - 1) * 46, y: shelf.y - 30 - Math.floor(i / 3) * 46, width: 36, height: 44 }))

const world = physics({ stage: cv, bodies: [stone, ...cans], statics: [shelf], pointer: { grab: true } })
let band = world.link([fork.x, fork.y], stone, { length: 0, stiffness: 400, damping: 20 }), down = 0

// let go far enough from the fork: the band is cut and the stone flies back past it
cv.addEventListener('pointerup', () => {
  if (!band || Math.hypot(stone.x - fork.x, stone.y - fork.y) < 30) return
  world.unlink(band); band = null
  world.push(stone, { x: (fork.x - stone.x) * 18, y: (fork.y - stone.y) * 18 })
  setTimeout(reload, 2200)
})
// a new stone on the fork
function reload() {
  world.remove(stone)
  Object.assign(stone, { x: fork.x, y: fork.y, rotation: 0 })
  world.add(stone)
  band = world.link([fork.x, fork.y], stone, { length: 0, stiffness: 400, damping: 20 })
}

const win = () => { card.classList.add('won'); msg.textContent = 'Your coupon: FIZZ-15' }
const rect = (b, c) => { ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rotation || 0); ctx.fillStyle = c; ctx.fillRect(-b.width / 2, -b.height / 2, b.width, b.height); ctx.restore() }
engine.add(() => {
  ctx.clearRect(0, 0, w, h)
  rect(shelf, '#3a3830')
  ctx.strokeStyle = '#8d8a7f'; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath() // the fork
  ctx.moveTo(fork.x, h); ctx.lineTo(fork.x, fork.y + 50); ctx.lineTo(fork.x - 22, fork.y); ctx.moveTo(fork.x, fork.y + 50); ctx.lineTo(fork.x + 22, fork.y); ctx.stroke()
  cans.forEach((b, i) => rect(b, i % 2 ? '#e02bd1' : '#f4f1e6'))
  if (band) { ctx.strokeStyle = '#b3ae9f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(fork.x - 22, fork.y); ctx.lineTo(stone.x, stone.y); ctx.lineTo(fork.x + 22, fork.y); ctx.stroke() }
  ctx.fillStyle = '#fff447'; ctx.beginPath(); ctx.arc(stone.x, stone.y, 16, 0, 7); ctx.fill()
  const n = cans.filter(b => b.y > shelf.y + 20).length
  if (n === down) return
  down = n; score.textContent = Math.min(n, 3)
  tweenFromTo(score, { scale: [1.7, 1], duration: 0.5, easing: 'out3' })
  if (n >= 3 && !card.classList.contains('won')) win()
}, 'render')

// with reduced motion the coupon is there without playing
if (matchMedia('(prefers-reduced-motion: reduce)').matches) win()
```

Nothing here is an element: the stone, the cans and the shelf are plain objects, and the world writes `x`, `y` and `rotation` on them. A function in the engine's `render` phase draws them every frame. The band is a spring link from the fork to the stone; letting go cuts it and pushes the stone the other way, harder the further you pulled. Two seconds later the stone is taken out of the world and added again on the fork.
