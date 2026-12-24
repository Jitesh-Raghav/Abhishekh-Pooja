import * as T from '../vendor/three.js';
import { World, seeded } from './world.js';
import { U } from './glsl.js';
import { Track, MOODS, blend, ease } from './timeline.js';
import { PHASES, phaseAt, moonTonight } from './moonmath.js';
import { channel } from './pond.js';
import { makeLetter } from './letter.js';
import { Sound } from './sound.js';

const W = window.WORDS, root = document.documentElement;
const $ = (s, o = document) => o.querySelector(s), $$ = (s, o = document) => [...o.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const step = (a, b, x) => ease((x - a) / (b - a));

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
  for (const s of $$('span', box)) { const t = s.textContent; s.textContent = ''; const seg = typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter().segment(t)].map((x) => x.segment) : [...t]; for (const c of seg) { const l = el('span', 'l', c); l.setAttribute('aria-hidden', 'true'); l.style.setProperty('--i', i++); s.append(l); } }
}
// nights of the month: each line shows while its night is near the top of the dial
const HOLDS = { 0: [.05, .205], 7: [.225, .405], 15: [.425, .605], 23: [.625, .795], 30: [.825, .985] };
W.month.forEach((m, i) => {
  const [a, b] = HOLDS[m.night] || [i / W.month.length, (i + 1) / W.month.length - .02], p = el('p', 'beat', m.text); p.dataset.a = a; p.dataset.b = b; $('#nights').append(p);
});
$('#photo').src = W.photo.src; $('#photo').alt = W.photo.alt;
const letter = makeLetter($('#letter'), W.letter, calm);

/* ───────────────────────── the set ───────────────────────── */
const canvas = $('#night'), stageHero = $('#hero .stage');
const TOTAL = W.river.promises.length;
const vp = { w: 1, h: 1, sh: 1 };
let world, track = new Track(), sound = new Sound(W.song), tops = {}, lit = 0, order = [], swept = false;

const image = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const flat = (canvasOrImage) => { const t = new T.CanvasTexture(canvasOrImage); t.colorSpace = T.NoColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; return t; };

/* crop the picture to the square the moon will show */
function cropPhoto(img, { focus = [.5, .5], zoom = 1 }) {
  const w = img.naturalWidth, h = img.naturalHeight, side = Math.min(w, h) / Math.max(1, zoom), c = document.createElement('canvas'), n = Math.min(1200, Math.round(side)); c.width = c.height = n;
  const x = clamp(focus[0] * w - side / 2, 0, w - side), y = clamp(focus[1] * h - side / 2, 0, h - side); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, x, y, side, side, 0, 0, n, n); return c;
}

function riverLamps(n) {
  const out = []; for (let i = 0; i < n; i++) { const t = i / Math.max(1, n - 1), z = 3.35 - 11.6 * Math.pow(t, 1.12); out.push({ x: Math.sin(i * 2.399 + .6) * channel(z) * .74, z, s: 1.0 + .14 * Math.sin(i * 5.1), pow: .85, vis: 0 }); }
  // nudge neighbours apart so no two lamps overlap
  for (let n = 0; n < 60; n++) for (const a of out) { for (const b of out) if (a !== b) { const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz) || .01; if (d < .74) { const f = (.74 - d) * .25 / d; a.x += dx * f; a.z += dz * f; b.x -= dx * f; b.z -= dz * f; } } const c = channel(a.z) * .80; a.x = clamp(a.x, -c, c); a.z = clamp(a.z, -8.6, 3.35); }
  return out;
}

/* ───────────────────────── measuring ───────────────────────── */
function measure() {
  vp.w = canvas.clientWidth; vp.h = canvas.clientHeight; vp.sh = stageHero.clientHeight;
  for (const s of ['hero', 'meaning', 'month', 'picture', 'post', 'river', 'end']) { const e = document.getElementById(s), r = e.getBoundingClientRect(); tops[s] = [r.top + scrollY, r.height]; }
  track.build(vp, (s, p) => tops[s][0] + p * (tops[s][1] - vp.sh)); letter.measure(vp.sh);
  world?.resize(vp.w, vp.h, dpr);
}
const local = (s, y) => (y - tops[s][0]) / Math.max(1, tops[s][1] - vp.sh);
let dpr = Math.min(devicePixelRatio || 1, 2);

