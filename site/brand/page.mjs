// /brand: la marca de mugitu y cada archivo para usarla (logo, composiciones, color, tipografía, usos, redes, iconos).
// Fuera del sitemap y de los buscadores: noindex aquí, Disallow en robots.txt, y nada enlaza a esta página.
import { markPaths, cells, T0, COLORS } from './mark.mjs'
import { MARKS, SOCIAL } from './assets.mjs'

const svg = (inner, vb = '0 0 100 100', a = '') => `<svg viewBox="${vb}" aria-hidden="true"${a}>${inner}</svg>`
const dl = (f, label) => `<a class="btn" href="${f.startsWith('/') ? f : '/brand/' + f}" download>${label}</a>`
const tile = (bg, inner, label) => `<figure class="tile" style="background:${bg}">${svg(inner)}<figcaption>${label}</figcaption></figure>`

const VARIANTS = [
  ['primary', 'Primary', 'Yellow cells. The default, on dark grounds.', COLORS.black],
  ['on-light', 'On light', 'Black cells, for cream or white grounds.', COLORS.cream],
  ['mono-white', 'Mono white', 'Cream cells, on photos or colors where yellow clashes.', '#3b3a34'],
  ['mono-black', 'Mono black', 'Black cells, for one-color print.', '#ffffff'],
]
const LOCKUPS = [['horizontal', 'dark', COLORS.black], ['horizontal', 'light', COLORS.cream], ['stacked', 'dark', COLORS.black], ['stacked', 'light', COLORS.cream]]
const SWATCHES = [
  ['Yellow', COLORS.yellow, 'The mark, highlights, buttons.'], ['Black', COLORS.black, 'The ground of every page.'],
  ['Cream', COLORS.cream, 'Text on black; light grounds.'], ['Pink', COLORS.pink, 'Accent and the ink of the home. Never in the mark.'],
  ['Soft', COLORS.soft, 'Secondary text.'], ['Line', COLORS.line, 'Rules and borders.'],
]
const SOCIAL_INFO = {
  'avatar-1024.png': ['Profile picture', 'GitHub, npm, X, YouTube, Discord'], 'discord-icon-512.png': ['Discord server icon', 'Server Settings → Overview'],
  'github-preview.png': ['GitHub social preview', 'Repo Settings → Social preview'], 'x-header.png': ['X header', 'Profile → Edit profile'],
  'discord-banner.png': ['Discord server banner', 'Server Settings → Overview'], 'linkedin-cover.png': ['LinkedIn profile background', 'Your profile → camera on the banner'],
  'discord-invite-splash.png': ['Discord invite background', 'Server Settings → Overview (boosted servers)'], 'discord-profile-banner.png': ['Discord profile banner', 'User Settings → Profiles'],
  'linkedin-logo-400.png': ['LinkedIn page logo', 'Company page → Edit → Logo'], 'linkedin-company-cover.png': ['LinkedIn page cover', 'Company page → Edit → Cover image'],
  'linkedin-post.png': ['LinkedIn post image', 'Attach to a post or article'],
}

// construcción: el logo con su área de respeto (2 juntas = 10 unidades alrededor del dibujo)
const pts = cells(T0).flat(), pad = 3.5, box = [Math.min(...pts.map(p => p[0])) - pad, Math.min(...pts.map(p => p[1])) - pad, Math.max(...pts.map(p => p[0])) + pad, Math.max(...pts.map(p => p[1])) + pad]
const clear = `<rect x="${box[0] - 10}" y="${box[1] - 10}" width="${box[2] - box[0] + 20}" height="${box[3] - box[1] + 20}" fill="none" stroke="${COLORS.pink}" stroke-width=".6" stroke-dasharray="2 2"/><rect x="${box[0]}" y="${box[1]}" width="${box[2] - box[0]}" height="${box[3] - box[1]}" fill="none" stroke="${COLORS.soft}" stroke-width=".4"/>`

