---
title: Pin
description: Hold an element in place while its scroll zone is active, with a spacer that keeps the layout and works without CSS changes.
order: 5
import: import 'mugitu/pin'
size: +0.94 kB gz over core + scroll
---

## Pin

`mugitu/pin` adds the `pin` option to a scroll zone. The element stays fixed on screen from the zone's start to its end, then scrolls away with the page. You don't need to change your CSS.

```js
import { tweenTo } from 'mugitu'
import 'mugitu/scroll'
import 'mugitu/pin'

tweenTo('.intro h2', {
  scale: 1.5,
  scroll: {
    el: '.intro',
    pin: true,
    to: '+=800',
    attached: true
  }
})
```

`.intro` sticks to the top of the screen for 800 px of scrolling while the heading grows. Then it moves on with the page.

Pin needs `mugitu/scroll`. Using `pin` without importing `mugitu/pin` throws a clear error.

## How it works

1. The pinned element is wrapped in a `div.pin-spacer`. The spacer keeps the element's slot in the layout. It copies the element's margin, float, flex, grid and `z-index` values, so the layout around it does not move.
2. The spacer gets extra padding as long as the zone (`padding-bottom`, or `padding-right` with `axis: 'x'`). That is the room you scroll through while the element is held.
3. While the zone is active, the element becomes `position: fixed` with its measured `top`, `left`, `width` and `height`.
4. After the end, it goes back into the spacer, moved down by the zone's length with `translate`, so it continues from where it was held.
5. Inside a `scroller` other than the window, the element is not fixed: it follows the scroll with `translate`.

Everything is measured on refresh only: when the zone is created, when sizes change, or when you call `scrollZone.refresh()`.

## Options

These go in the same `scroll` object (or `scrollZone()` object) as the other [scroll options](/docs/scroll).

| option | type | default | what it does |
| --- | --- | --- | --- |
| `pin` | `true` \| element or selector | `false` | `true` pins the zone's `el`; an element or selector pins that element instead |
| `pinSpacing` | boolean | `true` | `false` adds no padding: the content after the element scrolls up underneath it |
| `pinReparent` | boolean | `false` | moves the element to `<body>` while it is pinned, carrying its computed style inline |
| `anticipatePin` | number | none | pins slightly early when you scroll fast, to avoid a visible jump; `1` is a good start |
| `inPin` | element or selector | none | on another zone: the pinned element it sits inside, so it is measured correctly |

With `pin`, the default `from` changes: the zone starts when the element's top meets the screen's top. Set `from` yourself to pin at another point.

```js
import { scrollZone } from 'mugitu/scroll'
import 'mugitu/pin'

// pinned 100 px below the top of the screen, for the height of .steps
scrollZone({
  el: '.steps',
  pin: '.steps .visual',
  from: { element: 'top', screen: 'top+=100' },
  to: { element: 'bottom', screen: 'bottom' }
})
```

## The zone and revert

A pin belongs to its zone. The zone object (see [Scroll](/docs/scroll)) works as usual:

| method | what it does to the pin |
| --- | --- |
| `zone.refresh()` | unpins, measures the natural layout, then pins again where the scroll is |
| `zone.disable()` | removes the spacer and puts the element back |
| `zone.enable()` | wraps and measures again |
| `zone.kill()` / `zone.revert()` | removes the spacer for good |

On revert, only the styles the pin wrote are put back. Style written after the pin was made (by a tween, for example) stays. If the element had no `style` attribute before, it has none after.

## When an ancestor breaks `position: fixed`

An ancestor with `transform`, `filter` or `perspective` makes `position: fixed` behave like `absolute`. The pinned element then scrolls away. Use `pinReparent: true` to move it to `<body>` while it is pinned.

```js
import { scrollZone } from 'mugitu/scroll'
import 'mugitu/pin'

scrollZone({ el: '.card-stack', pin: true, to: '+=600', pinReparent: true })
```

Outside its parents the element can lose inherited styles, so its computed style is copied inline while it is away. Prefer removing the transform from the ancestor when you can.

## Recipes

### Horizontal scroll inside a pin

Pin the section and move the track sideways with the scroll. With four panels of `100vw`, `xPercent: -75` shows the last one at the end.

```js
import { tweenTo } from 'mugitu'
import 'mugitu/scroll'
import 'mugitu/pin'

tweenTo('.gallery .track', {
  xPercent: -75,
  easing: 'linear',
  scroll: {
    el: '.gallery',
    pin: true,
    to: '+=3000',
    attached: true
  }
})
```

### A sequence while pinned

```js
import { sequence } from 'mugitu'
import 'mugitu/scroll'
import 'mugitu/pin'

sequence({ scroll: { el: '.chapter', pin: true, to: '+=1500', attached: true, anticipatePin: 1 } })
  .tweenFrom('.chapter .title', { y: 60, autoAlpha: 0 })
  .tweenFrom('.chapter .image', { scale: 0.8, autoAlpha: 0 }, '<0.2')
  .tweenTo('.chapter .title', { autoAlpha: 0 }, '+=0.5')
```

### Zones after or inside a pinned section

A zone measured inside a pinned section must know about the pin, or its positions are off by the pin's distance. Pass the pinned element as `inPin`.

```js
import { tweenFrom, tweenTo } from 'mugitu'
import 'mugitu/scroll'
import 'mugitu/pin'

tweenTo('.showcase .phone', { rotate: 10, scroll: { el: '.showcase', pin: true, to: '+=1000', attached: true } })

tweenFrom('.showcase .caption', {
  y: 30,
  autoAlpha: 0,
  scroll: { el: '.showcase .caption', inPin: '.showcase' }
})
```

### Overlapping cards

With `pinSpacing: false` the next card slides over the pinned one. A distance is in px (`'+=100%'` is not a screen height), so use a function: it is read again on every refresh.

```js
import { scrollZone } from 'mugitu/scroll'
import 'mugitu/pin'

document.querySelectorAll('.stack .card').forEach(card => {
  scrollZone({ el: card, pin: true, pinSpacing: false, to: () => '+=' + innerHeight })
})
```

## Tips

- Pin a wrapper, not the element you animate with `x`, `y` or `scale`. The pin writes `position`, `top`, `left`, size and `translate`; your tween writes `transform`. They don't clash, but a wrapper keeps the layout easier to reason about.
- Turn on `markers: true` while you build. It shows where each zone starts and ends.
- Create pins from top to bottom, in page order. Each pin changes the height of the page below it.

## Not supported

| feature | why | use instead |
| --- | --- | --- |
| Choosing between fixed and transform pinning by hand | chosen for you: fixed on the window, `translate` inside a scroller | `pinReparent` when an ancestor breaks `position: fixed` |
| Saving and restoring other inline styles around a pin | the pin restores what it wrote, and `scope().revert()` restores the rest | create the zone inside `scope()` |

## See also

- [Scroll](/docs/scroll): every zone option, events and snapping.
- [Sequence](/docs/sequence): several steps in one pinned zone.
- [Tween](/docs/tween).
