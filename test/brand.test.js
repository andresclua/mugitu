import test from 'node:test'
import assert from 'node:assert/strict'
import { cells, markSvg, markPaths, T0 } from '../site/brand/mark.mjs'
import { execFileSync } from 'node:child_process'

const area = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0)) / 2
const centroid = p => p.reduce((c, q) => [c[0] + q[0] / p.length, c[1] + q[1] / p.length], [0, 0])
const inside = ([x, y], p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c } return c }

test('brand: the still mark has 4 cells inside the 100 box', () => {
  const cs = cells(T0)
  assert.equal(cs.length, 4)
  for (const p of cs) { assert.ok(p.length >= 3); for (const [x, y] of p) assert.ok(x >= 0 && x <= 100 && y >= 0 && y <= 100) }
})

test('brand: cells do not overlap', () => {
  const cs = cells(T0)
  for (let i = 0; i < cs.length; i++) for (let j = 0; j < cs.length; j++) if (i !== j) assert.ok(!inside(centroid(cs[i]), cs[j]))
})

test('brand: any instant gives finite cells, none a sliver', () => {
  for (let t = 0; t < 200; t += 0.37) for (const p of cells(t)) {
    assert.ok(area(p) >= 1)
    for (const q of p) assert.ok(Number.isFinite(q[0]) && Number.isFinite(q[1]))
  }
})

test('brand: markSvg is deterministic, with tile and small variants', () => {
  assert.equal(markSvg({ t: 2 }), markSvg({ t: 2 }))
  assert.match(markSvg({ bg: '#050505', radius: 22 }), /<rect[^>]*rx="22"/)
  assert.notEqual(markSvg({ small: true }), markSvg({}))
  assert.match(markSvg({}), /^<svg[^>]*viewBox="0 0 100 100"/)
})

import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { writeAssets } from '../site/brand/assets.mjs'

const size = b => [b.readUInt32BE(16), b.readUInt32BE(20)]
test('brand: writeAssets writes every icon, logo, lockup and social image at its size', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'brand-'))
  try {
    await writeAssets(dir)
    const png = async (f, w, h = w) => assert.deepEqual(size(await readFile(join(dir, f))), [w, h], f)
    assert.match(await readFile(join(dir, 'favicon.svg'), 'utf8'), /<svg[\s\S]*<rect/)
    const ico = await readFile(join(dir, 'favicon.ico'))
    assert.deepEqual([ico.readUInt16LE(2), ico.readUInt16LE(4)], [1, 3])
    await png('apple-touch-icon.png', 180); await png('icon-192.png', 192); await png('icon-512.png', 512); await png('icon-maskable-512.png', 512)
    const man = JSON.parse(await readFile(join(dir, 'site.webmanifest'), 'utf8'))
    assert.equal(man.name, 'mugitu'); assert.equal(man.theme_color, '#050505'); assert.equal(man.icons.length, 3)
    for (const v of ['primary', 'on-light', 'mono-white', 'mono-black']) { await readFile(join(dir, `brand/mugitu-mark-${v}.svg`)); await png(`brand/mugitu-mark-${v}.png`, 1024) }
    for (const l of ['horizontal', 'stacked']) for (const m of ['dark', 'light']) {
      const svg = await readFile(join(dir, `brand/mugitu-lockup-${l}-${m}.svg`), 'utf8')
      assert.ok(!svg.includes('<text'), 'lockup word is outlined'); await readFile(join(dir, `brand/mugitu-lockup-${l}-${m}.png`))
    }
    await png('brand/social/avatar-1024.png', 1024); await png('brand/social/discord-icon-512.png', 512)
    await png('brand/social/github-preview.png', 1280, 640); await png('brand/social/x-header.png', 1500, 500)
    await png('brand/social/discord-banner.png', 960, 540); await png('brand/social/linkedin-cover.png', 1584, 396)
    await png('brand/social/discord-invite-splash.png', 1920, 1080); await png('brand/social/discord-profile-banner.png', 680, 240)
    await png('brand/social/linkedin-logo-400.png', 400); await png('brand/social/linkedin-company-cover.png', 1128, 191)
    await png('brand/social/linkedin-post.png', 1200, 627)
    assert.equal((await readFile(join(dir, 'brand/mugitu-brand.zip'))).subarray(0, 2).toString(), 'PK')
    const list = execFileSync('unzip', ['-l', join(dir, 'brand/mugitu-brand.zip')], { encoding: 'utf8' })
    for (const f of ['favicon.svg', 'favicon.ico', 'apple-touch-icon.png', 'icon-512.png', 'icon-maskable-512.png', 'mugitu-mark-primary.svg', 'social/avatar-1024.png']) assert.ok(list.includes(f), `zip has ${f}`)
  } finally { await rm(dir, { recursive: true, force: true }) }
})

