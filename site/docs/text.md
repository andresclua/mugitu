---
title: Text
description: Animate text with tweens. write types new text step by step; scramble reveals it through random characters. Accessible by default.
group: Text
order: 2
import: import 'mugitu/text'
size: +1.95 kB gz over the core
---

## Text

`mugitu/text` adds two tween properties: `write` replaces an element's text step by step, and `scramble` reveals new text through random characters. Importing the module registers both.

```js
import { tweenTo } from 'mugitu'
import 'mugitu/text'

tweenTo('.headline', { write: 'Motion, made small.', duration: 1.5, easing: 'linear' })
```

The old text of `.headline` is replaced one character at a time. The duration, easing, `lag`, `scroll` and every other tween option work as usual; see [Tween](/docs/tween).

## write

`write` takes a string, an options object, or a function.

| option | type | default | what it does |
| --- | --- | --- | --- |
| `value` | string | required | the new text |
| `by` | `'char'` \| `'word'` \| string | `'char'` | one step: a character, a word, or the text between this delimiter |
| `classes` | `{ done, pending }` | none | wraps the new part in a span with class `done` and the old part in a span with class `pending` |
| `pad` | boolean \| string | `false` | when the new text is shorter, fills it up to the old length so the old text is replaced, not cut: `true` uses no-break spaces, a string uses that character |
| `spaces` | `'keep'` | none | `'keep'` keeps spaces as written; otherwise each run of spaces becomes one |
| `reverse` | boolean | `false` | the new text comes in from the end |
| `diff` | boolean | `false` | only the steps that change count: shared parts of the old and new text stay put |
| `rate` | `{ perChar, max? }` | none | sets the duration from the text: `perChar` seconds per step, at most `max` seconds |
| `html` | boolean | `false` | parses `value` as HTML; each element is one step and a `<br>` sticks to the step before |
| `aria` | `'auto'` \| `'none'` | `'auto'` | see Accessibility |

The number of steps is the larger of the old and the new text. With `rate`, the duration you pass is replaced.

```js
import { tweenTo } from 'mugitu'
import 'mugitu/text'

tweenTo('.status', {
  write: { value: 'Saved to your library', by: 'word', rate: { perChar: 0.12, max: 2 } }
})
```

### A function per target

A function receives `(index, target, targets)` and returns the value for each target.

```js
import { tweenTo } from 'mugitu'
import 'mugitu/text'

const names = ['Ada', 'Grace', 'Linus']
tweenTo('.name', { write: i => names[i] ?? '', lag: 0.2 })
```

### HTML

```js
import { tweenTo } from 'mugitu'
import 'mugitu/text'

tweenTo('.title', { write: { value: 'Make it <em>move</em>', html: true }, duration: 1 })
```

Only what you mark with `html: true` is parsed as HTML. Treat it like any markup you write: inline handlers in it run. **Never pass user input with `html: true`.** Without it, the text is always written as text.

## scramble

`scramble` shows random characters that turn into the new text from the start (or the end, with `reverse`).

```js
import { tweenTo } from 'mugitu'
import 'mugitu/text'

tweenTo('.code', { scramble: { value: 'ACCESS GRANTED', chars: 'upper', hold: 0.4 }, duration: 1.2 })
```

It takes a string, `true`, an options object, or a function `(index, target, targets)`.

| option | type | default | what it does |
| --- | --- | --- | --- |
| `value` | string \| `true` | the current text | the final text; `true` scrambles the text that is there now |
| `chars` | `'upper'` \| `'lower'` \| `'mixed'` \| `'digits'` \| string | `'upper'` | the random characters; a string uses its own characters |
| `hold` | number (s) | `0` | seconds of scrambling only, before the new text starts to show |
| `flicker` | number | `1` | how often the random characters change: `1` is 20 times a second, `2` is 40 |
| `growLength` | boolean | `true` | the length goes from the old text's to the new text's; `false` uses the new length from the start |
| `by` | `'char'` \| `'word'` \| string | `'char'` | one step; with `'word'`, each word scrambles to random characters of the same length |
| `reverse` | boolean | `false` | the new text is revealed from the end |
| `classes` | `{ done, pending }` | none | spans with these classes around the revealed and the scrambled part |
| `aria` | `'auto'` \| `'none'` | `'auto'` | see Accessibility |

`hold` and `flicker` count seconds of the tween's own time. The easing shapes the reveal after the hold; try curves in the [easing editor](/tools/easing).

