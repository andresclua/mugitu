// mugitu/text: write (text written step by step) and scramble. Importing it registers the keys.
// The final text goes in aria-label and the animated copy in an aria-hidden span; text is written as text nodes, and only
// what the author marks html: true is parsed (by an inert <template>), never innerHTML
import { registerProp } from './plugins.js'

// graphemes (a compound emoji is one step); one code unit per char below U+0300, much faster than the segmenter
let seg
const graphemes = s => !/[^\x20-˿]/.test(s) ? s.split('')
  : (seg ||= typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null)
  ? Array.from(seg.segment(s), x => x.segment) : Array.from(s)

// the steps of some nodes: a step is a list of parts (strings, nodes). Text splits by d ('' = graphemes), an element is
// one step, a <br> sticks to the step before. keep: spaces stay (as no-break spaces), else runs of them are one
function steps(nodes, d, keep) {
  const out = []
  for (const n of nodes) {
    if (n.nodeType === 3) {
      let s = n.data
      s = keep ? s.replace(/ /g, '\u00a0') : s.replace(/\s+/g, ' ')
      for (const x of d ? s.split(d) : graphemes(s)) out.push([x])
    } else if (n.nodeType === 1) n.tagName === 'BR' && out.length ? out[out.length - 1].push(n) : out.push([n])
  }
  return out
}
const nodesOf = (v, html) => {
  if (!html) return [document.createTextNode(v)]
  const t = document.createElement('template')
  t.innerHTML = v
  return [...t.content.childNodes]
}
const text = parts => parts.map(x => typeof x === 'string' ? x : x.textContent).join('')
// the parts of some steps joined by d, empty steps left out (the reference leaves a d at either end: not followed)
const join = (list, d) => list.filter(s => s.some(x => x !== '')).flatMap((s, j) => j && d ? [d, ...s] : s)
// parts written: one string when all are text (one write), else a fragment with the nodes cloned
const put = parts => {
  let s = '', f
  for (const x of parts) {
    if (typeof x === 'string') { s += x; continue }
    f ||= document.createDocumentFragment()
    s && f.append(s); s = ''
    f.append(x.cloneNode(true))
  }
  return f ? (s && f.append(s), f) : s
}

// the element made ready: its children kept for revert, aria-label = final text, the copy in an aria-hidden span
// (an SVG <text> gets its text written straight, as text)
let hid
const ours = new WeakSet()
// aria 'none': no label, no span, written straight into the element (as the reference does)
function stage(t, final, aria) {
  const kids = [...t.childNodes], label = t.getAttribute('aria-label'), svg = t instanceof SVGElement, bare = aria === 'none'
  // the span cloned from one made once (cheaper than making and setting each)
  if (!hid) { hid = document.createElement('span'); hid.setAttribute('aria-hidden', 'true') }
  const box = svg || bare ? t : hid.cloneNode()
  box !== t && ours.add(box)
  bare || t.setAttribute('aria-label', final)
  // src: what the old text is made of; after another text tween, what its span shows
  const src = kids.length === 1 && ours.has(kids[0]) ? [...kids[0].childNodes] : kids
  return {
    box, svg, kids, src, live: 0,
    // (until the first change the element keeps its own children: the old text is what it shows)
    show(f) { this.live = 1; svg ? t.textContent = typeof f === 'string' ? f : f.textContent : typeof f === 'string' ? box.textContent = f : box.replaceChildren(f); box !== t && box.parentNode !== t && t.replaceChildren(box) },
    revert() { t.replaceChildren(...kids); bare || (label == null ? t.removeAttribute('aria-label') : t.setAttribute('aria-label', label)) }
  }
}

// diff: an unchanged run sticks to the next changed step (the run at the end is a step of its own), so only changes count
function diff(a, b, d) {
  const A = [], B = [], n = Math.max(a.length, b.length)
  let run = []
  const glue = (r, s) => r.length ? [...join(r, d), ...(s && s.length && d ? [d] : []), ...(s || [])] : s || []
  for (let k = 0; k < n; k++) {
    const x = a[k], y = b[k]
    if (x && y && text(x) === text(y) && x.every(p => typeof p === 'string') && y.every(p => typeof p === 'string')) { run.push(x); continue }
    A.push(glue(run, x)); B.push(glue(run, y)); run = []
  }
  if (run.length) { const r = join(run, d); A.push(r); B.push(r) }
  return [A, B]
}

const delim = (by = 'char') => by === 'char' ? '' : by === 'word' ? ' ' : by
// the new part (a: done) and the old or scrambled one (b: pending), false when absent; on: each in a span with its class;
// r: the pending part first
// same: the output is the old text untouched (nothing written before the first change)
function paint(st, c, on, a, b, r, d, same) {
  if (same && !on && !st.live) return
  const list = (r ? [b, a] : [a, b]).filter(Boolean)
  if (!on) return st.show(put(join(list, d)))
  const f = document.createDocumentFragment()
  // a part without a class stays plain, like the reference
  for (const x of list) {
    const cls = x === a ? c.done : c.pending, s = cls ? document.createElement('span') : f
    if (cls) { s.className = cls; f.append(s) }
    s.append(put(x))
  }
  st.show(f)
}

