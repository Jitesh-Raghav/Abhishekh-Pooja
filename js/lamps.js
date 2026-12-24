import * as T from '../vendor/three.js';
import { U, shader, litGLSL, skyGLSL, GLOW } from './glsl.js';

const TAU = Math.PI * 2;

/* one floating diya: leaf plate, ring of marigolds, clay bowl */
function lampGeometry(rng) {
  const pos = [], nor = [], col = [], uv = [], id = [];
  const v = (p, n, c, q = [0, 0]) => { pos.push(...p); nor.push(...n); col.push(...c); uv.push(...q); return pos.length / 3 - 1; };
  // leaf plate
  const seg = 26, c0 = v([0, .004, 0], [0, 1, 0], [.20, .42, .26], [0, 0]); let prev = [];
  for (let j = 1; j <= 2; j++) { const row = []; for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, r = (j === 1 ? .16 : .285) * (1 + .06 * Math.sin(a * 5) * (j - 1)); row.push(v([Math.cos(a) * r, .004 + (j - 1) * (.03 + .015 * Math.sin(a * 5)), Math.sin(a) * r], [-Math.cos(a) * .3 * (j - 1), 1, -Math.sin(a) * .3 * (j - 1)], j === 1 ? [.17, .40, .24] : [.38, .56, .28], [j / 2, 0])); } for (let i = 0; i < seg; i++) { if (j === 1) id.push(c0, row[i + 1], row[i]); else id.push(prev[i], prev[i + 1], row[i + 1], prev[i], row[i + 1], row[i]); } prev = row; }
  // marigolds (q.y = 1 marks them, q.x = ring position for the ruffle)
  const N = 11;
  for (let k = 0; k < N; k++) {
    const a = k / N * TAU + rng() * .14, R = .200, cx = Math.cos(a) * R, cz = Math.sin(a) * R, rr = .050 + rng() * .010, h = k % 3 === 0 ? [1., .78, .16] : k % 3 === 1 ? [1., .50, .06] : [.98, .62, .08], A = 8, B = 4, rows = [];
    for (let j = 0; j <= B; j++) { const row = [], th = j / B * Math.PI * .62; for (let i = 0; i <= A; i++) { const f = i / A * TAU, ru = 1 + .10 * Math.sin(f * 5 + j * 1.9) * (j > 0 ? 1 : 0), nx = Math.sin(th) * Math.cos(f), ny = Math.cos(th), nz = Math.sin(th) * Math.sin(f); const sh = .72 + .28 * ((j % 2) ? 1 : .4) + .10 * Math.sin(f * 5 + j * 1.9); row.push(v([cx + nx * rr * ru, .036 + ny * rr * .78, cz + nz * rr * ru], [nx, ny, nz], h.map((q) => q * sh), [th, 2 + f])); } rows.push(row); }
    for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) id.push(rows[j][i], rows[j + 1][i + 1], rows[j + 1][i], rows[j][i], rows[j][i + 1], rows[j + 1][i + 1]);
  }
  // clay bowl with a pinched lip toward +z
  const prof = [[.055, .010], [.098, .030], [.122, .062], [.128, .090], [.114, .092], [.092, .066], [.0, .058]], S = 28, br = [];
  prof.forEach((q, j) => { const row = []; for (let i = 0; i <= S; i++) { const a = i / S * TAU, sp = Math.pow(Math.max(0, Math.cos(a)), 14) * .42 * (q[0] / .128), r = q[0] * (1 + sp); const n = j < 3 ? [Math.sin(a), -.2, Math.cos(a)] : j < 5 ? [Math.sin(a) * .3, 1, Math.cos(a) * .3] : [-Math.sin(a) * .4, 1, -Math.cos(a) * .4]; const c = j === 6 ? [.86, .52, .16] : j >= 5 ? [.62, .30, .14] : (j === 3 || j === 4) ? [.98, .82, .56] : [.74, .33, .18]; row.push(v([Math.sin(a) * r, q[1], Math.cos(a) * r], n, c, [0, .5])); } br.push(row); });
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < S; i++) id.push(br[j][i], br[j][i + 1], br[j + 1][i + 1], br[j][i], br[j + 1][i + 1], br[j + 1][i]);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('aCol', new T.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(id);
  return g;
}

