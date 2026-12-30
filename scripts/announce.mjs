// announces new blog posts on Discord: node scripts/announce.mjs <from-sha> <to-sha>, with DISCORD_WEBHOOK set.
// A post added between the two commits is announced once its page is live, only if its date is from the last
// 3 days (a backdated post goes up quietly). Run by .github/workflows/blog-discord.yml on every push to main.
// With `showcase` as the first argument it announces new sites of site/showcase/ instead, to
// DISCORD_WEBHOOK_SHOWCASE (.github/workflows/showcase-discord.yml).
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

const show = process.argv[2] === 'showcase', dir = show ? 'site/showcase/' : 'site/blog/'
if (show) process.argv.splice(2, 1)
const SITE = 'https://mugitu.js.org', hook = show ? process.env.DISCORD_WEBHOOK_SHOWCASE : process.env.DISCORD_WEBHOOK
// --check: says whether the secret looks like a webhook and whether Discord knows it, without printing it
if (process.argv[2] === '--check') {
  const h = (hook || '').trim()
  console.log(`set: ${!!hook}, length: ${(hook || '').length}, trimmed differs: ${h !== hook}, webhook shape: ${/^https:\/\/(?:\w+\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(h)}`)
  console.log(`starts https://: ${h.startsWith('https://')}, has discord: ${h.includes('discord')}, has /api/webhooks/: ${h.includes('/api/webhooks/')}, slashes: ${(h.match(/\//g) || []).length}, spaces: ${/\s/.test(h)}, quotes or <>: ${/["'<>`]/.test(h)}, non-ascii: ${/[^\x20-\x7e]/.test(h)}`)
  const r = await fetch(h).then(r => r.json().then(j => `GET ${r.status}, name: ${j.name}`), e => `GET failed: ${e.cause?.code || e.name}`)
  console.log(r); process.exit(0)
}
let [from, to = 'HEAD'] = process.argv.slice(2)
if (!from || /^0+$/.test(from)) from = `${to}~1`
const added = execFileSync('git', ['diff', '--name-only', '--diff-filter=A', from, to, '--', dir], { encoding: 'utf8' })
  .split('\n').filter(f => f.startsWith(dir) && /^[^/]+\.md$/.test(f.slice(dir.length)) && !f.endsWith('README.md'))

for (const f of added) {
  const m = readFileSync(f, 'utf8').match(/^---\n([\s\S]*?)\n---\n/)
  const meta = Object.fromEntries((m?.[1] || '').split('\n').map(l => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]))
  const slug = f.slice(dir.length, -3), url = show ? `${SITE}/showcase` : `${SITE}/blog/${slug}`
  if (!meta.title || !meta.date) { console.log(`${f}: no title or date, skipped`); continue }
  if (Date.now() - new Date(meta.date + 'T23:59:59Z') > 3 * 864e5) { console.log(`${f}: dated ${meta.date}, not announced`); continue }
  // wait for Netlify: up to 15 minutes for the page to answer with its title
  let live = false
  for (let i = 0; i < 90 && !live; i++) {
    live = await fetch(url + '/').then(r => r.ok && r.text()).then(t => !!t && t.includes(meta.title.replace(/&/g, '&amp;')), () => false)
    if (!live) await new Promise(r => setTimeout(r, 10000))
  }
  if (!live) { console.error(`${url}: not live after 15 minutes`); process.exitCode = 1; continue }
  if (!hook) { console.log(`would announce ${url} (no DISCORD_WEBHOOK)`); continue }
  const img = show && execFileSync('git', ['ls-files', dir], { encoding: 'utf8' }).split('\n').find(g => /\.(png|jpe?g|webp)$/.test(g) && g.replace(/\.\w+$/, '') === dir + slug)
  // a site with a video (site/showcase/<slug>.mp4) gets it attached, playing in the post, instead of the screenshot
  const vid = show && existsSync(dir + slug + '.mp4') && dir + slug + '.mp4'
  const payload = JSON.stringify({
    content: show ? 'New in the showcase' : 'New on the blog',
    embeds: [show ? { title: meta.title, description: `${meta.description}\nby ${meta.author}`, url: meta.url, color: 0xfff447, image: !vid && img && { url: `${SITE}/showcase/${img.slice(dir.length)}` } || undefined }
      : { title: meta.title, description: meta.description, url, color: 0xfff447, image: { url: `${SITE}/og/blog-${slug}.png` } }],
    // #showcase is a forum channel: each site opens its own post, named after it
    ...(show && { thread_name: meta.title }),
    allowed_mentions: { parse: [] }
  })
  let body = payload, headers = { 'content-type': 'application/json' }
  if (vid) { body = new FormData(); headers = {}; body.set('payload_json', payload); body.set('files[0]', new Blob([readFileSync(vid)], { type: 'video/mp4' }), slug + '.mp4') }
  // the webhook URL is a secret: an error from this call is logged without it
  const res = await fetch(hook, { method: 'POST', headers, body }).catch(() => ({ ok: false, status: 'no answer' }))
  // Discord's reason is logged too: it names the field it refused, never the webhook
  console.log(`${show ? f : url}: ${res.ok ? 'announced' : 'Discord answered ' + res.status + ' ' + (await res.text?.().catch(() => '') || '')}`)
  if (!res.ok) process.exitCode = 1
}
