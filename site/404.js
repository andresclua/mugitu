// /404.html: the four cells of the logo fall off the header and land on the page. Grab them, throw them, knock the 404 over.
// With reduced motion nothing moves: the cells sit on the floor where the CSS puts them.
import { physics } from '../src/physics.js'

const stage = document.querySelector('.lost')
if (stage && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  stage.classList.add('live')
  const world = physics({ stage, bodies: '.lost .cell, .lost .digit', statics: '.lost .msg, .lost .go', bounce: 0.45, pointer: { grab: true } })
  stage.querySelectorAll('.cell').forEach((c, i) => world.push(c, { x: 260 + i * 170, y: -300 + i * 60, spin: (i % 2 ? -1 : 1) * 240 }))
}
