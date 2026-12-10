// Live demos in the docs. In a page's markdown, consecutive fenced blocks tagged `html demo`, `css demo` and `js demo`
// (only js is required) become one demo: a panel with HTML / CSS / JS tabs, a Replay button and the demo running in an
// iframe. Each demo is its own document, /demos/<slug>/<n>.html, so its errors and its scroll stay inside it.
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { build } from 'esbuild'

const src = new URL('../src/', import.meta.url).pathname
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
// 'mugitu' → src/index.js; 'mugitu/scroll', 'mugitu/physics/launch' → src/scroll.js, src/launch.js
const local = { name: 'mugitu-src', setup: b => b.onResolve({ filter: /^mugitu(\/|$)/ }, a => ({ path: join(src, (a.path.split('/').slice(1).pop() || 'index') + '.js') })) }
const GROUP = /(?:^```(?:html|css|js) demo\n[\s\S]*?\n```[ \t]*\n(?:[ \t]*\n)*)+/gm
const ONE = /^```(html|css|js) demo\n([\s\S]*?)\n```/gm
const NAME = { html: 'HTML', css: 'CSS', js: 'JS' }

// layout 'example' (the /examples pages): the running demo first and large, its code below
export async function demos(markdown, slug, out, { layout } = {}) {
  const found = []
  const md = markdown.replace(GROUP, g => {
    const code = {}
    for (const [, k, c] of g.matchAll(ONE)) code[k] = c
    if (!code.js) throw new Error(`site/docs/${slug}.md: a demo without a js block`)
    found.push(code)
    const n = found.length, id = `d-${slug}-${n}`, keys = ['html', 'css', 'js'].filter(k => code[k])
    // one line of HTML, so marked passes it through untouched (newlines in the code as &#10;)
    const tabs = keys.map(k => `<button type="button" role="tab" id="${id}-${k}" aria-controls="${id}-${k}-p" aria-selected="${k === 'js'}" tabindex="${k === 'js' ? 0 : -1}">${NAME[k]}</button>`).join('')
    const panels = keys.map(k => `<pre role="tabpanel" id="${id}-${k}-p" aria-labelledby="${id}-${k}" tabindex="0"${k === 'js' ? '' : ' hidden'}><code>${esc(code[k]).replace(/\n/g, '&#10;')}</code></pre>`).join('')
    const ex = layout === 'example', frame = `<iframe title="Demo ${n}: the code ${ex ? 'below' : 'above'}, running"></iframe>`
    const bar = `<div class="demo-bar"><div role="tablist" aria-label="Demo code">${tabs}</div><button type="button" class="replay">Replay</button></div><div class="demo-code">${panels}</div>`
    return `<figure class="demo${ex ? ' example' : /mugitu\/devtools/.test(code.js) ? ' devtools' : /scroll-hint/.test(code.html || '') ? ' tall' : ''}" data-src="/demos/${slug}/${n}.html">${ex ? frame + bar : bar + frame}</figure>\n\n`
  })
  if (!found.length) return md
  await mkdir(join(out, 'demos', slug), { recursive: true })
  await Promise.all(found.map(async (code, i) => {
    const r = await build({ stdin: { contents: code.js, resolveDir: src, loader: 'js' }, bundle: true, minify: true, format: 'esm', write: false, plugins: [local], logLevel: 'silent' })
      .catch(e => { throw new Error(`site/docs/${slug}.md, demo ${i + 1}: ${e.message}`) })
    const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
    await writeFile(join(out, 'demos', slug, `${i + 1}.html`), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${slug} demo ${i + 1}</title>
<link rel="stylesheet" href="/demo-frame.css">${code.css ? `<style>${code.css}</style>` : ''}</head>
<body>${code.html || ''}<script type="module">${js}</script></body></html>
`)
  }))
  return md
}
