// Values as a template of numbers: "10px 4px rgba(0, 0, 0, 0.5)" → nums + text parts.
const NUM = /-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi
const COLOR = /#[\da-f]{3,8}\b|(?:rgba?|hsla?)\([^)]*\)|\btransparent\b/gi
export const r4 = x => Math.round(x * 1e4) / 1e4

function hsl(h, s, l) {
  s /= 100; l /= 100
  const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l)
  return [0, 8, 4].map(n => 255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))))
}

export function toRgba(c) {
  c = c.toLowerCase()
  if (c === 'transparent') return [0, 0, 0, 0]
  if (c[0] === '#') {
    let h = c.slice(1)
    if (h.length < 6) h = [...h].map(x => x + x).join('')
    const n = [0, 2, 4, 6].map(i => parseInt(h.slice(i, i + 2) || 'ff', 16))
    return [n[0], n[1], n[2], r4(n[3] / 255)]
  }
  const v = c.match(NUM).map(Number)
  const rgb = c.startsWith('hsl') ? hsl(v[0], v[1], v[2]) : v.slice(0, 3)
  return [...rgb, v.length > 3 ? v[3] : 1]
}

export function parse(v) {
  if (typeof v === 'number') return { num: true, nums: [v], parts: ['', ''], unit: '', round: [] }
  let s = String(v).trim()
  s = s.replace(COLOR, c => { const [r, g, b, a] = toRgba(c); return `rgba(${r}, ${g}, ${b}, ${a})` })
  const nums = [], round = [], parts = []
  let last = 0, m
  NUM.lastIndex = 0
  while ((m = NUM.exec(s))) {
    parts.push(s.slice(last, m.index))
    nums.push(+m[0])
    // rgb channels are whole numbers: the 1st–3rd numbers after "rgba("
    const before = s.slice(0, m.index), open = before.lastIndexOf('rgba(')
    round.push(open >= 0 && before.lastIndexOf(')') < open && (before.slice(open).match(/,/g) || []).length < 3)
    last = m.index + m[0].length
  }
  parts.push(s.slice(last))
  const unit = nums.length === 1 && !parts[0] ? parts[1] : ''
  return { num: false, nums, parts, unit, round, str: s }
}

export function mix(a, b, p) {
  if (a.num && b.num) return r4(a.nums[0] + (b.nums[0] - a.nums[0]) * p)
  if (a.nums.length !== b.nums.length) return p < 1 ? (a.str ?? a.nums[0]) : (b.str ?? b.nums[0])
  let out = b.parts[0]
  for (let i = 0; i < b.nums.length; i++) {
    const v = a.nums[i] + (b.nums[i] - a.nums[i]) * p
    out += (b.round[i] ? Math.round(v) : r4(v)) + b.parts[i + 1]
  }
  return out
}

export function relative(v, from) {
  const m = typeof v === 'string' && /^([+\-*])=\s*(-?[\d.]+(?:e[-+]?\d+)?)/i.exec(v)
  if (!m) return null
  const n = +m[2]
  return m[1] === '+' ? from + n : m[1] === '-' ? from - n : from * n
}
