/* A letter folded in three with her name on the outside. It waits in place while it
   opens, then scrolls like any page. The folds are windows onto one real sheet, so a
   letter of any length works. */
export function makeLetter(box, W, calm) {
  const hold = box.parentElement, sheet = box.querySelector('.sheet');
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const lotus = (cls) => Object.assign(new Image(), { className: cls, src: 'assets/lotus.webp', alt: '', width: 480, height: 228, decoding: 'async' });
  sheet.append(lotus('crest'), make('p', 'to', W.to), ...W.body.map((t) => make('p', '', t)), make('p', 'from', W.from), make('p', 'by', W.sign));

  let F = 0, vh = 1, y0 = 0, dist = 1, flaps = null, shown = null, reading = false;
  const measure = (sh) => {
    vh = sh; flaps?.forEach((f) => f.el.remove()); flaps = null; shown = null; if (calm) return;
    const H = sheet.offsetHeight; F = Math.round(Math.min(H / 3, vh * .36)); sheet.style.setProperty('--fold', F + 'px');
    y0 = hold.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(box).top || 0); dist = Math.max(1, hold.offsetHeight - H);
    flaps = [0, 1, 2].map((i) => {
      const el = make('div', 'flap'), front = make('div', 'front'), copy = sheet.cloneNode(true), shade = make('div', 'shade');
      el.setAttribute('aria-hidden', 'true'); el.style.cssText = `top:${i * F}px;height:${F + .6}px;transform-origin:50% ${1.5 * F - i * F}px`;
      copy.style.cssText = `top:${-i * F}px;height:${H}px;--fold:${F}px`; front.append(copy, shade); el.append(front);
      if (i !== 1) { const back = make('div', 'back'); if (i === 0) back.append(make('p', 'outside', W.to.replace(/[,.\s]+$/, '')), Object.assign(new Image(), { className: 'seal', src: 'assets/seal.svg', alt: '', width: 200, height: 200 })); el.append(back); }
      return { el, shade };
    });
    box.append(flaps[1].el, flaps[2].el, flaps[0].el); // painted in this order: the name ends up on top
  };
  const show = (folded) => { if (folded === shown) return; shown = folded; for (const f of flaps) f.el.style.display = folded ? '' : 'none'; sheet.style.clipPath = folded ? `inset(${3 * F}px 0 0 0)` : ''; };
  const ease = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
  return {
    measure,
    get reading() { return reading || !flaps; },
    open() { flaps?.forEach((f) => f.el.remove()); flaps = null; sheet.style.clipPath = ''; },
    /* y: how far down the page we are, t: seconds */
    fold(y, t) {
      if (!flaps) return; const u = (y - y0) / dist; reading = u > .47; if (u < -2.2) return; if (u >= .9) { show(false); return; } show(true);
      const a = 1 - ease((u - .16) / .46), b = 1 - ease((u - .40) / .48), flat = 1 - ease((u + .10) / .34); // top fold, bottom fold, how loosely it floats
      const float = `perspective(2300px) translateY(${(Math.sin(t * .9) * 5 * flat).toFixed(2)}px) rotateX(${(16 * flat).toFixed(2)}deg) rotateZ(${((-3.2 + Math.sin(t * .7) * .8) * flat).toFixed(2)}deg) scale(${(1 - .06 * flat).toFixed(4)})`;
      const hinge = (at, deg) => `translateY(${at}px) rotateX(${deg.toFixed(2)}deg) translateY(${-at}px)`; // measured from the middle of the packet
      flaps[0].el.style.transform = `${float} ${hinge(-F / 2, -a * 179.4)}`; flaps[1].el.style.transform = float; flaps[2].el.style.transform = `${float} ${hinge(F / 2, b * 179.6)}`;
      flaps[0].shade.style.opacity = (.42 * Math.sin(a * Math.PI / 2)).toFixed(3); flaps[2].shade.style.opacity = (.42 * Math.sin(b * Math.PI / 2)).toFixed(3); flaps[1].shade.style.opacity = (.22 * Math.max(a, b)).toFixed(3);
    },
  };
}
