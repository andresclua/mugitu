---
title: Auto
description: Physics worlds and scroll reveals from HTML data- attributes, with no JavaScript to write. One script tag or one import.
group: Physics
order: 2
import: import 'mugitu/auto'
size: +1.04 kB gz over core + split + scroll + physics
---

## Auto

`mugitu/auto` reads `data-` attributes from your HTML and calls the same functions you would call from JavaScript. It builds [physics](/docs/physics) worlds and fades elements in on scroll. It is a thin layer, not a second engine.

```html
<script src="https://unpkg.com/mugitu/dist/mugitu-auto.iife.js" defer></script>

<section data-world style="position: relative; height: 80vh">
  <h1 data-bodies="chars">Layout is the world.</h1>
</section>

<p data-reveal>I fade in when you scroll to me.</p>
```

The letters of the heading fall and pile up at the bottom of the section. The paragraph fades in the first time it scrolls into view.

The same markup running, with the module imported instead of the script tag. Grab the letters:

```html demo
<section data-world style="position: relative; height: 240px; width: 100%">
  <h1 data-bodies="chars">Layout is the world.</h1>
</section>
```

```css demo
section { border: 1px dashed #2b2a24; border-radius: 14px; overflow: hidden }
h1 { margin: 16px; font-size: 40px }
```

```js demo
import 'mugitu/auto'
// nothing else: the module reads the data- attributes when the page loads
```

## Install

| how | code | what you get |
| --- | --- | --- |
| script tag | `<script src="…/dist/mugitu-auto.iife.js" defer>` | one file with the core, scroll, split, physics, launch and auto, as the global `mugitu` |
| bundler | `import 'mugitu/auto'` | the page is scanned when the module loads |
| bundler, with control | `import { auto } from 'mugitu/auto'` | the same, plus `auto.scan()` and `auto.revert()` |

The page is scanned once on load (on `DOMContentLoaded` if the document is still loading). The whole stack weighs 24.15 kB gz: auto itself adds 1.06 kB over core + split + scroll + physics.

## Attributes

| attribute | goes on | value | what it does |
| --- | --- | --- | --- |
| `data-world` | the stage | physics options (optional) | makes this element a physics world. Its box is the walls |
| `data-body` | an element inside a world | none | a moving body |
| `data-bodies` | a text element inside a world | `chars`, `words` or `lines` | splits the text and makes each piece a body |
| `data-drop` | a `data-body` or `data-bodies` element | `click` or `enter` | when the body joins the world. Without it, on load |
| `data-static` | an element inside a world | none | a body that never moves: a floor, a shelf, a wall |
| `data-sensor` | an element inside a world | none | counts the bodies inside it and writes the number to `data-count` |
| `data-link` | an element inside a world | link options | hangs the element from a point of the stage |
| `data-grab` | a body, or an element around bodies | none | those bodies can be grabbed and thrown with the pointer |
| `data-home` | a button inside a world | a selector | on click, sends those bodies back to their place in the layout |
| `data-push` | a button inside a world | push options | on click, gives bodies a push |
| `data-reveal` | any element | tween options (optional), and scroll options as `scroll.*` | fades the element in once, when it scrolls into view |

Elements are looked up inside each `data-world`, so the selectors of `data-home` and `data-push` only match inside their own world.

`data-sensor` counts what falls into it. Here the cup turns pink once it holds three balls; the number is in `data-count`:

```html demo
<section class="stage" data-world>
  <div class="ball" data-body style="left: 30%"></div>
  <div class="ball" data-body style="left: 45%; top: -60px"></div>
  <div class="ball" data-body style="left: 60%; top: -120px"></div>
  <div class="cup" data-sensor></div>
</section>
```

