// fills <!--curves--> with every named curve, drawn by the library's own functions
import { getEasing, steps } from '../../../src/easing.js'

const P = ['1', '2', '3', '4', '5'], S = ['Sine', 'Expo', 'Circ', 'Back', 'Elastic', 'Bounce']
const fams = [['Linear and steps', [['linear', getEasing('linear')], ['steps(5)', steps(5)]]],
  ...[['Powers', P], ['Shapes', S]].map(([h, ks]) => [h, ks.flatMap(k => ['in', 'out', 'inOut'].map(d => [d + k, getEasing(d + k)]))])]

// x = time 0…100, y = progress (100 at the bottom, 0 at the top); room above and below for curves that overshoot
const svg = (name, f) => {
  let d = ''
  for (let i = 0; i <= 120; i++) { const t = i / 120; d += `${i ? 'L' : 'M'}${(t * 100).toFixed(1)} ${(100 - f(t) * 100).toFixed(1)}` }
  return `<svg viewBox="-4 -34 108 168" aria-hidden="true"><rect class="b0" x="0" y="0" width="100" height="100"/><path d="${d}"/><circle r="5" cx="0" cy="100" data-e="${name}"/></svg>`
}

export default page => page.replace('<!--curves-->', fams.map(([h, list]) =>
  `<h3 class="fam">${h}</h3><ul class="curves">${list.map(([n, f]) => `<li>${svg(n, f)}<code>'${n}'</code></li>`).join('').replace("<code>'steps(5)'</code>", '<code>steps(5)</code>')}</ul>`).join('\n'))