| set | characters |
| --- | --- |
| `'upper'` | A–Z |
| `'lower'` | a–z |
| `'mixed'` | A–Z and a–z |
| `'digits'` | 0–9 |

## Rules shared by both

- **One text tween per element.** `write` and `scramble` write the same thing, so a newer text tween on an element takes over from an older one.
- **Emojis.** Text is split with `Intl.Segmenter`, so a compound emoji or a flag is one step.
- **SVG.** In an SVG `<text>`, the text is written straight into the element.
- **Revert.** `tween.revert()` (or reverting the scope it was made in) puts back the element's original content and `aria-label`.

## Recipes

### Typing with a cursor

```js
import { tweenTo } from 'mugitu'
import 'mugitu/text'

tweenTo('.prompt', {
  write: { value: 'npm install mugitu', classes: { done: 'typed', pending: 'ghost' } },
  duration: 1.4,
  easing: 'linear'
})
```

```css
.prompt .typed::after { content: '▍'; animation: blink 1s steps(1) infinite; }
.prompt .ghost { opacity: 0.3; }
@keyframes blink { 50% { opacity: 0 } }
```

### Lines typed one after another

```js
import { sequence } from 'mugitu'
import 'mugitu/text'

sequence({ defaults: { easing: 'linear' } })
  .tweenTo('.line-1', { write: { value: 'Hello.', rate: { perChar: 0.06 } } })
  .tweenTo('.line-2', { write: { value: 'Ready when you are.', rate: { perChar: 0.06 } } }, '+=0.4')
```

### Change only what differs

```js
import { tweenTo } from 'mugitu'
import 'mugitu/text'

// "Price: 120 EUR" → "Price: 95 EUR": only the number is rewritten
tweenTo('.price', { write: { value: 'Price: 95 EUR', by: 'word', diff: true }, duration: 0.4 })
```

### Scramble on hover

```js
import { tweenTo } from 'mugitu'
import 'mugitu/text'

document.querySelectorAll('.nav a').forEach(link => {
  const word = link.textContent // saved once: a second hover mid-scramble must not keep the scrambled text
  const play = () => tweenTo(link, { scramble: { value: word, chars: 'lower', flicker: 2 }, duration: 0.5 })
  link.addEventListener('pointerenter', play)
  link.addEventListener('focus', play) // keyboard users get it too
})
```

Scramble also replaces spaces while it runs, so a long line can become one unbreakable word for a moment. On narrow screens use `by: 'word'` or give the element `overflow-wrap: anywhere`.

### Typed when it scrolls into view

```js
import { tweenTo } from 'mugitu'
import 'mugitu/scroll'
import 'mugitu/text'

tweenTo('.tagline', {
  write: { value: 'Small enough to forget it is there.', rate: { perChar: 0.03, max: 2 } },
  scroll: { el: '.tagline' }
})
```

## Accessibility

A screen reader that reads text while it is being written hears half words. With the default `aria: 'auto'`:

- the element gets `aria-label` with the **final** text, set when the tween starts;
- the animated copy is written inside a `<span aria-hidden="true">`, so it is not read;
- on revert, the original content and `aria-label` come back.

With `aria: 'none'`, there is no label and no span: the text is written straight into the element. It is the fastest option, but a screen reader may read every step. Use it only for decorative text, or text that is also available elsewhere.

Some screen readers ignore `aria-label` on elements without a role, such as a plain `div`. Put text tweens on headings, links, buttons or other elements with a role when the text matters.

For users who prefer reduced motion, write the final text at once: a tween with `duration: 0` sets it in one step. See [Accessibility](/docs/accessibility).

```js
import { tweenTo } from 'mugitu'
import 'mugitu/text'

const still = matchMedia('(prefers-reduced-motion: reduce)').matches
tweenTo('.headline', { write: 'Motion, made small.', duration: still ? 0 : 1.5 })
```

## Not supported

| feature | why | use instead |
| --- | --- | --- |
| A helper that splits an element's HTML into writing steps | it is how `write` works inside; exposing it would freeze it | `split(el, 'chars')`, which also keeps the HTML and the `aria-label` |
| A helper that splits text without breaking emojis | the browser's `Intl.Segmenter` does it for free, and `write` and `scramble` already use it | `Intl.Segmenter` |
| A helper that reads an element's text | the native property is enough | `el.textContent` |

## See also

- [Split](/docs/split): break text into pieces to animate with any property.
- [Tween](/docs/tween) and [Sequence](/docs/sequence).
- [Accessibility](/docs/accessibility).
- [Easing editor](/tools/easing).
