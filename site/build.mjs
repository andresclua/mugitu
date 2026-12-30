// builds the static site into _site/: the landing (site/landing) as is, /docs from site/docs/*.md, /tools from
// site/tools, a sitemap; fails on a broken internal link
import { readFile, writeFile, readdir, mkdir, rm, cp, stat } from 'node:fs/promises'
import { join, dirname, relative, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { marked } from 'marked'
import { build } from 'esbuild'
import { nav, footer } from './chrome.mjs'
import { demos } from './demo.mjs'
import { exampleMeta, filterNames, filterKey, matches, redirects } from './examples.mjs'
import { slugify, parseCheatsheet, checkLinks, headingIds } from './cheatsheet.mjs'
import { writeAssets, ogSvg, png } from './brand/assets.mjs'
import { ogTitle, ogName, headTags } from './brand/og.mjs'
import { zip } from './zip.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.env.SITE_OUT || join(root, '_site'), here = join(root, 'site')
const SITE = 'https://mugitu.js.org'
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const exists = p => stat(p).then(s => s.isDirectory() ? stat(join(p, 'index.html')).then(() => true, () => false) : true, () => false)

await rm(out, { recursive: true, force: true })
await cp(join(here, 'landing'), out, { recursive: true, filter: p => !p.endsWith('build.py') && !p.endsWith('.DS_Store') })
// el logo vivo de la cabecera (site/brand/live.mjs)
await build({ entryPoints: [join(here, 'brand/live.mjs')], bundle: true, minify: true, format: 'iife', outfile: join(out, 'mark.js'), logLevel: 'warning' })
// marca: favicons, iconos, logos y recursos para redes, generados desde la geometría del logo (site/brand)
await writeAssets(out)
await cp(join(here, 'docs.css'), join(out, 'docs.css'))
await cp(join(here, 'chrome.css'), join(out, 'chrome.css'))
for (const f of ['demo.css', 'demo-frame.css', 'demo.js', 'reveal.js', 'docs-nav.js', 'foot.js']) await cp(join(here, f), join(out, f))
// the footer's toy box: its own core + physics, loaded by foot.js only when a footer comes near
await build({ entryPoints: [join(here, 'foot-play.js')], bundle: true, minify: true, format: 'esm', outfile: join(out, 'foot-play.js'), logLevel: 'warning' })
// la librería de verdad para docs-nav.js, núcleo + split (la landing sigue con su prototipo)
await build({ stdin: { contents: "export * from './src/index.js'; export { split } from './src/split.js'", resolveDir: root }, bundle: true, minify: true, format: 'iife', globalName: 'mugitu', outfile: join(out, 'mugitu.js'), logLevel: 'warning' })
// the landing's pages get the shared nav and footer where they mark them
for await (const f of walk(out)) if (f.endsWith('.html')) {
  const s = await readFile(f, 'utf8')
  if (s.includes('<!--#nav-->') || s.includes('<!--#footer-->')) await writeFile(f, s.replace('<!--#nav-->', nav()).replace('<!--#footer-->', footer()))
}

// ---- docs
// the sidebar and the /docs index, in this order; every page says its group in its front matter
const GROUPS = ['Start', 'Core', 'Scroll', 'Text', 'Shapes & motion', 'Interaction', 'Physics', 'Guides']
const files = (await readdir(join(here, 'docs'))).filter(f => f.endsWith('.md'))
const pages = await Promise.all(files.map(async f => {
  const src = await readFile(join(here, 'docs', f), 'utf8')
  const m = src.match(/^---\n([\s\S]*?)\n---\n/)
  if (!m) throw new Error(`site/docs/${f}: no front matter`)
  const meta = Object.fromEntries(m[1].split('\n').map(l => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]))
  for (const k of ['title', 'description', 'group', 'order']) if (!meta[k]) throw new Error(`site/docs/${f}: no ${k}`)
  if (!GROUPS.includes(meta.group)) throw new Error(`site/docs/${f}: group "${meta.group}" is not one of ${GROUPS.join(', ')}`)
  const toc = []
  const html = marked.parse(await demos(src.slice(m[0].length), f.slice(0, -3), out)).replace(/<h([23])>([\s\S]*?)<\/h\1>/g, (_, n, t) => {
    const id = slugify(t)
    if (n === '2') toc.push([id, t])
    return `<h${n} id="${id}"><a href="#${id}">${t}</a></h${n}>`
  }).replace(/<table>/g, '<div class="tbl"><table>').replace(/<\/table>/g, '</table></div>')
  return { slug: f.slice(0, -3), ...meta, order: +meta.order, html, toc }
}))
pages.sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || a.order - b.order)
const grouped = GROUPS.map(g => [g, pages.filter(p => p.group === g)])

