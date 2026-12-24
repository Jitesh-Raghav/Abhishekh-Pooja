import * as T from '../vendor/three.js';

/* Uniforms shared by every material in the scene. Change a value once, the whole
   night changes with it. */
export const U = {
  uTime: { value: 0 },
  uMirror: { value: 1 },              // -1 while drawing the reflection
  uRes: { value: new T.Vector2(1, 1) },
  uPx: { value: 1 },                  // pixels per css pixel in the current pass
  uTop: { value: new T.Vector3() }, uMid: { value: new T.Vector3() }, uHor: { value: new T.Vector3() },
  uHaze: { value: new T.Vector3() },
  uAmb: { value: new T.Vector3() },
  uMoonCol: { value: new T.Vector3() }, uMoonDir: { value: new T.Vector3(0, .3, -1) },
  uMoonPow: { value: 1 },
  uFogD: { value: .03 },
  uNoise: { value: null },
};

export const skyGLSL = /* glsl */`
  vec3 tone(vec3 c){ float m=max(c.r,max(c.g,c.b)); float k=m>.72?(.72+.28*(1.-exp(-(m-.72)/.42)))/m:1.; vec3 o=c*k; return mix(o,vec3(max(o.r,max(o.g,o.b))),clamp((m-1.1)*.16,0.,.45)); }
  uniform vec3 uTop,uMid,uHor,uHaze,uMoonCol,uMoonDir; uniform float uMoonPow;
  vec3 skyColor(vec3 d){
    float e = max(d.y,0.);
    vec3 c = mix(uHor,uMid,smoothstep(0.,.20,e));
    c = mix(c,uTop,smoothstep(.12,.72,e));
    float m = max(dot(d,uMoonDir),0.);
    c += uMoonCol*(pow(m,16.)*.09 + pow(m,110.)*.08)*uMoonPow;
    c += uHaze*exp(-e*26.)*.55;
    return c;
  }
`;

/* a soft, rounded heart with about the area of the unit circle: negative inside.
   The shape is Inigo Quilez's exact heart, shrunk a little and grown back round. */
export const heartGLSL = /* glsl */`
  float heartD(vec2 p){
    p=(vec2(abs(p.x)*.548,p.y*.572+.505)-vec2(0.,.045))/.905; float d;
    if(p.x+p.y>1.) d=length(p-vec2(.25,.75))-.353553;
    else { vec2 a=p-vec2(0.,1.), b=p-.5*max(p.x+p.y,0.); d=sqrt(min(dot(a,a),dot(b,b)))*sign(p.x-p.y); }
    return (d*.905-.052)*1.79;
  }
`;
export function heartD(x, y) {
  x = Math.abs(x) * .548 / .905; y = (y * .572 + .46) / .905; let d;
  if (x + y > 1) d = Math.hypot(x - .25, y - .75) - .353553;
  else { const k = .5 * Math.max(x + y, 0); d = Math.sqrt(Math.min(x * x + (y - 1) ** 2, (x - k) ** 2 + (y - k) ** 2)) * Math.sign(x - y); }
  return (d * .905 - .052) * 1.79;
}
/* the same heart as n evenly spaced points, clockwise from the notch: [x, y, outward normal x, y, how far round 0..1] */
export function heartPath(n, grow = 0) {
  const at = (a) => { let lo = 0, hi = 2.4; const sx = Math.sin(a), sy = Math.cos(a); for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; heartD(sx * m, sy * m + .02) < grow ? lo = m : hi = m; } return [sx * lo, sy * lo + .02]; };
  const N = 1440, p = Array.from({ length: N + 1 }, (_, i) => at(i / N * Math.PI * 2)), len = [0]; for (let i = 1; i <= N; i++) len.push(len[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const out = []; let j = 0; for (let k = 0; k < n; k++) { const L = (k + .5) / n * len[N]; while (len[j + 1] < L) j++; const t = (L - len[j]) / (len[j + 1] - len[j]), x = p[j][0] + (p[j + 1][0] - p[j][0]) * t, y = p[j][1] + (p[j + 1][1] - p[j][1]) * t, e = .004; let nx = heartD(x + e, y) - heartD(x - e, y), ny = heartD(x, y + e) - heartD(x, y - e); const l = Math.hypot(nx, ny) || 1; out.push([x, y, nx / l, ny / l, (k + .5) / n]); }
  return out;
}
/* lub-dub: 0..1 over one beat, t in beats */
export const lubdub = (t) => { t -= Math.floor(t); const a = (t - .07) / .055, b = (t - .30) / .075; return Math.exp(-a * a) + .62 * Math.exp(-b * b); };

export const litGLSL = /* glsl */`
  uniform float uTime,uMirror,uFogD;
  float fogAmt(float d){ return 1.-exp(-d*d*uFogD*uFogD); }
`;

/* tileable value-noise texture: rg = normal-ish gradient, b = height, a = fbm */
export function noiseTexture(size = 256) {
  let s = 91; const rnd = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  const layer = (cells) => { // tileable gradient noise, 0..1
    const g = Array.from({ length: cells * cells }, () => { const a = rnd() * 6.2832; return [Math.cos(a), Math.sin(a)]; }), out = new Float32Array(size * size);
    const sm = (t) => t * t * t * (t * (t * 6 - 15) + 10), dot = (i, j, x, y) => { const q = g[(j % cells) * cells + (i % cells)]; return q[0] * x + q[1] * y; };
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const fx = x / size * cells, fy = y / size * cells, ix = fx | 0, iy = fy | 0, dx = fx - ix, dy = fy - iy, u = sm(dx), v = sm(dy);
      const n = (dot(ix, iy, dx, dy) * (1 - u) + dot(ix + 1, iy, dx - 1, dy) * u) * (1 - v) + (dot(ix, iy + 1, dx, dy - 1) * (1 - u) + dot(ix + 1, iy + 1, dx - 1, dy - 1) * u) * v;
      out[y * size + x] = Math.min(1, Math.max(0, .5 + n * .82));
    }
    return out;
  };
  const oct = [4, 8, 16, 32, 64].map(layer), amp = [.5, .25, .13, .07, .05];
  const h = new Float32Array(size * size), f = new Float32Array(size * size);
  for (let i = 0; i < h.length; i++) { h[i] = oct[1][i] * .45 + oct[2][i] * .35 + oct[3][i] * .2; let a = 0; for (let o = 0; o < 5; o++) a += oct[o][i] * amp[o]; f[i] = a; }
  const d = new Uint8Array(size * size * 4), at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4, k = 7;
    d[i] = 128 + 127 * Math.max(-1, Math.min(1, (at(x + 1, y) - at(x - 1, y)) * k));
    d[i + 1] = 128 + 127 * Math.max(-1, Math.min(1, (at(x, y + 1) - at(x, y - 1)) * k));
    d[i + 2] = 255 * h[y * size + x]; d[i + 3] = 255 * f[y * size + x];
  }
  const t = new T.DataTexture(d, size, size, T.RGBAFormat, T.UnsignedByteType);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

/* additive light that saturates like paint instead of blowing out to white */
export const GLOW = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcColorFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor };

export const shader = (o) => new T.ShaderMaterial({ ...o, uniforms: { ...U, ...(o.uniforms || {}) } });
