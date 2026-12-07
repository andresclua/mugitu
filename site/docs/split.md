---
title: Split
description: Split text into lines, words and characters you can animate. Keeps inner HTML, masks for reveals, re-splits on resize, accessible.
group: Text
order: 1
import: import { split } from 'mugitu/split'
size: +1.97 kB gz over the core
---

## Split

`split()` breaks the text of an element into lines, words and/or characters, each in its own element, so you can animate them. Inner HTML such as `<em>` or `<a>` is kept, and screen readers still read the whole text.

```js
import { tweenFrom } from 'mugitu'
import { split } from 'mugitu/split'

const { lines } = split('.title', 'lines', { mask: 'lines' })

tweenFrom(lines, { yPercent: 100, duration: 0.8, lag: 0.08, easing: 'out3' })
```

```html demo
<h1 class="title">Animate more, download less. Every feature is its own import.</h1>
```

```css demo
.title { font-size: 34px; line-height: 1.1; max-width: 480px; margin: 0 }
```

```js demo
import { tweenFrom } from 'mugitu'
import { split } from 'mugitu/split'

const { lines } = split('.title', 'lines', { mask: 'lines' })

tweenFrom(lines, { yPercent: 100, duration: 0.8, lag: 0.08, easing: 'out3' })
```

Each line slides up from behind its mask.

## Signature

```text
split(target, type?, vars?) → Split
```

| argument | type | default | what it is |
| --- | --- | --- | --- |
| `target` | element, selector or list | required | the elements whose text is split |
| `type` | string | `'chars,words'` | which pieces to make: any of `chars`, `words`, `lines`, comma-separated |
| `vars` | object | `{}` | options, see below |

The order inside `type` does not matter: `'lines,words'` and `'words,lines'` are the same.

## Options

| option | type | default | what it does |
| --- | --- | --- | --- |
| `mask` | `'lines'` \| `'words'` \| `'chars'` | none | wraps each piece of that kind in a box with `overflow: clip`, for reveals. Only works for a kind you split |
| `autoSplit` | boolean | `false` | splits again 0.2 s after the width changes or a font finishes loading |
| `classes` | `{ char, word, line }` | none | classes for the pieces. `++` becomes the piece's number, from 1 |
| `aria` | `'auto'` \| `'hidden'` \| `'none'` | `'auto'` | how screen readers see the text, see Accessibility |
| `index` | boolean | `false` | sets `--char-index`, `--word-index`, `--line-index` on the pieces (from 0, per element) and `--char-total`, `--word-total`, `--line-total` on the element |
| `lineBoxes` | boolean | `true` | `false` makes no line elements: each word gets `--line-index` instead |
| `on.split` | `(self) => { revert() } \| void` | none | called after each split. What it returns is reverted before the next split |
| `on.revert` | `(self) => void` | none | called when the pieces are taken apart |

### Classes with `++`

`classes: { word: 'word++' }` gives the first word `class="word word1"`, the second `class="word word2"`, and so on. The count starts again in each element.

With `mask`, each mask gets the piece's classes with `-mask` added: a line with `class="line"` sits in a mask with `class="line-mask"`.

## The returned object

| member | type | what it is |
| --- | --- | --- |
| `chars` | `HTMLElement[]` | every character piece, in order |
| `words` | `HTMLElement[]` | every word piece |
| `lines` | `HTMLElement[]` | every line piece |
| `masks` | `HTMLElement[]` | the mask boxes, when `mask` is set |
| `elements` | `Element[]` | the split elements |
| `revert()` | method | puts back the original HTML and attributes, and stops `autoSplit` |

Arrays for kinds you did not ask for are empty.

## What the markup looks like

Every piece is a `div`. Characters and words use `display: inline-block`, lines use `display: block`. Each has `position: relative`, so transforms on it behave as you expect.

```html
<!-- split(h1, 'words,chars', { classes: { word: 'w' } }) -->
<h1 aria-label="Hi there">
  <div class="w" aria-hidden="true" style="position:relative;display:inline-block">
    <div aria-hidden="true" style="position:relative;display:inline-block">H</div>
    <div aria-hidden="true" style="position:relative;display:inline-block">i</div>
  </div>
  <div class="w" aria-hidden="true" style="position:relative;display:inline-block">…</div>
</h1>
```