/* ───────────────────────── state → picture ───────────────────────── */
const v = new T.Vector3(), look = new T.Vector3(), drift = { x: 0, y: 0, tx: 0, ty: 0 };
function apply(k, t) {
  const { cam } = world, q = calm ? 0 : 1;
  drift.x += (drift.tx - drift.x) * .04; drift.y += (drift.ty - drift.y) * .04;
  cam.position.set(k.cam[0] + (drift.x * .16 + Math.sin(t * .21) * .025) * q, k.cam[1] + (drift.y * -.05 + Math.sin(t * .33) * .012) * q, k.cam[2]); cam.fov = k.fov; cam.lookAt(look.set(...k.tgt)); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const phase = phaseAt(k.now), il = (1 - Math.cos(phase)) / 2, m = blend({ top: MOODS.none.top, mid: MOODS.none.mid, hor: MOODS.none.hor, haze: MOODS.none.haze, amb: MOODS.none.amb, mc: MOODS.none.mc }, k, 1 - k.lunar * (1 - Math.pow(il, .55)));
  U.uTop.value.set(...m.top); U.uMid.value.set(...m.mid); U.uHor.value.set(...m.hor); U.uHaze.value.set(...m.haze); U.uAmb.value.set(...m.amb); U.uMoonCol.value.set(...m.mc);
  U.uMoonPow.value = 1 + k.lunar * (il - 1);
  world.setMoon({ az: k.az, el: k.el, r: k.mr, phase }); world.moon.uni.uTint.value.set(...m.mc).lerp(v.set(1, .97, .90), .55); world.moon.halo.value = k.halo * (1 + k.lunar * (il - 1)); world.moon.uni.uPhoto.value = k.photo; world.moon.uni.uIn.value = k.mirror;
  world.stars.material.uniforms.uStar.value = k.star * (1 - .45 * il * k.lunar); world.sky.material.uniforms.uCloud.value = k.cloud * (1 - .55 * (1 - il) * k.lunar); world.shore.material.uniforms.uShore.value = k.shore; world.water.material.uniforms.uSpec.value = k.spec;
  world.altar.visible = k.altar > .01; if (world.altar.visible) { world.setAltar({ k: k.bloom, pour: k.pour, rise: k.rise, inner: k.inner }); world.rings.rotation.y = k.spin + Math.sin(t * .6) * .10;
    world.pour.uni.uCut.value = vp.w < vp.h ? heightAt(.318, world.hero.position.z) - world.pour.position.y : 99; }
  { const m = local('month', soft), sky = m > .04 && local('picture', soft) < .985; world.pads.visible = world.field.visible = !sky; } // the pond is out of frame here
  world.dial.visible = k.dial > .003; world.dial.uni.uIn.value = k.dial; world.dial.uni.uNow.value = k.now; world.garland.visible = k.garland > .003; world.garland.uni.uIn.value = k.garland;
  world.lanterns.visible = k.lanterns > .003; world.lanterns.on.value = k.lanterns; world.lanterns.hush.set(...k.hush); world.petals.visible = k.petals > .003; world.petals.on.value = k.petals * (calm ? .3 : 1);
  const L = world.lamps.list; if (Math.abs((L[0].vis ?? 0) - k.lamp) > .001) { L[0].vis = k.lamp; world.lamps.dirty = true; } L[0].lit = Math.min(L[0].lit, k.lamp);
  for (let i = 1; i < L.length; i++) { const vis = ease(clamp(k.river * 1.8 - (i / L.length) * .8)); if (Math.abs(vis - L[i].vis) > .001) { L[i].vis = vis; world.lamps.dirty = true; } }
}

/* world height that shows up at a given fraction down the screen, over a given z */
function heightAt(f, z) { v.set(0, 1 - 2 * f * vp.sh / vp.h, .5).unproject(world.cam).sub(world.cam.position); return world.cam.position.y + v.y / v.z * (z - world.cam.position.z); }