const side = cur => `<nav class="side" aria-label="Docs">
<ul><li><a href="/cheatsheet/">Cheatsheet</a></li></ul>
${grouped.map(([g, ps]) => `<p class="side-h">${esc(g)}</p><ul>${ps.map(p => `<li><a href="/docs/${p.slug}"${p === cur ? ' aria-current="page"' : ''}>${esc(p.title)}</a></li>`).join('')}</ul>`).join('\n')}
<p class="side-h">Tools</p><ul><li><a href="/tools/easing"${cur === 'easing' ? ' aria-current="page"' : ''}>Easing editor</a></li></ul></nav>`

// the cross-document transition between zones (chrome.css draws it) is opted into inline, first thing in the head: a
// render-blocking script above the stylesheets (reveal.js) lets Chrome paint before it reads chrome.css on a cold
// cache, and a page that has painted without the rule never takes the transition
// and a link is prerendered while the pointer rests on it (Chrome's speculation rules, 'moderate'): by the click the
// page is ready, so the transition starts at once instead of after the network
const VT = '<style>@view-transition{navigation:auto}@media(prefers-reduced-motion:reduce){@view-transition{navigation:none}}</style>' + '\n' + '<script type="speculationrules">{"prerender":[{"where":{"and":[{"href_matches":"/*"},{"not":{"selector_matches":"[download], [href$=\\".zip\\"], [data-no-prerender]"}}]},"eagerness":"moderate"}]}</script>'
const zone = `\n<script src="/vendor/pagefold.js" defer></script>\n<script src="/vendor/overlap.js" defer></script>\n<script src="/mugitu.js" defer></script>\n<script src="/docs-nav.js" defer></script>`
const shell = ({ title, description, path, body, cur, head = '', bare = false, docs = false }) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
${VT}
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE}${path}">
<script src="/reveal.js"></script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400;600;800;900&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Ccircle cx='8' cy='8' r='6' fill='%23fff447'/%3E%3C/svg%3E">
<link rel="stylesheet" href="/docs.css">
<link rel="stylesheet" href="/chrome.css">
<link rel="stylesheet" href="/demo.css">
<script type="module" src="/demo.js"></script>${docs ? zone : ''}${head}
</head>
<body class="docs${bare ? ' bare' : ''}">
<a class="skip" href="#content">Skip to content</a>
${nav()}
${bare ? '' : side(cur)}
<main id="content">${body}</main>
${footer()}
</body>
</html>
`

const urls = []
for (const [i, p] of pages.entries()) {
  const prev = pages[i - 1], next = pages[i + 1]
  const body = `<article>
<header class="doc-h"><p class="crumb"><a href="/docs/">docs</a> / ${esc(p.slug)}</p><h1>${esc(p.title)}</h1><p class="lead">${esc(p.description)}</p>
${p.import ? `<pre class="imp"><code>${esc(p.import)}</code></pre>` : ''}${p.size ? `<p class="size">${esc(p.size)}</p>` : ''}</header>
${p.toc.length > 2 ? `<nav class="toc" aria-label="On this page"><p>On this page</p><ul>${p.toc.map(([id, t]) => `<li><a href="#${id}">${t}</a></li>`).join('')}</ul></nav>` : ''}
<div class="prose">${p.html}</div>
<nav class="pn" aria-label="Previous and next">${prev ? `<a href="/docs/${prev.slug}"><small>Previous</small>${esc(prev.title)}</a>` : '<span></span>'}${next ? `<a class="nx" href="/docs/${next.slug}"><small>Next</small>${esc(next.title)}</a>` : ''}</nav>
</article>`
  const path = `/docs/${p.slug}`
  await mkdir(join(out, path), { recursive: true })
  await writeFile(join(out, path, 'index.html'), shell({ title: `${p.title} · mugitu docs`, description: p.description, path, body, cur: p, docs: true }))
  urls.push(path)
}
await mkdir(join(out, 'docs'), { recursive: true })
await writeFile(join(out, 'docs/index.html'), shell({
  title: 'mugitu docs', description: 'Documentation for mugitu: tweens, sequences, scroll, split text, drag, physics and more, one small module at a time.',
  path: '/docs', cur: null, docs: true,
  body: `<header class="doc-h"><h1>Docs</h1><p class="lead">Every module, its options and a working example. Start with getting started, then open only the modules you import. Need a quick reminder? The <a href="/cheatsheet/">cheatsheet</a> has the common ones, one line each.</p><p class="dl"><a class="btn fill" href="/skill">Get the animation skill</a> <span>Animation advice and mugitu code from Claude, Cursor, Codex or your coding agent.</span></p></header>