const Y = COLORS.yellow
const DONTS = [
  ['Rotate it', `<g transform="rotate(40 50 50)">${markPaths(T0)}</g>`, COLORS.black],
  ['Stretch it', `<g transform="translate(-25 12) scale(1.5 .75)">${markPaths(T0)}</g>`, COLORS.black],
  ['Color the cells one by one', cells(T0).map((p, i) => `<path d="M${p.map(q => q.map(v => v.toFixed(1)).join(',')).join('L')}Z" fill="${[Y, COLORS.pink, '#4fb286', '#3b82f6'][i]}" stroke="${[Y, COLORS.pink, '#4fb286', '#3b82f6'][i]}" stroke-width="7" stroke-linejoin="round"/>`).join(''), COLORS.black],
  ['Add outlines or shadows', `<g style="filter:drop-shadow(4px 6px 0 ${COLORS.pink})">${markPaths(T0).replaceAll(`fill="${Y}"`, 'fill="none"')}</g>`, COLORS.black],
  ['Yellow on a light ground', markPaths(T0), COLORS.cream],
  ['Close the gaps', markPaths(T0).replace(/stroke-width="7"/g, 'stroke-width="13"'), COLORS.black],
]

export default async () => ({
  path: '/brand', title: 'mugitu brand', description: 'The mugitu logo, colors and type, and every file to use them.',
  head: '<meta name="robots" content="noindex, nofollow">\n<link rel="stylesheet" href="/brand/brand.css">\n<script src="/brand/brand.js" defer></script>',
  body: `<div class="brand">
<header class="b-hero">
  <div class="b-live">${svg(markPaths(T0), '0 0 100 100', ' data-live')}<button class="btn ghost" type="button" data-pause aria-pressed="false">Pause</button></div>
  <div><h1>mugitu brand</h1>
  <p class="lead">The mark is a drop split into cells that never sit still: one library, made of the modules you pick. Here is everything to use it, ready to download.</p>
  <p class="row">${dl('mugitu-brand.zip', 'Download everything (.zip)')}</p></div>
</header>

<section><h2>The mark</h2><p class="lead">Four colorways, transparent background. Pick the one that reads on your ground.</p>
<div class="grid4">${VARIANTS.map(([k, name, use, bg]) => `<article class="card">${tile(bg, markPaths(T0, { color: MARKS[k] }), name)}<p>${use}</p><p class="row">${dl(`mugitu-mark-${k}.svg`, 'SVG')}${dl(`mugitu-mark-${k}.png`, 'PNG')}<button class="btn ghost" type="button" data-copy-file="/brand/mugitu-mark-${k}.svg">Copy SVG</button></p></article>`).join('')}</div></section>

<section><h2>Mark and word</h2><p class="lead">The word is Schibsted Grotesk Black, outlined in the files, so it looks the same without the font installed.</p>
<div class="grid2">${LOCKUPS.map(([k, m, bg]) => `<article class="card"><figure class="tile wide" style="background:${bg}"><img src="/brand/mugitu-lockup-${k}-${m}.svg" alt="mugitu ${k} lockup for ${m} grounds"></figure><p>${k[0].toUpperCase() + k.slice(1)}, for ${m} grounds.</p><p class="row">${dl(`mugitu-lockup-${k}-${m}.svg`, 'SVG')}${dl(`mugitu-lockup-${k}-${m}.png`, 'PNG')}</p></article>`).join('')}</div></section>

<section class="split"><div><h2>Construction</h2>
<p>The drop is cut into four cells along the lines halfway between their centers, with an even gap and rounded corners. Keep clear space of <b>two gaps</b> on every side (pink line): nothing else goes inside it.</p>
<p>Smallest sizes: <b>16 px</b> for the mark alone (the favicon uses wider gaps so the cells still read) and <b>80 px</b> wide for the horizontal lockup.</p>
<p class="row sizes"><span>${svg(markPaths(T0, { small: true }), '0 0 100 100', ' width="16" height="16"')} 16 px</span><span><img src="/brand/mugitu-lockup-horizontal-dark.svg" alt="" width="80"> 80 px</span></p></div>
<figure class="tile big" style="background:${COLORS.black}">${svg(clear + markPaths(T0), '-25 -25 150 150')}</figure></section>

<section class="split"><div><h2>Motion</h2>
<p>The mark is alive: the drop changes shape and the cells trade places, slowly. On the site it moves while you point at it and during each page change, then rests where it stopped. Drag to scrub through time.</p>
<label class="scrub" for="b-t">Time <input id="b-t" type="range" min="0" max="40" step="0.01" value="${T0}"></label></div>
<figure class="tile big" style="background:${COLORS.black}">${svg(markPaths(T0), '0 0 100 100', ' data-scrub')}</figure></section>

<section><h2>Color</h2>
<div class="swatches">${SWATCHES.map(([n, hex, use]) => `<article class="sw"><i style="background:${hex}"></i><b>${n}</b><code>${hex}</code><p>${use}</p><button class="btn ghost" type="button" data-copy="${hex}">Copy</button></article>`).join('')}</div></section>

<section><h2>Type</h2>
<div class="grid2"><article class="card type"><p class="t-display">Animate more, download less.</p><p><b>Schibsted Grotesk</b> · 400, 600, 900. Headlines and the word. <a href="https://fonts.google.com/specimen/Schibsted+Grotesk">Google Fonts</a></p></article>
<article class="card type"><p class="t-mono">tweenTo('.box', { x: 200 })</p><p><b>JetBrains Mono</b> · 400, 600. Code and small labels. <a href="https://fonts.google.com/specimen/JetBrains+Mono">Google Fonts</a></p></article></div></section>

<section><h2>Use it like this</h2>
<div class="grid4 dos">${tile(COLORS.black, markPaths(T0), 'Yellow on dark')}${tile(COLORS.cream, markPaths(T0, { color: COLORS.black }), 'Black on light')}</div>
<h3>Not like this</h3>
<div class="grid3 donts">${DONTS.map(([label, inner, bg]) => tile(bg, inner, label)).join('')}</div></section>

<section><h2>Profiles and social</h2><p class="lead">Each image at the size the network asks for.</p>
<div class="social">${SOCIAL.map(([f, W, H]) => { const [name, where] = SOCIAL_INFO[f]; return `<article class="card"><figure class="shot" style="aspect-ratio:${W}/${H}"><img src="/brand/social/${f}" alt="${name}" loading="lazy"></figure><p><b>${name}</b> · ${W}×${H}<br><span class="soft">${where}</span></p><p class="row">${dl(`social/${f}`, 'PNG')}</p></article>` }).join('')}</div></section>

<section><h2>Icons and link previews</h2>
<div class="previews">
  <article class="card"><div class="tab"><img src="/favicon.svg" alt="" width="16" height="16"><span>mugitu: animate more, download less</span></div><p>Browser tab: <code>favicon.svg</code>, <code>favicon.ico</code>.</p><p class="row">${dl('/favicon.svg', 'SVG')}${dl('/favicon.ico', 'ICO')}</p></article>
  <article class="card"><div class="phone"><img src="/apple-touch-icon.png" alt="" width="72" height="72"><span>mugitu</span></div><p>Home screen icon, 180×180, and app icons 192 and 512.</p><p class="row">${dl('/apple-touch-icon.png', 'PNG 180')}${dl('/icon-192.png', 'PNG 192')}${dl('/icon-512.png', 'PNG 512')}</p></article>
  ${[['home', 'mugitu: animate more, download less'], ['docs-scroll', 'Scroll · mugitu docs']].map(([f, t]) => `<article class="card"><figure class="shot link"><img src="/og/${f}.png" alt="" loading="lazy"><figcaption><b>${t}</b><span>mugitu.js.org</span></figcaption></figure><p>Shared link: every page gets its own image with its title, made on each build.</p></article>`).join('')}
</div></section>

<footer class="b-foot"><p>The code of mugitu is MIT. Use the mark to talk about mugitu, link to it or show you build with it; don't use it to make another project look like mugitu.</p></footer>
</div>`,
})
