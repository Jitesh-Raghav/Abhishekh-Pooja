/* The moon on each of the thirty-one nights, at 8 pm in India: its phase angle in
   degrees (0 = new, 180 = full). Worked out with the astronomy-engine library. */
export const PHASES = [179.8, 193.9, 207.9, 221.9, 235.5, 248.8, 261.8, 274.3, 286.6, 298.5, 310.2, 321.7, 333.0, 344.2, 355.3, 366.2, 377.1, 387.9, 398.6, 409.4, 420.3, 431.4, 442.7, 454.3, 466.3, 478.8, 491.9, 505.4, 519.3, 533.5, 540];

export const phaseAt = (night) => { const n = Math.max(0, Math.min(30, night)), i = Math.min(29, Math.floor(n)); return (PHASES[i] + (PHASES[i + 1] - PHASES[i]) * (n - i)) * Math.PI / 180; };

/* time of a full moon (Meeus, Astronomical Algorithms ch. 49, main terms) */
function fullMoon(k) {
  const T = k / 1236.85, r = Math.PI / 180, E = 1 - .002516 * T, s = (d) => Math.sin(d * r);
  const M = 2.5534 + 29.1053567 * k, m = 201.5643 + 385.81693528 * k + .0107582 * T * T, F = 160.7108 + 390.67050284 * k, O = 124.7746 - 1.56375588 * k;
  const jde = 2451550.09766 + 29.530588861 * k + .00015437 * T * T - .40614 * s(m) + .17302 * E * s(M) + .01614 * s(2 * m) + .01043 * s(2 * F) + .00734 * E * s(m - M) - .00515 * E * s(m + M) + .00209 * E * E * s(2 * M) - .00111 * s(m - 2 * F) - .00057 * s(m + 2 * F) + .00056 * E * s(2 * m + M) - .00042 * s(3 * m) + .00042 * E * s(M + 2 * F) + .00038 * E * s(M - 2 * F) - .00024 * E * s(2 * m - M) - .00017 * s(O);
  return new Date((jde - 2440587.5) * 864e5 - 70e3);
}
export function moonTonight(now = new Date()) {
  let k = Math.floor((now.getTime() / 864e5 + 2440587.5 - 2451550.09766) / 29.530588861) - 1 + .5, f;
  while ((f = fullMoon(k)).getTime() < now.getTime() - 22 * 36e5) k++;
  return { full: Math.abs(f - now) < 22 * 36e5, next: f };
}
