---
title: Clear the path
lead: A pricing hero buried under boxes. Move them off the button and it wakes up.
category: Physics
tags: Physics
word: clear.
order: 11
---

```html demo
<section class="hero">
  <div class="copy">
    <p class="kicker">Stackline · project tracking</p>
    <h1>Less in the way.</h1>
    <p class="sub">14 days free, no card. <b class="left">Drag the boxes off the button.</b></p>
  </div>
  <div class="cover"></div>
  <a class="cta" href="#" data-cta>Start free trial</a>
</section>
```

```css demo
body { padding: 0 }
.hero { position: relative; width: 100%; height: 100vh; overflow: hidden }
.copy { position: absolute; left: 0; right: 0; top: 9vh; text-align: center; padding: 0 6vw; pointer-events: none }
.kicker { font: 600 13px ui-monospace, monospace; color: #fff447; margin: 0 0 10px }
h1 { font-size: clamp(36px, 6vw, 76px); line-height: .95; letter-spacing: -.03em; margin: 0 }
.sub { color: #b3ae9f; margin: 14px 0 0 } .left { color: #f4f1e6 }
.cta { position: absolute; left: calc(50% - 120px); bottom: 0; width: 240px; padding: 22px 0 26px; border-radius: 22px 22px 0 0; text-align: center; background: #1a1913; color: #8d8a7f; font: 800 20px system-ui, sans-serif; text-decoration: none; --glow: 0;
  box-shadow: 0 0 calc(var(--glow) * 60px) calc(var(--glow) * 6px) rgba(255, 244, 71, .45) }
.cta.free { background: #fff447; color: #050505 }
.cover { position: absolute; left: calc(50% - 130px); bottom: 0; width: 260px; height: 240px; pointer-events: none }
.crate { position: absolute; width: 54px; height: 54px; border-radius: 8px; background: #e02bd1; cursor: grab; display: grid; place-items: center; font: 600 10px ui-monospace, monospace; color: #050505 }
.crate:nth-child(3n) { background: #f4f1e6 } .crate:nth-child(3n+1) { background: #d9cf6e }
```

```js demo
import { tweenTo, spring } from 'mugitu'
import { physics } from 'mugitu/physics'

const hero = document.querySelector('.hero'), cta = document.querySelector('.cta'), left = document.querySelector('.left')
const labels = ['setup', 'invoices', 'emails', 'sheets', 'meetings', 'logins']

// six boxes stacked on the button
labels.forEach((t, i) => {
  const el = document.createElement('div'); el.className = 'crate'; el.textContent = t
  el.style.left = `calc(50% - 81px + ${(i % 3) * 54}px)`; el.style.bottom = 72 + Math.floor(i / 3) * 54 + 'px'
  hero.appendChild(el)
})

const world = physics({ stage: hero, bodies: '.crate', statics: '.cta', pointer: { grab: true } })
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const set = n => {
  if (still) n = 0 // with reduced motion the button is free from the start
  cta.classList.toggle('free', n === 0)
  left.textContent = n ? `${n} box${n > 1 ? 'es' : ''} in the way.` : 'All clear.'
  tweenTo(cta, { '--glow': n ? 0 : 1, scale: n ? 1 : 1.06, duration: 0.5, easing: n ? 'out3' : spring({ stiffness: 260, damping: 9 }) })
}
world.sensor('.cover', { on: { change: set } })
set(6)

// a click while boxes are on it throws them off; a second click goes through, nobody has to play to sign up
let thrown = false
cta.addEventListener('click', e => {
  if (cta.classList.contains('free') || thrown) return
  e.preventDefault(); thrown = true
  hero.querySelectorAll('.crate').forEach((el, i) => world.push(el, { x: (i % 2 ? 1 : -1) * (700 + i * 90), y: -1100, spin: 300 }))
})
```

The button is a static body and the area above it is a sensor. Every time a box enters or leaves that area, `change` gets the new count, and the line above and the button's glow follow it. Clicking the button while it is covered throws every box to the sides, and a second click goes through, so nobody is stuck behind a puzzle. With reduced motion the button is free from the start.