${grouped.map(([g, ps]) => `<h2 class="grp">${esc(g)}</h2>\n<ul class="cards">${ps.map(p => `<li><a href="/docs/${p.slug}"><b>${esc(p.title)}</b><span>${esc(p.description)}</span>${p.size ? `<small>${esc(p.size)}</small>` : ''}</a></li>`).join('')}</ul>`).join('\n')}`
}))
urls.unshift('/docs')

// ---- tools: each site/tools/<name>/page.html is wrapped in the docs shell; its script.js is bundled with the library
for (const name of await readdir(join(here, 'tools'))) {
  const dir = join(here, 'tools', name)
  let page = await readFile(join(dir, 'page.html'), 'utf8')
  // a tool may fill its page at build time (text in the HTML, not after a fetch)
  if (await exists(join(dir, 'build.mjs'))) page = await (await import(join(dir, 'build.mjs'))).default(page)
  const meta = JSON.parse(page.match(/<!--(\{[\s\S]*?\})-->/)[1])
  const path = `/tools/${name}`
  await mkdir(join(out, path), { recursive: true })
  await cp(dir, join(out, path), { recursive: true, filter: p => !/(page\.html|script\.js|build\.mjs)$/.test(p) })
  await build({ entryPoints: [join(dir, 'script.js')], bundle: true, minify: true, format: 'esm', outfile: join(out, path, 'script.js'), logLevel: 'warning' })
  await writeFile(join(out, path, 'index.html'), shell({ ...meta, path, cur: name, body: page.replace(/<!--\{[\s\S]*?\}-->/, ''), head: `\n<script type="module" src="${path}/script.js"></script>` }))
  urls.push(path)
}

// ---- feature pages on the real library: site/features/<name>/page.html (+ script.js, bundled from src/) in the landing's look
const featShell = ({ title, description, path, name, body }) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
${VT}
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE}${path}">
<script src="/reveal.js"></script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400;600;800;900&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/site.css">
<link rel="stylesheet" href="/features.css">
<link rel="stylesheet" href="/chrome.css">
<script type="module" src="${path}/script.js"></script>
</head>
<body>
<div data-page="feature" data-feature="${name}">
${nav()}
<main>${body}</main>
${footer()}
</div>
</body>
</html>
`
if (await exists(join(here, 'features.css'))) await cp(join(here, 'features.css'), join(out, 'features.css'))
for (const name of (await readdir(join(here, 'features'), { withFileTypes: true }).catch(() => [])).filter(d => d.isDirectory()).map(d => d.name)) {
  const dir = join(here, 'features', name), page = await readFile(join(dir, 'page.html'), 'utf8')
  const meta = JSON.parse(page.match(/<!--(\{[\s\S]*?\})-->/)[1]), path = `/features/${name}`
  await mkdir(join(out, path), { recursive: true })
  await build({ entryPoints: [join(dir, 'script.js')], bundle: true, minify: true, format: 'esm', outfile: join(out, path, 'script.js'), logLevel: 'warning' })
  await writeFile(join(out, path, 'index.html'), featShell({ ...meta, path, name, body: page.replace(/<!--\{[\s\S]*?\}-->/, '') }))
  urls.push(path)
}

