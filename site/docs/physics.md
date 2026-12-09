---
title: Physics
description: Physics for the page you already have. Throw elements with a formula, drop them into a world where they collide, or connect another physics engine.
group: Physics
order: 1
import: import { physics } from 'mugitu/physics'
size: +7.64 kB gz over the core
---

## Physics

Your layout is the world. An element is its own body: its collision shape comes from its size and CSS, it starts where the layout puts it, and physics only writes its `x`, `y` and `rotate`, the same transforms a tween writes.

There are three parts. Import only the ones you use:

| part | import | adds over the core | what it is |
|---|---|---|---|
| `launch` | `import 'mugitu/physics/launch'` | 0.51 kB | A tween option. Motion from a formula: no collisions, but it can be scrubbed and rewound. |
| the world | `import { physics } from 'mugitu/physics'` | 7.64 kB (with the bridge) | Bodies that fall, collide, bounce, sleep, and can be grabbed. |
| `bridge` | `import { bridge } from 'mugitu/physics/bridge'` | 0.44 kB | Connects another physics engine to your elements or objects. |

`mugitu/physics` exports `physics` and `bridge`. `launch` is always its own import.

```js
import { physics } from 'mugitu/physics'

physics({ stage: '.hero', bodies: '.hero .ball', statics: '.hero .shelf', pointer: { grab: true } })
```

Grab a ball and throw it:

```html demo
<div class="hero"><i class="ball" style="left:40px;top:20px"></i><i class="ball" style="left:110px;top:50px"></i><i class="ball" style="left:180px;top:80px"></i><i class="ball" style="left:250px;top:20px"></i><i class="ball" style="left:320px;top:50px"></i><i class="ball" style="left:390px;top:80px"></i><div class="shelf" style="left:30%;width:40%;top:150px"></div></div>
```

```css demo
body { padding: 10px }
.box, .hero, .stage, .game, .toys { position: relative; width: 100%; height: 250px; border: 1px dashed #2b2a24; border-radius: 14px; overflow: hidden; touch-action: none; flex: none; background: none }
.ball { width: 40px; height: 40px; border-radius: 50%; background: #fff447; position: absolute }
.item, .block, .crate { width: 56px; height: 40px; border-radius: 8px; background: #e02bd1; position: absolute }
.shelf, .floor { position: absolute; height: 12px; background: #2b2a24; border-radius: 6px }
```

```js demo
import { physics } from 'mugitu/physics'

physics({ stage: '.hero', bodies: '.hero .ball', statics: '.hero .shelf', pointer: { grab: true } })
```

The balls fall onto the shelf and the edges of `.hero`, and you can pick them up with the pointer.

To build a world from HTML attributes, with no JavaScript, see [/docs/auto](/docs/auto).

## launch

`launch` is a tween option. The position comes straight from the time, so the motion is the same every time, works with `seek`, `reverse`, `repeat`, `yoyo`, `lag`, sequences and scroll-linked tweens, and costs almost nothing.

```js
import { tweenTo } from 'mugitu'
import 'mugitu/physics/launch'

tweenTo('.ball', { launch: { speed: 800, angle: -60, gravity: 980, air: 0.1 }, duration: 2 })
```

```html demo
<div class="box"><i class="ball" style="left:20px;top:200px"></i></div>
```

```css demo
body { padding: 10px }
.box, .hero, .stage, .game, .toys { position: relative; width: 100%; height: 250px; border: 1px dashed #2b2a24; border-radius: 14px; overflow: hidden; touch-action: none; flex: none; background: none }
.ball { width: 40px; height: 40px; border-radius: 50%; background: #fff447; position: absolute }
.item, .block, .crate { width: 56px; height: 40px; border-radius: 8px; background: #e02bd1; position: absolute }
.shelf, .floor { position: absolute; height: 12px; background: #2b2a24; border-radius: 6px }
```

```js demo
import { tweenTo } from 'mugitu'
import 'mugitu/physics/launch'

tweenTo('.ball', { launch: { speed: 800, angle: -60, gravity: 980, air: 0.1 }, duration: 2 })
```

- The tween's `duration` is the physics time. `easing` is ignored.
- There are no collisions: each element flies on its own.
- It works on elements (through `x` and `y`) and on plain objects.
- If the same tween also has a target value for a property that `launch` moves, `launch` wins and a warning is logged.

### Two-dimensional form

Moves `x` and `y`.

| key | type | default | what it does |
|---|---|---|---|
| `speed` | `number` | `0` | Starting speed in px per second. |
| `angle` | `number` | `0` | Direction in degrees. `0` is right, `90` is down, `-90` is up. |
| `gravity` | `number` | none | Downward acceleration in px/s². When given, it replaces `accel` and `accelAngle`. |
| `accel` | `number` | `0` | Acceleration in px/s². |
| `accelAngle` | `number` | `0` | Direction of `accel`, in degrees. |
| `air` | `number` | `0` | Drag, from `0` to `1`: the share of speed lost every 1/30 s. |

### Per-property form

