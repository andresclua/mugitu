---
title: Launch hero
lead: A product launch page. The headline rises word by word, the subtitle unscrambles until it reads, and a line draws itself around the button.
category: Split
tags: Split, Text, SVG, Sequence
word: launch.
order: 15
---

```html demo
<section class="hero">
  <p class="kicker">Halo · shipping spring 2027</p>
  <h1>The ring that keeps your phone in your pocket.</h1>
  <p class="sub">Calls, cards and calm in one ring.</p>
  <div class="ctabox">
    <svg class="frame" viewBox="0 0 280 76" preserveAspectRatio="none" aria-hidden="true"><rect x="2" y="2" width="276" height="72" rx="36" /></svg>
    <a class="cta" href="#" data-cta>Join the waitlist</a>
  </div>
  <p class="fine">12,480 people ahead of you. No spam, one email when it ships.</p>
</section>
```

```css demo
body { padding: 0; display: block }
.hero { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 6vh 6vw;
  background: radial-gradient(ellipse at 50% 110%, #2a2410 0%, transparent 60%) }
.kicker { font: 600 13px ui-monospace, monospace; color: #fff447; margin: 0 0 16px }
h1 { font-size: clamp(36px, 7vw, 92px); line-height: .95; letter-spacing: -.04em; margin: 0; max-width: 13ch }
h1 > * { padding-bottom: .14em; margin-bottom: -.14em } /* the word masks: room for g, y, p */
.sub { font: 500 clamp(17px, 2vw, 22px) ui-monospace, monospace; color: #b3ae9f; margin: 22px 0 34px; min-height: 1.5em }
.ctabox { position: relative; width: 280px; height: 76px; display: grid; place-items: center }
.frame { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible }
.frame rect { fill: none; stroke: #fff447; stroke-width: 2 }
.cta { padding: 16px 30px; border-radius: 999px; background: #fff447; color: #050505; font: 800 18px system-ui, sans-serif; text-decoration: none }
.fine { color: #8d8a7f; font-size: 13px; margin: 22px 0 0 }
```

```js demo
import { sequence } from 'mugitu'
import { split } from 'mugitu/split'
import 'mugitu/text'
import 'mugitu/svg'

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const { words } = split('h1', 'words', { mask: 'words' })
  const sub = document.querySelector('.sub'), text = sub.textContent
  sub.textContent = ''

  sequence()
    .tweenFrom(words, { yPercent: 110, duration: 0.8, lag: 0.06, easing: 'out4' })
    .tweenTo(sub, { scramble: { value: text, chars: 'upper' }, duration: 1.2 }, '-=0.3')
    .tweenFrom('.frame rect', { trace: 0, duration: 1.1, easing: 'inOut2' }, '<0.4')
    .tweenFrom('.fine', { opacity: 0, y: 10, duration: 0.5 }, '-=0.4')
}
```

One sequence runs the whole entrance. `split` cuts the headline into words, each inside a mask, so they rise from under a line. The subtitle starts empty and `scramble` resolves random letters into the real sentence. `trace: 0` draws the rounded rectangle around the button from nothing to its full length. With reduced motion none of it runs and the page shows its final state.
