import * as T from '../vendor/three.js';
import { World } from './world.js';
import { U, lubdub, heartPath } from './glsl.js';
import { Track, MOODS, blend, ease } from './timeline.js';
import { PHASES, phaseAt, moonTonight } from './moonmath.js';
import { HOME } from './ring.js';
import { makeLetter } from './letter.js';
import { Hearts } from './hearts.js';
import { Sound } from './sound.js';

const W = window.WORDS, root = document.documentElement;
const $ = (s, o = document) => o.querySelector(s), $$ = (s, o = document) => [...o.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const step = (a, b, x) => ease((x - a) / (b - a));
const buzz = (p) => { try { navigator.vibrate?.(p); } catch { /* not on this phone */ } };

/* ───────────────────────── words onto the page ───────────────────────── */
const get = (path) => path.split('.').reduce((o, k) => o?.[k], W) ?? '';
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

for (const e of $$('[data-w]')) e.textContent = get(e.dataset.w);
{ // one sentence each side of the moon on wide screens, a normal line on phones
  const e = $('#heroline'), parts = e.textContent.match(/[^.!?।]+[.!?।]*\s*/g) || [e.textContent]; e.textContent = '';
  e.append(el('span', 's', parts[0]), el('span', 's', parts.slice(1).join('')));
}
for (const e of $$('[data-split]')) {
  const words = e.textContent.split(/\s+/); e.setAttribute('aria-label', e.textContent); e.textContent = '';
  words.forEach((w, i) => { const s = el('span', 'w', w); s.setAttribute('aria-hidden', 'true'); s.style.setProperty('--i', i); e.append(s, ' '); });
  if (!/^H\d$/.test(e.tagName)) e.setAttribute('role', 'text');
}
for (const box of $$('.names')) {
  let i = 0; if (box.id === 'names') box.setAttribute('aria-label', `${W.hero.one} & ${W.hero.two}`);
  for (const s of $$('span', box)) { const t = s.textContent; s.textContent = ''; for (const ch of t) { const l = el('span', 'l', ch); l.style.setProperty('--i', i++); s.append(l); } s.setAttribute('aria-hidden', 'true'); }
}
{ // every flat heart on the page is the same shape as the one in the sky
  const p = heartPath(160); for (const e of $$('.hp')) { const r = +e.dataset.r; e.setAttribute('d', 'M' + p.map(([x, y]) => `${(x * r).toFixed(2)},${(-y * r).toFixed(2)}`).join('L') + 'Z'); }
}
// nights of the month: each line shows while its night is near the top of the dial
const HOLDS = { 0: [.02, .175], 7: [.20, .375], 15: [.40, .575], 23: [.60, .765], 30: [.80, .97] };
W.month.forEach((m, i) => {
  const [a, b] = HOLDS[m.night] || [i / W.month.length, (i + 1) / W.month.length - .02], p = el('p', 'beat', m.text); p.dataset.a = a; p.dataset.b = b; $('#nights').append(p);
});
$('#photo').src = W.photo.src; $('#photo').alt = W.photo.alt; $('#thumb').textContent = W.heart.hint; $('#likes').textContent = W.photoLine.hint;
$('#reply').href = `https://wa.me/${String(W.reply.phone || '').replace(/\D/g, '')}?text=${encodeURIComponent(W.reply.message)}`;
const letter = makeLetter($('#letter'), W.letter, calm);

/* ───────────────────────── the set ───────────────────────── */
const canvas = $('#night'), stageHero = $('#hero .stage'), hearts = new Hearts($('#air'), calm);
const vp = { w: 1, h: 1, sh: 1 };
let world, track = new Track(), sound = new Sound(W.song), tops = {};

const image = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const flat = (canvasOrImage) => { const t = new T.CanvasTexture(canvasOrImage); t.colorSpace = T.NoColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; return t; };

/* crop the picture to the square the heart is cut from */
function cropPhoto(img, { focus = [.5, .5], zoom = 1 }) {
  const w = img.naturalWidth, h = img.naturalHeight, side = Math.min(w, h) / Math.max(1, zoom), c = document.createElement('canvas'), n = Math.min(1200, Math.round(side)); c.width = c.height = n;
  const x = clamp(focus[0] * w - side / 2, 0, w - side), y = clamp(focus[1] * h - side / 2, 0, h - side); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, x, y, side, side, 0, 0, n, n); return c;
}

