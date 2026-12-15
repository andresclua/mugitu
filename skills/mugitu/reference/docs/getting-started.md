---
title: Getting started
description: Install mugitu, write your first animation, learn the few rules every module shares, and clean up with scope and responsive.
group: Start
order: 1
import: import { tweenTo, sequence } from 'mugitu'
size: 10.00 kB gz (core)
---

## What mugitu is

mugitu is a small animation library for the web. The core moves numbers, colors and CSS on DOM elements, SVG and plain objects. Every other feature is a separate module, and you only download the modules you import.

## Install

```sh
npm install mugitu
```

Import what you need from the package. Bundlers drop everything you do not use.

```js
import { tweenTo, sequence } from 'mugitu'

tweenTo('.box', { x: 200, rotate: 90, duration: 1, easing: 'out3' })

sequence()
  .tweenFrom('.title', { y: 40, autoAlpha: 0 })
  .tweenFrom('.nav a', { y: -20, lag: 0.05 }, '-=0.3')
```

### Without a bundler

The package ships IIFE builds for a plain `<script>` tag. They put everything on one global object, `mugitu`.

```html
<script src="https://unpkg.com/mugitu/dist/mugitu.iife.js"></script>
<script>
  mugitu.tweenTo('.box', { x: 200, duration: 1 })
</script>
```

| file | what it holds |
|---|---|
| `dist/mugitu.iife.js` | the core: everything exported by `mugitu` |
| `dist/mugitu-scroll.iife.js` | the core plus scroll, pin and snap |
| `dist/mugitu-auto.iife.js` | the core plus scroll, split, physics and auto (for [HTML without JavaScript](/docs/auto)) |

The library is safe to import on the server: nothing reads `window` or `document` until you create an animation.

## Your first animation

```js
import { tweenTo } from 'mugitu'

const anim = tweenTo('.box', { x: 200, duration: 1 })
```

Here it is, running. Every docs page has demos like this one: the tabs show the whole page, Replay runs it again.

```html demo
<div class="box"></div>
```

```js demo
import { tweenTo } from 'mugitu'

const anim = tweenTo('.box', { x: 200, duration: 1 })
```

`tweenTo` animates from the current value to the one you give. It returns an animation you can control (`pause()`, `reverse()`, `seek()`…) and `await`. The full list is on the [tween page](/docs/tween).

The defaults are `duration: 0.5` (seconds) and `easing: 'out1'`, the same curve as GSAP's own default.

## The rules every module shares

### One object

Every function takes one object. Reserved keys are options. Every other key is a property to animate.

```js
tweenTo('.card', {
  // options
  duration: 0.8,
  delay: 0.2,
  easing: 'inOut2',
  // properties
  x: 100,
  backgroundColor: '#ff4400'
})
```

The reserved keys of a tween are: `duration`, `delay`, `easing`, `easingEach`, `lag`, `repeat`, `repeatDelay`, `yoyo`, `paused`, `immediateRender`, `overwrite`, `clearProps`, `modify`, `round`, `keyframes`, `id`, `data`, `scroll` and the callbacks `onStart`, `onUpdate`, `onComplete`, `onRepeat`, `onReverseComplete`, `onInterrupt`. A module you import can add its own keys (for example `bend` from [path](/docs/path)).

Because of this rule, you cannot animate a property whose name is one of those options.

### An array is always keyframes

An array is a list of values the animation passes through, in order. This works in `tweenTo`, `tweenFrom` and `tweenFromTo`.

```js
tweenTo('.ball', { y: [0, -120, 0], duration: 1 })  // up and back down
tweenTo('.bar', { scaleX: [0, 1] })                  // two values: from, to
```

So anything that is a range or a pair is written as an object, never as an array: `{ start, end }`, `{ min, max }`, `{ x, y }`, `{ from, to }`.

### `lag` spreads a group in time

When a tween has many targets, `lag` delays each one a bit more than the one before.

```js
tweenFrom('.list li', { y: 20, autoAlpha: 0, lag: 0.05 })
tweenFrom('.grid .cell', { scale: 0, lag: { each: 0.04, from: 'center', grid: [6, 8] } })
```

