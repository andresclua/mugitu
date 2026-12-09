---
title: Words that light up
lead: A manifesto that reads itself to you: each word brightens as the scroll reaches it.
category: Text
tags: Scroll
word: read.
order: 6
---

```html demo
<p class="scroll-hint">scroll inside ↓</p>
<header class="intro"><p class="kicker">Why we build Common Ground</p></header>
<section class="read">
  <p class="manifesto">We think a neighbourhood is the people who say hello on the stairs. So we built a place to lend a ladder, find a sitter, and know who to call when the power goes out. No ads. No feeds. Just the street you live on.</p>
</section>
<section class="after"><p>Join 12,400 neighbours in 38 cities.</p><a class="cta" href="#" data-cta>Join your street</a></section>
```

```css demo
body { padding: 0; font-family: system-ui, sans-serif }
.intro { min-height: 60vh; display: grid; align-content: end; padding: 0 8vw 6vh }
.kicker { font: 600 13px ui-monospace, monospace; color: #fff447; margin: 0 }
.read { padding: 0 8vw }
.manifesto { font-size: clamp(30px, 4.6vw, 62px); line-height: 1.12; font-weight: 800; letter-spacing: -.025em; margin: 0; max-width: 20ch }
.after { min-height: 90vh; display: grid; place-items: center; font-size: 22px; color: #b3ae9f }
.cta { display: inline-block; margin-top: 18px; padding: 14px 24px; border-radius: 999px; background: #fff447; color: #050505; font: 700 16px system-ui, sans-serif; text-decoration: none }
```

```js demo
import { tweenFromTo } from 'mugitu'
import { split } from 'mugitu/split'
import 'mugitu/scroll'

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const { words } = split('.manifesto', 'words')
  tweenFromTo(words, {
    opacity: [0.15, 1],
    lag: 0.1,
    easing: 'linear',
    scroll: { el: '.manifesto', from: { element: 'top', screen: '75%' }, to: { element: 'bottom', screen: '45%' }, attached: true }
  })
}
```

`split` wraps each word in its own element and keeps the sentence readable for screen readers. `lag` staggers the words, and because the tween is attached to the scroll, scrolling back dims them again.
