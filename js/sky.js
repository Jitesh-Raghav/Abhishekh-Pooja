import * as T from '../vendor/three.js';
import { shader, skyGLSL, heartGLSL, GLOW } from './glsl.js';

const quad = () => new T.PlaneGeometry(2, 2);

export function makeSky() {
  const m = shader({
    depthTest: false, depthWrite: false,
    uniforms: { uInv: { value: new T.Matrix4() }, uCloud: { value: .5 } },
    vertexShader: `varying vec3 vD; uniform mat4 uInv; uniform float uMirror;
      void main(){ vec4 p=uInv*vec4(position.xy,1.,1.); vD=p.xyz/p.w-cameraPosition; vD.y*=uMirror; gl_Position=vec4(position.xy,1.,1.); }`,
    fragmentShader: skyGLSL + `varying vec3 vD; uniform sampler2D uNoise; uniform float uTime,uCloud;
      void main(){ vec3 d=normalize(vD); vec3 c=skyColor(d);
        /* long, brushed clouds */
        float e=max(d.y,0.); vec2 q=vec2(atan(d.x,-d.z)*1.1+uTime*.0022, e*5.2+.06*sin(d.x*4.));
        float n=texture2D(uNoise,q*vec2(.42,.62)).a*.62+texture2D(uNoise,q*vec2(1.3,2.4)+.3).a*.38;
        float band=smoothstep(.02,.13,e)*(1.-smoothstep(.34,.72,e));
        float cl=smoothstep(.50,.74,n)*band*uCloud;
        float m=max(dot(d,uMoonDir),0.);
        c=mix(c, c*1.10+uHaze*.10+uMoonCol*(.05+.30*pow(m,10.))*uMoonPow, cl);
        gl_FragColor=vec4(tone(c)+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.,1.); }`,
  });
  const o = new T.Mesh(quad(), m); o.frustumCulled = false; o.renderOrder = -100;
  o.onBeforeRender = (r, s, cam) => { m.uniforms.uInv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); };
  return o;
}

