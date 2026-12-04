# mugitu

A small animation library for the web. You only pay for what you import.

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
