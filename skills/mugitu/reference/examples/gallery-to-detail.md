---
title: Gallery to detail
lead: A lookbook. Press a look and its picture flies from the grid into the big frame, then the name, the price and the pieces come in after it.
category: Alter
tags: Alter, Sequence
word: look.
order: 21
---

```html demo
<section class="lookbook">
  <header>
    <p class="kicker">Fieldwear · spring looks</p>
    <h1>Pick a look.</h1>
  </header>
  <div class="layout">
    <div class="grid">
      <button class="look" style="--top:#fff447;--bottom:#3b4b8a" data-name="Market morning" data-price="214" data-items="Linen overshirt|Wide chinos|Canvas tote"></button>
      <button class="look" style="--top:#e02bd1;--bottom:#2b2a24" data-name="Gallery night" data-price="268" data-items="Silk shirt|Pleated trousers|Loafers"></button>
      <button class="look" style="--top:#6dffb3;--bottom:#f4f1e6" data-name="Garden party" data-price="189" data-items="Knit polo|Cream shorts|Espadrilles"></button>
      <button class="look" style="--top:#f4f1e6;--bottom:#8a5a3b" data-name="Studio day" data-price="176" data-items="Heavy tee|Work pants|Cap"></button>
      <button class="look" style="--top:#ff9a5c;--bottom:#3b4b8a" data-name="Coast road" data-price="231" data-items="Field jacket|Denim|Boots"></button>
      <button class="look" style="--top:#8fb8ff;--bottom:#f4f1e6" data-name="Long lunch" data-price="198" data-items="Oxford shirt|Chinos|Sneakers"></button>
    </div>
    <article class="detail">
      <div class="slot look" style="--top:#fff447;--bottom:#3b4b8a"></div>
      <div class="info">
        <h2 class="name">Market morning</h2>
        <p class="price">$214 for the look</p>
        <ul class="items"><li>Linen overshirt</li><li>Wide chinos</li><li>Canvas tote</li></ul>
        <a class="cta" href="#" data-cta>Shop the look</a>
      </div>
    </article>
  </div>
</section>
```

```css demo
body { padding: 0; display: block }
.lookbook { min-height: 100vh; padding: 6vh 5vw; display: flex; flex-direction: column; justify-content: center; gap: 24px }
.kicker { font: 600 13px ui-monospace, monospace; color: #fff447; margin: 0 0 10px }
h1 { font-size: clamp(30px, 5vw, 58px); line-height: .95; letter-spacing: -.03em; margin: 0 }
.layout { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); gap: 28px; align-items: start }
.grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px }
.look { display: block; width: 100%; aspect-ratio: 3 / 4; padding: 0; border: 1px solid #2b2a24; border-radius: 14px; cursor: pointer;
  background:
    radial-gradient(circle at 50% 20%, #e8c4a0 0 8%, transparent 8.5%),
    linear-gradient(var(--top), var(--top)) 50% 38% / 42% 26% no-repeat,
    linear-gradient(var(--bottom), var(--bottom)) 50% 80% / 30% 36% no-repeat,
    #1a1913 }
.look:hover, .look:focus-visible { border-color: #f4f1e6 }
.look.flyer { position: fixed; z-index: 10; margin: 0; pointer-events: none }
.detail { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 20px; align-items: end }
.slot { cursor: default; border-radius: 20px }
.name { font-size: clamp(24px, 3vw, 36px); letter-spacing: -.02em; margin: 0 0 6px }
.price { color: #fff447; font: 700 16px ui-monospace, monospace; margin: 0 0 14px }
.items { margin: 0 0 20px; padding: 0; list-style: none; color: #b3ae9f }
.items li { padding: 6px 0; border-top: 1px solid #2b2a24 }
.cta { display: inline-block; padding: 14px 24px; border-radius: 999px; background: #fff447; color: #050505; font: 800 16px system-ui, sans-serif; text-decoration: none }
@media (max-width: 760px) { .layout { grid-template-columns: 1fr } .detail { order: -1; grid-template-columns: 120px 1fr; align-items: center } .name { font-size: 22px } .items { display: none } }
```

```js demo
import { sequence } from 'mugitu'
import { alter } from 'mugitu/alter'

const slot = document.querySelector('.slot'), name = document.querySelector('.name')
const price = document.querySelector('.price'), items = document.querySelector('.items')
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
let busy = false

const show = look => {
  slot.style.cssText = look.getAttribute('style')
  name.textContent = look.dataset.name
  price.textContent = `$${look.dataset.price} for the look`
  items.innerHTML = look.dataset.items.split('|').map(t => `<li>${t}</li>`).join('')
}

document.querySelectorAll('.grid .look').forEach(look => look.addEventListener('click', () => {
  if (busy) return
  if (still) { show(look); return }
  busy = true
  // a copy of the thumbnail, laid exactly over it, flies onto the big frame
  const r = look.getBoundingClientRect(), flyer = look.cloneNode()
  flyer.classList.add('flyer')
  Object.assign(flyer.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' })
  document.body.append(flyer)

  sequence({ onComplete: () => { busy = false } })
    .tweenTo('.info > *', { opacity: 0, y: -8, duration: 0.2, lag: 0.03 })
    .add(alter.fit(flyer, slot, { duration: 0.6, easing: 'inOut3' }), '<')
    .call(() => { show(look); flyer.remove() })
    .tweenFromTo('.info > *', { opacity: [0, 1], y: [14, 0], duration: 0.4, lag: 0.06, easing: 'out3' })
}))
```

The flying picture is a copy of the thumbnail placed exactly over it. `alter.fit` animates it onto the big frame: same place, same size, so it lands where the frame already is. A sequence holds the order: the old text fades while the picture flies, then a `call` swaps the content and removes the copy, and the new name, price and pieces come in one after another.
