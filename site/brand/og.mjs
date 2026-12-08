// lo que va en el <head> de cada página para compartirla e instalarla: iconos, theme-color, Open Graph y Twitter
export const DEFAULT_DESCRIPTION = 'mugitu is a small animation library for the web: tweens, sequences, scroll, split text, drag and physics. You only pay for what you import.'
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// el título de la imagen OG, sin los sufijos del sitio ni el "mugitu" del principio (la imagen ya lo lleva arriba)
export const ogTitle = t => { const a = t.replace(/ · mugitu docs$/, '').replace(/: mugitu example$/, ''), s = a.replace(/^mugitu(:\s*|\s+(?=cheatsheet|examples|docs))/, '')
  return s === a ? s : s.charAt(0).toUpperCase() + s.slice(1) }
// /docs/scroll/ → og/docs-scroll.png; / → og/home.png; /features/drag.html → og/features-drag.png
export const ogName = path => `og/${path.replace(/\.html$/, '').replace(/^\/+|\/+$/g, '').replace(/\//g, '-') || 'home'}.png`

export const headTags = ({ title, description, url, image }) => {
  const d = description || DEFAULT_DESCRIPTION
  return [
    '<link rel="icon" href="/favicon.svg" type="image/svg+xml">', '<link rel="icon" href="/favicon.ico" sizes="48x48">',
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png">', '<link rel="manifest" href="/site.webmanifest">', '<meta name="theme-color" content="#050505">',
    `<meta property="og:type" content="website">`, `<meta property="og:site_name" content="mugitu">`,
    `<meta property="og:title" content="${esc(title)}">`, `<meta property="og:description" content="${esc(d)}">`, `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:image" content="${esc(image)}">`, '<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">',
    '<meta name="twitter:card" content="summary_large_image">',
  ].join('\n')
}