/* keep the ink letters exactly inside the moon */
function inkClip() {
  const c = v.copy(world.moon.uni.uC.value), e = world.cam.matrixWorldInverse; c.applyMatrix4(e); const depth = -c.z; c.applyMatrix4(world.cam.projectionMatrix);
  const s = stageHero.style; s.setProperty('--mx', ((c.x * .5 + .5) * vp.w).toFixed(1) + 'px'); s.setProperty('--my', ((.5 - c.y * .5) * vp.h).toFixed(1) + 'px'); s.setProperty('--mr', (world.moon.uni.uR.value / depth * vp.h / 2 / Math.tan(world.cam.fov * Math.PI / 360)).toFixed(1) + 'px');
}

/* ───────────────────────── text that follows the scroll ───────────────────────── */
const scenes = $$('.scene').map((s) => ({ id: s.id, beats: $$('.beat', s).map((e) => ({ e, a: +e.dataset.a, b: +e.dataset.b, on: null })) }));
const dateEl = $('#date'), nightBox = $('.night'); let shownDay = -1, faded = -1;
const START = new Date(W.engagedOn + 'T12:00:00'), dayLabel = (n) => new Date(START.getTime() + n * 864e5).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
function words(y, k) {
  for (const s of scenes) { const p = local(s.id, y); if (p < -.6 && s.off === 0) continue; if (p > 1.6 && s.off === 1) continue; s.off = p < -.6 ? 0 : p > 1.6 ? 1 : 2;
    for (const b of s.beats) { const on = p >= b.a && p < b.b ? 1 : p >= b.b ? 2 : 0; if (on !== b.on) { b.on = on; b.e.classList.toggle('on', on === 1); b.e.classList.toggle('past', on === 2); } } }
  const f = 1 - step(.30, .72, local('hero', y)); if (Math.abs(f - faded) > .004) { faded = f; stageHero.style.setProperty('--fade', f.toFixed(3)); }
  const pm = local('month', y); nightBox.style.setProperty('--show', (step(.0, .05, pm) * (1 - step(.965, 1, pm))).toFixed(3));
  const d = Math.round(k.now); if (d !== shownDay) { shownDay = d; dateEl.textContent = dayLabel(d); }
}

const moonPath = $('#moonlet path'); let shownMoon = -1;
function moonlet(f) { f = Math.round(clamp(f) * 100) / 100; if (f === shownMoon) return; shownMoon = f; const rx = Math.abs(1 - 2 * f) * 10; moonPath.setAttribute('d', f < .01 ? '' : `M0,-10A10,10 0 0,1 0,10A${rx.toFixed(2)},10 0 0,${f < .5 ? 0 : 1} 0,-10Z`); }