/* ───────────────────────── measuring ───────────────────────── */
const SECTIONS = ['hero', 'meaning', 'ring', 'month', 'heart', 'picture', 'post', 'ask', 'end'];
let dpr = Math.min(devicePixelRatio || 1, 2);
function measure() {
  vp.w = canvas.clientWidth; vp.h = canvas.clientHeight; vp.sh = stageHero.clientHeight;
  for (const s of SECTIONS) { const r = document.getElementById(s).getBoundingClientRect(); tops[s] = [r.top + scrollY, r.height]; }
  track.build(vp, (s, p) => tops[s][0] + p * (tops[s][1] - vp.sh)); letter.measure(vp.sh); hearts.resize(innerWidth, innerHeight, dpr);
  world?.resize(vp.w, vp.h, dpr, vp.sh);
}
const local = (s, y) => (y - tops[s][0]) / Math.max(1, tops[s][1] - vp.sh);

/* ───────────────────────── the heartbeat ───────────────────────── */
const REST = 72, RACING = 122;
const since = Math.max(0, (Date.now() - new Date(`${W.engagedOn}T${W.engagedAt || '12:00'}:00`).getTime()) / 6e4) * REST;   // beats before this page was opened
const pulse = { rate: REST, at: 0, n: 0, held: 0, holding: false, now: 0 };
function beatOn(dt) {
  const to = pulse.holding ? RACING : REST; pulse.rate += (to - pulse.rate) * (1 - Math.exp(-dt * (pulse.holding ? 1.8 : .8))); pulse.held += ((pulse.holding ? 1 : 0) - pulse.held) * (1 - Math.exp(-dt * 5));
  pulse.at += dt * pulse.rate / 60; pulse.now = lubdub(pulse.at); const n = Math.floor(pulse.at); if (n === pulse.n) return; pulse.n = n;
  const p = local('heart', soft); if (!opened || p < .10 || p > 1.05) return; sound.beat(.7 + .3 * pulse.held);
  if (pulse.holding) { buzz([38, 95, 26]); hearts.burst(thumb.x, thumb.y, 5, .55 + .3 * pulse.held); }
}

