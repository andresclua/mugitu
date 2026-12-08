// Modules register their option keys (scroll…) and properties (trace…) here when imported.
const options = new Map(), props = new Map()
const KNOWN = {
  scroll: 'mugitu/scroll', pin: 'mugitu/pin', snap: 'mugitu/snap', markers: 'mugitu/markers',
  trace: 'mugitu/svg', morph: 'mugitu/svg', along: 'mugitu/path',
  write: 'mugitu/text', scramble: 'mugitu/text', flingTo: 'mugitu/fling', launch: 'mugitu/physics'
}

export const registerOption = (key, fn) => { options.set(key, fn) }
export const registerProp = (key, fn) => { props.set(key, fn) }
export const optionHandler = key => options.get(key)
export const propHandler = key => props.get(key)
export const isPluginKey = key => key in KNOWN

// throws when a known module key is used without importing its module
export function requireModule(key) {
  if (!(key in KNOWN)) return null
  throw new Error(`Use of '${key}' needs: import '${KNOWN[key]}'`)
}
