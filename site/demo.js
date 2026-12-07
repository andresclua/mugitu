// The live demos of the docs (site/demo.mjs writes them): load each iframe when it comes into view, Replay reloads it,
// tabs switch the code. With reduced motion nothing plays until the reader presses Play (an example page's demo excepted).
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { load(e.target); io.unobserve(e.target) } }), { rootMargin: '200px' })
const load = f => { const fr = f.querySelector('iframe'); if (fr.getAttribute('src')) fr.contentWindow.location.reload(); else fr.src = f.dataset.src }

// window.mugituDemos(root): arranca las demos de root; docs-nav.js la llama con cada artículo nuevo
const init = root => { for (const f of root.querySelectorAll('.demo')) {
  const btn = f.querySelector('.replay')
  // an example page's demo is the page itself: it loads at once, also with reduced motion (it draws its own still state)
  if (f.classList.contains('example')) load(f)
  else if (still) btn.textContent = 'Play'
  else io.observe(f)
  btn.addEventListener('click', () => { load(f); btn.textContent = 'Replay' })
  const tabs = [...f.querySelectorAll('[role=tab]')]
  const pick = t => tabs.forEach(x => {
    const on = x === t
    x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1
    f.querySelector('#' + x.getAttribute('aria-controls')).hidden = !on
  })
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => pick(t))
    t.addEventListener('keydown', e => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
      if (!d) return
      e.preventDefault()
      const n = tabs[(i + d + tabs.length) % tabs.length]
      pick(n); n.focus()
    })
  })
} }
window.mugituDemos = init
init(document)