```css demo
.stage { position: relative; width: 100%; height: 240px; overflow: hidden; border: 1px dashed #2b2a24; border-radius: 14px }
.ball { position: absolute; top: 0; width: 36px; height: 36px; border-radius: 50%; background: #fff447 }
.cup { position: absolute; left: 25%; bottom: 0; width: 50%; height: 70px; border: 3px solid #2b2a24; border-top: 0 }
.cup::after { content: attr(data-count); position: absolute; right: 8px; top: 4px; font: 600 14px ui-monospace, monospace; color: #b3ae9f }
.cup[data-count="3"] { border-color: #e02bd1 }
```

```js demo
import 'mugitu/auto'
```

`data-home` puts bodies back where the layout had them. Let the word fall, then rebuild it:

```html demo
<section class="stage" data-world>
  <h2 data-bodies="chars">Home</h2>
  <button data-home="h2">Rebuild</button>
</section>
```

```css demo
.stage { position: relative; width: 100%; height: 240px; overflow: hidden; border: 1px dashed #2b2a24; border-radius: 14px }
h2 { margin: 16px; font-size: 64px; line-height: 1 }
button { position: absolute; right: 12px; top: 12px }
```

```js demo
import 'mugitu/auto'
```

`data-grab` lets the pointer pick bodies up and throw them. Only the marked ones:

```html demo
<section class="stage" data-world>
  <div class="box" data-body data-grab style="left: 20%">grab</div>
  <div class="box" data-body data-grab style="left: 45%">me</div>
  <div class="box still" data-body style="left: 70%">not me</div>
</section>
```

```css demo
.stage { position: relative; width: 100%; height: 240px; overflow: hidden; border: 1px dashed #2b2a24; border-radius: 14px }
.box { position: absolute; top: 0; width: 90px; height: 90px; border-radius: 14px; background: #fff447; color: #050505; display: grid; place-items: center; font-weight: 800 }
.box.still { background: #2b2a24; color: #b3ae9f }
```

```js demo
import 'mugitu/auto'
```

`data-bodies` also splits by words or lines. By words, the sentence falls apart in chunks; `data-grab` on the stage lets you throw them:

```html demo
<section class="stage" data-world="bounce: 0.3" data-grab>
  <p class="t" data-bodies="words">Every word is a body you can knock over.</p>
</section>
```

```css demo
.stage { position: relative; width: 100%; height: 240px; overflow: hidden; border: 1px dashed #2b2a24; border-radius: 14px }
.t { margin: 16px; font-size: 30px; font-weight: 800; line-height: 1.1 }
```

```js demo
import 'mugitu/auto'
```

### Per-body attributes

The physics world itself reads these on every body element, from HTML or from JavaScript:

| attribute | value | what it does |
| --- | --- | --- |
| `data-shape` | `circle` or `box` | forces the collision shape (by default a square with `border-radius` of 50 % or more is a circle) |
| `data-bounce` | number | this body's bounce, overriding the world's |
| `data-friction` | number | this body's friction, overriding the world's |
| `data-rotate` | `false` | this body does not spin |

## Value syntax

Values with options use `key: value` pairs separated by `;`, like inline CSS.

```html
<section data-world="gravity.y: 1200; bounce: 0.4; air: 0.02; rotate: false">
```

- **Dotted keys** build nested objects: `gravity.y: 1200` is `{ gravity: { y: 1200 } }`.
- **Numbers** become numbers, `true` and `false` become booleans, everything else stays text. Don't quote text: `target: .ball`, not `target: '.ball'`.
- Spaces around keys and values are ignored. An empty attribute means no options.

### `data-world` options

These are the options of `physics()`. See [Physics](/docs/physics) for each one.

| key | example | what it does |
| --- | --- | --- |
| `gravity.x`, `gravity.y` | `gravity.y: 2200` | gravity in px/s² (default `x: 0`, `y: 2200`) |
| `air` | `air: 0.01` | air drag |
| `bounce` | `bounce: 0.3` | how much bodies bounce |
| `friction` | `friction: 0.4` | friction between bodies |
| `inset` | `inset: 2` | shrinks every collision shape by this many px |
| `shape` | `shape: circle` | `box` or `circle` for every body |
| `rotate` | `rotate: false` | `false`: bodies don't spin |
| `substeps` | `substeps: false` | turns sub-stepping off |
| `pointer.grab` | `pointer.grab: true` | `true`: every body can be grabbed |
| `pointer.push` | `pointer.push: 120` | the pointer shoves bodies it moves through |
| `debug` | `debug: true` | draws the collision shapes on a canvas over the stage |

