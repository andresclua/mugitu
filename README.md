<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://mugitu.js.org/brand/mugitu-lockup-horizontal-dark.svg">
    <img src="https://mugitu.js.org/brand/mugitu-lockup-horizontal-light.svg" alt="mugitu" width="240">
  </picture>
</h1>

**Animate more, download less.** A small animation library for the web. You only pay for what you import.

[![npm](https://img.shields.io/npm/v/mugitu?color=fff447&labelColor=050505)](https://www.npmjs.com/package/mugitu) [![license](https://img.shields.io/npm/l/mugitu?color=fff447&labelColor=050505)](LICENSE)

[Docs](https://mugitu.js.org/docs/) · [Examples](https://mugitu.js.org/examples/) · [Cheatsheet](https://mugitu.js.org/cheatsheet/) · [Discord](https://discord.gg/Ffa4dqaUk)

```sh
npm install mugitu
```

```js
import { tweenTo, sequence } from 'mugitu'

tweenTo('.box', { x: 200, rotate: 90, duration: 1, easing: 'out3' })

sequence()
  .tweenFrom('.title', { y: 40, autoAlpha: 0 })
  .tweenFrom('.nav a', { y: -20, lag: 0.05 }, '-=0.3')
```

Docs and examples: https://mugitu.js.org

MIT