export function makeStars(rng, n = 1100) {
  const p = [], a = [];
  for (let i = 0; i < n; i++) {
    const az = rng() * Math.PI * 2, y = Math.pow(rng(), .8) * .98 + .015, r = Math.sqrt(1 - y * y);
    p.push(Math.sin(az) * r * 95, y * 95, -Math.cos(az) * r * 95);
    const big = rng(); a.push(big > .965 ? 3.4 + rng() * 1.6 : .9 + rng() * 1.3, rng() * 6.28, rng());
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('aS', new T.Float32BufferAttribute(a, 3));
  const m = shader({
    transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { uStar: { value: 1 } },
    vertexShader: `attribute vec3 aS; uniform float uTime,uPx,uStar; varying float vA; varying vec2 vS;
      void main(){ vec4 w=modelMatrix*vec4(position,0.); vec4 mv=viewMatrix*vec4(w.xyz+cameraPosition,1.); gl_Position=projectionMatrix*mv;
        float tw=.72+.28*sin(uTime*(.6+aS.z*1.8)+aS.y); float lo=smoothstep(.02,.22,abs(position.y)/95.);
        vA=tw*lo*uStar*(aS.x>3.?1.:.35+.6*aS.z); vS=vec2(aS.x,aS.z); gl_PointSize=(aS.x>3.?aS.x*3.4:aS.x+.8)*uPx; }`,
    fragmentShader: `varying float vA; varying vec2 vS;
      void main(){ vec2 q=gl_PointCoord*2.-1.; float r=length(q); float a;
        if(vS.x>3.){ a=exp(-r*r*22.)+ .55*exp(-abs(q.x)*26.)*exp(-abs(q.y)*4.5)+.55*exp(-abs(q.y)*26.)*exp(-abs(q.x)*4.5); a*=1.-smoothstep(.7,1.,r);} else a=1.-smoothstep(.35,1.,r);
        gl_FragColor=vec4(mix(vec3(1.,.93,.78),vec3(.86,.90,1.),vS.y)*a*vA,1.); }`,
  });
  const o = new T.Points(g, m); o.frustumCulled = false; o.renderOrder = -90; return o;
}

/* The moon: a screen-facing disc shaded as a sphere so any phase can be drawn. Turn uHeart
   up and the same moon, craters and all, becomes a heart; uBeat makes it swell. */
export function makeMoon(tex, photo) {
  const grp = new T.Group();
  const uni = {
    uC: { value: new T.Vector3() }, uR: { value: 10 }, uTex: { value: tex }, uPhase: { value: Math.PI }, uTint: { value: new T.Vector3(1, .96, .88) },
    uPhotoTex: { value: photo }, uPhoto: { value: 0 }, uIn: { value: 1 }, uGain: { value: 1 }, uHeart: { value: 0 }, uBeat: { value: 0 },
  };
  const vs = (k) => `varying vec2 vQ; uniform vec3 uC; uniform float uR,uMirror,uBeat;
    void main(){ vQ=position.xy*${k}; vec4 c=modelMatrix*vec4(uC,1.); vec4 mv=viewMatrix*c; mv.xy+=vQ*vec2(1.,uMirror)*uR*(1.+uBeat); gl_Position=projectionMatrix*mv; }`;
  const disc = new T.Mesh(quad(), shader({
    transparent: true, depthWrite: false, uniforms: uni, vertexShader: vs('1.26'),
    fragmentShader: heartGLSL + `varying vec2 vQ; uniform sampler2D uTex,uPhotoTex; uniform float uPhase,uPhoto,uGain,uIn,uMirror,uHeart; uniform vec3 uTint,uTop,uMid;
      void main(){ float s=mix(length(vQ)-1.,heartD(vQ)-.05*uPhoto,uHeart); /* the picture reaches in under the roses */ float fw=fwidth(s); float a=1.-smoothstep(-fw*1.5,0.,s); if(a<=0.) discard; float r=clamp(1.+s,0.,1.);
        float z=sqrt(max(0.,1.-dot(vQ,vQ))); vec3 n=vec3(vQ,z);
        float t=texture2D(uTex,vQ*mix(.494,.392,uHeart)+.5).r; t=mix(t,.42+.52*t,uHeart);
        vec3 L=vec3(sin(uPhase),0.,-cos(uPhase));
        float ndl=dot(n,L); float full=smoothstep(.55,1.,-cos(uPhase));
        float lit=mix(smoothstep(-.05,.30,ndl), 1.-.10*r*r*r*r, full);
        vec3 col=mix(uTint*vec3(.75,.71,.77), min(uTint*1.10,vec3(1.)), smoothstep(.0,.88,t))*lit;
        vec3 dark=(uTop*.70+uMid*.16+vec3(.05,.06,.09)*t)*(1.-lit); /* earthshine */
        float puff=1.-pow(clamp(1.+s*1.5,0.,1.),2.4); vec2 hl=vQ-vec2(-.50,.44); col*=mix(1.,.80+.26*puff,uHeart); col+=uTint*exp(-dot(hl,hl)*9.)*.17*uHeart; col*=1.+uHeart*(.02+.07*exp(-dot(vQ,vQ)*1.6));
        col=(col+dark)*uGain;
        if(uMirror<0.) col=uTint*1.08*lit;
        if(uPhoto>0.){
          vec3 ph=texture2D(uPhotoTex,vQ*mix(.5,.437,uHeart)+.5).rgb;
          /* the picture arrives like the moon does: from one edge, softly */
          float sweep=smoothstep(0.,1.,(uPhoto*3.3-1.25)-(vQ.x*.9-vQ.y*.35));
          float rimv=smoothstep(.80,1.02,r); ph=mix(ph, ph*uTint*(.55+.6*t), rimv*.75);
          col=mix(col,ph,sweep);
        }
        gl_FragColor=vec4(col,a*(uMirror<0.?uIn:1.)); }`,
  }));
  const halo = new T.Mesh(quad(), shader({
    ...GLOW, uniforms: { uC: uni.uC, uR: uni.uR, uHalo: { value: 1 }, uTint: uni.uTint, uIn: uni.uIn, uHeart: uni.uHeart, uBeat: uni.uBeat },
    vertexShader: vs('6.0'),
    fragmentShader: heartGLSL + `varying vec2 vQ; uniform float uHalo,uIn,uMirror,uHeart; uniform vec3 uTint;
      void main(){ float r=length(vQ), s=mix(r-1.,heartD(vQ),uHeart); float d=max(s+.04,0.);
        float g=.24*exp(-d*3.8)+.12*exp(-d*1.25); g*=1.+.85*uHeart; g*=1.-smoothstep(4.2,6.,r); g*=smoothstep(-.10,0.,s)*.85+.15;
        /* two faint painted rings */
        float h1=(r-1.42)*10., h2=(r-1.98)*8.; g+=(.030*exp(-h1*h1)+.022*exp(-h2*h2))*(1.-uHeart);
        gl_FragColor=vec4(uTint*g*uHalo*(uMirror<0.?uIn:1.),1.); }`,
  }));
  disc.frustumCulled = halo.frustumCulled = false; halo.renderOrder = -80; disc.renderOrder = -79;
  grp.add(halo, disc); grp.uni = uni; grp.halo = halo.material.uniforms.uHalo; return grp;
}

/* A lamp-lit riverbank, drawn once on a canvas and hung on the horizon. */
export function makeShore(rng) {
  const W = 3072, H = 384, c = document.createElement('canvas'); c.width = 4096; c.height = 512; const x = c.getContext('2d'); x.scale(4 / 3, 4 / 3);
  const base = H - 6; let lights = [];
  const R = (a, b) => a + rng() * (b - a);
  const shikhara = (cx, w, h, y0) => { x.beginPath(); x.moveTo(cx - w / 2, y0); x.bezierCurveTo(cx - w * .50, y0 - h * .55, cx - w * .16, y0 - h * .80, cx - w * .07, y0 - h * .92); x.lineTo(cx - w * .10, y0 - h * .945); x.quadraticCurveTo(cx, y0 - h * 1.0, cx + w * .10, y0 - h * .945); x.lineTo(cx + w * .07, y0 - h * .92); x.bezierCurveTo(cx + w * .16, y0 - h * .80, cx + w * .50, y0 - h * .55, cx + w / 2, y0); x.fill(); x.fillRect(cx - 1.4, y0 - h * 1.12, 2.8, h * .16); x.beginPath(); x.moveTo(cx + 1, y0 - h * 1.12); x.lineTo(cx + w * .24, y0 - h * 1.075); x.lineTo(cx + 1, y0 - h * 1.03); x.fill(); };
  const chhatri = (cx, w, y0) => { const h = w * .9; x.fillRect(cx - w * .44, y0 - h * .5, w * .09, h * .5); x.fillRect(cx + w * .35, y0 - h * .5, w * .09, h * .5); x.fillRect(cx - w * .15, y0 - h * .5, w * .07, h * .5); x.fillRect(cx + w * .1, y0 - h * .5, w * .07, h * .5); x.fillRect(cx - w * .58, y0 - h * .56, w * 1.16, h * .08); x.beginPath(); x.moveTo(cx - w * .46, y0 - h * .55); x.bezierCurveTo(cx - w * .56, y0 - h * .95, cx - w * .12, y0 - h * 1.05, cx, y0 - h * 1.28); x.bezierCurveTo(cx + w * .12, y0 - h * 1.05, cx + w * .56, y0 - h * .95, cx + w * .46, y0 - h * .55); x.fill(); };
  const tree = (cx, r, y0) => { for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(cx + R(-.8, .8) * r, y0 - r * R(.5, 1.5), r * R(.35, .62), 0, 7); x.fill(); } x.fillRect(cx - r * .08, y0 - r * .8, r * .16, r * .8); };
  const palm = (cx, h, y0) => {
    const tx = cx + h * .10, ty = y0 - h; x.lineWidth = 3.4; x.beginPath(); x.moveTo(cx, y0); x.quadraticCurveTo(cx + h * .02, y0 - h * .55, tx, ty); x.stroke();
    for (let i = 0; i < 13; i++) { const a = Math.PI * (1.08 + (i / 12) * .98), l = h * R(.30, .40), ex = tx + Math.cos(a) * l, ey = ty + Math.sin(a) * l * .55 + l * (.18 + .42 * Math.abs(Math.cos(a))), mx = tx + Math.cos(a) * l * .55, my = ty + Math.sin(a) * l * .75 - l * .06; x.beginPath(); x.moveTo(tx, ty); x.quadraticCurveTo(mx, my - 3, ex, ey); x.quadraticCurveTo(mx, my + 5, tx, ty + 2); x.fill(); }
  };
  // far tree line
  x.fillStyle = 'rgb(255,0,0)'; x.strokeStyle = 'rgb(255,0,0)'; // red = far layer, green = near layer, blue = light
  for (let i = 0; i < 190; i++) { const tx = R(0, W), far = Math.min(1, Math.abs(tx - W / 2) / 700); tree(tx, R(9, 17) + far * R(4, 20), base); }
  x.fillStyle = 'rgb(0,255,0)'; x.strokeStyle = 'rgb(0,255,0)';
  const gap = (cx) => Math.abs(cx - W / 2) < 150; // keep the middle open for the moon
  for (let cx = 20; cx < W; cx += R(66, 150)) {
    if (gap(cx)) continue;
    const side = Math.min(1, Math.abs(cx - W / 2) / 900), h = R(60, 120) * (.62 + .75 * side), w = R(70, 150), k = rng();
    const steps = 6; for (let s = 0; s < steps; s++) { const sw = w * (1.5 - s * .08), sy = base - s * 7; x.fillRect(cx - sw / 2, sy - 7, sw, 7.5); for (let l = 0; l < sw / 9; l++) if (s % 2 === 0 && rng() > .84) lights.push([cx - sw / 2 + l * 9 + R(0, 1.5), sy - 8, R(.75, 1.15)]); }
    const y0 = base - steps * 7;
    if (k < .42) { x.fillRect(cx - w * .42, y0 - h * .34, w * .84, h * .35); shikhara(cx, w * .52, h * 1.35, y0 - h * .30); shikhara(cx - w * .32, w * .24, h * .62, y0 - h * .30); shikhara(cx + w * .32, w * .24, h * .62, y0 - h * .30); for (let j = 1; j < 3; j++) lights.push([cx + (j - 1.5) * w * .18, y0 - h * .13, 1.5]); }
    else if (k < .78) { x.fillRect(cx - w * .5, y0 - h * .62, w, h * .63); chhatri(cx - w * .36, w * .24, y0 - h * .61); chhatri(cx + w * .36, w * .24, y0 - h * .61); chhatri(cx, w * .32, y0 - h * .61); for (let f = 0; f < 3; f++) for (let j = 0; j < 6; j++) if (rng() > .74) lights.push([cx + (j - 2.5) * w * .15, y0 - h * (.12 + f * .17), 1.7]); }
    else if (k < .9) { tree(cx, h * .42, y0 + 6); tree(cx + w * .3, h * .34, y0 + 6); }
    else { palm(cx, h * 1.25, y0 + 6); palm(cx + 26, h * .95, y0 + 6); }
  }
  x.fillRect(0, base - 5, W, 12);
  x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 150; i++) { const l = [R(0, W), base - R(1, 9), R(.8, 1.5)]; if (i % 6 === 0) lights.push(l); }
  for (const [lx, ly, s] of lights) { const g = x.createRadialGradient(lx, ly, 0, lx, ly, s * 5.5); g.addColorStop(0, 'rgba(0,0,255,1)'); g.addColorStop(.18, 'rgba(0,0,255,.75)'); g.addColorStop(.4, 'rgba(0,0,255,.20)'); g.addColorStop(1, 'rgba(0,0,255,0)'); x.fillStyle = g; x.fillRect(lx - s * 6, ly - s * 6, s * 12, s * 12); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; t.premultiplyAlpha = true; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.wrapS = T.RepeatWrapping;
  const Rr = 62, arc = 2.6, hgt = Rr * arc * H / W, seg = 48, pos = [], uv = [], id = [];
  for (let i = 0; i <= seg; i++) { const a = (i / seg - .5) * arc; for (let j = 0; j < 2; j++) { pos.push(Math.sin(a) * Rr, j * hgt - .12, -Math.cos(a) * Rr); uv.push(i / seg, j); } if (i < seg) { const k = i * 2; id.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(id);
  const m = shader({
    transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uTex: { value: t }, uShore: { value: 1 } },
    blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform sampler2D uTex; uniform vec3 uHor,uMid,uHaze; uniform float uShore,uTime;
      void main(){ vec4 t=texture2D(uTex,vUv); float far=t.r, near=t.g, li=t.b; float a=clamp(far+near,0.,1.);
        vec3 nearC=mix(uMid*.50,uHor*.62+uHaze*.10,(1.-smoothstep(0.,.42,vUv.y))*.75), farC=mix(uMid*.80,uHor*.86,.65);
        vec3 c=mix(farC,nearC,near/(near+far+1e-3));
        float fl=.82+.18*sin(uTime*2.3+vUv.x*900.);
        /* lights come on from the middle outwards */
        float on=smoothstep(0.,.25,uShore*1.3-abs(vUv.x-.5)*2.1); li=min(li,.92);
        vec3 lc=(vec3(1.,.66,.28)*li*1.05+vec3(1.,.90,.70)*li*li*li*.55)*fl*on*smoothstep(.2,.9,a); // no lamp hangs in the open air
        gl_FragColor=vec4(c*a+lc,a); }`,
  });
  const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = -70; return o;
}
