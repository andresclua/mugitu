<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://mugitu.js.org/brand/mugitu-lockup-horizontal-dark.svg">
    <img src="https://mugitu.js.org/brand/mugitu-lockup-horizontal-light.svg" alt="mugitu" width="240">
  </picture>
</h1>

**Animate more, download less.** A small animation library for the web. You only pay for what you import.

[![npm](https://img.shields.io/npm/v/mugitu?color=fff447&labelColor=050505)](https://www.npmjs.com/package/mugitu) [![license](https://img.shields.io/npm/l/mugitu?color=fff447&labelColor=050505)](LICENSE)

[Docs](https://mugitu.js.org/docs/) · [Examples](https://mugitu.js.org/examples/) · [Cheatsheet](https://mugitu.js.org/cheatsheet/) · [Easing editor](https://mugitu.js.org/tools/easing/) · [Discord](https://discord.gg/Zjr6KRKGGF)

- **Small core.** Tweens, sequences, colors, CSS, SVG attributes and plain objects in 10.6 kB gzipped.
- **Modules, not a monolith.** Scroll, text, layout, SVG, drag and physics live in their own imports. Your bundle only grows with what you use.
- **Safe on the server.** Nothing touches `window` or `document` until you create an animation.
- **Typed.** TypeScript types ship with the package.
- **Works anywhere.** Plain HTML, any bundler, React, Vue and Angular.

## Install

```sh
npm install mugitu
```

Or with a plain `<script>` tag, no bundler:

```html
<script src="https://unpkg.com/mugitu/dist/mugitu.iife.js"></script>
<script>
  mugitu.tweenTo('.box', { x: 200, duration: 1 })
</script>
```

## Quick start

```js
import { tweenTo, sequence } from 'mugitu'

tweenTo('.box', { x: 200, rotate: 90, duration: 1, easing: 'out3' })

sequence()
  .tweenFrom('.title', { y: 40, autoAlpha: 0 })
  .tweenFrom('.nav a', { y: -20, lag: 0.05 }, '-=0.3')
```

## Modules

Sizes are minified and gzipped, measured on every build. Each one is what the module adds on top of the core.

| Import | What it does | Adds |
|---|---|---|
| [`mugitu`](https://mugitu.js.org/docs/tween/) | Tweens, sequences, easing, scope and responsive | 10.6 kB (core) |
| [`mugitu/scroll`](https://mugitu.js.org/docs/scroll/) | Tie tweens and sequences to the scroll: scrubbing, actions, batches, smooth scrollTo | 3.4 kB |
| [`mugitu/pin`](https://mugitu.js.org/docs/pin/) | Hold an element in place while its scroll zone is active | 1.0 kB |
| [`mugitu/snap`](https://mugitu.js.org/docs/scroll/) | Snap the scroll to points or sections | 0.7 kB |
| [`mugitu/markers`](https://mugitu.js.org/docs/scroll/) | Show where each scroll zone starts and ends, while you build | 0.5 kB |
| [`mugitu/split`](https://mugitu.js.org/docs/split/) | Split text into lines, words and characters, with masks | 2.0 kB |
| [`mugitu/text`](https://mugitu.js.org/docs/text/) | Type text in with `write`, reveal it with `scramble` | 1.9 kB |
| [`mugitu/alter`](https://mugitu.js.org/docs/alter/) | Animate layout changes from the old layout to the new one | 4.1 kB |
| [`mugitu/svg`](https://mugitu.js.org/docs/svg/) | Draw strokes with `trace`, turn one shape into another with `morph` | 6.2 kB |
| [`mugitu/path`](https://mugitu.js.org/docs/path/) | Move elements along a path and turn them with the curve | 3.9 kB |
| [`mugitu/drag`](https://mugitu.js.org/docs/drag/) | Drag with bounds, snapping, axis lock and inertia | 4.2 kB |
| [`mugitu/gesture`](https://mugitu.js.org/docs/gesture/) | Wheel, touch, pointer and scroll as one stream of deltas | 1.9 kB |
| [`mugitu/physics`](https://mugitu.js.org/docs/physics/) | Throw elements, or drop them into a world where they collide | 7.7 kB |
| [`mugitu/auto`](https://mugitu.js.org/docs/auto/) | Scroll reveals and physics from HTML `data-` attributes, no JavaScript | 1.0 kB |
| [`mugitu/react`](https://mugitu.js.org/docs/frameworks/) | The `useMugitu` hook, with cleanup on unmount | 0.3 kB |
| [`mugitu/utils`](https://mugitu.js.org/docs/utils/) | `clamp`, `mapRange`, `interpolate`, `random`, `snap`, `wrap`, `damp`, `ease`, `pointer` and more | from 0.1 kB each |
| [`mugitu/devtools`](https://mugitu.js.org/docs/devtools/) | A panel to see, scrub and debug animations while you build | 16.9 kB (dev only) |

## A few more

Reveal cards as they scroll into view:

```js
import { tweenFrom } from 'mugitu'
import 'mugitu/scroll'

tweenFrom('.card', { y: 40, autoAlpha: 0, lag: 0.1, scroll: { el: '.cards' } })
```

Slide a title in line by line:

```js
import { tweenFrom } from 'mugitu'
import { split } from 'mugitu/split'

const { lines } = split('.title', 'lines', { mask: 'lines' })
tweenFrom(lines, { yPercent: 100, duration: 0.8, lag: 0.08, easing: 'out3' })
```

Throw cards around a board:

```js
import { drag } from 'mugitu/drag'

drag('.card', { within: '.board', fling: true })
```

Switch a grid to a list and let the cards glide:

```js
import { alter } from 'mugitu/alter'

alter('.card', () => grid.classList.toggle('list'), { duration: 0.6 })
```

More in the [examples](https://mugitu.js.org/examples/), each with its full source.

## Accessibility

Split and text keep the original text readable by screen readers. Use `responsive` to honor `prefers-reduced-motion`. The [accessibility guide](https://mugitu.js.org/docs/accessibility/) covers what each module does and does not do for you.

## Coming from another library?

[Compare](https://mugitu.js.org/compare/) shows mugitu next to the main alternatives, size by size, and how to move your code over.

## Community

Questions, ideas and things you built: [join the Discord](https://discord.gg/Zjr6KRKGGF). Bugs go in [GitHub issues](https://github.com/andresclua/mugitu/issues).

## Development

```sh
npm install
npm test          # unit tests
npm run build     # dist/
npm run size      # gzipped size of every module, checked against its budget
npm run site      # builds the website into _site/
```

## License

[MIT](LICENSE)
