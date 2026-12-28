import { test, ok, eq } from './assert.js'
import { loadRef } from './ref.js'
import { split } from '/src/split.js'
import { engine, scope, tweenFrom } from '/src/index.js'
import { frame } from './ref.js'

// the same html split by mugitu and by the reference: the same DOM, the same pieces
export async function sameSplit(stage, html, type, vars = {}, refVars = vars, css = '') {
  const { SplitText } = await loadRef()
  stage.innerHTML = `<style>${css}</style><p class="m">${html}</p><p class="r">${html}</p>`
  const a = stage.querySelector('.m'), b = stage.querySelector('.r')
  const m = split(a, type, vars), r = SplitText.create(b, { type, ...refVars })
  const copy = { chars: [...m.chars], words: [...m.words], lines: [...m.lines], masks: [...m.masks] } // revert empties the arrays
  try {
    eq(a.innerHTML, b.innerHTML)
    for (const at of ['aria-label', 'aria-hidden', 'style']) eq(a.getAttribute(at), b.getAttribute(at))
    for (const k of ['chars', 'words', 'lines']) eq(JSON.stringify(m[k].map(e => e.textContent)), JSON.stringify(r[k].map(e => e.textContent)))
  } finally { m.revert(); r.revert() }
  return copy
}

const TYPES = ['chars', 'words', 'chars,words']

test('split: chars and words on plain text', async stage => {
  for (const t of TYPES) for (const h of ['Hola mundo', '¡Hola, mundo!', 'a-b—c']) await sameSplit(stage, h, t)
})

test('split: repeated and edge spaces, tabs, new lines and non-breaking spaces', async stage => {
  for (const t of TYPES) for (const h of ['  dos   espacios  ', 'a\n\tb', 'a&nbsp;b c']) await sameSplit(stage, h, t)
})

test('split: <br> stays a line break', async stage => {
  for (const t of TYPES) await sameSplit(stage, 'a<br>b', t)
})

test('split: compound emoji and combining accents are one char each', async stage => {
  for (const t of TYPES) await sameSplit(stage, '👩‍👩‍👧 é', t)
  stage.innerHTML = '<p>👩‍👩‍👧 é 🇦🇷</p>'
  const s = split(stage.firstChild, 'chars')
  eq(s.chars.length, 3)
  s.revert()
})

test('split: empty element and no match give empty arrays', async stage => {
  for (const t of TYPES) await sameSplit(stage, '', t)
  const s = split('.none', 'chars')
  eq(s.chars.length + s.words.length + s.lines.length, 0)
  s.revert()
})

test('split: <em> and <a> inside are kept', async stage => {
  for (const t of TYPES) await sameSplit(stage, 'Hola <em>gran</em> mundo <a href="#x">ir</a>', t)
})

test('split: a word ends at the edge of an inner element, like the reference', async stage => {
  for (const t of TYPES) {
    const m = await sameSplit(stage, 'mu<b>ndo</b> feliz a <em>b c</em>d', t)
    if (t !== 'chars') eq(JSON.stringify(m.words.map(w => w.textContent)), '["mu","ndo","feliz","a","b","c","d"]')
  }
})

test('split: attributes of inner elements are kept, empty ones too', async stage => {
  for (const t of TYPES) await sameSplit(stage, '<a href="#x" class="k" style="color:red">ir</a> ya <span> </span>x<i></i>y', t)
})

const BOX = 'p{width:120px;font:16px/20px Arial;margin:0}'
const LINES = ['lines', 'lines,words', 'lines,chars', 'lines,words,chars']

test('split: lines of a wrapped paragraph', async stage => {
  for (const t of LINES) for (const h of ['uno dos tres cuatro cinco seis', ' uno  dos ', '¡Hola, mundo! otra vez aquí'])
    await sameSplit(stage, h, t, {}, {}, BOX)
})

test('split: an <em> that spans two lines is cut in both', async stage => {
  for (const t of LINES) await sameSplit(stage, 'uno <em class="k">dos tres cuatro</em> cinco', t, {}, {}, BOX)
})

test('split: <br> breaks a line and goes away', async stage => {
  for (const t of LINES) await sameSplit(stage, 'uno<br>dos tres', t, {}, {}, BOX)
})

