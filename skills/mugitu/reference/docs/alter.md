---
title: Alter
description: Animate layout changes. Capture where elements are, change the DOM or classes, and alter moves them smoothly from the old layout to the new one.
group: Shapes & motion
order: 3
import: import { alter } from 'mugitu/alter'
size: +4.15 kB gz over the core
---

## Alter

`alter` animates a layout change. It records where each element is drawn, lets you change the page (a class, a reorder, a new parent), and then animates every element from its old box to its new one with transforms.

```js
import { alter } from 'mugitu/alter'

alter('.card', () => grid.classList.toggle('list'), { duration: 0.6 })
```

```html demo
<div class="grid"><div class="card">1</div><div class="card">2</div><div class="card">3</div><div class="card">4</div><div class="card">5</div><div class="card">6</div></div>
<button>Toggle layout</button>
```

```css demo
.grid { display: grid; grid-template-columns: repeat(3, 90px); gap: 10px }
.grid.list { grid-template-columns: 300px }
.card { height: 44px; border-radius: 10px; background: #fff447; color: #050505; font-weight: 800; display: grid; place-items: center }
.grid.list .card { height: 22px }
```

```js demo
import { alter } from 'mugitu/alter'

const grid = document.querySelector('.grid')
document.querySelector('button').addEventListener('click', () =>
  alter('.card', () => grid.classList.toggle('list'), { duration: 0.6 }))
```

The cards jump to their new place in the DOM at once, and alter draws them where they were and moves them to where they are now. It returns a [sequence](/docs/sequence), so you can pause it, scrub it or `await` it.

## How it works

1. **Capture.** For each element it reads its box, its full transform (rotated or scaled parents included), its opacity and any extra CSS properties you ask for.
2. **Change.** Your function runs. Anything goes: toggle a class, move a node, hide one with `display: none`, show another.
3. **Animate.** It reads the new layout once, then animates each element from the old box to the new one: `x`, `y`, `rotate`, `skewX`, and `width`/`height` (or `scaleX`/`scaleY` with `scale: true`).

Some rules it follows:

