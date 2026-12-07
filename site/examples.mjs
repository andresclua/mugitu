// front matter of site/examples/*.md, and the check that the /examples index (built by build.py) lists the same ones
export const CATS = ['Expand', 'Pin', 'Reveal', 'Path', 'Horizontal', 'Text']

export function exampleMeta(f, src) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n/)
  if (!m) throw new Error(`site/examples/${f}: no front matter`)
  const meta = Object.fromEntries(m[1].split('\n').map(l => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]))
  for (const k of ['title', 'lead', 'category', 'order']) if (!meta[k]) throw new Error(`site/examples/${f}: no ${k}`)
  if (!CATS.includes(meta.category)) throw new Error(`site/examples/${f}: category must be one of ${CATS.join(', ')}`)
  return { meta, body: src.slice(m[0].length) }
}

// what the index has wrong, as 'missing slug/category' and 'extra slug/category'
export function indexDiff(examples, indexHtml) {
  const want = examples.map(e => `${e.slug}/${e.category.toLowerCase()}`)
  const have = [...indexHtml.matchAll(/href="\/examples\/scroll\/([a-z-]+)\/"[^>]*data-tags="scroll ([a-z]+)"/g)].map(m => `${m[1]}/${m[2]}`)
  return [...want.filter(w => !have.includes(w)).map(w => 'missing ' + w), ...have.filter(h => !want.includes(h)).map(h => 'extra ' + h)]
}