test('split: a raised or bigger word does not start a line of its own', async stage => {
  for (const t of LINES) await sameSplit(stage, 'x<sup>2</sup> y z uno dos tres', t, {}, {}, BOX)
  // a bigger word: the reference also leaves an empty copy of the <span> before it (not copied, it shows nothing):
  // the same lines and the same height
  const { SplitText } = await loadRef()
  for (const t of LINES) {
    stage.innerHTML = `<style>${BOX}</style><p>aa <span style="font-size:32px">BIG</span> cc dd ee</p><p>aa <span style="font-size:32px">BIG</span> cc dd ee</p>`
    const [a, b] = stage.querySelectorAll('p'), m = split(a, t), r = SplitText.create(b, { type: t })
    eq(JSON.stringify(m.lines.map(e => e.textContent)), JSON.stringify(r.lines.map(e => e.textContent)))
    eq(a.offsetHeight, b.offsetHeight)
    m.revert(); r.revert()
  }
})

test('split: repeated <br> keep the blank lines, like the reference', async stage => {
  for (const t of LINES) for (const h of ['uno<br><br>dos', 'uno<br><br><br>dos', '<br>uno dos', 'uno <em>dos<br>tres</em>', 'uno <em>dos<br><br>tres</em>'])
    await sameSplit(stage, h, t, {}, {}, BOX)
})

test('split: a line keeps the element\'s own text-align, like the reference', async stage => {
  for (const align of ['center', 'right', 'justify'])
    for (const t of LINES) await sameSplit(stage, 'uno dos tres cuatro cinco seis', t, {}, {}, BOX + `p{text-align:${align}}`)
})

test('split: lines read layout in one pass, with no write between reads', stage => {
  stage.innerHTML = `<style>${BOX}</style><p>uno dos tres cuatro cinco seis</p><p>siete ocho nueve diez once doce</p>`
  const mo = new MutationObserver(() => {}); mo.observe(stage, { childList: true, subtree: true, attributes: true, characterData: true })
  const d = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetTop')
  let started = false, bad = 0, reads = 0
  Object.defineProperty(HTMLElement.prototype, 'offsetTop', { configurable: true, get() {
    const writes = mo.takeRecords().length
    if (started && writes) bad++
    started = true; reads++
    return d.get.call(this)
  } })
  let s
  try { s = split(stage.querySelectorAll('p'), 'lines') } finally { Object.defineProperty(HTMLElement.prototype, 'offsetTop', d); mo.disconnect() }
  ok(reads > 0, 'measured')
  eq(bad, 0)
  ok(s.lines.length >= 4, `${s.lines.length} lines`)
  s.revert()
})

const HTML = 'uno dos <em>tres</em> cuatro'

test('split: mask lines, words and chars', async stage => {
  for (const [t, mask] of [['lines', 'lines'], ['lines,words', 'words'], ['chars', 'chars'], ['words', 'lines'], ['lines,words,chars', 'chars']]) {
    const m = await sameSplit(stage, HTML, t, { mask }, { mask }, BOX)
    if (t.includes(mask.slice(0, -1))) ok(m.masks.length > 0, `${t} ${mask}`)
  }
})

test('split: classes with ++, per element, and on masks', async stage => {
  const c = { line: 'l l-++', word: 'w++', char: 'c' }, rc = { linesClass: c.line, wordsClass: c.word, charsClass: c.char }
  await sameSplit(stage, HTML, 'lines,words,chars', { classes: c }, rc, BOX)
  await sameSplit(stage, HTML, 'lines,words', { classes: c, mask: 'lines' }, { ...rc, mask: 'lines' }, BOX)
  // per element: the index starts again in each one
  const { SplitText } = await loadRef()
  stage.innerHTML = `<style>${BOX}</style><div class="m"><p>uno dos</p><p>tres</p></div><div class="r"><p>uno dos</p><p>tres</p></div>`
  const s = split('.m p', 'words', { classes: { word: 'w++' } }), r = SplitText.create('.r p', { type: 'words', wordsClass: 'w++' })
  eq(stage.querySelector('.m').innerHTML, stage.querySelector('.r').innerHTML)
  s.revert(); r.revert()
})

