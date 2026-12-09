---
title: Shake to reveal
lead: A spring sale button that stays locked until you hit it hard, three times, with a ball.
category: Physics
tags: Physics
word: shake.
order: 7
---

```html demo
<section class="promo">
  <div class="copy">
    <p class="kicker">Courtside · Spring drop</p>
    <h1>Three hard shots<br>open the sale.</h1>
    <p class="sub">Throw a ball at the button. Each clean hit fills the bar.</p>
  </div>
  <i class="ball" style="left:8%;top:12%"></i>
  <i class="ball pink" style="left:18%;top:4%"></i>
  <i class="ball cream" style="left:28%;top:16%"></i>
  <a class="cta" href="#" data-cta>Unlock 20% off<span class="bar"></span></a>
</section>
```

```css demo
body { padding: 0 }
.promo { position: relative; width: 100%; height: 100vh; overflow: hidden }
.copy { position: absolute; left: 6vw; top: 8vh; max-width: 520px; pointer-events: none }
.kicker { font: 600 13px ui-monospace, monospace; color: #fff447; margin: 0 0 10px }
h1 { font-size: clamp(32px, 5.5vw, 64px); line-height: .95; letter-spacing: -.03em; margin: 0 }
.sub { color: #b3ae9f; margin: 14px 0 0 }
.ball { position: absolute; width: 56px; height: 56px; border-radius: 50%; background: #fff447; cursor: grab }
.ball.pink { background: #e02bd1 } .ball.cream { background: #f4f1e6 }
.cta { position: absolute; right: 8vw; bottom: 0; overflow: hidden; padding: 20px 30px; border-radius: 18px 18px 0 0; background: #1a1913; border: 1.5px solid #3a3830; border-bottom: 0; color: #f4f1e6; font: 800 20px system-ui, sans-serif; text-decoration: none }
.cta .bar { position: absolute; left: 0; bottom: 0; width: 100%; height: 5px; background: #fff447; transform-origin: left; transform: scaleX(0) }
.cta.open { background: #fff447; border-color: #fff447; color: #050505 }
```

```js demo
import { tweenTo, tweenFromTo, spring } from 'mugitu'
import { physics } from 'mugitu/physics'

const cta = document.querySelector('.cta'), bar = cta.querySelector('.bar'), sub = document.querySelector('.sub')
const open = () => { cta.classList.add('open'); cta.firstChild.textContent = 'Get 20% off →' }
let hits = 0

physics({
  stage: '.promo',
  bodies: '.ball',
  statics: '.cta',
  bounce: 0.6,
  pointer: { grab: true },
  on: { hit: ({ speed, a, b }) => {
    if (speed < 700 || (a !== cta && b !== cta) || hits === 3) return
    hits++
    tweenFromTo(cta, { rotate: [hits % 2 ? -6 : 6, 0], easing: spring({ stiffness: 320, damping: 7 }) })
    tweenTo(bar, { scaleX: hits / 3, duration: 0.4 })
    if (hits === 3) open()
  } }
})

// nobody has to play to shop: with reduced motion the sale is open from the start
if (matchMedia('(prefers-reduced-motion: reduce)').matches) { hits = 3; open() }
// a click while locked shakes it and says so; a second click opens it anyway, nobody has to play to shop
let asked = false
cta.addEventListener('click', e => {
  if (hits >= 3) return
  if (asked) { hits = 3; open(); return }
  e.preventDefault(); asked = true
  sub.textContent = 'Or press it again to skip the game.'
  tweenFromTo(cta, { x: [-8, 0], easing: spring({ stiffness: 600, damping: 8 }) })
})
```

The button is a static body, so the balls bounce off it like off a wall. `on.hit` gets the speed of every contact and the two elements that touched; a hit only counts when one of them is the button and it was fast. The bar is one `scaleX` tween per hit.
