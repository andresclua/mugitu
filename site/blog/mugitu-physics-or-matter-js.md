---
title: mugitu/physics or Matter.js?
description: Matter.js is a real 2D physics engine. mugitu/physics is physics for your page. When each one fits, and how to use both.
date: 2026-12-08
---

Let us say it up front: **Matter.js is the better physics engine.** It has been the go-to 2D engine for the web for years, and it does far more than `mugitu/physics` does. If you are building a game, a simulation or a physics toy with complex shapes, use Matter.js (or another full engine).

So why does `mugitu/physics` exist? Because most physics on websites is not a game. It is a footer where the letters fall and you can throw them, a hero where the cards pile up, a 404 page where things tumble. For that, a full engine is more than you need, and wiring it to the DOM is work.

## Where Matter.js wins

- **Shapes.** Polygons of any kind, and concave shapes by splitting them. mugitu only has boxes and circles.
- **Joints and composites.** Constraints, chains, soft bodies, cloth, compound bodies. mugitu has springs and rods between two bodies (`link`), and nothing more.
- **Control.** Collision filtering by category, detailed collision events, tuning of the solver, and a built-in renderer to debug on a canvas.
- **Maturity.** Many examples, a large community, and years of edge cases fixed.

## Where mugitu/physics wins

- **It works on your layout.** An element *is* a body. Its shape comes from its size and CSS: a square with `border-radius: 50%` is a circle, anything else is a box. It starts where your layout puts it. You do not keep a second world in sync with the page.
- **Size.** Matter.js 0.20 is 27.6 kB gzipped (esbuild, minified, gzip -9). `mugitu/physics` adds 7.6 kB over the 10 kB core, and you get tweens and sequences in the same download.
- **It mixes with animation.** A tween can move a body, a drag can grab it, a scroll zone can start the world. Bodies sleep when they stop, so a settled page costs nothing.
- **It can be HTML only.** With [`mugitu/auto`](/docs/auto), `data-` attributes build the world without writing JavaScript. A walk-through: [Physics with no JavaScript](/blog/physics-with-no-javascript).

## Use both

If you need Matter's shapes or joints but still want your elements moved smoothly with the rest of your animations, [`mugitu/physics/bridge`](/docs/physics#bridge) connects any engine to the page. It adds 0.44 kB:

```js
import Matter from 'matter-js'
import { bridge } from 'mugitu/physics/bridge'

const engine = Matter.Engine.create()
const els = [...document.querySelectorAll('.crate')]
const bodies = els.map(el => {
  const r = el.getBoundingClientRect()
  return Matter.Bodies.rectangle(r.left + r.width / 2, r.top + r.height / 2, r.width, r.height)
})
const floor = Matter.Bodies.rectangle(innerWidth / 2, innerHeight + 25, innerWidth, 50, { isStatic: true })
Matter.Composite.add(engine.world, [...bodies, floor])

bridge({
  step: dt => Matter.Engine.update(engine, dt * 1000),
  pairs: bodies.map((b, i) => [b, els[i]]),
  read: b => ({ x: b.position.x, y: b.position.y, rotate: b.angle })
})
```

Matter.js does the physics. mugitu writes the transforms, once per frame, in step with your tweens.

## How to decide

Ask what the physics is *for*. If it is the product, the game or the simulation, pick a real engine. If it is a moment of delight on a page made of HTML, `mugitu/physics` is less code and fewer kB: see [Knock down the tower](/examples/knock-down-the-tower) or [Slingshot](/examples/slingshot). And if you are in between, use the bridge.
