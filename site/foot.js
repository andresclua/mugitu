// The footer's toy box (site/chrome.mjs): the letters of "mugitu" fall into the footer and you can throw them.
// This loader is tiny; the world (core + mugitu/physics, built to /foot-play.js) loads only when a footer comes near.
// Pages that Pagefold swaps in bring a new footer without running scripts, so it looks again on scroll.
const seen = new WeakSet()
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return
  io.unobserve(e.target)
  import('/foot-play.js').then(m => m.play(e.target))
}), { rootMargin: '200px 0px' })
const scan = () => document.querySelectorAll('.site-foot .toys').forEach(t => { if (!seen.has(t)) { seen.add(t); io.observe(t) } })
scan()
let raf = 0
addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; scan() }) }, { passive: true })
