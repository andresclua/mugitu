// tinta procedural compartida por la home y las páginas de cada módulo (prototipo desechable)
// ---------- WebGL: tinta procedural (voronoi + ruido + trazos + tramado), un solo shader a pantalla completa ----------
window.startInk = (cv, U, M, stage, cfg = {}) => {
  const gl = cv.getContext('webgl', { antialias: false, alpha: false }); let draw = () => {};
  if (!gl) { cv.remove(); return draw; }
  const { utils } = mugitu;
  const VS = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
  const FS = `precision highp float;
uniform vec2 uRes, uShift, uMouse; uniform float uLit, uT, uIntro, uFall, uCore, uRed, uStage, uDim, uBurst, uK, uWordS, uPx, uHov;
uniform sampler2D uWord, uFlow;
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
vec2 h22(vec2 p){ float n = h21(p); return vec2(n, h21(p + n)); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + 1.), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 3; i++){ s += a*vn(p); p = p*2.03 + 17.1; a *= .5; } return s; }
// voronoi: x = distancia al centro, y = borde (F2 - F1)
vec2 voro(vec2 p, float t){ vec2 i = floor(p), f = fract(p); float d1 = 8., d2 = 8.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 g = vec2(x, y), o = h22(i + g); o = .5 + .38*sin(t + 6.2831*o);
    float d = length(g + o - f); if (d < d1){ d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return vec2(d1, d2 - d1); }
float disk(vec2 p, float r, float s){ return smoothstep(r, r - s, length(p)); }
void main(){
  vec2 fc = gl_FragCoord.xy, p = (fc - .5*uRes)/uRes.y;
  float asp = uRes.x/uRes.y, t = uT;
  vec2 c = uShift*vec2(asp, 1.)*.5; vec2 q = (p - c)/uK;
  // ratón: la tinta se aparta y deja un remolino
  vec2 m = uMouse*vec2(asp, 1.)*.5, dm = p - m; float lm = length(dm);
  q += normalize(dm + 1e-4)*.05*exp(-lm*lm*28.)/uK;
  vec3 fl = texture2D(uFlow, fc/uRes).rgb; vec2 fv = (fl.rg*2. - 1.)*fl.b;
  q -= fv*.55/uK;
  // máscaras grandes (Ink mask / Grain mask)
  float inkM = fbm(q*1.3 + vec2(t*.03, -t*.02));
  float grM = fbm(q*.8 - 3.1 + t*.015);
  // voronoi + ruido (dominio deformado)
  vec2 w = q + .32*(vec2(fbm(q*1.7 + t*.05), fbm(q*1.7 + 5.2 - t*.04)) - .5);
  float st = uStage;
  float sc = mix(3.2, 5.5, clamp(st - 2., 0., 1.));
  vec2 vv = voro(w*sc, t*.35);
  float cells = smoothstep(.02, .32, vv.y);          // Voronoi Processed: celdas claras, bordes oscuros
  // formas por capítulo
  // uHov: hovering 'ink' (+1) swells the yellow mass, hovering 'magenta' (-1) lets the magenta eat inward
  float hY = max(uHov, 0.), hM = max(-uHov, 0.);
  float R = mix(.72, .2, uCore) - .08*uFall + .1*hY;
  float mass = disk(w, R + .06*sin(t*.7), .28);
  // al caer, lo pesado gotea hacia abajo
  float drip = disk(vec2(w.x*1.6, (w.y + uFall*(.35 + .6*fbm(vec2(w.x*5., 1.))))*.9), R, .3)*(1. - uCore);
  float heavy = smoothstep(.22 - .2*hM, .34 - .1*hM, length(w))*(1. - uCore);
  float s0 = max(mass*(1. - uFall*.7), drip*uFall*.9);
  s0 = max(s0, disk(w, .2, .12)*uCore*1.2);
  // chapter 1 (many animations): one breathing blob that sheds the page's DOM particles (site.js places them on its edge)
  float s1 = disk(w, .38 + .03*sin(t*.9), .2)*(.8 + .35*fbm(w*3. + t*.15));
  float a = t*.25; vec2 rq = mat2(cos(a), -sin(a), sin(a), cos(a))*w; rq.y *= 1.7;
  float s2 = smoothstep(.12, .0, abs(length(rq) - .5))*(.55 + .45*sin(atan(rq.y, rq.x)*3. + t));
  float s3 = smoothstep(.55, .75, fbm(q*2.4 + t*.04))*.9;
  vec2 wuv = vec2((q.x)/uWordS + .5, .5 - q.y/(uWordS*.32)) + .012*(vec2(fbm(q*6. + t*.2), fbm(q*6. - t*.2)) - .5);
  float s4 = (wuv.x > 0. && wuv.x < 1. && wuv.y > 0. && wuv.y < 1.) ? texture2D(uWord, wuv).a : 0.;
  float sh = s0;
  sh = mix(sh, s1, clamp(st, 0., 1.));
  sh = mix(sh, s2, clamp(st - 1., 0., 1.));
  sh = mix(sh, s3, clamp(st - 2., 0., 1.));
  sh = mix(sh, s4, clamp(st - 3., 0., 1.));
  // densidad de tinta: forma × celdas × máscaras
  float d = sh*mix(.55, 1.05, cells)*mix(.75, 1.15, inkM);
  d += fl.b*.35*smoothstep(.2, .8, cells)*(1. - sh);   // la estela deja tinta donde no había
  d = mix(d, sh*1.1, clamp(st - 3., 0., 1.)*.6);
  d *= mix(1., .35, uDim);
  d *= smoothstep(0., 1., uIntro*1.3 - length(q)*.25);
  // WebGL button: the shape flares and a ring of ink runs out from the centre, off the screen at burst 4;
  // perlin noise warps its edge and a soft glow trails it
  float bk = min(uBurst, 1.)*(1. - smoothstep(2.6, 4., uBurst)), bR = uBurst*.55 + uBurst*uBurst*.12;
  float wob = fbm(normalize(q + 1e-4)*2.5 + vec2(t*.7, uBurst*1.3)) - .5;
  float rd0 = length(q) - bR*(1. + wob*.9) - wob*.25*bk;
  float ring = smoothstep(.12 + .08*uBurst, 0., abs(rd0))*mix(.45, 1., cells)*bk;
  float glow = exp(-abs(rd0)*1.7)*bk;
  d += bk*1.3*sh + 1.2*ring;
  // trazos curvos (StrokeB Curved) que rayan los medios tonos
  float bend = vn(q*2.2 + t*.03)*3.;
  float strokes = .5 + .5*sin((q.x*.6 + q.y + bend*.12)*uRes.y/uPx*.55);
  d *= mix(1., .82 + .18*strokes, smoothstep(.15, .5, d)*(1. - smoothstep(.75, 1., d)));
  // tramado aleatorio con grano que tiembla en pasos
  // ponytail: mod keeps the hash input small; with a raw t the float runs out of precision after ~5 min and the grain freezes
  float r = h21(floor(fc/uPx) + mod(floor(t*14.), 61.)*vec2(7.31, 3.17));
  float edge = mix(.16, .32, grM);
  float yel = smoothstep(.5 - edge, .5 + edge, d);
  float mag = smoothstep(.16 - edge*.5, .5, d);
  vec3 Y = vec3(1., .96, .28), Mg = vec3(.86, .16, .82), B = vec3(.02);
  // en el capítulo 1 lo que sobra (27,7 kB) se tiñe de magenta
  float rd = clamp(uRed + hM, 0., 1.)*(1. - hY)*heavy*clamp(1. - st, 0., 1.);
  Y = mix(Y, Mg, rd*.85);
  // chapter 1: the ordering switched off turns the blob red
  float off = uRed*clamp(1. - abs(st - 1.)*2., 0., 1.);
  Y = mix(Y, vec3(1., .36, .49), off); Mg = mix(Mg, vec3(.69, .15, .44), off);
  B = mix(B, vec3(.95, .94, .9), uLit); Y = mix(Y, vec3(.07), uLit);   // luz encendida: papel claro, la tinta amarilla pasa a negra
  vec3 col = B + vec3(.035)*(1. - 2.*uLit)*step(r, .5);
  if (r < mag) col = Mg*(.75 + .25*grM);
  if (r < yel) col = Y;
  col += mix(Mg, Y, .45)*glow*.8*(1. - uLit);
  gl_FragColor = vec4(col, 1.);
}`;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  // la palabra "mugitu" como textura (máscara alfa)
  const wc = document.createElement('canvas'); wc.width = 1024; wc.height = 328;
  const wordT = gl.createTexture();
  const wx = wc.getContext('2d');
  const paintWord = w => { wx.clearRect(0, 0, wc.width, wc.height); wx.fillStyle = '#fff'; wx.font = '900 300px "Schibsted Grotesk", sans-serif'; wx.font = `900 ${Math.min(300, 300 * 940 / wx.measureText(w).width)}px "Schibsted Grotesk", sans-serif`;  // palabras largas: se encoge hasta caber en 1024 px
    wx.textAlign = 'center'; wx.textBaseline = 'middle'; wx.filter = 'blur(6px)'; wx.fillText(w, 512, 172);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, wordT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, wc); };
  paintWord(cfg.word || 'mugitu');
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  // flowmap (como OGL Flowmap): textura de 128 px que guarda la velocidad del ratón y se disipa
  const FW = 128, FFS = `precision highp float; uniform sampler2D tMap; uniform vec2 uM, uV; uniform float uAsp, uDk, uR; varying vec2 v;
void main(){ vec3 c = texture2D(tMap, v).rgb; vec2 vel = (c.rg*2. - 1.)*uDk; float k = c.b*uDk;
  vec2 d = v - uM; d.x *= uAsp; float f = smoothstep(uR, 0., length(d))*min(1., length(uV)*14.);
  vel = mix(vel, clamp(uV*10., -1., 1.), f); k = mix(k, 1., f);
  gl_FragColor = vec4(vel*.5 + .5, k, 1.); }`;
  const fp = gl.createProgram();
  gl.attachShader(fp, sh(gl.VERTEX_SHADER, `attribute vec2 p; varying vec2 v; void main(){ v = p*.5 + .5; gl_Position = vec4(p, 0., 1.); }`)); gl.attachShader(fp, sh(gl.FRAGMENT_SHADER, FFS)); gl.linkProgram(fp);
  const fbo = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, FW, FW, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(FW * FW * 4).map((_, i) => i % 4 === 2 ? 0 : 128));
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const b = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, b }; };
  let fa = fbo(), fb = fbo(); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const fu = { tMap: gl.getUniformLocation(fp, 'tMap'), uM: gl.getUniformLocation(fp, 'uM'), uV: gl.getUniformLocation(fp, 'uV'), uAsp: gl.getUniformLocation(fp, 'uAsp'), uDk: gl.getUniformLocation(fp, 'uDk'), uR: gl.getUniformLocation(fp, 'uR') };
  const P = { x: .5, y: .5, tx: .5, ty: .5, px: .5, py: .5, vx: 0, vy: 0 };
  addEventListener('pointermove', e => { P.tx = e.clientX / innerWidth; P.ty = 1 - e.clientY / innerHeight; });
  const flow = () => {
    // heavy: the brush drags behind the pointer (inertia) and its speed builds up slowly
    const hv = U.heavy || 0, pull = 1 - .93 * hv, sm = .3 - .2 * hv;
    P.x += (P.tx - P.x) * pull; P.y += (P.ty - P.y) * pull;
    P.vx += (P.x - P.px - P.vx) * sm; P.vy += (P.y - P.py - P.vy) * sm; P.px = P.x; P.py = P.y;
    gl.useProgram(fp); gl.bindFramebuffer(gl.FRAMEBUFFER, fb.b); gl.viewport(0, 0, FW, FW);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, fa.t); gl.uniform1i(fu.tMap, 1);
    gl.uniform2f(fu.uM, P.x, P.y); gl.uniform2f(fu.uV, P.vx, P.vy); gl.uniform1f(fu.uAsp, innerWidth / innerHeight); gl.uniform1f(fu.uDk, .965 + .022 * hv); gl.uniform1f(fu.uR, .16 + .1 * hv);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    [fa, fb] = [fb, fa];
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.useProgram(pr);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, fa.t); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, wordT);
  };
  const u = {}; for (const k of ['uLit', 'uRes', 'uShift', 'uMouse', 'uT', 'uIntro', 'uFall', 'uCore', 'uRed', 'uStage', 'uDim', 'uBurst', 'uK', 'uWordS', 'uPx', 'uHov']) u[k] = gl.getUniformLocation(pr, k);
  gl.useProgram(pr); gl.uniform1i(gl.getUniformLocation(pr, 'uWord'), 0); gl.uniform1i(gl.getUniformLocation(pr, 'uFlow'), 1);
  let W = 0, H = 0, dpr = 1;
  // ponytail: se pinta a media resolución CSS y el navegador lo escala en píxeles: el grano queda de 2 px y el coste baja ~9x frente a 1.5x dpr
  const size = () => { dpr = 0.5; W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; gl.viewport(0, 0, cv.width, cv.height); };
  size(); addEventListener('resize', size);
  // posición e intensidad según el capítulo (0 masa, 1 blob de partículas, 2 anillo, 3 constelación, 4 palabra)
  const D = { SX: [.32, .36, .36, 0, .58], SYd: [0, 0, 0, 0, .18], SYm: [-.42, -.3, -.42, 0, .4], DIM: [0, .1, .1, .5, 0] };
  const C = k => cfg[k] || D[k];  // cfg se lee en cada frame: cada página cambia la forma sin reiniciar el WebGL
  const at = (arr, st) => { const i = Math.min(3, Math.floor(st)); return utils.interpolate(arr[i], arr[i + 1], utils.clamp(0, 1, st - i)); };
  let last = -1;
  draw = time => {
    // ponytail: 30 fps bastan para tinta y grano; la mitad de trabajo de GPU
    if (time - last < 1 / 31 && time > 0) return; last = time;
    const wide = W > 900, asp = W / H, st = stage();
    flow();
    gl.uniform2f(u.uRes, cv.width, cv.height); gl.uniform1f(u.uT, time); gl.uniform1f(u.uIntro, U.intro); gl.uniform1f(u.uFall, U.fall); gl.uniform1f(u.uCore, U.core); gl.uniform1f(u.uRed, U.red); gl.uniform1f(u.uLit, U.lit || 0);
    gl.uniform1f(u.uStage, st); gl.uniform1f(u.uDim, at(C('DIM'), st)); gl.uniform1f(u.uBurst, U.burst); gl.uniform1f(u.uHov, U.hov || 0);
    gl.uniform1f(u.uK, wide ? .62 : Math.min(.62, asp * .95)); gl.uniform1f(u.uWordS, wide ? .93 : Math.min(1.35, asp * 1.5)); gl.uniform1f(u.uPx, 1);
    gl.uniform2f(u.uShift, wide ? at(C('SX'), st) : 0, at(C(wide ? 'SYd' : 'SYm'), st));
    gl.uniform2f(u.uMouse, M.x, M.y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  draw.setWord = paintWord;
  return draw;
};