Details worth knowing:

- **Inner HTML stays.** A word ends at the edge of an inner element. An inner element cut by a line break is repeated in each line.
- **White space.** Any run of spaces, tabs or new lines becomes one plain space between pieces.
- **Characters** are split with `Intl.Segmenter`, so a compound emoji or a letter with a separate accent stays one piece.
- **Lines** are found from where each word lands, so they depend on the layout. Split after your fonts load, or use `autoSplit`.
- **Lines without words.** Lines need words to be measured. When you ask for `'lines'` alone, the words are made and then unwrapped again.
- **Characters only.** With `'chars'` alone, inner elements become `inline-block` too.
- **Splitting again.** Calling `split()` on an element that is already split undoes the first split, so the new one starts from the original text.

## Recipes

### Characters one after another

```js
import { tweenFrom } from 'mugitu'
import { split } from 'mugitu/split'

const { chars } = split('.headline', 'chars')
tweenFrom(chars, { y: 20, autoAlpha: 0, rotate: 10, lag: 0.03 })
```

```html demo
<h1 class="headline">Letters on cue</h1>
```

```css demo
.headline { font-size: 48px; margin: 0 }
```

```js demo
import { tweenFrom } from 'mugitu'
import { split } from 'mugitu/split'

const { chars } = split('.headline', 'chars')
tweenFrom(chars, { y: 20, autoAlpha: 0, rotate: 10, lag: 0.03 })
```

### Lines that survive a resize

The lines change when the width changes or a font loads. With `autoSplit`, return your tween from `on.split`: it is reverted before each new split and made again on the new lines.

```js
import { tweenFrom } from 'mugitu'
import { split } from 'mugitu/split'

split('.lead', 'lines', {
  mask: 'lines',
  autoSplit: true,
  on: { split: self => tweenFrom(self.lines, { yPercent: 100, lag: 0.1 }) }
})
```

Change the width with the button: the lines are split again and animate in.

```html demo
<p class="lead">The lines of this paragraph are measured again when its width changes, then they rise one after another.</p>
<button>Change width</button>
```

```css demo
.lead { font-size: 22px; line-height: 1.3; width: 480px; max-width: 100%; margin: 0 }
.lead.narrow { width: 260px }
```

```js demo
import { tweenFrom } from 'mugitu'
import { split } from 'mugitu/split'

split('.lead', 'lines', {
  mask: 'lines',
  autoSplit: true,
  on: { split: self => tweenFrom(self.lines, { yPercent: 100, lag: 0.1 }) }
})
document.querySelector('button').addEventListener('click', () =>
  document.querySelector('.lead').classList.toggle('narrow'))
```

### Reveal on scroll

```js
import { tweenFrom } from 'mugitu'
import 'mugitu/scroll'
import { split } from 'mugitu/split'

const { words } = split('.quote', 'words', { mask: 'words' })
tweenFrom(words, { yPercent: 110, lag: 0.04, scroll: { el: '.quote' } })
```

```html demo
<p class="scroll-hint">scroll inside ↓</p>
<div class="space"></div>
<blockquote class="quote">The best animation is the one you notice only when it is gone.</blockquote>
<div class="space"></div>
```

```css demo
.quote { font-size: 30px; font-weight: 800; max-width: 480px; margin: 0 auto }
```

```js demo
import { tweenFrom } from 'mugitu'
import 'mugitu/scroll'
import { split } from 'mugitu/split'

const { words } = split('.quote', 'words', { mask: 'words' })
tweenFrom(words, { yPercent: 110, lag: 0.04, scroll: { el: '.quote' } })
```

### Animate with CSS only

With `index: true`, each piece knows its place. Use it for a delay in CSS.

```js
import { split } from 'mugitu/split'

split('.wave', 'chars', { index: true, classes: { char: 'c' } })
```

No tween at all: the CSS uses `--char-index`.