registerProp('write', (t, v, tw, i) => {
  if (typeof v === 'function') v = v(i, t, tw._targets)
  const o = typeof v === 'object' ? v : { value: v }, d = delim(o.by)
  const keep = o.spaces === 'keep', c = o.classes || {}
  const fresh = nodesOf(String(o.value), o.html), final = text(fresh.map(n => n.textContent)).replace(keep ? /$^/ : /\s+/g, ' ')
  const st = stage(t, final, o.aria)
  let B = steps(fresh, d, keep), A = steps(st.src.map(n => n.cloneNode(true)), d, keep)
  if (o.diff) [B, A] = diff(B, A, d)
  const max = Math.max(A.length, B.length)
  // pad: a shorter new text is filled up to the old one's steps (with no-break spaces, or that char)
  if (o.pad) while (B.length < A.length) B.push([o.pad === true ? '\u00a0' : o.pad])
  // rate: the duration from the steps, perChar seconds each, at most max
  // (with lag: each target's duration, the whole one from it)
  if (o.rate) {
    const r = Math.min(Math.round(o.rate.perChar * max * 1e6) / 1e6, o.rate.max ?? Infinity)
    if (tw._each != null) { tw._each = r; tw._dur = Math.max(0, ...tw._offsets) + r } else tw._dur = r
  }
  let last
  return {
    // one key for write and scramble: a later text tween on the element takes over
    t, k: 'text', i,
    render(e) {
      const E = e < 0 ? 0 : e > 1 ? 1 : e, r = o.reverse, on = e > 0 && (c.done || c.pending)
      // the split point: steps done from the start, or (reverse) steps still old from the start
      const j = Math.round((r ? 1 - E : E) * max), key = j + '' + !!on
      if (key === last) return
      last = key
      // reverse: the new text comes in from the end. Written: head then tail; the new part is done, the old pending
      const head = join((r ? A : B).slice(0, j), d), tail = join((r ? B : A).slice(j), d)
      paint(st, c, on, (r ? j < max : j > 0) && (r ? tail : head), (r ? j > 0 : j < max) && (r ? head : tail), r, d, j === (r ? max : 0))
    },
    revert() { st.revert() }
  }
})

// ---- scramble: the new text revealed from the start (reverse: the end), the rest random chars from a set; the length
// goes from the old text's to the new one's on an out-curve (cubic), like the reference. hold: seconds only scrambling;
// flicker: the random chars change every 0.05 / flicker s
const SETS = { upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', lower: 'abcdefghijklmnopqrstuvwxyz', digits: '0123456789' }
SETS.mixed = SETS.upper + SETS.lower
// a set's chars, split once
const split = {}, chars = c => split[c] ||= graphemes(SETS[c] || c)

registerProp('scramble', (t, v, tw, i) => {
  if (typeof v === 'function') v = v(i, t, tw._targets)
  const o = v && typeof v === 'object' ? v : { value: v }, d = delim(o.by), c = o.classes || {}, on = c.done || c.pending
  const was = t.textContent.replace(/\s+/g, ' ').trim(), to = o.value === true || o.value == null ? was : String(o.value).replace(/\s+/g, ' ')
  const st = stage(t, to, o.aria), cut = x => d ? x.split(d) : graphemes(x), A = cut(was), B = cut(to)
  const set = chars(o.chars || 'upper'), hold = o.hold || 0, fl = o.flicker ?? 1, r = o.reverse
  const pick = () => set[Math.random() * set.length | 0]
  let slot, rnd, last
  return {
    t, k: 'text', i,
    // hold and flicker in seconds of one target's time (p, not eased); the easing shapes the reveal after the hold
    render(e, p) {
      const D = tw._each ?? tw._dur, x = D > hold ? (p * D - hold) / (D - hold) : p < 1 ? -1 : 1
      const q = x > 0 ? Math.min(1, Math.max(0, tw._ease(Math.min(1, x)))) : x, n = q > 0 ? Math.round(q * B.length) : 0
      const L = o.growLength === false ? B.length : Math.round(A.length + (B.length - A.length) * (q > 0 ? 1 - (1 - q) ** 3 : 0))
      const s = Math.floor(p * D * 20 * fl), still = !(p > 0) || !x, key = `${n},${L},${s},${still}`
      if (key === last) return
      last = key
      // one random string per slot, cut to the length (a word scrambles to a word as long)
      if (s !== slot || !rnd) {
        slot = s; rnd = []
        for (let k = 0, m = Math.max(A.length, B.length); k < m; k++) rnd.push(d ? graphemes(B[k] || A[k]).map(pick).join('') : pick())
      }
      // at the start (or the instant the hold ends) the old text itself
      const rest = (still ? A.slice(0, L) : r ? rnd.slice(0, L - n) : rnd.slice(n, L)).join(d)
      paint(st, c, on, n > 0 && [(r ? B.slice(B.length - n) : B.slice(0, n)).join(d)], L > n && [rest], r, d, still && L === A.length)
    },
    revert() { st.revert() }
  }
})
