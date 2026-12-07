// /docs por dentro: Pagefold cambia solo el artículo (#content). La cabecera y la barra lateral no se mueven; el artículo
// viejo se va hacia arriba mientras el nuevo aparece, a la vez (Overlap), y el hero del nuevo entra al llegar.
// Salir de /docs es una carga normal, con la pila del navegador (chrome.css).
(() => {
const { tweenTo, tweenFromTo, set, split } = mugitu
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
// la intro de cada artículo: el título letra a letra, luego migas, descripción e import, la línea se dibuja, el índice
// y sus enlaces, y todos los bloques del texto: los de la primera pantalla al llegar, los demás al aparecer.
const hero = root => {
  if (still) return
  const h = root.querySelector('.doc-h'); if (!h) return
  const t = h.querySelector('h1'), rest = [...h.children].filter(e => e !== t)
  if (t) tweenFromTo(split(t, 'words,chars', { mask: 'chars' }).chars, { yPercent: [110, 0], duration: 0.8, easing: 'out4', lag: 0.03 })
  tweenFromTo(rest, { y: [24, 0], opacity: [0, 1], duration: 0.7, delay: 0.15, easing: 'out3', lag: 0.07 })
  tweenFromTo(h, { '--rule': [0, 1], duration: 1, delay: 0.3, easing: 'inOut3' })
  const toc = root.querySelector('.toc')
  if (toc) { tweenFromTo(toc, { y: [30, 0], opacity: [0, 1], duration: 0.7, delay: 0.35, easing: 'out3' })
    tweenFromTo(toc.querySelectorAll('li'), { y: [12, 0], opacity: [0, 1], duration: 0.5, delay: 0.5, easing: 'out3', lag: 0.025 }) }
  // todo el contenido: lo de la primera pantalla entra ya; el resto, cada bloque al aparecer con el scroll (una vez)
  const blocks = [...root.querySelectorAll('.prose > *, .cards > li, h2.grp, .pn')]
  const first = blocks.filter(e => e.getBoundingClientRect().top < innerHeight), later = blocks.filter(e => !first.includes(e))
  tweenFromTo(first, { y: [36, 0], opacity: [0, 1], duration: 0.8, delay: 0.5, easing: 'out3', lag: 0.06 })
  io?.disconnect()
  set(later, { y: 36, opacity: 0 })
  io = new IntersectionObserver(es => {
    const show = es.filter(e => e.isIntersecting).map(e => e.target)
    show.forEach(el => io.unobserve(el))
    if (show.length) tweenTo(show, { y: 0, opacity: 1, duration: 0.8, easing: 'out3', lag: 0.06 })
  }, { rootMargin: '0px 0px -8% 0px' })
  later.forEach(el => io.observe(el))
}
let io
// orden de la barra lateral: ir hacia abajo entra por la derecha, hacia arriba por la izquierda (el índice /docs va primero)
const at = url => [...document.querySelectorAll('.side a')].findIndex(a => a.getAttribute('href') === new URL(url, location.href).pathname.replace(/\/$/, ''))
let dir = 1
const side = url => { const p = new URL(url, location.href).pathname.replace(/\/$/, '')
  for (const a of document.querySelectorAll('.side a')) a.getAttribute('href') === p ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current') }
window.mugituRevealed.then(() => hero(document))
if (!window.Pagefold || !window.PagefoldOverlap || location.protocol === 'file:') return
// la cabecera y el pie marcan /docs como carga normal (en otras zonas lo es); aquí dentro es un cambio de artículo más
for (const l of document.querySelectorAll('a[data-no-pagefold][href^="/docs"]')) l.removeAttribute('data-no-pagefold')
const pf = new Pagefold({ containers: ['#content'], linkSelector: 'a[href^="/docs/"]:not([data-no-pagefold]), a[href="/docs"]', animateHistoryBrowsing: true, plugins: [new PagefoldOverlap()] })
pf.hooks.replace('content:scroll', () => true)  // el scroll lo llevamos nosotros, al insertar
// analítica (como el plugin de Pagefold con provider 'gtm'): la primera página la cuenta el snippet de GTM; cada cambio
// de página sin recarga empuja un 'pageview' al dataLayer. En GTM: activador de evento personalizado 'pageview'.
let from = location.href
pf.hooks.on('page:view', (v, { url, title }) => {
  (window.dataLayer = window.dataLayer || []).push({ event: 'pageview', page_title: title, page_location: location.href, page_path: url, page_referrer: from })
  from = location.href
})
pf.hooks.on('content:insert', (v, { containers }) => {
  const { next, previous } = containers[0]
  // el viejo, fijo donde estaba (su margin-left lo deja junto a la barra lateral); el nuevo, arriba e invisible
  Object.assign(previous.style, { position: 'fixed', top: previous.getBoundingClientRect().top + 'px', left: 0, right: 0, pointerEvents: 'none' })
  scrollTo(0, 0)
  if (!still) next.style.opacity = 0
  const t = v.to.hash && next.querySelector(v.to.hash)
  if (t) scrollTo(0, t.getBoundingClientRect().top + scrollY - 80)
  dir = at(v.to.url) >= at(v.from.url) ? 1 : -1
  side(v.to.url); window.mugituDemos?.(next)
})
pf.hooks.replace('animation:in:await', async () => {
  if (still) return
  const next = document.querySelector('#content:not(.is-previous-container)'), prev = document.querySelector('#content.is-previous-container')
  hero(next)
  await Promise.all([
    prev && tweenTo(prev, { x: -120 * dir, opacity: 0, duration: 0.45, easing: 'in3' }),
    tweenFromTo(next, { x: [160 * dir, 0], opacity: [0, 1], duration: 0.7, delay: 0.1, easing: 'out4' }),
  ])
  next.style.transform = ''
  next.style.opacity = ''
})
})()