/* ───────────────────────── state → picture ───────────────────────── */
const v = new T.Vector3(), look = new T.Vector3(), drift = { x: 0, y: 0, tx: 0, ty: 0 };
let joy = 0, yes = false;
function apply(k, t) {
  const { cam } = world, q = calm ? 0 : 1;
  drift.x += (drift.tx - drift.x) * .04; drift.y += (drift.ty - drift.y) * .04;
  cam.position.set(k.cam[0] + (drift.x * .16 + Math.sin(t * .21) * .025) * q, k.cam[1] + (drift.y * -.05 + Math.sin(t * .33) * .012) * q, k.cam[2]); cam.fov = k.fov; cam.lookAt(look.set(...k.tgt)); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const phase = phaseAt(k.now), il = (1 - Math.cos(phase)) / 2, m = blend({ top: MOODS.none.top, mid: MOODS.none.mid, hor: MOODS.none.hor, haze: MOODS.none.haze, amb: MOODS.none.amb, mc: MOODS.none.mc }, k, 1 - k.lunar * (1 - Math.pow(il, .55)));
  const beat = calm ? 0 : pulse.now * k.beat * (1 + pulse.held * .9), moon = world.moon.uni;
  U.uTop.value.set(...m.top); U.uMid.value.set(...m.mid); U.uHor.value.set(...m.hor); U.uHaze.value.set(...m.haze); U.uAmb.value.set(...m.amb); U.uMoonCol.value.set(...m.mc);
  U.uMoonPow.value = (1 + k.lunar * (il - 1)) * (1 + beat * k.heart * .34);
  world.setMoon({ az: k.az, el: k.el, r: k.mr, phase }); moon.uTint.value.set(...m.mc).lerp(v.set(1, .97, .92), .55 * (1 - k.heart * .72)); world.moon.halo.value = k.halo * (1 + k.lunar * (il - 1)) * (1 + beat * .55); moon.uPhoto.value = k.photo; moon.uIn.value = k.mirror;
  moon.uHeart.value = k.heart; moon.uBeat.value = world.garland.uni.uBeat.value = beat * .042; moon.uGain.value = 1 + beat * .07;
  world.stars.material.uniforms.uStar.value = k.star * (1 - .45 * il * k.lunar); world.sky.material.uniforms.uCloud.value = k.cloud * (1 - .55 * (1 - il) * k.lunar); world.shore.material.uniforms.uShore.value = k.shore; world.water.material.uniforms.uSpec.value = k.spec;
  world.altar.visible = k.altar > .01; if (world.altar.visible) { world.setAltar({ k: k.bloom, pour: k.pour, rise: k.rise, inner: k.inner }); world.rings.rotation.y = k.spin + Math.sin(t * .6) * .10 + ease(joy) * Math.PI * 4; world.rings.spark.value = 1 + 1.5 * Math.sin(Math.min(1, joy) * Math.PI) + .25 * (yes ? 1 : 0);
    world.pour.uni.uCut.value = vp.w < vp.h ? heightAt(.318, world.hero.position.z) - world.pour.position.y : 99; }
  { const sky = local('ring', soft) > .5 && local('picture', soft) < .985; world.pads.visible = world.field.visible = !sky; } // the pond is out of frame here
  world.dial.visible = k.dial > .003; world.dial.uni.uIn.value = k.dial; world.dial.uni.uNow.value = k.now; world.garland.visible = k.garland > .003; world.garland.uni.uIn.value = k.garland;
  world.lanterns.visible = k.lanterns > .003; world.lanterns.on.value = k.lanterns; world.lanterns.hush.set(...k.hush); world.petals.visible = k.petals > .003; world.petals.on.value = k.petals * (calm ? .3 : 1);
}

/* world height that shows up at a given fraction down the screen, over a given z */
function heightAt(f, z) { v.set(0, 1 - 2 * f * vp.sh / vp.h, .5).unproject(world.cam).sub(world.cam.position); return world.cam.position.y + v.y / v.z * (z - world.cam.position.z); }

/* where the moon is on the screen; the ink letters are cut to it, and so are the places she can touch */
const spot = { x: 0, y: 0, r: 0 };
function follow() {
  const c = v.copy(world.moon.uni.uC.value).applyMatrix4(world.cam.matrixWorldInverse), depth = -c.z; c.applyMatrix4(world.cam.projectionMatrix);
  const x = (c.x * .5 + .5) * vp.w, y = (.5 - c.y * .5) * vp.h, r = world.moon.uni.uR.value / depth * vp.h / 2 / Math.tan(world.cam.fov * Math.PI / 360);
  if (Math.abs(x - spot.x) + Math.abs(y - spot.y) + Math.abs(r - spot.r) < .15) return; Object.assign(spot, { x, y, r });
  const s = root.style; s.setProperty('--mx', x.toFixed(1) + 'px'); s.setProperty('--my', y.toFixed(1) + 'px'); s.setProperty('--mr', r.toFixed(1) + 'px');
}

