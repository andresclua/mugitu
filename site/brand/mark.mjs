// el logo de mugitu: una gota que cambia de forma, partida en 4 celdas (Voronoi) que se reordenan. Geometría pura en una
// caja de 100×100, igual en Node (build: favicons, OG, descargas) y en el navegador (/mark.js: el logo vivo)
export const COLORS = { yellow: '#fff447', black: '#050505', cream: '#f4f1e6', pink: '#e02bd1', soft: '#b3ae9f', line: '#2b2a24' }
const TAU = Math.PI * 2, R = 37, AMP = 0.14, N = 4
// instante del logo fijo: la composición de la B2 que eligió el dueño (celdas en diagonal, junta en Y abajo); mirando t de 0 a 12
export const T0 = 7.5

// radio de la gota en el ángulo a: suma de senos lentos
const wob = (t, a) => { let r = 1; for (let k = 2; k <= 4; k++) r += AMP / k * Math.sin(k * a + k * 1.7 + t * (0.55 + 0.22 * k) + Math.sin(t * 0.31 + k)); return r }
const outline = (t, n = 64) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, r = R * wob(t, a); return [50 + Math.cos(a) * r, 50 + Math.sin(a) * r] })
// semillas: una cerca del centro, las demás orbitando
const seeds = t => Array.from({ length: N }, (_, i) => i === 0 ? [50 + 6 * Math.sin(t * 0.5), 50 + 6 * Math.cos(t * 0.4)]
  : (a => [50 + Math.cos(a) * (24 + 6 * Math.sin(t * 0.6 + i * 2)), 50 + Math.sin(a) * (24 + 6 * Math.sin(t * 0.6 + i * 2))])(i / N * TAU + t * (i % 2 ? 0.23 : -0.17) + 0.4))
// Sutherland–Hodgman contra el semiplano nx·x + ny·y ≤ c
const clip = (poly, nx, ny, c) => { const out = []
  for (let i = 0; i < poly.length; i++) { const P = poly[i], Q = poly[(i + 1) % poly.length], dp = nx * P[0] + ny * P[1] - c, dq = nx * Q[0] + ny * Q[1] - c
    if (dp <= 0) out.push(P)
    if (dp * dq < 0) { const k = dp / (dp - dq); out.push([P[0] + (Q[0] - P[0]) * k, P[1] + (Q[1] - P[1]) * k]) } }
  return out }
const area = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0)) / 2

// celdas en el instante t: el contorno recortado por la mediatriz entre cada par de semillas, desplazada media junta
// (gap) más medio trazo (w), porque el trazo redondo que redondea las esquinas devuelve ese medio trazo
export const cells = (t, { gap = 5, w = 7 } = {}) => { const o = outline(t), S = seeds(t)
  return S.map((s, i) => { let p = o
    for (let j = 0; j < N && p.length; j++) { if (j === i) continue
      const q = S[j], dx = q[0] - s[0], dy = q[1] - s[1], L = Math.hypot(dx, dy); if (L < 1e-6) continue
      const ux = dx / L, uy = dy / L; p = clip(p, ux, uy, ux * (s[0] + q[0]) / 2 + uy * (s[1] + q[1]) / 2 - (gap + w) / 2) }
    return p }).filter(p => p.length > 2 && area(p) >= 1) }

const f = v => +v.toFixed(2)
// los <path> de las celdas (lo que anima el logo vivo); small: junta ancha para 32 px o menos
export const markPaths = (t = T0, { color = COLORS.yellow, small = false } = {}) => { const w = small ? 6 : 7
  // una celda que se achica (área < 120) afina el trazo con ella: si no, el trazo redondo la pinta de 7 de ancho hasta el último instante y desaparece de golpe
  return cells(t, small ? { gap: 9, w } : { gap: 5, w }).map(p => `<path d="M${p.map(q => f(q[0]) + ',' + f(q[1])).join('L')}Z" fill="${color}" stroke="${color}" stroke-width="${f(w * Math.min(1, area(p) / 120))}" stroke-linejoin="round"/>`).join('') }

// el SVG completo; bg pinta una baldosa con esquinas de radius (% del lado), y el logo se encoge para dejarle margen
export const markSvg = ({ t = T0, color = COLORS.yellow, bg = null, radius = 0, small = false, size } = {}) => {
  const dim = size ? ` width="${size}" height="${size}"` : ''
  const body = markPaths(t, { color, small })
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"${dim}>${bg ? `<rect width="100" height="100" rx="${radius}" fill="${bg}"/><g transform="translate(14 14) scale(.72)">${body}</g>` : body}</svg>` }