Give an object per property. Any numeric property works.

| key | type | default | what it does |
|---|---|---|---|
| `speed` | `number` | `0` | Starting speed, in the property's units per second. |
| `accel` | `number` | `0` | Acceleration, in units per second². |
| `air` | `number` | `0` | Drag, from `0` to `1`, as above. |

```js
import { tweenTo } from 'mugitu'
import 'mugitu/physics/launch'

tweenTo('.card', { launch: { x: { speed: 300, air: 0.2 }, rotate: { speed: 360, accel: -180 } }, duration: 2 })
```

Every value can be a function `(index, target, targets) => number`, so each element gets its own:

```js
import { tweenTo } from 'mugitu'
import 'mugitu/physics/launch'

tweenTo('.spark', {
  launch: { speed: () => 400 + Math.random() * 400, angle: i => -90 + (i - 5) * 12, gravity: 1200 },
  duration: 1.5,
  lag: 0.02
})
```

```html demo
<div class="box"><i class="spark"></i><i class="spark"></i><i class="spark"></i><i class="spark"></i><i class="spark"></i><i class="spark"></i><i class="spark"></i><i class="spark"></i><i class="spark"></i><i class="spark"></i><i class="spark"></i></div>
```

```css demo
body { padding: 10px }
.box, .hero, .stage, .game, .toys { position: relative; width: 100%; height: 250px; border: 1px dashed #2b2a24; border-radius: 14px; overflow: hidden; touch-action: none; flex: none; background: none }
.ball { width: 40px; height: 40px; border-radius: 50%; background: #fff447; position: absolute }
.item, .block, .crate { width: 56px; height: 40px; border-radius: 8px; background: #e02bd1; position: absolute }
.shelf, .floor { position: absolute; height: 12px; background: #2b2a24; border-radius: 6px }
.spark { position: absolute; left: calc(50% - 6px); top: 230px; width: 12px; height: 12px; border-radius: 3px; background: #fff447 }
```

```js demo
import { tweenTo } from 'mugitu'
import 'mugitu/physics/launch'

tweenTo('.spark', {
  launch: { speed: () => 300 + Math.random() * 250, angle: i => -90 + (i - 5) * 12, gravity: 1200 },
  duration: 1.5,
  lag: 0.02
})
```

Because it is a plain tween, it can be tied to the scroll and played backward:

```js
import { tweenTo } from 'mugitu'
import 'mugitu/scroll'
import 'mugitu/physics/launch'

tweenTo('.confetti', {
  launch: { speed: 600, angle: -70, gravity: 900 },
  duration: 1,
  scroll: { el: '.section', attached: true }
})
```

## The world

`physics(options)` creates a world and returns it.

```js
import { physics } from 'mugitu/physics'

const world = physics({
  stage: '.hero',
  bodies: '.hero .letter, .hero .ball',
  statics: '.hero p',
  gravity: { y: 2200 },
  bounce: 0.35,
  pointer: { grab: true },
  on: { hit: h => console.log('hit at', h.speed, 'px/s') }
})
```

```html demo
<div class="hero"><span class="letter">D</span><span class="letter">R</span><span class="letter">O</span><span class="letter">P</span><i class="ball" style="left:40px;top:20px"></i><i class="ball" style="left:110px;top:50px"></i><p>a static paragraph</p></div>
<p class="mono log"></p>
```

```css demo
body { padding: 10px }
.box, .hero, .stage, .game, .toys { position: relative; width: 100%; height: 250px; border: 1px dashed #2b2a24; border-radius: 14px; overflow: hidden; touch-action: none; flex: none; background: none }
.ball { width: 40px; height: 40px; border-radius: 50%; background: #fff447; position: absolute }
.item, .block, .crate { width: 56px; height: 40px; border-radius: 8px; background: #e02bd1; position: absolute }
.shelf, .floor { position: absolute; height: 12px; background: #2b2a24; border-radius: 6px }
.letter { position: absolute; top: 10px; font-size: 48px; font-weight: 900; line-height: 1 }
.letter:nth-child(1) { left: 60px } .letter:nth-child(2) { left: 120px } .letter:nth-child(3) { left: 180px } .letter:nth-child(4) { left: 240px }
.hero p { position: absolute; left: 40px; top: 170px; margin: 0; padding: 6px 12px; border: 1px solid #2b2a24; border-radius: 8px; color: #b3ae9f }
.log { color: #b3ae9f; margin: 0 }
```

```js demo
import { physics } from 'mugitu/physics'

const log = document.querySelector('.log')
const world = physics({
  stage: '.hero',
  bodies: '.hero .letter, .hero .ball',
  statics: '.hero p',
  gravity: { y: 2200 },
  bounce: 0.35,
  pointer: { grab: true },
  on: { hit: h => { log.textContent = 'hit at ' + Math.round(h.speed) + ' px/s' } }
})
```

