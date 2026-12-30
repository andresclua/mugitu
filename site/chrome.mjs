import { readFileSync } from 'node:fs'
import { markPaths, T0 } from './brand/mark.mjs'
// The nav and the footer of every page, from one place. site/build.mjs puts them in the generated pages and in the
// landing's HTML (where it finds <!--#nav--> and <!--#footer-->). Links are absolute; data-no-pagefold on every page
// Pagefold does not own (only / and /features/*.html are its pages).
export const DISCORD = 'https://discord.gg/Zjr6KRKGGF'
const NPM = 'https://www.npmjs.com/package/mugitu', INSTAGRAM = 'https://www.instagram.com/mugitujs/', GITHUB = 'https://github.com/andresclua/mugitu'
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const nf = ' data-no-pagefold'

// the copy button works with or without site.js
const copy = `<button type="button" class="btn copy" onclick="navigator.clipboard&&navigator.clipboard.writeText('npm i mugitu').then(()=>{this.lastChild.textContent='copied'})">npm i mugitu <span class="ok" aria-live="polite"></span></button>`

export const nav = () => `<nav aria-label="Main" id="nav" class="site-nav"><a class="logo" href="/"><svg data-mark viewBox="0 0 100 100" aria-hidden="true">${markPaths(T0)}</svg>mugitu</a>
<div class="links"><a href="/#features">Features</a><a href="/examples/"${nf}>Examples</a><a href="/docs/"${nf}>Docs</a><a href="/showcase"${nf}>Showcase</a><a href="/skill"${nf}>Skill</a><a href="${DISCORD}" rel="noopener">Join Discord</a></div>
${copy}</nav>`

const col = (h, links) => `<div><b>${h}</b>${links.map(([t, href, own]) => `<a href="${href}"${own ? '' : nf}>${t}</a>`).join('')}</div>`
export const footer = () => `<footer class="site-foot">
<div class="top">
<div class="about"><a class="logo" href="/"><svg viewBox="0 0 100 100" aria-hidden="true">${markPaths(T0)}</svg>mugitu</a>
<p class="say">Animate more. Download less.</p>
<p>A small, tree-shakeable animation library: tweens, sequences, scroll and more. Every feature is its own import.</p>
${copy}</div>
<div class="map" role="navigation" aria-label="Site map">
${col('Docs', [['Getting started', '/docs/getting-started'], ['Cheatsheet', '/cheatsheet/'], ['Core', '/docs/tween'], ['Scroll', '/docs/scroll'], ['Text', '/docs/split'], ['Shapes &amp; motion', '/docs/svg'], ['Interaction', '/docs/drag'], ['Physics', '/docs/physics'], ['Guides', '/docs/accessibility']])}
${col('Product', [['Features', '/#features', 1], ['Examples', '/examples/'], ['Easing editor', '/tools/easing'], ['Animation skill', '/skill'], ['Compare', '/compare'], ['Showcase', '/showcase'], ['Blog', '/blog'], ['Changelog', '/changelog']])}
${col('Community', [['Join Discord', DISCORD, 1], ['Instagram', INSTAGRAM, 1], ['GitHub', GITHUB, 1], ['Report a bug', GITHUB + '/issues', 1], ['npm', NPM, 1]])}
</div>
</div>
<div class="toys" role="group" aria-label="A toy: the letters of mugitu, made with mugitu/physics"><div class="pit">${[...'mugitu'].map(c => `<span class="l" aria-hidden="true">${c}</span>`).join('')}</div>
<p class="hint"><button type="button" class="shake">Shake</button></p></div>
<div class="fine"><span>© ${new Date().getFullYear()} mugitu · <a href="${GITHUB}/blob/main/LICENSE" rel="noopener">MIT License</a> · v${version}</span></div>
<script type="module" src="/foot.js"></script>
</footer>`
