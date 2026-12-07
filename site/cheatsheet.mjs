// site/cheatsheet.md → modules of one-line snippets, and the check that every line points at a real docs heading
import { marked } from 'marked'

export const slugify = s => s.toLowerCase().replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const COLORS = { yellow: '#fff447', magenta: '#ea5cd9', cream: '#f4f1e6' }

// the ids the docs build gives its h2 and h3
export const headingIds = md => new Set([...marked.parse(md.replace(/^---\n[\s\S]*?\n---\n/, '')).matchAll(/<h([23])>([\s\S]*?)<\/h\1>/g)].map(m => slugify(m[2])))

export function parseCheatsheet(md) {
  const groups = []
  let g = null
  const done = () => { if (g && !g.lines.length) throw new Error(`site/cheatsheet.md line ${g.at}: ${g.name} has no lines`) }
  md.split('\n').forEach((l, i) => {
    const n = i + 1
    if (l.startsWith('## ')) {
      done()
      const [name, page, color, imp] = l.slice(3).split(' | ').map(s => s.trim())
      if (!COLORS[color]) throw new Error(`site/cheatsheet.md line ${n}: color must be one of ${Object.keys(COLORS).join(', ')}`)
      if (!name || !page || !imp) throw new Error(`site/cheatsheet.md line ${n}: write "## Name | page | color | import"`)
      groups.push(g = { name, page, color: COLORS[color], imp, lines: [], at: n })
    } else if (l.startsWith('- ')) {
      const m = l.match(/^- `(.+)` \| (.+) \| ([a-z0-9-]+)$/)
      if (!m || !g) throw new Error(`site/cheatsheet.md line ${n}: write "- \`code\` | note | anchor" under a module`)
      g.lines.push({ code: m[1], note: m[2], anchor: m[3] })
    }
  })
  done()
  return groups.map(({ at, ...g }) => g)
}

export function checkLinks(groups, ids) {
  const errs = []
  for (const g of groups) {
    if (!ids[g.page]) { errs.push(`${g.name}: page ${g.page} does not exist`); continue }
    for (const l of g.lines) if (!ids[g.page].has(l.anchor)) errs.push(`${g.name}: ${g.page}#${l.anchor} does not exist`)
  }
  return errs
}
