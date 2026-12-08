# mugitu cheatsheet

One module per heading: `## Name | docs page | yellow, magenta or cream | import line`.
One line per item: `` - `code` | short note | anchor on the docs page ``. The build stops if an anchor does not exist.

## Tween | tween | cream | import { tweenTo } from 'mugitu'
- `tweenTo('.box', { x: 200 })` | to a value | functions
- `tweenFrom('.box', { autoAlpha: 0 })` | from a value to where it is | functions
- `tweenFromTo('.box', { x: [0, 200] })` | from one value to another | functions
- `set('.box', { x: 0 })` | at once, no tween | functions
- `{ duration: 1, delay: 0.2, easing: 'out3' }` | the basic options | options
- `{ repeat: -1, yoyo: true, repeatDelay: 0.5 }` | loop back and forth | options
- `{ lag: 0.1 }` | one target after another | lag
- `{ x: [0, 100, 40] }` | keyframes | keyframes
- `{ x: '+=50', rotate: '-=90' }` | relative to now | values
- `{ x: i => i * 20 }` | a value per target | values
- `{ overwrite: false }` | let two tweens share a property | overwrite
- `{ onStart, onUpdate, onComplete }` | callbacks, each gets the animation | events
- `{ onRepeat, onReverseComplete, onInterrupt }` | more callbacks | events
- `await tweenTo('.box', { x: 200 })` | wait for the end | the-returned-animation
- `a.play()  a.pause()  a.resume()` | play, stop, go on | the-returned-animation
- `a.reverse()  a.restart()  a.seek(1.5)` | backwards, from the start, jump | the-returned-animation
- `a.kill()  a.revert()  a.invalidate()` | stop for good, undo, read again | the-returned-animation
- `a.isActive()  a.duration` | playing now, one loop in seconds | the-returned-animation
- `a.progress = 0.5  a.totalProgress  a.time` | read or write the playhead | the-returned-animation
- `a.timeScale = 2` | twice as fast | the-returned-animation
- `kill('.box')  isAnimating('.box')` | by target | control-helpers
- `wait(1, fn)` | a delayed call | control-helpers
- `follow('.dot', 'x', { duration: 0.4 })` | chase a value | control-helpers
- `defaults({ duration: 0.6 })` | change the defaults | functions

## Sequence | sequence | cream | import { sequence } from 'mugitu'
- `sequence().tweenTo(a, {…}).tweenFrom(b, {…})` | one after another | adding-children
- `sequence({ defaults: { duration: 0.3 } })` | shared options | options
- `sequence({ repeat: -1, yoyo: true, paused: true })` | loop, start paused | options
- `'<'  '>'  '+=1'  '-=0.5'  '<0.2'  2` | where a child starts | positions
- `.tweenTo()` | on a sequence it adds a child | adding-children
- `.add(tween, '<')  .call(fn, 2)` | a tween or a function at a time | adding-children
- `.label('end')  .addPause('end')` | labels and pauses | labels-and-pauses
- `s.nextLabel()  s.prevLabel()  s.currentLabel` | step through labels | labels-and-pauses
- `s.playTo('end')` | play up to a label or time | playing-to-a-point
- `s.playTo('end', { from: 'start' })` | from one point to another | playing-to-a-point
- `s.remove(child)  s.clear()  s.children` | edit it | editing
- `s.removeLabel('end')  s.removePause('end')` | take a label or pause out | labels-and-pauses
- `s.play()  s.progress = 0.5` | same controls as a tween | control

