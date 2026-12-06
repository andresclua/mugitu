import { test, ok, eq } from './assert.js'
import { loadRef } from './ref.js'
import { tweenTo, kill } from '/src/index.js'
import '/src/text.js'

const AT = [0, 0.05, 0.1, 0.25, 0.4, 0.5, 0.6, 0.75, 0.9, 0.95, 1]
// mugitu's animated copy (inside its aria-hidden span) against the reference's element, at the same progresses
const copy = el => el.firstElementChild && el.firstElementChild.getAttribute('aria-hidden') ? el.firstElementChild : el
async function same(stage, { from, write, ref, at = AT, html = false, refDur }) {
  const { gsap } = await loadRef()
  stage.innerHTML = `<div class="m">${from}</div><div class="r">${from}</div>`
  const m = stage.querySelector('.m'), r = stage.querySelector('.r')
  const a = tweenTo(m, { write, duration: 1, easing: 'linear' }), b = gsap.to(r, { text: ref, duration: 1, ease: 'none', paused: true })
  a.pause()
  for (const p of at) {
    a.progress = p; b.progress(p)
    const u = html ? copy(m).innerHTML : copy(m).textContent, v = html ? r.innerHTML : r.textContent
    eq(JSON.stringify([...u].map(c => c.charCodeAt(0) > 126 ? c.charCodeAt(0) : c).join('|')), JSON.stringify([...v].map(c => c.charCodeAt(0) > 126 ? c.charCodeAt(0) : c).join('|')), `at ${p}`)
  }
  if (refDur) eq(a.duration, b.duration(), 'duration')
  return { a, b, m, r }
}

test('write: char by char over the old text, like the reference', async stage => {
  await same(stage, { from: 'Hello world', write: 'Goodbye moon', ref: 'Goodbye moon' })
  await same(stage, { from: 'Hello world', write: 'Bye', ref: 'Bye' })
  await same(stage, { from: '', write: 'Goodbye moon', ref: 'Goodbye moon' })
})

test('write: by word and by a text of its own (the middle steps like the reference)', async stage => {
  await same(stage, { from: 'Hello big world', write: { value: 'Goodbye small moon', by: 'word' }, ref: { value: 'Goodbye small moon', delimiter: ' ' }, at: [0.25, 0.5] })
  await same(stage, { from: 'a-b-c', write: { value: 'x-y', by: '-' }, ref: { value: 'x-y', delimiter: '-' }, at: [0.25, 0.5] })
})

test('write: by word ends on the value itself, no delimiter left at either end', async stage => {
  stage.innerHTML = `<div class="m">a-b-c</div>`
  const m = stage.querySelector('.m'), a = tweenTo(m, { write: { value: 'x-y', by: '-' }, duration: 1 }); a.pause()
  a.progress = 0; eq(copy(m).textContent, 'a-b-c'); a.progress = 1; eq(copy(m).textContent, 'x-y')
})

test('write: pad, spaces, reverse and diff, like the reference', async stage => {
  await same(stage, { from: 'Hello world', write: { value: 'Bye', pad: true }, ref: { value: 'Bye', padSpace: true } })
  await same(stage, { from: 'Hello world', write: { value: 'Bye', pad: '·' }, ref: { value: 'Bye', padSpace: true, fillChar: '·' } })
  await same(stage, { from: 'a', write: { value: 'a  b   c', spaces: 'keep' }, ref: { value: 'a  b   c', preserveSpaces: true }, html: true })
  await same(stage, { from: 'a', write: 'a  b   c', ref: 'a  b   c', html: true })
  await same(stage, { from: 'Hello world', write: { value: 'Goodbye moon', reverse: true }, ref: { value: 'Goodbye moon', rtl: true } })
  await same(stage, { from: 'Hello world', write: { value: 'Bye', reverse: true }, ref: { value: 'Bye', rtl: true } })
  for (const [x, y] of [['abcd', 'abcX'], ['abcd', 'Xbcd'], ['abcdef', 'abc'], ['abcd', 'abcdef'], ['Hello world', 'Hellx wxrld'], ['abcd', 'wxyz']])
    await same(stage, { from: x, write: { value: y, diff: true }, ref: { value: y, type: 'diff' } })
})

