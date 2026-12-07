// /compare, /compare/gsap, /compare/anime, /compare/motion: built from sizes.json (scripts/compare.mjs) and the speed
// benches in bench/ (numbers copied from their runs, with the date). Every number on these pages is measured.
import { readFile } from 'node:fs/promises'

const S = JSON.parse(await readFile(new URL('sizes.json', import.meta.url), 'utf8'))
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const NAME = { mugitu: 'mugitu', gsap: 'GSAP', anime: 'anime.js', motion: 'Motion' }
const LIBS = Object.keys(NAME)

// speed: mugitu's time ÷ the other library's time, from bench/*.mjs (median of 7 runs, CPU normal and 4× slower).
// [area, what was timed, other lib, ratio low, ratio high, bench]; null ratios: the bench only recorded a tie (within ±3 %)
const SPEED = [
  ['Tweens', '50 000 plain objects, 600 frames', 'gsap', 0.86, 0.86, 'node.mjs'],
  ['Tweens', 'DOM tweens (x, rotate, opacity), a frame', 'gsap', 0.93, 0.98, 'dom.mjs'],
  ['Scroll', '50 zones, a scroll frame (CPU 4× slower)', 'gsap', 0.98, 0.98, 'scroll.mjs'],
  ['Scroll', '50 zones with pin, a scroll frame (CPU 4× slower)', 'gsap', 0.94, 0.94, 'scroll.mjs'],
  ['Split', 'splitting text (chars, words, lines)', 'gsap', 0.74, 0.89, 'split.mjs'],
  ['Layout (FLIP)', '300 cards, the start', 'gsap', 0.05, 0.05, 'alter.mjs'],
  ['Layout (FLIP)', '300 cards, a frame halfway', 'gsap', 1.06, 1.06, 'alter.mjs'],
  ['SVG', 'drawing strokes, the start', 'gsap', 0.28, 0.28, 'svg.mjs'],
  ['SVG', 'drawing strokes, a frame', 'gsap', null, null, 'svg.mjs'],
  ['SVG', 'morphing, the start', 'gsap', 0.60, 0.60, 'svg.mjs'],
  ['SVG', 'morphing, a frame', 'gsap', 0.53, 0.53, 'svg.mjs'],
  ['Motion path', '300 elements, the start', 'gsap', 0.64, 0.64, 'path.mjs'],
  ['Motion path', '300 elements, a frame', 'gsap', 0.96, 0.96, 'path.mjs'],
  ['Text', 'writing text, the start', 'gsap', 0.65, 0.79, 'text.mjs'],
  ['Text', 'writing text, a frame', 'gsap', 0.87, 0.90, 'text.mjs'],
  ['Text', 'scrambling text, a frame', 'gsap', 0.91, 0.94, 'text.mjs'],
  ['Text', 'scrambling text, the start (accessible by default)', 'gsap', 1.26, 1.33, 'text.mjs'],
  ['Drag', '100 drags, the start', 'gsap', 0.08, 0.09, 'drag.mjs'],
  ['Drag', 'a frame of dragging', 'gsap', 0.95, 1.00, 'drag.mjs'],
  ['Drag', 'a frame of the throw (inertia)', 'gsap', 0.58, 0.58, 'drag.mjs'],
  ['Drag', '100 drags, the start', 'anime', 0.13, 0.13, 'drag.mjs'],
  ['Drag', 'a frame of dragging', 'anime', 0.15, 0.15, 'drag.mjs'],
  ['Gestures', '100 observers, the start', 'gsap', 0.52, 0.75, 'gesture.mjs'],
  ['Gestures', 'a frame of wheel events', 'gsap', null, null, 'gesture.mjs'],
  ['Gestures', 'a frame of dragging 100', 'gsap', 1.06, 1.07, 'gesture.mjs'],
  ['Physics', 'launching 300 elements, the start', 'gsap', 0.54, 0.56, 'physics.mjs'],
  ['Physics', 'launching 300 elements, a frame', 'gsap', 0.59, 0.60, 'physics.mjs']
]
const verdict = (lo, hi) => {
  if (lo == null) return ['tie', 'about the same']
  const m = (lo + hi) / 2
  if (m > 0.97 && m < 1.03 || (lo <= 1.03 && hi >= 0.97 && hi - lo < 0.1)) return ['tie', 'about the same']
  if (m < 1) return ['win', m <= 0.5 ? `${(1 / m) >= 10 ? Math.round(1 / m) : (1 / m).toFixed(1)}× faster` : `${Math.round((1 - m) * 100)} % faster`]
  return ['loss', `${Math.round((m - 1) * 100)} % slower`]
}
const ratio = (lo, hi) => lo == null ? 'within ±3 %' : lo === hi ? lo.toFixed(2) : `${lo.toFixed(2)}–${hi.toFixed(2)}`

