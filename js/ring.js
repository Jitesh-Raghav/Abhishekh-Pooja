import * as T from '../vendor/three.js';
import { shader, skyGLSL, heartGLSL, GLOW } from './glsl.js';

/* An old photographer's trick, worked out properly. Stand a ring in the fold of an open
   book, put a light behind it, and the two sloping pages bend its round shadow into a
   heart. The curve of the pages and the place of the light were fitted so the heart comes
   out right from where we are looking. It works at home too, with a real ring and a torch. */
const SLOPE = .70, DEEP = .458, TUBE = .060, UP = 1.194;       // the fold, the band, how high the ring's centre stands
export const HOME = [0, 3.15, -1.85];                           // the light, when the heart is whole
const TAU = Math.PI * 2, GEM = .37, SEAT = UP + 1 + TUBE + .335; // stone: radius, height of its widest part
export const pageAt = (x) => DEEP * (1 - Math.exp(-SLOPE * Math.sqrt(x * x + .0012) / DEEP));

const head = skyGLSL + heartGLSL + /* glsl */`
  const float pS=${SLOPE.toFixed(4)}, pA=${DEEP.toFixed(4)}, YC=${UP.toFixed(4)}, TB=${TUBE.toFixed(4)}, SEAT=${SEAT.toFixed(4)}, GEM=${GEM.toFixed(4)};
  uniform vec3 uL; uniform float uSnap,uTime; uniform vec4 uIris,uDoor,uSky;
  vec3 wall(vec2 p){ float y=clamp((p.y-uSky.x)/max(1.-uSky.x,.05),0.,1.); vec3 c=mix(vec3(.93,.52,.63),vec3(.55,.23,.49),smoothstep(0.,.42,y)); c=mix(c,vec3(.23,.09,.34),smoothstep(.25,1.,y)); vec2 q=(p-uSky.zw)*vec2(uSky.y,1.); return c+vec3(.46,.26,.28)*exp(-length(q)*2.6); }
  float page(float x){ return pA*(1.-exp(-pS*sqrt(x*x+.0012)/pA)); }
  float slope(float x){ float a=sqrt(x*x+.0012); return pS*exp(-pS*a/pA)*x/a; }
  /* we come in through a ring that grows, and leave through a heart that grows */
  float iris(){ vec2 p=gl_FragCoord.xy; float e=0.;
    if(uIris.z<9e4){ float d=length(p-uIris.xy)-uIris.z; if(d>0.) discard; e=exp(d/uIris.w); }
    if(uDoor.z>.5){ float d=heartD((p-uDoor.xy)/uDoor.z)*uDoor.z; if(d<0.) discard; e=max(e,exp(-d/uDoor.w)); }
    return e; }
  vec3 rim(vec3 c,float e){ return mix(c,vec3(1.,.93,.92),clamp(e,0.,1.)); }
  /* what polished things in this room can see */
  float pane(vec3 r,vec3 d,vec3 u,vec2 h){ float k=dot(r,d); if(k<=.05) return 0.; vec3 s=normalize(cross(u,d)), v=cross(d,s); vec2 q=abs(vec2(dot(r,s),dot(r,v))/k)-h; return (1.-smoothstep(-.05,.05,q.x))*(1.-smoothstep(-.05,.05,q.y)); }
  vec3 room(vec3 r,vec3 P){
    vec3 c=mix(vec3(.98,.60,.66),vec3(.34,.13,.30),smoothstep(-.10,.62,r.y)); c*=mix(1.,.62,smoothstep(.55,.98,r.z)*smoothstep(-.3,.1,r.y));
    if(r.y<-.02){ vec3 H=P+r*clamp((.34-P.y)/r.y,0.,9.); float f=2.6/(1.6+dot(uL-H,uL-H)*.16); c=mix(c,vec3(1.,.74,.78)*(.30+f*.62)*(1.-.45*exp(-H.x*H.x*7.)),(1.-smoothstep(-.22,-.02,r.y))); }
    c+=vec3(2.1,1.92,1.86)*pane(r,normalize(vec3(-.62,.56,.55)),vec3(0.,1.,0.),vec2(.46,.62));
    c+=vec3(1.8,1.5,1.5)*pane(r,normalize(vec3(.78,.26,.56)),vec3(0.,1.,0.),vec2(.13,.95));
    c+=vec3(1.1,.80,.95)*pane(r,normalize(vec3(.1,.95,-.25)),vec3(0.,0.,1.),vec2(.8,.16));
    c+=vec3(3.,2.7,2.5)*smoothstep(.972,.990,dot(r,normalize(uL-P)));
    return c; }
`;

