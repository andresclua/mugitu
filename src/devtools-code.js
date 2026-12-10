// mugitu/devtools: a tween printed as the code that makes it (pure: no DOM, no engine).
const num = n => String(Math.round(n * 1000) / 1000)
const str = s => "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'"
// up: the objects and arrays around this value (a value that holds one of them is circular); deep ones stop
const val = (v, up = []) =>
  typeof v === 'number' ? num(v)
  : typeof v === 'string' ? str(v)
  : typeof v === 'function' ? '/* function */'
  : v && typeof v === 'object' ? (up.includes(v) ? '/* circular */' : up.length > 10 ? '/* … */'
    : Array.isArray(v) ? '[' + v.map(x => val(x, [...up, v])).join(', ') + ']' : obj(v, up))
  : String(v)
const obj = (o, up = []) => {
  const ks = Object.keys(o), u = [...up, o]
  return ks.length ? '{ ' + ks.map(k => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : str(k)) + ': ' + val(o[k], u)).join(', ') + ' }' : '{}'
}
const NAME = { to: 'tweenTo', from: 'tweenFrom', fromTo: 'tweenFromTo' }

export function codeFor(t) {
  const args = [val(t.target), obj(t.vars || {})]
  if (t.inSequence && t.pos != null) args.push(val(t.pos))
  return (t.inSequence ? '.' : '') + (NAME[t.mode] || 'tweenTo') + '(' + args.join(', ') + ')'
}
export const modeName = m => NAME[m] || 'tweenTo'