/* where the lamps throw their light: a 56x96 map, recomputed on the cpu */
class GlowMap {
  constructor() { this.w = 56; this.h = 96; this.o = [-7, -18]; this.s = [14, 24]; this.f = new Float32Array(this.w * this.h * 3); this.d = new Uint8Array(this.w * this.h * 4); this.t = new T.DataTexture(this.d, this.w, this.h, T.RGBAFormat, T.UnsignedByteType); this.t.magFilter = this.t.minFilter = T.LinearFilter; U.uGlow.value = this.t; U.uGlowO.value.set(...this.o); U.uGlowS.value.set(...this.s); }
  bake(lamps) {
    const { w, h, f, d, o, s } = this, cx = s[0] / w, cz = s[1] / h; f.fill(0); const rad = 2.6;
    for (const l of lamps) { if (l.lit < .01) continue; const i0 = Math.max(0, Math.floor((l.x - rad - o[0]) / cx)), i1 = Math.min(w - 1, Math.ceil((l.x + rad - o[0]) / cx)), j0 = Math.max(0, Math.floor((l.z - rad - o[1]) / cz)), j1 = Math.min(h - 1, Math.ceil((l.z + rad - o[1]) / cz));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = l.x - (o[0] + (i + .5) * cx), dz = l.z - (o[1] + (j + .5) * cz), q = dx * dx + dz * dz; if (q > rad * rad) continue; const e = 1 - q / (rad * rad), I = l.lit * l.pow * e * e / (1 + q * 3.2), k = (j * w + i) * 3, r = Math.sqrt(q) + .12; f[k] += I; f[k + 1] += dx / r * I; f[k + 2] += dz / r * I; } }
    for (let i = 0; i < w * h; i++) { const I = f[i * 3], q = i * 4; d[q] = 255 * (1 - Math.exp(-I * .95)); d[q + 1] = I > 1e-4 ? 128 + 127 * f[i * 3 + 1] / I : 128; d[q + 2] = I > 1e-4 ? 128 + 127 * f[i * 3 + 2] / I : 128; d[q + 3] = 255; }
    this.t.needsUpdate = true;
  }
}

