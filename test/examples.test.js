import { test } from 'node:test'
import assert from 'node:assert/strict'
import { exampleMeta, indexDiff } from '../site/examples.mjs'

const md = fm => `---\n${fm}\n---\nbody`

test('examples: a good front matter gives its fields', () => {
  const { meta } = exampleMeta('pin.md', md('title: Steps\nlead: Hold still.\ncategory: Pin\norder: 2\ntags: Scroll, Sequence'))
  assert.deepEqual([meta.title, meta.category, meta.order], ['Steps', 'Pin', '2'])
})

test('examples: an unknown category stops the build with a clear message', () => {
  assert.throws(() => exampleMeta('bad.md', md('title: T\nlead: L\ncategory: Fancy\norder: 9')), /site\/examples\/bad\.md: category must be one of Expand, Pin, Reveal, Path, Horizontal, Text/)
})

test('examples: a missing category stops the build', () => {
  assert.throws(() => exampleMeta('bad.md', md('title: T\nlead: L\norder: 9')), /site\/examples\/bad\.md: no category/)
})

test('examples: the /examples index must list the same slugs and categories', () => {
  const ex = [{ slug: 'pin', category: 'Pin' }, { slug: 'text', category: 'Text' }]
  const card = (s, c) => `<a class="ex" href="/examples/scroll/${s}/" data-no-pagefold data-tags="scroll ${c}">`
  assert.deepEqual(indexDiff(ex, card('pin', 'pin') + card('text', 'text')), [])
  assert.deepEqual(indexDiff(ex, card('pin', 'pin') + card('txt', 'text')), ['missing text/text', 'extra txt/text'])
  assert.deepEqual(indexDiff(ex, card('pin', 'reveal') + card('text', 'text')), ['missing pin/pin', 'extra pin/reveal'])
})
