import * as T from '../vendor/three.js';
import { U, shader, litGLSL, skyGLSL } from './glsl.js';
import { lotusGeometry, petalGLSL, petalFrag, FIELD_LAYERS, HERO_LAYERS } from './lotus.js';

const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), E = new T.Euler();
const TAU = Math.PI * 2;

/* half-width of the open channel the moonlight runs down */
export const channel = (z) => 0.62 + Math.max(0, 3.2 - z) * 0.115;

export function layout(rng) {
  const pads = [], blooms = [];
  const R = (a, b) => a + rng() * (b - a);
  const free = (x, z, r) => pads.every((p) => Math.hypot(p.x - x, p.z - z) > (p.r + r) * .74);
  const pad = (x, z, r, y = .012) => pads.push({ x, z, r, y, a: rng() * TAU, h: rng(), s: rng() });
  // placed by hand: the ones that frame the picture
  pad(-1.05, 3.55, .56); pad(1.18, 3.15, .62); pad(-.98, 2.2, .44); pad(.92, 1.7, .40); pad(1.72, 2.2, .5); pad(-1.75, 2.75, .58); pad(-1.25, .9, .5); pad(1.35, .55, .46);
  let guard = 0;
  while (pads.length < 128 && guard++ < 9000) {
    const z = 4.6 - Math.pow(rng(), .82) * 21, side = rng() < .5 ? -1 : 1, r = R(.26, .66);
    const x = side * (channel(z) + r * .55 + Math.pow(rng(), 1.7) * (2.4 + (4.6 - z) * .42));
    if (free(x, z, r)) pad(x, z, r);
  }
  const bl = (x, z, h, s, b, hue = rng() * .7) => blooms.push({ x, z, h, s, b, hue, p: rng() * TAU, a: rng() * TAU });
  bl(-1.22, 2.95, .40, .46, .92, .1); bl(1.34, 2.55, .30, .42, .72, .3); bl(-.86, 1.72, .52, .25, .0, .1); bl(1.02, 1.15, .16, .34, 1., .5); bl(-1.62, 1.55, .22, .44, .85, .2); bl(1.86, 1.75, .62, .30, .12, .2);
  bl(-1.12, .25, .12, .36, 1., .6); bl(1.62, -.1, .44, .40, .66, .1);
  guard = 0;
  while (blooms.length < 40 && guard++ < 4000) {
    const z = 3.6 - Math.pow(rng(), .8) * 17, side = rng() < .5 ? -1 : 1;
    const x = side * (channel(z) + .28 + Math.pow(rng(), 1.5) * (1.9 + (4.6 - z) * .34)), k = rng();
    if (blooms.some((b) => Math.hypot(b.x - x, b.z - z) < .62)) continue;
    bl(x, z, k < .3 ? R(.35, .75) : R(.06, .42), k < .3 ? R(.20, .28) : R(.30, .46), k < .3 ? R(0, .22) : R(.55, 1));
  }
  return { pads, blooms };
}

/* Everything on the water is drawn twice (once as its own reflection), so only what is
   close to the camera gets the fine mesh. `fine` is hidden in the reflection, `plain`
   stands in for it there. */
const detail = (grp, fine, plain, both) => { grp.add(fine, plain, both); plain.visible = false; grp.detail = (on) => { fine.visible = on; plain.visible = !on; }; return grp; };

function padGeometry(rings = 6, seg = 44) {
  const p = [], id = [];
  for (let j = 0; j <= rings; j++) for (let i = 0; i <= seg; i++) p.push(Math.pow(j / rings, .8), i / seg * TAU, 0);
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1; id.push(a, b, d, a, d, c); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(id); return g;
}