test('write: classes on the done and pending parts, like the reference', stage =>
  same(stage, { from: 'Hello world', write: { value: 'Bye', classes: { done: 'n', pending: 'o' } }, ref: { value: 'Bye', newClass: 'n', oldClass: 'o' }, html: true, at: [0, 0.01, 0.25, 0.5, 0.96, 1] }))

test('write: rate gives the duration, like the reference speed', async stage => {
  for (const [s, mx] of [[1], [5], [20], [1, 2]]) {
    const v = 'Goodbye moon' + (mx ? ' xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx' : '')
    await same(stage, { from: 'Hello world', write: { value: v, rate: { perChar: 0.05 / s, max: mx } }, ref: { value: v, speed: s, maxDuration: mx }, at: [0], refDur: true })
  }
})

test('write: a compound emoji or a flag is one step', stage =>
  same(stage, { from: 'ab', write: 'x👩‍👩‍👧🇪🇸y', ref: 'x👩‍👩‍👧🇪🇸y' }))

test('write: text with < & and <script> is written as text', stage => {
  stage.innerHTML = `<div class="m">x</div>`
  const m = stage.querySelector('.m'), a = tweenTo(m, { write: 'a < b & <script>window.__x = 1</script><i>c</i>', duration: 1 }); a.pause(); a.progress = 1
  eq(copy(m).textContent, 'a < b & <script>window.__x = 1</script><i>c</i>')
  ok(!m.querySelector('script, i') && !window.__x, 'no elements made')
})

test('write: aria-label holds the final text, the copy is aria-hidden; revert and kill(el) put things back', stage => {
  stage.innerHTML = `<div class="m" aria-label="old">Hello <b>world</b></div>`
  const m = stage.querySelector('.m'), before = m.innerHTML
  const a = tweenTo(m, { write: 'Goodbye  moon', duration: 1 }); a.pause(); a.progress = 0.5
  eq(m.getAttribute('aria-label'), 'Goodbye moon')
  eq(m.children.length, 1); eq(m.firstElementChild.getAttribute('aria-hidden'), 'true')
  kill(m); ok(m.innerHTML !== before, 'kill leaves it where it is')
  a.revert(); eq(m.innerHTML, before); eq(m.getAttribute('aria-label'), 'old')
})

test('write: going back steps back to the old text', stage => {
  stage.innerHTML = `<div class="m">Hello</div>`
  const m = stage.querySelector('.m'), a = tweenTo(m, { write: 'Bye', duration: 1, easing: 'linear' }); a.pause()
  a.progress = 1; a.progress = 0.4; eq(copy(m).textContent, 'Byllo'); a.progress = 0; eq(copy(m).textContent, 'Hello')
})

// ---- HTML and SVG
test('write html: each element is one step, <br> sticks to the step before, like the reference', async stage => {
  for (const v of ['Hola <b>mundo</b><br>adiós', 'ab<b>cd</b>ef', 'ab<br>cd'])
    await same(stage, { from: 'Hi', write: { value: v, html: true }, ref: v, html: true })
})

test('write html: without html: true the same string is text', stage => {
  stage.innerHTML = `<div class="m">x</div>`
  const m = stage.querySelector('.m'), a = tweenTo(m, { write: 'Hola <b>mundo</b>', duration: 1 }); a.pause(); a.progress = 1
  eq(copy(m).textContent, 'Hola <b>mundo</b>'); ok(!m.querySelector('b'), 'no b')
})

test('write html: a <script> in it does not run', stage => {
  stage.innerHTML = `<div class="m">x</div>`
  const m = stage.querySelector('.m'), a = tweenTo(m, { write: { value: 'a<script>window.__s = 1</script>b', html: true }, duration: 1 }); a.pause(); a.progress = 1
  ok(!window.__s, 'did not run')
})

