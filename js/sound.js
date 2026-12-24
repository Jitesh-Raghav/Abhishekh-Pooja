/* All the sound is made here, nothing is downloaded: a tanpura underneath, a santoor
   that wanders through one pentatonic scale, a temple bell, and a tune that thirty
   lamps play one note at a time. Set `song` in words.js to use a recording instead. */

const SA = 146.83, LEVEL = 1.3;                         // D3, overall loudness
const hz = (semi) => SA * Math.pow(2, semi / 12);
const SCALE = [0, 2, 4, 7, 9];                          // sa re ga pa dha
const step = (n) => SCALE[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5);

/* the lamps' tune, in scale steps: it climbs, turns round, and comes home */
const TUNE = [5, 7, 8, 7, 5, 4, 5, 7, 8, 9, 10, 9, 8, 7, 8, 10, 12, 11, 10, 8, 9, 10, 8, 7, 5, 7, 8, 7, 6, 5];
/* the santoor's phrases, [beat, scale step], over a slow twelve-beat round */
const PHRASES = [
  [[0, 7], [1.5, 8], [3, 10], [6, 9], [7.5, 8], [9, 7]],
  [[0, 5], [1.5, 7], [3, 8], [4.5, 7], [6, 5], [9, 4]],
  [[0, 10], [3, 9], [4.5, 8], [6, 9], [9, 7]],
  [[0, 8], [1.5, 7], [3, 6], [6, 7], [7.5, 8], [9, 6]],
  [[0, 12], [3, 10], [4.5, 9], [6, 10], [9, 8]],
];
/* the broken chord under each phrase, lowest string first */
const HANDS = [[0, 7, 12, 16], [-3, 4, 9, 12], [-8, 7, 12, 16], [-5, 2, 7, 14], [0, 7, 14, 16]];

/* one struck string (Karplus-Strong), as samples: a pair of wires a hair apart, so it shimmers */
function pluck(rate, f, secs, soft, decay) {
  const n = Math.floor(rate * secs), out = new Float32Array(n), S = Math.min(.38, .38 * Math.pow(200 / f, .8)); // S softens the string as it rings, less for high ones
  for (const [detune, level] of [[1.0004, 1], [.9995, .45]]) {
    const g = f * detune, whole = rate / g, N = Math.floor(whole - S - .3), d = whole - S - N, C = (1 - d) / (1 + d), line = new Float32Array(N), keep = Math.pow(.001, 1 / (g * decay));
    for (let h = 1; h <= 40 && h * g < rate * .4; h++) { const a = Math.sin(Math.PI * h * .14) / Math.pow(h, soft), w = 2 * Math.PI * h / whole; for (let i = 0; i < N; i++) line[i] += a * Math.sin(w * i); }
    let p = 0, prev = 0, ax = 0, ay = 0; for (let i = 0; i < n; i++) { const x = line[p], v = C * x + ax - C * ay; ax = x; ay = v; line[p] = keep * ((1 - S) * v + S * prev); prev = v; p = (p + 1) % N; out[i] += v * level; }
  }
  let e = 0; const i0 = Math.floor(rate * .03), i1 = Math.floor(rate * .33); for (let i = i0; i < i1; i++) e += out[i] * out[i]; const k = .24 / Math.sqrt(e / (i1 - i0)); // every string equally loud
  let s = 7919 + Math.round(f * 13); const fade = rate * .08;
  for (let i = 0; i < n; i++) { s = (s * 48271) % 2147483647; out[i] = (out[i] * k * Math.min(1, i / 50) + (s / 1073741823.5 - 1) * .10 * Math.exp(-i / (rate * .003))) * Math.min(1, (n - i) / fade); }
  return out;
}

/* a tanpura string: overtones that bloom one after another, high to low */
function drone(rate, f, secs) {
  const n = Math.floor(rate * secs), out = new Float32Array(n), P = 26;
  for (let h = 1; h <= P; h++) {
    if (f * h > rate * .42) break; const w = 2 * Math.PI * f * h * (1 + .00004 * h * h) / rate, c = 2 * Math.cos(w); let a = 0, b = Math.sin(-w + h);
    a = Math.sin(h); const at = 1.9 * Math.exp(-h / 9), base = 1 / Math.pow(h, 1.15); let g = 0;
    for (let i = 0; i < n; i++) {
      if ((i & 63) === 0) { const t = i / rate; g = base * (Math.exp(-t * (.30 + h * .030)) * .55 + .9 * Math.exp(-Math.pow((t - at) / (.55 + at * .5), 2))) * Math.min(1, t / .05); }
      out[i] += a * g; const nx = c * a - b; b = a; a = nx;
    }
  }
  let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i]));
  const fade = rate * .8; for (let i = 0; i < n; i++) out[i] *= (.9 / peak) * Math.min(1, (n - i) / fade);
  return out;
}

export class Sound {
  constructor(song) { this.song = song; this.on = true; this.started = false; this.round = 0; this.energy = .35; this.day = 0; this.bits = null; this.cut = 0; }

