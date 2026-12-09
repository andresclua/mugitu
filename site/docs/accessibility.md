---
title: Accessibility
description: How mugitu handles screen readers in split and text, what drag does not do for keyboards, and how to honor reduced motion with responsive.
group: Guides
order: 1
import: import { responsive } from 'mugitu'
size: +0 kB gz over the core
---

## Accessibility

Motion can help people follow a change, or make a page hard to use. This page lists what mugitu does for you, what it leaves to you, and short patterns for the rest.

In short:

- `split` and the `write`/`scramble` text effects keep the real text readable by screen readers by default.
- mugitu does **not** read `prefers-reduced-motion` on its own. You decide what to do with it, and `responsive` makes that easy.
- `drag` and `gesture` add no keyboard handling. Keyboard access is yours to add.

```js
import { responsive, tweenFrom } from 'mugitu'

responsive({ '(prefers-reduced-motion: no-preference)': () => {
  tweenFrom('.hero h1', { y: 40, autoAlpha: 0, duration: 0.8 })
} })
```

The heading animates only for people who have not asked for less motion. Everyone else sees it in place at once.

## Reduced motion

Operating systems have a "reduce motion" setting, and browsers expose it as the `prefers-reduced-motion` media query. No module in mugitu checks it for you. Use `responsive` from the core: it runs your function while a media query matches and reverts everything created inside it (tweens, sequences, scroll zones, splits) when the query stops matching. The revert puts inline styles back, so nothing is left half-animated.

### Only animate when motion is fine

The short form takes media queries as keys. Put every animation inside the `no-preference` one.

```js
import { responsive, tweenFrom, sequence } from 'mugitu'

responsive({
  '(prefers-reduced-motion: no-preference)': () => {
    sequence()
      .tweenFrom('.nav a', { y: -20, autoAlpha: 0, lag: 0.05 })
      .tweenFrom('.hero', { scale: 0.95, autoAlpha: 0 }, '<0.2')
    tweenFrom('.card', { y: 60, autoAlpha: 0, scroll: { el: '.cards' } })
  }
})
```

If the user turns the setting on while the page is open, the animations are reverted on the spot.

### A calmer version instead of none

Reduced motion does not have to mean no motion. A fade with no movement is usually fine. Use `conditions` to get both flags in one function:

```js
import { responsive, tweenFrom } from 'mugitu'

responsive({
  conditions: {
    reduce: '(prefers-reduced-motion: reduce)',
    full: '(prefers-reduced-motion: no-preference)'
  }
}, c => {
  if (c.reduce) tweenFrom('.panel', { autoAlpha: 0, duration: 0.3 })
  else tweenFrom('.panel', { x: -80, rotate: -4, autoAlpha: 0, duration: 0.8, easing: 'outBack' })
})
```

With `conditions`, the function runs only while at least one condition matches. That is why both queries are listed: one of them always matches, so the function always runs.

The demo can't switch your system setting, so the switch below stands in for it: the same two branches, run by hand.

```html demo
<label><input type="checkbox" id="reduce"> reduce motion</label>
<div class="panel box"></div>
<button id="play">Play</button>
```

```css demo
.panel { width: 160px; height: 90px; min-height: 0; border: 0; padding: 0; flex: none }
label { color: #b3ae9f }
```

```js demo
import { tweenFrom } from 'mugitu'

const reduce = document.getElementById('reduce')
const play = () => {
  if (reduce.checked) tweenFrom('.panel', { autoAlpha: 0, duration: 0.3 })
  else tweenFrom('.panel', { x: -80, rotate: -4, autoAlpha: 0, duration: 0.8, easing: 'outBack' })
}
document.getElementById('play').addEventListener('click', play)
reduce.addEventListener('change', play)
play()
```

### One-off checks

For a single animation that runs on a click, reading the media query at that moment is enough:

```js
import { alter } from 'mugitu/alter'

const reduce = matchMedia('(prefers-reduced-motion: reduce)')

button.addEventListener('click', () => {
  alter('.card', () => grid.classList.toggle('list'), { duration: reduce.matches ? 0 : 0.6 })
})
```

### HTML reveals

`mugitu/auto` scans the page for `data-reveal` on load. It does not check reduced motion either. To turn the reveals off, revert them:

```js
import { auto } from 'mugitu/auto'

if (matchMedia('(prefers-reduced-motion: reduce)').matches) auto.revert()
```

`auto.revert(root)` takes back everything `auto` made inside `root`, physics scenes (`data-world`) included. Pass a narrower root if you want to keep those.

## Screen readers

### split

Splitting text into one element per character would make many screen readers spell it out letter by letter. `split` prevents that with the `aria` option.

| `aria` | what split does | use it for |
|---|---|---|
| `'auto'` (default) | Puts the original text in the element's `aria-label` and marks every piece (and every mask) `aria-hidden="true"`. | Any text that carries meaning. |
| `'hidden'` | Marks the element itself `aria-hidden="true"`, and the pieces too. | Decorative text that repeats something said elsewhere. |
| `'none'` | Adds no ARIA at all. | When you manage ARIA yourself. |

