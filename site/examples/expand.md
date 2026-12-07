---
title: Image to full screen
lead: A small picture grows until it fills the screen.
category: Expand
tags: Scroll, Pin
order: 1
---

```html demo
<p class="scroll-hint">scroll inside ↓</p>
<div class="space"></div>
<section class="hero"><div class="pic"></div></section>
<div class="space"></div>
```

```js demo
import { tweenTo } from 'mugitu'
import 'mugitu/scroll'

tweenTo('.pic', { scale: 3, scroll: { el: '.hero', attached: true } })
```
