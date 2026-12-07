---
title: Knock down the tower
lead: A game in a newsletter. Topple four crates and the discount code under the blur is yours.
category: Physics
tags: Physics
word: topple.
order: 10
---

```html demo
<section class="game">
  <div class="coupon">
    <p class="kicker">Boxwood Furniture · members only</p>
    <p class="msg">Knock down 4 crates</p>
    <code class="code">TOPPLE-20</code>
    <a class="cta" href="#" data-cta>Claim your code</a>
  </div>
  <span class="count">0 / 4</span>
  <i class="ball" style="left:6%;bottom:0"></i>
  <div class="tower"></div>
</section>
```

```css demo
body { padding: 0 }
.game { position: relative; width: 100%; height: 100vh; overflow: hidden }
.coupon { position: absolute; left: 6vw; top: 7vh; width: min(340px, 80vw); padding: 20px 22px; border-radius: 18px; background: #1a1913; border: 1px solid #3a3830 }
.kicker { font: 600 12px ui-monospace, monospace; color: #b3ae9f; margin: 0 0 8px }
.msg { font-size: 22px; font-weight: 800; letter-spacing: -.02em; margin: 0 }
.code { display: block; margin: 12px 0 14px; font: 700 28px ui-monospace, monospace; letter-spacing: .08em; color: #fff447; filter: blur(9px); user-select: none }
.won .code { filter: none; user-select: text }
.cta { display: inline-block; padding: 12px 20px; border-radius: 999px; background: #3a3830; color: #f4f1e6; font: 700 15px system-ui, sans-serif; text-decoration: none }
.won .cta { background: #fff447; color: #050505 }
.count { position: absolute; right: 6vw; top: 7vh; font: 700 18px ui-monospace, monospace; color: #fff447 }
.ball { position: absolute; width: 50px; height: 50px; border-radius: 50%; background: #f4f1e6; cursor: grab }
.crate { position: absolute; width: 50px; height: 50px; border-radius: 6px; background: #e02bd1; box-shadow: inset 0 0 0 3px #b81fa9 }
```

```js demo
import { tweenFromTo, spring } from 'mugitu'
import { physics } from 'mugitu/physics'

const game = document.querySelector('.game'), coupon = document.querySelector('.coupon')
const count = document.querySelector('.count'), msg = document.querySelector('.msg')

// a tower of eleven crates near the right edge
const x0 = game.clientWidth * (innerWidth > 600 ? 0.68 : 0.62)
for (let r = 0; r < 5; r++) for (let c = 0; c < 2; c++) addCrate(x0 + c * 50 - 50, r * 50)
addCrate(x0 - 25, 250)
function addCrate(left, bottom) {
  const el = document.createElement('div'); el.className = 'crate'
  el.style.left = left + 'px'; el.style.bottom = bottom + 'px'
  game.appendChild(el)
}

const win = () => {
  coupon.classList.add('won'); msg.textContent = 'You earned 20% off'
  tweenFromTo(coupon, { scale: [0.9, 1], rotate: [-4, 0], easing: spring({ stiffness: 200, damping: 11 }) })
}
const world = physics({ stage: game, bodies: '.crate, .ball', bounce: 0.2, pointer: { grab: '.ball' }, on: { rest: check } })
const start = world.bodies.filter(b => b.el?.matches('.crate')).map(b => [b, b.x, b.y])

// runs each time everything has stopped moving: a crate that moved 40 px is down
function check() {
  const down = start.filter(([b, x, y]) => Math.hypot(b.x - x, b.y - y) > 40).length
  count.textContent = `${Math.min(down, 4)} / 4`
  if (down >= 4 && !coupon.classList.contains('won')) win()
}

// with reduced motion the code is yours without playing
if (matchMedia('(prefers-reduced-motion: reduce)').matches) win()
```

Only the ball can be grabbed (`pointer: { grab: '.ball' }`); the crates are bodies that stack and tip over. `on.rest` fires when every body has gone to sleep, which is the right moment to count: each crate's distance from where it started says whether it fell.