// GSAP features mugitu leaves out on purpose: [module, GSAP feature, why, use instead]
const DROPPED = [
  ['svg', 'MorphSVG <code>precompile</code>', 'It only saves the pairing work when a morph starts.', 'Call <code>svg.match(a, b)</code> once and reuse the result.'],
  ['svg', 'MorphSVG <code>shapeIndex: "log"</code>', 'It prints the chosen start point to the console.', '<code>svg.match</code> returns <code>startPoint</code>: read it and set it.'],
  ['svg', 'MorphSVG <code>pathFilter</code> / <code>pointsFilter</code>', 'Hooks into the path before the morph; rarely used, and fixing them as API would freeze the algorithm.', 'Transform the path string before you pass it.'],
  ['svg', '<code>equalizeSegmentQuantity</code>, <code>smoothRawPath</code>, <code>getTotalSize</code>', 'Internal pieces of the morph; exposing them means never changing them.', '<code>svg.match</code> and <code>even</code>.'],
  ['svg', 'MorphSVG <code>map: 0.8</code> (a numeric threshold)', 'Not even in its own types; the default works.', '<code>pair: "position"</code> when the pairing looks wrong.'],
  ['svg', 'MorphSVG <code>smooth.persist</code>', 'One behavior only: the morph ends on the exact final path.', 'Nothing to do.'],
  ['svg', 'MorphSVG <code>prop</code> (morphing an object)', 'Undocumented.', '<code>on.frame(path)</code> to draw on canvas or WebGL.'],
  ['svg', 'Workarounds for old Edge and IE', 'Those browsers are gone.', 'Nothing to do.'],
  ['path', 'MotionPath <code>type: "cubic"</code>', 'Control points in an array are the same as writing <code>"M…C…"</code>, which <code>along</code> already takes.', 'Write the path string.'],
  ['path', 'MotionPath <code>useRadians</code>', 'mugitu always works in degrees.', 'Convert in <code>onUpdate</code> if you need radians.'],
  ['path', 'MotionPath <code>matrix</code> (undocumented)', 'Transforming the path by hand.', '<code>alignTo</code> or <code>svg.alignMatrix</code>.'],
  ['path', 'MotionPath <code>x</code> / <code>y</code> / <code>rotation</code> / <code>unitX</code> (undocumented)', 'They write left/top instead of a transform, which recomputes layout every frame.', 'mugitu always moves with transform.'],
  ['path', 'MotionPathHelper (visual editor)', 'A heavy development tool; it does not belong in a library you ship.', 'Draw the path in Figma or Illustrator.'],
  ['text', '<code>TextPlugin.splitInnerHTML(el)</code>', 'The inside of <code>write</code>.', '<code>split(el, "chars")</code> gives the pieces, keeping the HTML and an aria-label.'],
  ['text', '<code>emojiSafeSplit(text)</code>', 'A 1.7 kB regex; browsers ship <code>Intl.Segmenter</code>, which does the same for free. <code>write</code> and <code>scramble</code> keep emoji whole anyway.', '<code>Intl.Segmenter</code>.'],
  ['text', '<code>getText(el)</code>', 'It is <code>textContent</code> with small changes.', '<code>el.textContent</code>.'],
  ['drag', 'Draggable <code>type: "scroll"</code> (ScrollProxy)', '2.5 kB, and it wraps the element\'s children in a new div, which breaks CSS.', 'Lenis, or <code>drag</code> on scrollLeft/scrollTop without the bounce.'],
  ['drag', 'Draggable <code>type: "top,left"</code>', 'Moving with top/left recomputes layout every frame.', 'mugitu always drags with transform.'],
  ['drag', 'Draggable <code>force3D</code>', 'Browsers already promote the layer while a transform animates.', 'Nothing to do.'],
  ['drag', 'Draggable <code>onPressParams</code>, <code>callbackScope</code>…', 'They predate arrow functions.', 'Closures.'],
  ['drag', 'Draggable aliases <code>throwProps</code>, <code>resistance</code>, <code>handle</code>', 'One name per thing.', '<code>fling</code>, <code>weight</code>, the target itself.'],
  ['drag', 'MSPointer and listening to touch and mouse together', 'Internet Explorer 10.', 'Pointer events with <code>setPointerCapture</code>.'],
  ['drag', 'Draggable <code>onPressInit</code>', 'The same as <code>press</code>, milliseconds earlier.', '<code>on.press</code>.'],
  ['drag', 'Draggable <code>onDoubleClick</code>', 'The browser has <code>dblclick</code>.', '<code>el.addEventListener("dblclick", …)</code>.'],
  ['drag', 'Draggable <code>addEventListener</code> / <code>dispatchEvent</code> / <code>enabled(v)</code>', 'Three ways to do one thing.', '<code>on: { … }</code> and <code>enable()</code> / <code>disable()</code>.'],
  ['gesture', '<code>Observer.getAll</code> / <code>getById</code>', 'A global registry of instances.', 'Keep the value <code>gesture()</code> returns.'],
  ['gesture', 'Observer <code>allowClicks</code>, <code>onGestureStart/End</code>, <code>isNormalizer</code>', 'Internal pieces for <code>normalizeScroll</code>, which mugitu does not have either.', 'Nothing to do.'],
  ['core', '<code>registerEffect</code> / <code>effects</code>', 'Animations registered by name.', 'A plain function that returns a tween.'],
  ['core', '<code>exportRoot</code>', 'Puts everything running into one timeline, mostly for slow motion.', '<code>engine.timeScale</code>.'],
  ['core', '<code>callbackScope</code> / <code>*Params</code>', 'They predate arrow functions.', 'Closures.'],
  ['core', '<code>lazy</code>', 'Delays writes so reads and writes do not mix; mugitu\'s phased engine always does this.', 'Nothing to do.'],
  ['core', '<code>inherit</code>', 'Turns off inherited defaults.', 'Pass the value you want.'],
  ['core', '<code>smoothChildTiming</code>', 'Moves children when you change them live; confusing and rarely needed.', 'Build the sequence again.'],
  ['core', '<code>autoRemoveChildren</code>', 'A memory setting of the global timeline; mugitu has no global timeline.', 'Nothing to do.'],
  ['scroll', 'ScrollTrigger <code>normalizeScroll</code>', 'It takes over touch scrolling to work around iOS bugs; heavy and fragile.', 'Lenis.'],
  ['scroll', 'ScrollTrigger <code>scrollerProxy</code>', 'For fake-scroll libraries; Lenis moves the native scroll and does not need it.', 'Lenis.'],
  ['scroll', 'ScrollTrigger <code>saveStyles</code>', 'Saves inline styles to restore them.', '<code>scope(…).revert()</code> already restores them.'],
  ['utils', '<code>gsap.utils.pipe</code>', '<code>f(g(x))</code> is just as short.', 'Call the functions.'],
  ['utils', '<code>gsap.utils.unitize</code>', 'Wraps a function to keep the unit; very rare.', 'Add the unit in your function.'],
  ['utils', '<code>gsap.utils.checkPrefix</code>', '-webkit- prefixes; current browsers do not need them.', 'Nothing to do.']
]

