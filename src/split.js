import { toArray } from './targets.js'
import { track } from './engine.js'

// graphemes, so a compound emoji (👩‍👩‍👧) or an accent written apart (e + ◌́) is one char; made on first use, not at import
let seg
const graphemes = s => (seg ||= typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null)
  ? Array.from(seg.segment(s), x => x.segment) : Array.from(s)

// one piece, like the reference: a div kept in the line by inline-block, hidden from screen readers (the text goes to aria-label)
const piece = text => {
  const d = document.createElement('div')
  d.setAttribute('aria-hidden', 'true')
  d.style.cssText = 'position:relative;display:inline-block'
  if (text != null) d.textContent = text
  return d
}

// one element: each text node becomes words and/or chars in place; inner elements stay where they are (a word ends at their edge)
function splitEl(el, chars, words, out) {
  for (const n of [...el.childNodes]) {
    if (n.nodeType === 1) {
      // with chars only, the reference makes inner elements inline-block too
      if (chars && !words) n.style.display = 'inline-block'
      splitEl(n, chars, words, out)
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

export function split(target, type = 'chars,words', vars = {}) {
  const els = toArray(target), chars = type.includes('chars'), words = type.includes('words')
  const saved = els.map(el => [el, el.innerHTML, el.getAttribute('aria-label')])
  const self = { chars: [], words: [], lines: [], masks: [], elements: els,
    revert() {
      for (const [el, html, label] of saved) { el.innerHTML = html; label == null ? el.removeAttribute('aria-label') : el.setAttribute('aria-label', label) }
    } }
  for (const el of els) {
    el.setAttribute('aria-label', el.textContent.trim())
    splitEl(el, chars, words, self)
  }
  track(self)
  return self
}