export class Lamps {
  constructor(list, rng) {
    this.list = list.map((l) => ({ lit: 0, to: 0, pow: 1, s: 1, a: rng() * TAU, p: rng() * TAU, vis: 1, ...l })); const n = this.list.length; this.map = new GlowMap(); this.group = new T.Group();
    this.a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.b = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.a.setUsage(T.DynamicDrawUsage); this.b.setUsage(T.DynamicDrawUsage);
    const inst = (g) => { const i = new T.InstancedBufferGeometry(); i.index = g.index; for (const k in g.attributes) i.setAttribute(k, g.attributes[k]); i.setAttribute('iA', this.a); i.setAttribute('iB', this.b); i.instanceCount = n; return i; };
    const head = `attribute vec4 iA,iB; /* A: x,z,lit,phase  B: scale,angle,visible,push */`;
    const bob = `vec3 bob(){ return vec3(iA.x+sin(uTime*.23+iA.w)*.03, .012*sin(uTime*1.1+iA.w)+iB.w, iA.y+cos(uTime*.19+iA.w*1.7)*.03); }`;
    const body = new T.Mesh(inst(lampGeometry(rng)), shader({
      side: T.DoubleSide,
      vertexShader: litGLSL + head + bob + `attribute vec3 aCol; varying vec2 vU; varying vec3 vC,vN,vP,vL; varying vec3 vO; varying float vLit;
        void main(){ float a=iB.y,c=cos(a),s=sin(a); vec3 p=position*iB.x*iB.z; p.xz=mat2(c,-s,s,c)*p.xz; vec3 nn=normal; nn.xz=mat2(c,-s,s,c)*nn.xz;
          vec3 t=vec3(sin(uTime*.9+iA.w)*.05,0.,cos(uTime*.8+iA.w)*.05); p.y+=dot(p,t); p+=bob(); vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=nn; vC=aCol; vU=uv; vLit=iA.z; vO=position; vL=lampLight(w.xyz*vec3(1.,uMirror,1.),nn); gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: skyGLSL + `uniform vec3 uAmb; uniform float uFogD,uTime; varying vec3 vC,vN,vP,vL,vO; varying vec2 vU; varying float vLit;
        void main(){ vec3 N=normalize(vN); vec3 toF=vec3(0.,.16,.05)-vO; float d2=dot(toF,toF); float own=vLit*(.35+.65*max(0.,dot(N,normalize(toF))))/(1.+d2*26.);
          vec3 l=uAmb*(.55+.3*N.y)+uMoonCol*uMoonPow*(.10+.32*max(0.,dot(N,uMoonDir)))+vL*.35+vec3(1.55,.86,.38)*own*1.15; vec3 c=vC; if(vU.y>1.5){ float rg=vU.x*3.4; float pt=abs(sin((vU.y-2.)*(4.+floor(rg))+floor(rg)*1.7)); c*=.60+.52*(smoothstep(0.,.55,fract(rg))*.55+.45)*(.66+.34*pt); } c*=l; 
          float ds=length(cameraPosition-vP), f=1.-exp(-ds*ds*uFogD*uFogD); c=mix(c,skyColor(vec3(vP.x-cameraPosition.x,0.,vP.z-cameraPosition.z)/ds+vec3(0.,.012,0.)),f*.8);
          gl_FragColor=vec4(tone(c),1.); }`,
    }));
    const pq = new T.PlaneGeometry(2, 2);
    const flame = new T.Mesh(inst(pq), shader({
      transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      vertexShader: `uniform float uTime,uMirror;` + head + bob + `varying vec2 vQ; varying vec2 vI;
        void main(){ vQ=vec2(position.x,position.y*.5+.5); vI=iA.zw; float s=iB.x*iB.z*iA.z; vec3 b=bob(); float a=iB.y; b+=vec3(sin(a)*-.0,.080,0.)*iB.x; vec4 mv=viewMatrix*modelMatrix*vec4(b,1.);
          mv.x+=position.x*.088*s; mv.y+=uMirror*(position.y*.5+.46)*.31*s; mv.z+=.05; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform float uTime; varying vec2 vQ,vI;
        void main(){ float y=vQ.y, x=vQ.x; float t=uTime+vI.y*3.; x+=(sin(t*7.+y*5.)*.10+sin(t*12.7+y*9.)*.05)*y*y; y*=1.02+.05*sin(t*10.);
          float w=1.05*pow(max(y,0.),.55)*pow(max(1.-y,0.),.95)*1.35; float d=abs(x)/max(w,1e-3);
          float a=(1.-smoothstep(.55,1.,d))*step(y,1.)*smoothstep(0.,.08,y); float core=(1.-smoothstep(.0,.62,d))*smoothstep(.10,.32,y)*(1.-smoothstep(.45,.86,y));
          vec3 c=mix(vec3(1.,.42,.07),vec3(1.,.80,.32),1.-smoothstep(.2,1.,d)); c=mix(c,vec3(1.,.97,.86),core); c=mix(vec3(.34,.42,.95),c,smoothstep(.0,.20,y)*.85+.15);
          a*=mix(.55,1.,smoothstep(.02,.22,y)); gl_FragColor=vec4(c*a*1.12,a*.55)*step(.02,vI.x); }`,
    }));
    const glow = new T.Mesh(inst(pq), shader({
      ...GLOW, uniforms: { uGlowK: { value: 1 } },
      vertexShader: `uniform float uTime,uMirror;` + head + bob + `varying vec2 vQ; varying float vL;
        void main(){ vQ=position.xy; vec3 b=bob(); b.y+=.19*iB.x; float fl=1.+.05*sin(uTime*9.+iA.w*5.)+.04*sin(uTime*15.+iA.w); vL=iA.z*iB.z*fl; vec4 mv=viewMatrix*modelMatrix*vec4(b,1.); mv.xy+=position.xy*vec2(1.,uMirror)*1.05*iB.x*(.7+.3*iA.z); mv.z+=.12; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec2 vQ; varying float vL; uniform float uGlowK; void main(){ float r=length(vQ); float g=exp(-r*r*30.)*.34+exp(-r*5.2)*.24; g*=1.-smoothstep(.55,1.,r); gl_FragColor=vec4(vec3(1.,.55,.18)*g*vL*uGlowK,1.); }`,
    }));
    body.renderOrder = 3; flame.renderOrder = 12; glow.renderOrder = 11; [body, flame, glow].forEach((o) => { o.frustumCulled = false; this.group.add(o); }); this.glowK = glow.material.uniforms.uGlowK; this.acc = 1; this.sync();
  }
  sync() { this.list.forEach((l, i) => { this.a.setXYZW(i, l.x, l.z, l.lit, l.p); this.b.setXYZW(i, l.s, l.a, l.vis, l.y || 0); }); this.a.needsUpdate = this.b.needsUpdate = true; const n = this.list.some((l, i) => i && l.vis > 0) ? this.list.length : 1; for (const o of this.group.children) o.geometry.instanceCount = n; }
  update(dt) { let moving = false; for (const l of this.list) { const d = l.to - l.lit; if (Math.abs(d) > .002) { l.lit += d * Math.min(1, dt * (l.to ? 3.2 : 5)); moving = true; } else l.lit = l.to; } this.acc += dt; if (moving || this.dirty || this.acc > .5) { this.sync(); this.map.bake(this.list); this.acc = 0; this.dirty = false; } }
}
