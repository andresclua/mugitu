// recursos de marca generados en cada build desde la geometría del logo (mark.mjs): favicons, iconos de app, logos y
// composiciones con la palabra para descargar, imágenes para perfiles y redes. SVG → PNG con resvg (sin navegador). Todo
// texto va convertido a trazados con opentype, así resvg no necesita fuentes y los SVG descargables no dependen de nada.
import { Resvg } from '@resvg/resvg-js'
import opentype from 'opentype.js'
import { readFileSync } from 'node:fs'
import { mkdir, writeFile, rename, rm } from 'node:fs/promises'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { markPaths, markSvg, COLORS, T0 } from './mark.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const load = f => { const b = readFileSync(join(here, 'fonts', f)); return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) }
const FONTS = { display: load('SchibstedGrotesk-Black.ttf'), mono: load('JetBrainsMono-Regular.ttf') }
export const TAGLINE = 'Animate more, download less.'
const { yellow: Y, black: K, cream: C, soft: S } = COLORS

// texto en trazados: { d, width }; tracking en em (la palabra usa -0.04)
// trazado → texto propio: toPathData de opentype escribe NaN con algunas coordenadas (p. ej. una u en x≈786)
const n2 = v => +v.toFixed(2)
const pathData = cs => cs.map(c => c.type === 'Z' ? 'Z' : c.type === 'Q' ? `Q${n2(c.x1)} ${n2(c.y1)} ${n2(c.x)} ${n2(c.y)}` : c.type === 'C' ? `C${n2(c.x1)} ${n2(c.y1)} ${n2(c.x2)} ${n2(c.y2)} ${n2(c.x)} ${n2(c.y)}` : `${c.type}${n2(c.x)} ${n2(c.y)}`).join('')
export const wordPath = (text, size, { font = 'display', tracking = font === 'display' ? -0.04 : 0, x = 0, y = 0 } = {}) => {
  const f = FONTS[font], k = size / f.unitsPerEm, gs = f.stringToGlyphs(text); let pen = x; const d = []
  gs.forEach((g, i) => { d.push(pathData(g.getPath(pen, y, size).commands)); pen += g.advanceWidth * k + (i < gs.length - 1 ? f.getKerningValue(g, gs[i + 1]) * k + tracking * size : 0) })
  return { d: d.join(''), width: pen - x }
}
export const metrics = (size, font = 'display') => { const f = FONTS[font], k = size / f.unitsPerEm, o = f.tables.os2
  return { x: o.sxHeight * k, cap: o.sCapHeight * k, asc: f.ascender * k, desc: -f.descender * k } }
