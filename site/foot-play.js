// The world behind the footer's toy box: drop the letters, grab and throw them, Shake throws everything back up. With reduced motion the letters just sit on the floor, no world.
import { physics } from '../src/physics.js'

export function play(box) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { box.classList.add('still'); return }
  const letters = box.querySelectorAll('.l')
  // the stage is .pit: its floor is the baseline, descenders hang into the room .toys keeps below it
  const w = physics({ stage: box.querySelector('.pit'), bodies: letters, wait: true, bounce: 0.45, pointer: { grab: true } })
  w.drop(letters)
  box.querySelector('.shake').addEventListener('click', () => { w.wake(); letters.forEach(l => w.push(l, { x: (Math.random() - 0.5) * 900, y: -900 - Math.random() * 700, spin: (Math.random() - 0.5) * 720 })) })
  // Pagefold takes the old page (and its footer) away: stop its world
  const gone = setInterval(() => { if (!box.isConnected) { w.kill(); clearInterval(gone) } }, 2000)
}
