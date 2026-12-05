import { test, ok, eq } from './assert.js'
import { loadRef } from './ref.js'
import { split } from '/src/split.js'

// the same html split by mugitu and by the reference: the same DOM, the same pieces
export async function sameSplit(stage, html, type, vars = {}, refVars = vars, css = '') {
  const { SplitText } = await loadRef()
  stage.innerHTML = `<style>${css}</style><p class="m">${html}</p><p class="r">${html}</p>`
  const a = stage.querySelector('.m'), b = stage.querySelector('.r')
  const m = split(a, type, vars), r = SplitText.create(b, { type, ...refVars })
  try {
    eq(a.innerHTML, b.innerHTML)
    for (const at of ['aria-label', 'aria-hidden', 'style']) eq(a.getAttribute(at), b.getAttribute(at))
    for (const k of ['chars', 'words', 'lines']) eq(JSON.stringify(m[k].map(e => e.textContent)), JSON.stringify(r[k].map(e => e.textContent)))
  } finally { m.revert(); r.revert() }
  return m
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
