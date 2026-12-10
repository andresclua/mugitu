---
title: Devtools
description: A panel over your page to see, scrub and debug every animation while you build. Timeline, inspector, frame times, scroll zones and warnings.
group: Guides
order: 2
import: import 'mugitu/devtools'
size: +16.84 kB gz over the core (dev only)
---

## Devtools

`mugitu/devtools` draws a panel over your page. It lists every animation, lets you scrub and slow them down, shows what each one changes, how long each frame takes, and the common mistakes it finds.

It is a tool for building. Load it on your machine or behind a URL parameter you choose. Visitors never download it.

```js
import 'mugitu/devtools'
```

The panel opens as soon as the page is ready. Press **Alt+Shift+D** to close it or open it again. (Not Alt+D: on Windows and Linux that one goes to the address bar.) If you close it with its × or the shortcut, it stays closed when you reload, until you open it again or close the tab.

## What it shows

The panel has five tabs.

**Timeline.** Every running animation, picked from a list or all at once. Play, pause, step one frame, drag the playhead to scrub, Shift-drag the ruler to loop a part, and set the speed from 0.1× to 2×. Closing the panel gives back the speed and play state it took.

**Inspector.** One animation in detail: the values it writes, live, and its curve. Change its duration or delay with a slider and see the result at once. The change stays when you close the panel, until the page reloads. Copy it as mugitu code, with your changes in it. The copied code needs a selector, so devtools guesses one from the elements (an id, or classes they share) and marks it with a comment. Use the crosshair to click an element on the page and see the tweens that move it.

**Frame.** The last 120 frames against the 16.6 ms budget, and the time the latest frame spent in each phase: read, animations, update, flush and render. While this tab is open it counts layout reads, and it shows the last one made outside the read phase, with the file and line that made it.

**Scroll.** Every scroll zone. Jump to where a zone starts or ends, and show or hide its markers (needs `mugitu/markers`). Devtools does not load `mugitu/scroll` for you, so a page that forgot to import it fails the same way with devtools on or off.

**Warnings.** Common mistakes in what is running now: a selector that matched nothing, two tweens writing the same property of the same element, a layout property like `width` or `top` (`x`, `y`, `scale` and `opacity` are cheaper), a layout read in the wrong phase, and tweens still moving elements that left the page. Each one says where it was made, except the last, which counts every such tween in one line. A selector that matched nothing and a layout property are noted when the tween is made, so a mistake from page load is still there when you open the panel later. They stay until you close the panel. This tab also has a switch to simulate reduced motion.

## Turning it on

mugitu never reads the URL and never turns devtools on by itself. Turning it on is your code. Two ways:

On your machine only, import it:

```js
import 'mugitu/devtools'
```

Behind a URL parameter you choose, so it loads only when the page has `?mugitu-devtools`:

```js
if (new URLSearchParams(location.search).has('mugitu-devtools')) await import('mugitu/devtools')
```

Your bundler puts it in a file of its own. Visitors without the parameter never download it.

### Load it before your own code

Devtools sees an animation from the moment it is made. Load it first, so it is there when your animations are made. Then it knows the file and line that made each one.

With the plain import, make it the first import of your entry file. With the parameter, use top-level `await` and import your app after it:

```js
// main.js, your entry file
if (new URLSearchParams(location.search).has('mugitu-devtools')) await import('mugitu/devtools')
await import('./app.js')
```

A static `import './app.js'` would run before the `await`, because static imports always run first. That is why the app is a dynamic `import()` here.

## API

```js
import { devtools } from 'mugitu/devtools'

devtools.open()    // shows the panel (importing devtools already does)
devtools.close()   // hides it and gives back what it changed
devtools.toggle()  // opens or closes it
devtools.isOpen    // true while it is shown
```

`devtools.close()` from your code does not keep it closed on reload. Only the × and the shortcut do.

The same data, without the panel:

