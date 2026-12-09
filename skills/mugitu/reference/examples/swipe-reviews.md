---
title: Swipe reviews
lead: A stack of customer reviews. Throw the top one left or right; it flies off with the speed of your hand and the next one steps up.
category: Gesture
tags: Gesture, Sequence
word: swipe.
order: 18
---

```html demo
<section class="reviews">
  <header>
    <p class="kicker">Nestwell mattresses · 4.8 from 2,184 reviews</p>
    <h1>Don't take our word for it.</h1>
  </header>
  <div class="stack">
    <article class="review" data-drag-demo><p class="stars">★★★★★</p><p class="q">“First night I slept through since the baby. Firm without being a plank.”</p><p class="who">Maya R. · Leeds</p></article>
    <article class="review"><p class="stars">★★★★★</p><p class="q">“Arrived rolled up, took ten minutes. My back stopped complaining in a week.”</p><p class="who">Tom A. · Bristol</p></article>
    <article class="review"><p class="stars">★★★★☆</p><p class="q">“A little warm in July, otherwise the best money I spent this year.”</p><p class="who">Inés G. · Valencia</p></article>
    <article class="review"><p class="stars">★★★★★</p><p class="q">“We tried it for the full 100 nights. We kept it.”</p><p class="who">Ola &amp; Ben · Oslo</p></article>
  </div>
  <a class="cta" href="#" data-cta>Read all 2,184 reviews</a>
</section>
```

```css demo
body { padding: 0; display: block }
.reviews { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 30px; padding: 6vh 6vw; text-align: center; overflow: hidden }
.kicker { font: 600 13px ui-monospace, monospace; color: #fff447; margin: 0 0 10px }
h1 { font-size: clamp(30px, 5vw, 58px); line-height: .95; letter-spacing: -.03em; margin: 0 }
.stack { position: relative; width: min(380px, 86vw); height: 260px; touch-action: pan-y }
.review { position: absolute; inset: 0; padding: 26px; border-radius: 22px; background: #f4f1e6; color: #050505; text-align: left; display: flex; flex-direction: column; cursor: grab; user-select: none; box-shadow: 0 20px 40px rgba(0, 0, 0, .4) }
.stars { margin: 0; color: #c9a400; letter-spacing: 2px }
.q { margin: 14px 0 auto; font-size: 20px; font-weight: 700; line-height: 1.3; letter-spacing: -.01em }
.who { margin: 0; font: 600 13px ui-monospace, monospace; color: #5b584f }
.cta { padding: 14px 26px; border-radius: 999px; background: #fff447; color: #050505; font: 800 16px system-ui, sans-serif; text-decoration: none }
```

```js demo
import { set, setter, tweenTo, sequence, spring } from 'mugitu'
import { gesture } from 'mugitu/gesture'
import { fling } from 'mugitu/fling'

const stack = document.querySelector('.stack')
let cards = [...stack.children]
const still = matchMedia('(prefers-reduced-motion: reduce)').matches

// the deck: each card a little smaller and lower than the one above it
const layout = () => {
  const s = sequence({ defaults: { duration: still ? 0 : 0.45, easing: 'out3' } })
  cards.forEach((c, i) => {
    c.style.zIndex = cards.length - i
    s.tweenTo(c, { scale: 1 - i * 0.05, y: i * 14, opacity: i < 3 ? 1 : 0 }, '<')
  })
}
layout()

let x = 0, setX = null, setR = null
gesture({
  target: stack,
  input: 'pointer touch',
  on: {
    press: () => { x = 0; setX = setter(cards[0], 'x', 'px'); setR = setter(cards[0], 'rotate', 'deg') },
    drag: g => { if (!cards.length) return; x += g.dx; setX(x); setR(x / 18) },
    release: g => {
      const top = cards[0]
      if (!top) return
      // far enough, or thrown fast enough: off it goes, at the speed of the hand
      if (Math.abs(x) > 110 || Math.abs(g.vx) > 700) {
        const dir = Math.sign(x || g.vx)
        cards.shift()
        layout() // the next card steps up while this one flies
        tweenTo(top, { rotate: dir * 24, duration: 0.5 })
        fling(top, {
          x: { velocity: dir * Math.max(Math.abs(g.vx), 900), land: dir * (innerWidth + 200) },
          decay: 1800,
          duration: { max: 0.7 }, // it only has to leave the screen
          onComplete: () => { set(top, { x: 0, rotate: 0 }); cards.push(top); layout() } // back under the deck
        })
      } else {
        tweenTo(top, { x: 0, rotate: 0, easing: spring({ stiffness: 260, damping: 18 }) })
      }
    }
  }
})
```

`gesture` hears the pointer and the finger on the stack and reports each frame's movement; `setter` writes it to the top card at once, with a little rotation. On release the card either springs back or is thrown: `fling` takes the hand's velocity from `gesture` and slows it down until the card has left the screen. The moment it leaves, a sequence lays the rest of the deck out again so the next card steps up; when the throw lands, the card goes back under the deck.