/* the band: a softly squared profile, so the light runs along it in clean lines */
function bandGeometry(R = 1, t = TUBE, w = .112, seg = 168, m = 32) {
  const p = [], n = [], id = [], q = (x, e) => Math.sign(x) * Math.pow(Math.abs(x), e);
  for (let i = 0; i <= seg; i++) for (let j = 0; j <= m; j++) {
    const a = i / seg * TAU, f = j / m * TAU, c = Math.cos(f), s = Math.sin(f), r = R + q(c, .80) * t, z = q(s, .66) * w;
    let nr = q(c, 1.20) / t, nz = q(s, 1.34) / w; const l = Math.hypot(nr, nz) || 1; nr /= l; nz /= l;
    p.push(Math.sin(a) * r, Math.cos(a) * r, z); n.push(Math.sin(a) * nr, Math.cos(a) * nr, nz);
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + 1, c = a + m + 1, d = c + 1; id.push(a, d, c, a, b, d); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setIndex(id); return g;
}

/* every facet of a round brilliant, as a plane: normal and distance, girdle radius 1 */
function facets() {
  const out = [new T.Vector4(0, 1, 0, .324)], D = Math.PI / 180, add = (inc, az, d, up) => out.push(new T.Vector4(Math.sin(inc * D) * Math.cos(az * D), up * Math.cos(inc * D), Math.sin(inc * D) * Math.sin(az * D), d));
  for (let k = 0; k < 8; k++) { add(34.5, k * 45, .5664, 1); add(22, k * 45 + 22.5, .483, 1); add(40.75, k * 45, .6528, -1); }
  for (let k = 0; k < 16; k++) { add(42, k * 22.5 + 11.25, .6641, 1); add(42.3, k * 22.5 + 11.25, .6680, -1); add(90, k * 22.5 + 11.25, .992, 1); }
  return out;
}

export class RingScene {
  constructor({ moonTex, one, two, rng }) {
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(50, 1, .5, 60);
    const uni = this.uni = { uL: { value: new T.Vector3(...HOME) }, uSnap: { value: 0 }, uIris: { value: new T.Vector4(0, 0, 1e5, 40) }, uDoor: { value: new T.Vector4(0, 0, 0, 40) }, uSky: { value: new T.Vector4(.1, .5, 1, 1) } };
    const mk = (o) => shader({ ...o, uniforms: { ...uni, ...(o.uniforms || {}) } }), loose = (o, n) => { o.frustumCulled = false; o.renderOrder = n; this.scene.add(o); return o; };

    // a rosy room, out of focus
    loose(new T.Mesh(new T.PlaneGeometry(2, 2), mk({
      depthTest: false, depthWrite: false,
      vertexShader: `varying vec2 vQ; void main(){ vQ=position.xy; gl_Position=vec4(position.xy,1.,1.); }`,
      fragmentShader: head + `varying vec2 vQ; void main(){ float e=iris(); vec3 c=wall(vQ); c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; gl_FragColor=vec4(rim(tone(c),e),1.); }`,
    })), 0); this.back = uni.uSky.value;

    // soft hearts drifting in the blur behind
    { const n = 15, a = [], b = []; for (let i = 0; i < n; i++) { a.push((rng() * 2 - 1) * 5.2, rng(), -4.6 - rng() * 4.4, .22 + rng() * .42); b.push(rng() * TAU, rng(), rng(), rng()); }
      const g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('iA', new T.InstancedBufferAttribute(new Float32Array(a), 4)); g.setAttribute('iB', new T.InstancedBufferAttribute(new Float32Array(b), 4)); g.instanceCount = n;
      loose(new T.Mesh(g, mk({ ...GLOW, depthTest: false,
        vertexShader: `attribute vec4 iA,iB; uniform float uTime; varying vec2 vQ; varying vec3 vI; void main(){ float t=fract(iA.y+uTime*(.010+.010*iB.y)); vQ=position.xy*1.6; vI=vec3(smoothstep(0.,.18,t)*(1.-smoothstep(.75,1.,t)),iB.z,iB.w); float a=sin(uTime*.3+iB.x)*.22; vec4 mv=viewMatrix*vec4(iA.x+sin(uTime*.16+iB.x)*.3,.9+t*5.6,iA.z,1.); mv.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*vQ*iA.w; gl_Position=projectionMatrix*mv; }`,
        fragmentShader: head + `varying vec2 vQ; varying vec3 vI; void main(){ iris(); float d=heartD(vQ); float s=mix(.10,.30,vI.y); float a=1.-smoothstep(-s,s*.55,d); a*=.62+.38*smoothstep(-.7,-.02,d); gl_FragColor=vec4(mix(vec3(1.,.42,.60),vec3(1.,.70,.66),vI.z)*a*vI.x*mix(.16,.34,vI.y),1.); }` })), 1); }

    // the open book
    const px = [], pi = [], nx = 120, nz = 24; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = i / nx * 2 - 1, x = Math.sign(u) * Math.pow(Math.abs(u), 2.4) * 17; px.push(x, pageAt(x) - .004 * Math.max(0, Math.abs(x) - 2) ** 2, -9 + 16.5 * j / nz); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; pi.push(a, d, b, a, c, d); }
    const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(px, 3)); pg.setIndex(pi);
    loose(new T.Mesh(pg, mk({
      uniforms: { uInk: { value: this.print(one, two) } }, side: T.DoubleSide,
      vertexShader: `varying vec3 vP; varying vec4 vC; void main(){ vP=position; vC=gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
      fragmentShader: head + `varying vec3 vP; varying vec4 vC; uniform sampler2D uNoise,uInk;
        float shade(vec3 P,vec3 D){ vec2 k=(vec2(-.10,.10)-P.z)/D.z; float t=clamp(-P.z/D.z,0.,1.); if(max(k.x,k.y)<=0.||min(k.x,k.y)>=1.) return 0.; k=clamp(k,0.,1.);
          vec2 q=P.xy-vec2(0.,YC); float l0=length(q+D.xy*k.x)-1., l1=length(q+D.xy*k.y)-1.; float d=l0*l1<0.?0.:min(abs(l0),abs(l1)); float b=.012+.075*t; return 1.-smoothstep(-b,b,d-TB*.92); }
        void main(){ float e=iris(); float x=vP.x, ax=abs(x); vec4 n1=texture2D(uNoise,vP.xz*.55), n2=texture2D(uNoise,vP.xz*vec2(2.3,2.0)+.4);
          vec3 N=normalize(vec3(-slope(x),1.,0.)+vec3(n1.r-.5,0.,n1.g-.5)*.05+vec3(n2.r-.5,0.,n2.g-.5)*.045); vec3 D=uL-vP; float r2=dot(D,D); vec3 L=D/sqrt(r2);
          float I=(.30+.70*max(dot(N,L),0.))*(20./(r2+11.));
          float sh=shade(vP,D), t=-vP.z/D.z, seen=step(0.,t)*step(t,1.); vec2 q=vP.xy+D.xy*t-vec2(0.,YC); float r=length(q);
          vec2 g=q-vec2(0.,SEAT-YC-.06); float stone=(1.-smoothstep(.55,1.05,length(g/vec2(GEM,GEM*.72))))*seen; sh=max(sh,stone*.22);
          float inside=seen*(1.-smoothstep(.86,1.,r));
          float glow=inside*uSnap;
          vec3 paper=vec3(1.,.905,.915)*(.97+.06*n2.a); float ink=texture2D(uInk,vec2((x+2.)/4.,1.-(vP.z+.4)/4.)).r*step(ax,2.)*step(-.4,vP.z)*step(vP.z,3.6);
          paper=mix(paper,mix(vec3(.86,.30,.50),vec3(1.,.965,.93),glow),ink*mix(.80,.96,glow));
          float fold=1.-.44*exp(-ax*26.)-.14*exp(-ax*3.2); float cx=ax-.385; float touch=exp(-(cx*cx*26.+vP.z*vP.z*22.));
          vec3 amb=vec3(.60,.315,.475)*fold*(1.-.50*touch);
          vec3 c=paper*(amb+vec3(.80,.74,.69)*I*(1.-sh*.97)*mix(1.,fold,.5)*(1.-.35*touch));
          /* light that has bounced round the inside of the band */
          float k=(r-.80)*8.5, k2=(r-.66)*13.; float low=(1.-smoothstep(-.75,.35,q.y))*seen; c+=vec3(.95,.52,.22)*(exp(-k*k)*.26+exp(-k2*k2)*.10)*low*(1.-sh);
          /* and when the heart is whole, it blushes */
          float pulse=.90+.10*sin(uTime*7.54); vec3 blush=mix(vec3(1.,.25,.46),vec3(1.,.47,.58),(1.-smoothstep(.1,1.,r))); blush=mix(blush,vec3(1.,.97,.93),ink); c=mix(c,blush*mix(.80+.30*min(I,1.1),1.02,ink)*mix(1.,fold,.7),glow*mix(.90*pulse,1.,ink)); float ed=(r-1.14)*5.; c+=vec3(1.,.35,.50)*exp(-ed*ed)*seen*uSnap*.20*(1.-inside)*(1.-sh);
          c*=1.-.34*smoothstep(2.4,7.5,ax); c=mix(c,wall(vC.xy/vC.w),(1.-smoothstep(-6.8,-1.4,vP.z))); c=mix(c,wall(vC.xy/vC.w),smoothstep(4.,12.,ax));
          gl_FragColor=vec4(rim(tone(c),e),1.); }`,
    })), 2);

    // the ring
    const gold = mk({
      vertexShader: `varying vec3 vN,vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: head + `varying vec3 vN,vP; void main(){ float e=iris(); vec3 N=normalize(vN),V=normalize(cameraPosition-vP); if(dot(N,V)<0.) N=-N; vec3 R=reflect(-V,N); float f=pow(max(1.-abs(dot(N,V)),0.),4.);
        vec3 c=room(R,vP)*mix(vec3(1.14,.855,.675),vec3(1.06,.97,.92),f); float ao=smoothstep(0.,.42,vP.y-page(vP.x)); c*=mix(.45,1.,ao); c+=vec3(.05,.018,.012);
        gl_FragColor=vec4(rim(tone(c),e),1.); }`,
    });
    const g = this.ring = new T.Group(); g.position.y = UP; this.scene.add(g);
    const add = (geo, mat = gold) => { const m = new T.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 4; g.add(m); return m; };
    add(bandGeometry());
    { const y0 = 1 + TUBE * .4, y1 = SEAT - UP + .035, up = new T.Vector3(0, 1, 0), a = new T.Vector3(), b = new T.Vector3();
      for (let i = 0; i < 4; i++) { const th = TAU * (i + .5) / 4; a.set(Math.cos(th) * .055, y0, Math.sin(th) * .055); b.set(Math.cos(th) * GEM * 1.0, y1, Math.sin(th) * GEM * 1.0); const d = b.clone().sub(a), m = add(new T.CylinderGeometry(.021, .030, d.length(), 12)); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(up, d.normalize()); const tip = add(new T.SphereGeometry(.036, 14, 10)); tip.position.copy(b); tip.scale.set(1, .85, 1); }
      const basket = add(new T.TorusGeometry(GEM * .60, .014, 10, 48)); basket.rotation.x = Math.PI / 2; basket.position.y = y0 + (y1 - y0) * .56; }

    // the stone: light is followed through it, facet by facet
    const F = facets(), prof = [[0, .330], [.575, .330], [1.012, .012], [1.012, -.012], [0, -.875]].map((q) => new T.Vector2(...q));
    this.eye = { value: new T.Vector3() };
    this.stone = add(new T.LatheGeometry(prof, 32), mk({
      uniforms: { uF: { value: F }, uEye: this.eye }, side: T.FrontSide,
      vertexShader: `varying vec3 vO; void main(){ vO=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: head + `varying vec3 vO; uniform vec4 uF[${F.length}]; uniform vec3 uEye;
        vec3 lamps(vec3 r){ vec3 c=r.y<0.?vec3(1.,.80,.86)*(.42+.55*(1.-smoothstep(-.7,0.,r.y))):mix(vec3(.86,.60,.72),vec3(.20,.09,.26),smoothstep(0.,.65,r.y)); vec3 g=r*vec3(5.6,6.4,5.2)+vec3(uTime*.16+uL.x*.7,.6,uTime*.11); float s=abs(sin(g.x)*sin(g.y)*sin(g.z)); c+=vec3(2.6,2.5,2.65)*smoothstep(.26,.44,s)*smoothstep(-.25,.15,r.y); c+=vec3(2.6,2.4,2.3)*smoothstep(.93,.98,dot(r,normalize(uL-vec3(0.,SEAT,0.)))); return c; }
        void main(){ float e=iris(); vec3 rd=normalize(vO-uEye), N=vec3(0.,1.,0.); float t0=-1e5,t1=1e5;
          for(int i=0;i<${F.length};i++){ vec4 f=uF[i]; float dn=dot(f.xyz,rd); if(abs(dn)<1e-5) continue; float q=(f.w-dot(f.xyz,uEye))/dn; if(dn<0.){ if(q>t0){ t0=q; N=f.xyz; } } else t1=min(t1,q); }
          if(t0>t1) discard; vec3 p=uEye+rd*t0; float F0=.17+.83*pow(max(1.-max(-dot(rd,N),0.),0.),5.); vec3 c=lamps(reflect(rd,N))*F0, d=refract(rd,N,1./2.42); float w=1.-F0;
          for(int b=0;b<5;b++){ float tm=1e5; vec3 M=vec3(0.,1.,0.); for(int i=0;i<${F.length};i++){ vec4 f=uF[i]; float dn=dot(f.xyz,d); if(dn>1e-4){ float s=(f.w-dot(f.xyz,p))/dn; if(s<tm){ tm=s; M=f.xyz; } } }
            p+=d*max(tm,0.); vec3 g=refract(d,-M,2.42); float fr=1.; if(dot(g,g)>.5){ fr=.17+.83*pow(max(1.-max(dot(g,M),0.),0.),5.); vec3 r=refract(d,-M,2.375), u=refract(d,-M,2.475); c+=w*(1.-fr)*vec3(lamps(dot(r,r)>.5?r:g).r,lamps(g).g,lamps(dot(u,u)>.5?u:g).b); } w*=fr; d=reflect(d,M); if(w<.03) break; }
          c+=w*vec3(.5,.3,.42); gl_FragColor=vec4(rim(tone(c*1.04),e),1.); }`,
    })); this.stone.position.y = SEAT - UP; this.stone.scale.setScalar(GEM); this.stone.rotation.y = .2; this.stone.renderOrder = 5;

    // the little moon
    const bill = (k) => `varying vec2 vQ; void main(){ vQ=position.xy*${k}; vec4 mv=viewMatrix*vec4(uL,1.); mv.xy+=vQ*.42; gl_Position=projectionMatrix*mv; }`;
    loose(new T.Mesh(new T.PlaneGeometry(2, 2), mk({ ...GLOW, depthWrite: false, vertexShader: 'uniform vec3 uL;' + bill('7.'), fragmentShader: head + `varying vec2 vQ; void main(){ iris(); float r=length(vQ), d=max(r-.95,0.); float g=.62*exp(-d*2.4)+.22*exp(-d*.75); g*=1.-smoothstep(4.6,7.,r); gl_FragColor=vec4(vec3(1.,.80,.78)*g*(1.+.25*uSnap),1.); }` })), 6);
    loose(new T.Mesh(new T.PlaneGeometry(2, 2), mk({ transparent: true, depthWrite: false, uniforms: { uTex: { value: moonTex } }, vertexShader: 'uniform vec3 uL;' + bill('1.04'), fragmentShader: head + `varying vec2 vQ; uniform sampler2D uTex; void main(){ float e=iris(); float r=length(vQ), fw=fwidth(r), a=1.-smoothstep(1.-fw*1.5,1.,r); if(a<=0.) discard; float t=texture2D(uTex,vQ*.494+.5).r; gl_FragColor=vec4(rim(mix(vec3(.93,.80,.82),vec3(1.,.98,.95),smoothstep(.05,.85,t))*(1.-.10*r*r*r*r),e),a); }` })), 7);

    // the stone's fire, scattered over the page
    { const n = 46, a = [], b = []; for (let i = 0; i < n; i++) { const th = rng() * TAU, r = .25 + Math.pow(rng(), .7) * 2.5; a.push(th, r, .035 + rng() * .085, rng()); b.push(rng() * TAU, .5 + rng(), rng(), rng()); }
      const q = new T.PlaneGeometry(2, 2), f = new T.InstancedBufferGeometry(); f.index = q.index; f.setAttribute('position', q.attributes.position); f.setAttribute('iA', new T.InstancedBufferAttribute(new Float32Array(a), 4)); f.setAttribute('iB', new T.InstancedBufferAttribute(new Float32Array(b), 4)); f.instanceCount = n;
      loose(new T.Mesh(f, mk({ ...GLOW, side: T.DoubleSide,
        vertexShader: head.replace(/float iris\(\)[\s\S]*?return e; }/, 'float iris(){ return 0.; }') + `attribute vec4 iA,iB; varying vec2 vQ; varying vec3 vI; void main(){ vec3 c=vec3(-uL.x*.35,0.,1.9); float an=iA.x+uL.x*1.3+uTime*.03; c.x+=cos(an)*iA.y; c.z+=sin(an)*iA.y*1.15; c.y=page(c.x)+.008; float s=slope(c.x), ln=1./sqrt(1.+s*s); vec3 X=vec3(ln,s*ln,0.), Z=vec3(0.,0.,1.); float r=an+iB.x*.3; vec2 q=position.xy*vec2(1.7,.55)*iA.z; q=mat2(cos(r),sin(r),-sin(r),cos(r))*q; vQ=position.xy; vI=vec3(iA.w,(.35+.65*pow(max(.5+.5*sin(uTime*iB.y+iB.x),0.),3.))*(.40+.60*uSnap)*(1.-smoothstep(2.6,4.6,length(c.xz-vec2(0.,2.))))*smoothstep(.10,.30,abs(c.x)),iB.z); gl_Position=projectionMatrix*viewMatrix*vec4(c+X*q.x+Z*q.y,1.); }`,
        fragmentShader: head + `varying vec2 vQ; varying vec3 vI; void main(){ iris(); float r=length(vQ); float a=pow(max(1.-r,0.),1.4); vec3 c=clamp(abs(fract(vQ.x*.42+.12+vI.z*.35+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.); c=mix(c,vec3(1.),.35+.35*vI.x); gl_FragColor=vec4(c*a*vI.y*.85,1.); }` })), 3); }

    // glints
    this.glint = loose(new T.Points(new T.BufferGeometry(), mk({ ...GLOW, depthTest: false,
      vertexShader: `attribute vec3 aG; uniform float uPx,uTime,uSnap; varying float vA; void main(){ vec4 mv=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; float tw=pow(max(.5+.5*sin(uTime*aG.y+aG.x),0.),10.); vA=tw*(.55+.45*uSnap)*aG.z; gl_PointSize=uPx*(40.+70.*tw)*aG.z*(9./-mv.z); }`,
      fragmentShader: head + `varying float vA; void main(){ iris(); vec2 q=gl_PointCoord*2.-1.; float r=length(q); float g=exp(-r*r*46.)+.75*exp(-abs(q.x)*40.)*exp(-abs(q.y)*4.6)+.75*exp(-abs(q.y)*40.)*exp(-abs(q.x)*4.6); g*=1.-smoothstep(.6,1.,r); gl_FragColor=vec4(vec3(1.,.96,.95)*g*vA,1.); }` })), 8);
    const gp = [[-.20, SEAT + .10, .22, 0, 1.3, 1.25], [.16, SEAT + .14, .18, 2, 1.7, 1], [.28, SEAT - .02, .16, 4, 1.1, .8], [-.05, SEAT - .06, .3, 5, 2.1, .8], [-.72, UP + .74, .11, 1, .9, .7], [.93, UP + .35, .11, 3, .8, .6]];
    this.glint.geometry.setAttribute('position', new T.Float32BufferAttribute(gp.flatMap((q) => q.slice(0, 3)), 3)); this.glint.geometry.setAttribute('aG', new T.Float32BufferAttribute(gp.flatMap((q) => q.slice(3)), 3));
  }

  /* one initial on each page, so the heart falls across both */
  print(one, two) {
    const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 1024); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    const put = (ch, cx, z) => { x.save(); x.translate((cx + 2) * 256, (z + .4) * 256); x.scale(1, 1.95); x.font = '400 236px "Rozha One", Georgia, serif'; x.fillText(ch, 0, 0); x.restore(); };
    put([...one][0].toUpperCase(), -.70, 2.24); put([...two][0].toUpperCase(), .70, 2.24);
    const t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 8; return t;
  }

  /* sh: the height that is visible while the phone's address bar is showing */
  resize(w, h, sh = h) {
    this.w = w; this.h = h; const P = w < sh, a = w / sh, c = this.cam; c.aspect = w / h;
    const half = P ? Math.max(.212 / .60 / a, .60) : .55; c.fov = Math.atan(half * h / sh) * 360 / Math.PI; this.side = P ? 0 : .34; this.lift = 1 - sh / h - (P ? .075 : 0); // on wide screens the words get the left side
  }
  /* mx, my: a little parallax, -1..1 */
  frame(mx = 0, my = 0) {
    const c = this.cam; c.position.set(mx * .5, 4.28 - my * .25, 8.5); c.lookAt(0, .70, .18); c.updateProjectionMatrix(); c.projectionMatrix.elements[8] = -this.side; c.projectionMatrix.elements[9] = -this.lift; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.updateMatrixWorld();
    this.eye.value.copy(c.position); this.scene.updateMatrixWorld(); this.stone.worldToLocal(this.eye.value);
    const f = this.far ||= new T.Vector3(); f.set(0, .4, -9).project(c); const hy = f.y; f.copy(this.uni.uL.value).project(c); this.back.set(hy - .04, c.aspect, f.x, f.y);
  }
  /* css pixels from the bottom left: the middle of the heart, and of the ring */
  at(x, y, z) { const v = new T.Vector3(x, y, z).project(this.cam); return [(v.x * .5 + .5) * this.w, (v.y * .5 + .5) * this.h]; }
  heart() { return this.at(0, pageAt(0), 1.75); }
  centre() { return this.at(0, UP, 0); }
}