const bars = (row, libs) => {
  const max = Math.max(...libs.map(l => row.libs[l]?.kB || 0))
  return libs.map(l => {
    const x = row.libs[l]
    return `<td class="${l}">${x ? `<span class="bar" style="--w:${(x.kB / max * 100).toFixed(1)}%"></span><b>${x.kB.toFixed(1)}</b> <small>${esc(x.imports)}</small>` : '<span class="na">not in the package</span>'}</td>`
  }).join('')
}
const sizeTable = libs => `<div class="tbl"><table class="cmp"><thead><tr><th>Job</th>${libs.map(l => `<th>${NAME[l]}</th>`).join('')}</tr></thead><tbody>
${S.jobs.filter(r => libs.some(l => l !== 'mugitu' && r.libs[l])).map(r => `<tr><th scope="row">${esc(r.job)}</th>${bars(r, libs)}</tr>`).join('\n')}</tbody></table></div>`
const times = (a, b) => b / a >= 1.95 ? `${(b / a).toFixed(1)} times` : `${Math.round((b / a - 1) * 100)} %`
const sizeVerdicts = lib => {
  const rows = S.jobs.filter(r => r.libs[lib]), w = rows.filter(r => r.libs.mugitu.kB < r.libs[lib].kB)
  const lo = Math.min(...rows.map(r => r.libs[lib].kB / r.libs.mugitu.kB)), hi = Math.max(...rows.map(r => r.libs[lib].kB / r.libs.mugitu.kB))
  return `<p class="verdict">For the ${rows.length} jobs both can do, mugitu is lighter in ${w.length}: ${NAME[lib]} downloads between ${lo.toFixed(1)} and ${hi.toFixed(1)} times as much.</p>`
}
const speedTable = lib => {
  const rows = SPEED.filter(r => r[2] === lib)
  if (!rows.length) return `<p>Not measured yet: no bench in <code>bench/</code> runs ${NAME[lib]}. Sizes above are measured; speed claims would not be.</p>`
  return `<div class="tbl"><table><thead><tr><th>Area</th><th>What was timed</th><th>mugitu ÷ ${NAME[lib]}</th><th>Verdict</th></tr></thead><tbody>
${rows.map(([a, w, , lo, hi, b]) => { const [k, t] = verdict(lo, hi); return `<tr><td>${a}</td><td>${w} <small>(${b})</small></td><td>${ratio(lo, hi)}</td><td class="v-${k}">${t}</td></tr>` }).join('\n')}</tbody></table></div>`
}
const speedSummary = lib => {
  const rows = SPEED.filter(r => r[2] === lib).map(r => verdict(r[3], r[4])[0]), n = k => rows.filter(x => x === k).length
  return rows.length ? `<p class="verdict">Of ${rows.length} timings, mugitu is faster in ${n('win')}, ties in ${n('tie')} and is slower in ${n('loss')}.</p>` : ''
}
const METHOD = `<h2 id="method">How this was measured</h2>
<ul><li><b>Size:</b> the same job written with each library (the code is in <code>scripts/compare.mjs</code>), bundled with esbuild (<code>--minify</code>, ESM, tree-shaken) and compressed with gzip -9. 1 kB = 1000 bytes. Measured on ${S.measured} with ${LIBS.map(l => `${NAME[l]} ${S.versions[l]}`).join(', ')}.</li>
<li><b>Speed:</b> the benches in <code>bench/</code>, in Chrome: the median of 7 interleaved runs, each the median of 9 in a fresh page, with the CPU at normal speed and 4× slower. A ratio below 1 means mugitu took less time. Within ±3 % is a tie.</li>
<li><b>Not the same features:</b> each import does the job in the row, not everything the library can do. "Not in the package" means the package has no way to do that job.</li></ul>`

