// window.mugituRevealed: se cumple cuando la página ya se ve entera. Tras una transición entre documentos, al acabar
// la pila; sin ella, en seguida. Los heros lo esperan para no animarse tapados. Va en el <head>, antes del primer pintado.
window.mugituRevealed = new Promise(r => {
  if (!('onpagereveal' in window)) return r()
  addEventListener('pagereveal', e => e.viewTransition ? e.viewTransition.finished.then(r, r) : r(), { once: true })
})