/* ───────────────────────── the ring that draws a heart ───────────────────────── */
const turn = { a: 1.3, pull: 0, from: null, snap: 0, found: false, at: -9 };
{ const book = $('#book');
  book.addEventListener('pointerdown', (e) => { turn.from = e.clientX - turn.pull * vp.w / 2.2; });
  addEventListener('pointermove', (e) => { if (turn.from != null) turn.pull = clamp((e.clientX - turn.from) / vp.w * 2.2, -1.5, 1.5); }, { passive: true });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { turn.from = null; });
}
function ringScene(y, t, dt) {
  const [top, h] = tops.ring, a = (y - top + vp.sh) / vp.sh, z = (y - top - h + vp.sh) / vp.sh, p = local('ring', y), R = world.ring;
  if (a < .10 || z > .97) return 'world';
  if (turn.from == null) turn.pull *= Math.exp(-dt * 3.4);
  const path = 1 - step(.17, .55, p), to = path * 1.32 + turn.pull * step(.1, .3, p); turn.a += (to - turn.a) * (1 - Math.exp(-dt * 9));
  const k = Math.min(1, Math.abs(turn.a) / 1.25), rad = 1.85 + .75 * k; R.uni.uL.value.set(Math.sin(turn.a) * rad, HOME[1] - .75 * k + (calm ? 0 : Math.sin(t * .8) * .012), -Math.cos(turn.a) * rad);
  const whole = clamp((.20 - Math.abs(turn.a)) / .13) * step(.42, .52, p); turn.snap += (whole - turn.snap) * (1 - Math.exp(-dt * 5)); R.uni.uSnap.value = turn.snap;
  if (whole > .7 && !turn.found) { turn.found = true; if (t - turn.at > 1.2 && z < .05) { turn.at = t; const [x, b] = R.heart(); hearts.burst(x, vp.h - b, 22, 1); sound.found(); buzz([14, 60, 30]); } } else if (whole < .1) turn.found = false;
  R.frame(calm ? 0 : drift.x + Math.sin(t * .23) * .22, calm ? 0 : drift.y);
  const far = Math.hypot(vp.w, vp.h), open = ease((a - .10) / .76), leave = clamp((z - .02) / .90), px = dpr, I = R.uni.uIris.value, D = R.uni.uDoor.value;
  if (open < 1) { v.copy(world.rings.position).project(world.cam); const x0 = (v.x * .5 + .5) * vp.w, y0 = (v.y * .5 + .5) * vp.h, [x1, y1] = R.centre(), e = Math.min(1, open * 1.5); I.set((x0 + (x1 - x0) * e) * px, (y0 + (y1 - y0) * e) * px, 9 * Math.pow(far * 1.15 / 9, open) * px, (5 + 9 * open) * px); } else I.z = 1e5;
  if (leave > 0) { const [x, b] = R.heart(); D.set(x * px, b * px, 3 * Math.pow(far * 2.4 / 3, ease(leave)) * px, (5 + 10 * leave) * px); } else D.z = 0;
  return open < 1 || leave > 0 ? 'both' : 'ring';
}

/* ───────────────────────── text that follows the scroll ───────────────────────── */
const scenes = $$('.scene').map((s) => ({ id: s.id, beats: $$('.beat', s).map((e) => ({ e, a: +e.dataset.a, b: +e.dataset.b, on: null })) }));
const dateEl = $('#date'), nightBox = $('.night'), tallyEl = $('#tally'); let shownDay = -1, faded = -1, shownTally = '';
const START = new Date(W.engagedOn + 'T12:00:00'), dayLabel = (n) => new Date(START.getTime() + n * 864e5).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
function tally(n) { const s = Math.floor(n).toLocaleString('en-IN'); if (s === shownTally) return; shownTally = s; while (tallyEl.children.length > s.length) tallyEl.lastChild.remove(); [...s].forEach((c, i) => { const b = tallyEl.children[i] || tallyEl.appendChild(el('b')); if (b.textContent !== c) b.textContent = c; }); }
function words(y, k) {
  for (const s of scenes) { const p = local(s.id, y); if (p < -.6 && s.off === 0) continue; if (p > 1.6 && s.off === 1) continue; s.off = p < -.6 ? 0 : p > 1.6 ? 1 : 2;
    for (const b of s.beats) { const on = p >= b.a && p < b.b ? 1 : p >= b.b ? 2 : 0; if (on !== b.on) { b.on = on; b.e.classList.toggle('on', on === 1); b.e.classList.toggle('past', on === 2); } } }
  const f = 1 - step(.30, .72, local('hero', y)); if (Math.abs(f - faded) > .004) { faded = f; stageHero.style.setProperty('--fade', f.toFixed(3)); }
  const pm = local('month', y); nightBox.style.setProperty('--show', (step(.0, .03, pm) * (1 - step(.965, 1, pm))).toFixed(3));
  const d = Math.round(k.now); if (d !== shownDay) { shownDay = d; dateEl.textContent = dayLabel(d); }
  const ph = local('heart', y); if (ph > .05 && ph < 1.3) { const u = clamp((ph - .13) / .20); tally((since + pulse.at) * (u >= 1 ? 1 : 1 - Math.pow(1 - u, 3))); }
}

