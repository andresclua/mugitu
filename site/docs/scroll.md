---
title: Scroll
description: Tie tweens and sequences to the scroll position. Start, end, actions, scrubbing, snapping, batches and smooth scrollTo.
group: Scroll
order: 1
import: import 'mugitu/scroll'
size: +3.43 kB gz over the core
---

## Scroll

`mugitu/scroll` ties an animation to the scroll position. Add a `scroll` object to any tween or sequence, or use `scrollZone()` when there is nothing to animate.

```js
import { tweenFrom } from 'mugitu'
import 'mugitu/scroll'

tweenFrom('.card', {
  y: 40,
  autoAlpha: 0,
  lag: 0.1,
  scroll: { el: '.cards' }
})
```

Scroll inside the demo:

```html demo
<p class="scroll-hint">scroll inside ↓</p>
<div class="space"></div>
<div class="panel cards"><div class="box card"></div><div class="box card"></div><div class="box card"></div></div>
<div class="space"></div>
```

```js demo
import { tweenFrom } from 'mugitu'
import 'mugitu/scroll'
import 'mugitu/markers'

tweenFrom('.card', {
  y: 40,
  autoAlpha: 0,
  lag: 0.1,
  scroll: { markers: true, el: '.cards' }
})
```

The cards fade in when the top of `.cards` reaches the bottom of the screen. Importing the module is enough: there is nothing to register.

## How it works

A **zone** is a stretch of scroll. It starts at `from` and ends at `to`. While you scroll through it, its `progress` goes from 0 to 1.

- Positions are measured when the zone is created, when the page or the scroller changes size, and when you call `scrollZone.refresh()`. Nothing is measured on each frame.
- The scroll listener is passive. It only queues one read per frame and per scroller.
- A measure triggered by a change of size waits until the scroll has been still for 200 ms, so nothing moves under a scroll in motion. `scrollZone.refresh()` measures right away.
- On touch screens, a change of height alone (the URL bar showing or hiding) does not trigger a new measure.
- The window's height is measured as `100vh`, which the URL bar never changes, so a later measure puts every zone where it was. Write a length that depends on the screen as a percentage (`to: '+=300%'`), not from `innerHeight`, which the bar does change.

## Start and end

`from` and `to` take one of these forms:

| form | example | meaning |
| --- | --- | --- |
| alignment | `{ element: 'top', screen: 'bottom' }` | the zone starts when this edge of the element meets this line of the screen |
| distance | `'+=600'`, `'+=150%'` | (`to` only) the zone is 600 px long, or 1.5 screen heights |
| absolute | `1200` | a scroll position in px |
| function | `zone => ({ element: 'top', screen: 'center' })` | called again on every refresh; returns any of the forms above |

Each edge value is `'top'`, `'center'`, `'bottom'`, `'left'`, `'right'`, a percentage (`'30%'`) or a number in px. Add an offset inside the value: `'bottom-=100'`, `'top+=20%'`.

The defaults:

| key | default |
| --- | --- |
| `from` | `{ element: 'top', screen: 'bottom' }` (with `pin`: top meets top) |
| `to` | `{ element: 'bottom', screen: 'top' }` |

Add `clamp: true` to an alignment to keep the position inside the real scroll range. This is useful for a hero at the top of the page, whose start would otherwise be negative.

```js
import { tweenTo } from 'mugitu'
import 'mugitu/scroll'

tweenTo('.hero img', {
  scale: 1.2,
  scroll: {
    el: '.hero',
    from: { element: 'top', screen: 'top', clamp: true },
    to: '+=600',
    attached: true
  }
})
```

Here `.hero` starts at the top, so the zone runs from the first pixel of scroll:

```html demo
<p class="scroll-hint">scroll inside ↓</p>
<div class="panel hero"><div class="box img"></div></div>
<div class="space"></div>
<div class="space"></div>
```

