// front matter of site/examples/*.md, the /examples filter, and the redirects from the old example URLs
export const CATS = ['Expand', 'Pin', 'Reveal', 'Path', 'Horizontal', 'Text', 'Gesture', 'Drag', 'Split', 'SVG', 'Alter', 'Physics', 'Sequence', 'Follow']

export function exampleMeta(f, src) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n/)
  if (!m) throw new Error(`site/examples/${f}: no front matter`)
  const meta = Object.fromEntries(m[1].split('\n').map(l => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]))
  for (const k of ['title', 'lead', 'category', 'order', 'word']) if (!meta[k]) throw new Error(`site/examples/${f}: no ${k}`)
  if (!CATS.includes(meta.category)) throw new Error(`site/examples/${f}: category must be one of ${CATS.join(', ')}`)
  return { meta, body: src.slice(m[0].length) }
}

// a filter's key, for data-type, ?type= and data-tags: lowercase, spaces to dashes ('Text write' → 'text-write')
export const filterKey = name => name.trim().toLowerCase().replace(/\s+/g, '-')
// one name per key (the first one written wins), in reading order
export const filterNames = examples => ['All', ...[...new Map(examples.flatMap(e => e.tags).reverse().map(t => [filterKey(t), t])).values()]
  .sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }))]

export const matches = (e, name) => name === 'All' || [...e.tags, e.category].some(t => filterKey(t) === filterKey(name))

// Netlify _redirects: the scroll examples moved out of /examples/scroll/, the old physics pages were <name>.html
export const redirects = (examples, old) =>
  examples.filter(e => e.tags.includes('Scroll')).map(e => `/examples/scroll/${e.slug}/ /examples/${e.slug}/ 301\n/examples/scroll/${e.slug} /examples/${e.slug}/ 301\n`).join('') +
  old.map(([o, s]) => `/examples/${o}.html /examples/${s}/ 301\n`).join('')