test('write on an SVG <text>: written as text, like the reference', async stage => {
  const { gsap } = await loadRef()
  stage.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="40"><text class="m" y="20">Hello world</text><text class="r" y="40">Hello world</text></svg>`
  const m = stage.querySelector('.m'), r = stage.querySelector('.r')
  const a = tweenTo(m, { write: 'Goodbye moon', duration: 1, easing: 'linear' }), b = gsap.to(r, { text: 'Goodbye moon', duration: 1, ease: 'none', paused: true })
  a.pause()
  for (const p of [0.25, 0.5, 1]) { a.progress = p; b.progress(p); eq(m.textContent, r.textContent, `at ${p}`); eq(m.children.length, r.children.length) }
  eq(m.getAttribute('aria-label'), 'Goodbye moon')
})

// ---- scramble: random chars, compared by shape (the revealed part, the length, the set the rest comes from)
async function shape(stage, { from, scramble, ref, T, at = [0, 0.05, 0.1, 0.25, 0.4, 0.5, 0.65, 0.8, 0.95, 1], hold = 0 }) {
  const { gsap } = await loadRef()
  stage.innerHTML = `<div class="m">${from}</div><div class="r">${from}</div>`
  const m = stage.querySelector('.m'), r = stage.querySelector('.r')
  const a = tweenTo(m, { scramble, duration: 1, easing: 'linear' }), b = gsap.to(r, { scrambleText: ref, duration: 1, ease: 'none', paused: true })
  a.pause()
  for (const p of at) {
    a.progress = p; b.progress(p)
    const u = copy(m).textContent, v = r.textContent, q = (p - hold) / (1 - hold), n = q > 0 ? Math.round(q * T.length) : 0
    eq(u.length, v.length, `length at ${p}`)
    ok(u.startsWith(T.slice(0, n)), `revealed at ${p}: ${u}`)
  }
  return m
}

test('scramble: the revealed part and the length, like the reference', async stage => {
  await shape(stage, { from: 'hello world foo', scramble: 'MUGITU', ref: 'MUGITU', T: 'MUGITU' })
  await shape(stage, { from: 'ab', scramble: 'MUGITUMUGITU', ref: 'MUGITUMUGITU', T: 'MUGITUMUGITU' })
  await shape(stage, { from: 'hello world foo', scramble: { value: 'MUGITU', growLength: false }, ref: { text: 'MUGITU', tweenLength: false }, T: 'MUGITU' })
})

test('scramble: hold scrambles only, then reveals, like the reference', stage =>
  shape(stage, { from: 'hello world foo', scramble: { value: 'MUGITU', hold: 0.5 }, ref: { text: 'MUGITU', revealDelay: 0.5 }, T: 'MUGITU', hold: 0.5, at: [0.1, 0.3, 0.55, 0.6, 0.75, 0.9, 1] }))

test('scramble: the rest comes from the chosen chars', async stage => {
  stage.innerHTML = `<div class="m">hello world</div>`
  const m = stage.querySelector('.m')
  for (const [chars, re] of [[undefined, /^[A-Z]*$/], ['upper', /^[A-Z]*$/], ['lower', /^[a-z]*$/], ['mixed', /^[A-Za-z]*$/], ['digits', /^[0-9]*$/], ['xyz', /^[xyz]*$/]]) {
    const a = tweenTo(m, { scramble: { value: 'MUGITU', chars }, duration: 1, easing: 'linear' }); a.pause(); a.progress = 0.1
    const u = copy(m).textContent; ok(u.length > 1 && re.test(u.slice(1)), `${chars}: ${u}`); a.revert()
  }
})

test('scramble: flicker sets how often the chars change', stage => {
  stage.innerHTML = `<div class="m">hello world</div>`
  const m = stage.querySelector('.m'), a = tweenTo(m, { scramble: { value: 'MUGITUMUGITU', flicker: 1 }, duration: 10, easing: 'linear' }); a.pause()
  const at = t => { a.time = t; return copy(m).textContent }
  eq(at(0.1), at(0.14)); ok(at(0.16) !== at(0.14), 'changed after 0.05 s')
  const b = tweenTo(m, { scramble: { value: 'MUGITUMUGITU', flicker: 0.1 }, duration: 10, easing: 'linear' }); b.pause()
  b.time = 0.1; const s = copy(m).textContent; b.time = 0.4; eq(copy(m).textContent, s)
})

test('scramble: reverse reveals from the end; by word reveals whole words', stage => {
  stage.innerHTML = `<div class="m">hello</div>`
  const m = stage.querySelector('.m'), a = tweenTo(m, { scramble: { value: 'MUGITU', reverse: true }, duration: 1, easing: 'linear' }); a.pause()
  a.progress = 0.5; ok(copy(m).textContent.endsWith('ITU'), copy(m).textContent); a.progress = 1; eq(copy(m).textContent, 'MUGITU')
  const b = tweenTo(m, { scramble: { value: 'xx yy zz', by: 'word' }, duration: 1, easing: 'linear' }); b.pause()
  b.progress = 0.5; ok(copy(m).textContent.startsWith('xx yy '), copy(m).textContent); b.progress = 1; eq(copy(m).textContent, 'xx yy zz')
})

test('scramble: true scrambles the text there now and ends on it', stage => {
  stage.innerHTML = `<div class="m">hello</div>`
  const m = stage.querySelector('.m'), a = tweenTo(m, { scramble: true, duration: 1, easing: 'linear' }); a.pause()
  a.progress = 0.5; eq(copy(m).textContent.length, 5); ok(copy(m).textContent.startsWith('hel'), copy(m).textContent)
  a.progress = 1; eq(copy(m).textContent, 'hello'); eq(m.getAttribute('aria-label'), 'hello')
})

test('scramble: a hold longer than the duration reveals nothing until the end, which is exact', stage => {
  stage.innerHTML = `<div class="m">hello</div>`
  const m = stage.querySelector('.m'), a = tweenTo(m, { scramble: { value: 'MUGITU', hold: 3 }, duration: 1, easing: 'linear' }); a.pause()
  a.progress = 0.99; ok(!copy(m).textContent.startsWith('MUGITU'), copy(m).textContent); a.progress = 1; eq(copy(m).textContent, 'MUGITU')
})

test('scramble: classes on the revealed and scrambled parts, like the reference', async stage => {
  const { gsap } = await loadRef()
  stage.innerHTML = `<div class="m">hello</div><div class="r">hello</div>`
  const m = stage.querySelector('.m'), r = stage.querySelector('.r')
  const a = tweenTo(m, { scramble: { value: 'MUGITU', classes: { done: 'n', pending: 'o' } }, duration: 1, easing: 'linear' }), b = gsap.to(r, { scrambleText: { text: 'MUGITU', newClass: 'n', oldClass: 'o' }, duration: 1, ease: 'none', paused: true })
  a.pause()
  for (const p of [0, 0.02, 0.5, 1]) {
    a.progress = p; b.progress(p)
    const sh = el => [...el.children].map(c => c.className + ':' + c.textContent.length).join(' ')
    eq(sh(copy(m)), sh(r), `at ${p}`)
  }
})

test('scramble: aria-label holds the final text; revert puts things back', stage => {
  stage.innerHTML = `<div class="m">hello</div>`
  const m = stage.querySelector('.m'), a = tweenTo(m, { scramble: 'MUGITU', duration: 1 }); a.pause(); a.progress = 0.5
  eq(m.getAttribute('aria-label'), 'MUGITU'); eq(m.firstElementChild.getAttribute('aria-hidden'), 'true')
  a.revert(); eq(m.innerHTML, 'hello'); ok(!m.hasAttribute('aria-label'), 'no label')
})

// ---- review fixes
test('write after write: the old text is the first one\'s text, like the reference', async stage => {
  const { gsap } = await loadRef()
  stage.innerHTML = `<div class="m">x</div><div class="r">x</div>`
  const m = stage.querySelector('.m'), r = stage.querySelector('.r')
  tweenTo(m, { write: 'Hello', duration: 1 }).progress = 1; gsap.to(r, { text: 'Hello', duration: 1 }).progress(1)
  const a = tweenTo(m, { write: 'Bye', duration: 1, easing: 'linear' }), b = gsap.to(r, { text: 'Bye', duration: 1, ease: 'none', paused: true })
  a.pause()
  for (const p of [0.2, 0.34, 0.5]) { a.progress = p; b.progress(p); eq(copy(m).textContent, r.textContent, `at ${p}`) }
})

// only 'x' scrambles: what is not x is revealed
const shown = el => copy(el).textContent.replace(/x+$/, '')
test('scramble: hold counts seconds and the easing shapes the reveal after it, like the reference', async stage => {
  const { gsap } = await loadRef()
  stage.innerHTML = `<div class="m">hello world foo</div><div class="r">hello world foo</div>`
  const m = stage.querySelector('.m'), r = stage.querySelector('.r'), T = 'MUGITUMUGITUMUGITUMUGITU'
  const a = tweenTo(m, { scramble: { value: T, hold: 0.5, chars: 'x' }, duration: 1, easing: 'out2' }), b = gsap.to(r, { scrambleText: { text: T, revealDelay: 0.5, chars: 'x' }, duration: 1, ease: 'power2.out', paused: true })
  a.pause()
  for (const p of [0.3, 0.4, 0.55, 0.6, 0.7, 0.85]) { a.progress = p; b.progress(p); eq(shown(m), r.textContent.replace(/x+$/, ''), `at ${p}`); eq(copy(m).textContent.length, r.textContent.length, `length at ${p}`) }
})

test('scramble with lag: hold and reveal count each target\'s own duration', stage => {
  stage.innerHTML = `<div>hello</div><div>hello</div><div>hello</div>`
  const els = [...stage.children], a = tweenTo(els, { scramble: { value: 'MUGITU', hold: 0.5, chars: 'x' }, duration: 1, lag: 0.5, easing: 'linear' }); a.pause()
  a.time = 0.6; eq(shown(els[0]), 'M')
})

test('write rate with lag: every target finishes', stage => {
  stage.innerHTML = Array.from({ length: 10 }, () => '<div>x</div>').join('')
  const els = [...stage.children], a = tweenTo(els, { write: { value: 'abcdefghij', rate: { perChar: 0.05 } }, lag: 0.2, easing: 'linear' }); a.pause()
  a.progress = 0.5; a.progress = 1
  ok(els.every(e => copy(e).textContent === 'abcdefghij'), els.map(e => copy(e).textContent).join(','))
  ok(Math.abs(a.duration - (9 * 0.2 + 0.5)) < 1e-6, String(a.duration))
})

test('scramble: the old text\'s edge spaces do not count, like the reference', stage =>
  shape(stage, { from: '\n   Hello   \n', scramble: 'MUGITU', ref: 'MUGITU', T: 'MUGITU', at: [0.01, 0.1, 0.3] }))

test('write then scramble on one element: the later one takes over', stage => {
  stage.innerHTML = `<div class="m">hello</div>`
  const m = stage.querySelector('.m'), a = tweenTo(m, { write: 'abcdef', duration: 10, easing: 'linear' }); a.progress = 0.5
  const b = tweenTo(m, { scramble: { value: 'MUGITU', chars: 'x' }, duration: 10, easing: 'linear' }); b.progress = 0.5
  const now = copy(m).textContent; a.progress = 0.9
  eq(copy(m).textContent, now); kill(m)
})

test('write classes with only done: the old part stays plain text, like the reference', stage =>
  same(stage, { from: 'Hello world', write: { value: 'Bye', classes: { done: 'n' } }, ref: { value: 'Bye', newClass: 'n' }, html: true, at: [0.25, 0.5] }))

// ---- parity: aria 'none', emoji words
test('aria: none writes straight into the element, like the reference, and revert puts it back', async stage => {
  const { gsap } = await loadRef()
  stage.innerHTML = `<div class="m">Hello world</div><div class="r">Hello world</div>`
  const m = stage.querySelector('.m'), r = stage.querySelector('.r')
  const a = tweenTo(m, { write: { value: 'Goodbye moon', aria: 'none' }, duration: 1, easing: 'linear' }), b = gsap.to(r, { text: 'Goodbye moon', duration: 1, ease: 'none', paused: true })
  a.pause()
  for (const p of [0.3, 0.6, 1]) { a.progress = p; b.progress(p); eq(m.innerHTML, r.innerHTML, `at ${p}`) }
  ok(!m.hasAttribute('aria-label'), 'no label')
  const s = tweenTo(m, { scramble: { value: 'MUGITU', aria: 'none' }, duration: 1 }); s.pause(); s.progress = 0.5
  ok(!m.querySelector('span') && !m.hasAttribute('aria-label'), m.outerHTML)
  s.revert(); a.revert(); eq(m.innerHTML, 'Hello world')
})

test('scramble by word: a word of emoji scrambles to as many chars as it has graphemes', stage => {
  stage.innerHTML = `<div class="m">ab cd</div>`
  const m = stage.querySelector('.m'), a = tweenTo(m, { scramble: { value: '👩‍👩‍👧x 🇪🇸🇪🇸', by: 'word', chars: 'x' }, duration: 1, easing: 'linear' }); a.pause()
  a.progress = 0.01; eq(copy(m).textContent, 'xx xx')
})