```js
import { tweenFrom } from 'mugitu'
import { split } from 'mugitu/split'

const s = split('.title', 'words,chars')   // aria: 'auto'
tweenFrom(s.chars, { y: 20, autoAlpha: 0, lag: 0.02 })
```

`revert()` restores the element's own `aria-label` and `aria-hidden` (or removes them if it had none). With `autoSplit`, each new split sets the label again.

An `aria-label` is not read on every element by every screen reader (on a plain `div` or `span` some ignore it). For text that matters, split a heading, paragraph or link. See [/docs/split](/docs/split).

### write and scramble

The `write` and `scramble` properties of [mugitu/text](/docs/text) change text on every frame. With `aria: 'auto'` (the default) the element gets the **final** text as its `aria-label`, and the changing copy goes in an `aria-hidden` span. A screen reader reads the finished sentence once, not every step or the random characters.

```js
import { tweenTo } from 'mugitu'
import 'mugitu/text'

tweenTo('.status', { write: { value: 'Saved', by: 'char' }, duration: 0.6 })
tweenTo('.code', { scramble: { value: 'ACCESS GRANTED', chars: 'upper' }, duration: 1.2 })
```

With `aria: 'none'` the text is written straight into the element: faster, but a screen reader may read each step. When the tween reverts, the element's children and its own `aria-label` come back.

### alter

`alter` moves elements on screen with transforms. The DOM order after your change is what screen readers and the Tab key follow, so make the DOM change itself correct (reorder the nodes, not only their look). Elements hidden with `display: none` in the change are hidden from screen readers at once, even while `on.leave` animates them out.

## Keyboard

### drag

`drag` listens to pointer events (mouse, touch, pen). It adds no keyboard handling, no `tabindex` and no ARIA role. What it does:

- Sets `touch-action` so the page can still scroll along the axis that is not dragged (`nativeScroll`).
- With `grabClickables: false`, links, buttons and fields inside the element are pressed as usual instead of starting a drag.
- With `passthrough: true`, the press keeps its default: text selection and focus.
- After a real drag, the click that follows is stopped, so a link inside does not open by accident. A plain click still goes through.

If dragging changes a value or an order, give keyboard users another way. A press always starts from where the element is now, so a tween made by a key press and a later drag work together:

```js
import { tweenTo } from 'mugitu'
import { drag } from 'mugitu/drag'

drag(knob, { axis: 'x', within: '.track' })

knob.tabIndex = 0
knob.setAttribute('role', 'slider')
knob.addEventListener('keydown', e => {
  const step = e.key === 'ArrowRight' ? 20 : e.key === 'ArrowLeft' ? -20 : 0
  if (!step) return
  e.preventDefault()
  tweenTo(knob, { x: '+=' + step, duration: 0.15 })
})
```

Keep the `aria-valuenow` and the bounds in sync yourself. [/docs/drag](/docs/drag) has a full slider example.

### Hover and call-to-action effects

An effect that plays on `mouseenter` never plays for keyboard users. Start it on focus too, and make sure the control works the same with or without the animation:

```js
import { tweenTo } from 'mugitu'

const cta = document.querySelectorAll('.cta')
cta.forEach(el => {
  const on = () => { tweenTo(el, { scale: 1.05, duration: 0.2 }) }
  const off = () => { tweenTo(el, { scale: 1, duration: 0.2 }) }
  el.addEventListener('pointerenter', on)
  el.addEventListener('focus', on)
  el.addEventListener('pointerleave', off)
  el.addEventListener('blur', off)
})
```

## Content that starts hidden

`autoAlpha: 0` writes `visibility: hidden` as well as `opacity: 0`. Hidden content is skipped by screen readers and cannot get focus until it shows. That is right while it is off screen, but a scroll reveal that never fires leaves it hidden for good. Two habits help:

- Prefer `tweenFrom` with a `scroll` zone that will be reached, and avoid hiding content far below the fold with conditions that may not happen.
- Inside a `no-preference` block (see [Reduced motion](#reduced-motion)), people who reduce motion never get the hidden starting state at all.

## Checklist

- Every animation sits behind `prefers-reduced-motion`, or has a calm version.
- Split and text effects keep `aria: 'auto'` unless you manage ARIA yourself.
- Draggable things have a keyboard path.
- Hover effects also run on focus.
- Nothing flashes more than three times a second. With `scramble`, the characters change every 0.05 / `flicker` seconds, so a lower `flicker` calms it down.
- The DOM order matches the visual order after an `alter`.

## Not supported

| feature | why | use instead |
|---|---|---|
| Reduced motion handled for you | the right response depends on the design: no motion, a fade, or a shorter duration | `responsive` with `(prefers-reduced-motion: …)` |
| Keyboard control in `drag` | the right keys and steps depend on what is dragged | a `keydown` handler that tweens the element |

## See also

- [/docs/split](/docs/split): the `aria` option in detail.
- [/docs/text](/docs/text): `write` and `scramble`.
- [/docs/drag](/docs/drag): keyboard fallback for a slider.
- [/docs/alter](/docs/alter): layout animations.
- [/docs/auto](/docs/auto): `data-reveal`.
- Blog: [Reduced motion without turning motion off](/blog/reduced-motion-without-turning-motion-off).