const stops = $$('#level stop'); let shownFill = -1;
function meter(f) { f = Math.round(clamp(f) * 100) / 100; if (f === shownFill) return; shownFill = f; stops[1].setAttribute('offset', f); stops[2].setAttribute('offset', f); }

/* ───────────────────────── things to touch ───────────────────────── */
const swap = (e, text, cls) => { if (e.textContent === text) return; e.textContent = text; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); if (cls) e.classList.add(cls); };
const centre = (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

// her thumb on the heart: it runs faster
const hold = $('#hold'), thumb = { x: 0, y: 0, n: 0 };
const press = (x, y) => { if (pulse.holding) return; pulse.holding = true; thumb.x = x; thumb.y = y; thumb.n = pulse.n; sound.beat(1); buzz(30); hearts.burst(x, y, 9, .7); swap($('#thumb'), W.heart.holding, 'warm'); };
const release = () => { if (!pulse.holding) return; pulse.holding = false; if (pulse.n - thumb.n >= 2) swap($('#thumb'), W.heart.after, 'warm'); };
hold.addEventListener('pointerdown', (e) => press(e.clientX, e.clientY));
for (const n of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) hold.addEventListener(n, release);
hold.addEventListener('contextmenu', (e) => e.preventDefault());
hold.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); press(...centre(hold)); } });
hold.addEventListener('keyup', release);

// two taps on their picture
const like = $('#like'), pop = $('#pop'); let lastTap = 0, tx = 0, ty = 0;
function liked() { const [x, y] = centre(like); pop.classList.remove('go'); void pop.getBoundingClientRect(); pop.classList.add('go'); hearts.burst(x, y, 34, 1.5); sound.like(); buzz(35); swap($('#likes'), W.photoLine.liked, 'warm'); like.setAttribute('aria-pressed', 'true'); }
like.addEventListener('click', (e) => { if (!e.detail) liked(); }); // from a keyboard
like.addEventListener('pointerup', (e) => { const t = performance.now(); if (t - lastTap < 420 && Math.hypot(e.clientX - tx, e.clientY - ty) < 60) { lastTap = 0; liked(); } else { lastTap = t; tx = e.clientX; ty = e.clientY; } });

// one question, two right answers
for (const b of $$('#answers button')) b.addEventListener('click', () => {
  if (yes) return; yes = true; joy = 1e-4; const [x, y] = centre(b); hearts.burst(x, y, 46, 1.9); setTimeout(() => { hearts.burst(innerWidth * .12, innerHeight * .98, 26, 2.4, 1.1); hearts.burst(innerWidth * .88, innerHeight * .98, 26, 2.4, 1.1); }, 260);
  sound.yes(); buzz([30, 60, 30, 60, 90]); $('#answers').classList.add('gone'); $('#answers').inert = true; const s = $('#said'); s.hidden = false; void s.offsetWidth; s.classList.add('on');
  const here = scrollY; if (!calm) setTimeout(() => { if (Math.abs(scrollY - here) < 60) glide(tops.end[0] + .24 * (tops.end[1] - vp.sh), 4200); }, 2100);
});
/* an unhurried scroll that gives up the moment she takes over */
function glide(to, ms) { const from = scrollY, t0 = performance.now(); let off = false; const stop = () => { off = true; }; for (const n of ['touchstart', 'wheel', 'keydown', 'pointerdown']) addEventListener(n, stop, { once: true, passive: true }); const go = (t) => { if (off) return; const u = clamp((t - t0) / ms); scrollTo(0, from + (to - from) * ease(u)); if (u < 1) requestAnimationFrame(go); }; requestAnimationFrame(go); }

