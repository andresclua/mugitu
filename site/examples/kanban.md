---
title: Kanban
lead: A board you can use. Drag a card to another column and every other card slides into its new place.
category: Drag
tags: Drag, Alter
word: move.
order: 17
---

```html demo
<section class="board">
  <header>
    <div>
      <p class="kicker">Tasklane · sprint 14</p>
      <h1>Ship the spring catalog.</h1>
    </div>
    <a class="cta" href="#" data-cta>Try the board free</a>
  </header>
  <div class="cols">
    <div class="col" data-col="todo"><h2>To do <span class="n"></span></h2><div class="list">
      <article class="kcard" data-drag-demo><b>Shoot the new mugs</b><span class="tag pink">Photo</span></article>
      <article class="kcard"><b>Write product copy</b><span class="tag">Copy</span></article>
      <article class="kcard"><b>Price the bundles</b><span class="tag green">Sales</span></article>
    </div></div>
    <div class="col" data-col="doing"><h2>Doing <span class="n"></span></h2><div class="list">
      <article class="kcard"><b>Catalog layout</b><span class="tag pink">Design</span></article>
      <article class="kcard"><b>Fix checkout on iOS</b><span class="tag blue">Dev</span></article>
    </div></div>
    <div class="col" data-col="done"><h2>Done <span class="n"></span></h2><div class="list">
      <article class="kcard"><b>Pick the spring colors</b><span class="tag pink">Design</span></article>
    </div></div>
  </div>
</section>
```

```css demo
body { padding: 0; display: block }
.board { min-height: 100vh; padding: 6vh 5vw; display: flex; flex-direction: column; gap: 26px }
header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: end; gap: 18px }
.kicker { font: 600 13px ui-monospace, monospace; color: #fff447; margin: 0 0 10px }
h1 { font-size: clamp(28px, 4.5vw, 52px); line-height: .95; letter-spacing: -.03em; margin: 0 }
.cta { padding: 14px 24px; border-radius: 999px; background: #fff447; color: #050505; font: 800 16px system-ui, sans-serif; text-decoration: none }
.cols { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; align-items: start }
.col { padding: 14px; border-radius: 18px; background: #0f0f0d; border: 1px solid #2b2a24; transition: border-color .2s }
.col.over { border-color: #fff447 }
.col h2 { font: 700 14px ui-monospace, monospace; color: #b3ae9f; margin: 2px 4px 12px }
.col .n { color: #8d8a7f }
.list { display: flex; flex-direction: column; gap: 10px; min-height: 80px }
.kcard { display: flex; flex-direction: column; gap: 10px; padding: 14px; border-radius: 12px; background: #1a1913; border: 1px solid #2b2a24; user-select: none }
.kcard b { font-size: 15px }
.tag { align-self: start; padding: 3px 8px; border-radius: 999px; font: 600 11px ui-monospace, monospace; background: #fff447; color: #050505 }
.tag.pink { background: #e02bd1 } .tag.green { background: #6dffb3 } .tag.blue { background: #8fb8ff }
@media (max-width: 640px) { .cols { grid-template-columns: 1fr } }
```

```js demo
import { set } from 'mugitu'
import { drag } from 'mugitu/drag'
import { alter } from 'mugitu/alter'

const cols = [...document.querySelectorAll('.col')]
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const counts = () => cols.forEach(c => { c.querySelector('.n').textContent = c.querySelectorAll('.kcard').length })
const colAt = ({ x, y }) => document.elementsFromPoint(x, y).find(el => el.matches('.col'))
counts()

document.querySelectorAll('.kcard').forEach(card => {
  const d = drag(card, {
    on: {
      drag: () => cols.forEach(c => c.classList.toggle('over', c === colAt(d.pointer))),
      end: () => {
        const to = colAt(d.pointer) || card.closest('.col')
        cols.forEach(c => c.classList.remove('over'))
        // measure every card, move this one in the DOM, then animate all of them from where they were
        alter('.kcard', () => {
          set(card, { x: 0, y: 0 })
          to.querySelector('.list').append(card)
          counts()
        }, { duration: still ? 0 : 0.5, easing: 'out3', onComplete: () => d.refresh() })
      }
    }
  })
})
```

Each card is a `drag`. While it moves, the column under the pointer lights up. On release, `alter` does the rest: it measures every card, runs the change (the card's drag offset back to zero and the card appended to its new column), measures again and animates each card from its old box to its new one. The cards that only shifted because of the move slide too.