| call | what it returns |
|---|---|
| `devtools.list()` | every animation, with its name, the file and line that made it, its children and its scroll zone |
| `devtools.tweensOf(el)` | the tweens that move `el` |
| `devtools.frame()` | frames per second, the latest frame time, the time per phase and the last 120 frames |
| `devtools.warnings()` | the mistakes found in what is running now |
| `devtools.zones()` | every live scroll zone |
| `devtools.reducedMotion(on)` | simulates reduced motion for `matchMedia` and `responsive()`; with no argument, says whether it is on |

## Limits

- **CSS reduced motion can't be simulated.** The switch reaches `responsive()` and the `matchMedia` queries made after devtools was imported (one more reason to load it first), but not CSS `@media (prefers-reduced-motion)`. A page can't change that. Use your browser's rendering settings for it.
- **Animations made before it loads show without file and line.** They are listed, but without where they were made. Load devtools first (see above).
- **File and line need unminified code.** Use it with your dev server. In a minified build the names and lines point into the bundle.

## Try it

The demo below plays a sequence, and the panel opens with it. Scrub the timeline, change the speed or open the Frame tab. The button hides it and shows it again.

```html demo
<div class="row">
  <div class="box"></div>
  <div class="box pink"></div>
  <div class="box ink"></div>
</div>
<button type="button" id="open">Show / hide devtools</button>
```

```css demo
body { justify-content: flex-start; padding-top: 90px }
```

```js demo
import { sequence } from 'mugitu'
import { devtools } from 'mugitu/devtools'

sequence({ repeat: -1, yoyo: true, defaults: { duration: 0.6, easing: 'inOut2' } })
  .tweenTo('.box', { y: -60, lag: 0.1 })
  .tweenTo('.box', { rotate: 180, scale: 0.8 }, '<0.2')
  .tweenTo('.box', { y: 0, rotate: 360, scale: 1 })

document.querySelector('#open').onclick = () => devtools.toggle()
```

The panel opens inside the demo. In your own page it sits at the bottom of the window.

## Many sequences

A real page runs many sequences at once: a loader, a menu, a toast. Devtools names each one by its **first label**, so start every sequence with `.label('name')` and pick it by that name in the **Animation** menu. The timeline then shows only that sequence, and you can scrub, loop or slow it down without the others getting in the way. **All on the page** shows every one of them together.

```html demo
<div class="row lane"><span class="mono">intro</span><div class="box"></div><div class="box"></div><div class="box"></div></div>
<div class="row lane"><span class="mono">loader</span><div class="box pink dot"></div><div class="box pink dot"></div><div class="box pink dot"></div></div>
<div class="row lane"><span class="mono">badge</span><div class="box ink badge"></div></div>
<button type="button" id="open">Show / hide devtools</button>
```

```css demo
body { justify-content: flex-start; padding-top: 40px; gap: 18px }
.lane { gap: 14px; align-items: center }
.lane .mono { width: 56px }
.dot { width: 24px; height: 24px; border-radius: 50% }
```

```js demo
import { sequence } from 'mugitu'
import { devtools } from 'mugitu/devtools'

// the first label is the name devtools shows
sequence({ repeat: -1, repeatDelay: 0.6 })
  .label('intro')
  .tweenFromTo('.lane:nth-child(1) .box', { x: [-40, 0], autoAlpha: [0, 1], duration: 0.5, lag: 0.1 })
  .tweenTo('.lane:nth-child(1) .box', { rotate: 90, duration: 0.4, lag: 0.1 }, '+=0.4')

sequence({ repeat: -1 })
  .label('loader')
  .tweenTo('.dot', { y: -16, duration: 0.3, lag: 0.12, repeat: 1, yoyo: true, easing: 'inOut2' })

sequence({ repeat: -1, repeatDelay: 1 })
  .label('badge')
  .tweenTo('.badge', { scale: 1.3, duration: 0.2, easing: 'out2' })
  .tweenTo('.badge', { scale: 1, rotate: 360, duration: 0.6, easing: 'outBack' })

document.querySelector('#open').onclick = () => devtools.toggle()
```

There is one panel per page: calling `devtools.open()` again returns the same one. The [many sequences example](/examples/many-sequences/) does the same with six widgets of a dashboard.
