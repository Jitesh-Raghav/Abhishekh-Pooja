/* The film that scrolling plays. Each key says where the camera is, where the moon
   sits on screen, and what the night is doing; everything in between is blended. */

const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const mood = (top, mid, hor, haze, amb, mc) => ({ top: hex(top), mid: hex(mid), hor: hex(hor), haze: hex(haze), amb, mc });

export const MOODS = {
  before: mood('#100627', '#2a0f4c', '#652a6d', '#7d3a78', [.30, .19, .38], [1, .50, .66]),
  dusk: mood('#2b1a66', '#7a489c', '#ff9fa9', '#ffb7a6', [.66, .51, .69], [1, .90, .82]),
  rose: mood('#2a1660', '#6a3591', '#dd78a6', '#f29ab4', [.66, .51, .71], [1, .88, .84]),
  full: mood('#22185e', '#4f3493', '#ab66b8', '#c488c6', [.54, .46, .72], [1, .93, .88]),
  none: mood('#0a0520', '#160a38', '#32164e', '#3a1c58', [.24, .18, .40], [.6, .5, .7]),
  love: mood('#331158', '#8b2f7c', '#ff88a8', '#ffa4aa', [.70, .47, .64], [1, .60, .70]),
  river: mood('#1c0f4e', '#432474', '#ac5a98', '#cb7ca4', [.50, .40, .62], [1, .90, .84]),
  sky: mood('#2a1460', '#7a3a94', '#f68fae', '#ffae9e', [.64, .48, .68], [1, .88, .82]),
};

const BASE = {
  cam: [0, .95, 6.4], tgt: [0, 2.6, -4], fov: 50, moon: [.5, .286, .388], mood: 'dusk',
  star: .45, cloud: .8, shore: 1, halo: 1, lunar: 0, now: 0, heart: 0, beat: 0,
  altar: 1, bloom: .02, pour: 0, rise: 0, inner: 0, spin: 0,
  dial: 0, garland: 0, photo: 0, lanterns: 0, petals: 0, spec: 1, mirror: 1, hush: [0, 0, 1, 1],
};

/* before she touches it: a heart where the moon should be, low over the water */
export const gateKey = (P) => ({ ...BASE, cam: P ? [0, .95, 6.4] : [0, .90, 6.6], tgt: P ? [0, 2.0, -4] : [0, 2.05, -4], fov: P ? 50 : 40, moon: P ? [.5, .460, .232] : [.5, .508, .140], mood: 'before', star: 1, cloud: .45, shore: .12, halo: 1, spec: .8, heart: 1, beat: 1 });