## Scroll | scroll | yellow | import { scrollZone, scrollTo } from 'mugitu/scroll'
- `tweenTo('.box', { x: 200, scroll: { el: '.box' } })` | plays when it scrolls in | scroll
- `scroll: { from: { element: 'top', screen: '80%' } }` | where it starts | start-and-end
- `scroll: { to: '+=100%' }` | ends a screen later | start-and-end
- `scroll: { on: { enter: 'play', leaveBack: 'reverse' } }` | what to do at each edge | events
- `on: { enter, leave, enterBack, leaveBack, update }` | or call your functions | events
- `scroll: { attached: true }` | scrubs with the scroll | attached-to-the-scroll
- `scroll: { attached: true, friction: 0.4 }` | scrubs with a delay | attached-to-the-scroll
- `scroll: { toggleClass: 'on', once: true }` | a class, one time | options
- `scroll: { axis: 'x', scroller: '.box' }` | sideways, inside a box | options
- `scroll: { markers: true }` | see start and end, with `import 'mugitu/markers'` | options
- `scrollZone({ el: '.pricing', on: { enter, leave } })` | a zone with no tween | scrollzone
- `zone.progress  zone.direction  zone.velocity` | read it | the-zone-object
- `zone.refresh()  zone.disable()  zone.revert()` | measure again, pause, undo | the-zone-object
- `scrollZone.batch('.tile', { on: { enter } })` | many elements at once | batch
- `scrollTo('#pricing', { offset: { y: 80 } })` | scroll the page there | scrollto

## Pin | pin | yellow | import 'mugitu/pin'
- `scroll: { pin: true, to: '+=200%' }` | hold a section still | pin
- `{ pinSpacing: false }` | no space added after | options
- `{ anticipatePin: 1 }` | no jump on a fast scroll | options
- `{ inPin: '.pinned' }` | a zone inside or after a pinned section | zones-after-or-inside-a-pinned-section

## Snap | scroll | yellow | import 'mugitu/snap'
- `scroll: { snap: { to: [0, 0.5, 1] } }` | rest on these points | snap
- `scroll: { snap: { to: 'labels' } }` | rest on the labels | snap
- `snap: { to, duration: { min: 0.2, max: 0.6 }, delay: 0.1 }` | how it glides | snap

## Split | split | magenta | import { split } from 'mugitu/split'
- `split('.title', 'words,chars')` | text into pieces | signature
- `s.chars  s.words  s.lines` | the pieces | the-returned-object
- `{ mask: 'lines' }` | pieces rise from a mask | options
- `{ autoSplit: true }` | split again on resize | options
- `{ classes: { word: 'w' } }` | your class names | classes-with
- `{ index: true }` | a CSS variable per piece | options
- `s.revert()` | back to the text | the-returned-object

## Text | text | magenta | import 'mugitu/text'
- `tweenTo(el, { write: 'Hello.' })` | types the text | write
- `{ write: { value, rate: { perChar: 0.06 } } }` | typing speed | write
- `{ write: { value, html: true } }` | write markup | html
- `tweenTo(el, { scramble: { value: 'Ready' } })` | scrambles into the text | scramble
- `{ scramble: { value, chars: 'upper', hold: 0.6 } }` | which characters, how long | scramble

## SVG | svg | cream | import { svg } from 'mugitu/svg'
- `tweenFrom('#line', { trace: 0 })` | draw a stroke | trace
- `{ trace: '20% 80%' }` | a piece of it | values
- `tweenTo('#blob', { morph: '#star' })` | one shape into another | morph
- `{ morph: { to: '#star', mode: 'rotational' } }` | morph with a turn | morph
- `svg.length(el)  svg.pointAt(path, 0.5)` | measure a path | functions

## Path | path | cream | import 'mugitu/path'
- `tweenTo('.dot', { along: '#route' })` | move on a path | along
- `{ along: { path, alignTo: path, face: true } }` | on the drawing, facing ahead | options
- `{ along: { path, span: { start: 0, end: 0.5 } } }` | part of the way | span
- `{ x: [0, 120, 240], y: [0, -100, 0], bend: 1 }` | a curve through points | bend

## Alter | alter | cream | import { alter } from 'mugitu/alter'
- `alter('.card', () => grid.classList.toggle('list'))` | animate a layout change | capture-then-animate
- `const s = alter.capture('.card')` | read the layout now | the-state
- `alter.from(s, { duration: 0.6 })` | animate from it | functions
- `{ absolute: true, scale: true, fade: true }` | how it moves | options
- `alter.to(s)  alter.fromTo(a, b)` | to a state, between two | functions
- `alter.fit(el, dest)` | one box onto another | fit

