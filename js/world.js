import * as T from '../vendor/three.js';
import { U, noiseTexture } from './glsl.js';
import { makeSky, makeStars, makeMoon, makeShore } from './sky.js';
import { makeWater } from './water.js';
import { layout, makePads, makeField, makeHero } from './pond.js';
import { RingScene } from './ring.js';
import { makeRings, makePour, makeHeart, makeDial, makeGarland, makeLanterns, makePetals } from './effects.js';

export const seeded = (s) => () => ((s = (s * 48271) % 2147483647) / 2147483647);

export class World {
  constructor(canvas, { moonTex, photoTex, phases = [], names = ['A', 'P'] }) {
    this.r = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false });
    this.r.outputColorSpace = T.LinearSRGBColorSpace; this.r.toneMapping = T.NoToneMapping; this.r.autoClear = false;
    this.scene = new T.Scene(); this.root = new T.Group(); this.scene.add(this.root);
    this.cam = new T.PerspectiveCamera(42, 1, .06, 220);
    U.uNoise.value = noiseTexture(256);
    this.rt = new T.WebGLRenderTarget(4, 4, { depthBuffer: true, stencilBuffer: false, generateMipmaps: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
    this.rt.texture.colorSpace = T.NoColorSpace;
    const rng = seeded(20261124);
    this.sky = makeSky(); this.stars = makeStars(rng); this.moon = makeMoon(moonTex, photoTex); this.shore = makeShore(rng);
    this.water = makeWater(this.rt.texture);
    const L = layout(rng); this.layout = L;
    this.pads = makePads(L.pads); this.field = makeField(L.blooms, rng); this.hero = makeHero(rng);
    // the lotus that opens under the pour, with the rings at its heart
    this.heart = makeHeart(rng); this.rings = makeRings(); this.pour = makePour(rng);
    this.altar = new T.Group(); this.altar.add(this.hero, this.heart, this.rings, this.pour); this.altar.visible = false;
    this.lanterns = makeLanterns(rng); this.petals = makePetals(rng);
    this.dial = makeDial(moonTex, phases.length ? phases : [180]); this.garland = makeGarland(rng);
    this.dial.uni.uC = this.garland.uni.uC = this.moon.uni.uC; this.dial.uni.uR = this.garland.uni.uR = this.moon.uni.uR;
    this.dial.material.uniforms.uC = this.garland.material.uniforms.uC = this.moon.uni.uC; this.dial.material.uniforms.uR = this.garland.material.uniforms.uR = this.moon.uni.uR;
    this.root.add(this.stars, this.moon, this.shore, this.pads, this.field, this.altar, this.lanterns);
    this.front = new T.Group(); this.front.add(this.dial, this.garland, this.petals); // never reflected
    this.scene.add(this.sky, this.water, this.front);
    this.ring = new RingScene({ moonTex, one: names[0], two: names[1], rng: seeded(20261224) }); this.show = 'world';
    this.dpr = 1; this.reflScale = .5; this.time = 0;
  }
  resize(w, h, dpr, sh = h) { this.w = w; this.h = h; this.dpr = dpr; this.ring.resize(w, h, sh); this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.rt.setSize(Math.max(2, Math.round(w * dpr * this.reflScale)), Math.max(2, Math.round(h * dpr * this.reflScale))); }
  setMoon({ az = 0, el = .2, r = .1, phase = Math.PI }) {
    const d = new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); U.uMoonDir.value.copy(d);
    const D = 92; this.moon.uni.uC.value.copy(d).multiplyScalar(D).add(this.cam.position); this.moon.uni.uR.value = D * Math.tan(r); this.moon.uni.uPhase.value = phase;
  }
  /* k: how far the lotus has opened, pour: 0..1 stream arriving, 1..2 stream leaving */
  setAltar({ k = 0, pour = 0, rise = 0, inner = 0 }) {
    const p = this.pour.uni, H = this.pour.H; this.hero.uni.uBloom.value = k; this.hero.uni.uInner.value = inner; this.heart.open.value = k; this.heart.visible = k > .12;
    const s = this.hero.scale.x; this.heart.scale.setScalar(s); this.heart.position.copy(this.hero.position);
    const hy = this.hero.position.y + s * .30; p.uHead.value = H * (1 - Math.min(1, pour)); p.uTail.value = H * (1 - Math.max(0, pour - 1)); p.uHit.value = pour > .96 && pour < 1.98 ? 1 : 0; p.uBase.value = .05;
    this.pour.visible = pour > .001 && pour < 1.999; this.pour.position.set(this.hero.position.x, hy, this.hero.position.z);
    this.rings.visible = rise > .001; const e = rise * rise * (3 - 2 * rise); this.rings.scale.setScalar(s * (1.45 * e + .001)); this.rings.position.set(this.hero.position.x, this.hero.position.y + s * (.10 + .86 * e), this.hero.position.z);
  }
  /* show: 'world', 'ring', or 'both' while one opens onto the other */
  render(t) {
    U.uTime.value = t; const { r, scene, cam, root, water, ring, show } = this; U.uPx.value = this.dpr;
    if (show === 'ring') { r.setRenderTarget(null); r.clear(); r.render(ring.scene, ring.cam); return; } cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    // reflection: same camera, world mirrored through the water line
    U.uMirror.value = -1; root.scale.y = -1; root.updateMatrixWorld(true); water.visible = this.front.visible = false; this.pads.detail(false); this.field.detail(false); U.uPx.value = this.dpr * this.reflScale;
    r.setRenderTarget(this.rt); r.clear(); r.render(scene, cam);
    U.uMirror.value = 1; root.scale.y = 1; root.updateMatrixWorld(true); water.visible = this.front.visible = true; this.pads.detail(true); this.field.detail(true); U.uPx.value = this.dpr;
    r.setRenderTarget(null); U.uRes.value.set(r.domElement.width, r.domElement.height); r.clear(); r.render(scene, cam);
    if (show === 'both') { r.clearDepth(); r.render(ring.scene, ring.cam); }
  }
}
