// Matrices (internal, shared by alter, path and drag): from an element's local box to page coordinates, through every
// transformed ancestor, scroll included. 2D only (perspective is not followed).

const deg = v => parseFloat(v) * (/rad/.test(v) ? 180 / Math.PI : /turn/.test(v) ? 360 : 1)

// the element's own transform about its transform-origin: CSS translate, rotate and scale first, then transform
export function own(el, cs = getComputedStyle(el)) {
  let t = new DOMMatrix()
  if (cs.translate !== 'none') { const [x, y = '0'] = cs.translate.split(' '); t = t.translate(parseFloat(x), parseFloat(y)) }
  if (cs.rotate !== 'none') { const r = cs.rotate.split(' '); t = t.rotate(deg(r[r.length - 1])) }
  if (cs.scale !== 'none') { const [x, y = x] = cs.scale.split(' '); t = t.scale(+x, +y) }
  if (cs.transform !== 'none') t = t.multiply(new DOMMatrix(cs.transform))
  if (t.isIdentity) return t
  const [ox, oy] = cs.transformOrigin.split(' ').map(parseFloat)
  return new DOMMatrix().translate(ox, oy).multiply(t).translate(-ox, -oy)
}

// the border box size, exact (offsetWidth is rounded)
export function size(el, cs = getComputedStyle(el)) {
  const n = k => parseFloat(cs[k]) || 0
  let w = parseFloat(cs.width), h = parseFloat(cs.height)
  if (isNaN(w) || isNaN(h)) return [el.offsetWidth, el.offsetHeight]
  if (cs.boxSizing !== 'border-box') {
    w += n('paddingLeft') + n('paddingRight') + n('borderLeftWidth') + n('borderRightWidth')
    h += n('paddingTop') + n('paddingBottom') + n('borderTopWidth') + n('borderBottomWidth')
  }
  return [w, h]
}

// local box → page. The layout offset comes from the drawn box (getBoundingClientRect), so it keeps sub-pixels and the scroll
// of any container: the box's left/top is the smallest corner of parent·offset·own·box, and only the offset is unknown.
export function globalMatrix(el, cache) {
  if (cache && cache.has(el)) return cache.get(el)
  let m
  if (el.ownerSVGElement) {
    const c = el.getScreenCTM()
    m = new DOMMatrix([c.a, c.b, c.c, c.d, c.e + scrollX, c.f + scrollY])
  } else {
    const op = el.offsetParent, P = op && op !== document.body ? globalMatrix(op, cache) : new DOMMatrix()
    const cs = getComputedStyle(el), o = own(el, cs), r = el.getBoundingClientRect(), L = new DOMMatrix([P.a, P.b, P.c, P.d, 0, 0]).multiply(o)
    // nothing turns the box: its corner is the rect's (no size to read)
    let mx = L.isIdentity ? 0 : Infinity, my = mx
    if (mx) { const [w, h] = size(el, cs); for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) { const q = L.transformPoint({ x, y }); mx = Math.min(mx, q.x); my = Math.min(my, q.y) } }
    const v = new DOMMatrix([P.a, P.b, P.c, P.d, 0, 0]).inverse().transformPoint({ x: r.left + scrollX - P.e - mx, y: r.top + scrollY - P.f - my })
    m = P.translate(v.x, v.y).multiply(o)
    m._o = o // its own part, so a caller need not read it again
  }
  cache && cache.set(el, m)
  return m
}

// a point in one element's local box, in another's
export const mapPoint = (from, to, p) => globalMatrix(to).inverse().multiply(globalMatrix(from)).transformPoint(p)