import { wordPath } from '../site/brand/assets.mjs'
test('brand: outlined text has no NaN at any position', () => {
  for (let x = 0; x < 1600; x += 7.3) assert.ok(!wordPath('mugitu', 120, { x, y: 200 }).d.includes('NaN'), `x=${x}`)
})

import { ogTitle, ogName, headTags, DEFAULT_DESCRIPTION } from '../site/brand/og.mjs'
import { ogSvg } from '../site/brand/assets.mjs'
test('brand: og title drops the site suffixes', () => {
  assert.equal(ogTitle('Scroll · mugitu docs'), 'Scroll')
  assert.equal(ogTitle('Slider with progress: mugitu example'), 'Slider with progress')
  assert.equal(ogTitle('mugitu: animate more, download less'), 'Animate more, download less')
  assert.equal(ogTitle('mugitu cheatsheet: the common functions'), 'Cheatsheet: the common functions')
  assert.equal(ogTitle('mugitu vs GSAP: size and speed'), 'mugitu vs GSAP: size and speed')
})
test('brand: og image name comes from the path', () => {
  assert.equal(ogName('/'), 'og/home.png')
  assert.equal(ogName('/docs/scroll/'), 'og/docs-scroll.png')
  assert.equal(ogName('/features/drag.html'), 'og/features-drag.png')
})
test('brand: a long og title wraps to two lines and ends with an ellipsis', () => {
  const svg = ogSvg({ title: 'word '.repeat(60) })
  const lines = [...svg.matchAll(/data-line="(\d)"/g)]
  assert.equal(lines.length, 2)
  assert.match(svg, /data-ellipsis/)
})
test('brand: a real two-line og title is not cut', () => {
  assert.doesNotMatch(ogSvg({ title: 'mugitu/svg: draw strokes and morph shapes' }), /data-ellipsis/)
})
test('brand: head tags escape and fall back to the default description', () => {
  const h = headTags({ title: 'A "b" <c>', description: '', url: 'https://mugitu.js.org/x', image: 'https://mugitu.js.org/og/x.png' })
  assert.ok(h.includes('A &quot;b&quot; &lt;c&gt;'))
  assert.ok(h.includes(DEFAULT_DESCRIPTION.slice(0, 20)))
  for (const k of ['og:image', 'og:image:width', 'twitter:card', 'theme-color', 'apple-touch-icon', 'manifest', 'favicon.svg']) assert.ok(h.includes(k), k)
})
test('brand: a cell shrinking to nothing thins its stroke, so it does not pop', () => {
  let t = 19; while (!cells(t).some(p => area(p) < 5)) t += 0.002
  const tiny = cells(t).findIndex(p => area(p) < 5)
  const w = [...markPaths(t).matchAll(/stroke-width="([\d.]+)"/g)].map(m => +m[1])
  assert.ok(w[tiny] < 1, `stroke ${w[tiny]} at t=${t.toFixed(3)}`)
})
test('brand: an og title word wider than the image is cut with an ellipsis', () => {
  assert.match(ogSvg({ title: 'Supercalifragilisticexpialidociousandmuchmuchlonger uses here' }), /data-line="0" data-ellipsis/)
})
