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
// a fragment of parts: strings as text, nodes cloned
const put = parts => {
  const f = document.createDocumentFragment()
  for (const x of parts) f.append(typeof x === 'string' ? x : x.cloneNode(true))
  return f
}

// the element made ready: its children kept for revert, aria-label = final text, the copy in an aria-hidden span
// (an SVG <text> gets its text written straight, as text)
function stage(t, final) {
  const kids = [...t.childNodes], label = t.getAttribute('aria-label'), svg = t instanceof SVGElement
  let box = t
  if (!svg) { box = document.createElement('span'); box.setAttribute('aria-hidden', 'true') }
  t.setAttribute('aria-label', final)
  return {
    box, svg, kids: kids.map(n => n.cloneNode(true)),
    show(f) { svg ? t.textContent = f.textContent : box.replaceChildren(f); box !== t && box.parentNode !== t && t.replaceChildren(box) },
    revert() { t.replaceChildren(...kids); label == null ? t.removeAttribute('aria-label') : t.setAttribute('aria-label', label) }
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
function paint(st, c, on, a, b, r, d) {
  const list = (r ? [b, a] : [a, b]).filter(Boolean)
  if (!on) return st.show(put(join(list, d)))
  const f = document.createDocumentFragment()
  for (const x of list) {
    const s = document.createElement('span')
    s.className = (x === a ? c.done : c.pending) || ''
    s.append(put(x)); f.append(s)
  }
  st.show(f)
}

registerProp('write', (t, v, tw, i) => {
  if (typeof v === 'function') v = v(i, t, tw._targets)
  const o = typeof v === 'object' ? v : { value: v }, d = delim(o.by)
  const keep = o.spaces === 'keep', c = o.classes || {}
  const fresh = nodesOf(String(o.value), o.html), final = text(fresh.map(n => n.textContent)).replace(keep ? /$^/ : /\s+/g, ' ')
  const st = stage(t, final)
  let B = steps(fresh, d, keep), A = steps(st.kids, d, keep)
  if (o.diff) [B, A] = diff(B, A, d)
  const max = Math.max(A.length, B.length)
  // pad: a shorter new text is filled up to the old one's steps (with no-break spaces, or that char)
  if (o.pad) while (B.length < A.length) B.push([o.pad === true ? '\u00a0' : o.pad])
  // rate: the duration from the steps, perChar seconds each, at most max
  if (o.rate) tw._dur = Math.min(Math.round(o.rate.perChar * max * 1e6) / 1e6, o.rate.max ?? Infinity)
  let last
  return {
    t, k: 'write', i,
    render(e) {
      const E = e < 0 ? 0 : e > 1 ? 1 : e, r = o.reverse, on = e > 0 && (c.done || c.pending)
      // the split point: steps done from the start, or (reverse) steps still old from the start
      const j = Math.round((r ? 1 - E : E) * max), key = j + '' + !!on
      if (key === last) return
      last = key
      // reverse: the new text comes in from the end. Written: head then tail; the new part is done, the old pending
      const head = join((r ? A : B).slice(0, j), d), tail = join((r ? B : A).slice(j), d)
      paint(st, c, on, (r ? j < max : j > 0) && (r ? tail : head), (r ? j > 0 : j < max) && (r ? head : tail), r, d)
    },
    revert() { st.revert() }
  }
})

// ---- scramble: the new text revealed from the start (reverse: the end), the rest random chars from a set; the length
// goes from the old text's to the new one's on an out-curve (cubic), like the reference. hold: seconds only scrambling;
// flicker: the random chars change every 0.05 / flicker s
const SETS = { upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', lower: 'abcdefghijklmnopqrstuvwxyz', digits: '0123456789' }
SETS.mixed = SETS.upper + SETS.lower

registerProp('scramble', (t, v, tw, i) => {
  if (typeof v === 'function') v = v(i, t, tw._targets)
  const o = v && typeof v === 'object' ? v : { value: v }, d = delim(o.by), c = o.classes || {}, on = c.done || c.pending
  const was = t.textContent.replace(/\s+/g, ' '), to = o.value === true || o.value == null ? was : String(o.value).replace(/\s+/g, ' ')
  const st = stage(t, to), cut = x => (d ? x.split(d) : graphemes(x)).map(u => [u]), A = cut(was), B = cut(to)
  const set = graphemes(SETS[o.chars || 'upper'] || o.chars), hold = o.hold || 0, fl = o.flicker ?? 1, r = o.reverse
  const pick = () => set[Math.random() * set.length | 0]
  let slot, rnd, last
  return {
    t, k: 'scramble', i,
    render(e) {
      const D = tw._dur, q = Math.min(1, D > hold ? (e * D - hold) / (D - hold) : e < 1 ? -1 : 1), n = q > 0 ? Math.round(q * B.length) : 0
      const L = o.growLength === false ? B.length : Math.round(A.length + (B.length - A.length) * (q > 0 ? 1 - (1 - q) ** 3 : 0))
      const s = Math.floor(e * D * 20 * fl), still = !(e > 0) || !q, key = [n, L, s, still] + ''
      if (key === last) return
      last = key
      // one random string per slot, cut to the length (a word scrambles to a word as long)
      if (s !== slot || !rnd) { slot = s; rnd = Array.from({ length: Math.max(A.length, B.length) }, (_, k) => [d ? (B[k] || A[k])[0].replace(/./gu, pick) : pick()]) }
      // at the start (or the instant the hold ends) the old text itself
      const rest = still ? A.slice(0, L) : r ? rnd.slice(0, L - n) : rnd.slice(n, L)
      paint(st, c, on, n > 0 && join(r ? B.slice(B.length - n) : B.slice(0, n), d), rest.length > 0 && join(rest, d), r, d)
    },
    revert() { st.revert() }
  }
})
