---
title: Checkout done
lead: Press Pay. The button folds into a check, confetti flies, and the order summary slides in with what to do next.
category: SVG
tags: SVG, Launch, Sequence
word: paid.
order: 16
---

```html demo
<section class="checkout">
  <div class="order">
    <p class="kicker">Oakroast Coffee · checkout</p>
    <h1 class="title">Two bags, ground for filter.</h1>
    <p class="line"><span>Kenya Gichathaini · 250 g</span><b>$19.00</b></p>
    <p class="line"><span>House blend · 1 kg</span><b>$42.00</b></p>
    <p class="line total"><span>Total</span><b>$61.00</b></p>
    <button class="pay" type="button">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path class="icon" d="M3 6 H21 V18 H3 Z M3 10 H21" /><path class="check" d="M5 12.5 L10 17.5 L19 7" /></svg>
      <span>Pay $61.00</span>
    </button>
    <div class="done">
      <p class="note">Paid. Roasting Monday, at your door by Thursday.</p>
      <a class="cta" href="#" data-cta data-cta-later>Track your order</a>
    </div>
  </div>
  <div class="confetti" aria-hidden="true"></div>
</section>
```

```css demo
body { padding: 0; display: block }
.checkout { position: relative; min-height: 100vh; display: grid; place-items: center; padding: 6vh 6vw; overflow: hidden }
.order { position: relative; width: min(440px, 100%); padding: 28px; border-radius: 22px; background: #121210; border: 1px solid #2b2a24; z-index: 1 }
.kicker { font: 600 12px ui-monospace, monospace; color: #fff447; margin: 0 0 8px }
.title { font-size: 26px; letter-spacing: -.02em; margin: 0 0 18px }
.line { display: flex; justify-content: space-between; align-items: baseline; margin: 0; padding: 10px 0; border-top: 1px solid #2b2a24; color: #b3ae9f }
.line b { color: #f4f1e6 } .total b { font-size: 20px }
.pay { display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; height: 56px; margin-top: 18px; border: 0; border-radius: 999px; background: #fff447; color: #050505; font: 800 17px system-ui, sans-serif; overflow: hidden }
.pay svg { width: 24px; height: 24px; flex: none }
.pay path { fill: none; stroke: #050505; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round }
.pay .check { visibility: hidden }
.done { margin-top: 18px; display: none }
.note { margin: 0 0 14px; color: #b3ae9f }
.cta { display: inline-block; padding: 14px 24px; border-radius: 999px; background: #f4f1e6; color: #050505; font: 700 16px system-ui, sans-serif; text-decoration: none }
.confetti { position: absolute; inset: 0; pointer-events: none; z-index: 2 }
.confetti i { position: absolute; width: 10px; height: 14px; border-radius: 2px }
```

```js demo
import { sequence, tweenTo } from 'mugitu'
import 'mugitu/svg'
import 'mugitu/physics/launch'

const pay = document.querySelector('.pay'), label = pay.querySelector('span'), done = document.querySelector('.done')
const confetti = document.querySelector('.confetti'), still = matchMedia('(prefers-reduced-motion: reduce)').matches

// confetti: thrown from the button with launch, a formula you could scrub
const burst = () => {
  const b = pay.getBoundingClientRect(), c = confetti.getBoundingClientRect()
  const bits = Array.from({ length: 36 }, (_, i) => {
    const el = document.createElement('i')
    el.style.left = b.left - c.left + b.width / 2 + 'px'; el.style.top = b.top - c.top + 'px'
    el.style.background = ['#fff447', '#e02bd1', '#f4f1e6', '#6dffb3'][i % 4]
    return confetti.appendChild(el)
  })
  tweenTo(bits, { launch: { speed: () => 500 + Math.random() * 600, angle: () => -90 + (Math.random() - 0.5) * 110, gravity: 1400, air: 0.05 }, duration: 1.8 })
  tweenTo(bits, { rotate: () => (Math.random() - 0.5) * 720, opacity: 0, duration: 1.8, easing: 'in2', onComplete: () => bits.forEach(el => el.remove()) })
}

const finish = () => { label.textContent = 'Paid'; if (!still) label.style.display = 'none'; done.style.display = 'block'; pay.disabled = true }

pay.addEventListener('click', () => {
  if (still) return
  sequence()
    .tweenTo(label, { opacity: 0, duration: 0.15 })
    .tweenTo(pay, { width: 56, marginLeft: 'auto', marginRight: 'auto', duration: 0.45, easing: 'inOut3' })
    .tweenTo('.pay .icon', { morph: '.pay .check', duration: 0.5, easing: 'inOut3' }, '-=0.1')
    .call(burst)
    .call(finish)
    .tweenFrom(done, { y: 16, opacity: 0, duration: 0.5, easing: 'out3' })
})

// with reduced motion the order is already paid when the page opens
if (still) { tweenTo('.pay .icon', { morph: '.pay .check', duration: 0 }); finish() }
```

A sequence plays the whole moment in order: the label fades, the button narrows into a circle, and the card icon becomes a check with `morph`. At that point it calls `burst`, which throws 36 bits of confetti with `launch` (speed and angle are functions, so each bit gets its own), and then the summary slides in. Nothing waits on a timer; each step starts when the one before it ends.
