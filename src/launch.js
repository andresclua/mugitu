// mugitu/physics: launch, physics as a formula. The position comes straight from the time, so it can be scrubbed and
// rewound. Without air it is v·t + a·t²/2; with air f it follows the reference's steps of 1/30 s, each one
// v = (v + a/30)·(1 − f), then x += v/30 (the last part of a step goes at v·(1 − f), with no acceleration), summed in
// closed form
import { registerProp } from './plugins.js'

const S = 30, RAD = Math.PI / 180

// the distance after t seconds from speed v, acceleration a and air f
export function fly(v, a, f, t) {
  if (!f) return v * t + a * t * t / 2
  const r = 1 - f, c = a / S, n = t * S, k = Math.floor(n), q = r / (1 - r)
  const G = q * (1 - r ** k) // Σ r^i, i = 1…k
  const next = r * (r ** k * v + c * q * (1 - r ** k)) // the speed after k steps, decayed once
  return (v * G + c * q * (k - G) + (n - k) * next) / S
}

// 2D ({ speed, angle, gravity, accel, accelAngle, air }) or per prop ({ x: { speed, accel, air }, … })
registerProp('launch', (t, L, tw, i, ad) => {
  const val = x => typeof x === 'function' ? x(i, t, tw._targets) : +x || 0
  const plan = {}
  if (Object.values(L).every(v => v && typeof v === 'object')) for (const k in L) plan[k] = [val(L[k].speed), val(L[k].accel), val(L[k].air)]
  else {
    // gravity, when given, replaces accel (as the reference does)
    const s = val(L.speed), an = val(L.angle) * RAD, g = L.gravity != null, ac = g ? val(L.gravity) : val(L.accel), aa = g ? Math.PI / 2 : val(L.accelAngle) * RAD, f = val(L.air)
    plan.x = [s * Math.cos(an), ac * Math.cos(aa), f]
    plan.y = [s * Math.sin(an), ac * Math.sin(aa), f]
  }
  const ks = Object.keys(plan), from = ks.map(k => +ad.get(t, k) || 0), ws = ks.map(k => ad.writer && ad.writer(t, k))
  // launch wins: a clashing prop's track goes (built already) or is never built (still to come)
  for (const k of ks) if (k in tw._props && k !== 'launch') { console.warn(`mugitu: launch and '${k}' in one tween: launch wins`); delete tw._props[k] }
  for (let j = tw._tracks.length; j--;) { const tr = tw._tracks[j]; if (tr.t === t && ks.includes(tr.k)) tw._tracks.splice(j, 1) }
  return {
    t, k: 'launch', ks, i,
    // p: the raw progress (easing is ignored: the time is the physics')
    render(e, p) {
      const time = p * (tw._each ?? tw._dur)
      ks.forEach((k, j) => { const [v, a, f] = plan[k], x = Math.round((from[j] + fly(v, a, f, time)) * 1e4) / 1e4; ws[j] ? ws[j](x) : ad.set(t, k, x) })
    },
    revert() { ks.forEach((k, j) => ad.set(t, k, from[j])) }
  }
})
