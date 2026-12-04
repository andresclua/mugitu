// The same animation written for mugitu (m) and for the reference library (g), on plain objects.
// Each case: { name, init(): objects, m(api, objs), g(gsap, objs), duration, diff? }
// diff names a known difference explained in DIFERENCIAS.md (the case runs as todo). The owner wants none.
const one = (v = {}) => () => [{ x: 0, y: 0, r: 0, ...v }]
const many = n => () => Array.from({ length: n }, () => ({ x: 0, y: 0 }))

const EASINGS = [['linear', 'none'],
  ...[1, 2, 3, 4].flatMap(p => [['in' + p, `power${p}.in`], ['out' + p, `power${p}.out`], ['inOut' + p, `power${p}.inOut`]]),
  ...['Sine', 'Expo', 'Circ', 'Back', 'Elastic', 'Bounce'].flatMap(n =>
    [['in', 'in'], ['out', 'out'], ['inOut', 'inOut']].map(([a, b]) => [a + n, `${n.toLowerCase()}.${b}`]))]

export const cases = [
  ...EASINGS.map(([me, ge]) => ({
    name: `tweenTo ${me}`, init: one(), duration: 1.2,
    m: (api, [o]) => api.tweenTo(o, { x: 100, duration: 1, easing: me }),
    g: (gsap, [o]) => gsap.to(o, { x: 100, duration: 1, ease: ge })
  })),
  {
    name: 'tweenFrom', init: one({ x: 50 }), duration: 1.2,
    m: (api, [o]) => api.tweenFrom(o, { x: -100, duration: 1, easing: 'out3' }),
    g: (gsap, [o]) => gsap.from(o, { x: -100, duration: 1, ease: 'power3.out' })
  },
  {
    name: 'tweenFromTo', init: one(), duration: 1.2,
    m: (api, [o]) => api.tweenFromTo(o, { x: [20, 80], duration: 1, easing: 'inOut2' }),
    g: (gsap, [o]) => gsap.fromTo(o, { x: 20 }, { x: 80, duration: 1, ease: 'power2.inOut' })
  },
  {
    name: 'array keyframes (linear steps)', init: one(), duration: 1.2,
    m: (api, [o]) => api.tweenTo(o, { y: [0, -120, 0], duration: 1, easing: 'out2', easingEach: 'linear' }),
    g: (gsap, [o]) => gsap.to(o, { keyframes: { y: [0, -120, 0], ease: 'power2.out', easeEach: 'none' }, duration: 1 })
  },
  {
    name: 'repeat + yoyo + repeatDelay', init: one(), duration: 3,
    m: (api, [o]) => api.tweenTo(o, { x: 100, duration: 1, repeat: 1, yoyo: true, repeatDelay: 0.5, easing: 'inOut2' }),
    g: (gsap, [o]) => gsap.to(o, { x: 100, duration: 1, repeat: 1, yoyo: true, repeatDelay: 0.5, ease: 'power2.inOut' })
  },
  {
    name: 'delay', init: one(), duration: 1.6,
    m: (api, [o]) => api.tweenTo(o, { x: 100, duration: 1, delay: 0.4 }),
    g: (gsap, [o]) => gsap.to(o, { x: 100, duration: 1, delay: 0.4, ease: 'power2.out' })
  },
  {
    name: 'relative values', init: one({ x: 10, y: 10 }), duration: 1.2,
    m: (api, [o]) => api.tweenTo(o, { x: '+=50', y: '-=30', duration: 1 }),
    g: (gsap, [o]) => gsap.to(o, { x: '+=50', y: '-=30', duration: 1, ease: 'power2.out' })
  },
  {
    name: 'lag number', init: many(5), duration: 1.8,
    m: (api, os) => api.tweenTo(os, { x: 100, duration: 1, lag: 0.1 }),
    g: (gsap, os) => gsap.to(os, { x: 100, duration: 1, stagger: 0.1, ease: 'power2.out' })
  },
  {
    name: 'lag from center', init: many(5), duration: 1.6,
    m: (api, os) => api.tweenTo(os, { x: 100, duration: 1, lag: { each: 0.1, from: 'center' } }),
    g: (gsap, os) => gsap.to(os, { x: 100, duration: 1, stagger: { each: 0.1, from: 'center' }, ease: 'power2.out' })
  },
  {
    name: 'lag total', init: many(5), duration: 1.8,
    m: (api, os) => api.tweenTo(os, { x: 100, duration: 1, lag: { total: 0.5 } }),
    g: (gsap, os) => gsap.to(os, { x: 100, duration: 1, stagger: { amount: 0.5 }, ease: 'power2.out' })
  },
  {
    name: 'lag grid from center', init: many(9), duration: 1.6,
    m: (api, os) => api.tweenTo(os, { x: 100, duration: 1, lag: { each: 0.1, grid: [3, 3], from: 'center' } }),
    g: (gsap, os) => gsap.to(os, { x: 100, duration: 1, stagger: { each: 0.1, grid: [3, 3], from: 'center' }, ease: 'power2.out' })
  },
  ...[
    ['lag from end', { each: 0.1, from: 'end' }, { each: 0.1, from: 'end' }, 5],
    ['lag from index 1', { each: 0.1, from: 1 }, { each: 0.1, from: 1 }, 6],
    ['lag total from center', { total: 0.6, from: 'center' }, { amount: 0.6, from: 'center' }, 5],
    ['lag grid 3x3 from start', { each: 0.1, grid: [3, 3] }, { each: 0.1, grid: [3, 3] }, 9],
    ['lag grid 4x2 from end', { each: 0.1, grid: [4, 2], from: 'end' }, { each: 0.1, grid: [4, 2], from: 'end' }, 8],
    ['lag grid 5x3 center axis y', { each: 0.1, grid: [5, 3], from: 'center', axis: 'y' }, { each: 0.1, grid: [5, 3], from: 'center', axis: 'y' }, 15]
  ].map(([name, lag, stagger, n]) => ({
    name, init: many(n), duration: 2,
    m: (api, os) => api.tweenTo(os, { x: 100, duration: 1, lag }),
    g: (gsap, os) => gsap.to(os, { x: 100, duration: 1, stagger, ease: 'power2.out' })
  })),
  {
    name: 'sequence with repeat: callbacks per loop', init: one(), duration: 3.2,
    m: (api, [o]) => api.sequence({ repeat: 2 }).tweenTo(o, { x: 100, duration: 1 }).call(() => { o.y++ }, 0.5).call(() => { o.r++ }, 1),
    g: (gsap, [o]) => gsap.timeline({ repeat: 2 }).to(o, { x: 100, duration: 1, ease: 'power2.out' }).call(() => { o.y++ }, null, 0.5).call(() => { o.r++ }, null, 1)
  },
  {
    name: 'lag with repeat + yoyo', init: many(3), duration: 2.5,
    m: (api, os) => api.tweenTo(os, { x: 100, duration: 1, lag: 0.2, repeat: 1, yoyo: true, easing: 'linear' }),
    g: (gsap, os) => gsap.to(os, { x: 100, duration: 1, stagger: 0.2, repeat: 1, yoyo: true, ease: 'none' })
  },
  {
    name: 'sequence positions', init: many(6), duration: 5,
    m: (api, os) => api.sequence()
      .tweenTo(os[0], { x: 100, duration: 1 })
      .tweenTo(os[1], { x: 100, duration: 1 }, '-=0.5')
      .tweenTo(os[2], { x: 100, duration: 1 }, '<0.2')
      .label('mid')
      .tweenTo(os[3], { x: 100, duration: 1 }, '>-0.1')
      .tweenTo(os[4], { x: 100, duration: 1 }, 'mid+=1')
      .tweenTo(os[5], { x: 100, duration: 0.5 }, 0.3),
    g: (gsap, os) => gsap.timeline({ defaults: { ease: 'power2.out' } })
      .to(os[0], { x: 100, duration: 1 })
      .to(os[1], { x: 100, duration: 1 }, '-=0.5')
      .to(os[2], { x: 100, duration: 1 }, '<0.2')
      .addLabel('mid')
      .to(os[3], { x: 100, duration: 1 }, '>-0.1')
      .to(os[4], { x: 100, duration: 1 }, 'mid+=1')
      .to(os[5], { x: 100, duration: 0.5 }, 0.3)
  },
  {
    name: 'sequence repeat + yoyo with same target twice', init: one(), duration: 4.5,
    m: (api, [o]) => api.sequence({ repeat: 1, yoyo: true }).tweenTo(o, { x: 100, duration: 1, easing: 'linear' }).tweenTo(o, { x: 50, y: 20, duration: 1 }),
    g: (gsap, [o]) => gsap.timeline({ repeat: 1, yoyo: true }).to(o, { x: 100, duration: 1, ease: 'none' }).to(o, { x: 50, y: 20, duration: 1, ease: 'power2.out' })
  }
]
