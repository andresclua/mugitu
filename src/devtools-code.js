// mugitu/devtools: a tween printed as the code that makes it (pure: no DOM, no engine).
const num = n => String(Math.round(n * 1000) / 1000)
const val = v =>
  typeof v === 'number' ? num(v)
  : typeof v === 'string' ? "'" + v.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'"
  : typeof v === 'function' ? '/* function */'
  : Array.isArray(v) ? '[' + v.map(val).join(', ') + ']'
  : v && typeof v === 'object' ? obj(v)
  : String(v)
const obj = o => {
  const ks = Object.keys(o)
  return ks.length ? '{ ' + ks.map(k => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : "'" + k + "'") + ': ' + val(o[k])).join(', ') + ' }' : '{}'
}
const NAME = { to: 'tweenTo', from: 'tweenFrom', fromTo: 'tweenFromTo' }

export function codeFor(t) {
  const args = [val(t.target), obj(t.vars || {})]
  if (t.inSequence && t.pos != null) args.push(val(t.pos))
  return (t.inSequence ? '.' : '') + (NAME[t.mode] || 'tweenTo') + '(' + args.join(', ') + ')'
}
export const modeName = m => NAME[m] || 'tweenTo'