```js demo
import { tweenTo } from 'mugitu'
import 'mugitu/scroll'
import 'mugitu/markers'

tweenTo('.hero .img', {
  scale: 2.5,
  rotate: 45,
  scroll: {
    el: '.hero',
    from: { element: 'top', screen: 'top', clamp: true },
    to: '+=400',
    attached: true,
    markers: { startColor: '#fff447', endColor: '#e02bd1', indent: 20 }
  }
})
```

## Options

| option | type | default | what it does |
| --- | --- | --- | --- |
| `el` | element or selector | none | the element the zone follows. Required unless `from` and `to` are absolute numbers |
| `toEl` | element or selector | `el` | the element `to` is measured on |
| `from` | see above | top meets bottom | where the zone starts |
| `to` | see above | bottom meets top | where the zone ends |
| `axis` | `'x'` \| `'y'` | `'y'` | `'x'` for horizontal scrolling |
| `scroller` | element or selector | `window` | the scrolling element |
| `on` | object | `{ enter: 'play' }` | actions and callbacks, see Events below |
| `attached` | boolean | `false` | the animation's progress follows the zone's progress |
| `friction` | number (s) | `0` | with `attached`: seconds the animation takes to catch up with the scroll |
| `toggleClass` | string \| `{ targets, className }` | none | a class added while the zone is active (on `el` when a string) |
| `once` | boolean | `false` | the zone kills itself after its first `leave` |
| `markers` | boolean or `{ startColor, endColor, indent }` | `false` | draws four labelled lines: `start`, `end`, `screen-start`, `screen-end`. `startColor` paints both starts, `endColor` both ends, and `indent` moves the labels in from the edge, in px. Needs `import 'mugitu/markers'` (a debugging aid, 0.4 kB, leave it out of production) |
| `remeasure` | boolean | `false` | reads the animation's start values again on every refresh |
| `fastEnd` | boolean | `false` | when you scroll out faster than 2500 px/s, the animation jumps to its end |
| `inPin` | element or selector | none | the pinned element this zone sits inside, so its positions are measured correctly |
| `pin` | boolean \| element | `false` | holds an element in place; needs `mugitu/pin`, see [Pin](/docs/pin) |
| `snap` | see Snap below | none | glides to a snap point when scrolling stops; needs `mugitu/snap` |

## Events

`on` groups the four moments and three callbacks:

| key | when | value |
| --- | --- | --- |
| `enter` | scrolling down past the start | an action or a function |
| `leave` | scrolling down past the end | an action or a function |
| `enterBack` | scrolling up past the end | an action or a function |
| `leaveBack` | scrolling up past the start | an action or a function |
| `toggle` | the zone becomes active or inactive | a function |
| `update` | the progress changes | a function |
| `refresh` | the zone was measured again | a function |

An action is one of these strings:

| action | what it does to the animation |
| --- | --- |
| `'play'` | plays forward |
| `'pause'` | pauses |
| `'resume'` | resumes in its current direction |
| `'reverse'` | plays backward |
| `'restart'` | plays from the start |
| `'reset'` | pauses at the start |
| `'complete'` | pauses at the end |

Without `attached`, the default is `{ enter: 'play' }`. With `attached`, the default is no actions.

If one scroll jump crosses two moments (for example `enter` and `leave`), both callbacks run in order, and only the last moment's action is applied.

```js
import { tweenTo } from 'mugitu'
import 'mugitu/scroll'

tweenTo('.badge', {
  x: 200,
  scroll: {
    el: '.section',
    on: {
      enter: 'play',
      leave: 'pause',
      enterBack: 'resume',
      leaveBack: 'reverse',
      update: self => console.log(self.progress.toFixed(2), self.direction)
    }
  }
})
```

Scroll down and back up: the log shows each event, the box plays, pauses, resumes and reverses.

```html demo
<p class="scroll-hint">scroll inside ↓</p>
<div class="space"></div>
<div class="panel section"><div class="box badge"></div></div>
<p class="mono log">progress, direction</p>
<div class="space"></div>
```

```css demo
.log { position: fixed; bottom: 10px; left: 12px; color: #b3ae9f; margin: 0 }
```

