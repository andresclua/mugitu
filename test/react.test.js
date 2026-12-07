// mugitu/react with the real React: bundled with esbuild and run in headless Chrome (client), and rendered to a string in Node (server).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { existsSync } from 'node:fs'

const root = new URL('../', import.meta.url).pathname
const chrome = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

// two cards from one component, in StrictMode: each animates only its own title, unmount reverts everything
const CLIENT = `
import { createElement as h, StrictMode, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { tweenTo, engine } from './src/index.js'
import { useMugitu } from './src/react.js'
engine.manual = true
const log = []
function Card({ id, x }) {
  const root = useRef(null)
  const { wrap } = useMugitu(() => { log.push('run ' + id); tweenTo('.t', { x, duration: 1, easing: 'linear' }) }, { root, deps: [x] })
  window['spin' + id] = wrap(() => tweenTo('.t', { rotate: 90, duration: 1, easing: 'linear' }))
  return h('section', { ref: root, id }, h('h1', { className: 't' }, id))
}
let setX
function App({ show }) { const [x, sx] = useState(100); setX = sx; return show ? h('div', null, h(Card, { id: 'a', x }), h(Card, { id: 'b', x: x * 2 })) : null }
const r = createRoot(document.getElementById('app'))
const tr = id => document.querySelector('#' + id + ' .t').style.transform
window.out = {}
flushSync(() => r.render(h(StrictMode, null, h(App, { show: true }))))
engine.tick(0.5)
out.mounted = { a: tr('a'), b: tr('b'), log: log.join(',') }
spina(); engine.tick(0.5)
out.wrapped = tr('a')
flushSync(() => setX(300)); engine.tick(1)
out.depsChanged = { a: tr('a'), log: log.join(',') }
const ta = document.querySelector('#a .t')
flushSync(() => r.render(h(StrictMode, null, h(App, { show: false }))))
engine.tick(0.5)
out.unmounted = ta.style.transform
out.done = true
`

test('react: scoped to root, StrictMode, wrap, deps and unmount', { skip: !existsSync(chrome) && 'no Chrome' }, async () => {
  const { default: puppeteer } = await import('puppeteer-core')
  const js = (await build({ stdin: { contents: CLIENT, resolveDir: root }, bundle: true, format: 'iife', write: false, logLevel: 'error',
    define: { 'process.env.NODE_ENV': '"development"' } })).outputFiles[0].text
  const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] })
  try {
    const page = await browser.newPage()
    const errors = []
    page.on('console', m => m.type() === 'error' && errors.push(m.text()))
    page.on('pageerror', e => errors.push(e.message))
    await page.setContent('<div id="app"></div>')
    await page.addScriptTag({ content: js })
    const out = await page.waitForFunction(() => window.out?.done && window.out).then(h => h.jsonValue())
    assert.deepEqual(errors, [])
    // StrictMode mounts twice: the first run is reverted, the second plays
    assert.equal(out.mounted.log, 'run a,run b,run a,run b')
    assert.match(out.mounted.a, /translate(3d)?\(50px/)
    assert.match(out.mounted.b, /translate(3d)?\(100px/) // its own title, not a's
    assert.match(out.wrapped, /rotate\(45deg\)/)
    // new deps: the old tween is reverted (back to 0) and fn runs again from there
    assert.equal(out.depsChanged.log, 'run a,run b,run a,run b,run a,run b')
    assert.match(out.depsChanged.a, /translate(3d)?\(300px/)
    assert.equal(out.unmounted, '') // unmount reverts what the component made
  } finally { await browser.close() }
})

test('react: on the server it renders without warnings and does not run fn', async () => {
  const { createElement: h, useRef } = await import('react')
  const { renderToString } = await import('react-dom/server')
  const { useMugitu } = await import('../src/react.js')
  let ran = 0
  const errs = [], err = console.error
  console.error = (...a) => errs.push(a.join(' '))
  try {
    const html = renderToString(h(function C() { const root = useRef(null); useMugitu(() => ran++, { root }); return h('p', { ref: root }, 'hi') }))
    assert.equal(html, '<p>hi</p>')
  } finally { console.error = err }
  assert.equal(ran, 0); assert.deepEqual(errs, [])
})