const libPage = lib => ({
  path: `/compare/${lib}`, title: `mugitu vs ${NAME[lib]}: size and speed`,
  description: `mugitu and ${NAME[lib]} side by side: download size for the same jobs, measured speed, and what each one leaves out.`,
  body: `<header class="doc-h"><p class="crumb"><a href="/compare">compare</a> / ${lib}</p><h1>mugitu vs ${NAME[lib]}</h1>
<p class="lead">The same jobs, bundled and timed the same way. ${lib === 'gsap' ? 'mugitu follows GSAP\'s behavior on purpose: the same curves, the same scroll positions, the same timings, checked against it in the browser.' : ''}</p></header>
<div class="prose">
<h2 id="size">Size</h2>${sizeVerdicts(lib)}${sizeTable(['mugitu', lib])}
<h2 id="speed">Speed</h2>${speedSummary(lib)}${speedTable(lib)}
${lib === 'gsap' ? `<h2 id="left-out">What mugitu leaves out</h2><p>Each of these is a decision, not a gap still to fill: the reason, and what to use instead.</p>
<div class="tbl"><table><thead><tr><th>GSAP feature</th><th>Why not</th><th>Use instead</th></tr></thead><tbody>
${DROPPED.map(([m, f, w, u]) => `<tr><td>${f} <small>${m}</small></td><td>${w}</td><td>${u}</td></tr>`).join('\n')}</tbody></table></div>
<p>Each module's docs page lists the same rows under "Not supported".</p>` : ''}
${METHOD}</div>`
})

export default () => [{
  path: '/compare', title: 'Compare animation libraries: size and speed',
  description: 'mugitu, GSAP, anime.js and Motion doing the same jobs: download size measured the same way, speed from the same benches.',
  body: `<header class="doc-h"><h1>Compare</h1><p class="lead">Four libraries doing the same jobs: a tween, a scroll scene, split text, a layout change, a drag. Bundled and compressed the same way. Pick what fits your project.</p></header>
<div class="prose">
<h2 id="size">Size, in kB gzip</h2>
<p class="verdict">${LIBS.slice(1).map(l => { const r = S.jobs.filter(x => x.libs[l]); return `${NAME[l]} does ${r.length} of the ${S.jobs.length} jobs` }).join('; ')}. mugitu does all ${S.jobs.length} and is the lightest in ${S.jobs.filter(r => LIBS.every(l => !r.libs[l] || r.libs.mugitu.kB <= r.libs[l].kB)).length}.</p>
${sizeTable(LIBS)}
<h2 id="pages">Side by side</h2><ul>${LIBS.slice(1).map(l => `<li><a href="/compare/${l}">mugitu vs ${NAME[l]}</a></li>`).join('')}</ul>
${METHOD}</div>`
}, ...LIBS.slice(1).map(libPage)]
