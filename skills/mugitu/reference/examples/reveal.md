---
title: Day into night
lead: Two pictures of the same street; the night one wipes across the day one as you scroll.
category: Reveal
tags: Scroll
word: wipe.
order: 3
---

```html demo
<p class="scroll-hint">scroll inside ↓</p>
<header class="intro"><p class="kicker">Lumen · smart street lighting</p><h1>Same street.<br>Half the power.</h1></header>
<section class="compare">
  <div class="scene day" aria-label="The street by day">
    <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="1600" height="1000" fill="#9fd3f5"/><circle cx="1260" cy="190" r="90" fill="#fff3a8"/>
      <path d="M0 520 h220 v-260 h180 v180 h160 v-320 h220 v260 h200 v-200 h240 v300 h180 v-160 h200 v540 H0Z" fill="#c9c2b6"/>
      <path d="M0 760 H1600 V1000 H0Z" fill="#6f6a62"/><path d="M0 860 H1600" stroke="#f4f1e6" stroke-width="10" stroke-dasharray="60 50"/>
    </svg>
    <span class="label">6 pm</span>
  </div>
  <div class="scene night" aria-label="The street at night">
    <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="1600" height="1000" fill="#070b1c"/><circle cx="1260" cy="190" r="60" fill="#e8e6ff"/>
      <path d="M0 520 h220 v-260 h180 v180 h160 v-320 h220 v260 h200 v-200 h240 v300 h180 v-160 h200 v540 H0Z" fill="#141a2e"/>
      <g fill="#ffd36b"><rect x="260" y="320" width="30" height="40"/><rect x="620" y="260" width="30" height="40"/><rect x="680" y="380" width="30" height="40"/><rect x="1060" y="420" width="30" height="40"/><rect x="1240" y="520" width="30" height="40"/></g>
      <path d="M0 760 H1600 V1000 H0Z" fill="#202231"/>
      <g fill="#fff447" opacity=".22"><path d="M300 700 L 220 1000 H 380Z"/><path d="M800 700 L 720 1000 H 880Z"/><path d="M1300 700 L 1220 1000 H 1380Z"/></g>
    </svg>
    <span class="label">11 pm</span>
  </div>
  <div class="edge"></div>
</section>
<section class="after"><p>Lights brighten only when someone walks by.</p><a class="cta" href="#" data-cta>Talk to sales</a></section>
```

```css demo
body { padding: 0; font-family: system-ui, sans-serif }
.intro { min-height: 60vh; display: grid; align-content: center; padding: 0 8vw }
.kicker { font: 600 13px ui-monospace, monospace; color: #fff447; margin: 0 0 12px }
h1 { font-size: clamp(34px, 6vw, 72px); line-height: .95; letter-spacing: -.03em; margin: 0 }
.compare { position: relative; height: 100vh; overflow: hidden }
.scene { position: absolute; inset: 0 }
.scene svg { width: 100%; height: 100% }
.label { position: absolute; top: 44px; font: 700 14px ui-monospace, monospace; padding: 6px 12px; border-radius: 999px; background: #050505cc }
.day .label { left: 24px } .night .label { right: 24px }
.edge { position: absolute; top: 0; bottom: 0; left: 0; width: 3px; background: #fff447; box-shadow: 0 0 24px #fff447; display: none }
.after { min-height: 70vh; display: grid; place-items: center; font-size: 22px; color: #b3ae9f }
.cta { display: inline-block; margin-top: 18px; padding: 14px 24px; border-radius: 999px; background: #fff447; color: #050505; font: 700 16px system-ui, sans-serif; text-decoration: none }
```

```js demo
import { sequence, set } from 'mugitu'
import 'mugitu/scroll'
import 'mugitu/pin'

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  set('.edge', { display: 'block' })
  sequence({ scroll: { el: '.compare', pin: true, to: '+=150%', attached: true }, defaults: { easing: 'linear' } })
    .tweenFromTo('.night', { clipPath: ['inset(0% 0% 0% 100%)', 'inset(0% 0% 0% 0%)'] })
    .tweenFromTo('.edge', { left: ['100%', '0%'] }, '<')
}
```

The night scene sits on top of the day one; `clip-path: inset()` decides how much of it shows. The glowing edge moves with it, so the wipe reads as one line sweeping across. With reduced motion the night scene is simply shown.
