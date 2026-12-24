import * as T from '../vendor/three.js';
import { shader, skyGLSL, litGLSL } from './glsl.js';

/* River surface. The world is drawn upside-down into a small texture first, then
   looked up here with a rippling offset, so everything really is reflected. */
export function makeWater(refl) {
  const rip = Array.from({ length: 8 }, () => new T.Vector4(0, 0, -99, 0));
  const m = shader({
    uniforms: { uRefl: { value: refl }, uRip: { value: rip }, uDeep: { value: new T.Vector3(.02, .05, .16) }, uCalm: { value: 1 }, uSpec: { value: 1 } },
    vertexShader: `varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: skyGLSL + litGLSL + `
      varying vec3 vP; uniform sampler2D uRefl,uNoise; uniform vec2 uRes; uniform vec4 uRip[8]; uniform vec3 uDeep; uniform float uCalm,uSpec;
      void main(){
        vec3 V=cameraPosition-vP; float dist=length(V); V/=dist; vec2 p=vP.xz;
        vec4 t1=texture2D(uNoise,p*.050+vec2(.003,.009)*uTime), t2=texture2D(uNoise,p*.155-vec2(.011,.005)*uTime);
        vec2 n=(t1.rg*2.-1.)*.62+(t2.rg*2.-1.)*.50;
        float hi=0.;
        for(int i=0;i<8;i++){ vec4 r=uRip[i]; float age=uTime-r.z; if(r.w<=0.||age>7.||age<0.) continue;
          vec2 dv=p-r.xy; float d=length(dv)+1e-3; float front=d-age*.62; float env=exp(-front*front*9.)*exp(-age*.62)*r.w;
          float w=sin(front*26.); n+=dv/d*w*env*1.5; hi+=max(w,0.)*env; }
        float far=smoothstep(4.,40.,dist);
        vec2 suv=gl_FragCoord.xy/uRes;
        vec2 off=vec2(n.x*mix(.016,.006,far), n.y*mix(.052,.030,far))*uCalm;
        vec3 refl=texture2D(uRefl,clamp(suv+off,.001,.999)).rgb;
        float fres=mix(.34,.97,pow(1.-clamp(V.y,0.,1.),2.4));
        vec3 warm=lampLight(vP,vec3(0.,1.,0.));
        vec3 body=uDeep+uMid*.10; 
        vec3 c=mix(body,refl*vec3(.90,.94,1.02),fres);
        float wl=clamp(warm.r*.62,0.,1.); c=mix(c,c*vec3(1.05,.72,.55)+vec3(.62,.27,.06)*wl,wl*.62);
        /* moon glitter */
        vec3 N=normalize(vec3(n.x*.30,1.,n.y*.30)); vec3 R=reflect(-V,N);
        float s=max(dot(R,uMoonDir),0.); c+=uMoonCol*(pow(s,520.)*.55+pow(s,70.)*.035)*uMoonPow*uSpec;
        /* brush-drawn water lines, the way a miniature painter does them */
        float h=texture2D(uNoise,p*vec2(.085,.13)+vec2(.002,.004)*uTime+n*.004).b;
        float f=h*15., fw=fwidth(f); float ln=(1.-smoothstep(.03,.03+fw*1.25,abs(fract(f)-.5)))*(1.-smoothstep(.22,.6,fw));
        c+=(uHor*.35+uMid*.30+warm*vec3(.75,.50,.25))*ln*.20*(1.-smoothstep(2.,15.,dist));
        c+=(uMoonCol*.16*uMoonPow+uHor*.12+warm*.25)*hi;
        vec3 hz=skyColor(vec3(-V.x,.012,-V.z)); c=mix(c,hz,fogAmt(dist)*.82);
        gl_FragColor=vec4(tone(c),1.); }`,
  });
  const o = new T.Mesh(new T.PlaneGeometry(260, 260), m); o.rotation.x = -Math.PI / 2; o.frustumCulled = false; o.renderOrder = 5;
  let k = 0;
  o.ripple = (x, z, t, amp = 1) => { rip[k].set(x, z, t, amp); k = (k + 1) % 8; };
  return o;
}