`lag` has the same name and shape in every module. The full options are on the [tween page](/docs/tween#lag).

### Events

The lifecycle callbacks of an animation are plain keys: `onStart`, `onUpdate`, `onComplete`, `onRepeat`, `onReverseComplete`, `onInterrupt`.

```js
tweenTo('.box', { x: 200, onComplete: anim => console.log('done', anim.progress) })
```

Modules that react to the user or the page (scroll, drag, gesture, alter, split) group their events in one `on: {}` object, with short names such as `enter`, `leave`, `press`, `release`, `drag` and `rest`.

```js
import 'mugitu/scroll'

tweenTo('.panel', {
  x: 300,
  scroll: { el: '.panel', on: { enter: zone => console.log('in view', zone.progress) } }
})
```

### Degrees, not radians

Every angle is in degrees: `rotate`, `rotateX`, `rotateY`, `skewX`, `skewY`, and the angles modules give you back. To use radians, convert: `deg = rad * 180 / Math.PI`.

### Importing a module is using it

There is no registration step. Some modules add keys to the core when you import them.

```js
import 'mugitu/svg'

tweenTo('#line', { trace: '0% 100%' })
```

If you use one of those keys without its import, mugitu throws a clear error, for example `Use of 'trace' needs: import 'mugitu/svg'`.

## Clean up with scope

`scope(fn)` collects everything created while `fn` runs: tweens, sequences, scroll zones, splits, drags, engine jobs. `revert()` undoes all of it and puts the elements back as they were.

```js
import { scope, tweenTo, tweenFrom } from 'mugitu'

const s = scope(() => {
  tweenFrom('.hero h1', { y: 40, autoAlpha: 0 })
  tweenTo('.hero .bg', { scale: 1.1, duration: 2 })
})

// later, when the component or page goes away
s.revert()
```

| method | what it does |
|---|---|
| `revert()` | reverts everything collected, newest first, and empties the list |
| `add(fn)` | runs `fn` inside the scope now and returns what `fn` returns |
| `wrap(fn)` | returns a version of `fn` that runs inside the scope every time it is called. Use it for event handlers |

| option | type | default | what it does |
|---|---|---|---|
| `root` | `Element` or `{ current: Element \| null }` | none | text selectors created inside the scope are searched only inside `root`. Accepts a React ref; with Vue, pass `root.value` once mounted. See [Frameworks](/docs/frameworks) |

```js
const card = document.querySelector('.card')
const button = document.querySelector('button')

const s = scope(() => {
  tweenFrom('.title', { y: 20 }) // only the .title inside card
}, { root: card })

button?.addEventListener('click', s.wrap(() => {
  tweenTo('.title', { x: 50 }) // created later, still collected
}))
```

`root` is what keeps two copies of the same component from animating each other.

Two cards, one scope each, with `root`: each button animates only the title inside its own card. Revert puts both back.

```html demo
<div class="row">
  <div class="card"><p class="title">One</p><button>Move</button></div>
  <div class="card"><p class="title">Two</p><button>Move</button></div>
</div>
<button id="revert">Revert both</button>
```

```css demo
.card { width: 180px; padding: 14px; border: 1px solid #2b2a24; border-radius: 14px }
.title { font-size: 28px; font-weight: 900; margin: 0 0 10px }
```

```js demo
import { scope, tweenTo, tweenFrom } from 'mugitu'

const scopes = [...document.querySelectorAll('.card')].map(card => {
  const s = scope(() => {
    tweenFrom('.title', { y: 20, autoAlpha: 0 }) // only the .title inside card
  }, { root: card })
  card.querySelector('button').addEventListener('click', s.wrap(() => {
    tweenTo('.title', { x: 50 }) // created later, still collected
  }))
  return s
})
document.getElementById('revert').addEventListener('click', () => scopes.forEach(s => s.revert()))
```

## Change with the screen: responsive

`responsive` creates a scope while a media query matches and reverts it when it stops matching.

```js
import { responsive, tweenTo } from 'mugitu'

const r = responsive({
  conditions: {
    isDesktop: '(min-width: 800px)',
    reduceMotion: '(prefers-reduced-motion: reduce)'
  }
}, c => {
  tweenTo('.menu', { x: c.isDesktop ? 0 : -300, duration: c.reduceMotion ? 0 : 0.6 })
})

// r.revert() stops listening and reverts the current scope
```

The callback runs again, in a new scope, every time one of the conditions changes. It runs only while at least one condition matches.

There is also a short form, one function per query:

```js
responsive({
  '(min-width: 800px)': () => { tweenTo('.aside', { x: 0 }) },
  '(max-width: 799px)': () => { tweenTo('.aside', { x: -300 }) }
})
```

Where `matchMedia` does not exist (on the server), `responsive` does nothing. See [accessibility](/docs/accessibility) for reduced motion.

Resize your browser window: below 800 px the menu slides out, above it slides back. The demo is as wide as the panel, so on a phone you see the narrow one.

```html demo
<div class="menu">menu</div>
<p class="mono" id="v"></p>
```

```css demo
.menu { padding: 14px 40px; background: #fff447; color: #050505; font-weight: 800; border-radius: 12px }
#v { color: #b3ae9f }
```

```js demo
import { responsive, tweenTo } from 'mugitu'

const v = document.getElementById('v')
responsive({
  conditions: {
    isDesktop: '(min-width: 600px)',
    reduceMotion: '(prefers-reduced-motion: reduce)'
  }
}, c => {
  v.textContent = c.isDesktop ? 'wide: menu in' : 'narrow: menu out'
  tweenTo('.menu', { x: c.isDesktop ? 0 : -300, duration: c.reduceMotion ? 0 : 0.6 })
})
```

## Modules

Sizes are gzip, measured by the build (1 kB = 1000 B). "Adds" is what the module adds to a bundle that already has the core.

| module | import | size |
|---|---|---|
| [tween](/docs/tween) | `mugitu` | 10.00 kB (core) |
| [sequence](/docs/sequence) | `mugitu` | in the core |
| [scroll](/docs/scroll) | `mugitu/scroll` | adds 3.43 kB (snap, `mugitu/snap`, adds 0.65 kB more; markers, `mugitu/markers`, 0.53 kB) |
| [pin](/docs/pin) | `mugitu/pin` | adds 0.94 kB to core + scroll (14.59 kB together) |
| [split](/docs/split) | `mugitu/split` | adds 1.97 kB |
| [alter](/docs/alter) | `mugitu/alter` | adds 4.15 kB |
| [svg](/docs/svg) | `mugitu/svg` | adds 6.19 kB (`mugitu/svg-even` adds 0.40 kB more) |
| [path](/docs/path) | `mugitu/path` | adds 3.92 kB (1.25 kB over svg) |
| [text](/docs/text) | `mugitu/text` | adds 1.95 kB |
| [drag](/docs/drag) | `mugitu/drag` | adds 4.18 kB to core + fling (`mugitu/fling` adds 0.98 kB) |
| [gesture](/docs/gesture) | `mugitu/gesture` | adds 1.92 kB |
| [physics](/docs/physics) | `mugitu/physics` | 17.63 kB with the core; `mugitu/physics/launch` adds 0.52 kB |
| [auto](/docs/auto) | `mugitu/auto` | adds 1.04 kB to core + split + scroll + physics |
| [utils](/docs/utils) | `mugitu/utils` | 0.10 to 1.14 kB per function, no core needed |
| [easing](/docs/easing) | `mugitu` | in the core |
| [engine](/docs/engine) | `mugitu` | in the core |
| [accessibility](/docs/accessibility) | `mugitu` | in the core (`responsive`) |
| [devtools](/docs/devtools) | `mugitu/devtools` | adds 16.91 kB, for development only |

Everything exported by `mugitu` together is 11.14 kB. `tweenTo` alone is 8.77 kB.

## See also

- [Tween](/docs/tween): every option, value and method
- [Sequence](/docs/sequence): chain animations on one timeline
- [Easing](/docs/easing) and the [easing editor](/tools/easing)
- [Engine](/docs/engine): the frame loop
- [The animation skill](/skill): ask Claude, Cursor or Codex how to animate something and get advice and mugitu code
- Blog: [Introducing mugitu](/blog/introducing-mugitu) and [You might not need an animation library](/blog/you-might-not-need-an-animation-library)
