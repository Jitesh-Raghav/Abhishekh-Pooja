/* The film that scrolling plays. Each key says where the camera is, where the moon
   sits on screen, and what the night is doing; everything in between is blended. */

const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const mood = (top, mid, hor, haze, amb, mc) => ({ top: hex(top), mid: hex(mid), hor: hex(hor), haze: hex(haze), amb, mc });

export const MOODS = {
  before: mood('#050829', '#0b1243', '#1a2766', '#253480', [.17, .19, .37], [.55, .6, .85]),
  dusk: mood('#141d63', '#3d4699', '#eb9a92', '#ffb08a', [.56, .52, .70], [1, .88, .74]),
  rose: mood('#171a5c', '#38398c', '#a86aa8', '#d98cae', [.60, .54, .72], [1, .90, .80]),
  full: mood('#101a5e', '#2a3a93', '#5a6cc4', '#6f82d4', [.44, .48, .74], [1, .96, .87]),
  none: mood('#04061f', '#0a1038', '#19214f', '#1d275c', [.20, .22, .42], [.5, .55, .75]),
  river: mood('#0b1148', '#1d2a78', '#6a549f', '#9a669c', [.40, .40, .64], [1, .93, .82]),
  sky: mood('#151a5e', '#3a3a92', '#c67fa8', '#f0a08c', [.56, .50, .70], [1, .90, .78]),
};

const BASE = {
  cam: [0, .95, 6.4], tgt: [0, 2.6, -4], fov: 50, moon: [.5, .286, .388], mood: 'dusk',
  star: .45, cloud: .8, shore: 1, halo: 1, lunar: 0, now: 0, lamp: 1, river: 0,
  altar: 1, bloom: .02, pour: 0, rise: 0, inner: 0, spin: 0,
  dial: 0, garland: 0, photo: 0, lanterns: 0, petals: 0, spec: 1, mirror: 1, hush: [0, 0, 1, 1],
};

/* before the lamp is lit */
export const gateKey = (P) => ({ ...BASE, cam: P ? [0, .72, 4.35] : [0, .66, 4.5], tgt: P ? [0, .34, 1.9] : [0, .40, 1.9], fov: P ? 50 : 40, moon: [.5, .93, .30], mood: 'before', star: 1, cloud: .25, shore: 0, halo: 0, spec: 0, mirror: 0 });

function script(P) {
  const k = [], add = (sec, p, o = {}) => { k.push({ sec, p, ...(k.length ? { ...k[k.length - 1], sec, p } : { ...BASE }), ...o }); };
  const at = (portrait, wide) => (P ? portrait : wide);

  add('hero', 0, { cam: at([0, .95, 6.4], [0, .90, 6.6]), tgt: at([0, 2.70, -4], [0, 2.05, -4]), fov: at(50, 40), moon: at([.5, .286, .388], [.5, .385, .30]) });
  add('hero', .5, { cam: at([0, .95, 6.0], [0, .90, 6.2]) });

  // the pour
  add('meaning', 0, { cam: at([0, .92, 2.35], [0, .92, 2.5]), tgt: at([0, .62, -1.2], [0, .74, -1.2]), fov: at(46, 38), moon: [.5, -.55, .34], mood: 'rose', star: .5, halo: .6, lamp: 0, spec: 0, mirror: 0 });
  add('meaning', .05);
  add('meaning', .22, { pour: 1, bloom: .10, inner: .15 });
  add('meaning', .46, { cam: at([0, 1.35, 2.25], [0, 1.25, 2.4]), tgt: at([0, .52, -1.2], [0, .62, -1.2]), bloom: .95, inner: .5 });
  add('meaning', .50, { pour: 1, bloom: 1.05 });
  add('meaning', .60, { pour: 2, bloom: 1.22 });
  add('meaning', .70, { cam: at([0, 1.95, 1.75], [0, 1.65, 1.95]), tgt: at([0, .62, -1.2], [0, .66, -1.2]), bloom: 1.5, rise: .75, inner: .65, spin: -.25 });
  add('meaning', .82, { rise: 1, spin: .22 });
  add('meaning', 1, { cam: at([0, 1.80, 1.95], [0, 1.55, 2.1]), tgt: at([0, .80, -1.2], [0, .80, -1.2]), spin: .55 });

  // thirty nights
  const sky = { cam: at([0, 1.2, 5.2], [0, 1.2, 5.2]), tgt: at([0, 5.25, -5], [0, 4.0, -5]), fov: at(48, 42), moon: at([.5, .305, .262], [.68, .47, .245]), mood: 'full', lunar: 1, star: 1, cloud: .55, altar: 0, inner: 0, rise: 0, bloom: 1, dial: 1, spec: 1, mirror: 1 };
  add('month', 0, { ...sky, dial: .0 });
  add('month', .05, { dial: 1 });
  add('month', .17); add('month', .25, { now: 7 });
  add('month', .36); add('month', .45, { now: 15 });
  add('month', .56); add('month', .65, { now: 23 });
  add('month', .75); add('month', .85, { now: 30 });
  add('month', 1);

  // the picture arrives in the moon
  add('picture', .02, { moon: at([.5, .36, .392], [.68, .46, .315]), dial: 0, garland: 0, petals: 0, cloud: .7 });
  add('picture', .30, { photo: 1, garland: 1, petals: .55, mood: 'rose', lunar: .35 });
  add('picture', 1, { petals: .9 });

  // reading by the water
  add('post', .10, { cam: at([0, 1.0, 5.6], [0, 1.0, 5.6]), tgt: at([0, 1.5, -4], [0, 1.5, -4]), fov: at(50, 42), moon: at([.5, -.40, .30], [.5, -.45, .22]), photo: 1, garland: 0, petals: .25, mood: 'river', lunar: 0, star: .7, mirror: 0, spec: .2 });
  add('post', .16, { photo: 0 });
  add('post', .92, { petals: 0, moon: at([.5, -.6, .30], [.5, -.6, .22]) });

  // the river of thirty lamps
  add('river', 0, { cam: at([0, 3.5, 7.1], [0, 2.9, 6.9]), tgt: at([0, -.15, -.6], [0, -.05, -1.0]), fov: at(50, 42), moon: [.5, -1.1, .3], mood: 'river', river: 1, halo: .5, spec: .5, star: .8 });
  add('river', 1);

  // and up
  add('end', .14, { cam: at([0, 1.5, 6.3], [0, 1.4, 6.4]), tgt: at([0, 4.3, -5], [0, 3.35, -5]), fov: at(50, 42), moon: at([.5, .215, .20], [.5, .20, .125]), mood: 'sky', halo: 1, spec: 1, mirror: 1, lanterns: 1, star: .7, cloud: .8, petals: .35, hush: at([1, -.06, .95, .30], [1, .02, .62, .30]) });
  add('end', .56);
  add('end', .74, { cam: at([0, 1.7, 6.0], [0, 1.6, 6.1]), tgt: at([0, 6.6, -5], [0, 5.0, -5]), moon: at([.5, .20, .235], [.5, .21, .150]), hush: at([1, -.07, 1, .44], [1, -.04, .55, .50]) });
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