`gravity: 2200` is short for `gravity.y: 2200`.

`pointer.*` keys on `data-world` add to the grab setting that `data-grab` makes; they do not replace it.

### `data-link` options

| key | default | what it does |
| --- | --- | --- |
| `anchor` | `50% 0` | the point of the stage it hangs from: `x y`, each in px or % of the stage's size |
| `length` | `100` | the rest length of the link, in px |
| `stiffness` | `60` | how stiff the spring is |
| `damping` | `4` | how fast the swing calms down |
| `rigid` | `false` | `true`: a rod of fixed length instead of a spring |

The element joins the world as a body; it does not need `data-body` too.

A sign that hangs from the top of the stage on a spring. Grab it and let go:

```html demo
<section class="stage" data-world="pointer.grab: true">
  <div class="sign" data-link="anchor: 50% 0; length: 90; stiffness: 40; damping: 2">open</div>
</section>
```

```css demo
.stage { position: relative; width: 100%; height: 240px; overflow: hidden; border: 1px dashed #2b2a24; border-radius: 14px }
.sign { position: absolute; left: calc(50% - 60px); top: 60px; width: 120px; height: 50px; border-radius: 10px; background: #e02bd1; color: #050505; display: grid; place-items: center; font-weight: 800 }
```

```js demo
import 'mugitu/auto'
```

### `data-push` options

| key | what it does |
| --- | --- |
| `target` | a selector for the bodies to push (required) |
| `x`, `y` | velocity to add, in px/s |
| `spin` | spin to add, in degrees/s |

Each click kicks the ball up and spins it:

```html demo
<section class="stage" data-world="bounce: 0.6">
  <div class="ball" data-body></div>
  <button data-push="target: .ball; y: -1300; x: 200; spin: 540">Kick</button>
</section>
```

```css demo
.stage { position: relative; width: 100%; height: 240px; overflow: hidden; border: 1px dashed #2b2a24; border-radius: 14px }
.ball { position: absolute; left: 30%; bottom: 0; width: 48px; height: 48px; border-radius: 50%; background: #fff447 }
button { position: absolute; right: 12px; top: 12px }
```

```js demo
import 'mugitu/auto'
```

### `data-drop` values

| value | the body joins the world |
| --- | --- |
| none | as soon as the page is scanned |
| `click` | when the element itself is clicked |
| `enter` | when the world's stage scrolls into view |

`click`: each box waits in place until you click it:

```html demo
<section class="stage" data-world>
  <div class="box" data-body data-drop="click" style="left: 15%">1</div>
  <div class="box" data-body data-drop="click" style="left: 42%">2</div>
  <div class="box" data-body data-drop="click" style="left: 69%">3</div>
</section>
```

```css demo
.stage { position: relative; width: 100%; height: 240px; overflow: hidden; border: 1px dashed #2b2a24; border-radius: 14px }
.box { position: absolute; top: 20px; width: 70px; height: 70px; border-radius: 12px; background: #fff447; color: #050505; display: grid; place-items: center; font-weight: 800; cursor: pointer }
```

```js demo
import 'mugitu/auto'
```

`enter`: the letters wait until the stage scrolls into view. Scroll inside the demo:

```html demo
<p class="scroll-hint">scroll inside ↓</p>
<div class="space"></div>
<section class="stage" data-world>
  <h2 data-bodies="chars" data-drop="enter">Dropped on arrival.</h2>
</section>
<div class="space"></div>
```