/* ───────────────────────── the river of promises ───────────────────────── */
const promiseEl = $('#promise'), countEl = $('#count'), water = $('#water');
function say(n) { promiseEl.textContent = W.river.promises[n]; promiseEl.classList.remove('pop'); void promiseEl.offsetWidth; promiseEl.classList.add('pop'); }
function count() { countEl.textContent = lit === TOTAL ? W.river.done : lit ? `${lit} of ${TOTAL}` : ''; $('#readall').hidden = lit < TOTAL; }
const all = $('#all'); for (const t of W.river.promises) $('#list').append(el('li', '', t));
$('#readall').addEventListener('click', () => { all.showModal(); all.scrollTop = 0; root.classList.add('reading'); });
$('#fold').addEventListener('click', () => all.close()); all.addEventListener('click', (e) => { if (e.target === all) all.close(); }); all.addEventListener('close', () => root.classList.remove('reading'));
function touchLamp(i, quiet) {
  const l = world.lamps.list[i]; if (!l) return; const n = order.indexOf(i);
  if (n >= 0) { if (!quiet) { say(n); sound.note(n); } return; }
  order.push(i); l.to = 1; const m = lit++; if (!quiet) { say(m); sound.note(m); $('#riverhint').style.opacity = 0; } world.water.ripple(l.x, l.z, U.uTime.value, .8); $(`#lampkeys button:nth-child(${i})`)?.setAttribute('aria-pressed', 'true'); count();
  if (lit === TOTAL && !quiet) setTimeout(() => sound.chord(), 500);
}
function lampAt(x, y, slack) {
  let best = 0, bd = 1e9; const L = world.lamps.list, foc = vp.h / 2 / Math.tan(world.cam.fov * Math.PI / 360), top = canvas.getBoundingClientRect().top;
  for (let i = 1; i < L.length; i++) { v.set(L[i].x, .10, L[i].z).applyMatrix4(world.cam.matrixWorldInverse); const depth = -v.z; if (depth < .1) continue; v.applyMatrix4(world.cam.projectionMatrix); const px = (v.x * .5 + .5) * vp.w, py = (.5 - v.y * .5) * vp.h + top, r = Math.max(slack, .30 * L[i].s * foc / depth), d = Math.hypot(px - x, (py - y) * 1.15); if (d < r && d / r < bd) { bd = d / r; best = i; } }
  return best;
}
const inRiver = () => { const p = local('river', soft); return p > -.12 && p < 1.05; };
let drag = null;
water.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, moved: false }; if (e.pointerType === 'mouse' && inRiver()) sweep(e, 20); });
water.addEventListener('pointermove', (e) => { if (!inRiver() || !world) return; if (e.pointerType !== 'mouse' && !drag) return; if (drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) drag.moved = true; for (const q of e.getCoalescedEvents?.() ?? [e]) sweep(q, 24); });
addEventListener('pointerup', (e) => { if (drag && !drag.moved && inRiver() && water.contains(e.target)) { const i = lampAt(e.clientX, e.clientY, 34); if (i) touchLamp(i); } drag = null; });
addEventListener('pointercancel', () => { drag = null; });
function sweep(e, slack) { const i = lampAt(e.clientX, e.clientY, slack); if (i && !order.includes(i)) touchLamp(i); }
for (let i = 1; i <= TOTAL; i++) { const b = el('button', '', `Light lamp ${i}`); b.type = 'button'; b.setAttribute('aria-pressed', 'false'); b.addEventListener('click', () => touchLamp(i)); b.addEventListener('focus', () => { const [t, h] = tops.river; if (!inRiver()) scrollTo(0, t + (h - vp.sh) * .3); }); $('#lampkeys').append(b); }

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
  world.resize(vp.w, vp.h, dpr);
}

/* ───────────────────────── running ───────────────────────── */
let soft = 0, last = 0, time = 0, litAt = -1, opened = false, nextRipple = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.min(.25, (now - last) / 1000 || .016), dt = Math.min(.05, real); last = now; time += dt;
  soft += (scrollY - soft) * (1 - Math.exp(-real * (calm ? 30 : 6.5))); if (Math.abs(scrollY - soft) < .3) soft = scrollY;
  let k = track.at(soft); const L = world.lamps.list;
  if (litAt < 0) { k = track.gate; L[0].to = 0; L[0].lit = .15 + .02 * Math.sin(time * 5) + .015 * Math.sin(time * 13); world.lamps.dirty = true; }
  else {
    const g = calm ? 9 : time - litAt; L[0].to = 1;
    if (g < 9) { const cam = step(.7, 6.2, g), rise = step(1.7, 7.4, g), n = blend(track.gate, k, cam); n.el = track.gate.el + (k.el - track.gate.el) * rise; n.az = k.az; n.mr = k.mr; n.shore = k.shore * step(1.4, 4.6, g); n.halo = k.halo * rise; n.spec = k.spec * rise; n.mirror = rise; for (const c of ['top', 'mid', 'hor', 'haze', 'amb', 'mc']) n[c] = blend({ c: track.gate[c] }, { c: k[c] }, step(1.2, 6.8, g)).c; k = n; }
    if (g > 3.6) root.classList.add('named'); if (g > 6.2) root.classList.add('told');
    if (g > 4.2 && !opened) { opened = true; root.classList.add('open'); root.classList.remove('locked'); }
  }
  apply(k, time); if (local('hero', soft) < 1.2) inkClip(); words(soft, k); letter.fold(soft, time);
  if (k.pour > .97 && k.pour < 1.9 && k.altar && time > nextRipple) { nextRipple = time + .62; world.water.ripple(0, world.hero.position.z, time, .75); }
  if (local('end', soft) > .02 && !swept) { swept = true; for (let i = 1; i <= TOTAL; i++) if (!order.includes(i)) setTimeout(() => touchLamp(i, true), i * 45); }
  moonlet(soft / Math.max(1, root.scrollHeight - innerHeight)); { const r = $('#letter').getBoundingClientRect(), on = letter.reading && r.top < 50 && r.bottom > 44; if (on !== frame.paper) root.classList.toggle('onpaper', frame.paper = on); } sound.scene(k, soft);
  world.lamps.update(dt); pace(real); world.render(time);
}