```js demo
import { tweenTo } from 'mugitu'
import 'mugitu/scroll'
import 'mugitu/markers'

const log = document.querySelector('.log')
tweenTo('.badge', {
  x: 200,
  duration: 1.5,
  scroll: {
    markers: true,
    el: '.section',
    on: {
      enter: 'play',
      leave: 'pause',
      enterBack: 'resume',
      leaveBack: 'reverse',
      update: self => { log.textContent = self.progress.toFixed(2) + '  ' + self.direction }
    }
  }
})
```

## The zone object

Every function in `on` receives the zone. A tween created with `scroll` keeps it in `tween.zone`.

| member | type | what it is |
| --- | --- | --- |
| `progress` | number | 0 before the start, 1 after the end |
| `direction` | `1` \| `-1` | `1` scrolling down (or right), `-1` up (or left) |
| `velocity` | number | scroll speed in px/s; 0 when the scroll is still |
| `isActive` | boolean | `true` between start and end |
| `start` | number | scroll position of the start, in px |
| `end` | number | scroll position of the end, in px |
| `animation` | animation \| `null` | the tween or sequence it drives |
| `refresh()` | method | measures this zone again |
| `disable()` | method | stops listening and unpins; the animation stays where it is |
| `enable()` | method | measures again and catches up with the current scroll |
| `kill()` | method | disables the zone for good |
| `revert()` | method | kills it, removes the markers and the `toggleClass` class |

Killing the tween also kills its zone.

## Attached to the scroll

With `attached: true`, scrolling moves the animation's playhead. `friction` adds a catch-up delay in seconds.

```js
import { sequence } from 'mugitu'
import 'mugitu/scroll'

sequence({ scroll: { el: '.story', attached: true, friction: 0.4 } })
  .tweenTo('.story .a', { x: 300 })
  .tweenTo('.story .b', { rotate: 90 })
```

Scroll fast, then stop: with `friction` the boxes catch up a moment later.

```html demo
<p class="scroll-hint">scroll inside ↓</p>
<div class="space"></div>
<div class="panel story"><div class="box a"></div><div class="box pink b"></div></div>
<div class="space"></div>
```

```js demo
import { sequence } from 'mugitu'
import 'mugitu/scroll'
import 'mugitu/markers'

sequence({ scroll: { markers: true, el: '.story', attached: true, friction: 0.4 } })
  .tweenTo('.story .a', { x: 150 })
  .tweenTo('.story .b', { rotate: 90 })
```

## scrollZone

`scrollZone(vars)` takes the same object as `scroll` and returns a zone. Use it when there is nothing to animate.

```js
import { scrollZone } from 'mugitu/scroll'

const zone = scrollZone({
  el: '.pricing',
  toggleClass: { targets: '.nav', className: 'dark' }
})

zone.disable()
zone.enable()
```

The bar turns pink while `.pricing` is in its zone:

```html demo
<p class="nav">nav</p>
<p class="scroll-hint">scroll inside ↓</p>
<div class="space"></div>
<div class="panel pricing"><b class="big">pricing</b></div>
<div class="space"></div>
```

```css demo
.nav { position: fixed; top: 0; left: 0; right: 0; margin: 0; padding: 8px 14px; background: #fff447; color: #050505; font-weight: 800; transition: background .2s }
.nav.dark { background: #e02bd1 }
.scroll-hint { top: 44px }
```

```js demo
import { scrollZone } from 'mugitu/scroll'
import 'mugitu/markers'

scrollZone({
  markers: true,
  el: '.pricing',
  toggleClass: { targets: '.nav', className: 'dark' }
})
```

| function | what it does |
| --- | --- |
| `scrollZone(vars)` | creates a zone without an animation |
| `scrollZone.refresh()` | measures every zone again |
| `scrollZone.onRefresh(fn)` | calls `fn` after every refresh; returns a function that removes it |
| `scrollZone.batch(targets, vars)` | one zone per element, with grouped callbacks |

### batch

