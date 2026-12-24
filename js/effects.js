import * as T from '../vendor/three.js';
import { shader, skyGLSL, litGLSL, GLOW } from './glsl.js';

const TAU = Math.PI * 2;
const inst = (g, attrs, n) => { const i = new T.InstancedBufferGeometry(); i.index = g.index; for (const k in g.attributes) i.setAttribute(k, g.attributes[k]); for (const k in attrs) i.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(attrs[k][0]), attrs[k][1])); i.instanceCount = n; return i; };
const loose = (o, order) => { o.frustumCulled = false; o.renderOrder = order; return o; };

/* ------------------------------------------------------------------ the two rings */
export function makeRings() {
  const env = `
    vec3 env(vec3 r){ float y=r.y; vec3 c=mix(vec3(.30,.20,.20),vec3(.70,.58,.60),smoothstep(-.8,.0,y)); c=mix(c,vec3(1.1,1.04,.96),smoothstep(.0,.7,y)*.85);
      c+=vec3(1.5,1.25,1.0)*pow(max(dot(r,normalize(vec3(-.55,.62,.55))),0.),26.); c+=vec3(1.2,.9,.7)*pow(max(dot(r,normalize(vec3(.75,.25,.6))),0.),40.); c+=vec3(1.3,.55,.7)*pow(max(dot(r,normalize(vec3(.1,-.6,.7))),0.),9.)*.55; c+=vec3(.9,1.,1.3)*pow(max(dot(r,normalize(vec3(.2,.5,-.85))),0.),14.)*.8; return c; }`;
  const vs = `varying vec3 vN,vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`;
  const gold = shader({ uniforms: { uA: { value: 1 } }, vertexShader: vs, fragmentShader: skyGLSL + env + `varying vec3 vN,vP; void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vP),R=reflect(-V,N); float f=pow(1.-max(dot(N,V),0.),4.); vec3 c=env(R)*mix(vec3(1.10,.88,.47),vec3(1.1,1.02,.86),f); gl_FragColor=vec4(tone(c*1.10+vec3(.06,.04,.0)),1.); }` });
  const gem = shader({
    side: T.DoubleSide, vertexShader: vs,
    fragmentShader: skyGLSL + env + `uniform float uTime; varying vec3 vN,vP; void main(){ vec3 N=normalize(cross(dFdx(vP),dFdy(vP))); vec3 V=normalize(cameraPosition-vP); if(dot(N,V)<0.) N=-N;
      vec3 r=reflect(-V,N); vec3 a=refract(-V,N,.46),b=refract(-V,N,.44),c=refract(-V,N,.42); vec3 q=vec3(env(reflect(a,vec3(0.,1.,0.))).r,env(reflect(b,vec3(0.,1.,0.))).g,env(reflect(c,vec3(0.,1.,0.))).b);
      float s=pow(abs(sin(dot(N,vec3(9.1,5.3,7.7))+dot(V,vec3(5.,3.,4.))+uTime*.35)),10.); vec3 o=q*vec3(.95,1.02,1.12)+env(r)*.45+s*vec3(1.1,1.08,1.2); gl_FragColor=vec4(tone(o*.95),1.); }`,
  });
  const g = new T.Group();
  const band = (r, tube) => { const geo = new T.TorusGeometry(r, tube, 18, 72); geo.scale(1, 1, 1.75); return geo; };
  const his = new T.Mesh(band(.172, .0125), gold), her = new T.Group(), hb = new T.Mesh(band(.148, .0088), gold); her.add(hb);
  // brilliant cut: table, crown, girdle, pavilion
  const pts = [[0, .030], [.034, .030], [.060, .008], [.060, .002], [.0, -.050]].map((p) => new T.Vector2(p[0], p[1])); const gm = new T.Mesh(new T.LatheGeometry(pts, 10), gem); gm.position.y = .148 + .048; her.add(gm);
  for (let i = 0; i < 4; i++) { const p = new T.Mesh(new T.CylinderGeometry(.0042, .0052, .064, 6), gold), a = i / 4 * TAU + .78; p.position.set(Math.cos(a) * .050, .148 + .026, Math.sin(a) * .050); p.rotation.set(Math.sin(a) * .30, 0, -Math.cos(a) * .30); her.add(p); }
  his.position.set(-.088, 0, 0); his.rotation.y = .62; her.position.set(.088, .004, 0); her.rotation.y = -.56; g.add(his, her);
  // sparkle
  const sp = loose(new T.Points(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([0, 0, 0], 3)), shader({ ...GLOW, depthTest: false, uniforms: { uS: { value: 1 } }, vertexShader: `uniform float uPx,uS; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=150.*uPx*uS*(1.6/max(-mv.z,.2)); }`, fragmentShader: `uniform float uTime,uS; void main(){ vec2 q=gl_PointCoord*2.-1.; float a=uTime*.25,c=cos(a),s=sin(a); q=mat2(c,s,-s,c)*q; float r=length(q); float tw=pow(.5+.5*sin(uTime*1.7),6.)*.8+.35; float g=exp(-r*r*70.)+.8*exp(-abs(q.x)*46.)*exp(-abs(q.y)*5.)+.8*exp(-abs(q.y)*46.)*exp(-abs(q.x)*5.); g*=(1.-smoothstep(.6,1.,r))*tw*uS; gl_FragColor=vec4(vec3(1.,.97,.93)*g,1.); }` })), 20);
  sp.position.set(.012, .034, .035); gm.add(sp); g.spark = sp.material.uniforms.uS;
  his.renderOrder = hb.renderOrder = gm.renderOrder = 4; g.traverse((o) => { o.frustumCulled = false; }); return g;
}

