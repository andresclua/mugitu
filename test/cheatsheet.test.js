import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseCheatsheet, checkLinks, headingIds } from '../site/cheatsheet.mjs'

const MD = `# ignored title

## Tween | tween | cream | import { tweenTo } from 'mugitu'
- \`tweenTo('.box', { x: 200 })\` | to a value | functions
- \`{ lag: 0.1 }\` | one after another | lag

## Scroll | scroll | yellow | import 'mugitu/scroll'
- \`scroll: { attached: true }\` | scrubs with the scroll | attached-to-the-scroll
`

test('cheatsheet: parses modules and lines', () => {
  const g = parseCheatsheet(MD)
  assert.equal(g.length, 2)
  assert.deepEqual({ ...g[1], lines: undefined }, { name: 'Scroll', page: 'scroll', color: '#fff447', imp: "import 'mugitu/scroll'", lines: undefined })
  assert.deepEqual(g[0].lines[0], { code: "tweenTo('.box', { x: 200 })", note: 'to a value', anchor: 'functions' })
  assert.equal(g[0].color, '#f4f1e6')
})

test('cheatsheet: a module with no lines stops the build', () => {
  assert.throws(() => parseCheatsheet('## Pin | pin | yellow | import x\n\n## Snap | scroll | yellow | y\n- `a` | b | c\n'), /line 1: Pin has no lines/)
})

test('cheatsheet: a bad line names its number', () => {
  assert.throws(() => parseCheatsheet('## Pin | pin | yellow | x\n- `pin: true` | hold it\n'), /line 2: /)
  assert.throws(() => parseCheatsheet('## Pin | pin | pink | x\n- `a` | b | c\n'), /line 1: color/)
})

test('cheatsheet: links are checked against the docs headings', () => {
  const g = parseCheatsheet(MD)
  const ok = { tween: new Set(['functions', 'lag']), scroll: new Set(['attached-to-the-scroll']) }
  assert.deepEqual(checkLinks(g, ok), [])
  assert.deepEqual(checkLinks(g, { tween: new Set(['functions']) }), ['Tween: tween#lag does not exist', 'Scroll: page scroll does not exist'])
})

test('cheatsheet: heading ids match the docs build', () => {
  const ids = headingIds('# Title\n## Start and end\n### `scrollTo`\n')
  assert.ok(ids.has('start-and-end') && ids.has('scrollto'))
})

test('cheatsheet: front matter is not a heading', () => {
  const ids = headingIds('---\ntitle: Tween\ndescription: Moves things\n---\n## Options\n')
  assert.deepEqual([...ids], ['options'])
})