`scrollZone.batch()` makes one zone per element. Elements that cross the same moment within `interval` seconds are handed to your callback together, at most `max` at a time.

| option | type | default | what it does |
| --- | --- | --- | --- |
| `interval` | number (s) | `0.1` | how long to collect elements before calling back |
| `max` | number | `0` (no limit) | calls back as soon as this many are collected |
| `on` | `{ enter, leave, enterBack, leaveBack }` | `{}` | each gets `(elements, zones)` |

Every other `scroll` option except `el` applies to each zone.

```js
import { tweenTo, set } from 'mugitu'
import { scrollZone } from 'mugitu/scroll'

set('.tile', { y: 40, autoAlpha: 0 })
scrollZone.batch('.tile', {
  max: 6,
  on: {
    enter: els => tweenTo(els, { y: 0, autoAlpha: 1, lag: 0.08 }),
    leaveBack: els => tweenTo(els, { y: 40, autoAlpha: 0 })
  }
})
```

```html demo
<p class="scroll-hint">scroll inside ↓</p>
<div class="space"></div>
<div class="grid"></div>
<div class="space"></div>
```

```css demo
.grid { display: grid; grid-template-columns: repeat(4, 64px); gap: 14px; flex: none }
```

```js demo
import { tweenTo, set } from 'mugitu'
import { scrollZone } from 'mugitu/scroll'

document.querySelector('.grid').innerHTML = '<i class="box tile"></i>'.repeat(24)
set('.tile', { y: 40, autoAlpha: 0 })
scrollZone.batch('.tile', {
  max: 6,
  on: {
    enter: els => tweenTo(els, { y: 0, autoAlpha: 1, lag: 0.08 }),
    leaveBack: els => tweenTo(els, { y: 40, autoAlpha: 0 })
  }
})
```

## scrollTo

`scrollTo(target, vars)` scrolls the window or a scroller with a tween. It returns that tween.

`target` is an element, a selector, a position in px, or `'max'` (the end).

| option | type | default | what it does |
| --- | --- | --- | --- |
| `offset` | number \| `{ x, y }` | `0` | px to stop before the target |
| `axis` | `'x'` \| `'y'` | `'y'` | which way to scroll |
| `scroller` | element or selector | `window` | the element to scroll |
| `stopOnUser` | boolean | `false` | stops the tween if the user scrolls meanwhile |
| `on.stopped` | `(tween) => void` | none | called when `stopOnUser` stopped it |
| `duration`, `easing`, … | tween options | `duration: 1` | any tween option; see [Tween](/docs/tween) and [easing](/tools/easing) |

```js
import { scrollTo } from 'mugitu/scroll'

document.querySelector('.to-pricing')?.addEventListener('click', () => {
  scrollTo('#pricing', {
    offset: { y: 80 },
    duration: 1,
    easing: 'inOut2',
    stopOnUser: true,
    on: { stopped: () => console.log('the user took over') }
  })
})
```

```html demo
<button class="to-pricing">Go to pricing</button>
<div class="space"></div><div class="space"></div>
<div class="panel" id="pricing"><b class="big">pricing</b></div>
<p class="mono log"></p>
<div class="space"></div>
```

```css demo
.to-pricing { margin-top: 110px }
.log { position: fixed; bottom: 10px; left: 12px; color: #b3ae9f; margin: 0 }
```

```js demo
import { scrollTo } from 'mugitu/scroll'

const log = document.querySelector('.log')
document.querySelector('.to-pricing').addEventListener('click', () => {
  scrollTo('#pricing', {
    offset: { y: 20 },
    duration: 1,
    easing: 'inOut2',
    stopOnUser: true,
    on: { stopped: () => { log.textContent = 'the user took over' } }
  })
})
```

The scroll is written with `behavior: 'instant'`, so it also works on pages with `scroll-behavior: smooth`.

## Snap

`import 'mugitu/snap'` adds the `snap` option: when scrolling stops inside an active zone, the page glides to a snap point: the next one in the direction you were scrolling, so a short flick moves on instead of pulling you back. It adds 0.65 kB gz over core + scroll. Using `snap` without the import throws a clear error.

