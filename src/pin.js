// mugitu/pin: holds an element in place while its zone is active.
// A spacer keeps its slot in the flow (plus the distance, as padding); on the window the element turns
// position: fixed, inside a scroller it moves with `translate`. Measured on refresh only.
import { registerOption } from './plugins.js'
import { toArray } from './targets.js'

const pins = new Map() // pinned element → Pin (inPin looks them up through the handler)
const OWN = ['position', 'top', 'left', 'width', 'maxWidth', 'height', 'maxHeight', 'boxSizing', 'translate']
const COPY = ['margin', 'float', 'flex-grow', 'flex-shrink', 'flex-basis', 'order', 'align-self', 'justify-self', 'grid-area', 'z-index']
// anticipatePin: how far ahead it fixes, in seconds of the scroll speed (measured on the reference)
const AHEAD = 0.045

class Pin {
  constructor(zone, vars) {
    const el = this.el = vars.pin === true ? zone.el : toArray(vars.pin)[0]
    this.z = zone
    this.vars = vars
    this.bare = !el.hasAttribute('style')
    this.m = ['marginTop', 'marginRight', 'marginBottom', 'marginLeft'].map(k => [k, el.style[k]])
    const cs = getComputedStyle(el), sp = this.sp = document.createElement('div')
    sp.className = 'pin-spacer'
    for (const k of COPY) sp.style.setProperty(k, cs.getPropertyValue(k))
    Object.assign(sp.style, { display: 'block', position: 'relative', overflow: 'visible', boxSizing: 'border-box' })
    el.before(sp)
    sp.append(el)
    el.style.margin = '0'
    // the inline values of what the pin writes, to put back: the rest of the style (a tween's transform…) is left alone
    this.o = {}
    for (const k of OWN) this.o[k] = el.style[k]
    this.state = -1
    this.shift = 0
    pins.set(el, this)
  }

  // before measuring: unpinned at the top of a spacer without sizes, so the page lays out naturally
  reset() {
    const el = this.el, sp = this.sp
    this.home()
    Object.assign(el.style, this.o)
    sp.style.height = sp.style.padding = ''
    // its width as if it were not wrapped (a width: 100% in a centered flex column would shrink to the spacer)
    sp.style.display = 'contents'
    for (const [k, v] of this.m) el.style[k] = v
    const w = el.getBoundingClientRect().width
    sp.style.display = 'block'
    el.style.margin = '0'
    sp.style.width = w + 'px'
    this.state = -1
  }

  // after the zone measured start and end: size the spacer, remember where the element is fixed
  size() {
    const z = this.z, el = this.el, sp = this.sp, x = z._x, win = z._s.win
    const r = el.getBoundingClientRect(), d = this.dist = Math.max(0, z.end - z.start)
    this.top = x || !win ? r.top : r.top + scrollY - z.start
    this.left = x && win ? r.left + scrollX - z.start : r.left
    // like the reference: in a flex parent (not inline-flex) there is no spacing unless asked for
    const space = (this.vars.pinSpacing ?? getComputedStyle(sp.parentElement).display !== 'flex') ? d : 0
    Object.assign(sp.style, { width: r.width + (x ? space : 0) + 'px', height: r.height + (x ? 0 : space) + 'px', padding: x ? `0 ${space}px 0 0` : `0 0 ${space}px` })
    Object.assign(el.style, { width: r.width + 'px', maxWidth: r.width + 'px', height: r.height + 'px', maxHeight: r.height + 'px' })
  }

  // back inside the spacer (after pinReparent), with the style it had before leaving
  home() {
    const el = this.el
    if (el.parentElement !== this.sp) { el.style.cssText = this.before; this.sp.append(el) }
  }

  // 0 before, 1 pinned, 2 after; inside a scroller the element just follows the scroll with translate
  update(pos) {
    const z = this.z, el = this.el, s = el.style, x = z._x
    if (!z._s.win) {
      const v = Math.min(Math.max(pos - z.start, 0), this.dist)
      if (v !== this.shift) { this.shift = v; s.translate = x ? `${v}px 0px` : `0px ${v}px` }
      return
    }
    let st = pos <= z.start ? 0 : pos >= z.end ? 2 : 1
    const ap = this.vars.anticipatePin
    if (!st && ap && z.direction > 0 && pos >= z.start - Math.abs(z.velocity) * ap * AHEAD) st = 1
    if (st === this.state) return
    this.state = st
    if (st === 1) {
      if (this.vars.pinReparent) {
        // outside its ancestors it keeps its look by carrying its computed style inline
        const cs = getComputedStyle(el)
        this.before = s.cssText
        for (let i = 0; i < cs.length; i++) s.setProperty(cs[i], cs.getPropertyValue(cs[i]))
        document.body.append(el)
      }
      Object.assign(s, { position: 'fixed', top: this.top + 'px', left: this.left + 'px', boxSizing: 'border-box', translate: '' })
    } else {
      this.home()
      Object.assign(s, { position: this.o.position, top: '', left: '', boxSizing: '', translate: st ? (x ? `${this.dist}px 0px` : `0px ${this.dist}px`) : '' })
    }
  }

  revert() {
    const el = this.el
    this.home()
    this.sp.replaceWith(el)
    // only what the pin wrote goes back: style set after the pin was made (a tween, the page) stays, as on the reference
    Object.assign(el.style, this.o)
    for (const [k, v] of this.m) el.style[k] = v
    if (this.bare && !el.style.cssText) el.removeAttribute('style')
    pins.delete(el)
  }
}

const make = (zone, vars) => new Pin(zone, vars)
make.pins = pins
registerOption('pin', make)