// el logo colocado: esquina (x, y), lado s
export const placeMark = (x, y, s, color = Y, t = T0) => `<g transform="translate(${x} ${y}) scale(${s / 100})">${markPaths(t, { color })}</g>`
export const png = (svg, width) => new Resvg(svg, { fitTo: { mode: 'width', value: width }, font: { loadSystemFonts: false } }).render().asPng()
const svgDoc = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`

// logo + palabra: horizontal (caja del logo 1.1 em a la izquierda, a 0.1 em de la palabra, centrado en la altura de x; el
// dibujo deja aire dentro de su caja, así que a la vista mide ~0.8 em y queda a ~0.25 em, como en el laboratorio) o apilado
export const lockup = (kind, mark, word) => {
  const F = 100, m = metrics(F), w = wordPath('mugitu', F), pad = 12
  if (kind === 'horizontal') {
    const s = 1.1 * F, top = pad + Math.max(0, m.cap - (m.x / 2 + s / 2)), base = top + m.x / 2 + s / 2, mx = pad, wx = pad + s + 0.1 * F
    const H = Math.ceil(base + m.desc * 0.8 + pad), W = Math.ceil(wx + w.width + pad)
    return svgDoc(W, H, placeMark(mx, base - m.x / 2 - s / 2, s, mark) + `<path d="${wordPath('mugitu', F, { x: wx, y: base }).d}" fill="${word}"/>`)
  }
  const s = 1.7 * F, W = Math.ceil(Math.max(s, w.width) + 2 * pad), base = pad + s + 0.3 * F + m.cap, H = Math.ceil(base + m.desc * 0.8 + pad)
  return svgDoc(W, H, placeMark((W - s) / 2, pad, s, mark) + `<path d="${wordPath('mugitu', F, { x: (W - w.width) / 2, y: base }).d}" fill="${word}"/>`)
}

// banner para redes: fondo negro, el logo grande cortado por la derecha, la palabra y la frase a la izquierda.
// tx y ty (fracciones) colocan el texto; en X y LinkedIn va arriba, porque la foto de perfil tapa el cuarto inferior izquierdo
export const banner = (W, H, { tx = 0.07, ty = 0.5 } = {}) => {
  const s = Math.min(H * 1.35, W * 0.62), size = Math.min(H * 0.24, W * 0.11), m = metrics(size), base = H * ty + m.cap / 2 - size * 0.12
  return svgDoc(W, H, `<rect width="${W}" height="${H}" fill="${K}"/>${placeMark(W - s * 0.62, (H - s) / 2, s)}`
    + `<path d="${wordPath('mugitu', size, { x: W * tx, y: base }).d}" fill="${C}"/>`
    + `<path d="${wordPath(TAGLINE, size * 0.3, { x: W * tx + size * 0.04, y: base + size * 0.5, tracking: -0.01 }).d}" fill="${S}"/>`)
}

// imagen OG de una página (1200×630): "mugitu" pequeño arriba, el título grande (2 líneas como mucho, con … si no cabe),
// la dirección abajo y el logo grande cortado por la derecha
export const ogSvg = ({ title, url = 'mugitu.js.org' }) => {
  const W = 1200, H = 630, s = H * 1.1, x0 = 72, maxW = W - s * 0.55 + s * 0.12 - x0 - 40
  // el tamaño más grande (84, 72, 62 o 56) en que el título cabe en 2 líneas; si ni así, 56 con … al final
  const wrap = size => { const fit = t => wordPath(t, size, { tracking: -0.02 }).width <= maxW, lines = []
    for (const w of title.split(/\s+/).filter(Boolean)) { const cur = lines.at(-1); if (cur !== undefined && fit(cur + ' ' + w)) lines[lines.length - 1] = cur + ' ' + w; else lines.push(w) }
    return { size, fit, lines, ok: lines.length <= 2 && lines.every(fit) } }
  const r = [84, 72, 62, 56].map(wrap).find(r => r.ok) || wrap(56), { size, fit } = r, lh = size * 1.05
  // se corta con … la última línea si sobra texto, y cualquier línea que no quepa (una palabra sola más ancha que la imagen)
  const shown = r.lines.slice(0, 2), cut = shown.map((l, i) => !fit(l) || (!r.ok && i === shown.length - 1))
  shown.forEach((l, i) => { if (!cut[i]) return; while (l.length > 1 && !fit(l + '…')) l = l.slice(0, -1).trimEnd(); shown[i] = l + '…' })
  const top = H / 2 - (shown.length * lh) / 2 + size * 0.78
  return svgDoc(W, H, `<rect width="${W}" height="${H}" fill="${K}"/>${placeMark(W - s * 0.55, (H - s) / 2, s)}`
    + `<path d="${wordPath('mugitu', 44, { x: x0, y: 96 }).d}" fill="${S}"/>`
    + shown.map((l, i) => `<path data-line="${i}"${cut[i] ? ' data-ellipsis=""' : ''} d="${wordPath(l, size, { x: x0, y: top + i * lh, tracking: -0.02 }).d}" fill="${C}"/>`).join('')
    + `<path d="${wordPath(url, 26, { font: 'mono', x: x0, y: H - 64 }).d}" fill="${S}"/>`)
}

// contenedor ICO con PNG dentro (cabecera 6 B + 16 B por imagen)
const ico = imgs => { const head = Buffer.alloc(6 + 16 * imgs.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(imgs.length, 4); let off = head.length
  imgs.forEach(([px, b], i) => { const e = 6 + 16 * i; head[e] = px % 256; head[e + 1] = px % 256; head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6); head.writeUInt32LE(b.length, e + 8); head.writeUInt32LE(off, e + 12); off += b.length })
  return Buffer.concat([head, ...imgs.map(i => i[1])]) }

export const MARKS = { primary: Y, 'on-light': K, 'mono-white': C, 'mono-black': K }
export const SOCIAL = [
  ['avatar-1024.png', 1024, 1024], ['discord-icon-512.png', 512, 512], ['github-preview.png', 1280, 640, {}],
  ['x-header.png', 1500, 500, { tx: 0.3, ty: 0.42 }], ['discord-banner.png', 960, 540, {}], ['linkedin-cover.png', 1584, 396, { tx: 0.3, ty: 0.42 }],
  ['discord-invite-splash.png', 1920, 1080, {}], ['discord-profile-banner.png', 680, 240, {}],
  ['linkedin-logo-400.png', 400, 400], ['linkedin-company-cover.png', 1128, 191, { tx: 0.3 }], ['linkedin-post.png', 1200, 627, {}],
]

export const writeAssets = async dir => { const out = resolve(dir) // zip corre con cwd dentro de out: la ruta tiene que ser absoluta
  const done = [], put = async (f, data) => { await mkdir(dirname(join(out, f)), { recursive: true }); await writeFile(join(out, f), data); done.push(f) }
  // iconos del sitio: celdas amarillas, junta ancha, sobre baldosa negra
  const fav = markSvg({ bg: K, radius: 22, small: true })
  await put('favicon.svg', fav)
  await put('favicon.ico', ico([16, 32, 48].map(px => [px, png(fav, px)])))
  await put('apple-touch-icon.png', png(markSvg({ bg: K }), 180))
  const tile = markSvg({ bg: K, radius: 22 })
  await put('icon-192.png', png(tile, 192)); await put('icon-512.png', png(tile, 512))
  await put('icon-maskable-512.png', png(svgDoc(100, 100, `<rect width="100" height="100" fill="${K}"/>${placeMark(20, 20, 60)}`), 512))
  await put('site.webmanifest', JSON.stringify({ name: 'mugitu', short_name: 'mugitu', start_url: '/', display: 'browser', background_color: K, theme_color: K,
    icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] }, null, 2))
  // logos y composiciones para descargar (fondo transparente)
  for (const [v, col] of Object.entries(MARKS)) { const svg = markSvg({ color: col }); await put(`brand/mugitu-mark-${v}.svg`, svg); await put(`brand/mugitu-mark-${v}.png`, png(svg, 1024)) }
  for (const kind of ['horizontal', 'stacked']) for (const [mode, mark, word] of [['dark', Y, C], ['light', K, K]]) {
    const svg = lockup(kind, mark, word); await put(`brand/mugitu-lockup-${kind}-${mode}.svg`, svg); await put(`brand/mugitu-lockup-${kind}-${mode}.png`, png(svg, kind === 'horizontal' ? 1600 : 1200))
  }
  // perfiles y redes
  for (const [f, W, H, opt] of SOCIAL) await put(`brand/social/${f}`, png(opt ? banner(W, H, opt) : markSvg({ bg: K }), W))
  // /brand y los iconos de la raíz en un zip (si el sistema tiene zip; Netlify lo tiene)
  try { const tmp = join(out, '.brand.zip'); await rm(tmp, { force: true })
    execFileSync('zip', ['-qr', tmp, 'brand', 'favicon.svg', 'favicon.ico', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'site.webmanifest', '-x', '*.zip'], { cwd: out })
    await rename(tmp, join(out, 'brand/mugitu-brand.zip')); done.push('brand/mugitu-brand.zip') }
  catch (e) { console.warn('brand: zip not available, skipping mugitu-brand.zip') }
  return done
}

