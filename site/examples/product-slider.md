---
title: Product slider
lead: Throw the cards, or turn the wheel. The bar follows, each name comes in letter by letter, and Buy now always knows which pack you are looking at.
category: Gesture
tags: Gesture, Drag, Split
word: throw.
order: 13
---

```html demo
<section class="shop">
  <header>
    <p class="kicker">Trailmark · new season</p>
    <h1>Packs for the long way round.</h1>
  </header>
  <div class="window">
    <div class="track" data-drag-demo>
      <article class="card" data-price="129" style="--c:#fff447"><div class="pack"></div><h2>Ridge 28</h2><p>Day pack · 28 L</p></article>
      <article class="card" data-price="189" style="--c:#e02bd1"><div class="pack"></div><h2>Summit 40</h2><p>Overnight · 40 L</p></article>
      <article class="card" data-price="89" style="--c:#f4f1e6"><div class="pack"></div><h2>Commute 18</h2><p>City · 18 L</p></article>
      <article class="card" data-price="249" style="--c:#6dffb3"><div class="pack"></div><h2>Traverse 55</h2><p>Multi-day · 55 L</p></article>
      <article class="card" data-price="59" style="--c:#8fb8ff"><div class="pack"></div><h2>Sling 6</h2><p>Hip pack · 6 L</p></article>
      <article class="card" data-price="159" style="--c:#ff9a5c"><div class="pack"></div><h2>Canyon 32</h2><p>Hydration · 32 L</p></article>
    </div>
  </div>
  <footer>
    <div class="progress"><i></i></div>
    <a class="cta" href="#" data-cta>Buy now · $129</a>
  </footer>
</section>
```

```css demo
body { padding: 0; display: block }
.shop { min-height: 100vh; display: flex; flex-direction: column; justify-content: center; gap: 28px; padding: 6vh 0; overflow: hidden }
header, footer { padding: 0 6vw }
.kicker { font: 600 13px ui-monospace, monospace; color: #fff447; margin: 0 0 10px }
h1 { font-size: clamp(30px, 5vw, 60px); line-height: .95; letter-spacing: -.03em; margin: 0; max-width: 14ch }
.window { padding: 0 6vw }
.track { display: flex; gap: 20px; width: max-content; touch-action: pan-y }
/* room after the last card, so every card, the last one too, can stop at the left edge */
.track::after { content: ""; flex: none; width: max(0px, calc(88vw - min(300px, 72vw) - 20px)) }
.card { width: min(300px, 72vw); flex: none; padding: 20px; border-radius: 22px; background: #121210; border: 1px solid #2b2a24; user-select: none }
.pack { height: 220px; border-radius: 16px; background: radial-gradient(circle at 50% 120%, color-mix(in srgb, var(--c), transparent 70%), transparent 70%), #1a1913; position: relative }
.pack::before { content: ""; position: absolute; left: 30%; right: 30%; top: 16%; bottom: 10%; border-radius: 45% 45% 18px 18px / 35% 35% 18px 18px; background: var(--c) }
.pack::after { content: ""; position: absolute; left: 38%; right: 38%; top: 42%; height: 18%; border-radius: 8px; background: rgba(0, 0, 0, .25) }
.card h2 { font-size: 26px; letter-spacing: -.02em; margin: 16px 0 2px }
.card p { margin: 0; color: #b3ae9f; font-size: 14px }
footer { display: flex; align-items: center; gap: 24px; flex-wrap: wrap }
.progress { flex: 1 1 200px; height: 4px; border-radius: 2px; background: #2b2a24; overflow: hidden }
.progress i { display: block; height: 100%; background: #fff447; transform-origin: left; transform: scaleX(0) }
.cta { padding: 14px 26px; border-radius: 999px; background: #fff447; color: #050505; font: 800 17px system-ui, sans-serif; text-decoration: none }
```

```js demo
import { tweenTo, tweenFromTo } from 'mugitu'
import { drag } from 'mugitu/drag'
import { gesture } from 'mugitu/gesture'
import { split } from 'mugitu/split'
import { clamp, snap } from 'mugitu/utils'

const track = document.querySelector('.track'), bar = document.querySelector('.progress i')
const cta = document.querySelector('.cta'), cards = [...track.children]
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const step = () => cards[1].offsetLeft - cards[0].offsetLeft // card width + gap
const last = () => -(track.scrollWidth - track.parentElement.clientWidth + parseFloat(getComputedStyle(track.parentElement).paddingLeft) * 2)
const names = cards.map(c => split(c.querySelector('h2'), 'chars'))
let current = 0

// the bar and the button follow the track's position
const sync = x => {
  bar.style.transform = `scaleX(${Math.min(1, x / last())})`
  const i = clamp(0, cards.length - 1, Math.round(-x / step()))
  if (i === current) return
  current = i
  cta.textContent = `Buy now · $${cards[i].dataset.price}`
  if (!still) tweenFromTo(names[i].chars, { yPercent: [110, 0], opacity: [0, 1], lag: 0.03, duration: 0.5, easing: 'out3' })
}

const d = drag(track, {
  axis: 'x',
  within: { x: { min: last(), max: 0 } },
  fling: true,
  snap: { x: v => snap(step(), v) },
  on: { drag: () => sync(d.x), fling: () => sync(d.x) }
})

// the wheel moves one card at a time
let busy = false
const go = i => {
  if (busy) return
  busy = true
  tweenTo(track, {
    x: clamp(last(), 0, -i * step()),
    duration: still ? 0 : 0.6,
    easing: 'out3',
    onUpdate: () => { d.refresh(); sync(d.x) }, // the drag reads the tweened position
    onComplete: () => { busy = false }
  })
}
gesture({ target: '.window', input: 'wheel', threshold: 12, on: { down: () => go(current + 1), right: () => go(current + 1), up: () => go(current - 1), left: () => go(current - 1) } })
```

Three modules share one track. `drag` moves it with the pointer, throws it with `fling` and lands it on a card with `snap`, rounding to the card width with `snap()` from utils. `gesture` hears the wheel and moves one card per turn with a tween. Both call `sync`, which sets the bar from the position and, when the centered card changes, updates Buy now and brings that card's name in from its `split` letters.
