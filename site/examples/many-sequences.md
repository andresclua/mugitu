---
title: Many sequences, one panel
lead: A dashboard where six widgets each run their own sequence. Open devtools and pick any one of them by name to scrub, loop or slow it down on its own.
category: Sequence
tags: Sequence, Devtools, Split
word: debug.
order: 27
---

```html demo
<button type="button" class="open" data-cta>Show / hide devtools</button>
<div class="wall">
  <div class="w" id="loader"><code>loader</code><div class="dots"><i></i><i></i><i></i></div></div>
  <div class="w" id="toast"><code>toast</code><div class="msg"><b></b>Saved to your library</div></div>
  <div class="w" id="chart"><code>chart</code><strong>0</strong><div class="bars"><i style="height:40%"></i><i style="height:75%"></i><i style="height:55%"></i><i style="height:95%"></i><i style="height:65%"></i><i style="height:85%"></i></div></div>
  <div class="w" id="menu"><code>menu</code><div class="m"><div class="burger"><span class="l1"></span><span class="l2"></span><span class="l3"></span></div><ul><li>Docs</li><li>Examples</li><li>Blog</li></ul></div></div>
  <div class="w" id="like"><code>like</code><div class="heart">♥</div><i class="s"></i><i class="s"></i><i class="s"></i><i class="s"></i><i class="s"></i><i class="s"></i></div>
  <div class="w" id="stack"><code>stack</code><div class="list"><div class="n">New comment on your post</div><div class="n">Build passed in 42 s</div><div class="n">3 people starred your repo</div></div></div>
</div>
```

```css demo
body { padding: 24px; display: block }
.wall { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px }
.w { position: relative; height: 180px; border: 1px solid #262626; border-radius: 14px; background: #121212; overflow: hidden; display: grid; place-items: center }
.w > code { position: absolute; left: 12px; top: 10px; font: 12px ui-monospace, monospace; color: #777 }
.dots { display: flex; gap: 10px } .dots i { width: 16px; height: 16px; border-radius: 50%; background: #fff447 }
.msg { display: flex; gap: 10px; align-items: center; background: #1f1f1f; border: 1px solid #333; padding: 12px 16px; border-radius: 10px }
.msg b { width: 22px; height: 22px; border-radius: 50%; background: #5bd98a }
.bars { display: flex; align-items: flex-end; gap: 8px; height: 90px } .bars i { width: 18px; background: #fff447; border-radius: 4px 4px 0 0; transform-origin: bottom }
#chart strong { position: absolute; right: 14px; top: 8px; font-size: 20px }
.m { display: flex; gap: 24px } .burger { display: grid; gap: 5px; padding-top: 4px } .burger span { width: 28px; height: 3px; background: #eee; border-radius: 2px }
.m ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px } .m li { color: #fff447 }
.heart { font-size: 56px; color: #555; line-height: 1 }
.s { position: absolute; width: 8px; height: 8px; border-radius: 50%; background: #ff5ca8; left: calc(50% - 4px); top: calc(50% - 4px); opacity: 0 }
.list { display: grid; gap: 8px; width: 190px } .n { background: #1f1f1f; border: 1px solid #333; border-radius: 10px; padding: 9px 12px; font-size: 13px }
.open { margin-bottom: 16px; padding: 12px 22px; border: 0; border-radius: 999px; background: #fff447; color: #050505; font: 700 15px system-ui, sans-serif; cursor: pointer }
```

```js demo
import { sequence } from 'mugitu'
import { devtools } from 'mugitu/devtools'

// Devtools names a sequence by its first label. Start each one with
// .label('name') and it shows up by that name in the panel's menu.
const loop = { repeat: -1, repeatDelay: 0.6, defaults: { easing: 'out3' } }

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  sequence({ repeat: -1, defaults: { easing: 'inOut2' } })
    .label('loader')
    .tweenTo('.dots i', { y: -18, duration: 0.3, lag: 0.12, repeat: 1, yoyo: true })

  sequence({ ...loop, repeatDelay: 1 })
    .label('toast')
    .tweenFromTo('.msg', { x: [260, 0], autoAlpha: [0, 1], duration: 0.5 })
    .tweenFrom('.msg b', { scale: 0, duration: 0.3, easing: 'outBack' }, '-=0.2')
    .tweenTo('.msg', { x: 260, autoAlpha: 0, duration: 0.4, easing: 'in2' }, '+=1.4')

  const total = { v: 0 }, out = document.querySelector('#chart strong')
  sequence(loop)
    .label('chart')
    .tweenFromTo('.bars i', { scaleY: [0, 1], duration: 0.6, lag: 0.08 })
    .tweenFromTo(total, { v: [0, 1284], duration: 1, easing: 'out2',
      onUpdate: () => { out.textContent = Math.round(total.v).toLocaleString('en') } }, '<0.2')
    .tweenTo('.bars i', { scaleY: 0, duration: 0.3, lag: 0.03 }, '+=1.2')

  sequence({ ...loop, yoyo: true, repeatDelay: 0.8 })
    .label('menu')
    .tweenTo('.l1', { y: 8, rotate: 45, duration: 0.35 })
    .tweenTo('.l2', { scaleX: 0, duration: 0.2 }, '<')
    .tweenTo('.l3', { y: -8, rotate: -45, duration: 0.35 }, '<')
    .tweenFromTo('.m li', { x: [-24, 0], autoAlpha: [0, 1], duration: 0.35, lag: 0.07 }, '-=0.1')

  const like = sequence(loop)
    .label('like')
    .tweenTo('.heart', { scale: 0.7, duration: 0.15, easing: 'in2' })
    .tweenTo('.heart', { scale: 1.25, color: '#ff5ca8', duration: 0.25, easing: 'outBack' })
  const sparks = [[0, -40], [35, -20], [35, 20], [0, 40], [-35, 20], [-35, -20]]
  document.querySelectorAll('.s').forEach((s, i) => like.tweenFromTo(s,
    { x: [0, sparks[i][0]], y: [0, sparks[i][1]], autoAlpha: [1, 0], scale: [1, 0.4], duration: 0.5 }, '<'))
  like.tweenTo('.heart', { scale: 1, color: '#555', duration: 0.4 }, '+=0.6')

  sequence(loop)
    .label('stack')
    .tweenFromTo('.n', { y: [60, 0], x: [0, 0], autoAlpha: [0, 1], scale: [0.9, 1], duration: 0.45, lag: 0.25, easing: 'outBack' })
    .tweenTo('.n', { x: 200, autoAlpha: 0, duration: 0.35, lag: { each: 0.08, from: 'end' }, easing: 'in2' }, '+=1')
}

document.querySelector('.open').onclick = () => devtools.toggle()
```

Six widgets, six sequences, each looping on its own. Every sequence starts with `.label('name')`: devtools uses a sequence's first label as its name, so the **Animation** menu lists `loader`, `toast`, `chart`, `menu`, `like` and `stack` instead of six entries called `sequence`. Pick one and the timeline shows only its tweens. Drag the playhead, Shift-drag the ruler to loop a part, or drop the speed to 0.1× to see the heart's overshoot frame by frame.

`tweenFromTo` takes one object, with each property written as `[from, to]`: `{ x: [260, 0] }`. The third argument is the position in the sequence, like `'<'` or `'+=1'`.

In your own project, load devtools before your app so it sees every animation from the start, and behind a URL parameter so visitors never download it. The [devtools docs](/docs/devtools) show both. With reduced motion nothing loops and every widget shows its final state.