| form | example | snaps to |
| --- | --- | --- |
| number | `1 / 4` | every quarter of the progress |
| array | `[0, 0.3, 1]` | these progress values |
| `'labels'` | `'labels'` | the nearest label of the sequence |
| `'labelsDirectional'` | `'labelsDirectional'` | the next label in the direction you scrolled |
| function | `(progress, zone) => Math.round(progress)` | the progress it returns |
| object | `{ to, directional, duration, delay, easing }` | `to` is any form above |

| option | type | default | what it does |
| --- | --- | --- | --- |
| `to` | number \| number[] \| `'labels'` \| `'labelsDirectional'` \| function | required | the snap points, as progress from 0 to 1 |
| `directional` | boolean | `true` for a number, an array and `'labelsDirectional'` | glide to the next point in the direction you were scrolling. With `false`, or for `'labels'`, it takes the nearest point. A function decides on its own. In the first 0.5 s after the zone is made it always takes the nearest |
| `duration` | number \| `{ min, max }` | `{ min: 0.1, max: 2 }` | seconds; follows the scroll speed within these limits |
| `delay` | number (s) | `0.1` | how long the scroll must be still before snapping |
| `easing` | easing | `'out3'` | the glide's curve; try them in the [easing editor](/tools/easing) |

```js
import { sequence } from 'mugitu'
import 'mugitu/scroll'
import 'mugitu/snap'

sequence({
  scroll: {
    el: '.steps',
    attached: true,
    snap: { to: 'labels', duration: { min: 0.2, max: 0.6 }, easing: 'inOut2' }
  }
})
  .label('one')
  .tweenTo('.steps .bar', { scaleX: 0.5 })
  .label('two')
  .tweenTo('.steps .bar', { scaleX: 1 })
  .label('three')
```

Scroll a little and let go: the scroll settles on the nearest label.

```html demo
<p class="scroll-hint">scroll inside ↓</p>
<div class="steps"><div class="panel sticky"><div class="bar"></div></div></div>
<div class="space"></div>
<div class="space"></div>
```

```css demo
.steps { height: 700px }
.sticky { position: sticky; top: 20px }
.bar { width: 300px; height: 24px; border-radius: 12px; background: #fff447; transform: scaleX(0.05); transform-origin: left }
```

```js demo
import { sequence } from 'mugitu'
import 'mugitu/scroll'
import 'mugitu/snap'
import 'mugitu/markers'

sequence({
  scroll: {
    markers: true,
    el: '.steps',
    from: { element: 'top', screen: 'top' },
    to: '+=400',
    attached: true,
    snap: { to: 'labels', duration: { min: 0.2, max: 0.6 }, easing: 'inOut2' }
  }
})
  .label('one')
  .tweenTo('.steps .bar', { scaleX: 0.5 })
  .label('two')
  .tweenTo('.steps .bar', { scaleX: 1 })
  .label('three')
```

A tie between two points goes to the higher one.

## Recipes

### Progress bar

```js
import { tweenFromTo } from 'mugitu'
import 'mugitu/scroll'

tweenFromTo('.progress', {
  scaleX: [0, 1],
  transformOrigin: 'left center',
  easing: 'linear',
  scroll: { el: 'body', from: { element: 'top', screen: 'top' }, to: { element: 'bottom', screen: 'bottom' }, attached: true }
})
```

```html demo
<div class="progress"></div>
<p class="scroll-hint">scroll inside ↓</p>
<div class="space"></div>
<div class="space"></div>
```

```css demo
.progress { position: fixed; top: 0; left: 0; right: 0; height: 6px; background: #fff447 }
```

```js demo
import { tweenFromTo } from 'mugitu'
import 'mugitu/scroll'
import 'mugitu/markers'

tweenFromTo('.progress', {
  scaleX: [0, 1],
  transformOrigin: 'left center',
  easing: 'linear',
  scroll: { markers: true, el: 'body', from: { element: 'top', screen: 'top' }, to: { element: 'bottom', screen: 'bottom' }, attached: true }
})
```