function script(P) {
  const k = [], add = (sec, p, o = {}) => { k.push({ sec, p, ...(k.length ? { ...k[k.length - 1], sec, p } : { ...BASE }), ...o }); };
  const at = (portrait, wide) => (P ? portrait : wide);

  add('hero', 0, { cam: at([0, .95, 6.4], [0, .90, 6.6]), tgt: at([0, 2.70, -4], [0, 2.05, -4]), fov: at(50, 40), moon: at([.5, .286, .388], [.5, .385, .30]) });
  add('hero', .5, { cam: at([0, .95, 6.0], [0, .90, 6.2]) });

  // the pour
  add('meaning', 0, { cam: at([0, .92, 2.35], [0, .92, 2.5]), tgt: at([0, .62, -1.2], [0, .74, -1.2]), fov: at(46, 38), moon: [.5, -.55, .34], mood: 'rose', star: .5, halo: .6, spec: 0, mirror: 0 });
  add('meaning', .05);
  add('meaning', .22, { pour: 1, bloom: .10, inner: .15 });
  add('meaning', .46, { cam: at([0, 1.35, 2.25], [0, 1.25, 2.4]), tgt: at([0, .52, -1.2], [0, .62, -1.2]), bloom: .95, inner: .5 });
  add('meaning', .50, { pour: 1, bloom: 1.05 });
  add('meaning', .60, { pour: 2, bloom: 1.22 });
  add('meaning', .70, { cam: at([0, 1.95, 1.75], [0, 1.65, 1.95]), tgt: at([0, .62, -1.2], [0, .66, -1.2]), bloom: 1.5, rise: .75, inner: .65, spin: -.25 });
  add('meaning', .82, { rise: 1, spin: .22 });
  add('meaning', 1, { cam: at([0, 1.80, 1.95], [0, 1.55, 2.1]), tgt: at([0, .80, -1.2], [0, .80, -1.2]), spin: .55 });
  add('ring', .02);                                   // the ring scene covers this one; the sky gets ready behind it

  // thirty nights
  const sky = { cam: at([0, 1.2, 5.2], [0, 1.2, 5.2]), tgt: at([0, 5.25, -5], [0, 4.0, -5]), fov: at(48, 42), moon: at([.5, .305, .262], [.68, .47, .245]), mood: 'full', lunar: 1, star: 1, cloud: .55, halo: 1, altar: 0, inner: 0, rise: 0, bloom: 1, dial: 1, spec: 1, mirror: 1 };
  add('ring', .5, sky);
  add('month', .15); add('month', .24, { now: 7 });
  add('month', .35); add('month', .44, { now: 15 });
  add('month', .55); add('month', .64, { now: 23 });
  add('month', .74); add('month', .84, { now: 30 });
  add('month', .97);

  // the moon turns into what it was all along
  add('heart', .06, { dial: 0, moon: at([.5, .335, .30], [.69, .46, .27]), lunar: 0, mood: 'love', heart: 0, beat: 0, star: .7 });
  add('heart', .20, { heart: 1, beat: 1, moon: at([.5, .335, .335], [.69, .46, .30]) });
  add('heart', 1);

  // and their picture comes up inside it
  add('picture', .02, { moon: at([.5, .365, .345], [.68, .47, .295]), beat: .5 });
  add('picture', .30, { photo: 1, garland: 1, petals: .55, mood: 'rose', beat: .22 });
  add('picture', 1, { petals: .9 });

  // reading by the water
  add('post', .10, { cam: at([0, 1.0, 5.6], [0, 1.0, 5.6]), tgt: at([0, 1.5, -4], [0, 1.5, -4]), fov: at(50, 42), moon: at([.5, -.42, .30], [.5, -.47, .22]), garland: 0, petals: .25, mood: 'river', star: .7, mirror: 0, spec: .2, beat: 0 });
  add('post', .16, { photo: 0 });
  add('post', .92, { petals: 0, heart: 0, moon: at([.5, -.6, .30], [.5, -.6, .22]) });

  // the two rings again, and one question
  add('ask', 0, { cam: at([0, 1.62, 2.20], [0, 1.42, 2.35]), tgt: at([0, .66, -1.2], [0, .60, -1.2]), fov: at(48, 40), mood: 'love', altar: 1, bloom: 1.5, rise: 1, inner: .7, spin: -.5, star: .6, halo: .5, petals: .3, shore: 0 });
  add('ask', 1, { spin: .5 });

  // and up
  add('end', .14, { cam: at([0, 1.5, 6.3], [0, 1.4, 6.4]), tgt: at([0, 4.3, -5], [0, 3.35, -5]), fov: at(50, 42), moon: at([.5, .215, .20], [.5, .20, .125]), mood: 'sky', shore: 1, halo: 1, spec: 1, mirror: 1, lanterns: 1, star: .7, cloud: .8, petals: .45, hush: at([1, -.06, .95, .30], [1, .02, .62, .30]) });
  add('end', .52);
  add('end', .72, { cam: at([0, 1.7, 6.0], [0, 1.6, 6.1]), tgt: at([0, 6.6, -5], [0, 5.0, -5]), moon: at([.5, .185, .225], [.5, .180, .130]), hush: at([1, -.10, 1, .50], [1, -.06, .55, .54]) });
  add('end', 1);
  return k;
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/* turn "moon at 34% down the screen, 40% wide" into a direction in the sky */
function place(k, vp) {
  const f = norm(sub(k.tgt, k.cam)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), th = Math.tan(k.fov * Math.PI / 360);
  const nx = (k.moon[0] * 2 - 1) * th * vp.w / vp.h, ny = (1 - 2 * k.moon[1] * vp.sh / vp.h) * th;
  const d0 = [0, 1, 2].map((i) => f[i] + r[i] * nx + u[i] * ny), d = norm(d0), cos = d[0] * f[0] + d[1] * f[1] + d[2] * f[2];
  const px = k.moon[2] * (vp.w < vp.h ? Math.min(vp.w, vp.sh * .57) : Math.min(vp.sh, vp.w * .62)), foc = vp.h / 2 / th;
  return { ...k, ...MOODS[k.mood], az: Math.atan2(d[0], -d[2]), el: Math.asin(d[1]), mr: Math.atan(px * cos / foc) };
}

export function blend(a, b, t) {
  const o = {};
  for (const key in a) { const x = a[key], y = b[key]; o[key] = typeof x === 'number' ? x + (y - x) * t : Array.isArray(x) ? x.map((v, i) => v + (y[i] - v) * t) : (t < .5 ? x : y); }
  return o;
}
export const ease = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

export class Track {
  /* vp: {w,h,sh}; pos(sec,p) -> scrollY */
  build(vp, pos) { const P = vp.w < vp.h; this.gate = place(gateKey(P), vp); this.keys = script(P).map((k) => ({ y: pos(k.sec, k.p), s: place(k, vp) })); }
  at(y) {
    const k = this.keys; if (y <= k[0].y) return k[0].s; const n = k.length - 1; if (y >= k[n].y) return k[n].s;
    let i = 0; while (i < n - 1 && y > k[i + 1].y) i++;
    return blend(k[i].s, k[i + 1].s, ease((y - k[i].y) / Math.max(1, k[i + 1].y - k[i].y)));
  }
}
