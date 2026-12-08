// /brand: el logo vivo de la cabecera (con pausa), el que se mueve con el deslizador, y los botones de copiar
import { markPaths, T0 } from './mark.mjs'

const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const live = document.querySelector('[data-live]'), pause = document.querySelector('[data-pause]')
let t = T0, on = !still, last = 0
const frame = now => { if (on) { t += last ? Math.min(0.05, (now - last) / 1000) : 0; live.innerHTML = markPaths(t) } last = now; requestAnimationFrame(frame) }
if (live) requestAnimationFrame(frame)
const label = () => { pause.textContent = on ? 'Pause' : 'Play'; pause.setAttribute('aria-pressed', String(!on)) }
pause?.addEventListener('click', () => { on = !on; last = 0; label() })
if (pause) label()

const scrub = document.querySelector('[data-scrub]'), range = document.getElementById('b-t')
range?.addEventListener('input', () => { scrub.innerHTML = markPaths(+range.value) })

// copiar: data-copy con el texto, data-copy-file con la ruta del archivo
const flash = (b, txt) => { const was = b.dataset.was ||= b.textContent; b.textContent = txt; clearTimeout(b._t); b._t = setTimeout(() => { b.textContent = was }, 1400) }
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-copy], [data-copy-file]'); if (!b) return
  try { await navigator.clipboard.writeText(b.dataset.copy ?? await (await fetch(b.dataset.copyFile)).text()); flash(b, 'Copied') }
  catch { flash(b, 'Copy failed') }
})
