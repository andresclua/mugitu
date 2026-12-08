// mugitu/markers: draws where a scroll zone starts and ends, to set it up. A debugging aid: leave it out of production.
// scroll keeps the marks moving inside a scroller and removes them on revert; this module only creates and places them.
import { registerOption } from './plugins.js'
import { edge } from './scroll.js'

// four marks: where the zone starts and ends in the content, and the two screen lines they meet
export function markers(z, view) {
  const s = z._s, x = z._x, from = z._from, to = z._to, o = z.vars.markers, ind = o.indent || 0
  // like the reference: a start label sits over its line and an end label under it; startColor paints both starts,
  // endColor both ends; the screen labels keep `indent` from the edge and the element labels sit beside them
  const m = z._m ||= ['start', 'end', 'screen-start', 'screen-end'].map((k, i) => {
    const e = document.createElement('div'), c = (i % 2 ? o.endColor : o.startColor) || (i % 2 ? 'red' : 'green')
    e.dataset.mugituMarker = k
    e.textContent = k
    e.style.cssText = `position:${i > 1 && s.win ? 'fixed' : 'absolute'};z-index:9999;font:11px/1.4 ui-monospace,monospace;padding:2px 6px;white-space:nowrap;pointer-events:none;color:${c};background:color-mix(in srgb,${c} 15%,transparent);border:0 solid;border-${x ? (i == 2 ? 'right' : 'left') : i % 2 ? 'top' : 'bottom'}-width:1px`
    ;(s.win ? document.body : s.sc).append(e)
    return e
  })
  // in a scroller the marks are placed against it, so a static one becomes relative until revert
  if (!s.win && z._mp == null && getComputedStyle(s.sc).position == 'static') { z._mp = s.sc.style.position; s.sc.style.position = 'relative' }
  const scr = sp => typeof sp === 'object' && sp.screen != null ? edge(sp.screen, view) : 0
  const far = ind + (x ? m[2].offsetHeight : m[2].offsetWidth)
  z._ms = [scr(from), scr(to)]
  ;[z.start + scr(from), z.end + scr(to), ...z._ms].forEach((v, i) => {
    const st = m[i].style
    st[x ? 'left' : 'top'] = v + 'px'
    st[x ? 'bottom' : 'right'] = (i > 1 ? ind : far) + 'px'
    st.transform = x ? (i == 2 ? 'translateX(-100%)' : '') : i % 2 ? '' : 'translateY(-100%)'
  })
}

registerOption('markers', markers)
