---
title: Pricing
lead: Drag the seats and the prices type themselves in. Switch to yearly and the plans move so the best deal sits in the middle.
category: Drag
tags: Drag, Text, Alter
word: price.
order: 14
---

```html demo
<section class="pricing">
  <header>
    <p class="kicker">Ledgerly · invoicing for teams</p>
    <h1>Pay for the seats you use.</h1>
  </header>
  <div class="controls">
    <div class="seats">
      <p><b class="n">5</b> seats</p>
      <div class="rail"><i class="fill"></i><button class="knob" aria-label="Seats" data-drag-demo></button></div>
    </div>
    <div class="period" role="group" aria-label="Billing period">
      <button aria-pressed="true" data-period="month">Monthly</button><button aria-pressed="false" data-period="year">Yearly −20%</button>
    </div>
  </div>
  <div class="plans">
    <article class="plan" data-plan="starter" data-seat="8"><h2>Starter</h2><p class="price"><b>$40</b><span class="per">/mo</span></p><p class="note">Invoices and reminders</p></article>
    <article class="plan pick" data-plan="team" data-seat="14"><h2>Team</h2><p class="price"><b>$70</b><span class="per">/mo</span></p><p class="note">Approvals, roles, exports</p></article>
    <article class="plan" data-plan="business" data-seat="24"><h2>Business</h2><p class="price"><b>$120</b><span class="per">/mo</span></p><p class="note">SSO, audit log, priority help</p></article>
  </div>
  <a class="cta" href="#" data-cta>Start free trial</a>
</section>
```

```css demo
body { padding: 0; display: block }
.pricing { min-height: 100vh; display: flex; flex-direction: column; justify-content: center; gap: 28px; padding: 6vh 6vw }
.kicker { font: 600 13px ui-monospace, monospace; color: #fff447; margin: 0 0 10px }
h1 { font-size: clamp(30px, 5vw, 60px); line-height: .95; letter-spacing: -.03em; margin: 0 }
.controls { display: flex; flex-wrap: wrap; gap: 24px 48px; align-items: end }
.seats { flex: 1 1 260px; max-width: 420px }
.seats p { margin: 0 0 12px; color: #b3ae9f } .seats b { color: #f4f1e6; font-size: 22px }
.rail { position: relative; height: 6px; border-radius: 3px; background: #2b2a24 }
.fill { position: absolute; left: 0; top: 0; height: 100%; width: 100%; border-radius: 3px; background: #fff447; transform-origin: left; transform: scaleX(0) }
.knob { position: absolute; left: -14px; top: -11px; width: 28px; height: 28px; padding: 0; border-radius: 50%; border: 0; background: #f4f1e6; touch-action: none }
.period { display: flex; padding: 4px; border-radius: 999px; background: #121210; border: 1px solid #2b2a24 }
.period button { border: 0; padding: 10px 16px; color: #b3ae9f }
.period button[aria-pressed=true] { background: #f4f1e6; color: #050505 }
.plans { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; align-items: center }
.plan { padding: 24px; border-radius: 20px; background: #121210; border: 1px solid #2b2a24 }
.plan.pick { padding: 36px 24px; border-color: #fff447 }
.plan.pick h2::after { content: "Best value"; margin-left: 10px; vertical-align: middle; padding: 3px 8px; border-radius: 999px; background: #fff447; color: #050505; font: 700 11px ui-monospace, monospace }
.plan h2 { font-size: 20px; margin: 0 0 10px }
.price { margin: 0; font-size: 44px; font-weight: 900; letter-spacing: -.03em; font-variant-numeric: tabular-nums }
.price .per { margin-left: 4px; font-size: 16px; font-weight: 600; color: #b3ae9f }
.note { margin: 8px 0 0; color: #b3ae9f; font-size: 14px }
.cta { align-self: start; padding: 14px 26px; border-radius: 999px; background: #fff447; color: #050505; font: 800 17px system-ui, sans-serif; text-decoration: none }
@media (max-width: 700px) { .plans { grid-template-columns: 1fr } .price { font-size: 34px } }
```

```js demo
import { tweenTo } from 'mugitu'
import 'mugitu/text'
import { drag } from 'mugitu/drag'
import { alter } from 'mugitu/alter'
import { clamp } from 'mugitu/utils'

const rail = document.querySelector('.rail'), fill = rail.querySelector('.fill'), count = document.querySelector('.n')
const plans = document.querySelector('.plans'), still = matchMedia('(prefers-reduced-motion: reduce)').matches
const MAX = 50
let seats = 5, yearly = false

// each price types its new digits; only the ones that change move (diff)
const render = () => {
  count.textContent = seats
  for (const plan of plans.children) {
    const b = plan.querySelector('.price b'), per = +plan.dataset.seat * (yearly ? 0.8 : 1)
    const value = '$' + Math.round(per * seats)
    if (b.textContent !== value) tweenTo(b, { write: { value, diff: true }, duration: still ? 0 : 0.3 })
    plan.querySelector('.per').textContent = yearly ? '/mo, billed yearly' : '/mo'
  }
}

// the knob: x from 0 to the rail's width is 1 to 50 seats
const d = drag('.knob', {
  axis: 'x',
  within: { x: { min: 0, max: rail.clientWidth } },
  on: { drag: () => {
    const p = d.x / rail.clientWidth
    fill.style.transform = `scaleX(${p})`
    const n = clamp(1, MAX, Math.round(1 + p * (MAX - 1)))
    if (n !== seats) { seats = n; render() }
  } }
})
tweenTo('.knob', { x: rail.clientWidth * (seats - 1) / (MAX - 1), duration: 0 })
fill.style.transform = `scaleX(${(seats - 1) / (MAX - 1)})`
d.refresh()

// yearly: Business becomes the best value and moves to the middle
document.querySelectorAll('.period button').forEach(btn => btn.addEventListener('click', () => {
  yearly = btn.dataset.period === 'year'
  document.querySelectorAll('.period button').forEach(b => b.setAttribute('aria-pressed', b === btn))
  alter('.plan', () => {
    const [s, t, b] = ['starter', 'team', 'business'].map(p => plans.querySelector(`[data-plan=${p}]`))
    plans.append(...(yearly ? [s, b, t] : [s, t, b]))
    t.classList.toggle('pick', !yearly); b.classList.toggle('pick', yearly)
  }, { duration: still ? 0 : 0.7, easing: 'inOut3' })
  render()
}))
```

The knob is a `drag` on one axis, bounded by the rail. Its `drag` event turns the position into a number of seats, and each price changes with `write`: with `diff: true` only the digits that differ are typed. The billing switch reorders the plans and moves the badge inside `alter`, which measures before and after and animates every card from its old box to its new one.
