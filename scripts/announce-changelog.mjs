// announces new changelog entries on Discord: node scripts/announce-changelog.mjs <from-sha> <to-sha>, with
// DISCORD_WEBHOOK_CHANGELOG set. A `## version · date` header in site/changelog.md at <to> that is not there at
// <from> is announced once the page shows it. Run by .github/workflows/changelog-discord.yml on every push to main.
import { execFileSync } from 'node:child_process'

const SITE = 'https://mugitu.js.org', FILE = 'site/changelog.md', url = `${SITE}/changelog`, hook = process.env.DISCORD_WEBHOOK_CHANGELOG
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
// the file at a ref, '' if it was not there yet
const show = ref => { try { return execFileSync('git', ['show', `${ref}:${FILE}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }) } catch { return '' } }
const headers = s => s.split('\n').filter(l => l.startsWith('## '))
const old = new Set(headers(show(from))), now = show(to)
// oldest first, so several entries in one push land on Discord in release order
const added = headers(now).filter(h => !old.has(h)).reverse()

for (const h of added) {
  const title = h.slice(3).trim(), version = title.split(' · ')[0]
  const rest = now.slice(now.indexOf(h) + h.length), end = rest.search(/^## /m)
  const body = (end < 0 ? rest : rest.slice(0, end)).trim().replace(/\]\(\//g, `](${SITE}/`)
  // wait for Netlify: up to 15 minutes for the page to show the entry's header
  let live = false
  for (let i = 0; i < 90 && !live; i++) {
    live = await fetch(url).then(r => r.ok && r.text()).then(t => !!t && t.includes(title.replace(/&/g, '&amp;')), () => false)
    if (!live) await new Promise(r => setTimeout(r, 10000))
  }
  if (!live) { console.error(`${version}: not on ${url} after 15 minutes`); process.exitCode = 1; continue }
  if (!hook) { console.log(`would announce v${version} (no DISCORD_WEBHOOK_CHANGELOG):\n${body}`); continue }
  // the webhook URL is a secret: an error from this call is logged without it
  const res = await fetch(hook, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
    content: 'New in the changelog',
    // Discord refuses a description over 4096 characters
    embeds: [{ title: `v${version}`, description: body.length > 4096 ? body.slice(0, 4093) + '...' : body, url, color: 0xfff447 }]
  }) }).catch(() => ({ ok: false, status: 'no answer' }))
  console.log(`v${version}: ${res.ok ? 'announced' : 'Discord answered ' + res.status}`)
  if (!res.ok) process.exitCode = 1
}