/* ------------------------------------------------------------------ the pour */
export function makePour(rng) {
  const g = new T.Group(), H = 7;
  const uni = { uHead: { value: H }, uTail: { value: H }, uHit: { value: 0 }, uBase: { value: 0 }, uCut: { value: 99 } };
  const geo = new T.PlaneGeometry(2, 1, 1, 90); geo.translate(0, .5, 0);
  const st = new T.Mesh(geo, shader({
    transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: uni,
    vertexShader: `uniform float uTime,uHead,uTail; varying vec2 vQ; varying float vY; void main(){ float y=mix(uHead,uTail,position.y); vY=y; vQ=vec2(position.x,position.y); float thin=mix(.021,.046,smoothstep(0.,4.5,y)); float w=thin*(1.+.20*sin(y*4.2+uTime*6.)+.12*sin(y*11.+uTime*10.))*(1.+.9*exp(-y*10.));
      float e=smoothstep(0.,.10,y-uHead); w*=.35+.65*e; vec4 c=modelMatrix*vec4(sin(y*1.6+uTime*1.8)*.006,y,0.,1.); vec4 mv=viewMatrix*c; mv.x+=position.x*w; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: skyGLSL + `uniform sampler2D uNoise; uniform float uTime,uCut; varying vec2 vQ; varying float vY;
      void main(){ float x=vQ.x; float fl=vY*.22+uTime*.80; float n=texture2D(uNoise,vec2(.3+x*.05,fl)).a, n2=texture2D(uNoise,vec2(.7+x*.03,vY*.10+uTime*.50)).b; x+=(n-.5)*.42;
        float e=sqrt(max(0.,1.-min(x*x,1.))); vec3 rim=vec3(.90,.44,.10), body=vec3(1.,.77,.36), milk=vec3(1.,.95,.82);
        vec3 c=mix(rim,body,smoothstep(.0,.55,e)); c=mix(c,milk,smoothstep(.45,1.,e*(.70+.62*n2)));
        float q1=(x+.40+.16*(n2-.5))*10., q2=(x-.46-.2*(n-.5))*13., s1=exp(-q1*q1), s2=exp(-q2*q2); c+=vec3(1.,.97,.90)*(s1*.75+s2*.42)*(.45+.9*smoothstep(.35,.7,n));
        c*=.86+.26*smoothstep(.25,.75,n2); float a=1.-smoothstep(.86,1.,abs(vQ.x)); gl_FragColor=vec4(tone(c),a*.97*(1.-smoothstep(uCut-.10,uCut,vY))); }`,
  }));
  g.add(loose(st, 9));
  // glow around the stream
  const gl = new T.Mesh(geo, shader({ ...GLOW, uniforms: uni, vertexShader: `uniform float uHead,uTail,uCut; varying float vX,vA; void main(){ float y=mix(uHead,uTail,position.y); vX=position.x; vA=smoothstep(0.,.5,y-uHead+.12)*(1.-smoothstep(uCut-.35,uCut,y)); vec4 mv=viewMatrix*modelMatrix*vec4(0.,y,0.,1.); mv.x+=position.x*.42; gl_Position=projectionMatrix*mv; }`, fragmentShader: `varying float vX,vA; void main(){ float r=abs(vX); gl_FragColor=vec4(vec3(1.,.70,.38)*(exp(-r*5.5)*.26-.001)*vA,1.); }` }));
  g.add(loose(gl, 8));
  // droplets
  const N = 130, a = []; for (let i = 0; i < N; i++) a.push(rng() * TAU, rng(), rng(), rng());
  const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(N * 3), 3)); pg.setAttribute('aD', new T.Float32BufferAttribute(a, 4));
  const dr = new T.Points(pg, shader({ transparent: true, depthWrite: false, uniforms: uni, vertexShader: `attribute vec4 aD; uniform float uTime,uHit,uPx,uBase; varying float vA; void main(){ float t=fract(uTime*(.65+.5*aD.z)+aD.y*7.); float sp=.16+.42*aD.w; float vy=.75+.75*aD.z; vec3 p=vec3(cos(aD.x)*sp*t, uBase+vy*t-1.55*t*t, sin(aD.x)*sp*t); vA=uHit*(1.-smoothstep(.72,1.,t))*step(aD.y,uHit); vec4 mv=viewMatrix*modelMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=(6.+15.*aD.y)*uPx/max(-mv.z,.3); }`, fragmentShader: `varying float vA; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=length(q); if(r>1.) discard; float h=exp(-dot(q-vec2(-.3,-.35),q-vec2(-.3,-.35))*9.); vec3 c=mix(vec3(1.,.78,.42),vec3(1.,.97,.9),h*.9+.25); gl_FragColor=vec4(c,vA*(1.-smoothstep(.75,1.,r))); }` }));
  g.add(loose(dr, 10)); g.uni = uni; g.H = H; return g;
}

/* golden stamens and the seed pod at the heart of the hero lotus */
export function makeHeart(rng) {
  const g = new T.Group(), n = 90, a = []; for (let i = 0; i < n; i++) a.push(i / n * TAU * 5 + rng() * .3, .10 + rng() * .07, .16 + rng() * .10, rng());
  const rod = new T.CylinderGeometry(.0035, .0022, 1, 5, 4, true); rod.translate(0, .5, 0);
  const m = shader({ vertexShader: litGLSL + `attribute vec4 iR; uniform float uK; varying float vY; varying vec3 vL; void main(){ float y=position.y; float k=uK; vec3 p=position; p.xz*=1.+3.2*smoothstep(.84,1.,y); float lean=mix(.05,.62,k)*(.7+.6*iR.w); float r=iR.y*mix(.45,1.,k)+sin(lean)*y*y*iR.z*1.2; float h=y*iR.z*mix(.7,1.,k); vec3 q=vec3(cos(iR.x)*r,h+.06,sin(iR.x)*r)+vec3(p.x,0.,p.z); q.x+=sin(uTime*1.4+iR.x*3.)*.004*y; vY=y; vec4 w=modelMatrix*vec4(q,1.); vL=vec3(1.); gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: `uniform vec3 uAmb,uMoonCol; varying float vY; void main(){ vec3 c=mix(vec3(.98,.86,.48),vec3(1.,.66,.16),smoothstep(.75,.95,vY)); gl_FragColor=vec4(c*(uAmb*.75+uMoonCol*.42)*(.55+.45*vY),1.); }`, uniforms: { uK: { value: 0 } } });
  g.add(loose(new T.Mesh(inst(rod, { iR: [a, 4] }, n), m), 2));
  const pod = new T.LatheGeometry([[0, .165], [.075, .165], [.098, .150], [.088, .09], [.045, .0]].map((p) => new T.Vector2(...p)), 28);
  g.add(loose(new T.Mesh(pod, shader({ side: T.DoubleSide, vertexShader: `varying vec3 vO,vN; void main(){ vO=position; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: `uniform vec3 uAmb,uMoonCol; varying vec3 vO,vN; void main(){ float r=length(vO.xz); vec3 c=mix(vec3(.80,.86,.40),vec3(.58,.72,.30),smoothstep(.06,.1,r)); float a=atan(vO.z,vO.x); if(vO.y>.158){ float d=1.; for(int i=0;i<8;i++){ float f=float(i)*.7854; d=min(d,length(vO.xz-vec2(cos(f),sin(f))*.056)); } d=min(d,length(vO.xz)); c=mix(vec3(.42,.52,.16),c,smoothstep(.008,.013,d)); } gl_FragColor=vec4(c*(uAmb*.8+uMoonCol*.45),1.); }` })), 2));
  g.open = m.uniforms.uK; return g;
}

/* ------------------------------------------------------------------ thirty-one small moons in a ring */
export function makeDial(tex, phases) {
  const n = phases.length, a = []; phases.forEach((p, i) => a.push(i, p * Math.PI / 180)); a.push(-9, 0); // the last one is the gold ring, which stays at the top
  const uni = { uC: { value: new T.Vector3() }, uR: { value: 10 }, uTex: { value: tex }, uNow: { value: 0 }, uIn: { value: 0 }, uRing: { value: 1.62 }, uSize: { value: .092 } };
  const m = new T.Mesh(inst(new T.PlaneGeometry(2, 2), { iD: [a, 2] }, n + 1), shader({
    transparent: true, depthWrite: false, depthTest: false, uniforms: uni,
    vertexShader: `attribute vec2 iD; uniform vec3 uC; uniform float uR,uNow,uIn,uRing,uSize,uMirror; varying vec2 vQ; varying float vP,vHot,vA,vG;
      void main(){ vG=step(iD.x,-5.); float d=(iD.x-uNow)*(1.-vG); float hot=1.-smoothstep(0.,1.1,abs(d)); vHot=hot; vP=iD.y; float th=1.5707963-d*${(TAU / phases.length).toFixed(6)}; float dd=min(abs(d),${n.toFixed(1)}-abs(d)); float show=clamp(uIn*2.4-dd/${(n / 2).toFixed(1)}*1.4,0.,1.); vA=show; float R=uRing*(1.+.35*(1.-show)); vec2 o=vec2(cos(th),sin(th))*R; vQ=position.xy*1.7; float s=uSize*(1.+.75*hot)*(.6+.4*show);
        vec4 mv=viewMatrix*modelMatrix*vec4(uC,1.); mv.xy+=(o+vQ*s)*uR; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform sampler2D uTex; varying vec2 vQ; varying float vP,vHot,vA,vG; void main(){ float r=length(vQ); float fw=fwidth(r); float disc=1.-smoothstep(1.-fw,1.+fw*.4,r); vec3 n=vec3(vQ,sqrt(max(0.,1.-r*r))); vec3 L=vec3(sin(vP),0.,-cos(vP)); float lit=smoothstep(-.06,.12,dot(n,L)); float t=texture2D(uTex,vQ*.494+.5).r;
        vec3 c=mix(vec3(.17,.21,.42),vec3(1.,.96,.87)*(.80+.34*t),lit); float ring=1.-smoothstep(fw*.6,fw*1.6,abs(r-1.42)); float a=mix(disc*mix(.72,1.,vHot),ring,vG); vec3 o=mix(c,vec3(1.,.80,.42),vG); if(a*vA<.004) discard; gl_FragColor=vec4(o,a*vA); }`,
  }));
  loose(m, 30); m.uni = uni; return m;
}

/* ------------------------------------------------------------------ marigold garland that frames the photo */
export function makeGarland(rng) {
  const A = 14, B = 9, p = [], id = []; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) p.push(i / A * TAU, j / B * Math.PI * .60, 0);
  for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + 1, c = a + A + 1, d = c + 1; id.push(a, c, d, a, d, b); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(id);
  const n = 118, a = [], b = []; for (let i = 0; i < n; i++) { const row = i % 2, th = i / n * TAU + (rng() - .5) * .02, R = row ? 1.135 : 1.045; a.push(th, R + (rng() - .5) * .018, (row ? .068 : .058) * (1 + (rng() - .5) * .22), rng()); const w = Math.floor(i / 2) % 9; b.push(w === 0 ? 2 : (Math.floor(i / 2) % 3 === 1 ? 1 : 0), i / n); }
  const m = new T.Mesh(inst(g, { iG: [a, 4], iK: [b, 2] }, n), shader({
    side: T.DoubleSide, uniforms: { uIn: { value: 0 }, uC: { value: new T.Vector3() }, uR: { value: 1 } },
    vertexShader: `attribute vec4 iG; attribute vec2 iK; uniform vec3 uC; uniform float uR,uIn,uTime; varying vec3 vN; varying vec2 vS; varying float vK,vR,vD;
      void main(){ float f=position.x,t=position.y; float ru=1.+.09*sin(f*7.+t*16.)*smoothstep(.1,.5,t); vec3 q=vec3(sin(t)*cos(f)*ru,sin(t)*sin(f)*ru,cos(t)*.86); float s=clamp(uIn*1.7-abs(iK.y-.5)*1.4,0.,1.); s=s*s*(3.-2.*s); s*=1.+.25*sin(s*3.1416);
        float th=iG.x+uTime*.012; vec2 o=vec2(sin(th),-cos(th))*iG.y; vN=normalize(vec3(q.xy,q.z*1.2)+.22*vec3(cos(f*7.+t*16.),sin(f*7.+t*16.),0.)*sin(t)); vS=vec2(f+iG.w*6.28,t); vK=iK.x; vR=iG.w; vD=iG.y;
        vec4 mv=viewMatrix*modelMatrix*vec4(uC,1.); mv.xyz+=vec3(o,0.)*uR+q*iG.z*uR*s; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: skyGLSL + `uniform vec3 uAmb; varying vec3 vN; varying vec2 vS; varying float vK,vR,vD; void main(){ vec3 N=normalize(vN); float ring=vS.y*5.2; float pet=abs(sin(vS.x*(4.5+floor(ring))+floor(ring)*1.7)); float fold=smoothstep(0.,.5,fract(ring))*.55+.45; float sh=fold*(.62+.38*pet);
      vec3 a=vK<.5?vec3(1.,.55,.06):(vK<1.5?vec3(1.,.78,.16):vec3(.93,.20,.42)); vec3 d=vK<.5?vec3(.86,.26,.02):(vK<1.5?vec3(.93,.50,.03):vec3(.60,.05,.22)); vec3 c=mix(d,a,sh); float l=.62+.50*max(dot(N,normalize(vec3(-.45,.65,.7))),0.); c*=l; c*=mix(1.,.72,smoothstep(1.1,1.9,vS.y)); gl_FragColor=vec4(tone(c*1.06),1.); }`,
  }));
  loose(m, 40); m.uni = m.material.uniforms; m.visible = false; return m;
}

/* ------------------------------------------------------------------ sky lanterns */
export function makeLanterns(rng, n = 150) {
  const a = [], b = []; for (let i = 0; i < n; i++) { const z = -5 - Math.pow(rng(), .75) * 48, w = 2.2 + Math.abs(z) * .62; a.push((rng() * 2 - 1) * w, rng(), z, .40 + rng() * .24); b.push(rng() * TAU, .35 + rng() * .5, rng(), i / n); }
  const m = new T.Mesh(inst(new T.PlaneGeometry(2, 2), { iL: [a, 4], iM: [b, 4] }, n), shader({
    transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uOn: { value: 0 }, uHush: { value: new T.Vector4(0, 0, 1, 1) } },
    vertexShader: `attribute vec4 iL,iM; uniform float uTime,uOn,uMirror; uniform vec4 uHush; /* strength, y, half w, half h */ varying vec2 vQ; varying vec3 vI;
      void main(){ float H=26.; float t=fract(iL.y+uTime*iM.y*.020); float y=t*H-.6; float on=smoothstep(iM.w*.8,iM.w*.8+.2,uOn); vec3 c=vec3(iL.x+sin(uTime*.21+iM.x)*.5+t*1.4*sin(iM.x),y,iL.z); vQ=position.xy*2.6; float s=iL.w*(.8+.2*on); float ti=sin(uTime*.5+iM.x)*.10; vec2 q=mat2(cos(ti),sin(ti),-sin(ti),cos(ti))*(vQ*vec2(1.,uMirror));
        vec4 mv=viewMatrix*modelMatrix*vec4(c,1.); vec4 cc=projectionMatrix*mv; vec2 nd=cc.xy/cc.w; float hush=uMirror<0.?0.:uHush.x*(1.-smoothstep(.72,1.12,abs(nd.x)/uHush.z))*(1.-smoothstep(.72,1.15,abs(nd.y-uHush.y)/uHush.w));
        vI=vec3(on*smoothstep(0.,.05,t)*(1.-smoothstep(.94,1.,t))*(1.-.86*hush),iM.z,uTime*3.+iM.x*9.); mv.xy+=q*s; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vI; void main(){ if(vI.x<.004) discard; vec2 q=vQ; float y=(q.y+1.)*.5; float w=mix(.46,.72,smoothstep(0.,.62,y)); w*=sqrt(clamp(1.-pow(max((y-.70)/.30,0.),2.2),0.,1.)); float d=abs(q.x)-w; float fw=fwidth(q.x)*1.2; float a=(1.-smoothstep(-fw,fw,d))*step(0.,y)*step(y,1.);
        float fl=.93+.07*sin(vI.z)+.04*sin(vI.z*2.3); float rib=.90+.10*smoothstep(0.,.10,abs(fract(q.x/max(w,.1)*1.5+.5)-.5)); vec3 hot=vec3(1.,.90,.58),mid=vec3(1.,.60,.20),top=vec3(.86,.30,.14); top=mix(top,vec3(.88,.26,.34),vI.y); float g=y+q.x*q.x*.35; vec3 c=mix(hot,mid,smoothstep(.02,.42,g)); c=mix(c,top,smoothstep(.36,1.02,g)); c*=rib*fl; c+=vec3(1.,.95,.75)*exp(-(q.x*q.x*9.+y*y*42.))*.6;
        float r=length((q-vec2(0.,-.35))*vec2(1.,.86)); float halo=(exp(-r*1.9)*.30)*(1.-smoothstep(1.7,2.5,r))*fl; vec3 o=c*a+vec3(1.,.52,.20)*halo*(1.-a); gl_FragColor=vec4(o*vI.x,a*vI.x); }`,
  }));
  loose(m, -20); m.on = m.material.uniforms.uOn; m.hush = m.material.uniforms.uHush.value; return m;
}

/* ------------------------------------------------------------------ falling petals */
export function makePetals(rng, n = 130) {
  const g = new T.PlaneGeometry(2, 2, 4, 5), a = [], b = []; for (let i = 0; i < n; i++) { a.push(rng(), rng(), rng(), i / n); b.push(rng() * TAU, .5 + rng(), rng(), .7 + rng() * .6); }
  const m = new T.Mesh(inst(g, { iP: [a, 4], iQ: [b, 4] }, n), shader({
    transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uOn: { value: 0 }, uBox: { value: new T.Vector3(7, 6, 8) } },
    vertexShader: `attribute vec4 iP,iQ; uniform float uTime,uOn; uniform vec3 uBox; varying vec2 vQ; varying vec4 vI; varying float vS;
      void main(){ float t=fract(iP.y-uTime*.030*iQ.y); vec3 o=vec3((iP.x-.5)*uBox.x,(t-.38)*uBox.y,-1.1-iP.z*uBox.z); o.x+=sin(uTime*.55*iQ.y+iQ.x)*.38; o.x*=.55+.45*iP.z; float an=uTime*(.7+iQ.z)+iQ.x,bn=uTime*(.5+iQ.y*.4)+iQ.x*2.; vec3 p=vec3(position.x*.62,position.y,0.); p.z=.38*(position.x*position.x)-.22*position.y*position.y; float s=.040*iQ.w; float ca=cos(an),sa=sin(an),cb=cos(bn),sb=sin(bn); p.yz=mat2(ca,sa,-sa,ca)*p.yz; p.xz=mat2(cb,sb,-sb,cb)*p.xz; vQ=position.xy; vS=ca; vI=vec4(iQ.z,step(iP.w,uOn)*smoothstep(0.,.08,t)*(1.-smoothstep(.92,1.,t)),iP.z,0.);
        vec4 mv=vec4(o+p*s,1.); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uAmb,uMoonCol; varying vec2 vQ; varying vec4 vI; varying float vS; void main(){ float y=vQ.y*.5+.5; float w=pow(max(y,0.),.62)*pow(max(1.-y,0.),.34)*1.62; float notch=1.-.12*exp(-vQ.x*vQ.x*60.)*smoothstep(.8,1.,y); float a=1.-smoothstep(.86,1.,abs(vQ.x)/max(w*notch,1e-3)); a*=vI.y; if(a<.01) discard; vec3 c=vI.x<.52?mix(vec3(1.,.84,.88),vec3(.93,.28,.50),smoothstep(.1,1.,y)):(vI.x<.80?mix(vec3(1.,.80,.30),vec3(.98,.48,.06),smoothstep(0.,.9,y)):vec3(1.,.93,.86)); c*=(uAmb*.85+uMoonCol*.42)*(.82+.25*abs(vS)); gl_FragColor=vec4(c,a*.95); }`,
  }));
  loose(m, 50); m.on = m.material.uniforms.uOn; return m;
}