// ---- examples: site/examples/<slug>.md → /examples/<slug>/, the running demo large and its code below
const exShell = ({ title, description, path, body, head = '<link rel="stylesheet" href="/demo.css">\n<link rel="stylesheet" href="/examples.css">\n<script type="module" src="/demo.js"></script>' }) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
${VT}
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE}${path}">
<script src="/reveal.js"></script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400;600;800;900&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/site.css">
<link rel="stylesheet" href="/chrome.css">
${head}
</head>
<body data-no-pagefold>
<div data-page="feature" data-feature="example">
${nav()}
<main>${body}</main>
${footer()}
</div>
</body>
</html>
`
const exFiles = (await readdir(join(here, 'examples')).catch(() => [])).filter(f => f.endsWith('.md') && f !== 'README.md')
const examples = (await Promise.all(exFiles.map(async f => {
  const { meta, body } = exampleMeta(f, await readFile(join(here, 'examples', f), 'utf8')), slug = f.slice(0, -3)
  const html = marked.parse(await demos(body, 'example-' + slug, out, { layout: 'example' }))
  return { slug, ...meta, order: +meta.order, tags: (meta.tags || '').split(',').map(t => t.trim()).filter(Boolean), html }
}))).sort((a, b) => a.order - b.order)
await cp(join(here, 'examples.css'), join(out, 'examples.css'))
if (await stat(join(here, 'examples/img')).catch(() => null)) await cp(join(here, 'examples/img'), join(out, 'examples/img'), { recursive: true })
const tagsOf = e => [e.category, ...e.tags.filter(t => t !== e.category)]
for (const [i, e] of examples.entries()) {
  const next = examples[(i + 1) % examples.length], path = `/examples/${e.slug}`
  const body = `<section class="sec ex-hero"><div class="wrap">
  <span class="num">example ${String(i + 1).padStart(2, '0')} · <a href="/examples/">all examples</a></span>
  <h1 class="big">${esc(e.title)}.</h1>
  <p class="lead">${esc(e.lead)}</p>
  <div class="tags">${tagsOf(e).map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>
</div></section>
<section class="sec ex-body"><div class="wrap">${e.html}</div></section>
<section class="sec end"><div class="wrap">
  <span class="num">next</span>
  <h2 class="big">${esc(next.title)}.</h2>
  <div class="ctas"><a class="btn fill" href="/examples/${next.slug}/">Next example</a><a class="btn" href="/examples/">All examples</a></div>
</div></section>`
  await mkdir(join(out, path), { recursive: true })
  await writeFile(join(out, path, 'index.html'), exShell({ title: `${e.title}: mugitu example`, description: `${e.lead} An example built with mugitu.`, path, body }))
  urls.push(path)
}
// the index: one card per example, a filter per module (a card shows under its tags and its category)
{
  const names = filterNames(examples), key = filterKey
  const body = `<section class="sec ex-hero"><div class="wrap">
  <span class="num">/examples</span>
  <h1 class="big">Small code, big moves.</h1>
  <p class="lead">Pieces of real pages, each built from a few mugitu modules and ending in a button that sells something. Open one, read the code under it, copy what you need.</p>
  <div class="filters" role="group" aria-label="Filter by module">${names.map(n => `<button type="button" data-type="${key(n)}" aria-pressed="${n === 'All'}">${esc(n)}</button>`).join('')}</div>
  <div class="grid">
${examples.map((e, i) => `    <a class="ex" href="/examples/${e.slug}/" data-no-pagefold data-tags="${names.filter(n => n !== 'All' && matches(e, n)).map(key).join(' ')} ${key(e.category)}"><span class="n">${String(i + 1).padStart(2, '0')}</span><span class="word" aria-hidden="true">${esc(e.word)}</span><div><h3>${esc(e.title)}</h3><p>${esc(e.lead)}</p></div><div class="tags">${tagsOf(e).map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div></a>`).join('\n')}
  </div>
</div></section>
<script>
{ const cards = [...document.querySelectorAll('.ex')], btns = [...document.querySelectorAll('.filters button')]
  const pick = type => { if (!btns.some(b => b.dataset.type === type)) type = 'all'
    btns.forEach(b => b.setAttribute('aria-pressed', b.dataset.type === type))
    cards.forEach(c => c.hidden = type !== 'all' && !c.dataset.tags.split(' ').includes(type))
    const u = new URL(location.href); type === 'all' ? u.searchParams.delete('type') : u.searchParams.set('type', type); history.replaceState(history.state, '', u) }
  btns.forEach(b => b.addEventListener('click', () => pick(b.dataset.type)))
  pick(new URLSearchParams(location.search).get('type') || 'all') }
</script>`
  await mkdir(join(out, 'examples'), { recursive: true })
  await writeFile(join(out, 'examples/index.html'), exShell({ title: 'mugitu examples: small code, big moves', description: 'Pieces of real pages built with mugitu: sliders, pricing, checkout, scroll stories and physics, each with its code.', path: '/examples', body, head: '<link rel="stylesheet" href="/examples.css">' }))
  const OLD = ['shake-to-reveal', 'drop-it-in', 'pull-to-reveal', 'knock-down-the-tower', 'clear-the-path', 'slingshot'].filter(o => examples.some(e => e.slug === o)).map(o => [o, o])
  await writeFile(join(out, '_redirects'), redirects(examples, OLD) + '/docs/from-creative /docs/utils 301\n/docs/from-creative/ /docs/utils 301\n')
}

// ---- /cheatsheet: site/cheatsheet.md, every line checked against the docs headings
{
  const groups = parseCheatsheet(await readFile(join(here, 'cheatsheet.md'), 'utf8')), ids = {}
  for (const f of await readdir(join(here, 'docs'))) if (f.endsWith('.md')) ids[f.slice(0, -3)] = headingIds(await readFile(join(here, 'docs', f), 'utf8'))
  const bad = checkLinks(groups, ids)
  if (bad.length) throw new Error(`site/cheatsheet.md: ${bad.join('; ')}`)
  const n = groups.reduce((a, g) => a + g.lines.length, 0)
  const body = `<section class="sec cs"><div class="wrap">
  <span class="num">/cheatsheet</span>
  <h1 class="big">Everything,<br>on one page.</h1>
  <p class="lead">The functions and options you reach for most, one line of code each. Click a line to open its section in the docs.</p>
  <div class="cs-bar"><label class="cs-filter"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg><span class="vh">Filter the cheatsheet</span><input type="search" placeholder="Filter: pin, lag, split, snap…" autocomplete="off"></label><p class="cs-count" aria-live="polite">${n} lines · ${groups.length} modules</p></div>
  <p class="cs-empty" hidden>Nothing matches. Try a module name, like <b>scroll</b>.</p>
  <div class="cs-grid">
${groups.map(g => `<section class="cs-card" data-name="${esc(g.name)}"><div class="cs-h"><h2 style="color:${g.color}">${esc(g.name)}</h2><a href="/docs/${g.page}">docs →</a></div><p class="cs-imp">${esc(g.imp)}</p>
${g.lines.map(l => `<a class="cs-line" href="/docs/${g.page}#${l.anchor}"><code>${esc(l.code)}</code><span>${esc(l.note)}</span></a>`).join('\n')}</section>`).join('\n')}
  </div>
</div></section>
<script>
// ponytail: a plain filter over the rendered lines; no index, ~120 lines
{ const q = document.querySelector('.cs-filter input'), count = document.querySelector('.cs-count'), empty = document.querySelector('.cs-empty'), all = count.textContent
  q.addEventListener('input', () => { const t = q.value.trim().toLowerCase(); let n = 0
    for (const c of document.querySelectorAll('.cs-card')) { const hit = !t || c.dataset.name.toLowerCase().includes(t); let k = 0
      for (const l of c.querySelectorAll('.cs-line')) { l.hidden = !(hit || l.textContent.toLowerCase().includes(t)); k += !l.hidden }
      c.hidden = !k; n += k }
    empty.hidden = n > 0; count.textContent = t ? n + ' lines' : all }) }
</script>`
  await cp(join(here, 'cheatsheet.css'), join(out, 'cheatsheet.css'))
  await mkdir(join(out, 'cheatsheet'), { recursive: true })
  await writeFile(join(out, 'cheatsheet/index.html'), exShell({ title: 'mugitu cheatsheet: the common functions, one line each', description: 'The functions and options of mugitu you reach for most, one line of code each, linked to the docs.', path: '/cheatsheet', body, head: '<link rel="stylesheet" href="/cheatsheet.css">' }))
  urls.push('/cheatsheet')
}

// ---- pages built from data (each module returns [{ path, title, description, body }])
for (const mod of ['compare/pages.mjs']) for (const pg of await (await import(join(here, mod))).default()) {
  await mkdir(join(out, pg.path), { recursive: true })
  await writeFile(join(out, pg.path, 'index.html'), shell({ ...pg, cur: pg.path, bare: true }))
  urls.push(pg.path)
}

// ---- the agent skill: skills/mugitu gets the docs and examples as its reference (so it never lags the API);
// /mugitu-skill.zip is the same folder, for people who upload skills in the Claude app
{
  const sk = join(here, '../skills/mugitu'), ref = join(sk, 'reference')
  await rm(ref, { recursive: true, force: true })
  for (const d of ['docs', 'examples']) {
    await mkdir(join(ref, d), { recursive: true })
    for (const f of (await readdir(join(here, d))).filter(f => f.endsWith('.md') && f !== 'README.md')) await cp(join(here, d, f), join(ref, d, f))
  }
  const files = [], walk = async dir => { for (const e of await readdir(dir, { withFileTypes: true })) if (!e.name.startsWith('.')) e.isDirectory() ? await walk(join(dir, e.name)) : files.push({ name: 'mugitu/' + relative(sk, join(dir, e.name)), data: await readFile(join(dir, e.name)) }) }
  await walk(sk)
  await writeFile(join(out, 'mugitu-skill.zip'), zip(files.sort((a, b) => a.name < b.name ? -1 : 1)))
}

// ---- /changelog (site/changelog.md) and /blog (site/blog/<slug>.md with title, description, date), in the docs look
{
  const page = (path, title, description, body) => mkdir(join(out, path), { recursive: true }).then(() => writeFile(join(out, path, 'index.html'), shell({ title, description, path, cur: path, bare: true, body })))
  const head = (crumb, h, lead) => `<header class="doc-h"><p class="crumb">${crumb}</p><h1>${esc(h)}</h1><p class="lead">${lead}</p></header>`
  await page('/changelog', 'mugitu changelog: what changed in each version', 'Every release of mugitu on npm and what it changed.',
    `<article>${head('<a href="/docs/">docs</a> / changelog', 'Changelog', 'Every version on npm and what it changed. Sizes are minified and gzipped.')}<div class="prose">${marked.parse(await readFile(join(here, 'changelog.md'), 'utf8'))}</div></article>`)
  urls.push('/changelog')
  await page('/skill', 'The mugitu skill: ask your AI how to animate it', 'A free skill for Claude, Cursor, Codex and other agents: animation advice that works with or without a library, and mugitu code. Designers get a page that runs, developers get code for their project.',
    `<article>${head('<a href="/docs/">docs</a> / skill', 'Ask your AI how to animate it', 'A skill for Claude, Cursor, Codex and other agents. It knows when motion helps, how long it should take and which curve feels right, with or without a library. And it knows mugitu.')}<p class="dl"><a class="btn fill big" href="/mugitu-skill.zip" download>Download the skill (.zip)</a> <span>Free, MIT. For the Claude app, Claude Code, Cursor, Codex and more.</span></p><div class="prose">${marked.parse(await readFile(join(here, 'skill.md'), 'utf8'))}</div></article>`)
  urls.push('/skill')
  const day = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })
  const posts = await Promise.all((await readdir(join(here, 'blog'))).filter(f => f.endsWith('.md')).map(async f => {
    const src = await readFile(join(here, 'blog', f), 'utf8'), m = src.match(/^---\n([\s\S]*?)\n---\n/)
    const meta = Object.fromEntries((m?.[1] || '').split('\n').map(l => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]))
    for (const k of ['title', 'description', 'date']) if (!meta[k]) throw new Error(`site/blog/${f}: no ${k}`)
    const slug = f.slice(0, -3)
    return { slug, ...meta, html: marked.parse(await demos(src.slice(m[0].length), 'blog-' + slug, out)) }
  }))
  posts.sort((a, b) => b.date.localeCompare(a.date))
  // ponytail: "keep reading" is the newer and the older post; tag-based related posts when there are many
  for (const [i, p] of posts.entries()) {
    const newer = posts[i - 1], older = posts[i + 1], card = (q, label) => q ? `<a href="/blog/${q.slug}"${label === 'Older' ? ' class="nx"' : ''}><small>${label}</small>${esc(q.title)}</a>` : '<span></span>'
    await page(`/blog/${p.slug}`, `${p.title} · mugitu blog`, p.description,
      `<article>${head(`<a href="/blog/">blog</a> / <time datetime="${p.date}">${day(p.date)}</time>`, p.title, esc(p.description))}<div class="prose">${p.html}</div>
<nav class="pn" aria-label="Keep reading">${card(newer, 'Newer')}${card(older, 'Older')}</nav></article>`)
    urls.push(`/blog/${p.slug}`)
  }
  await page('/blog', 'mugitu blog', 'News, releases and how-tos from mugitu.',
    `${head('blog', 'Blog', 'News, releases and how-tos. For what changed in each version, see the <a href="/changelog">changelog</a>.')}<ul class="cards posts">${posts.map(p => `<li><a href="/blog/${p.slug}"><b>${esc(p.title)}</b><span>${esc(p.description)}</span><small>${day(p.date)}</small></a></li>`).join('')}</ul>`)
  urls.push('/blog')

  // /showcase: sites made with mugitu. One site/showcase/<slug>.md (title, url, author, description, date) and its
  // <slug>.png|jpg|webp, sent by pull request (site/showcase/README.md). Only those fields are used, escaped.
  // An optional <slug>.mp4 next to them plays in the card while it is on screen, over the screenshot.
  const sdir = join(here, 'showcase'), sfiles = await readdir(sdir), bad = (f, why) => { throw new Error(`site/showcase/${f}: ${why}`) }
  await mkdir(join(out, 'showcase'), { recursive: true })
  const sites = await Promise.all(sfiles.filter(f => f.endsWith('.md') && f !== 'README.md').map(async f => {
    const m = (await readFile(join(sdir, f), 'utf8')).match(/^---\n([\s\S]*?)\n---/), slug = f.slice(0, -3)
    const meta = Object.fromEntries((m?.[1] || '').split('\n').map(l => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]))
    for (const k of ['title', 'url', 'author', 'description', 'date']) if (!meta[k]) bad(f, `no ${k}`)
    if (!/^[a-z0-9-]+$/.test(slug)) bad(f, 'the file name is lowercase letters, numbers and dashes')
    if (!/^https:\/\/[^\s"'<>]+$/.test(meta.url)) bad(f, 'url must start with https://')
    if (!/^\d{4}-\d\d-\d\d$/.test(meta.date)) bad(f, 'date is YYYY-MM-DD')
    if (meta.title.length > 60 || meta.description.length > 160) bad(f, 'title up to 60 characters, description up to 160')
    const img = sfiles.find(g => /^[a-z0-9-]+\.(png|jpe?g|webp)$/.test(g) && g.replace(/\.\w+$/, '') === slug) || bad(f, `no ${slug}.png, .jpg or .webp next to it`)
    if ((await stat(join(sdir, img))).size > 400e3) bad(img, 'over 400 kB')
    await cp(join(sdir, img), join(out, 'showcase', img))
    const vid = sfiles.includes(slug + '.mp4') && slug + '.mp4'
    if (vid) { if ((await stat(join(sdir, vid))).size > 1.5e6) bad(vid, 'over 1.5 MB'); await cp(join(sdir, vid), join(out, 'showcase', vid)) }
    return { img, vid, ...meta }
  }))
  sites.sort((a, b) => b.date.localeCompare(a.date))
  await page('/showcase', 'mugitu showcase: sites made with mugitu', 'Sites in production that animate with mugitu, sent by the people who made them.',
    `${head('showcase', 'Showcase', 'Sites in production that animate with mugitu. Made one? <a href="https://github.com/andresclua/mugitu/tree/main/site/showcase#readme" rel="noopener">Add it with a pull request</a>.')}${sites.length ? `<ul class="cards shots">${sites.map(p => `<li><a href="${esc(p.url)}" rel="noopener">${p.vid ? `<video src="/showcase/${p.vid}" poster="/showcase/${p.img}" muted loop playsinline preload="none" width="1600" height="1000" aria-hidden="true"></video>` : `<img src="/showcase/${p.img}" alt="" loading="lazy" width="1600" height="1000">`}<b>${esc(p.title)}</b><span>${esc(p.description)}</span><small>by ${esc(p.author)}</small></a></li>`).join('')}</ul>
<script>/* a card's video plays while the card is on screen; with reduced motion it stays on its screenshot */
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? e.target.play().catch(() => {}) : e.target.pause()), { threshold: .5 }); document.querySelectorAll('.shots video').forEach(v => io.observe(v)) }</script>` : '<p class="lead">No sites yet. Yours can be the first.</p>'}`)
  urls.push('/showcase')
}

// ---- /brand: la marca y sus recursos; fuera del sitemap y de los buscadores (noindex en la página, Disallow en robots.txt)
{ const pg = await (await import(join(here, 'brand/page.mjs'))).default()
  await writeFile(join(out, 'brand/index.html'), shell({ ...pg, cur: pg.path, bare: true }))
  await build({ entryPoints: [join(here, 'brand/brand.js')], bundle: true, minify: true, format: 'iife', outfile: join(out, 'brand/brand.js'), logLevel: 'warning' })
  await cp(join(here, 'brand/brand.css'), join(out, 'brand/brand.css')) }

// ---- /404.html: Netlify lo sirve en cualquier ruta que no existe. Las cuatro celdas del logo caen de la cabecera y se
// pueden agarrar y tirar (mugitu/physics, site/404.js). Fuera del sitemap; noindex.
{ const { cells, T0, COLORS } = await import(join(here, 'brand/mark.mjs')), { DISCORD } = await import(join(here, 'chrome.mjs')), pad = 4
  const cellSvg = (p, i) => { const xs = p.map(q => q[0]), ys = p.map(q => q[1]), x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad, w = Math.max(...xs) + pad - x0, h = Math.max(...ys) + pad - y0
    return `<svg class="cell" style="--x:${12 + i * 21}%;--w:${w.toFixed(1)}" viewBox="${x0.toFixed(2)} ${y0.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}" aria-hidden="true"><path d="M${p.map(q => q.map(v => v.toFixed(2)).join(',')).join('L')}Z" fill="${COLORS.yellow}" stroke="${COLORS.yellow}" stroke-width="7" stroke-linejoin="round"/></svg>` }
  const go = [['Home', '/', 'home'], ['Getting started', '/docs/getting-started'], ['Docs', '/docs/'], ['Examples', '/examples/'], ['Cheatsheet', '/cheatsheet/'], ['Blog', '/blog'], ['Changelog', '/changelog'], ['Join Discord', DISCORD]]
  const body = `<section class="lost" aria-labelledby="lost-h">
<h1 id="lost-h" aria-label="404, page not found"><span class="digit" aria-hidden="true">4</span><span class="digit o" aria-hidden="true">0</span><span class="digit" aria-hidden="true">4</span></h1>
<p class="msg">This page slipped through the cells.<small>It moved, or it never was. One of these will get you back on track:</small></p>
<nav class="go" aria-label="Where to go">${go.map(([t, href, c]) => `<a href="${href}"${c ? ` class="${c}"` : ''}${href.startsWith('http') ? ' rel="noopener"' : ''}>${t}</a>`).join('')}</nav>
${cells(T0).map(cellSvg).join('')}
<p class="hint">psst: grab the pieces and throw them</p>
</section>`
  await writeFile(join(out, '404.html'), shell({ title: 'Page not found · mugitu', description: 'This page does not exist. Find your way back to the docs and examples of mugitu.', path: '/404', bare: true, body,
    head: '\n<meta name="robots" content="noindex">\n<link rel="stylesheet" href="/404.css">\n<script type="module" src="/404.js"></script>' }))
  await build({ entryPoints: [join(here, '404.js')], bundle: true, minify: true, format: 'esm', outfile: join(out, '404.js'), logLevel: 'warning' })
  await cp(join(here, '404.css'), join(out, '404.css')) }

// ---- sitemap
urls.unshift('/', '/examples/')
await writeFile(join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${SITE}${u}</loc></url>`).join('\n')}\n</urlset>\n`)

// ---- marca en cada página (menos /demos): iconos, theme-color e imagen OG propia (og/<ruta>.png) con su título.
// Se quitan los favicons que traía la página. Y robots.txt: /brand fuera de los buscadores
await mkdir(join(out, 'og'), { recursive: true })
await writeFile(join(out, 'og/default.png'), png(ogSvg({ title: 'Animate more, download less.' }), 1200))
for await (const f of walk(out)) if (f.endsWith('.html') && !relative(out, f).startsWith('demos')) {
  let s = await readFile(f, 'utf8'); if (s.includes('property="og:image"')) continue
  const rel = '/' + relative(out, f).replace(/index\.html$/, ''), title = s.match(/<title>([^<]*)<\/title>/)?.[1] || 'mugitu'
  const desc = s.match(/<meta name="description" content="([^"]*)"/)?.[1], url = s.match(/<link rel="canonical" href="([^"]+)"/)?.[1] || SITE + rel
  const img = ogName(rel), clean = t => t.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  await writeFile(join(out, img), png(ogSvg({ title: ogTitle(clean(title)) }), 1200))
  s = s.replace(/<link rel="icon"[^>]*>\n?/g, '').replace(/<head>/i, '<head>\n' + headTags({ title: clean(title), description: desc && clean(desc), url, image: `${SITE}/${img}` }) + '\n<script src="/mark.js" defer></script>')
  await writeFile(f, s)
}
await writeFile(join(out, 'robots.txt'), `User-agent: *\nDisallow: /brand\n\nSitemap: ${SITE}/sitemap.xml\n`)

// ---- Google Analytics (gtag.js) en el <head> de cada página de la web (no en las demos, que van en iframes). La primera
// carga cuenta su page_view; los cambios de página de Pagefold los manda la propia web (site.js, docs-nav.js).
// A page prerendered on hover (speculation rules) counts its page_view only when it is opened, not when it is prerendered.
const GA = '<script async src="https://www.googletagmanager.com/gtag/js?id=G-P8MGHRKDN9"></script>\n<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag(\'js\',new Date());{const c=()=>gtag(\'config\',\'G-P8MGHRKDN9\');document.prerendering?addEventListener(\'prerenderingchange\',c,{once:true}):c()}</script>'
for await (const f of walk(out)) if (f.endsWith('.html') && !relative(out, f).startsWith('demos')) {
  const s = await readFile(f, 'utf8')
  if (!s.includes('G-P8MGHRKDN9')) await writeFile(f, s.replace(/<head>/i, '<head>\n' + GA))
}

// ---- fonts served by the site (site/fonts), not Google Fonts: no second origin before the first paint. The
// @font-face rules go inline in each head and the latin Schibsted Grotesk is preloaded
const { createHash } = await import('node:crypto')
const hashOf = b => createHash('sha256').update(b).digest('hex').slice(0, 10)
await mkdir(join(out, 'a'), { recursive: true })
let faces = await readFile(join(here, 'fonts/fonts.css'), 'utf8')
for (const [, name] of faces.matchAll(/url\(\/fonts\/([^)]+)\)/g)) {
  const b = await readFile(join(here, 'fonts', name)), to = `/a/${name.replace(/\.woff2$/, '')}.${hashOf(b)}.woff2`
  await writeFile(join(out, to), b); faces = faces.replace(`/fonts/${name}`, to)
}
const FONTS = `<link rel="preload" href="${faces.match(/url\((\/a\/SchibstedGrotesk-latin\.[^)]+)\)/)[1]}" as="font" type="font/woff2" crossorigin>\n<style>${faces.replace(/^\/\*.*\*\/\n/, '').replace(/\n/g, '')}</style>`
const GF = /<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">\n<link href="https:\/\/fonts\.googleapis\.com\/css2[^"]*" rel="stylesheet">/

// ---- long cache: every stylesheet and script a page links is copied to /a/<name>.<hash>.<ext> and the page points
// there; /a/* is cached for a year (_headers), so a new build means new names. Files a script loads itself
// (foot-play.js from foot.js) keep their names and Netlify's revalidation. ponytail: a script with relative imports
// would break when moved, so such a file is left in place (none today)
const hashed = new Map()
const longName = async abs => {
  if (hashed.has(abs)) return hashed.get(abs)
  const b = await readFile(join(out, abs)), ext = extname(abs)
  let to = abs
  if (!(ext === '.js' && /\b(?:from|import)\s*\(?\s*["']\.\.?\//.test(b.toString()))) {
    to = `/a/${abs.slice(1).replace(/\//g, '_').slice(0, -ext.length)}.${hashOf(b)}${ext}`
    await writeFile(join(out, to), b)
  }
  hashed.set(abs, to); return to
}
for await (const f of walk(out)) if (f.endsWith('.html')) {
  let s = await readFile(f, 'utf8'), t = s.replace(GF, FONTS)
  for (const [m, attr, url] of [...t.matchAll(/\s(src|href)="([^"#?:]+\.(?:css|js))"/g)]) {
    const abs = url.startsWith('/') ? url : '/' + relative(out, join(dirname(f), url))
    if (!await exists(join(out, abs))) continue
    t = t.replace(m, ` ${attr}="${await longName(abs)}"`)
  }
  if (t !== s) await writeFile(f, t)
}
await writeFile(join(out, '_headers'), '/a/*\n  Cache-Control: public, max-age=31536000, immutable\n')

// ---- internal links: every href/src to a local file must exist (dir → dir/index.html)
async function* walk(d) { for (const e of await readdir(d, { withFileTypes: true })) e.isDirectory() ? yield* walk(join(d, e.name)) : yield join(d, e.name) }
const broken = []
for await (const f of walk(out)) {
  if (extname(f) !== '.html') continue
  const html = await readFile(f, 'utf8'), ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]))
  for (const [, url] of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    if (/^(https?:|mailto:|data:|javascript:)/.test(url) || url.startsWith('//')) continue
    const [path, hash] = url.split('#')
    if (!path) { if (hash && !ids.has(hash)) broken.push(`${relative(out, f)} → ${url}`); continue }
    const clean = path.split('?')[0], target = clean.startsWith('/') ? join(out, clean) : join(dirname(f), clean)
    if (!await exists(target)) broken.push(`${relative(out, f)} → ${url}`)
  }
}
if (broken.length) { console.error('broken links:\n  ' + broken.join('\n  ')); process.exit(1) }
console.log(`site: ${pages.length} docs, ${urls.length} urls in sitemap → _site/`)