// small hearts under every fingertip
let px = 0, py = 0;
const trail = (x, y) => { if (!opened || root.classList.contains('onpaper')) return; if (Math.hypot(x - px, y - py) > 34) { px = x; py = y; hearts.trail(x, y); } };
addEventListener('touchmove', (e) => { const f = e.touches[0]; if (f) trail(f.clientX, f.clientY); }, { passive: true });
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { drift.tx = e.clientX / innerWidth * 2 - 1; drift.ty = e.clientY / innerHeight * 2 - 1; trail(e.clientX, e.clientY); } }, { passive: true });
let down = null; addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY, performance.now()]; }, { passive: true });
addEventListener('pointerup', (e) => { if (!opened || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 10 || performance.now() - down[2] > 450 || e.target.closest?.('a,.pill,#bar,#again,#letter,#hold')) return; hearts.burst(e.clientX, e.clientY, 7, .6); sound.tap(); }, { passive: true });

/* ───────────────────────── the last line knows what day it is ───────────────────────── */
{ const m = moonTonight(), when = m.next.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }); $('#moonline').textContent = m.full ? W.finale.tonight : W.finale.otherwise.replace('{date}', when); }

/* ───────────────────────── keep it smooth on slower phones ───────────────────────── */
const speed = { n: 0, sum: 0, before: 0, was: 0, done: false };
function pace(real) {           // runs just before drawing, so a resize never shows an empty frame
  if (speed.done || real > .2 || document.hidden || !root.classList.contains('ready')) return;
  speed.sum += real; if (++speed.n < 45) return; const ms = speed.sum / speed.n * 1000; speed.n = speed.sum = 0;
  if (speed.before && ms > speed.before * .93 && Math.abs(ms - 33.3) < 1.6) { dpr = speed.was; speed.done = true; } // the phone itself is holding 30 frames a second (battery saver): sharpness costs nothing
  else if (ms < 24) { speed.before = 0; return; }
  else if (dpr > 1) { speed.before = ms; speed.was ||= dpr; dpr = Math.max(1, dpr * clamp(Math.sqrt(19 / ms), .6, .88)); }
  else if (ms > 34 && world.reflScale > .26) world.reflScale = .25;
  else { speed.done = ms > 34; return; }
  world.resize(vp.w, vp.h, dpr, vp.sh);
}

/* ───────────────────────── running ───────────────────────── */
let soft = 0, last = 0, time = 0, litAt = -1, opened = false, nextRipple = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.min(.25, (now - last) / 1000 || .016), dt = Math.min(.05, real); last = now; time += dt;
  soft += (scrollY - soft) * (1 - Math.exp(-real * (calm ? 30 : 6.5))); if (Math.abs(scrollY - soft) < .3) soft = scrollY;
  let k = track.at(soft);
  if (litAt < 0) k = track.gate;
  else {
    const g = calm ? 9 : time - litAt; // the heart swells, lets go of the water, and by the time it is up there it is the moon
    if (g < 9) { const a = track.gate, rise = step(.9, 6.4, g), n = blend(a, k, step(.6, 6.0, g)); n.el = a.el + (k.el - a.el) * rise; n.az = k.az; n.mr = a.mr * (1 + .16 * Math.sin(clamp(g / .8) * Math.PI)) + (k.mr - a.mr) * step(.9, 5.4, g); n.heart = 1 - step(2.0, 4.6, g); n.beat = 1 - step(1.2, 3.4, g); n.shore = a.shore + (k.shore - a.shore) * step(1.4, 4.6, g); for (const c of ['top', 'mid', 'hor', 'haze', 'amb', 'mc']) n[c] = blend({ c: a[c] }, { c: k[c] }, step(1.0, 6.2, g)).c; k = n; }
    if (g > 4.5) root.classList.add('named'); if (g > 6.6) root.classList.add('told');
    if (g > 4.9 && !opened) { opened = true; root.classList.add('open'); root.classList.remove('locked'); }
  }
  if (joy > 0 && joy < 1) joy = Math.min(1, joy + dt / 3.2);
  beatOn(dt); apply(k, time); follow(); world.show = opened ? ringScene(soft, time, dt) : 'world'; words(soft, k); letter.fold(soft, time);
  if (k.pour > .97 && k.pour < 1.9 && k.altar && time > nextRipple) { nextRipple = time + .62; world.water.ripple(0, world.hero.position.z, time, .75); }
  meter(soft / Math.max(1, root.scrollHeight - innerHeight)); { const r = $('#letter').getBoundingClientRect(), on = letter.reading && r.top < 50 && r.bottom > 44; if (on !== frame.paper) root.classList.toggle('onpaper', frame.paper = on); } sound.scene(k, world.show !== 'world');
  hearts.step(real); pace(real); world.render(time);
}