test('split: aria auto, hidden and none', async stage => {
  for (const aria of ['auto', 'hidden', 'none']) for (const t of ['words', 'lines,words', 'chars']) await sameSplit(stage, HTML, t, { aria }, { aria }, BOX)
  await sameSplit(stage, HTML, 'lines,words', { aria: 'none', mask: 'lines' }, { aria: 'none', mask: 'lines' }, BOX)
})

test('split: revert gives back aria attributes the element had', stage => {
  stage.innerHTML = '<p aria-label="mine" aria-hidden="false">a b</p>'
  const p = stage.firstChild, before = p.outerHTML
  for (const aria of ['auto', 'hidden', 'none']) { split(p, 'words', { aria }).revert(); eq(p.outerHTML, before) }
})

const ticks = n => { for (let i = 0; i < n; i++) engine.tick(1 / 60) }

test('split: revert gives back the original HTML and attributes, and empties the arrays', stage => {
  stage.innerHTML = '<p class="x" style="color:red" aria-hidden="false">uno <em>dos</em> tres</p>'
  const p = stage.firstChild, before = p.outerHTML
  const s = split(p, 'lines,words,chars', { mask: 'lines', classes: { word: 'w++' } })
  s.revert()
  eq(p.outerHTML, before)
  eq(s.chars.length + s.words.length + s.lines.length + s.masks.length, 0)
})

test('split: a second revert leaves alone what was written after the first', stage => {
  stage.innerHTML = '<p>uno dos</p>'
  const p = stage.firstChild, s = split(p, 'words')
  s.revert()
  p.textContent = 'nuevo'
  s.revert()
  eq(p.innerHTML, 'nuevo')
})

test('split: scope().revert() undoes a split made inside', stage => {
  stage.innerHTML = '<p>uno dos</p>'
  const p = stage.firstChild, before = p.outerHTML
  const sc = scope(() => split(p, 'words'))
  ok(p.innerHTML !== 'uno dos')
  sc.revert()
  eq(p.outerHTML, before)
})

test('split: splitting twice without revert splits the original text', stage => {
  stage.innerHTML = '<p>uno <em>dos</em></p>'
  const p = stage.firstChild, before = p.outerHTML
  const a = split(p, 'chars'), b = split(p, 'words')
  eq(JSON.stringify(b.words.map(w => w.innerHTML)), '["uno","dos"]')
  eq(a.chars.length, 0) // the first one was reverted, like the reference
  b.revert()
  eq(p.outerHTML, before)
})

test('split: autoSplit splits again 0.2 s after the width changes and reverts what on.split returned', async stage => {
  const { SplitText } = await loadRef()
  stage.innerHTML = `<style>${BOX}</style><p style="width:200px">uno dos tres cuatro cinco seis siete</p>`
  const p = stage.querySelector('p')
  let splits = 0, reverts = 0, first = null
  const s = split(p, 'lines', { autoSplit: true, on: {
    split: self => { splits++; const tw = tweenFrom(self.lines, { y: 20, duration: 10 }); first ||= tw; return tw },
    revert: () => reverts++ } })
  const n0 = s.lines.length
  ticks(30)
  let reverted = 0
  const rv = first.revert.bind(first); first.revert = () => (reverted++, rv())
  await frame(); await frame() // the observer's first look (after the frame's layout): the width it starts from
  p.style.width = '120px'
  await frame(); await frame() // the observer sees it
  ticks(6) // 0.1 s: still waiting
  eq(splits, 1)
  ticks(9) // past 0.2 s
  eq(splits, 2); eq(reverts, 1)
  eq(reverted, 1) // what on.split returned was reverted
  ok(s.lines.length > n0, `${n0} → ${s.lines.length} lines`)
  // the same lines as the reference at the new width
  const q = p.cloneNode(true); stage.append(q); q.innerHTML = 'uno dos tres cuatro cinco seis siete'
  const r = SplitText.create(q, { type: 'lines' })
  eq(JSON.stringify(s.lines.map(l => l.textContent)), JSON.stringify(r.lines.map(l => l.textContent)))
  r.revert(); s.revert()
  eq(reverts, 2) // revert() calls on.revert too
})