```html demo
<p class="wave">wave of letters</p>
```

```css demo
.wave { font-size: 44px; font-weight: 900; margin: 0 }
.wave .c {
  animation: rise 0.6s both;
  animation-delay: calc(var(--char-index) * 40ms);
}
@keyframes rise { from { transform: translateY(1em); opacity: 0 } }
```

```js demo
import { split } from 'mugitu/split'

split('.wave', 'chars', { index: true, classes: { char: 'c' } })
```

```css
.wave .c {
  animation: rise 0.6s both;
  animation-delay: calc(var(--char-index) * 40ms);
}
@keyframes rise { from { transform: translateY(1em); opacity: 0 } }
```

### Line numbers without line elements

`lineBoxes: false` measures the lines but does not wrap them. Each word carries `--line-index` and the element `--line-total`. It is faster, but `lines` stays empty and there are no line masks.

```js
import { split } from 'mugitu/split'

split('.poem', 'lines', { lineBoxes: false })
```

```html demo
<p class="poem">Each word knows the line it sits on, so the lines can fade as they go down, with no line elements in the markup at all.</p>
```

```css demo
.poem { font-size: 22px; line-height: 1.35; max-width: 420px; margin: 0 }
.poem > div { opacity: calc(1 - var(--line-index) / var(--line-total)); }
```

```js demo
import { split } from 'mugitu/split'

split('.poem', 'lines', { lineBoxes: false })
```

```css
.poem > div { opacity: calc(1 - var(--line-index) / var(--line-total)); }
```

### Clean up

```js
import { scope } from 'mugitu'
import { split } from 'mugitu/split'

const s = scope(() => {
  split('.title', 'words')
})

// later: puts the original text back, with everything else made inside the scope
s.revert()
```

```html demo
<h1 class="title">One two three four</h1>
<div class="row"><button id="s">split</button><button id="r">revert</button></div>
<p class="mono" id="n"></p>
```

```css demo
.title { font-size: 40px; margin: 0 }
#n { color: #b3ae9f }
```

```js demo
import { scope, tweenFrom } from 'mugitu'
import { split } from 'mugitu/split'

const n = document.getElementById('n')
let s
const count = () => { n.textContent = document.querySelector('.title').children.length + ' elements inside' }
document.getElementById('s').addEventListener('click', () => {
  s?.revert()
  s = scope(() => {
    const { words } = split('.title', 'words')
    tweenFrom(words, { y: -20, autoAlpha: 0, lag: 0.08 })
  })
  count()
})
document.getElementById('r').addEventListener('click', () => { s?.revert(); count() })
count()
```

## Accessibility

Splitting text into many elements would make a screen reader read it letter by letter. `aria` prevents that.

| value | the split element | each piece and mask |
| --- | --- | --- |
| `'auto'` (default) | gets `aria-label` with its text | `aria-hidden="true"` |
| `'hidden'` | gets `aria-hidden="true"` (hidden from screen readers) | `aria-hidden="true"` |
| `'none'` | untouched | untouched |

- `revert()` puts back the element's original `aria-label` and `aria-hidden`, or removes them if there were none.
- Some screen readers ignore `aria-label` on elements without a role, such as a plain `div` or `p`. Headings, links and buttons are safe.
- Use `'hidden'` only when the same text is available elsewhere on the page.
- For users who prefer reduced motion, see [Accessibility](/docs/accessibility).

See it in a real layout → [words that light up](/examples/scroll/text/).

## Not supported

These are not in this version.

| feature | why | use instead |
| --- | --- | --- |
| Choosing the tag of the pieces | every piece is a `div`, styled inline to sit in the text | target them with `classes` |
| Custom word delimiters, smart wrapping, special character rules | not in v1 | split on spaces, then group pieces yourself |
| Ignoring some inner elements | not in v1 | split a narrower element |

## See also

- [Text](/docs/text): write and scramble text.
- [Tween](/docs/tween): `lag` for one piece after another.
- [Scroll](/docs/scroll): reveal on scroll.
- [Easing editor](/tools/easing).