- **The stage** is the box of the world. Its four edges are walls. It can be an element (a `div`, a `section`, a `canvas`), the window (the default), or a size `{ width, height }` for plain objects.
- **Bodies** fall and collide. Each element keeps its place in the layout; physics writes its transform.
- **Statics** are bodies that never move: shelves, floors, a paragraph to land on.
- **Shapes** come from CSS. An element is a box, unless it is square and its `border-radius` is at least half its width: then it is a circle. A pill-shaped element is a box.
- **Boxes and circles turn**: boxes tip over and stack, circles roll. With `rotate: false` they slide without turning (boxes only lean, for the look).
- The world steps at a fixed 1/120 s in the engine's update phase, and the writes go out once per frame.

### Options

| option | type | default | what it does |
|---|---|---|---|
| `stage` | `string \| Element \| { width, height }` | the window | The box of the world. See [The stage](#the-stage). |
| `bodies` | targets | none | Elements or objects that move. |
| `statics` | targets | none | Elements or objects that never move. |
| `wait` | `boolean` | `false` | Do not add `bodies` yet. They stay in the layout until you `drop` them. |
| `gravity` | `{ x?, y? }` | `{ x: 0, y: 2200 }` | Acceleration in px/s². |
| `air` | `number` | `0.004` | Drag: the share of speed lost every 1/60 s. |
| `bounce` | `number` | `0.3` | Restitution for new bodies. `0` does not bounce, `1` bounces back fully. |
| `friction` | `number` | `0.4` | Friction for new bodies. |
| `shape` | `'box' \| 'circle'` | from CSS | Forces one shape for every element. |
| `inset` | `number` | `0` | Shrinks every element's collision shape by this many px (letters with air around them). |
| `rotate` | `boolean` | `true` | Bodies turn. `false`: boxes slide and lean, circles roll for the look. |
| `substeps` | `boolean` | `true` | Fast bodies take up to 8 smaller steps so they do not pass through thin walls. |
| `pointer` | `{ grab?, push? }` | none | Grab bodies or push them away. See [Pointer](#pointer). |
| `map` | `{ x?, y?, rotate? }` | `{ x: 'x', y: 'y', rotate: 'rotation' }` | For objects: where position and rotation live. Dot paths work (`'position.x'`). |
| `scale` | `number` | `1` | For objects: their units per px. |
| `debug` | `boolean \| CanvasRenderingContext2D` | `false` | Draws the collision shapes. See [Debug](#debug). |
| `on` | `{ hit?, rest? }` | `{}` | Callbacks. See [Events](#events). |

### Per element

Some settings can live on the element as `data-` attributes:

| attribute | what it does |
|---|---|
| `data-shape="circle"` / `"box"` | Forces this element's shape. |
| `data-bounce="0.9"` | This body's restitution. |
| `data-friction="0.1"` | This body's friction. |
| `data-rotate="false"` | This body does not turn. |

Mass comes from the area (density 1 by default). When two bodies touch, the higher `bounce` of the two is used.

### The stage

```js
import { physics } from 'mugitu/physics'

// an element: its edges are the walls
physics({ stage: '.box', bodies: '.box .item' })

// the window: no stage
physics({ bodies: '.floating' })

// a size, for objects you draw yourself
physics({ stage: { width: 800, height: 600 }, bodies: [{ x: 100, y: 50, radius: 20 }] })
```

- With an element, body positions are measured from its top-left corner. Give it `position: relative` if you want `debug: true` to draw over it.
- With the window, the world is the size of the viewport, in page coordinates: it starts at the top of the page and scrolling does not move its walls.
- The walls and statics are measured again on window resize (with an element or the window as stage). After a layout change of your own, call `world.refresh()`.
- `physics.get(stage)` returns the world of a stage element, for example one created from HTML.

## Bodies and statics

```js
import { physics } from 'mugitu/physics'

const world = physics({ stage: '.box' })

world.statics('.box .shelf')
world.add('.box .ball', { shape: 'circle', density: 2 })
world.add('.box .crate', { vx: 300, vy: -600 })
world.remove('.box .crate')
```

`add(targets, body?)` returns the new bodies. The second argument sets them up:

| key | type | what it does |
|---|---|---|
| `shape` | `'box' \| 'circle'` | Forces the shape. |
| `density` | `number` | Multiplies the mass (default `1`). |
| `group` | any | Bodies with the same `group` value do not collide with each other. |
| `vx`, `vy` | `number` | Starting velocity in px/s. |
| `angle`, `av` | `number` | Starting angle and spin, in radians and radians per second. |
| `static` | `boolean` | Never moves (same as `statics()`). |

- Adding an element stops its running tweens. Its transform stays where it was.
- Adding an element that is already a body just wakes it.
- `remove(targets)` takes bodies out of the world. Their elements stay where they are.
- For `remove`, `push`, `home` and `link`, a target that contains bodies matches them: `world.push('h1', …)` pushes every letter of a split heading. `add`, `drop` and `sensor` take the elements you name.

Each body in `world.bodies` has `x`, `y` (its center in stage px), `vx`, `vy`, `angle`, `av`, `w`, `h`, `r` (radius, `0` for boxes), `sleep`, `kin` (moved by a tween or a drag), and `el` or `obj`.

## Verbs

| method | what it does |
|---|---|
| `drop(targets)` | Puts them into the world. A tween moving them is read for one more frame, then stopped, so the body keeps its velocity. Returns a zero-length tween. |
| `home(targets, { easing?, lag? })` | Takes them out of the world, and a tween brings each one back to its layout place (`x: 0`, `y: 0`, `rotate: 0`, the shortest way round). Default easing: `spring({ stiffness: 170, damping: 15 })`; default `lag`: `0.015`. Returns a zero-length tween. |
| `push(targets, { x?, y?, spin? })` | Adds velocity: px/s, and spin in degrees per second. |
| `link(a, b, { length?, stiffness?, damping?, rigid? })` | A spring between two bodies, or between a body and a fixed point `[x, y]` of the stage. Defaults: `length: 100`, `stiffness: 60`, `damping: 4`. `rigid: true` makes a rod of fixed length. Returns the link; change its fields to change it. |
| `unlink(link)` | Removes a link. |
| `sensor(targets, { on: { change } })` | Makes elements into sensors: they do not collide, and `change(count)` fires when the number of bodies inside changes. |
| `wake()` | Wakes every sleeping body. |
| `refresh()` | Measures statics, walls and layout origins again. Moving bodies keep their place on screen. |
| `pause()` / `play()` | Stops and resumes the simulation. |
| `kill()` | Stops the world and removes its listeners. Elements stay where they are. |

### drop and home

`drop` and `home` return a zero-length step. On its own it runs on the next frame. Added to a sequence, the sequence owns it: crossing it forward runs it, crossing it backward runs the opposite (`drop` homes, `home` drops).

```js
import { sequence } from 'mugitu'
import { physics } from 'mugitu/physics'

const world = physics({ stage: '.hero', bodies: '.hero .letter', statics: '.hero .floor', wait: true })

document.querySelector('.break')!.addEventListener('click', () => { world.drop('.hero .letter') })
document.querySelector('.rebuild')!.addEventListener('click', () => { world.home('.hero .letter', { easing: 'out3', lag: 0.02 }) })

// in a sequence: forward the letters fall, backward they go home
sequence({ paused: true })
  .tweenTo('.hero .letter', { y: -40, lag: 0.03 })
  .add(world.drop('.hero .letter'))
```

In plain JS, with the two buttons:

```html demo
<div class="hero"><div class="word"><span class="letter">h</span><span class="letter">o</span><span class="letter">m</span><span class="letter">e</span></div><div class="floor" style="left:0;right:0;bottom:0"></div></div>
<div class="row"><button class="break">Break</button><button class="rebuild">Rebuild</button></div>
```

```css demo
body { padding: 10px }
.box, .hero, .stage, .game, .toys { position: relative; width: 100%; height: 250px; border: 1px dashed #2b2a24; border-radius: 14px; overflow: hidden; touch-action: none; flex: none; background: none }
.ball { width: 40px; height: 40px; border-radius: 50%; background: #fff447; position: absolute }
.item, .block, .crate { width: 56px; height: 40px; border-radius: 8px; background: #e02bd1; position: absolute }
.shelf, .floor { position: absolute; height: 12px; background: #2b2a24; border-radius: 6px }
.word { position: absolute; left: 0; right: 0; top: 60px; text-align: center }
.letter { display: inline-block; font-size: 72px; font-weight: 900; line-height: 1 }
```

```js demo
import { physics } from 'mugitu/physics'

const world = physics({ stage: '.hero', bodies: '.hero .letter', statics: '.hero .floor', wait: true })

document.querySelector('.break').addEventListener('click', () => { world.drop('.hero .letter') })
document.querySelector('.rebuild').addEventListener('click', () => { world.home('.hero .letter', { easing: 'out3', lag: 0.02 }) })
```

### Links

```js
import { physics } from 'mugitu/physics'

const world = physics({ stage: '.stage', bodies: '.stage .sign, .stage .a, .stage .b' })

// a sign hanging from a point of the stage
world.link([200, 0], '.stage .sign', { length: 160, stiffness: 60 })

// two bodies joined by a rod
const rod = world.link('.stage .a', '.stage .b', { length: 80, rigid: true })
rod.length = 120
world.unlink(rod)
```

Grab them: the sign swings from its point, the rod keeps the two balls apart.

```html demo
<div class="stage"><div class="sign">sign</div><i class="ball a" style="left:420px;top:40px"></i><i class="ball b" style="left:500px;top:40px"></i></div>
```

```css demo
body { padding: 10px }
.box, .hero, .stage, .game, .toys { position: relative; width: 100%; height: 250px; border: 1px dashed #2b2a24; border-radius: 14px; overflow: hidden; touch-action: none; flex: none; background: none }
.ball { width: 40px; height: 40px; border-radius: 50%; background: #fff447; position: absolute }
.item, .block, .crate { width: 56px; height: 40px; border-radius: 8px; background: #e02bd1; position: absolute }
.shelf, .floor { position: absolute; height: 12px; background: #2b2a24; border-radius: 6px }
.sign { position: absolute; left: 260px; top: 40px; padding: 8px 16px; background: #e02bd1; color: #050505; font-weight: 800; border-radius: 8px }
```

```js demo
import { physics } from 'mugitu/physics'

const world = physics({ stage: '.stage', bodies: '.stage .sign, .stage .a, .stage .b', pointer: { grab: true } })

// a sign hanging from a point of the stage
world.link([200, 0], '.stage .sign', { length: 160, stiffness: 60 })

// two bodies joined by a rod
world.link('.stage .a', '.stage .b', { length: 80, rigid: true })
```

### Sensors

```js
import { tweenTo } from 'mugitu'
import { physics } from 'mugitu/physics'

const world = physics({ stage: '.game', bodies: '.game .ball', pointer: { grab: true } })
world.sensor('.game .cup', {
  on: { change: count => { tweenTo('.score', { scale: count ? 1.2 : 1 }) } }
})
```

Throw the balls into the cup:

```html demo
<div class="game"><i class="ball" style="left:40px;top:20px"></i><i class="ball" style="left:110px;top:50px"></i><i class="ball" style="left:180px;top:80px"></i><i class="ball" style="left:250px;top:20px"></i><div class="cup"></div></div>
<p class="big score">0</p>
```

```css demo
body { padding: 10px }
.box, .hero, .stage, .game, .toys { position: relative; width: 100%; height: 250px; border: 1px dashed #2b2a24; border-radius: 14px; overflow: hidden; touch-action: none; flex: none; background: none }
.ball { width: 40px; height: 40px; border-radius: 50%; background: #fff447; position: absolute }
.item, .block, .crate { width: 56px; height: 40px; border-radius: 8px; background: #e02bd1; position: absolute }
.shelf, .floor { position: absolute; height: 12px; background: #2b2a24; border-radius: 6px }
.cup { position: absolute; right: 20px; bottom: 0; width: 120px; height: 90px; border: 3px solid #e02bd1; border-top: 0; border-radius: 0 0 16px 16px }
.score { margin: 0 }
```

```js demo
import { tweenTo } from 'mugitu'
import { physics } from 'mugitu/physics'

const world = physics({ stage: '.game', bodies: '.game .ball', pointer: { grab: true } })
world.sensor('.game .cup', {
  on: { change: count => {
    document.querySelector('.score').textContent = count
    tweenTo('.score', { scale: count ? 1.2 : 1 })
  } }
})
```

## Pointer

| key | type | what it does |
|---|---|---|
| `grab` | `boolean \| string` | `true`: every body can be picked up. A selector: only bodies whose element (or an ancestor) matches it. The body hangs from the point you pressed, so it swings and turns. |
| `push` | `number` | A radius in px. Moving the pointer pushes away the bodies within it (while nothing is held). |

Grabbable elements get `touch-action: none`, so touch does not scroll the page when you grab them. Other elements leave touch scrolling alone.

```js
import { physics } from 'mugitu/physics'

physics({ stage: '.toys', bodies: '.toys .toy', pointer: { grab: '.handle', push: 120 } })
```

Move the pointer through them to push; grab only by the dark handle.

```html demo
<div class="toys"><div class="toy" style="left:40px;top:30px"><i class="handle"></i></div><div class="toy" style="left:130px;top:70px"><i class="handle"></i></div><div class="toy" style="left:220px;top:30px"><i class="handle"></i></div><div class="toy" style="left:310px;top:70px"><i class="handle"></i></div><div class="toy" style="left:400px;top:30px"><i class="handle"></i></div><div class="toy" style="left:490px;top:70px"><i class="handle"></i></div></div>
```

```css demo
body { padding: 10px }
.box, .hero, .stage, .game, .toys { position: relative; width: 100%; height: 250px; border: 1px dashed #2b2a24; border-radius: 14px; overflow: hidden; touch-action: none; flex: none; background: none }
.ball { width: 40px; height: 40px; border-radius: 50%; background: #fff447; position: absolute }
.item, .block, .crate { width: 56px; height: 40px; border-radius: 8px; background: #e02bd1; position: absolute }
.shelf, .floor { position: absolute; height: 12px; background: #2b2a24; border-radius: 6px }
.toy { position: absolute; width: 60px; height: 60px; border-radius: 12px; background: #fff447; display: grid; place-items: center }
.handle { width: 20px; height: 20px; border-radius: 50%; background: #050505 }
```

```js demo
import { physics } from 'mugitu/physics'

physics({ stage: '.toys', bodies: '.toys .toy', pointer: { grab: '.handle', push: 120 } })
```

For a throw that follows the pointer exactly, with drag's options (`axis`, `within`, `handle`…), use [`drag`](/docs/drag) with its `world` option:

```js
import { physics } from 'mugitu/physics'
import { drag } from 'mugitu/drag'

const world = physics({ stage: '.box', bodies: '.box .ball' })
drag('.box .ball', { world })
```

While dragged, the body is kinematic: it pushes the others and nothing pushes it. On release it is thrown with the drag's velocity. Drag's `fling` is ignored.

## Kinematic bodies

While a tween moves a body's element (a plain tween, one in a sequence, or a `launch`), the body follows the tween instead of the physics. It still pushes other bodies, with the velocity of its moves. When the tween ends, the body is free again and keeps that velocity.

```js
import { tweenTo } from 'mugitu'
import { physics } from 'mugitu/physics'

const world = physics({ stage: '.box', bodies: '.box .paddle, .box .ball' })

// the paddle sweeps across and knocks the balls; then it falls with the speed it had
tweenTo('.box .paddle', { x: 400, duration: 0.6, easing: 'linear', delay: 1 })
```

```html demo
<div class="box"><div class="paddle"></div><i class="ball" style="left:40px;top:150px"></i><i class="ball" style="left:110px;top:180px"></i><i class="ball" style="left:180px;top:210px"></i><i class="ball" style="left:250px;top:150px"></i><i class="ball" style="left:320px;top:180px"></i></div>
```

```css demo
body { padding: 10px }
.box, .hero, .stage, .game, .toys { position: relative; width: 100%; height: 250px; border: 1px dashed #2b2a24; border-radius: 14px; overflow: hidden; touch-action: none; flex: none; background: none }
.ball { width: 40px; height: 40px; border-radius: 50%; background: #fff447; position: absolute }
.item, .block, .crate { width: 56px; height: 40px; border-radius: 8px; background: #e02bd1; position: absolute }
.shelf, .floor { position: absolute; height: 12px; background: #2b2a24; border-radius: 6px }
.paddle { position: absolute; left: 0; top: 160px; width: 30px; height: 80px; border-radius: 8px; background: #e02bd1 }
```

```js demo
import { tweenTo } from 'mugitu'
import { physics } from 'mugitu/physics'

const world = physics({ stage: '.box', bodies: '.box .paddle, .box .ball' })

// the paddle sweeps across and knocks the balls; then it falls with the speed it had
tweenTo('.box .paddle', { x: 400, duration: 0.6, easing: 'linear', delay: 1 })
```

A tween still waiting in its `delay` does not hold the body: it keeps falling until the tween starts. With `lag`, each element becomes free when its own part ends.

## Sleep

A body that stays almost still for 0.4 s goes to sleep: it is no longer simulated or written. It wakes when something hits it, when you `push` it, `add` it again or grab it, when a tween moves it, and when `gravity` changes. `world.wake()` wakes every body.

`world.stats` has `awake` (bodies awake), `pairs` (pairs checked in the last step) and `sub` (substeps in the last step).

## Events

| event | when |
|---|---|
| `hit({ speed, a, b })` | Two bodies start touching faster than 500 px/s. `speed` is in px/s along the contact. `a` and `b` are the elements or objects (`undefined` for a wall). |
| `rest()` | Every moving body is asleep. Fires once, and again after they wake and sleep again. |

```js
import { physics } from 'mugitu/physics'

const knock = new Audio('/knock.mp3')
physics({
  stage: '.box',
  bodies: '.box .block',
  on: {
    hit: h => { knock.volume = Math.min(1, h.speed / 3000); knock.currentTime = 0; void knock.play() },
    rest: () => console.log('everything stopped')
  }
})
```

## Animate the world

The world is a plain object, so tweens can animate it. Changing `gravity` wakes every body.

```js
import { tweenTo } from 'mugitu'
import { physics } from 'mugitu/physics'

const world = physics({ stage: '.box', bodies: '.box .item' })

tweenTo(world, { 'gravity.y': -2200, duration: 1 }) // everything falls up
tweenTo(world, { timeScale: 0.2, duration: 0.5 })   // slow motion
```

```html demo
<div class="box"><i class="item" style="left:30px;top:20px"></i><i class="item" style="left:100px;top:50px"></i><i class="item" style="left:170px;top:80px"></i><i class="item" style="left:240px;top:20px"></i><i class="item" style="left:310px;top:50px"></i><i class="item" style="left:380px;top:80px"></i><i class="item" style="left:450px;top:20px"></i><i class="item" style="left:520px;top:50px"></i></div>
<div class="row"><button id="up">gravity up</button><button id="slow">slow motion</button><button id="reset">normal</button></div>
```

```css demo
body { padding: 10px }
.box, .hero, .stage, .game, .toys { position: relative; width: 100%; height: 250px; border: 1px dashed #2b2a24; border-radius: 14px; overflow: hidden; touch-action: none; flex: none; background: none }
.ball { width: 40px; height: 40px; border-radius: 50%; background: #fff447; position: absolute }
.item, .block, .crate { width: 56px; height: 40px; border-radius: 8px; background: #e02bd1; position: absolute }
.shelf, .floor { position: absolute; height: 12px; background: #2b2a24; border-radius: 6px }
```

```js demo
import { tweenTo } from 'mugitu'
import { physics } from 'mugitu/physics'

const world = physics({ stage: '.box', bodies: '.box .item' })
const on = (id, fn) => document.getElementById(id).addEventListener('click', fn)

on('up', () => tweenTo(world, { 'gravity.y': -2200, duration: 1 })) // everything falls up
on('slow', () => tweenTo(world, { timeScale: 0.2, duration: 0.5 }))  // slow motion
on('reset', () => tweenTo(world, { 'gravity.y': 2200, timeScale: 1, duration: 0.5 }))
```

`world.air`, `world.bounce` and `world.friction` can also be changed. `bounce` and `friction` apply to bodies added after the change.

## Objects: canvas and WebGL

Bodies can be plain objects. The world reads their size from `radius`, or from `width` and `height`, and an optional `density`. It writes their position (and rotation in radians) through `map`, times `scale`, and sets `sleeping` on each one. You draw them yourself.

```js
import { engine } from 'mugitu'
import { physics } from 'mugitu/physics'

const canvas = document.querySelector('canvas')!
const ctx = canvas.getContext('2d')!
const balls = Array.from({ length: 30 }, (_, i) => ({ x: 30 + (i % 10) * 70, y: 40 + Math.floor(i / 10) * 60, radius: 18, rotation: 0 }))

physics({ stage: canvas, bodies: balls, pointer: { grab: true } })

engine.add(() => {
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  for (const b of balls) { ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.fill() }
}, 'render')
```

```html demo
<canvas width="700" height="250"></canvas>
```

```css demo
canvas { width: 100%; max-width: 700px; border: 1px dashed #2b2a24; border-radius: 14px; touch-action: none }
```

```js demo
import { engine } from 'mugitu'
import { physics } from 'mugitu/physics'

const canvas = document.querySelector('canvas')
const ctx = canvas.getContext('2d')
const balls = Array.from({ length: 30 }, (_, i) => ({ x: 30 + (i % 10) * 70, y: 40 + Math.floor(i / 10) * 60, radius: 18, rotation: 0 }))

physics({ stage: canvas, bodies: balls, pointer: { grab: true } })

ctx.fillStyle = '#fff447'
engine.add(() => {
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  for (const b of balls) { ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.fill() }
}, 'render')
```

For a scene with its own units and nested positions:

```js
import { physics } from 'mugitu/physics'

declare const meshes: { position: { x: number; y: number }; rotation: { z: number }; width: number; height: number }[]

physics({
  stage: { width: 800, height: 600 },
  bodies: meshes,
  map: { x: 'position.x', y: 'position.y', rotate: 'rotation.z' },
  scale: 0.01
})
```

With an element as stage (the `canvas` above), the pointer works in its coordinates. With a `{ width, height }` stage, pointer coordinates are the viewport's.

## Debug

`debug: true` draws every collision shape on a canvas laid over the stage element (it needs a stage element). Pass a `CanvasRenderingContext2D` to draw into your own canvas instead, for example with objects.

```js
import { physics } from 'mugitu/physics'

physics({ stage: '.hero', bodies: '.hero .letter', inset: 2, debug: true })
```

## Cleanup

- `world.kill()` or the core's `kill(world)` stops a world.
- The core's `kill(el)` takes that element's body out of its world. Its transform stays.
- A world made inside `scope()` is killed when the scope reverts.

## bridge

`bridge()` lets another physics engine move your elements or objects. The other engine runs at a fixed step of 1/120 s in mugitu's update phase, and mugitu writes each element once per frame, through the same transforms as tweens.

```js
import { bridge } from 'mugitu/physics/bridge'

// your engine's world and bodies, made with its own API
declare const other: { step(seconds: number): void }
declare const boxes: { position: { x: number; y: number }; angle: number; el: HTMLElement }[]

const b = bridge({
  step: dt => other.step(dt),
  pairs: boxes.map(body => [body, body.el] as [unknown, Element]),
  read: body => ({ x: body.position.x, y: body.position.y, rotate: body.angle })
})

b.pause()
b.play()
b.kill()
```

| option | type | default | what it does |
|---|---|---|---|
| `step` | `(dt) => void` | required | Advances the other engine by `dt` seconds (always 1/120). After a long frame it catches up by at most 1/20 s. |
| `pairs` | `[body, element or object][]` | required | Which body moves which target. |
| `read` | `(body) => { x, y, rotate }` | required | A body's center in px and its rotation in radians. |
| `scale` | `number` | `1` | For objects: multiplies `x` and `y`. |
| `map` | `{ x?, y?, rotate? }` | `{ x: 'x', y: 'y', rotate: 'rotation' }` | For objects: where to write. Dot paths work. |

- An element starts where the layout puts it. After that, it moves by as much as its body moves. `rotate` is written in degrees.
- An object gets `x` and `y` times `scale`, and `rotate` in radians, as the engine gives it.
- It returns `{ pause(), play(), kill() }`. A bridge made inside `scope()` stops when the scope reverts.

Use the bridge when you need what the built-in world does not do: polygons, joints, results that repeat exactly between runs.

## Recipes

### Letters that fall

```js
import { split } from 'mugitu/split'
import { physics } from 'mugitu/physics'

const { chars } = split('.hero h1', 'chars')
const world = physics({ stage: '.hero', bodies: chars, statics: '.hero p', wait: true, pointer: { grab: true } })
world.drop(chars)
```

```html demo
<div class="hero"><h1>letters that fall</h1><p>and land here</p></div>
```

```css demo
body { padding: 10px }
.box, .hero, .stage, .game, .toys { position: relative; width: 100%; height: 250px; border: 1px dashed #2b2a24; border-radius: 14px; overflow: hidden; touch-action: none; flex: none; background: none }
.ball { width: 40px; height: 40px; border-radius: 50%; background: #fff447; position: absolute }
.item, .block, .crate { width: 56px; height: 40px; border-radius: 8px; background: #e02bd1; position: absolute }
.shelf, .floor { position: absolute; height: 12px; background: #2b2a24; border-radius: 6px }
.hero h1 { margin: 20px; font-size: 46px }
.hero p { position: absolute; left: 30%; top: 190px; margin: 0; padding: 6px 14px; border: 1px solid #2b2a24; border-radius: 8px; color: #b3ae9f }
```

```js demo
import { split } from 'mugitu/split'
import { physics } from 'mugitu/physics'

const { chars } = split('.hero h1', 'chars')
const world = physics({ stage: '.hero', bodies: chars, statics: '.hero p', wait: true, pointer: { grab: true } })
setTimeout(() => world.drop(chars), 600)
```

### Shake everything

```js
import { physics } from 'mugitu/physics'

const world = physics({ stage: '.box', bodies: '.box .item' })
document.querySelector('.shake')!.addEventListener('click', () => {
  world.push('.box .item', { y: -900, spin: 180 })
})
```

```html demo
<div class="box"><i class="item" style="left:30px;top:120px"></i><i class="item" style="left:100px;top:160px"></i><i class="item" style="left:170px;top:120px"></i><i class="item" style="left:240px;top:160px"></i><i class="item" style="left:310px;top:120px"></i><i class="item" style="left:380px;top:160px"></i><i class="item" style="left:450px;top:120px"></i><i class="item" style="left:520px;top:160px"></i></div>
<button class="shake">Shake</button>
```

```css demo
body { padding: 10px }
.box, .hero, .stage, .game, .toys { position: relative; width: 100%; height: 250px; border: 1px dashed #2b2a24; border-radius: 14px; overflow: hidden; touch-action: none; flex: none; background: none }
.ball { width: 40px; height: 40px; border-radius: 50%; background: #fff447; position: absolute }
.item, .block, .crate { width: 56px; height: 40px; border-radius: 8px; background: #e02bd1; position: absolute }
.shelf, .floor { position: absolute; height: 12px; background: #2b2a24; border-radius: 6px }
```

```js demo
import { physics } from 'mugitu/physics'

const world = physics({ stage: '.box', bodies: '.box .item' })
document.querySelector('.shake').addEventListener('click', () => {
  world.push('.box .item', { y: -900, spin: 180 })
})
```

### Pause when off screen

```js
import { physics } from 'mugitu/physics'

const world = physics({ stage: '.box', bodies: '.box .item' })
new IntersectionObserver(([e]) => { e.isIntersecting ? world.play() : world.pause() }).observe(document.querySelector('.box')!)
```

## Not supported

| feature | why | use instead |
|---|---|---|
| Polygons and concave shapes | Elements are boxes and circles, which covers layout. | `bridge()` with an engine that has them. |
| Compound bodies | Out of scope for v1. | Several bodies joined with `link(…, { rigid: true })`, or `bridge()`. |
| Hinges and other joints | Out of scope for v1. | `link()` (spring or rod), or `bridge()`. |
| Cloth | Out of scope for v1. | `bridge()`. |
| 3D | The world is 2D, like the page. | `bridge()` with a 3D engine and `map` to write your objects. |
| The same results on every run | Not guaranteed. | `launch` (a formula, always the same), or `bridge()`. |
| Rewinding the world frame by frame | The world is simulated, not computed from the time. In a scroll-linked page it works as a trigger. | `launch`, which scrubs and rewinds. |
| Thousands of particles that collide with each other | Too heavy for the target of 300 bodies at 60 fps. | `launch` per element (no collisions). |

## See also

- [/docs/auto](/docs/auto): a world from HTML attributes.
- [/docs/drag](/docs/drag): throw bodies with the `world` option.
- [/docs/tween](/docs/tween): `launch`, kinematic bodies and animating the world.
- [/docs/sequence](/docs/sequence): `drop` and `home` as steps.
- [/docs/split](/docs/split): letters as bodies.
- Blog: [mugitu/physics or Matter.js?](/blog/mugitu-physics-or-matter-js) and [Physics with no JavaScript](/blog/physics-with-no-javascript).
- [/docs/easing](/docs/easing) and [/tools/easing](/tools/easing): curves for `home`.