- Only what changes gets a track. An element that only moved animates `x` and `y`, nothing else.
- An element with `display: none` before or after the change counts as entering or leaving. See [Events](#events).
- Inline styles are saved before and put back at the end, or when the animation is killed.
- A new alter on an element that is still moving starts from where it is now. Nothing jumps.
- While the size animates, `min-width`/`max-width` and `min-height`/`max-height` hold it, so a flex or grid layout cannot squeeze it.
- Every captured element gets a `data-alter-id` attribute. Two different elements with the same `data-alter-id` stand for the same thing: alter moves one into the other's place.

## Capture, then animate

The one-call form captures, runs your change and animates. When the change happens somewhere else (a framework render, a fetch), split it in two:

```js
import { alter } from 'mugitu/alter'

const before = alter.capture('.card', { props: 'backgroundColor' })
renderList()
alter.from(before, { duration: 0.6, easing: 'out3', lag: 0.04 })
```

```html demo
<div class="grid"><div class="card">1</div><div class="card">2</div><div class="card">3</div><div class="card">4</div><div class="card">5</div><div class="card">6</div></div>
<button>Shuffle</button>
```

```css demo
.grid { display: grid; grid-template-columns: repeat(3, 90px); gap: 10px }
.grid.list { grid-template-columns: 300px }
.card { height: 44px; border-radius: 10px; background: #fff447; color: #050505; font-weight: 800; display: grid; place-items: center }
.grid.list .card { height: 22px }
```

```js demo
import { alter } from 'mugitu/alter'

const grid = document.querySelector('.grid')
const renderList = () => {
  const cards = [...grid.children].sort(() => Math.random() - 0.5)
  cards.forEach((c, i) => { c.style.backgroundColor = i % 2 ? '#e02bd1' : '#fff447'; grid.append(c) })
}
document.querySelector('button').addEventListener('click', () => {
  const before = alter.capture('.card', { props: 'backgroundColor' })
  renderList()
  alter.from(before, { duration: 0.6, easing: 'out3', lag: 0.04 })
})
```

`alter.capture()` only reads. You can keep the state as long as you like and animate from it later.

## Options

`alter(targets, change, options)`, `alter.from(state, options)`, `alter.to(state, options)` and `alter.fromTo(a, b, options)` take the same options.

| option | type | default | what it does |
|---|---|---|---|
| `duration` | `number` | `0.5` | Seconds for each element. |
| `easing` | `Easing` | `'out1'` | The curve for each element. See [/docs/easing](/docs/easing) or try one in [/tools/easing](/tools/easing). |
| `lag` | `Lag` | `0` | Time between elements, in the order they were captured. Same forms as in [tweens](/docs/tween): a number, `{ each, from, grid }` or a function. |
| `delay` | `number` | `0` | Seconds before the sequence starts. |
| `props` | `string` | the capture's | Extra CSS properties to animate, comma separated: `'backgroundColor,color'`. `opacity`, `width`, `height` and `zIndex` are read as numbers. |
| `simple` | `boolean` | `false` | Skip reading rotation and skew. Faster when nothing in the page is rotated or skewed. |
| `scale` | `boolean` | `false` | Animate `scaleX`/`scaleY` instead of `width`/`height`. Cheaper (no layout per frame), but text and borders stretch. |
| `absolute` | `boolean` | `false` | Every target leaves the flow (`position: absolute`, same size) while it animates. Use it when the other elements would reflow under the moving ones. |
| `absoluteOnLeave` | `boolean` | `false` | Only the leaving elements leave the flow, drawn where they were, so `on.leave` can animate them out. |
| `nested` | `boolean` | `false` | Set it when a target is inside another target that also moves. The child then starts from where its moving parent starts. Without it the child moves with its parent and also on its own. |
| `prune` | `boolean` | `false` | Elements whose box and opacity did not change get no tween. |
| `fade` | `boolean` | `false` | Two elements with the same `data-alter-id`, one hiding and one showing, cross-fade. |
| `spin` | `boolean \| number \| (i, el, els) => number` | `0` | Extra full turns while moving. `true` is one turn; a negative number turns the other way. |
| `zIndex` | `number` | none | `z-index` for every target while it animates. |
| `toggleClass` | `string` | none | A class added to every target while it animates and removed at the end. |
| `targets` | `Targets` | all captured | Animate only these, out of the captured elements. |
| `on` | `{ enter?, leave? }` | none | See [Events](#events). |
| `onStart`, `onUpdate`, `onComplete`, `onRepeat`, `onReverseComplete`, `onInterrupt` | `(seq) => void` | none | Lifecycle callbacks of the returned sequence. |

## Functions

| function | returns | what it does |
|---|---|---|
| `alter(targets, change, options?)` | `Sequence` | Capture, run `change()`, animate from the old layout to the new one. |
| `alter.capture(targets, { props?, simple? })` | `State` | Read where the elements are now. Reads only. |
| `alter.from(state, options?)` | `Sequence` | Animate from a captured state to how things are now. |
| `alter.to(state, options?)` | `Sequence` | Animate from how things are now to a captured state. The end styles stay. |
| `alter.fromTo(a, b, options?)` | `Sequence` | Animate from state `a` to state `b`. The end styles stay. |
| `alter.fit(el, dest, options?)` | `Tween \| object \| null` | Draw `el` over another element's box. See [fit](#fit). |
| `alter.makeAbsolute(targets \| state)` | `Element[]` | Take elements out of the flow, drawn exactly where they are now (or where a state saw them). |
| `alter.get(el)` | `Sequence \| undefined` | The alter sequence an element is part of, if any. |
| `alter.mapPoint(from, to, point)` | `{ x, y }` | A point in `from`'s local box, expressed in `to`'s local box. Rotations, scales and SVG `viewBox` included. |
| `alter.group(id)` | `Group` | Coordinate several changes that touch one layout. See [Groups](#groups). |

### The state

`alter.capture()` returns a state object:

| member | type | what it is |
|---|---|---|
| `elements` | `Element[]` | The captured elements. |
| `elementStates` | `ElementState[]` | One record per element: `element`, `id`, `isVisible`, `display`, `position`, `width`, `height`, `opacity`, `bounds`, `matrix`, `props`. |
| `idLookup` | `Record<string, ElementState>` | Records by `data-alter-id`. |
| `add(state)` | `State` | Merge another capture in. Its elements replace the ones with the same id. |
| `compare(later)` | `{ changed, unchanged, enter, leave }` | Which elements moved, stayed, appeared or disappeared between this state and a later one. |
| `update()` | `State` | Read the same elements again. |
| `clear()` | `State` | Empty the state. |
| `makeAbsolute()` | `Element[]` | Same as `alter.makeAbsolute(state)`. |
| `getProperty(el, prop)` | `string \| number \| undefined` | A property captured with `props`. |

```js
import { alter } from 'mugitu/alter'

const a = alter.capture('.item')
filterItems()
const { enter, leave, changed } = a.compare(alter.capture('.item'))
console.log(enter.length, 'new,', leave.length, 'gone,', changed.length, 'moved')
```

## Events

`on.enter` gets the elements that were hidden or missing before and are visible now. `on.leave` gets the ones that were visible and are now hidden or removed. Return an animation and it runs inside the alter sequence, from its start.

```js
import { tweenTo, tweenFromTo } from 'mugitu'
import { alter } from 'mugitu/alter'

alter('.tag', () => applyFilter('design'), {
  absoluteOnLeave: true,
  on: {
    enter: els => tweenFromTo(els, { opacity: [0, 1], scale: [0.8, 1], duration: 0.4 }),
    leave: els => tweenTo(els, { opacity: 0, scale: 0.8, duration: 0.3 })
  }
})
```

```html demo
<div class="row"><button data-f="all">all</button><button data-f="design">design</button><button data-f="code">code</button></div>
<div class="tags"><span class="tag design">color</span><span class="tag code">loops</span><span class="tag design">type</span><span class="tag code">arrays</span><span class="tag design">grids</span><span class="tag code">types</span></div>
```

```css demo
.tags { display: flex; flex-wrap: wrap; gap: 8px; width: 340px; justify-content: center }
.tag { padding: 6px 12px; border-radius: 999px; background: #fff447; color: #050505; font-weight: 700 }
.tag.code { background: #e02bd1 }
.tag[hidden] { display: none }
```

```js demo
import { tweenTo, tweenFromTo } from 'mugitu'
import { alter } from 'mugitu/alter'

const applyFilter = f => document.querySelectorAll('.tag').forEach(t => { t.hidden = f !== 'all' && !t.classList.contains(f) })
document.querySelectorAll('[data-f]').forEach(b => b.addEventListener('click', () =>
  alter('.tag', () => applyFilter(b.dataset.f), {
    absoluteOnLeave: true,
    on: {
      enter: els => tweenFromTo(els, { opacity: [0, 1], scale: [0.8, 1], duration: 0.4 }),
      leave: els => tweenTo(els, { opacity: 0, scale: 0.8, duration: 0.3 })
    }
  })))
```

A leaving element with `display: none` is invisible, so animating it does nothing on its own. `absoluteOnLeave: true` draws it where it was, out of the flow, for the length of the animation. At the end its inline style goes back and it is hidden again.

## fit

`alter.fit(el, dest, options)` draws `el` exactly over `dest`: same place, same size, same rotation. `dest` is an element, a selector or a captured state. `el` is an element or a selector (its first element).

| option | type | default | what it does |
|---|---|---|---|
| `scale` | `boolean` | `false` | Match the size with `scaleX`/`scaleY` instead of `width`/`height`. |
| `fitChild` | `Element` | none | Fit this child's box instead of `el`'s. For an SVG child it uses `getBBox()`. |
| `duration` | `number` | none | Animate there with a tween of that length. Without it the values are set at once. |
| `easing` | `Easing` | `'out1'` | The curve, when `duration` is given. |
| `absolute` | `boolean` | `false` | Take `el` out of the flow first. |
| `getVars` | `boolean` | `false` | Return the values (`x`, `y`, `rotate`, `skewX`, and `width`/`height` or `scaleX`/`scaleY`) without writing anything. |

It returns the tween when `duration` is set, the values with `getVars`, and `null` otherwise.

```js
import { tweenTo } from 'mugitu'
import { alter } from 'mugitu/alter'

// animate the thumbnail onto the big slot
alter.fit(thumb, '.slot', { scale: true, duration: 0.5, easing: 'inOut2' })

// or take the values and use them in your own tween
const vars = alter.fit(thumb, '.slot', { getVars: true })
if (vars && !('play' in vars)) tweenTo(thumb, { ...vars, duration: 0.8 })
```

```html demo
<div class="row"><div class="box thumb"></div><div class="slot"></div></div>
<button>Fit</button>
```

```css demo
.row { gap: 60px; align-items: center }
.slot { width: 160px; height: 110px; border: 2px dashed #2b2a24; border-radius: 14px }
```

```js demo
import { alter } from 'mugitu/alter'

const thumb = document.querySelector('.thumb')
document.querySelector('button').addEventListener('click', () =>
  // animate the thumbnail onto the big slot
  alter.fit(thumb, '.slot', { scale: true, duration: 0.5, easing: 'inOut2' }))
```

## Groups

Some layout changes are made by different parts of a page at once: a sidebar closes while a list reflows. Reading and writing in turns would measure a half-changed page. A group runs every capture first, then every load, then every change, then every animation, all in one sequence.

```js
import { alter } from 'mugitu/alter'

const g = alter.group('layout')
g.add({
  capture: () => alter.capture('.card'),
  apply: () => { grid.classList.add('compact') },
  animate: self => self.state ? alter.from(self.state, { duration: 0.5 }) : undefined
})
g.add({
  capture: () => alter.capture('.sidebar'),
  load: done => { fetchMenu().then(done) },
  apply: () => { sidebar.classList.add('closed') },
  animate: self => self.state ? alter.from(self.state, { duration: 0.5 }) : undefined
})
const seq = g.run()
```

| member | what it does |
|---|---|
| `add(action)` | Add `{ capture, load, apply, animate }`, all optional. A plain function is taken as `animate`. What `capture` returns is kept in `action.state`. Returns the action. |
| `run(skipCapture?)` | Capture (unless `true` is passed), wait for every `load` to call `done()`, apply, animate. Returns the sequence. |
| `capture()` | Run only the captures. Use it with `run(true)` when the capture must happen earlier. |
| `kill()` | Kill the last run and remove every action. |
| `timeline` | The sequence of the last run. |

The same `id` always returns the same group.

## Recipes

**Move an element to a new parent.**

```js
import { alter } from 'mugitu/alter'

alter(photo, () => lightbox.appendChild(photo), { duration: 0.5, easing: 'out3', zIndex: 10 })
```

```html demo
<div class="row"><div class="box photo"></div><div class="lightbox"></div></div>
<button>Move</button>
```

```css demo
.row { gap: 60px; align-items: center; min-height: 140px }
.lightbox { width: 160px; height: 140px; border: 2px dashed #2b2a24; border-radius: 14px; display: grid; place-items: center }
.lightbox .photo { width: 120px; height: 100px }
```

```js demo
import { alter } from 'mugitu/alter'

const photo = document.querySelector('.photo'), lightbox = document.querySelector('.lightbox'), home = photo.parentElement
document.querySelector('button').addEventListener('click', () => {
  const to = photo.parentElement === lightbox ? home : lightbox
  alter(photo, () => to.prepend(photo), { duration: 0.5, easing: 'out3', zIndex: 10 })
})
```

**Cross-fade two different elements.** Give both the same `data-alter-id`. Hide one and show the other inside the change.

```js
import { alter } from 'mugitu/alter'

alter([small, big], () => {
  small.style.display = 'none'
  big.style.display = 'block'
}, { fade: true, duration: 0.6 })
```

**Interrupt safely.** Clicking again while it runs starts a new alter from where the elements are.

```js
import { alter } from 'mugitu/alter'

button.addEventListener('click', () => {
  alter('.card', () => grid.classList.toggle('list'), { duration: 0.6, absolute: true })
})
```

**Wait for it.**

```js
import { alter } from 'mugitu/alter'

async function sort() {
  await alter('.row', () => sortRows(), { lag: 0.02 })
  statusLine.textContent = 'Sorted'
}
```

## Not supported

| feature | why | use instead |
|---|---|---|
| Passing a list of elements to `absolute` to lift only some targets | `absolute` is on or off: every target leaves the flow | `absoluteOnLeave` for the leaving ones, or two `alter.from()` calls on the same state with different `targets` |
| `alter.makeAbsolute()` on elements styled with the CSS `translate`, `rotate` or `scale` properties | it writes the result as `transform`, so those properties would apply twice | use `transform` on those elements |

## See also

- [/docs/sequence](/docs/sequence): what alter returns.
- [/docs/tween](/docs/tween): `lag`, callbacks and the transforms alter writes.
- [/docs/easing](/docs/easing) and [/tools/easing](/tools/easing): pick a curve.
- [/docs/svg](/docs/svg): `svg.alignMatrix` lays one element on another as a matrix.