function light() {
  if (litAt >= 0) return; litAt = time; pulse.at = Math.ceil(pulse.at) + .02; root.classList.add('lit'); sound.start(); sound.wake(); world.water.ripple(0, -1.2, time, 1); $('#bar').hidden = false; buzz([30, 90, 24]);
  hearts.burst(spot.x, spot.y, 40, 1.35);
}

async function begin() {
  if (!W.song) sound.prepare(); const bar = $('#load').style, steps = 5; let done = 0; const tick = () => bar.setProperty('--p', (++done / steps).toFixed(2));
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; scrollTo(0, 0);
  const fonts = Promise.all(['400 40px "Rozha One"', '400 20px "Gotu"', '400 30px "Hand"'].map((f) => document.fonts.load(f))).then(() => document.fonts.load('400 40px "Rozha One"', 'अ')).catch(() => {}).then(tick);
  const [moon, photo] = await Promise.all([image('assets/moon.jpg').then((i) => (tick(), i)), image(W.photo.src).catch(() => null).then((i) => (tick(), i))]); await fonts;
  const moonTex = flat(moon), photoTex = photo ? flat(cropPhoto(photo, W.photo)) : moonTex;
  world = new World(canvas, { moonTex, photoTex, phases: PHASES, names: [W.hero.one, W.hero.two] }); tick();
  world.hero.position.set(0, .02, -1.2); world.hero.scale.setScalar(.78);
  measure(); apply(track.gate, 0); follow(); await Promise.all([world.r.compileAsync(world.scene, world.cam), world.r.compileAsync(world.ring.scene, world.ring.cam)]).catch(() => {}); world.render(0); tick();
  last = performance.now(); requestAnimationFrame(frame); setTimeout(() => root.classList.add('ready'), 250);
}

$('#light').addEventListener('click', light);
$('#gate').addEventListener('touchmove', (e) => { if (!opened) e.preventDefault(); }, { passive: false });
$('#sound').addEventListener('click', (e) => { const on = sound.toggle(); e.currentTarget.setAttribute('aria-pressed', on); });
$('#again').addEventListener('click', () => { scrollTo(0, 0); location.reload(); });
document.addEventListener('visibilitychange', () => { sound.pause(document.hidden); if (document.hidden) release(); });
let rw = innerWidth, rh = innerHeight, rt; addEventListener('resize', () => { if (innerWidth === rw && Math.abs(innerHeight - rh) < 140) return; rw = innerWidth; rh = innerHeight; clearTimeout(rt); rt = setTimeout(measure, 120); });

begin().catch((err) => {            // no 3d on this device: show the words anyway
  console.warn('No 3D here, showing the plain page.', err); root.classList.add('flat', 'lit', 'open', 'named', 'told'); root.classList.remove('locked'); $('#photo').hidden = false; letter.open(); $$('.beat').forEach((b) => b.classList.add('on'));
  [...$('#nights').children].forEach((p, i) => p.before(el('p', 'date', dayLabel(W.month[i].night)))); $('#bar').hidden = true; tally(since); $('#answers').remove(); $('#said').hidden = false; $('#said').classList.add('on'); $('#thumb').textContent = W.heart.after; $('#likes').remove();
});
if (new URLSearchParams(location.search).has('debug')) window.night = { speed, pulse, turn, hearts, get world() { return world; }, get tops() { return tops; }, vp, track, snap(y) { scrollTo(0, y); soft = y; }, get soft() { return soft; }, set time(t) { time = t; }, get elapsed() { return litAt < 0 ? -1 : time - litAt; }, light };