export function makePads(pads) {
  const m = shader({
    side: T.DoubleSide,
    vertexShader: litGLSL + `attribute vec2 iS; varying vec2 vR; varying vec3 vP,vN,vL; varying float vH;
      void main(){ float r=position.x,a=position.y,s=iS.y*6.283; vH=iS.x;
        float w=1.+.035*sin(a*7.+s)+.02*sin(a*13.+s*2.);
        float curl=smoothstep(.62,1.,r)*(.075+.085*sin(a*3.+s)+.03*sin(a*8.+s*3.));
        vec3 q=vec3(cos(a)*r*w, curl+.018*sin(uTime*.8+s)*r, sin(a)*r*w);
        vec4 wp=modelMatrix*instanceMatrix*vec4(q,1.); vP=wp.xyz; vR=vec2(r,a);
        vec3 rd=vec3(cos(a),0.,sin(a)); float sl=smoothstep(.60,1.,r)*(.30+.34*sin(a*3.+s));
        vN=normalize(vec3(0.,1.,0.)-rd*sl); vL=lampLight(vP*vec3(1.,uMirror,1.),vN);
        gl_Position=projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: skyGLSL + `uniform float uFogD; uniform vec3 uAmb; varying vec2 vR; varying vec3 vP,vN,vL; varying float vH;
      void main(){ float r=vR.x,a=vR.y; vec3 V=normalize(cameraPosition-vP), N=normalize(vN);
        vec3 inner=mix(vec3(.20,.50,.36),vec3(.13,.42,.42),vH), outer=mix(vec3(.05,.24,.25),vec3(.03,.18,.28),vH);
        vec3 c=mix(inner,outer,smoothstep(.05,.95,r));
        /* veins fork once on the way out */
        float k=20.; float fa=a/6.2831853*k; float fw=fwidth(fa); fw=min(fw,.5);
        float v1=1.-smoothstep(.02/max(r,.1),.02/max(r,.1)+fw*1.3,abs(fract(fa)-.5));
        float sp=smoothstep(.45,.95,r)*.24; float f2=fract(fa+.5)-.5; float v2=1.-smoothstep(.015,.015+fw*1.3,abs(abs(f2)-sp)); v2*=smoothstep(.45,.6,r);
        float vv=max(v1*(1.-smoothstep(.35,.62,r)*.0),0.)*(1.-smoothstep(.93,.98,r)); 
        c=mix(c,vec3(.55,.80,.56),clamp(vv*.50+v2*.18,0.,1.)*(1.-smoothstep(.3,.5,fw)));
        /* gold rim, and a ring of gold dots */
        float er=fwidth(r); float rim=smoothstep(.955-er,.965,r);
        vec3 gold=vec3(.97,.76,.36);
        float da=a/6.2831853*60.; vec2 dq=vec2((fract(da)-.5)*r*6.2831853/60., r-.885); float dt=1.-smoothstep(.009,.009+er*1.3,length(dq)); dt*=1.-smoothstep(.010,.03,er);
        float shin=pow(max(dot(reflect(-V,N),normalize(uMoonDir+vec3(0.,.25,0.))),0.),16.);
        vec3 l=uAmb*(.55+.25*N.y)+uMoonCol*uMoonPow*(.16+.5*pow(max(dot(N,uMoonDir),0.),1.3))+vL*.85;
        c*=l; c+=uMoonCol*uMoonPow*shin*.22;
        c=mix(c,gold*(uAmb*.55+uMoonCol*uMoonPow*(.30+.8*shin)+vL*.8),clamp(rim*.85+dt*.75,0.,1.));
        c*=mix(.62,1.,smoothstep(0.,.18,r));
        float d=length(cameraPosition-vP); float f=1.-exp(-d*d*uFogD*uFogD); c=mix(c,skyColor(vec3(vP.x-cameraPosition.x,.0,vP.z-cameraPosition.z)/d+vec3(0.,.012,0.)),f*.86);
        gl_FragColor=vec4(tone(c),1.); }`,
  });
  const set = (g, list) => {
    const n = list.length, o = new T.InstancedMesh(g, m, n), a = new Float32Array(n * 2);
    list.forEach((p, i) => { E.set((p.s - .5) * .06, p.a, (p.h - .5) * .06); o.setMatrixAt(i, M.compose(P.set(p.x, p.y, p.z), Q.setFromEuler(E), S.setScalar(p.r))); a[i * 2] = p.h; a[i * 2 + 1] = p.s; });
    g.setAttribute('iS', new T.InstancedBufferAttribute(a, 2)); o.frustumCulled = false; o.renderOrder = 6; return o;
  };
  const near = pads.filter((p) => p.z > .4), far = pads.filter((p) => p.z <= .4);
  return detail(new T.Group(), set(padGeometry(), near), set(padGeometry(4, 26), near), set(padGeometry(4, 26), far));
}

const bloomFrag = (extra = '') => petalFrag + skyGLSL.replace('uniform vec3 uTop,uMid,uHor,uHaze,uMoonCol,uMoonDir;', 'uniform vec3 uTop,uMid,uHor,uHaze;') + `
  uniform float uFogD; varying vec2 vQ; varying vec3 vN,vP,vL; varying vec3 vT; ${extra}
  void main(){ vec3 N=normalize(vN); float back=gl_FrontFacing?0.:1.; vec3 V=normalize(cameraPosition-vP); if(dot(N,V)<0.) N=-N;
    vec3 c=petalColor(vQ,vT.x,vT.y,back); c=mix(c,vec3(.44,.62,.36),(1.-smoothstep(.05,.24,vQ.y))*smoothstep(.55,1.,vT.x)*back);
    float d=dot(N,uMoonDir), wrap=max(0.,(d+.35)/1.35), tr=pow(max(0.,-d),1.1)*(.30+.70*vQ.y);
    float ao=mix(mix(.46,.80,back),1.,smoothstep(0.,.55,vQ.y+.14*vT.x));
    float rim=pow(1.-max(dot(N,V),0.),3.);
    vec3 l=uAmb*ao+uMoonCol*uMoonPow*(wrap*.46+tr*.62)+vL*(.55+.45*ao)+vT.z*vec3(1.35,.80,.42)*(1.-vQ.y)*1.1;
    vec3 o=c*l+uMoonCol*uMoonPow*rim*.20;
    float ds=length(cameraPosition-vP), f=1.-exp(-ds*ds*uFogD*uFogD);
    o=mix(o,skyColor(vec3(vP.x-cameraPosition.x,0.,vP.z-cameraPosition.z)/ds+vec3(0.,.012,0.)),f*.80);
    gl_FragColor=vec4(tone(o),1.); }`;

export function makeField(blooms, rng) {
  const seen = [], n = blooms.length, fine = lotusGeometry(FIELD_LAYERS, 6, 10, () => { const v = rng(); seen.push(v); return v; }), plain = () => { let i = 0; return lotusGeometry(FIELD_LAYERS, 4, 6, () => seen[i++]); };
  const m = shader({
    side: T.DoubleSide,
    vertexShader: litGLSL + petalGLSL + `attribute vec2 aUv; attribute vec4 aPet; attribute vec4 iB; uniform float uOpen; varying vec2 vQ; varying vec3 vN,vP,vL,vT;
      void main(){ vec3 p,nn; float b=clamp(iB.x*uOpen,0.,1.); petalFrame(aUv,aPet,b,p,nn);
        float sw=sin(uTime*.7+iB.z)*.045+sin(uTime*1.3+iB.z*2.)*.018; p.x+=sw*(p.y+.6); 
        vec4 w=modelMatrix*instanceMatrix*vec4(p,1.); vP=w.xyz; vQ=aUv; vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*nn);
        vT=vec3(aPet.y,iB.y,0.); vL=lampLight(vP*vec3(1.,uMirror,1.),vN*vec3(1.,uMirror,1.)); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: bloomFrag(), uniforms: { uOpen: { value: 1 } },
  });
  const set = (g, list) => {
    const o = new T.InstancedMesh(g, m, list.length), a = new Float32Array(list.length * 4);
    list.forEach((b, i) => { E.set(Math.sin(b.p) * .16, b.a, Math.cos(b.p) * .16); o.setMatrixAt(i, M.compose(P.set(b.x, b.h, b.z), Q.setFromEuler(E), S.setScalar(b.s))); a.set([b.b, b.hue, b.p, 0], i * 4); });
    g.setAttribute('iB', new T.InstancedBufferAttribute(a, 4)); o.frustumCulled = false; o.renderOrder = 2; return o;
  };
  const near = blooms.filter((b) => b.z > -1.2), far = blooms.filter((b) => b.z <= -1.2);
  // stems
  const sg = new T.CylinderGeometry(.016, .022, 1, 6, 1, true); sg.translate(0, .5, 0);
  const sm = shader({
    vertexShader: litGLSL + `varying vec3 vP,vL; varying float vY; void main(){ vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); w.x+=sin(uTime*.7)*.004; vP=w.xyz; vY=position.y; vL=lampLight(vP*vec3(1.,uMirror,1.),vec3(0.,0.,1.)); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec3 uAmb,uMoonCol; varying vec3 vP,vL; varying float vY; void main(){ gl_FragColor=vec4(vec3(.22,.46,.30)*(uAmb*.8+uMoonCol*.16+vL),1.); }`,
  });
  const st = new T.InstancedMesh(sg, sm, n);
  blooms.forEach((b, i) => st.setMatrixAt(i, M.compose(P.set(b.x, -.12, b.z), Q.identity(), S.set(1, b.h + .15, 1))));
  st.frustumCulled = false; st.renderOrder = 2;
  const grp = detail(new T.Group(), set(fine, near), set(plain(), near), set(plain(), far)); grp.add(st); grp.open = m.uniforms.uOpen; return grp;
}

export function makeHero(rng) {
  const g = lotusGeometry(HERO_LAYERS, 12, 22, rng);
  const m = shader({
    side: T.DoubleSide, uniforms: { uBloom: { value: 0 }, uInner: { value: 0 } },
    vertexShader: litGLSL + petalGLSL + `attribute vec2 aUv; attribute vec4 aPet; uniform float uBloom,uInner; varying vec2 vQ; varying vec3 vN,vP,vL,vT;
      void main(){ vec3 p,nn; petalFrame(aUv,aPet,uBloom,p,nn); vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vQ=aUv; vN=normalize(mat3(modelMatrix)*nn);
        vT=vec3(aPet.y,.12,uInner); vL=lampLight(vP*vec3(1.,uMirror,1.),vN*vec3(1.,uMirror,1.)); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: bloomFrag(),
  });
  const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 2; o.uni = m.uniforms; return o;
}
