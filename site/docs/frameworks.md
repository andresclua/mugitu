---
title: React, Vue and Angular
description: Use mugitu inside components: the useMugitu hook for React, and the same three-line pattern for Vue and Angular, with cleanup on unmount.
group: Start
order: 2
import: import { useMugitu } from 'mugitu/react'
size: +0.27 kB gz over the core (React hook)
---

## The rule

Every framework follows one rule: **create a component's animations inside a [scope](/docs/getting-started#clean-up-with-scope) rooted at the component's element, and revert the scope when the component goes away.**

- `root` makes text selectors like `'.title'` match only inside this component, so two copies of the same component never animate each other.
- `revert()` stops and undoes everything the component made: tweens, sequences, scroll zones, splits, drags.

React gets a small hook. Vue and Angular need no package: the pattern is three lines with their own lifecycle hooks.

## React

```jsx
import { useRef } from 'react'
import { tweenFrom, tweenTo } from 'mugitu'
import { useMugitu } from 'mugitu/react'

function Hero() {
  const root = useRef(null)
  const { wrap } = useMugitu(() => {
    tweenFrom('.title', { y: 40, opacity: 0 })
  }, { root, deps: [] })

  const spin = wrap(() => tweenTo('.title', { rotate: 360 }))
  return <section ref={root}><h1 className="title" onClick={spin}>Hi</h1></section>
}
```

`useMugitu(fn, options)` returns `{ scope, wrap }`.

| option | type | default | what it does |
|---|---|---|---|
| `root` | a ref or an `Element` | none | selectors inside `fn` and inside wrapped handlers match only inside it |
| `deps` | array | `[]` | when a value changes, everything is reverted and `fn` runs again |

- **No flash.** `fn` runs in `useLayoutEffect`, before the browser paints. On the server it is not run and React prints no warning.
- **Cleanup.** On unmount, and before `fn` runs again for new `deps`, the scope is reverted.
- **StrictMode.** React mounts twice in development; the first mount is reverted completely, so nothing runs twice.
- **Event handlers.** Anything created later, in a click or a timer, belongs to the scope only if it runs through `wrap`. `wrap` returns the same function on every render.
- `react` is an optional peer dependency (16.8 or newer). The hook adds 0.27 kB gz.

## Vue

```vue
<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { scope, tweenFrom, tweenTo } from 'mugitu'

const root = ref(null)
let s
onMounted(() => { s = scope(() => tweenFrom('.title', { y: 40, opacity: 0 }), { root: root.value }) })
onBeforeUnmount(() => s.revert())
const spin = () => s.add(() => tweenTo('.title', { rotate: 360 }))
</script>

<template>
  <section ref="root"><h1 class="title" @click="spin">Hi</h1></section>
</template>
```

- Pass `root.value`, the element. A Vue ref is not a React ref, and by `onMounted` the element exists.
- `s.add(fn)` runs `fn` inside the scope, so what a handler creates is reverted too.
- To redo the animation when some state changes, `watch` it: `s.revert()` then `s.add(...)`.

## Angular

```ts
import { Component, ElementRef, NgZone, OnDestroy, AfterViewInit, ViewChild, inject } from '@angular/core'
import { scope, tweenFrom, tweenTo, type Scope } from 'mugitu'

@Component({
  selector: 'app-hero',
  template: `<section #root><h1 class="title" (click)="spin()">Hi</h1></section>`
})
export class Hero implements AfterViewInit, OnDestroy {
  @ViewChild('root') root!: ElementRef<HTMLElement>
  private zone = inject(NgZone)
  private s?: Scope

  ngAfterViewInit() {
    this.zone.runOutsideAngular(() => {
      this.s = scope(() => tweenFrom('.title', { y: 40, opacity: 0 }), { root: this.root.nativeElement })
    })
  }
  spin() { this.zone.runOutsideAngular(() => this.s?.add(() => tweenTo('.title', { rotate: 360 }))) }
  ngOnDestroy() { this.s?.revert() }
}
```

- `runOutsideAngular` keeps the frame loop from running change detection 60 times a second. Without zone.js (zoneless apps) you can leave it out.
- `ngAfterViewInit` is the first hook where `#root` exists.

## Server rendering

Importing mugitu on the server is safe: nothing touches `window` or `document` until an animation is created. Create animations only on the client: in React the hook already does this; in Vue use `onMounted`; in Angular use `ngAfterViewInit` or `afterNextRender`.

## Related

- [Getting started](/docs/getting-started#clean-up-with-scope): scope, add, wrap and root
- [Accessibility](/docs/accessibility): honor reduced motion with `responsive`