  /* the strings are worked out before the first touch, a little at a time */
  async prepare() {
    const rate = 32000, rest = () => new Promise((r) => setTimeout(r, 0)), strings = {}, drones = [];
    for (const s of [-17, -12, -5, 2]) { strings[s] = [pluck(rate, hz(s), 3.4, 1.7, 4.2), s]; await rest(); }
    for (const s of [7, 12, 16, 19, 24, 28, 33]) { strings[s] = [pluck(rate, hz(s), 3.2, 1.3, 4.0), s]; await rest(); }
    for (const s of [-5, 0, -12]) { drones.push(drone(rate, hz(s), 6.5)); await rest(); }
    this.bits = { rate, strings, drones };
  }

  start() {
    if (this.started) return; this.started = true;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older phones */ }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const ctx = this.ctx = new C(); ctx.resume?.();
    const master = this.master = ctx.createGain(); master.gain.value = this.on ? LEVEL : 0;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 5; lim.attack.value = .004; lim.release.value = .28; master.connect(lim).connect(ctx.destination);
    // a big soft room
    const len = ctx.sampleRate * 3.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const t = i / len; lp += ((Math.random() * 2 - 1) - lp) * (.55 - .45 * t); d[i] = lp * Math.pow(1 - t, 3.2) * Math.min(1, i / 600); } }
    const rev = ctx.createConvolver(); rev.buffer = ir; const wet = ctx.createGain(); wet.gain.value = .85; this.room = ctx.createGain(); this.room.connect(rev).connect(wet).connect(master);
    this.music = ctx.createBiquadFilter(); this.music.type = 'lowpass'; this.music.frequency.value = 7000; this.music.Q.value = .3; this.music.connect(master);
    this.low = ctx.createGain(); this.low.gain.value = 0; this.low.connect(master); const send = ctx.createGain(); send.gain.value = .35; this.low.connect(send).connect(this.room);
    if (this.song) { const a = this.audio = new Audio(this.song); a.loop = true; a.volume = 0; a.play().then(() => this.swell()).catch(() => { this.audio = null; this.strings(); }); } else this.strings();
  }
  swell() { const a = this.audio, up = () => { if (!a) return; a.volume = Math.min(.8, a.volume + .02); if (a.volume < .8) setTimeout(up, 60); }; up(); }
  strings() {
    const go = () => { if (!this.bits) { setTimeout(go, 120); return; } const { rate, strings, drones } = this.bits, ctx = this.ctx; const buf = (d) => { const b = ctx.createBuffer(1, d.length, rate); b.copyToChannel(d, 0); return b; };
      this.pl = Object.values(strings).map(([d, s]) => [buf(d), s]); this.dr = drones.map(buf); const t = ctx.currentTime; this.low.gain.setValueAtTime(0, t); this.low.gain.linearRampToValueAtTime(.30, t + 7); this.nextDrone = t + .2; this.nextRound = t + 6.2; this.dn = 0; this.timer = setInterval(() => this.plan(), 120); };
    go();
  }
  /* keep a second and a half of music queued up */
  plan() {
    const { ctx } = this; if (!ctx || ctx.state !== 'running') return; const now = ctx.currentTime, ahead = now + 1.5;
    if (this.nextDrone < now - 1) this.nextDrone = now + .05; if (this.nextRound < now - 1) this.nextRound = now + .1;
    while (this.nextDrone < ahead) { const i = [0, 1, 1, 2][this.dn++ % 4]; this.play(this.dr[i], this.nextDrone, 1, [.42, .34, .30][i], this.low, 0, [-.25, .2, 0][i]); this.nextDrone += 1.32; }
    while (this.nextRound < ahead) this.bar();
  }
  bar() {
    const B = .46, t0 = this.nextRound, r = this.round++, i = [0, 1, 0, 2, 3, 4, 2, 3][r % 8], e = this.energy, hand = HANDS[i];
    // left hand: slow broken chord
    const pat = e > .6 ? [0, 1.5, 3, 4.5, 6, 7.5, 9, 10.5] : [0, 3, 6, 9]; pat.forEach((b, k) => this.string(hand[k % 4] - (e > .6 && k % 4 === 0 && hand[0] === 0 ? 12 : 0), t0 + b * B + this.jit(), .15 + .10 * e, .5, -.2 + .12 * (k % 4)));
    // right hand: the phrase, resting on some rounds when the night is quiet
    if (e > .5 || r % 2 === 0) for (const [b, n] of PHRASES[i]) { const s = step(n), t = t0 + b * B + this.jit(); this.string(s, t, .26 + .12 * e, .75, .18); if (b % 3 === 0 && e > .3) this.string(s, t + .115, .08 + .05 * e, .8, .24); if (e > .8) this.string(s + 12, t + .02, .07, 1, .35); }
    this.nextRound += 12 * B;
  }
  jit() { return Math.random() * .014; }
  play(buf, t, rate, gain, out, send, pan = 0) {
    const { ctx } = this, s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g); let o = g;
    if (ctx.createStereoPanner && pan) { o = ctx.createStereoPanner(); o.pan.value = pan; g.connect(o); } o.connect(out); if (send) { const w = ctx.createGain(); w.gain.value = send; o.connect(w).connect(this.room); } s.start(Math.max(t, ctx.currentTime)); return g;
  }
  string(semi, t, gain, send, pan, out = this.music) { if (!this.pl) return; let best = this.pl[0]; for (const p of this.pl) if (Math.abs(p[1] - semi) < Math.abs(best[1] - semi)) best = p; this.play(best[0], t, Math.pow(2, (semi - best[1]) / 12), gain, out, send, pan); }

  /* struck metal: a few overtones that do not quite agree */
  bell(f, gain, t = this.ctx.currentTime, secs = 5, parts = [[.5, .30, 1.2], [1, 1, 1], [1.002, .5, .9], [2.01, .42, .62], [2.98, .24, .42], [4.17, .13, .28], [5.43, .07, .18]]) {
    const { ctx } = this, out = ctx.createGain(); out.gain.value = gain; out.connect(this.master); const w = ctx.createGain(); w.gain.value = .9; out.connect(w).connect(this.room);
    for (const [m, a, d] of parts) { if (f * m > 9000) continue; const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + .006); g.gain.exponentialRampToValueAtTime(.0004, t + secs * d); o.connect(g).connect(out); o.start(t); o.stop(t + secs * d + .05); }
  }
  pad(semis, gain, secs) {
    const { ctx } = this, t = ctx.currentTime, f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(1500, t + secs * .45); f.frequency.linearRampToValueAtTime(420, t + secs); f.Q.value = .4;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + secs * .35); g.gain.linearRampToValueAtTime(0, t + secs); f.connect(g).connect(this.master); const w = ctx.createGain(); w.gain.value = .9; g.connect(w).connect(this.room);
    for (const s of semis) for (const d of [-5, 4]) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = hz(s); o.detune.value = d; const a = ctx.createGain(); a.gain.value = 1 / semis.length; o.connect(a).connect(f); o.start(t); o.stop(t + secs + .1); }
  }

  /* the first flame: a breath of fire, then the bell, then the whole sky */
  ignite() {
    const { ctx } = this; if (!ctx) return; const t = ctx.currentTime + .02, n = ctx.createBufferSource(), len = ctx.sampleRate * 1.6, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; n.buffer = b;
    const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.Q.value = .8; f.frequency.setValueAtTime(420, t); f.frequency.exponentialRampToValueAtTime(1900, t + .16); f.frequency.exponentialRampToValueAtTime(260, t + 1.3); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.26, t + .06); g.gain.exponentialRampToValueAtTime(.001, t + 1.4); n.connect(f).connect(g).connect(this.master); g.connect(this.room); n.start(t);
    this.bell(hz(12), .20, t + .32, 9); this.bell(hz(24), .05, t + .34, 6); setTimeout(() => this.pad([-12, 0, 7, 12, 16], .20, 9), 1300);
  }
  note(n) { const { ctx } = this; if (!ctx || ctx.state !== 'running') return; const s = step(TUNE[n % TUNE.length]), t = ctx.currentTime + .01; this.bell(hz(s + 12), .085, t, 3.4); this.string(s, t, .26, .9, 0, this.master); }
  chord() { const { ctx } = this; if (!ctx || ctx.state !== 'running') return; const t = ctx.currentTime; [0, 7, 12, 16, 19, 24, 28].forEach((s, i) => this.bell(hz(s), .10, t + i * .11, 6)); this.pad([-12, 0, 7, 12, 16], .24, 8); }

  /* follow the story: how lively the santoor is, and one soft note for every day of the month */
  scene(k) {
    const { ctx } = this; if (!ctx) return; this.energy = k.lanterns > .4 ? 1 : k.photo > .5 ? .8 : k.river > .5 ? .62 : k.pour > .1 && k.altar > .5 ? .5 : .32;
    const day = Math.round(k.now); if (day !== this.day) { this.day = day; if (k.lunar > .5 && ctx.state === 'running' && ctx.currentTime > this.cut) { this.cut = ctx.currentTime + .05; const full = Math.abs(day - 15) / 15; this.string(step(Math.round(full * 9) + 1) , ctx.currentTime, .17, .9, (day / 30 - .5) * .8, this.master); } }
    const ph = k.photo > .55; if (ph && !this.sawPhoto) this.pad([0, 7, 12, 16, 21], .22, 8); this.sawPhoto = ph;
    const la = k.lanterns > .4; if (la && !this.sawSky) { this.pad([-12, 0, 7, 12, 16], .26, 10); this.bell(hz(12), .13, ctx.currentTime, 8); } this.sawSky = la;
  }
  apply() { const { ctx } = this; if (!ctx) return; const t = ctx.currentTime, g = this.master.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(this.on ? LEVEL : 0, t + .35); if (this.audio) this.on ? this.audio.play().catch(() => {}) : this.audio.pause(); }
  toggle() { this.on = !this.on; if (this.on) this.ctx?.resume?.(); this.apply(); return this.on; }
  pause(hidden) { const { ctx, audio } = this; if (!ctx) return; if (hidden) { ctx.suspend?.(); audio?.pause(); } else { ctx.resume?.(); if (this.on) audio?.play().catch(() => {}); } }
}
