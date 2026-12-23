## 0.0.11 · December 23, 2026

- **A new measure waits for the scroll to stop.** When the page or a scroller changes size, the zones are measured again only once the scroll has been still for 200 ms, so nothing moves under a finger that is dragging the page and a touch gesture keeps its momentum. `scrollZone.refresh()` still measures right away. `mugitu/scroll` goes from 3.60 to 3.61 kB.
- **`timeScale` changed on a nested sequence no longer jumps.** Setting `timeScale` on a tween or a sequence that is playing inside another sequence made it jump ahead, as if the new rate had applied from its start, and its parent ended too early. It now keeps its place and only its rate changes, going faster and going back to `1` ([#2](https://github.com/andresclua/mugitu/issues/2)).
- **`responsive({ conditions })` runs once per change.** When two of its queries flipped on the same resize, everything inside was built, undone and built again. It is now undone and built once ([#3](https://github.com/andresclua/mugitu/issues/3)).

## 0.0.10 · December 23, 2026

- **A page no longer jumps on phones after the URL bar moved.** The bar showing or hiding was already not a reason to measure again, but the next measure (an accordion opening, more content loading) read the screen's new height, so every position written against the screen (`'top bottom'`, `'+=100%'`, a pin's length) moved by the height of the bar and the page below jumped. The window's height is now measured as `100vh`, which the bar never changes. A length you compute yourself from `innerHeight` still moves with the bar: write it as a percentage instead (`to: '+=300%'`).

## 0.0.9 · December 23, 2026

- **Three bugs found migrating a GSAP project, fixed.** `"<15%"` and `">-10%"` as a sequence position now work as a percentage of the previous child's own duration, instead of throwing. A tween or nested sequence added to a sequence now keeps its own `timeScale`, and its `isActive()` follows the parent instead of always being `false`. A sequence returned from an `async` function is still thenable on purpose, so the docs now warn that awaiting it hangs if it is paused.

## 0.0.8 · December 16, 2026

- **A pin's refresh no longer briefly shrinks the page.** Undoing a pin to remeasure it dropped the page by the pin's own distance for that instant; close enough to the bottom, some browsers clamp the scroll right there and need a `scrollTo` to undo it, which during a gradual page-height change (an accordion opening, a slider transitioning) fired once per refresh. The page is now held at its already-measured height for that instant instead.

## 0.0.7 · December 15, 2026

- **A `position: fixed` overlay no longer spams scroll refreshes on iOS.** A full-viewport `fixed` element (a menu or a modal's backdrop hanging off the body) resizes with the dynamic Safari toolbar; that was tripping a refresh on every pixel the bar moved. A pinned zone's refresh also no longer forces a `scrollTo` back to a position that hadn't actually changed — on iOS that was enough to cut a touch gesture's momentum short.

## 0.0.6 · December 15, 2026

- **Twelve bugs found migrating a real project to mugitu, fixed.** The last tween of a sequence not quite reaching its end; `clearProps: "transform"` doing nothing; going backward after `invalidate()` writing the wrong tween's value; `tweenFrom` losing its `transformOrigin`; `defaults.immediateRender` not reaching children; `x`/`y` as a `"%"` string landing in pixels; `add(undefined)` throwing; `clearProps` on a never-animated transform throwing; a callback's own DOM write getting overwritten by that frame's already-queued value; an inline `%` transform being baked into fixed pixels instead of read back; a scroll `friction` freezing solid through a continuous drag instead of catching up; and `split(el, 'lines')` hardcoding `text-align: start` instead of keeping the element's own. Each has a test that reproduces its exact repro. The core grows from 10.00 to 10.57 kB.
- **Default easing is `out1`.** It was `out2`, noticeably stronger — any tween with no explicit `easing` now eases a little differently.

## 0.0.5 · December 11, 2026

- **`damp`, `ease` and `pointer` in `mugitu/utils`.** `damp(current, target, lambda, dt)` eases a number towards a target in your own frame loop, the same at 60 Hz or 144 Hz (0.11 kB). `ease('out2')` gives any easing as a function of `t` (0.80 kB). `pointer()` gives the pointer's position, velocity in px/s, speed and direction whenever you read it (0.37 kB). See them in [Utils](/docs/utils) and live in [Ink cursor](/examples/ink-cursor/), [Cards that feel the throw](/examples/throw-tilt/) and [Curves by hand](/examples/curves-by-hand/).

## 0.0.4 · December 10, 2026

- **Snap goes the way you scroll.** When the scroll stops, `snap` now glides to the next point in the direction you were scrolling, not the nearest one, so a short wheel or trackpad flick in a pinned, stepped section moves on instead of pulling you back. It is on for a number and an array, matching the reference; `directional: false` brings back the nearest point. `'labels'` still takes the nearest label, and the new `'labelsDirectional'` takes the next one. `mugitu/snap` goes from 0.50 to 0.65 kB.
- **Devtools.** `import 'mugitu/devtools'` and a panel opens over your page (Alt+Shift+D closes and opens it). It lists every animation, scrubs it, slows it down and loops a part of it. It shows the values a tween writes, its curve and where it was made, lets you change its duration and copy it as code, draws the time of every frame by phase, lists scroll zones, and warns about common mistakes. It is for building: load it on your machine or behind a URL parameter you choose. See [Devtools](/docs/devtools).

## 0.0.3 · December 8, 2026

- **Scroll markers are their own import.** `markers: true` now needs `import 'mugitu/markers'`, the same way `pin` and `snap` work, and throws a clear error without it. Markers are a debugging aid, so production bundles no longer carry them: `mugitu/scroll` drops from 3.9 kB to 3.4 kB.

## 0.0.2 · December 8, 2026

- The npm page shows the new README: logo, links, badges and every module with its size. No code changes.

## 0.0.1 · December 7, 2026

The first release. A 10 kB core with tweens, sequences, easing, scope and responsive, plus one import per feature:

- `mugitu/scroll`, `mugitu/pin` and `mugitu/snap` for scroll-driven animation
- `mugitu/split` and `mugitu/text` for text
- `mugitu/alter` for layout changes
- `mugitu/svg` and `mugitu/path` for shapes and motion paths
- `mugitu/drag`, `mugitu/gesture` and `mugitu/physics` for interaction
- `mugitu/auto` for animation from HTML `data-` attributes
- `mugitu/react` for the `useMugitu` hook, and `mugitu/utils` for helpers

TypeScript types ship with the package.
