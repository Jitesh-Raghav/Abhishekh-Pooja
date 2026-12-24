/* Small paper hearts that fly from her fingertips: one flat canvas above everything,
   asleep unless something is in the air. */
const TINTS = [['#ff7a9d', '#d81e5b'], ['#ff9db5', '#f0537f'], ['#ffd0da', '#ff93ad'], ['#fff6f2', '#ffd3db'], ['#ff8a86', '#d63a5e']];
const TAU = Math.PI * 2;

/* a heart two units wide, for a 2d canvas */
export function heartShape(x) {
  x.beginPath(); x.moveTo(0, .92); x.bezierCurveTo(-.36, .62, -1, .26, -1, -.30); x.bezierCurveTo(-1, -.70, -.72, -.90, -.47, -.90); x.bezierCurveTo(-.23, -.90, -.07, -.76, 0, -.56);
  x.bezierCurveTo(.07, -.76, .23, -.90, .47, -.90); x.bezierCurveTo(.72, -.90, 1, -.70, 1, -.30); x.bezierCurveTo(1, .26, .36, .62, 0, .92); x.closePath();
}

export class Hearts {
  constructor(canvas, calm) { this.c = canvas; this.x = canvas.getContext('2d'); this.calm = calm; this.list = []; this.tints = TINTS.map((t) => this.paint(t)); this.blank = true; }
  paint([hi, lo]) {
    const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'); x.translate(48, 47); x.scale(43, 43);
    const g = x.createRadialGradient(-.35, -.45, .05, 0, 0, 1.25); g.addColorStop(0, hi); g.addColorStop(1, lo); heartShape(x); x.fillStyle = g; x.fill();
    x.save(); x.clip(); x.translate(-.50, -.50); x.rotate(-.6); x.scale(1, .55); x.beginPath(); x.arc(0, 0, .24, 0, TAU); x.fillStyle = 'rgb(255 255 255/.55)'; x.fill(); x.restore(); return c;
  }
  resize(w, h, dpr) { this.w = w; this.h = h; this.k = Math.min(dpr, 2); this.c.width = Math.round(w * this.k); this.c.height = Math.round(h * this.k); this.blank = true; }
  add(o) { if (this.list.length < 170) this.list.push({ t: 0, r: Math.random() * TAU, vr: (Math.random() - .5) * 3, q: Math.random() * TAU, i: Math.floor(Math.random() * this.tints.length), ...o }); }
  /* a handful thrown in the air */
  burst(x, y, n = 12, power = 1, wide = TAU, aim = -Math.PI / 2) {
    if (this.calm) n = Math.ceil(n / 4);
    for (let i = 0; i < n; i++) { const a = aim + (Math.random() - .5) * wide, v = (90 + Math.random() * 330) * power; this.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: 5 + Math.pow(Math.random(), 1.6) * 13 * Math.min(1.5, .7 + power * .4), life: .9 + Math.random() * 1.1 * Math.min(1.8, power + .2) }); }
  }
  /* one at a time, following a finger */
  trail(x, y) { if (!this.calm) this.add({ x: x + (Math.random() - .5) * 10, y: y + (Math.random() - .5) * 10, vx: (Math.random() - .5) * 26, vy: -16 - Math.random() * 30, s: 3.5 + Math.random() * 5, life: .7 + Math.random() * .5 }); }
  step(dt) {
    const { x, list, k } = this; if (!list.length) { if (!this.blank) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, this.c.width, this.c.height); this.blank = true; } return; }
    this.blank = false; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, this.c.width, this.c.height); const drag = Math.exp(-dt * 2.5);
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i]; p.t += dt; if (p.t >= p.life) { list[i] = list[list.length - 1]; list.pop(); continue; }
      p.vx *= drag; p.vy = p.vy * drag - 34 * dt; p.x += (p.vx + Math.sin(p.t * 5 + p.q) * 14) * dt; p.y += p.vy * dt; p.r += p.vr * dt * drag;
      const u = p.t / p.life, s = p.s * Math.min(1, p.t * 9) * (1 - .25 * u) * k / 43, a = Math.sin(p.r) * .5, c = Math.cos(a) * s, d = Math.sin(a) * s; x.globalAlpha = Math.min(1, (1 - u) * 2.6); x.setTransform(c, d, -d, c, p.x * k, p.y * k); x.drawImage(this.tints[p.i], -48, -48);
    }
    x.globalAlpha = 1;
  }
}