### Skew by scroll speed

```js
import { tweenTo } from 'mugitu'
import { scrollZone } from 'mugitu/scroll'

scrollZone({
  el: 'main',
  on: { update: self => tweenTo('.card', { skewY: self.velocity / -300, duration: 0.4 }) }
})
```

Scroll fast:

```html demo
<p class="scroll-hint">scroll inside ↓</p>
<div class="space"></div>
<main><div class="panel"><div class="box card"></div><div class="box pink card"></div></div><div class="panel"><div class="box ink card"></div></div></main>
<div class="space"></div>
```

```css demo
main { display: grid; gap: 16px; width: min(100%, 520px) }
.card { width: 120px; height: 90px }
```

```js demo
import { tweenTo } from 'mugitu'
import { scrollZone } from 'mugitu/scroll'
import 'mugitu/markers'

scrollZone({
  markers: true,
  el: 'main',
  on: { update: self => tweenTo('.card', { skewY: self.velocity / -300, duration: 0.4 }) }
})
```

### A horizontal scroller

A zone follows one element (the first match of `el`). For many elements, use `batch`.

```js
import { tweenTo, set } from 'mugitu'
import { scrollZone } from 'mugitu/scroll'

set('.rail .item', { autoAlpha: 0 })
scrollZone.batch('.rail .item', {
  scroller: '.rail',
  axis: 'x',
  from: { element: 'left', screen: 'right' },
  on: { enter: els => tweenTo(els, { autoAlpha: 1, lag: 0.05 }) }
})
```

Scroll the rail sideways (shift + wheel, or drag on a touch screen):

```html demo
<div class="rail"></div>
```

```css demo
.rail { display: flex; gap: 16px; width: 100%; overflow-x: auto; padding: 20px }
.rail .item { width: 120px; height: 120px }
```

```js demo
import { tweenTo, set } from 'mugitu'
import { scrollZone } from 'mugitu/scroll'

document.querySelector('.rail').innerHTML = '<i class="box item"></i>'.repeat(16)
set('.rail .item', { autoAlpha: 0 })
scrollZone.batch('.rail .item', {
  scroller: '.rail',
  axis: 'x',
  from: { element: 'left', screen: 'right' },
  on: { enter: els => tweenTo(els, { autoAlpha: 1, lag: 0.05 }) }
})
```

### Content loaded later

Size changes of the page and of each scroller are watched, so most layout changes measure again on their own. After a change that does not resize anything, call `scrollZone.refresh()`.

## Accessibility

Scroll-driven motion can be hard for people with vestibular disorders. Create zones inside `responsive()` so they are only made when the user has not asked for reduced motion. See [Accessibility](/docs/accessibility).

```js
import { responsive, tweenFrom } from 'mugitu'
import 'mugitu/scroll'

responsive({ conditions: { motion: '(prefers-reduced-motion: no-preference)' } }, c => {
  if (c.motion) tweenFrom('.card', { y: 40, autoAlpha: 0, scroll: { el: '.cards' } })
})
```

See it in a real layout → [image to full screen](/examples/expand/), [day into night](/examples/reveal/), [a gallery that slides](/examples/horizontal/).

## Not supported

| feature | why | use instead |
| --- | --- | --- |
| Taking over touch scrolling to patch mobile browser bugs | heavy and fragile | a smooth-scroll library that moves the native scroll |
| A proxy for fake-scroll libraries | smooth-scroll libraries that move the native scroll do not need one | drive that library's frame from `engine.add(fn, 'read')` |
| Saving inline styles to restore them later | `scope().revert()` already restores them | create the zones inside `scope()` |

## See also

- [Pin](/docs/pin): hold an element while its zone is active.
- [Tween](/docs/tween) and [Sequence](/docs/sequence): what a zone drives.
- [Utils](/docs/utils): `onScreen` and `screenPosition` for one-off checks.
- [Easing editor](/tools/easing).
