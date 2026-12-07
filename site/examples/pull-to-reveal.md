---
title: Pull to reveal
lead: A lamp on a chain. Pull it hard and the page switches to dark mode.
category: Physics
tags: Physics
word: pull.
order: 9
---

```html demo
<section class="room">
  <div class="copy">
    <p class="kicker">Inkwell · writing app</p>
    <h1>Write at night<br>without the glare.</h1>
    <a class="cta" href="#" data-cta data-cta-action>Try dark mode</a>
  </div>
  <div class="chain"></div>
  <div class="handle">pull</div>
</section>
```

```css demo
body { padding: 0; background: #f4f1e6; color: #050505; transition: none }
.room { position: relative; width: 100%; height: 100vh; overflow: hidden; --dark: 0;
  background: color-mix(in srgb, #f4f1e6, #050505 calc(var(--dark) * 100%));
  color: color-mix(in srgb, #050505, #f4f1e6 calc(var(--dark) * 100%)) }
.copy { position: absolute; left: 6vw; top: 10vh; max-width: 46vw }
.kicker { font: 600 13px ui-monospace, monospace; margin: 0 0 10px; opacity: .7 }
h1 { font-size: clamp(30px, 5vw, 60px); line-height: .95; letter-spacing: -.03em; margin: 0 }
.cta { display: inline-block; margin-top: 22px; padding: 14px 24px; border-radius: 999px; background: #050505; color: #f4f1e6; font: 700 16px system-ui, sans-serif; text-decoration: none }
.room.dark .cta { background: #fff447; color: #050505 }
.knot { position: absolute; width: 10px; height: 10px; border-radius: 50%; background: #8d8a7f }
.handle { position: absolute; width: 64px; height: 64px; border-radius: 18px; background: #e02bd1; color: #050505; display: grid; place-items: center; font: 700 13px ui-monospace, monospace; cursor: grab; user-select: none }
@media (max-width: 600px) { .copy { max-width: none; right: 6vw; top: auto; bottom: 8vh } }
```

```js demo
import { tweenTo } from 'mugitu'
import { physics } from 'mugitu/physics'

const room = document.querySelector('.room'), handle = document.querySelector('.handle'), cta = document.querySelector('.cta')
const ax = room.clientWidth * (innerWidth > 600 ? 0.72 : 0.5), step = 16, n = 10

// the chain: ten knots, each a rod's length from the one above
const knots = Array.from({ length: n }, (_, i) => {
  const k = document.createElement('i'); k.className = 'knot'
  k.style.left = ax - 5 + 'px'; k.style.top = (i + 1) * step - 5 + 'px'
  return room.appendChild(k)
})
handle.style.left = ax - 32 + 'px'; handle.style.top = n * step + 20 + 'px'

const world = physics({ stage: room, air: 0.012, pointer: { grab: '.handle' } })
world.add(knots, { group: 'chain' })
world.add(handle, { group: 'chain', rotate: false })
knots.forEach((k, i) => world.link(i ? knots[i - 1] : [ax, 0], k, { length: step, rigid: true }))
world.link(knots.at(-1), handle, { length: 52, stiffness: 140, damping: 6 })

const rest = n * step + 52
let dark = false
const flip = () => {
  dark = !dark
  room.classList.toggle('dark', dark)
  cta.textContent = dark ? 'Back to light' : 'Try dark mode'
  tweenTo(room, { '--dark': +dark, duration: 0.8, easing: 'inOut2' })
}
handle.addEventListener('pointerup', () => {
  const y = world.bodies.find(b => b.el === handle).y
  if (y > rest + 60) flip() // a short tug does nothing
})
// the button does the same, for anyone who would rather not pull
cta.addEventListener('click', e => { e.preventDefault(); flip() })
```

The chain is ten small bodies joined by rigid links, hung from a fixed point of the stage, with the handle on a spring at the end. All of them share a `group`, so the chain does not collide with itself. On release, the handle's height says whether it was a real pull. The colors are one CSS variable tweened from 0 to 1.
