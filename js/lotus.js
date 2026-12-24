import * as T from '../vendor/three.js';

/* A lotus built from curved petals. Every petal is a small (u,v) grid that the
   vertex shader bends into place, so one number (bloom, 0..1) opens the flower. */

export const HERO_LAYERS = [
  { n: 5, t: 0.0 }, { n: 7, t: 0.25 }, { n: 8, t: 0.5 }, { n: 9, t: 0.75 }, { n: 9, t: 1.0 },
];
export const FIELD_LAYERS = [
  { n: 4, t: 0.05 }, { n: 6, t: 0.38 }, { n: 7, t: 0.7 }, { n: 8, t: 1.0 },
];

export function lotusGeometry(layers, su = 8, sv = 14, rng = Math.random) {
  const uv = [], pet = [], idx = [];
  let base = 0;
  layers.forEach((L, li) => {
    for (let i = 0; i < L.n; i++) {
      const phi = ((i + (li % 2) * 0.5) / L.n) * Math.PI * 2 + (rng() - 0.5) * 0.22 + li * 0.37;
      const r1 = rng(), r2 = rng();
      for (let y = 0; y <= sv; y++) for (let x = 0; x <= su; x++) {
        uv.push((x / su) * 2 - 1, 1 - Math.pow(1 - y / sv, 1.55));
        pet.push(phi, L.t, r1, r2);
      }
      for (let y = 0; y < sv; y++) for (let x = 0; x < su; x++) {
        const a = base + y * (su + 1) + x, b = a + 1, c = a + su + 1, d = c + 1;
        idx.push(a, b, d, a, d, c);
      }
      base += (su + 1) * (sv + 1);
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(base * 3), 3)); // unused, keeps three happy
  g.setAttribute('aUv', new T.Float32BufferAttribute(uv, 2));
  g.setAttribute('aPet', new T.Float32BufferAttribute(pet, 4));
  g.setIndex(idx);
  return g;
}

export const petalGLSL = /* glsl */`
  float petalW(float v){
    float s = pow(max(v,1e-4),.82)*pow(max(1.-v,0.),.70)*2.86;
    return s*(1.-.30*smoothstep(.72,1.,v));
  }
  /* p: azimuth, layer (0 inner .. 1 outer), two random numbers */
  vec3 petal(vec2 q, vec4 p, float bloom){
    float u=q.x, v=q.y, t=p.y;
    float b = smoothstep((1.-t)*.42, (1.-t)*.42+.58, bloom);
    b = b*(1.+.06*sin(b*3.14159)*(p.z-.5));
    float L = mix(.70,1.,t)*(1.+.12*(p.z-.5));
    float a0 = mix(mix(.50,.80,t), mix(.62,1.66,t), b) + (p.w-.5)*.20*b;
    float a1 = mix(mix(-.50,-.72,t), mix(-.10,.92,t), b) + (p.z-.5)*.34*b;
    float o = max(bloom-1.,0.)*(1.-t); a0 += o*.95; a1 += o*1.55;
    float d = a1-a0;
    d = abs(d)<.02 ? .02 : d;
    float av = a0+d*v;
    float r = .03+.035*t + L*(cos(a0)-cos(av))/d;
    float y = L*(sin(av)-sin(a0))/d;
    float w = L*mix(.30,.335,t)*petalW(v);
    float Rc = mix(max(r*1.02,.045), L*mix(.34,.46,t), b);
    float psi = clamp(u*w/Rc,-2.6,2.6);
    float tang = Rc*sin(psi), inw = Rc*(1.-cos(psi));
    float rad = r - cos(av)*inw + u*L*.030*(1.-b)*smoothstep(0.,.25,v)*(1.-.75*smoothstep(.7,1.,v)); /* petals tuck under each other in the bud */
    y += sin(av)*inw;
    float c=cos(p.x), s=sin(p.x);
    return vec3(rad*c - tang*s, y, rad*s + tang*c);
  }
  void petalFrame(vec2 q, vec4 p, float bloom, out vec3 P, out vec3 N){
    P = petal(q,p,bloom);
    float e=.02;
    vec2 q0 = vec2(clamp(q.x,-.98,.98), clamp(q.y,.05,.95));
    float su = q0.x>0.?-1.:1., sv = q0.y>.5?-1.:1.;
    vec3 P0 = petal(q0,p,bloom);
    vec3 du = (petal(q0+vec2(e*su,0.),p,bloom)-P0)*su;
    vec3 dv = (petal(q0+vec2(0.,e*sv),p,bloom)-P0)*sv;
    N = normalize(cross(du,dv));
  }
`;

export const petalFrag = /* glsl */`
  uniform vec3 uAmb, uMoonCol, uMoonDir;
  /* the pichwai recipe: luminous cream at the heart, deep pink at the tip,
     hair-thin veins, a pale outline */
  vec3 petalColor(vec2 q, float t, float hue, float back){
    float u=abs(q.x), v=q.y;
    vec3 cream=vec3(1.,.95,.84), pale=vec3(1.,.80,.86), pink=vec3(.965,.42,.62), deep=vec3(.80,.09,.36);
    pink = mix(pink, vec3(.99,.60,.70), hue); deep = mix(deep, vec3(.88,.22,.46), hue);
    float g = v + u*u*.10 - .05*t;
    vec3 c = mix(cream,pale,smoothstep(.12,.50,g));
    c = mix(c,pink,smoothstep(.44,.90,g));
    c = mix(c,deep,smoothstep(.76,1.05,g)*.92);
    c = mix(c, c*vec3(1.,.90,.95)+vec3(.02,.03,.03), back);
    float f = q.x*8., fw = fwidth(f);
    float ln = 1.-smoothstep(.02, .02+fw*1.4, abs(fract(f+.5)-.5));
    ln *= (1.-smoothstep(.25,.7,fw)) * smoothstep(.04,.3,v) * (1.-smoothstep(.72,.99,u));
    c = mix(c, c*vec3(.86,.50,.66), ln*.55);
    float ew = fwidth(q.x);
    float edge = smoothstep(1.-ew*1.6-.035, 1.-ew*.6, u);
    c = mix(c, vec3(1.,.90,.90), edge*.65*(1.-smoothstep(.3,.8,ew*4.)));
    return c;
  }
`;