```css demo
.stage { position: relative; width: 100%; height: 240px; overflow: hidden; border: 1px dashed #2b2a24; border-radius: 14px }
h2 { margin: 16px; font-size: 40px }
```

```js demo
import 'mugitu/auto'
```

### `data-reveal` options

`data-reveal` runs a `tweenFrom` with these defaults. Any tween option in the attribute overrides them; see [Tween](/docs/tween) and the [easing editor](/tools/easing).

| key | default |
| --- | --- |
| `autoAlpha` | `0` |
| `y` | `40` |
| `duration` | `0.8` |

```html
<h2 data-reveal="y: 80; duration: 1.2; easing: out3">Slower, from further down</h2>
<p data-reveal="x: -40; y: 0; delay: 0.2">From the left, a bit later</p>
```

The reveal plays once, when the top of the element reaches the bottom of the screen.

Three cards, each with its own options. Scroll inside the demo:

```html demo
<p class="scroll-hint">scroll inside ↓</p>
<div class="space"></div>
<div class="card" data-reveal>Default: up 40 px, 0.8 s</div>
<div class="card" data-reveal="y: 0; x: -80; duration: 1.2; easing: out4">From the left, slower</div>
<div class="card" data-reveal="y: 0; scale: 0.8; easing: outBack">Grows in</div>
<div class="space"></div>
```

```css demo
.card { width: min(420px, 90%); padding: 22px; border-radius: 14px; background: #161512; border: 1px solid #2b2a24; font-weight: 700 }
```

```js demo
import 'mugitu/auto'
```

With `scroll.*` the reveal waits for another point: here, until the card's top reaches the middle of the screen.

```html demo
<p class="scroll-hint">scroll inside ↓</p>
<div class="space"></div>
<div class="card" data-reveal="scroll.from.screen: 50%">Waits for the middle</div>
<div class="space"></div>
```

```css demo
.card { width: min(420px, 90%); padding: 22px; border-radius: 14px; background: #161512; border: 1px solid #2b2a24; font-weight: 700 }
```

```js demo
import 'mugitu/auto'
```

## A full example

```html
<!doctype html>
<html lang="en">
<head>
  <script src="https://unpkg.com/mugitu/dist/mugitu-auto.iife.js" defer></script>
  <style>
    .stage { position: relative; height: 90vh; overflow: hidden; }
    .ball { width: 60px; height: 60px; border-radius: 50%; background: tomato; }
    .shelf { width: 40%; height: 12px; margin: 30vh 0 0 10%; background: #333; }
    .cup { position: absolute; right: 5%; bottom: 0; width: 160px; height: 120px; border: 3px solid #333; }
    .sign { position: absolute; left: 45%; top: 20%; padding: 8px 16px; background: gold; }
  </style>
</head>
<body>
  <section class="stage" data-world="gravity.y: 2200; bounce: 0.35; inset: 1">
    <h1 data-bodies="chars" data-drop="enter">Layout is the world.</h1>
    <p class="shelf" data-static></p>
    <div class="ball" data-body data-bounce="0.9" data-grab data-drop="click"></div>
    <div class="cup" data-sensor></div>
    <div class="sign" data-link="anchor: 50% 0; length: 160; stiffness: 60">Hang in there</div>
    <button data-push="target: .ball; y: -1400; spin: 360">Kick</button>
    <button data-home="h1">Rebuild the title</button>
  </section>

  <h2 data-reveal>Keep scrolling</h2>
  <p data-reveal="delay: 0.15">This paragraph follows the heading.</p>
</body>
</html>
```

- The title falls in letters when the section scrolls into view.
- The ball joins the world when clicked, and can then be grabbed and thrown.
- The cup gets `data-count="1"` while the ball is inside it, so CSS can react: `.cup[data-count="1"] { border-color: green; }`.
- "Rebuild the title" sends the letters back to their place in the heading.

A smaller version, all in HTML:

