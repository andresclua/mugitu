---
title: Drop it in
lead: A shop where you throw the products into the cart, and the cart counts them and adds up the total.
category: Physics
tags: Physics
word: drop.
order: 8
---

```html demo
<section class="shop">
  <div class="copy">
    <p class="kicker">Fieldnotes Supply</p>
    <h1>Pick it up.<br>Drop it in.</h1>
  </div>
  <div class="item" data-price="24" style="left:6%;top:30%"><b>Tee</b><span>$24</span></div>
  <div class="item pink" data-price="18" style="left:20%;top:22%"><b>Cap</b><span>$18</span></div>
  <div class="item cream" data-price="12" style="left:34%;top:34%"><b>Mug</b><span>$12</span></div>
  <div class="cart">
    <i class="wall l"></i><i class="wall r"></i><i class="wall b"></i>
    <div class="zone"></div>
    <p class="total">Your cart is empty</p>
  </div>
  <a class="cta" href="#" data-cta>Checkout</a>
</section>
```

```css demo
body { padding: 0 }
.shop { position: relative; width: 100%; height: 100vh; overflow: hidden }
.copy { position: absolute; left: 6vw; top: 8vh; pointer-events: none }
.kicker { font: 600 13px ui-monospace, monospace; color: #fff447; margin: 0 0 10px }
h1 { font-size: clamp(32px, 5.5vw, 64px); line-height: .95; letter-spacing: -.03em; margin: 0 }
.item { position: absolute; width: 92px; height: 72px; border-radius: 14px; background: #fff447; color: #050505; display: grid; place-content: center; text-align: center; cursor: grab; user-select: none }
.item b { font-size: 18px } .item span { font: 600 12px ui-monospace, monospace }
.item.pink { background: #e02bd1 } .item.cream { background: #f4f1e6 }
.cart { position: absolute; right: 8vw; bottom: 110px; width: min(260px, 46vw); height: 150px }
.wall { position: absolute; background: #3a3830; border-radius: 6px }
.wall.l { left: 0; top: 0; width: 12px; height: 100% } .wall.r { right: 0; top: 0; width: 12px; height: 100% } .wall.b { left: 0; bottom: 0; width: 100%; height: 12px }
.zone { position: absolute; inset: 10px 12px 12px }
.total { position: absolute; left: 0; right: 0; top: calc(100% + 12px); margin: 0; text-align: center; font: 600 14px ui-monospace, monospace; color: #b3ae9f }
.cta { position: absolute; right: 8vw; bottom: 22px; width: min(260px, 46vw); padding: 14px 0; text-align: center; border-radius: 999px; background: #1a1913; color: #8d8a7f; font: 800 18px system-ui, sans-serif; text-decoration: none }
.cta.ready { background: #fff447; color: #050505 }
```

```js demo
import { tweenFromTo, spring } from 'mugitu'
import { physics } from 'mugitu/physics'

const cta = document.querySelector('.cta'), total = document.querySelector('.total')
const shop = document.querySelector('.shop'), cart = document.querySelector('.cart')
let last = 0

// what is in the cart: the products whose center is inside it (body x, y are centers, in stage px)
const update = () => {
  const s = shop.getBoundingClientRect(), c = cart.getBoundingClientRect()
  const inside = world.bodies.filter(b => b.el?.dataset.price &&
    b.x > c.left - s.left && b.x < c.right - s.left && b.y > c.top - s.top - 40 && b.y < c.bottom - s.top)
  const n = inside.length, sum = inside.reduce((t, b) => t + +b.el.dataset.price, 0)
  total.textContent = n ? `${n} item${n > 1 ? 's' : ''} · $${sum}` : 'Your cart is empty'
  cta.classList.toggle('ready', n > 0)
  cta.textContent = n ? `Checkout · $${sum}` : 'Checkout'
  if (n !== last) tweenFromTo(cta, { scale: [1.12, 1], easing: spring({ stiffness: 300, damping: 9 }) })
  last = n
}

const world = physics({ stage: '.shop', bodies: '.item', statics: '.cart .wall', pointer: { grab: true }, on: { rest: update } })
world.sensor('.zone', { on: { change: update } })
```

The cart is three static walls and a sensor inside them. The sensor does not collide; it fires when a product goes in or comes out, and `on.rest` fires once everything has stopped. Both read `world.bodies` and add up the prices of the products inside the cart. The products are plain elements: the world gives them their size and shape from CSS.
