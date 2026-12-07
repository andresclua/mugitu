import { test } from 'node:test'
import assert from 'node:assert/strict'
import { exampleMeta, filterNames, filterKey, matches, redirects } from '../site/examples.mjs'

const md = fm => `---\n${fm}\n---\nbody`
const good = 'title: Steps\nlead: Hold still.\ncategory: Pin\norder: 2\nword: hold.\ntags: Scroll, Sequence'

test('examples: a good front matter gives its fields', () => {
  const { meta } = exampleMeta('pin.md', md(good))
  assert.deepEqual([meta.title, meta.category, meta.order, meta.word], ['Steps', 'Pin', '2', 'hold.'])
})

test('examples: an unknown category stops the build with a clear message', () => {
  assert.throws(() => exampleMeta('bad.md', md(good.replace('Pin', 'Fancy'))), /site\/examples\/bad\.md: category must be one of Expand, Pin, .*Physics/)
})

test('examples: a missing category or word stops the build', () => {
  assert.throws(() => exampleMeta('bad.md', md(good.replace('category: Pin\n', ''))), /site\/examples\/bad\.md: no category/)
  assert.throws(() => exampleMeta('x.md', md(good.replace('word: hold.\n', ''))), /site\/examples\/x\.md: no word/)
})

test('examples: the filter has All and every tag, sorted', () => {
  assert.deepEqual(filterNames([{ tags: ['Scroll', 'Pin'] }, { tags: ['Drag'] }, { tags: ['Pin'] }]), ['All', 'Drag', 'Pin', 'Scroll'])
})

test('examples: a card matches its tags and its category', () => {
  const e = { tags: ['Scroll'], category: 'Reveal' }
  assert.ok(matches(e, 'All') && matches(e, 'Scroll') && matches(e, 'Reveal'))
  assert.ok(!matches(e, 'Drag'))
})

test('examples: old URLs redirect to /examples/<slug>/', () => {
  const ex = [{ slug: 'pin', tags: ['Scroll'] }, { slug: 'slingshot', tags: ['Physics'] }]
  assert.equal(redirects(ex, [['slingshot', 'slingshot']]),
    '/examples/scroll/pin/ /examples/pin/ 301\n/examples/scroll/pin /examples/pin/ 301\n/examples/slingshot.html /examples/slingshot/ 301\n')
})

test('a tag of two words gets a key without spaces, and one name per key, in reading order', () => {
  assert.equal(filterKey('Text write'), 'text-write')
  assert.equal(filterKey('SVG'), 'svg')
  assert.deepEqual(filterNames([{ tags: ['Text write', 'SVG'] }, { tags: ['svg', 'Scroll'] }]), ['All', 'Scroll', 'SVG', 'Text write'])
})
