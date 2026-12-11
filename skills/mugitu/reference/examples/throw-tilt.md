---
title: Cards that feel the throw
lead: A sneaker drop where the cards lean into the pointer's speed, and spring back upright when it stops.
category: Follow
tags: Follow, Utils
word: lean.
order: 29
---

```html demo
<section class="drop">
  <header><p class="kicker">Drop 07 · Friday 10:00</p><h1>Run light.</h1></header>
  <div class="cards">
    <article class="card"><div class="shoe" style="--c:#fff447"></div><b>Cirrus</b><span>€140</span></article>
    <article class="card"><div class="shoe" style="--c:#e02bd1"></div><b>Stratus</b><span>€155</span></article>
    <article class="card"><div class="shoe" style="--c:#7ad7f0"></div><b>Nimbus</b><span>€170</span></article>
    <article class="card"><div class="shoe" style="--c:#f4f1e6"></div><b>Cumulus</b><span>€185</span></article>
  </div>
  <a class="cta" href="#" data-cta>Get notified</a>
  <p class="read mono" aria-hidden="true"></p>
</section>
```

```css demo
body { padding: 0; display: block }
.drop { position: relative; min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 36px; padding: 6vh 5vw; overflow: hidden; text-align: center }
.kicker { font: 600 13px ui-monospace, monospace; color: #fff447; margin: 0 0 8px }
h1 { font-size: clamp(40px, 8vw, 96px); line-height: .9; letter-spacing: -.04em; margin: 0 }
.cards { display: flex; flex-wrap: wrap; justify-content: center; gap: 20px }
.card { width: 170px; padding: 18px; border: 1px solid #2b2a24; border-radius: 18px; background: #121212; display: grid; gap: 4px; text-align: left; transform-origin: 50% 100% }
.shoe { height: 110px; border-radius: 60% 40% 18px 18px / 70% 60% 18px 18px; background: var(--c); margin-bottom: 10px }
.card b { font-size: 17px } .card span { color: #b3ae9f; font-size: 14px }
.cta { padding: 16px 30px; border-radius: 999px; background: #fff447; color: #050505; font: 800 16px system-ui, sans-serif; text-decoration: none }
.read { position: absolute; right: 24px; bottom: 18px; margin: 0; color: #6f6b60; font-size: 12px }
```

```js demo
import { engine, set } from 'mugitu'
import { damp, pointer, clamp } from 'mugitu/utils'

const cards = [...document.querySelectorAll('.card')], read = document.querySelector('.read')
const p = pointer(), still = matchMedia('(prefers-reduced-motion: reduce)').matches
let lean = 0, lift = 0

engine.add(dt => {
  // sideways speed becomes a lean of up to 14°; damp eases toward it, so a stop springs back upright
  lean = damp(lean, still ? 0 : clamp(-14, 14, p.vx / 120), 9, dt)
  lift = damp(lift, still ? 0 : clamp(0, 18, p.speed / 160), 9, dt)
  cards.forEach((c, i) => set(c, { rotate: lean * (1 - i * 0.12), y: -lift * (1 - i * 0.1), skewX: -lean * 0.4 }))
  read.textContent = `vx ${p.vx.toFixed(0)} px/s · lean ${lean.toFixed(1)}°`
})
```

The lean comes straight from the pointer's sideways velocity, `vx` from `pointer()`, turned into degrees and capped with `clamp`. `damp` eases the cards toward that angle every frame. When the pointer stops, `vx` falls to 0 and the same `damp` brings the cards back upright, with no extra code for the way back.

Each card leans a little less than the one before it, so the row moves like a wave and not as one block. With reduced motion the cards stay put.
