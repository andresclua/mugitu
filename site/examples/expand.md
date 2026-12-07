---
title: Image to full screen
lead: A framed picture opens up until it is the whole screen, then the headline lands on it.
category: Expand
tags: Scroll
word: open.
order: 1
---

```html demo
<p class="scroll-hint">scroll inside ↓</p>
<header class="intro">
  <p class="kicker">Nordic Light Tours · Winter 2027</p>
  <h1>Chase the aurora<br>where the roads end.</h1>
</header>
<section class="stage">
  <figure class="pic">
    <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#03101f"/><stop offset="1" stop-color="#0b3242"/></linearGradient>
        <linearGradient id="au" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6dffb3" stop-opacity="0"/><stop offset=".5" stop-color="#6dffb3" stop-opacity=".85"/><stop offset="1" stop-color="#2fd0c4" stop-opacity="0"/></linearGradient>
        <filter id="blur"><feGaussianBlur stdDeviation="18"/></filter>
      </defs>
      <rect width="1600" height="1000" fill="url(#sky)"/>
      <path d="M-50 420 C 300 180, 600 520, 900 300 S 1400 160, 1700 360 L 1700 520 C 1350 330, 1000 640, 700 470 S 200 380, -50 600 Z" fill="url(#au)" filter="url(#blur)"/>
      <path d="M100 360 C 400 250, 700 420, 1000 260 S 1450 240, 1650 300 L 1650 380 C 1400 330, 1100 470, 800 380 S 300 380, 100 460 Z" fill="#b48cff" opacity=".35" filter="url(#blur)"/>
      <path d="M0 760 L 220 560 L 360 690 L 560 470 L 760 700 L 940 560 L 1160 740 L 1360 590 L 1600 760 L 1600 1000 L 0 1000 Z" fill="#06121a"/>
      <path d="M0 860 L 300 760 L 600 840 L 900 750 L 1200 850 L 1600 780 L 1600 1000 L 0 1000 Z" fill="#020a0f"/>
    </svg>
    <figcaption>Seven nights in Tromsø<br><small>from €1,890</small></figcaption>
  </figure>
</section>
<section class="after"><p>Small groups, warm cabins and a guide who knows where the sky clears.</p><a class="cta" href="#" data-cta>Book the trip</a></section>
```

```css demo
body { padding: 0; font-family: system-ui, sans-serif }
.intro { min-height: 70vh; display: grid; align-content: center; padding: 0 8vw }
.kicker { font: 600 13px ui-monospace, monospace; color: #6dffb3; margin: 0 0 12px }
h1 { font-size: clamp(34px, 6vw, 72px); line-height: .95; letter-spacing: -.03em; margin: 0 }
.stage { height: 100vh; display: grid; place-items: center; overflow: hidden }
.pic { position: relative; width: 100%; height: 100%; margin: 0 }
.pic svg { width: 100%; height: 100% }
figcaption { position: absolute; left: 6vw; bottom: 8vh; font-size: clamp(28px, 4.5vw, 60px); font-weight: 800; line-height: 1; letter-spacing: -.02em }
figcaption small { font: 600 16px ui-monospace, monospace; color: #6dffb3 }
.after { min-height: 80vh; display: grid; place-items: center; padding: 0 8vw; font-size: 22px; color: #b3ae9f }
.cta { display: inline-block; margin-top: 18px; padding: 14px 24px; border-radius: 999px; background: #fff447; color: #050505; font: 700 16px system-ui, sans-serif; text-decoration: none }
```

```js demo
import { sequence } from 'mugitu'
import 'mugitu/scroll'
import 'mugitu/pin'

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  sequence({ scroll: { el: '.stage', pin: true, to: '+=150%', attached: true } })
    .tweenFromTo('.pic', { clipPath: ['inset(28% 30% round 28px)', 'inset(0% 0% round 0px)'], easing: 'inOut2' })
    .tweenFrom('figcaption', { y: 40, autoAlpha: 0, duration: 0.4 })
}
```

The picture is drawn at full size from the start; the tween only opens a `clip-path` window on it, so nothing reflows and the image stays sharp. The section is pinned for one and a half screens while the window grows, then the caption rises.
