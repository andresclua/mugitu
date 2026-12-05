import { toArray } from './targets.js'
import { track } from './engine.js'

// graphemes, so a compound emoji (👩‍👩‍👧) or an accent written apart (e + ◌́) is one char; made on first use, not at import
let seg
const graphemes = s => (seg ||= typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null)
  ? Array.from(seg.segment(s), x => x.segment) : Array.from(s)

// one piece, like the reference: a div kept in the line by inline-block (a line: block), hidden from screen readers (the text goes to aria-label)
const piece = (text, line) => {
  const d = document.createElement('div')
  d.setAttribute('aria-hidden', 'true')
  d.style.cssText = line ? 'position:relative;display:block;text-align:start' : 'position:relative;display:inline-block'
  if (text != null) d.textContent = text
  return d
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
        const w = words ? piece(chars ? null : part) : f
        if (words) { out.words.push(w); f.append(w) }
        if (chars) for (const g of graphemes(part)) { const c = piece(g); out.chars.push(c); w.append(c) }
      }
      n.replaceWith(f)
    }
  }
}

// group an element's words into lines by where they sit (tops, read before any write). Each leaf (word, space, empty element)
// goes to the line of the word before it; an inner element cut by a line break is repeated in each line, like the reference.
function makeLines(el, ws, tops, out) {
  const at = new Map(ws.map((w, i) => [w, tops[i]])), leaves = []
  const walk = (node, chain) => {
    for (const n of [...node.childNodes]) {
      if (at.has(n) || n.nodeType === 3 || (n.nodeType === 1 && !n.firstChild && n.tagName !== 'BR')) leaves.push([n, chain])
      else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n, chain.concat(n))
    }
  }
  walk(el, [])
  const lines = []
  let line = null, top = null, stack = []
  for (const [n, chain] of leaves) {
    const t = at.get(n)
    if (!line || (t != null && top != null && t > top + 1)) { line = piece(null, 1); lines.push(line); stack = [] }
    if (t != null) top = t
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
  el.replaceChildren(...lines)
  out.lines.push(...lines)
}

export function split(target, type = 'chars,words', vars = {}) {
  const els = toArray(target), chars = type.includes('chars'), words = type.includes('words'), lines = type.includes('lines')
  const saved = els.map(el => [el, el.innerHTML, el.getAttribute('aria-label')])
  const self = { chars: [], words: [], lines: [], masks: [], elements: els,
    revert() {
      for (const [el, html, label] of saved) { el.innerHTML = html; label == null ? el.removeAttribute('aria-label') : el.setAttribute('aria-label', label) }
    } }
  // lines need words to measure: made anyway, and taken apart again if words were not asked for
  const per = els.map(el => {
    el.setAttribute('aria-label', el.textContent.trim())
    const o = { chars: self.chars, words: [] }
    splitEl(el, chars, words || lines, chars && !words && !lines, o)
    if (words) self.words.push(...o.words)
    return o.words
  })
  if (lines) {
    // every read first (one layout for all the elements), then the writes
    const tops = per.map(ws => ws.map(w => w.offsetTop))
    per.forEach((ws, i) => {
      makeLines(els[i], ws, tops[i], self)
      if (!words) for (const w of ws) w.replaceWith(...w.childNodes)
    })
  }
  track(self)
  return self
}
