---
title: A gallery that slides
lead: Scroll down and the projects pass sideways, with a bar that tells you how far you are.
category: Horizontal
tags: Scroll
word: slide.
order: 5
---

```html demo
<p class="scroll-hint">scroll inside ↓</p>
<header class="intro"><p class="kicker">Studio Hale · selected work</p><h1>Five projects,<br>one long wall.</h1></header>
<section class="gallery">
  <div class="track">
    <article class="card" style="--a:#ff7a59;--b:#ffd36b"><div class="art"></div><h2>Saltwater</h2><p>Identity · 2026</p></article>
    <article class="card" style="--a:#3d5afe;--b:#8ef0ff"><div class="art"></div><h2>Kinfolk Rooms</h2><p>Web · 2026</p></article>
    <article class="card" style="--a:#1b5e20;--b:#c6ff8a"><div class="art"></div><h2>Field Notes</h2><p>Editorial · 2025</p></article>
    <article class="card" style="--a:#e02bd1;--b:#ffb3ec"><div class="art"></div><h2>Neon Choir</h2><p>Campaign · 2025</p></article>
    <article class="card" style="--a:#fff447;--b:#ff9f1c"><div class="art"></div><h2>Sunday Bread</h2><p>Packaging · 2024</p></article>
  </div>
  <div class="progress"><i></i></div>
</section>
<section class="after"><p>Have a project in mind? hello@studiohale.example</p><a class="cta" href="#" data-cta>Start a project</a></section>
```

```css demo
body { padding: 0; font-family: system-ui, sans-serif }
.intro { min-height: 60vh; display: grid; align-content: center; padding: 0 8vw }
.kicker { font: 600 13px ui-monospace, monospace; color: #fff447; margin: 0 0 12px }
h1 { font-size: clamp(34px, 6vw, 72px); line-height: .95; letter-spacing: -.03em; margin: 0 }
.gallery { position: relative; height: 100vh; overflow: hidden; display: flex; align-items: center }
.track { display: flex; gap: 3vw; padding: 0 8vw; width: max-content }
.card { width: min(46vw, 460px); flex: none; margin: 0 }
.art { aspect-ratio: 4 / 3; border-radius: 18px; background: radial-gradient(circle at 30% 30%, var(--b), transparent 55%), linear-gradient(135deg, var(--a), #050505) }
.card h2 { font-size: clamp(22px, 2.6vw, 34px); margin: 14px 0 2px; letter-spacing: -.02em }
.card p { margin: 0; color: #8d8b84; font: 600 13px ui-monospace, monospace }
.progress { position: absolute; left: 8vw; right: 8vw; bottom: 6vh; height: 3px; background: #2b2a24 }
.progress i { display: block; height: 100%; background: #fff447; transform-origin: left; transform: scaleX(1) }
.after { min-height: 70vh; display: grid; place-items: center; font-size: 22px; color: #b3ae9f; padding: 0 8vw; text-align: center }
@media (max-width: 600px) { .card { width: 72vw } }
@media (prefers-reduced-motion: reduce) { .gallery { overflow-x: auto } .progress { display: none } }
.cta { display: inline-block; margin-top: 18px; padding: 14px 24px; border-radius: 999px; background: #fff447; color: #050505; font: 700 16px system-ui, sans-serif; text-decoration: none }
```

```js demo
import { sequence } from 'mugitu'
import 'mugitu/scroll'
import 'mugitu/pin'

const track = document.querySelector('.track')
const distance = () => track.scrollWidth - innerWidth

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  sequence({ scroll: { el: '.gallery', pin: true, to: () => '+=' + distance(), attached: true }, defaults: { easing: 'linear' } })
    .tweenTo(track, { x: () => -distance() })
    .tweenFromTo('.progress i', { scaleX: [0, 1] }, '<')
}
```

The pin lasts exactly as long as the track is wider than the screen: `to` and `x` are functions, so both are measured again when the window changes size. With reduced motion the gallery is a plain sideways scroller.