```html demo
<section class="stage" data-world="gravity.y: 2200; bounce: 0.35; inset: 1">
  <h1 data-bodies="chars" data-drop="enter">Layout is the world.</h1>
  <p class="shelf" data-static></p>
  <div class="ball" data-body data-bounce="0.9" data-grab data-drop="click"></div>
  <div class="cup" data-sensor></div>
  <button data-push="target: .ball; y: -1400; spin: 360">Kick</button>
  <button data-home="h1">Rebuild the title</button>
</section>
```

```css demo
.stage { position: relative; width: 100%; height: 250px; overflow: hidden; border: 1px dashed #2b2a24; border-radius: 14px }
h1 { margin: 12px; font-size: 36px }
.ball { position: absolute; left: 60%; top: 20px; width: 44px; height: 44px; border-radius: 50%; background: #fff447 }
.shelf { position: absolute; left: 10%; top: 150px; width: 40%; height: 12px; margin: 0; background: #2b2a24 }
.cup { position: absolute; right: 5%; bottom: 0; width: 120px; height: 80px; border: 3px solid #2b2a24; border-top: 0 }
.cup[data-count="1"] { border-color: #e02bd1 }
button { position: relative; margin: 6px 0 0 12px }
```

```js demo
import 'mugitu/auto'
```

## JavaScript

| function | what it does |
| --- | --- |
| `auto.scan(root?)` | builds the worlds and reveals inside `root` (default `document`). Each element is set up only once. Returns the worlds found |
| `auto.revert(root?)` | takes back everything `scan` made inside `root`: worlds, split text, reveals |
| `parse(value)` | the value parser: `parse('gravity.y: 0; rotate: false')` gives `{ gravity: { y: 0 }, rotate: false }` |

```js
import { auto } from 'mugitu/auto'

const main = document.querySelector('main')
if (main) {
  auto.revert(main) // before you replace the content
  // … new HTML goes into main …
  auto.scan(main)   // after
}
```

There is no automatic watch for new elements. Pages that change without a reload call `auto.scan()` and `auto.revert()` themselves.

### Mixing with JavaScript

`physics.get(stage)` returns the world made from HTML, so you can drive it with the JS API. In the script-tag build, the same functions live on the global `mugitu`.

```js
import { tweenTo } from 'mugitu'
import 'mugitu/auto'
import { physics } from 'mugitu/physics'

const world = physics.get('.stage')
if (world) {
  // flip gravity for a second, then back
  tweenTo(world, { 'gravity.y': -2200, duration: 0.6, yoyo: true, repeat: 1, repeatDelay: 1 })
}
```

`auto.scan()` also returns the worlds:

```js
import { auto } from 'mugitu/auto'

const [world] = auto.scan()
world?.push('.ball', { y: -900 })
```

## Accessibility

- `data-bodies` uses [Split](/docs/split) with its default `aria: 'auto'`: the element keeps its text in `aria-label`, and the pieces are hidden from screen readers.
- Auto does not check `prefers-reduced-motion`. To turn everything off for users who ask for less motion, revert it:

```js
import { auto } from 'mugitu/auto'

if (matchMedia('(prefers-reduced-motion: reduce)').matches) auto.revert()
```

- Buttons with `data-home` and `data-push` are plain buttons: give them a clear label.

See [Accessibility](/docs/accessibility).

## Not supported

| feature | why | use instead |
| --- | --- | --- |
| Watching the page for new elements | an observer would cost on every page, even pages that never change | call `auto.scan(root)` after you add content |
| Attributes for other modules (drag, morphing, sequences, pins) | the layer covers physics and simple reveals; it grows only when there is real use | the JavaScript API |
| Canvas or WebGL scenes | there are no elements to read attributes from | `physics()` with objects, in JavaScript |

## See also

- [Physics](/docs/physics): every world option and method.
- [Split](/docs/split): what `data-bodies` uses.
- [Scroll](/docs/scroll): what `data-reveal` uses.
- Blog: [Physics with no JavaScript](/blog/physics-with-no-javascript), a walk-through.
- [Tween](/docs/tween).