test('split: autoSplit ignores a change in height only', async stage => {
  stage.innerHTML = `<style>${BOX}</style><p style="width:200px">uno dos tres cuatro cinco</p>`
  const p = stage.querySelector('p'), RO = window.ResizeObserver
  let splits = 0, seen = 0
  // count the observer's reports, so the test proves it did fire for the height
  window.ResizeObserver = class extends RO { constructor(f) { super((es, o) => { seen++; f(es, o) }) } }
  let s
  try { s = split(p, 'lines', { autoSplit: true, on: { split: () => { splits++ } } }) } finally { window.ResizeObserver = RO }
  await frame(); await frame()
  p.style.height = '200px'
  await frame(); await frame(); ticks(30)
  ok(seen >= 2, 'the observer reported the height change')
  eq(splits, 1)
  s.revert()
})

test('split: autoSplit splits again when a font loads', async stage => {
  stage.innerHTML = `<style>${BOX}</style><p style="width:200px">uno dos tres</p>`
  let splits = 0
  const s = split(stage.querySelector('p'), 'lines', { autoSplit: true, on: { split: () => { splits++ } } })
  const f = new FontFace('mugitu-test-' + Math.random().toString(36).slice(2), "local('Arial'), local('Liberation Sans'), local('DejaVu Sans')") // any font the machine has: Linux has no Arial
  document.fonts.add(f); await f.load()
  await frame(); await frame(); ticks(15)
  eq(splits, 2)
  s.revert(); document.fonts.delete(f)
})

test('split: revert reverts what on.split returned and stops autoSplit', async stage => {
  stage.innerHTML = `<style>${BOX}</style><p style="width:200px">uno dos tres cuatro cinco</p>`
  const p = stage.querySelector('p')
  let tw, splits = 0
  const s = split(p, 'words', { autoSplit: true, on: { split: self => { splits++; return tw = tweenFrom(self.words, { y: 20, duration: 10 }) } } })
  ticks(30)
  let reverted = 0
  const rv = tw.revert.bind(tw); tw.revert = () => (reverted++, rv())
  s.revert()
  eq(reverted, 1)
  p.style.width = '100px'
  await frame(); await frame(); ticks(15)
  eq(splits, 1)
})

const cssVar = (e, k) => e.style.getPropertyValue(k)

test('split: index puts --char-index, --word-index and --line-index on the pieces, counted per element, and totals on it', stage => {
  stage.innerHTML = `<style>${BOX}</style><p>uno dos tres cuatro cinco seis</p><p>ab cd</p>`
  const [a, b] = stage.querySelectorAll('p'), s = split([a, b], 'lines,words,chars', { index: true })
  const wa = s.words.filter(w => a.contains(w)), wb = s.words.filter(w => b.contains(w))
  eq(wa.map(w => cssVar(w, '--word-index')).join(), wa.map((_, i) => i).join())
  eq(wb.map(w => cssVar(w, '--word-index')).join(), '0,1')
  eq(s.chars.filter(c => b.contains(c)).map(c => cssVar(c, '--char-index')).join(), '0,1,2,3')
  const la = s.lines.filter(l => a.contains(l))
  ok(la.length > 1, 'wraps')
  eq(la.map(l => cssVar(l, '--line-index')).join(), la.map((_, i) => i).join())
  eq(cssVar(a, '--word-total'), String(wa.length)); eq(cssVar(b, '--char-total'), '4'); eq(cssVar(a, '--line-total'), String(la.length))
  s.revert()
  eq(a.getAttribute('style'), null)
})

test('split: lineBoxes false makes no line elements, and each word carries the line it sits on', stage => {
  const html = 'uno dos <em>tres cuatro</em> cinco seis siete'
  stage.innerHTML = `<style>${BOX}</style><p>${html}</p><p>${html}</p>`
  const [a, b] = stage.querySelectorAll('p')
  const boxed = split(a, 'lines,words'), flat = split(b, 'lines', { lineBoxes: false })
  const want = boxed.words.map(w => boxed.lines.findIndex(l => l.contains(w)))
  ok(Math.max(...want) > 0, 'wraps')
  eq(flat.lines.length, 0)
  eq(b.querySelectorAll('div[style*="display: block"]').length, 0)
  eq(flat.words.map(w => cssVar(w, '--line-index')).join(), want.join())
  eq(cssVar(b, '--line-total'), String(boxed.lines.length))
  eq(b.offsetHeight, a.offsetHeight)
  boxed.revert(); flat.revert()
  eq(b.innerHTML, html)
})
