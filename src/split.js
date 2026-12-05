import { toArray } from './targets.js'
import { track } from './engine.js'
import { wait } from './control.js'

// graphemes, so a compound emoji (👩‍👩‍👧) or an accent written apart (e + ◌́) is one char; made on first use, not at import.
// Below U+0300 (Latin, accents precomposed) one code unit is one char: split, much faster than the segmenter
let seg
const graphemes = s => !/[^\x20-\u02ff]/.test(s) ? s.split('')
  : (seg ||= typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null)
  ? Array.from(seg.segment(s), x => x.segment) : Array.from(s)

// 'w++' → 'w w1' (the reference keeps the bare name too); the index counts from 1 in each element
const named = (c, i) => c.includes('++') ? c.replace('++', '') + ' ' + c.replace('++', i) : c

// one piece, like the reference: a div kept in the line by inline-block (a line: block), hidden from screen readers (the text
// goes to aria-label). kind: char, word or line; o carries the options and the per-element counters. Each piece is a clone of
// one model per kind (no style parsed per piece); the model holds an empty class first so the attributes keep the reference's order.
const piece = (text, kind, o) => {
  const c = o.classes[kind], d = (o.t[kind] ||= model(kind, c, o.aria)).cloneNode()
  if (c) d.className = named(c, o.n[kind] = (o.n[kind] || 0) + 1)
  if (text != null) d.textContent = text
  return d
}
const model = (kind, c, aria) => {
  const d = document.createElement('div')
  if (c) d.className = ''
  if (aria !== 'none') d.setAttribute('aria-hidden', 'true')
  d.style.cssText = kind === 'line' ? 'position:relative;display:block;text-align:start' : 'position:relative;display:inline-block'
  return d
}

// a mask: a box like the piece, clipped, with the piece inside
function masked(p, o) {
  const m = document.createElement('div')
  if (p.className) m.className = p.className.split(' ').map(c => c + '-mask').join(' ')
  if (o.aria !== 'none') m.setAttribute('aria-hidden', 'true')
  m.style.cssText = p.style.cssText + 'overflow:clip;vertical-align:top'
  p.replaceWith(m)
  m.append(p)
  return m
}

// one element: each text node becomes words and/or chars in place; inner elements stay where they are (a word ends at their edge)
function splitEl(el, chars, words, inline, out) {
  for (const n of [...el.childNodes]) {
    if (n.nodeType === 1) {
      // with chars only, the reference makes inner elements inline-block too
      if (inline) n.style.display = 'inline-block'
      splitEl(n, chars, words, inline, out)
    } else if (n.nodeType === 3) {
      const f = document.createDocumentFragment()
      // any run of white space (non-breaking ones too) becomes one plain space between pieces
      for (const part of n.data.split(/([\s ]+)/)) {
        if (!part) continue
        if (/^[\s ]/.test(part)) { f.append(' '); continue }
        const w = words ? piece(chars ? null : part, 'word', out) : f
        if (words) { out.words.push(w); f.append(w) }
        if (chars) for (const g of graphemes(part)) { const c = piece(g, 'char', out); out.chars.push(c); w.append(c) }
      }
      n.replaceWith(f)
    }
  }
}

// group an element's words into lines by where they sit (top and height of each word, read before any write). Each leaf (word,
// space, empty element) goes to the line of the word before it; a word starts a line when it sits at or below the bottom of the
// current one (so a raised <sup> or a bigger word does not). An inner element cut by a line break is repeated in each line, like
// the reference. <br>, like the reference: inside an inner element it stays; at the top, the first of a run ends the line, the
// rest stay between the lines, and one with no line before it gives an empty line.
function makeLines(el, ws, boxes, out, o) {
  const at = new Map(ws.map((w, i) => [w, boxes[i]])), leaves = []
  const walk = (node, chain) => {
    for (const n of [...node.childNodes]) {
      if (at.has(n) || n.nodeType === 3 || (n.nodeType === 1 && !n.firstChild)) leaves.push([n, chain])
      else if (n.nodeType === 1) walk(n, chain.concat(n))
    }
  }
  walk(el, [])
  // empty the element in one go, so each leaf moves out of a detached tree (cheap) and not out of the page
  el.replaceChildren()
  const lines = [], kids = []
  let line = null, bottom = null, stack = []
  const open = () => { line = piece(null, 'line', o); lines.push(line); kids.push(line); stack = [] }
  for (const [n, chain] of leaves) {
    if (n.nodeName === 'BR' && !chain.length) {
      if (line) line = null
      else if (lines.length) kids.push(n)
      else { open(); line = null }
      continue
    }
    const b = at.get(n)
    if (!line) { open(); bottom = null }
    else if (b && bottom != null && b[0] >= bottom - 1) { open(); bottom = null }
    if (b && b[1] != null) bottom = bottom == null ? b[0] + b[1] : Math.max(bottom, b[0] + b[1])
    chain.forEach((a, i) => {
      if (stack[i] && stack[i][0] === a) return
      stack.length = i
      const c = a.cloneNode(false)
      ;(i ? stack[i - 1][1] : line).append(c)
      stack.push([a, c])
    })
    stack.length = chain.length
    ;(chain.length ? stack[chain.length - 1][1] : line).append(n)
  }
  el.append(...kids)
  out.lines.push(...lines)
}

