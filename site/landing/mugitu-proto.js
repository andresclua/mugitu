// mugitu PROTOTIPO desechable (v2): sirve para ver la sintaxis funcionando en la propuesta.
// ponytail: no es la librería final; sin conversión de unidades, sin horizontal/containerAnimation, sin snap.
(() => {
const now = () => performance.now();

// ---------- motor: fases read → update (animaciones) → flush DOM → render ----------
const jobs = { read: [], update: [], render: [] }, roots = [], flushers = [];
let raf = 0, last = 0, acc = 0;
const engine = {
  time: 0, timeScale: 1, fps: 0, lagSmoothing: 0.5, manual: false,
  add(fn, phase = 'update') {
    const list = jobs[phase]; list.push(fn); wake();
    const off = () => { const i = list.indexOf(fn); if (i >= 0) list.splice(i, 1); };
    track({ revert: off });
    return off;
  },
  tick, flush: () => flushers.forEach(f => f())
};
const busy = () => roots.length || jobs.read.length || jobs.update.length || jobs.render.length;
function wake() { if (!raf && !engine.manual) { last = now(); raf = requestAnimationFrame(loop); } }
function loop(t) {
  raf = 0;
  let dt = (t - last) / 1000; last = t;
  if (dt > engine.lagSmoothing || dt < 0) dt = 1 / 60;
  if (engine.fps) { acc += dt; if (acc < 1 / engine.fps - 0.002) { raf = requestAnimationFrame(loop); return; } dt = acc; acc = 0; }
  tick(dt);
  // a job added during the tick already woke the loop: scheduling again would run two loops (and more each time)
  if (busy() && !raf) raf = requestAnimationFrame(loop);
}
const runJobs = (list, dt) => { for (let i = list.length; i--;) if (list[i] && list[i](dt) === false) list.splice(i, 1); };
function tick(dt) {
  dt *= engine.timeScale; engine.time += dt;
  runJobs(jobs.read, dt);
  const n = roots.length;
  for (let i = 0; i < n; i++) roots[i]._root && roots[i]._advance(dt);
  for (let i = roots.length; i--;) if (!roots[i]._root) { roots[i]._listed = false; roots.splice(i, 1); }
  runJobs(jobs.update, dt);
  engine.flush();
  runJobs(jobs.render, dt);
}

// ---------- scope ----------
let SCOPE = null;
const track = x => SCOPE && SCOPE.push(x);
function scope(fn) {
  const items = [], prev = SCOPE; SCOPE = items;
  try { fn(); } finally { SCOPE = prev; }
  return { items, revert() { for (let i = items.length; i--;) items[i].revert(); items.length = 0; } };
}

// ---------- valores ----------
const NUM = /-?\d*\.?\d+(?:e[-+]?\d+)?/gi;
const hex = h => {
  h = h.slice(1); if (h.length < 5) h = [...h].map(c => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16), a = h.length > 6 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
  return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`;
};
function parse(v) {
  if (typeof v === 'number') return { n: [v], s: null };
  v = String(v).trim().replace(/#[0-9a-f]{3,8}\b/gi, hex).replace(/\brgb\(([^)]*)\)/g, 'rgba($1,1)').replace(/\btransparent\b/g, 'rgba(0,0,0,0)');
  const n = (v.match(NUM) || []).map(Number), s = v.split(NUM);
  if (n.length === 1 && !s[0] && !s[1]) return { n, s: null };
  return { n, s };
}
const rnd = x => Math.round(x * 1e4) / 1e4;

// ---------- adaptadores ----------
const TF = { x: 'px', y: 'px', z: 'px', xPercent: '%', yPercent: '%', rotate: 'deg', rotateX: 'deg', rotateY: 'deg', scale: '', scaleX: '', scaleY: '', skewX: 'deg', skewY: 'deg' };
const UNITLESS = /^(opacity|zIndex|fontWeight|lineHeight|flex|flexGrow|flexShrink|order|zoom|fillOpacity|strokeOpacity)$/;
const caches = new WeakMap(), dirty = [];
const isEl = t => typeof Element !== 'undefined' && t instanceof Element;
// lee el transform que ya trae el CSS (solo 2D) para no pisarlo
function readTransform(el) {
  const t = { x: 0, y: 0, z: 0, xPercent: 0, yPercent: 0, rotate: 0, rotateX: 0, rotateY: 0, scale: 1, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0 };
  const m = /matrix\(([^)]+)\)/.exec(getComputedStyle(el).transform);
  if (m) {
    const [a, b, c, d, e, f] = m[1].split(',').map(Number), sx = Math.hypot(a, b);
    t.x = e; t.y = f; t.scaleX = rnd(sx);
    if (sx) { t.rotate = rnd(Math.atan2(b, a) * 180 / Math.PI); t.scaleY = rnd((a * d - b * c) / sx); t.skewX = rnd(Math.atan2(a * c + b * d, sx * sx) * 180 / Math.PI); }
    else t.scaleY = rnd(Math.hypot(c, d)); // scaleX(0): no se puede sacar el giro
  }
  return t;
}
function cache(el) {
  let c = caches.get(el);
  if (!c) caches.set(el, c = { t: readTransform(el), s: new Map(), tf: false, q: false, o: el.getAttribute('style') });
  return c;
}
const u = (v, unit) => typeof v === 'number' ? rnd(v) + unit : v;
const dom = {
  get(el, k) {
    const c = cache(el);
    if (k in TF) return c.t[k];
    if (k === 'autoAlpha') k = 'opacity';
    if (c.s.has(k)) return c.s.get(k);
    if (k.startsWith('--')) return getComputedStyle(el).getPropertyValue(k).trim() || 0;
    if (el instanceof SVGElement && el.hasAttribute(k)) return el.getAttribute(k);
    if (k in el.style) return getComputedStyle(el)[k];
    if (k in el) return el[k];
    return el.getAttribute(k);
  },
  set(el, k, v) {
    const c = cache(el);
    if (k in TF) { c.t[k] = v; c.tf = true; }
    else if (k === 'autoAlpha') { c.s.set('opacity', v); c.s.set('visibility', +v <= 0 ? 'hidden' : 'inherit'); }
    else c.s.set(k, v);
    if (!c.q) { c.q = true; dirty.push(el); }
  },
  revert(el) {
    const c = caches.get(el); if (!c) return;
    c.o == null ? el.removeAttribute('style') : el.setAttribute('style', c.o);
    caches.delete(el);
  },
  clear(el, list) {
    if (list === 'all' || list === true) { el.removeAttribute('style'); caches.delete(el); return; }
    for (const k of String(list).split(',').map(s => s.trim())) {
      if (k === 'transform' || k in TF) { el.style.removeProperty('transform'); caches.delete(el); }
      else el.style.removeProperty(k.startsWith('--') ? k : k.replace(/[A-Z]/g, m => '-' + m.toLowerCase()));
    }
  },
  flush() {
    for (const el of dirty) {
      const c = caches.get(el); if (!c) continue;
      c.q = false;
      for (const [k, v] of c.s) try {
        if (k.startsWith('--')) el.style.setProperty(k, v);
        else if (el instanceof SVGElement && el.hasAttribute(k)) el.setAttribute(k, v);
        else if (k in el.style) el.style[k] = typeof v === 'number' && !UNITLESS.test(k) ? v + 'px' : v;
        else if (k in el) el[k] = v;
        else el.setAttribute(k, v);
      } catch (e) { console.error(`mugitu: no se pudo escribir ${k}`, e); }
      c.s.clear();
      if (c.tf) {
        const t = c.t; let s = '';
        if (t.xPercent || t.yPercent) s += `translate(${u(t.xPercent, '%')},${u(t.yPercent, '%')}) `;
        if (t.x || t.y || t.z) s += t.z ? `translate3d(${u(t.x, 'px')},${u(t.y, 'px')},${u(t.z, 'px')})` : `translate(${u(t.x, 'px')},${u(t.y, 'px')})`;
        if (t.rotate) s += ` rotate(${u(t.rotate, 'deg')})`;
        if (t.rotateX) s += ` rotateX(${u(t.rotateX, 'deg')})`;
        if (t.rotateY) s += ` rotateY(${u(t.rotateY, 'deg')})`;
        if (t.skewX) s += ` skewX(${u(t.skewX, 'deg')})`;
        if (t.skewY) s += ` skewY(${u(t.skewY, 'deg')})`;
        if (t.scale !== 1) s += ` scale(${rnd(t.scale)})`;
        if (t.scaleX !== 1 || t.scaleY !== 1) s += ` scale(${rnd(t.scaleX)},${rnd(t.scaleY)})`;
        el.style.transform = s.trim() || 'none'; c.tf = false; // ponytail: identidad = 'none', para que no gane el transform del CSS
      }
    }
    dirty.length = 0;
  }
};
flushers.push(dom.flush);
const obj = { get: (o, k) => o[k], set: (o, k, v) => { o[k] = v; } };
function resolvePath(t, k) {
  if (isEl(t) || !k.includes('.')) return [t, k];
  const p = k.split('.'); k = p.pop();
  for (const s of p) t = t[s];
  return [t, k];
}

// ---------- easing ----------
const PI = Math.PI;
const bounceOut = t => { const n = 7.5625, d = 2.75; return t < 1 / d ? n * t * t : t < 2 / d ? n * (t -= 1.5 / d) * t + .75 : t < 2.5 / d ? n * (t -= 2.25 / d) * t + .9375 : n * (t -= 2.625 / d) * t + .984375; };
const BASE = {
  Sine: t => 1 - Math.cos(t * PI / 2), Expo: t => t ? 2 ** (10 * t - 10) : 0, Circ: t => 1 - Math.sqrt(1 - t * t),
  Back: t => 2.70158 * t ** 3 - 1.70158 * t * t,
  Elastic: t => t === 0 || t === 1 ? t : -(2 ** (10 * t - 10)) * Math.sin((t * 10 - 10.75) * 2 * PI / 3),
  Bounce: t => 1 - bounceOut(1 - t)
};
function bezier(x1, y1, x2, y2) {
  const c = (t, a, b) => ((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t * t + 3 * a * t;
  const d = (t, a, b) => 3 * (1 - 3 * b + 3 * a) * t * t + 2 * (3 * b - 6 * a) * t + 3 * a;
  return x => {
    if (x <= 0 || x >= 1) return x;
    let t = x;
    for (let i = 0; i < 8; i++) { const e = c(t, x1, x2) - x, s = d(t, x1, x2); if (Math.abs(e) < 1e-6) return c(t, y1, y2); if (!s) break; t -= e / s; }
    let lo = 0, hi = 1; t = x;
    for (let i = 0; i < 30; i++) { c(t, x1, x2) < x ? lo = t : hi = t; t = (lo + hi) / 2; }
    return c(t, y1, y2);
  };
}
function getEase(e) {
  if (typeof e === 'function') return e;
  if (Array.isArray(e)) return bezier(...e);
  if (e === 'linear') return t => t;
  const m = /^(inOut|in|out)(\d|[A-Z]\w+)$/.exec(e);
  if (!m) throw Error(`easing desconocido: ${e}`);
  const f = /\d/.test(m[2]) ? t => t ** +m[2] : BASE[m[2]];
  if (!f) throw Error(`easing desconocido: ${e}`);
  return m[1] === 'in' ? f : m[1] === 'out' ? t => 1 - f(1 - t) : t => t < .5 ? f(2 * t) / 2 : 1 - f(2 - 2 * t) / 2;
}
function spring({ stiffness = 100, damping = 10, mass = 1, velocity = 0 } = {}) {
  const w = Math.sqrt(stiffness / mass), z = damping / (2 * Math.sqrt(stiffness * mass));
  let f;
  if (z < 1) { const wd = w * Math.sqrt(1 - z * z); f = t => 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + (z * w - velocity) / wd * Math.sin(wd * t)); }
  else if (z === 1) f = t => 1 - Math.exp(-w * t) * (1 + (w - velocity) * t);
  else { const s = w * Math.sqrt(z * z - 1), r1 = -z * w + s, r2 = -z * w - s, c1 = (velocity + r2) / (r1 - r2); f = t => 1 + c1 * Math.exp(r1 * t) + (-1 - c1) * Math.exp(r2 * t); }
  let dur = 0;
  for (let t = 0; t < 10; t += 1 / 240) if (Math.abs(f(t) - 1) > 1e-3) dur = t; // ponytail: muestreo, basta para duraciones < 10 s
  const ease = p => p >= 1 ? 1 : f(p * dur);
  ease.duration = Math.max(dur, 0.05);
  return ease;
}

// ---------- lag ----------
function lagFn(l) {
  if (typeof l === 'number') return i => i * l;
  if (typeof l === 'function') return l;
  const { each = 0.1, from = 0, grid } = l;
  return (i, n) => {
    if (grid) {
      const [c, r] = grid, x = i % c, y = i / c | 0;
      const [fx, fy] = from === 'center' ? [(c - 1) / 2, (r - 1) / 2] : from === 'end' ? [c - 1, r - 1] : [from % c, from / c | 0];
      return Math.hypot(x - fx, y - fy) * each;
    }
    const f = from === 'center' ? (n - 1) / 2 : from === 'end' ? n - 1 : from;
    return Math.abs(i - f) * each;
  };
}

// ---------- un solo objeto: separa props de opciones ----------
const OPTS = new Set(['duration', 'delay', 'easing', 'lag', 'repeat', 'repeatDelay', 'yoyo', 'paused', 'immediateRender', 'overwrite', 'clearProps', 'id', 'data',
  'onStart', 'onUpdate', 'onComplete', 'onRepeat', 'onReverseComplete', '_child', 'defaults', 'scroll']);
const GLOBAL = { duration: 0.5, easing: 'out2' };
function splitVars(vars = {}, defs) {
  const props = {}, o = { ...GLOBAL, ...defs };
  for (const k in vars) (OPTS.has(k) ? o : props)[k] = vars[k];
  return [props, o];
}

// ---------- animaciones ----------
const REG = new WeakMap();
class Anim {
  constructor(o = {}) {
    this.delay = o.delay || 0; this.repeat = o.repeat || 0; this.yoyo = !!o.yoyo; this.repeatDelay = o.repeatDelay || 0;
    this._o = o; this._d = 0; this._t = 0; this._ts = 1; this._rev = false; this._iter = 0; this._r = false;
    track(this);
  }
  get duration() { return this._d; }
  get totalDuration() { return this.repeat < 0 ? Infinity : this.delay + this._d * (this.repeat + 1) + this.repeatDelay * this.repeat; }
  get time() { return this._t; }
  set time(t) { this.render(t, true); }
  get progress() { const T = this.totalDuration - this.delay; return T === Infinity ? 0 : T ? Math.max(0, this._t - this.delay) / T : 1; }
  set progress(p) { const T = this.totalDuration - this.delay; if (T !== Infinity) this.render(this.delay + Math.min(1, Math.max(0, p)) * T, true); }
  get timeScale() { return this._ts; }
  set timeScale(v) { this._ts = v; }
  get paused() { return !this._root; }
  get reversed() { return this._rev; }
  isActive() { return !!this._root && this._t > this.delay && this._t < this.totalDuration; }
  play() { this._rev = false; this._stop = null; if (this._t >= this.totalDuration) this.render(0, true); this._attach(); return this; }
  reverse() { this._rev = true; this._stop = null; this._attach(); return this; }
  pause() { this._root = false; return this; }
  restart() { this._rev = false; this.render(0, true); this._attach(); return this; }
  seek(t) { this.render(this._timeOf ? this._timeOf(t) : t, true); return this; }
  kill() { this._root = false; this._dead = true; return this; }
  revert() { this.render(-1, true); this.kill(); }
  then(res, rej) { return (this._pr ||= new Promise(r => this._res = r)).then(res, rej); }
  _attach() {
    if (this._parent || this._dead) return;
    this._root = true; this._born = now();
    if (!this._listed) { this._listed = true; roots.push(this); }
    wake();
  }
  _advance(dt) {
    if (this._born) { if (!engine.manual) dt = Math.min(dt, (now() - this._born) / 1000 * engine.timeScale); this._born = 0; }
    const T = this.totalDuration, s = this._stop;
    let t = this._t + dt * this._ts * (this._rev ? -1 : 1), end = false;
    if (s != null && (this._rev ? t <= s : t >= s)) { t = s; end = true; this._stop = null; }
    else if (t >= T) { t = T; end = true; } else if (t <= 0 && this._rev) { t = 0; end = true; }
    this.render(t);
    if (end) { this._root = false; this._done?.(); if (this._rev && t === 0) this._o.onReverseComplete?.(this); }
  }
  render(t, force) {
    const prev = this._t, d = this._d, o = this._o;
    if (t === prev && this._r && !force) return;
    this._t = t;
    const lt = t - this.delay;
    if (lt < 0) { if (this._r && (force || prev > this.delay)) { this._local(-1, true); this._iter = 0; } return; }
    const reps = this.repeat < 0 ? Infinity : this.repeat, cyc = d + this.repeatDelay;
    let iter = 0, local = d;
    if (cyc > 0) { iter = Math.floor(lt / cyc); if (iter > reps) iter = reps; else local = Math.min(d, lt - iter * cyc); }
    if (!this._r) o.onStart?.(this);
    if (this._r && iter !== this._iter) { this._iterLocal(this._iter, iter > this._iter ? d : 0); o.onRepeat?.(this); }
    this._iter = iter; this._r = true;
    this._iterLocal(iter, local);
    o.onUpdate?.(this);
    const T = this.totalDuration;
    if (t >= T && prev < T) { this._complete?.(); o.onComplete?.(this); this._res?.(); }
  }
  _iterLocal(iter, local) { this._local(this.yoyo && iter & 1 ? this._d - local : local, false); }
}

class Call extends Anim {
  constructor(fn) { super(); this.fn = fn; }
  _local(t, before) { if (!before) this.fn(); }
}

class Tween extends Anim {
  constructor(targets, props, o, mode) {
    super(o);
    this._tg = targets; this._ease = getEase(o.easing);
    const each = o.duration ?? this._ease.duration ?? 0.5, n = targets.length, lag = o.lag ? lagFn(o.lag) : null;
    this._each = each;
    const offs = targets.map((t, i) => lag ? lag(i, n, t) : 0);
    this._d = this._each + Math.max(0, ...offs);
    this._tr = [];
    let eager = false;
    targets.forEach((t0, i) => {
      for (const key in props) {
        let v = props[key];
        if (typeof v === 'function') v = v(i, t0, n);
        if (Array.isArray(v)) v = v.map(x => typeof x === 'function' ? x(i, t0, n) : x);
        const raw = mode === 'from' ? [v, null] : Array.isArray(v) ? v : [null, v];
        if (raw[0] != null && !/^[+\-*]=/.test(raw[0])) eager = true;
        const [t, k] = resolvePath(t0, key);
        const ad = isEl(t) ? dom : obj;
        this._tr.push({ t, k, ad, raw, off: offs[i], orig: ad === obj ? t[k] : undefined, p: -1 });
      }
    });
    if (!o._child && o.overwrite !== false) {
      for (const tr of this._tr) {
        let set = REG.get(tr.t); if (!set) REG.set(tr.t, set = new Set());
        for (const w of set) if (w !== this && w._root) w._tr = w._tr.filter(x => !(x.t === tr.t && x.k === tr.k));
        set.add(this);
      }
    }
    if (eager && o.immediateRender !== false) { this._init(); this._local(-1, true); }
    if (!o.paused && !o._child) this._attach();
    this._done = () => this._unreg();
    if (o.clearProps) this._complete = () => { engine.flush(); new Set(this._tr.map(x => x.t)).forEach(t => isEl(t) && dom.clear(t, o.clearProps)); };
  }
  _init() {
    this._ready = true;
    for (const tr of this._tr) {
      let prev = null;
      const stops = tr.raw.map(x => {
        if (x == null) x = tr.ad.get(tr.t, tr.k);
        const m = typeof x === 'string' && /^([+\-*])=(.*)$/.exec(x);
        let p;
        if (m) {
          const r = parse(m[2]), base = prev || parse(tr.ad.get(tr.t, tr.k));
          p = { n: base.n.map((a, j) => { const b = r.n[j] ?? r.n[0]; return m[1] === '+' ? a + b : m[1] === '-' ? a - b : a * b; }), s: r.s || base.s };
        } else p = parse(x);
        p.raw = x;
        return prev = p;
      });
      const tpl = [...stops].reverse().find(s => s.s)?.s || null, L = tpl ? tpl.length - 1 : 1;
      tr.s = tpl; tr.disc = L === 0;
      tr.n = stops.map(s => Array.from({ length: L }, (_, j) => s.n[j] ?? 0));
      tr.rawS = stops.map(s => s.raw);
    }
  }
  _unreg() { for (const tr of this._tr) REG.get(tr.t)?.delete(this); }
  _local(time, before) {
    if (before && !this._ready) return;
    if (!this._ready) this._init();
    const e = this._ease, each = this._each;
    for (const tr of this._tr) {
      let p = 0;
      if (!before) { const lt = time - tr.off; p = each > 0 ? (lt <= 0 ? 0 : lt >= each ? 1 : lt / each) : lt >= 0 ? 1 : 0; }
      if (p === tr.p) continue;
      tr.p = p;
      tr.ad.set(tr.t, tr.k, value(tr, e(p)));
    }
  }
  kill() { this._unreg(); return super.kill(); }
  revert() {
    super.revert();
    for (const tr of this._tr) tr.ad === dom ? dom.revert(tr.t) : tr.orig !== undefined && (tr.t[tr.k] = tr.orig);
  }
}
function value(tr, e) {
  const n = tr.n, segs = n.length - 1;
  let i = 0, q = e;
  if (segs > 1) { const f = e * segs; i = Math.min(segs - 1, Math.max(0, Math.floor(f))); q = f - i; }
  if (tr.disc) return q >= 1 ? tr.rawS[i + 1] : tr.rawS[i];
  const a = n[i], b = n[i + 1];
  if (!tr.s) return a[0] + (b[0] - a[0]) * q;
  let out = tr.s[0];
  for (let j = 0; j < a.length; j++) out += rnd(a[j] + (b[j] - a[j]) * q) + tr.s[j + 1];
  return out;
}
function makeTween(targets, vars, mode, defs, root) {
  const [props, o] = splitVars(vars, defs);
  if (typeof o.easing === 'function' && o.easing.duration && !('duration' in vars) && !(defs && 'duration' in defs)) o.duration = o.easing.duration;
  const tw = new Tween(toArray(targets, root), props, o, mode);
  if (o.scroll && !o._child) fire(tw, o.scroll, root);
  return tw;
}

class Sequence extends Anim {
  constructor(o = {}, root, defs) {
    super(o);
    this._ch = []; this._labels = {}; this._lt = 0; this._ls = 0; this._le = 0; this._root0 = root;
    this._def = { ...defs, ...o.defaults };
    if (!o.paused && !o._child) this._attach();
    if (o.scroll) queueMicrotask(() => fire(this, o.scroll, root)); // espera a que se añadan los tweens
  }
  _mk(mode, targets, vars, pos) {
    return this.add(makeTween(targets, { ...vars, _child: true }, mode, this._def, this._root0), pos);
  }
  tweenTo(t, v, pos) { return this._mk('to', t, v, pos); }
  tweenFrom(t, v, pos) { return this._mk('from', t, v, pos); }
  tweenFromTo(t, v, pos) { return this._mk('to', t, v, pos); }
  set(t, v, pos) { return this._mk('to', t, { ...v, duration: 0 }, pos); }
  call(fn, pos) { return this.add(new Call(fn), pos); }
  addPause(pos) { return this.add(Object.assign(new Call(() => {}), { _pause: true }), pos); }
  label(name, pos) { this._labels[name] = this._pos(pos); return this; }
  get currentLabel() { let best = null, bt = -1; for (const k in this._labels) { const t = this._labels[k]; if (t <= this._t + 1e-6 && t >= bt) { best = k; bt = t; } } return best; }
  playTo(label) {
    const t = this._timeOf(label);
    if (Math.abs(t - this._t) < 1e-6) return this;
    this._rev = t < this._t; this._stop = t; this._attach();
    return this;
  }
  _timeOf(x) { return typeof x === 'string' ? this._labels[x] ?? this._pos(x) : x; }
  add(anim, pos) {
    if (typeof anim === 'function') anim = new Call(anim);
    anim._root = false; anim._parent = this;
    const start = this._pos(pos) + anim.delay;
    anim.delay = 0; anim._start = start;
    let i = this._ch.length; while (i && this._ch[i - 1]._start > start) i--;
    this._ch.splice(i, 0, anim);
    this._ls = start; this._le = start + anim.totalDuration;
    this._d = Math.max(this._d, this._le);
    return this;
  }
  // posiciones como GSAP: 2, '+=1', '-=0.5', '<', '>', '<0.2', '>-0.1', 'label', 'label+=1'
  _pos(pos) {
    if (pos == null) return this._d;
    if (typeof pos === 'number') return pos;
    const m = /^(<|>|[a-z_][\w-]*)?(\+=|-=|\+|-)?([\d.]+)?$/i.exec(pos.replace(/\s/g, ''));
    if (!m || (!m[1] && !m[2])) throw Error(`posición no válida: ${pos}`);
    const [, ref, op, num] = m, n = num ? parseFloat(num) : 0;
    let base = !ref ? this._d : ref === '<' ? this._ls : ref === '>' ? this._le : this._labels[ref];
    if (base == null) base = this._labels[ref] = this._d;
    const sign = op && op[0] === '-' ? -1 : 1;
    return Math.max(0, base + sign * n);
  }
  _local(time, before) {
    if (before) time = -1;
    const prevT = this._lt;
    if (time > prevT) for (const c of this._ch) if (c._pause && c._start > prevT && c._start <= time) { this._t -= time - c._start; time = c._start; this._root = false; break; }
    const ch = this._ch, fwd = time >= prevT; this._lt = time;
    const step = c => c.render(Math.min(time - c._start, c.totalDuration));
    if (fwd) for (let i = 0; i < ch.length; i++) step(ch[i]);
    else for (let i = ch.length; i--;) step(ch[i]);
  }
  revert() { super.revert(); for (let i = this._ch.length; i--;) this._ch[i].revert(); }
}

// ---------- selección ----------
function toArray(t, root) {
  if (typeof t === 'string') return [...(root || document).querySelectorAll(t)];
  if (t == null) return [];
  if (Array.isArray(t) || (typeof NodeList !== 'undefined' && t instanceof NodeList) || (typeof HTMLCollection !== 'undefined' && t instanceof HTMLCollection)) return [...t];
  return [t];
}
const one = (t, root) => toArray(t, root)[0];

// ---------- scroll: fire + pin ----------
const ACT = {
  play: a => a.play(), reverse: a => a.reverse(), pause: a => a.pause(), resume: a => a.play(),
  restart: a => a.restart(), reset: a => { a.pause(); a.progress = 0; }, complete: a => { a.pause(); a.progress = 1; }
};
// 'top', 'center', 'bottom', '80%', '100px', y offsets: 'bottom-=100', 'top+=20%'
function edge(spec, size) {
  const m = /^([a-z]+|[\d.]+%|[\d.]+(?:px)?)?([+-]=[\d.]+%?)?$/.exec(String(spec).trim());
  if (!m) throw Error(`posición de scroll no válida: ${spec}`);
  const one = s => s === 'top' || s === 'left' || !s ? 0 : s === 'center' ? size / 2 : s === 'bottom' || s === 'right' ? size : s.endsWith('%') ? parseFloat(s) / 100 * size : parseFloat(s);
  let v = one(m[1]);
  if (m[2]) v += (m[2][0] === '-' ? -1 : 1) * one(m[2].slice(2));
  return v;
}
// Pin como GSAP: un espaciador guarda el hueco (+ la distancia) y el elemento pasa a position: fixed mientras está activo.
function pin(el, o = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'pin-spacer';
  el.parentNode.insertBefore(wrap, el); wrap.appendChild(el);
  const prev = el.getAttribute('style'), base = prev || '';
  let top = 0, dist = 0, win = true, last = '';
  const self = {
    wrap,
    reset() { el.setAttribute('style', base); last = ''; wrap.style.height = ''; }, // antes de medir
    size(t, d, h, w) { top = t; dist = d; win = w; wrap.style.cssText = `position:relative;height:${o.pinSpacing === false ? h : h + d}px`; },
    set(state, off) {
      const r = wrap.getBoundingClientRect();
      const css = state === 'active'
        ? (win ? `position:fixed;top:${top}px;left:${r.left}px;width:${r.width}px;margin:0;box-sizing:border-box` : `position:relative;top:${off}px`)
        : state === 'after' ? `position:relative;top:${dist}px` : '';
      if (css === last && state !== 'active') return;
      last = css; el.setAttribute('style', base + ';' + css);
    },
    revert() { wrap.parentNode.insertBefore(el, wrap); wrap.remove(); prev == null ? el.removeAttribute('style') : el.setAttribute('style', prev); }
  };
  return self;
}
const FIRES = new Set();
function fire(anim, o = {}, root) {
  if (anim && !(anim instanceof Anim)) { o = anim; anim = null; } // fire({ ... }) sin animación
  const sc = o.scroller ? one(o.scroller, root) : window, win = sc === window;
  const el = one(o.el, root) || (anim && anim._tg && anim._tg[0]);
  const endEl = o.toEl ? one(o.toEl, root) : el;
  if (anim) anim.pause();
  const on = o.on || (o.attached ? {} : { enter: 'play' });
  const pinned = o.pin ? (o.pin === true ? pin : o.pin)(el, o) : null;
  const tc = o.toggleClass && (typeof o.toggleClass === 'string' ? { targets: [el], className: o.toggleClass } : { targets: toArray(o.toggleClass.targets, root), className: o.toggleClass.className });
  let start = 0, end = 1, state = 'before', cur = 0, goal = 0, smooth = null, queued = false, marks = [], dead = false;
  const self = { progress: 0, anim, el, direction: 1 };
  const scrollPos = () => win ? scrollY : sc.scrollTop;
  const docTop = n => { const r = n.getBoundingClientRect(); return win ? r.top + scrollY : r.top - sc.getBoundingClientRect().top + sc.scrollTop - sc.clientTop; };
  // from/to: { element: 'top', screen: 'bottom-=100' } o '+=600' para una distancia (acepta también el atajo 'top 80%')
  const point = (spec, de, ds) => {
    if (typeof spec === 'function') spec = spec(self);
    if (typeof spec === 'string') { if (spec.startsWith('+=')) return { distance: parseFloat(spec.slice(2)) }; const [e = de, sc = ds] = spec.split(' '); return { element: e, screen: sc }; }
    return { element: de, screen: ds, ...spec };
  };
  let F, T;
  function measure() {
    const vh = win ? innerHeight : sc.clientHeight;
    pinned?.reset();
    const top = docTop(pinned ? pinned.wrap : el), h = el.offsetHeight;
    F = point(o.from, 'top', 'bottom'); T = point(o.to, 'bottom', 'top');
    start = top + edge(F.element, h) - edge(F.screen, vh) + (F.offset || 0);
    if (T.distance != null) { end = start + T.distance; T.screen = F.screen; }
    else end = (endEl === el ? top : docTop(endEl)) + edge(T.element, endEl.offsetHeight) - edge(T.screen, vh) + (T.offset || 0);
    if (pinned) pinned.size(edge(F.screen, vh) - edge(F.element, h), end - start, h, win);
    if (o.markers) {
      marks.forEach(m => m.remove());
      const host = win ? document.body : sc;
      if (!win && getComputedStyle(sc).position === 'static') sc.style.position = 'relative';
      marks = [['inicio', start + edge(F.screen, vh), '#00a86b'], ['fin', end + edge(T.screen, vh), '#e0115f']].map(([txt, y, col]) => {
        const m = document.createElement('div');
        m.textContent = txt;
        m.style.cssText = `position:absolute;left:0;right:0;top:${y}px;border-top:2px dashed ${col};font:12px sans-serif;color:${col};pointer-events:none;z-index:9`;
        host.appendChild(m); return m;
      });
    }
  }
  const act = name => {
    const a = on[name];
    if (a) typeof a === 'function' ? a(self) : anim && ACT[a](anim);
    if (tc) tc.targets.forEach(t => t.classList.toggle(tc.className, name === 'enter' || name === 'enterBack'));
    if (o.once && name === 'enter') { self.kill(); }
  };
  function update() {
    if (dead) return;
    const sp = scrollPos(), p = Math.min(1, Math.max(0, (sp - start) / (end - start || 1)));
    self.direction = p >= self.progress ? 1 : -1;
    const st = sp < start ? 'before' : sp > end ? 'after' : 'active';
    if (st !== state) {
      const prev = state; state = st;
      if (prev === 'before') { act('enter'); if (st === 'after') act('leave'); }
      else if (prev === 'active') act(st === 'after' ? 'leave' : 'leaveBack');
      else { act('enterBack'); if (st === 'before') act('leaveBack'); }
      on.toggle?.(self);
    }
    self.progress = p;
    if (pinned) pinned.set(st, Math.min(sp, end) - start);
    if (anim && o.attached) {
      const fr = o.friction || 0;
      if (!fr) anim.progress = p;
      else { goal = p; if (!smooth) smooth = engine.add(dt => { cur += (goal - cur) * (1 - Math.exp(-dt * 4 / fr)); if (Math.abs(goal - cur) < 1e-4) cur = goal; anim.progress = cur; if (cur === goal) { smooth = null; return false; } }); }
    }
    on.update?.(self);
    if (o.snap && st === 'active') { clearTimeout(snapT); snapT = setTimeout(doSnap, 150); }
  }
  // snap: número (incremento de progreso), array de progresos o 'labels' (las etiquetas de la secuencia)
  let snapT = 0, snapTw = null;
  const snapPoints = () => o.snap === 'labels' && anim?._labels ? [0, ...Object.values(anim._labels).map(t => t / (anim.duration || 1)), 1]
    : Array.isArray(o.snap) ? o.snap : Array.from({ length: Math.round(1 / o.snap) + 1 }, (_, i) => i * o.snap);
  function doSnap() {
    if (dead || state !== 'active') return;
    const p = self.progress, goal = snapPoints().reduce((a, b) => Math.abs(b - p) < Math.abs(a - p) ? b : a);
    if (Math.abs(goal - p) * (end - start) < 2) return;
    snapTw = makeTween([win ? document.scrollingElement : sc], { scrollTop: start + goal * (end - start), duration: 0.6, easing: 'inOut2' }, 'to');
  }
  const stopSnap = () => { clearTimeout(snapT); snapTw?.kill(); snapTw = null; };
  if (o.snap) for (const ev of ['wheel', 'touchstart', 'keydown']) addEventListener(ev, stopSnap, { passive: true });
  const onScroll = () => { if (!queued) { queued = true; engine.add(() => { queued = false; update(); return false; }, 'read'); } };
  sc.addEventListener('scroll', onScroll, { passive: true });
  const ro = new ResizeObserver(() => self.refresh());
  ro.observe(win ? document.documentElement : sc);
  self.refresh = () => { if (!dead) { measure(); update(); } };
  self.kill = () => { dead = true; sc.removeEventListener('scroll', onScroll); ro.disconnect(); smooth?.(); FIRES.delete(self); };
  self.revert = () => { self.kill(); marks.forEach(m => m.remove()); pinned?.revert(); tc?.targets.forEach(t => t.classList.remove(tc.className)); };
  FIRES.add(self);
  track(self);
  self.refresh();
  return self;
}
fire.refresh = () => FIRES.forEach(f => f.refresh());
fire.batch = (targets, o = {}, root) => {
  const els = toArray(targets, root), buf = {};
  let queued = false;
  const flushBatch = () => { queued = false; for (const k in buf) if (buf[k].length) { o.on?.[k]?.(buf[k].slice()); buf[k].length = 0; } };
  const push = k => s => { (buf[k] ||= []).push(s.el); if (!queued) { queued = true; engine.add(() => { flushBatch(); return false; }, 'read'); } };
  const fires = els.map(e => fire(null, { ...o, el: e, on: Object.fromEntries(Object.keys(o.on || {}).map(k => [k, push(k)])) }, root));
  return { fires, revert: () => fires.forEach(f => f.revert()) };
};

// ---------- extras ----------
function split(target, type = 'chars', root) {
  const el = one(target, root), orig = el.innerHTML, text = el.textContent.trim().replace(/\s+/g, ' ');
  el.setAttribute('aria-label', text); el.innerHTML = '';
  const words = [], chars = [];
  text.split(' ').forEach((w, i) => {
    if (i) el.append(' ');
    const ws = document.createElement('span'); ws.style.display = 'inline-block'; ws.setAttribute('aria-hidden', 'true');
    if (type.includes('chars')) for (const ch of w) { const c = document.createElement('span'); c.style.display = 'inline-block'; c.textContent = ch; ws.append(c); chars.push(c); }
    else ws.textContent = w;
    el.append(ws); words.push(ws);
  });
  const lines = [];
  if (type.includes('lines')) {
    let line = null, top = null;
    for (const w of words) {
      if (w.offsetTop !== top) { top = w.offsetTop; line = document.createElement('span'); line.style.display = 'block'; lines.push(line); }
      line.append(w, ' ');
    }
    el.innerHTML = ''; el.append(...lines);
  }
  const self = { chars, words, lines, revert() { el.innerHTML = orig; el.removeAttribute('aria-label'); } };
  track(self);
  return self;
}
function follow(target, key, { duration = 0.3 } = {}, root) {
  const els = toArray(target, root).map(t => resolvePath(t, key));
  const ads = els.map(([t]) => isEl(t) ? dom : obj);
  const cur = els.map(([t, k], i) => parseFloat(ads[i].get(t, k)) || 0), goal = cur.slice();
  let off = null;
  const step = dt => {
    const a = 1 - Math.exp(-dt * 4.6 / duration); let moving = false;
    els.forEach(([t, k], i) => { cur[i] += (goal[i] - cur[i]) * a; if (Math.abs(goal[i] - cur[i]) < 0.01) cur[i] = goal[i]; else moving = true; ads[i].set(t, k, cur[i]); });
    if (!moving) { off = null; return false; }
  };
  return v => { goal.fill(v); if (!off) off = engine.add(step); };
}
function flip(targets, mutate, vars = {}, root) {
  const els = toArray(targets, root), a = els.map(e => e.getBoundingClientRect());
  mutate();
  els.forEach(e => { for (const k of ['x', 'y']) dom.set(e, k, 0); for (const k of ['scaleX', 'scaleY']) dom.set(e, k, 1); e.style.transformOrigin = '0 0'; });
  engine.flush();
  const b = els.map(e => e.getBoundingClientRect());
  const tw = makeTween(els, {
    ...vars,
    x: i => [a[i].left - b[i].left, 0], y: i => [a[i].top - b[i].top, 0],
    scaleX: i => [a[i].width / b[i].width || 1, 1], scaleY: i => [a[i].height / b[i].height || 1, 1]
  }, 'to');
  engine.flush();
  return tw;
}
function kill(targets, root) {
  for (const t of toArray(targets, root)) REG.get(t)?.forEach(w => w.kill());
}
const isAnimating = (target, root) => toArray(target, root).some(t => [...(REG.get(t) || [])].some(w => w._root));
function responsive(map) {
  const parts = Object.entries(map).map(([q, fn]) => {
    const mq = matchMedia(q); let s = null;
    const sync = () => { if (mq.matches && !s) s = scope(fn); else if (!mq.matches && s) { s.revert(); s = null; } };
    mq.addEventListener('change', sync); sync();
    return { revert() { mq.removeEventListener('change', sync); s?.revert(); s = null; } };
  });
  const self = { revert: () => parts.forEach(p => p.revert()) };
  track(self);
  return self;
}
function scrollTo(target, vars = {}, root) {
  const { scroller, offset = 0, ...rest } = vars;
  const sc = scroller ? one(scroller, root) : document.scrollingElement;
  const el = typeof target === 'number' ? null : one(target, root);
  const y = el ? el.getBoundingClientRect().top - (sc === document.scrollingElement ? 0 : sc.getBoundingClientRect().top) + sc.scrollTop - offset : target;
  return makeTween([sc], { duration: 1, easing: 'inOut3', ...rest, scrollTop: y }, 'to');
}
const utils = {
  clamp: (min, max, v) => v === undefined ? x => Math.min(max, Math.max(min, x)) : Math.min(max, Math.max(min, v)),
  mapRange: (a, b, c, d, v) => { const f = x => c + (x - a) / (b - a) * (d - c); return v === undefined ? f : f(v); },
  interpolate: (a, b, p) => a + (b - a) * p,
  random: (min, max, snap) => { const r = min + Math.random() * (max - min); return snap ? Math.round(r / snap) * snap : r; },
  snap: (inc, v) => { const f = x => Math.round(x / inc) * inc; return v === undefined ? f : f(v); },
  wrap: (min, max, v) => { const f = x => { const r = max - min; return ((x - min) % r + r) % r + min; }; return v === undefined ? f : f(v); },
  toArray
};

function within(root) {
  const defs = {};
  return {
    tweenTo: (t, v) => makeTween(t, v, 'to', defs, root),
    tweenFrom: (t, v) => makeTween(t, v, 'from', defs, root),
    tweenFromTo: (t, v) => makeTween(t, v, 'to', defs, root),
    set: (t, v) => { const tw = makeTween(t, { ...v, duration: 0, paused: true }, 'to', defs, root); tw.render(0, true); engine.flush(); return tw; },
    sequence: o => new Sequence(o, root, defs),
    defaults: o => Object.assign(root ? defs : GLOBAL, o),
    scrollZone: (a, o) => fire(a, o, root),
    split: (t, type) => split(t, type, root),
    follow: (t, k, o) => follow(t, k, o, root),
    alter: (t, m, o) => flip(t, m, o, root),
    kill: t => kill(t, root),
    isAnimating: t => isAnimating(t, root),
    scrollTo: (t, o) => scrollTo(t, o, root),
    pin, spring, scope, responsive, utils, engine
  };
}
const api = within();
api.scrollZone.refresh = fire.refresh;
api.scrollZone.all = () => [...FIRES]; // the live zones (the site kills a page's own when it leaves)
api.scrollZone.batch = fire.batch;
window.mugitu = { ...api, within: r => { const a = within(r); a.scrollZone.refresh = fire.refresh; a.scrollZone.batch = (t, o) => fire.batch(t, o, r); return a; } };
})();