## Drag | drag | cream | import { drag } from 'mugitu/drag'
- `drag('.ball')` | follow the pointer | drag
- `{ axis: 'x', within: '.track' }` | one axis, inside a box | options
- `{ snap: 100 }` | rest on a grid | snap
- `{ fling: true }` | keep going on release | fling
- `{ on: { press, start, drag, release, rest } }` | events | events
- `d.x  d.dragging  d.disable()  d.kill()` | read and control it | returned-object

## Fling | drag | cream | import { fling } from 'mugitu/fling'
- `fling('.track', { x: { velocity: 800 } })` | a throw that slows down, no drag needed | fling-without-drag

## Gesture | gesture | cream | import { gesture } from 'mugitu/gesture'
- `gesture({ on: { up, down } })` | wheel, touch and pointer as one | gesture
- `{ input: 'wheel touch', threshold: 10 }` | which input, how far | options
- `{ on: { change: g => g.dy } }` | every delta | events
- `{ on: { press, drag, release, rest } }` | the pointer's life | events
- `g.disable()  g.kill()` | stop listening | returned-object

## Launch | physics | magenta | import 'mugitu/physics/launch'
- `tweenTo('.ball', { launch: { speed: 800, angle: -60 } })` | a throw you can scrub | launch
- `{ launch: { speed, angle, gravity: 980, air: 0.1 } }` | gravity and air | launch

## Physics | physics | magenta | import { physics } from 'mugitu/physics'
- `const world = physics({ stage: '.box' })` | a world from the layout | the-world
- `world.drop('.card')  world.home('.card')` | let it fall, bring it back | drop-and-home
- `world.push('.card', { y: -900, spin: 180 })` | a kick | verbs
- `world.link(a, b, { length: 80 })` | tie two bodies | links
- `world.sensor('.cup', { on: { change } })` | know when a body is in | sensors
- `world.pause()  world.play()  world.kill()` | control it | verbs

## Auto | auto | magenta | import { auto } from 'mugitu/auto'
- `<div data-world>` | a world, no JavaScript | attributes
- `<b data-body>  <h2 data-bodies="chars">` | bodies, letters too | attributes
- `<div data-body data-drop="click">` | falls when you click it | data-drop-values
- `<p data-reveal>` | fades in on scroll | data-reveal-options
- `auto.scan(root)  auto.revert()` | set up new markup, undo | javascript

## Easing | easing | cream | import { spring } from 'mugitu'
- `'in2'  'out3'  'inOut4'  'linear'` | named curves | named-curves
- `'outBack'  'outElastic'  'outBounce'` | overshoot and bounce | back-elastic-and-steps
- `spring({ stiffness: 200, damping: 12 })` | a spring that sets its duration | spring
- `back(1.7)  elastic(1, 0.3)  steps(5)` | curves you tune | factories

## Utils | utils | cream | import { clamp, mapRange } from 'mugitu/utils'
- `clamp(0, 100, v)` | keep inside | clamp-maprange-normalize
- `normalize(100, 200, v)` | where v sits, 0 to 1 | clamp-maprange-normalize
- `mapRange(0, 1, 0, 360, v)` | one range to another | clamp-maprange-normalize
- `interpolate('red', 'blue', 0.5)` | between two values | interpolate
- `random(0, 100, 5)` | a random step | random
- `snap(10, v)  wrap(0, 5, i)` | round, loop | snap-and-wrap
- `onScreen(el)` | is it visible | toarray-onscreen-screenposition

## Engine | engine | cream | import { engine } from 'mugitu'
- `engine.timeScale = 0.25` | slow everything down | timescale
- `engine.fps = 30` | cap the frame rate | fps
- `engine.add(fn, 'read')` | your job on the loop | engine-add

## Scope | getting-started | cream | import { scope } from 'mugitu'
- `const s = scope(() => { tweenTo(…); scrollZone(…) })` | collect what you create | clean-up-with-scope
- `s.revert()` | undo all of it, for components | clean-up-with-scope

## Guides | accessibility | cream | import { responsive } from 'mugitu'
- `responsive({ '(prefers-reduced-motion: no-preference)': () => {…} })` | animate only when motion is fine | only-animate-when-motion-is-fine