// the split that holds each element: splitting it again undoes that one first, so the new one gets the original text (like the reference)
const current = new WeakMap()

export function split(target, type = 'chars,words', vars = {}) {
  const els = toArray(target), chars = type.includes('chars'), words = type.includes('words'), lines = type.includes('lines')
  const aria = vars.aria || 'auto', classes = vars.classes || {}, mask = vars.mask, on = vars.on || {}, A = ['aria-label', 'aria-hidden']
  for (const el of els) { const prev = current.get(el); prev && prev() }
  const saved = els.map(el => [el, el.innerHTML, A.map(a => el.getAttribute(a))])
  let ret = null, timer = null, ro = null
  const self = { chars: [], words: [], lines: [], masks: [], elements: els, revert: () => { stop(); live && undo(); live = false; for (const el of els) current.get(el) === take && current.delete(el) } }
  // a newer split of the same element undoes this one but keeps its revert live: calling it later puts back this split's
  // original, like the reference. After a revert, a second one leaves the element alone.
  let live = false
  const take = () => { stop(); undo() }
  // undo the pieces: what on.split returned, on.revert, then the element as it was
  const undo = () => {
    ret && ret.revert && ret.revert(); ret = null
    on.revert && on.revert(self)
    for (const [el, html, at] of saved) { el.innerHTML = html; A.forEach((a, i) => at[i] == null ? el.removeAttribute(a) : el.setAttribute(a, at[i])) }
    for (const k of ['chars', 'words', 'lines', 'masks']) self[k].length = 0
  }
  const run = () => {
    live = true
    // lines need words to measure: made anyway, and taken apart again if words were not asked for
    const per = els.map(el => {
      current.set(el, take)
      if (aria === 'auto') el.setAttribute('aria-label', el.textContent.trim())
      else if (aria === 'hidden') el.setAttribute('aria-hidden', 'true')
      const o = { chars: self.chars, words: [], aria, classes, n: {}, t: {} }
      splitEl(el, chars, words || lines, chars && !words && !lines, o)
      if (words) self.words.push(...o.words)
      return o
    })
    if (lines) {
      // every read first (one layout for all the elements), then the writes
      // the height only when the top changes (about once a line): a word at the previous one's top is on its line
      const tops = per.map(o => { let q; return o.words.map(w => { const t = w.offsetTop, b = [t, t === q ? null : w.offsetHeight]; q = t; return b }) })
      per.forEach((o, i) => {
        makeLines(els[i], o.words, tops[i], self, o)
        if (!words) for (const w of o.words) w.replaceWith(...w.childNodes)
      })
    }
    // mask: only for a kind that was split
    if (mask && type.includes(mask)) self.masks.push(...self[mask].map(p => masked(p, vars)))
    ret = on.split ? on.split(self) : null
  }
  // autoSplit: again 0.2 s after the last change of width (not height) or font load, like the reference
  const again = () => { timer && timer.kill(); timer = wait(0.2, () => { timer = null; undo(); run() }) }
  const stop = () => { timer && timer.kill(); ro && ro.disconnect(); ro && document.fonts && document.fonts.removeEventListener('loadingdone', again) }
  run()
  if (vars.autoSplit && typeof ResizeObserver !== 'undefined') {
    const w = new Map()
    ro = new ResizeObserver(es => { for (const e of es) { const x = e.contentRect.width; w.has(e.target) && w.get(e.target) !== x && again(); w.set(e.target, x) } })
    els.forEach(el => ro.observe(el))
    document.fonts && document.fonts.addEventListener('loadingdone', again)
  }
  track(self)
  return self
}