function light() {
  if (litAt >= 0) return; litAt = time; root.classList.add('lit'); sound.start(); sound.ignite(); world.water.ripple(0, world.lamps.list[0].z, time, 1); $('#bar').hidden = false; navigator.vibrate?.(18);
}

async function begin() {
  if (!W.song) sound.prepare(); const bar = $('#load').style, steps = 5; let done = 0; const tick = () => bar.setProperty('--p', (++done / steps).toFixed(2));
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; scrollTo(0, 0);
  const fonts = Promise.all(['400 40px "Rozha One"', '400 20px "Gotu"', '400 30px "Hand"'].map((f) => document.fonts.load(f))).then(() => document.fonts.load('400 40px "Rozha One"', 'अ')).catch(() => {}).then(tick);
  const [moon, photo] = await Promise.all([image('assets/moon.jpg').then((i) => (tick(), i)), image(W.photo.src).catch(() => null).then((i) => (tick(), i))]); await fonts;
  const moonTex = flat(moon), photoTex = photo ? flat(cropPhoto(photo, W.photo)) : moonTex;
  world = new World(canvas, { moonTex, photoTex, phases: PHASES, lamps: [{ x: 0, z: 1.9, s: 1.25, pow: 1.25, a: 0, vis: 1 }, ...riverLamps(TOTAL)] }); tick();
  world.hero.position.set(0, .02, -1.2); world.hero.scale.setScalar(.78);
  measure(); apply(track.gate, 0); await world.r.compileAsync(world.scene, world.cam).catch(() => {}); world.render(0); tick();
  // the button sits exactly on the lamp
  const p = v.set(0, .12, 1.9).project(world.cam); root.style.setProperty('--lx', ((p.x * .5 + .5) * vp.w).toFixed(0) + 'px'); root.style.setProperty('--ly', ((.5 - p.y * .5) * vp.h).toFixed(0) + 'px');
  last = performance.now(); requestAnimationFrame(frame); setTimeout(() => root.classList.add('ready'), 250);
}

$('#light').addEventListener('click', light);
$('#gate').addEventListener('touchmove', (e) => { if (!opened) e.preventDefault(); }, { passive: false });
$('#sound').addEventListener('click', (e) => { const on = sound.toggle(); e.currentTarget.setAttribute('aria-pressed', on); });
$('#again').addEventListener('click', () => { scrollTo(0, 0); location.reload(); });
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { drift.tx = e.clientX / innerWidth * 2 - 1; drift.ty = e.clientY / innerHeight * 2 - 1; } }, { passive: true });
document.addEventListener('visibilitychange', () => sound.pause(document.hidden));
let rw = innerWidth, rh = innerHeight, rt; addEventListener('resize', () => { if (innerWidth === rw && Math.abs(innerHeight - rh) < 140) return; rw = innerWidth; rh = innerHeight; clearTimeout(rt); rt = setTimeout(measure, 120); });

begin().catch((err) => {            // no 3d on this device: show the words anyway
  console.warn('No 3D here, showing the plain page.', err); root.classList.add('flat', 'lit', 'open', 'named', 'told'); root.classList.remove('locked'); $('#photo').hidden = false; letter.open(); $$('.beat').forEach((b) => b.classList.add('on'));
  [...$('#nights').children].forEach((p, i) => p.before(el('p', 'date', dayLabel(W.month[i].night)))); $('#water').append($('#all .paper')); $('#bar').hidden = true;
});
if (new URLSearchParams(location.search).has('debug')) window.night = { speed, get world() { return world; }, get tops() { return tops; }, vp, track, snap(y) { scrollTo(0, y); soft = y; }, get soft() { return soft; }, set time(t) { time = t; }, get elapsed() { return litAt < 0 ? -1 : time - litAt; }, light, get lit() { return lit; }, touchLamp };
