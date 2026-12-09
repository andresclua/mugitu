---
title: Steps that stay
lead: The section holds still while three steps take turns, and the screen beside them follows.
category: Pin
tags: Scroll
word: hold.
order: 2
---

```html demo
<p class="scroll-hint">scroll inside ↓</p>
<header class="intro"><p class="kicker">Ledger · for small studios</p><h1>Invoices in three steps.</h1></header>
<section class="how">
  <div class="steps">
    <div class="bar"><i></i></div>
    <article class="step"><span>01</span><h2>Log the hours</h2><p>Start a timer from the menu bar. Ledger files it under the right client.</p></article>
    <article class="step"><span>02</span><h2>Review the draft</h2><p>Every Friday a draft invoice waits for you, rates and taxes already in.</p></article>
    <article class="step"><span>03</span><h2>Get paid</h2><p>Send it with one click. Clients pay by card; you see it land.</p></article>
  </div>
  <div class="phone">
    <div class="screen s1"><b>Timer</b><em>03:42:10</em><small>Acme · Brand refresh</small></div>
    <div class="screen s2"><b>Draft #214</b><em>€4,180.00</em><small>12 entries · 21% VAT</small></div>
    <div class="screen s3"><b>Paid</b><em>€4,180.00</em><small>Acme · just now</small></div>
  </div>
</section>
<section class="after"><p>No spreadsheets. Try it free for 30 days.</p><a class="cta" href="#" data-cta>Start invoicing free</a></section>
```

```css demo
body { padding: 0; font-family: system-ui, sans-serif }
.intro { min-height: 60vh; display: grid; align-content: center; padding: 0 8vw }
.kicker { font: 600 13px ui-monospace, monospace; color: #fff447; margin: 0 0 12px }
h1 { font-size: clamp(34px, 6vw, 72px); line-height: .95; letter-spacing: -.03em; margin: 0 }
.how { height: 100vh; display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 6vw; padding: 0 8vw }
.steps { position: relative; height: 240px }
.step { position: absolute; inset: 0 0 auto 28px; visibility: hidden }
.step:first-of-type { visibility: visible }
.step span { font: 600 14px ui-monospace, monospace; color: #fff447 }
.step h2 { font-size: clamp(28px, 4vw, 48px); margin: 6px 0 10px; letter-spacing: -.02em }
.step p { color: #b3ae9f; font-size: 18px; max-width: 34ch; margin: 0 }
.bar { position: absolute; left: 0; top: 0; width: 3px; height: 100%; background: #2b2a24 }
.bar i { display: block; height: 100%; background: #fff447; transform-origin: top; transform: scaleY(0.33) }
.phone { position: relative; width: min(240px, 30vw); aspect-ratio: 9 / 18; border: 10px solid #1d1c19; border-radius: 34px; background: #0d0d0b; overflow: hidden }
.screen { position: absolute; inset: 0; display: grid; align-content: center; justify-items: center; gap: 6px; text-align: center; padding: 16px }
.screen b { font-size: 14px; color: #b3ae9f; font-weight: 600 }
.screen em { font: 800 clamp(20px, 3vw, 30px) ui-monospace, monospace; font-style: normal }
.screen small { color: #8d8b84 }
.s1 { background: #14130f } .s2 { background: #1b1830; visibility: hidden } .s3 { background: #10261a; visibility: hidden }
.s3 em { color: #6dffb3 }
.after { min-height: 70vh; display: grid; place-items: center; font-size: 22px; color: #b3ae9f }
@media (max-width: 600px) { .how { grid-template-columns: 1fr; gap: 24px; align-content: center } .phone { width: 150px } .steps { height: 200px } }
.cta { display: inline-block; margin-top: 18px; padding: 14px 24px; border-radius: 999px; background: #fff447; color: #050505; font: 700 16px system-ui, sans-serif; text-decoration: none }
```

```js demo
import { sequence } from 'mugitu'
import 'mugitu/scroll'
import 'mugitu/pin'

const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const how = sequence({ paused: still, scroll: still ? undefined : { el: '.how', pin: true, to: '+=200%', attached: true } })
  .tweenTo('.step:nth-of-type(1)', { autoAlpha: 0, y: -30, duration: 0.3 }, 1)
  .tweenFromTo('.step:nth-of-type(2)', { autoAlpha: [0, 1], y: [30, 0], duration: 0.3 }, '<')
  .tweenFromTo('.s2', { autoAlpha: [0, 1], scale: [1.08, 1], duration: 0.3 }, '<')
  .tweenTo('.bar i', { scaleY: 0.66, duration: 0.3 }, '<')
  .tweenTo('.step:nth-of-type(2)', { autoAlpha: 0, y: -30, duration: 0.3 }, 2)
  .tweenFromTo('.step:nth-of-type(3)', { autoAlpha: [0, 1], y: [30, 0], duration: 0.3 }, '<')
  .tweenFromTo('.s3', { autoAlpha: [0, 1], scale: [1.08, 1], duration: 0.3 }, '<')
  .tweenTo('.bar i', { scaleY: 1, duration: 0.3 }, '<')
  .set({}, {}, 3)
if (still) how.progress = 1 // reduced motion: the last step, no movement
```

One sequence drives everything. Its children sit at times 1 and 2, so each step gets the same share of the scroll, and the empty `set` at 3 keeps the last step on screen before the pin lets go.
