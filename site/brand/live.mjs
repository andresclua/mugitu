// el logo vivo de la cabecera (/mark.js): quieto; mientras el ratón está encima y durante run(ms) (las transiciones de
// página) avanza t y las celdas se reordenan. Al parar se queda donde está. Con movimiento reducido no se mueve nunca.
// Busca los svg[data-mark] en cada fotograma: en la home la cabecera se sustituye con la página y sigue desde donde iba.
import { markPaths, T0 } from './mark.mjs'

const still = matchMedia('(prefers-reduced-motion: reduce)')
let t = T0, until = 0, hover = false, raf = 0, last = 0
const frame = now => {
  if (still.matches || (!hover && now > until)) { raf = 0; last = 0; return }
  t += last ? Math.min(0.05, (now - last) / 1000) : 0; last = now
  const html = markPaths(t); for (const s of document.querySelectorAll('svg[data-mark]')) s.innerHTML = html
  raf = requestAnimationFrame(frame)
}
const go = () => { if (!raf && !still.matches) raf = requestAnimationFrame(frame) }
document.addEventListener('pointerover', e => { if (e.target.closest?.('.logo')) { hover = true; go() } })
document.addEventListener('pointerout', e => { if (e.target.closest?.('.logo') && !e.relatedTarget?.closest?.('.logo')) hover = false })
window.mugituMark = { run(ms) { until = Math.max(until, performance.now() + ms); go() } }
