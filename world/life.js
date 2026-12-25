// Life in the scenery, as in the game's world/ambient.gd: people in the old streets of the past and the smoke of their
// taboon ovens, birds and olive leaves by day, fireflies at night. Everything is a function of the clock, so every
// window shows the same moment. seg(x0, y0, r0, x1, y1, r1, colour, alpha) draws one round-ended stroke.
const rng = (s) => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const between = (r, a, b) => a + (b - a) * r();
const there = (t, lo, hi, speed) => { const span = Math.max(hi - lo, 1), s = (t * speed) % (2 * span); return s < span ? [lo + s, 1] : [hi - (s - span), -1]; };
const SEPIA = [0.353, 0.239, 0.078], INK = [0.102, 0.11, 0.173], LEAF = [0.486, 0.541, 0.259];

/** streets: [[x0, x1], ...] where people walk (under the windows of the past); sky: [x0, x1] for birds and leaves. */
export function settle(seed, streets, sky) {
  const r = rng(seed), people = [], ovens = [], leaves = [], flies = [], birds = [];
  streets.forEach(([a, b], k) => {
    for (let i = 0; i < 5; i++) {
      const kind = ["woman", "man", "child", "woman", "man"][(i + k) % 5], x = between(r, a, b), half = between(r, 50, 120);
      people.push({ kind, lo: x - half, hi: x + half, speed: between(r, 9, 14) * (kind === "child" ? 1.7 : 1), at: between(r, 0, 400) });
    }
    for (let i = 0; i < 2; i++) ovens.push([between(r, a + 10, b - 10), between(r, 110, 150), between(r, 0, 9)]);
  });
  for (let i = 0; i < 6; i++) leaves.push([between(r, sky[0], sky[1]), between(r, 10, 17), between(r, 0, 6.3), between(r, 0, 40)]);
  for (let i = 0; i < 16; i++) flies.push([between(r, sky[0], sky[1]), between(r, 60, 170), between(r, 0, 6.3), between(r, 0, 6.3), between(r, 1.2, 2)]);
  for (let i = 0; i < 6; i++) birds.push([i * between(r, 14, 22), between(r, -14, 14), between(r, 0, 6.3)]);
  return { people, ovens, leaves, flies, birds, sky, seed };
}

export function live(all, lens, t, hz, seg) {
  if (lens === 2) {
    for (const [x0, up, a, g, s] of all.flies) {
      const x = x0 + Math.sin(a + t * 0.7) * 26, y = hz - up + Math.sin((a + t * 0.7) * 1.7) * 10, k = 0.5 + 0.5 * Math.sin(g + t * s);
      seg(x, y, 6, x, y, 6, [1, 0.86, 0.45], 0.07 * k); seg(x, y, 3.2, x, y, 3.2, [1, 0.88, 0.5], 0.2 * k); seg(x, y, 1.6, x, y, 1.6, [1, 0.94, 0.65], 0.5 + 0.5 * k);
    }
    return;
  }
  if (lens === 1) {
    for (const [x0, up, at] of all.ovens) for (let i = 0; i < 12; i++) {
      const life = 5.4, age = (t + at + i * life / 12) % life, k = age / life, r = (2.4 + (i * 7 % 5) * 0.2) * (1 + k * 2.2);
      const x = x0 + age * 3 + Math.sin(age * 0.9 + i) * 2, y = hz - up - age * 9; seg(x, y, r, x, y, r, SEPIA, 0.16 * (1 - k));
    }
    for (const p of all.people) {
      const [x, d] = there(t + p.at, p.lo, p.hi, p.speed), y = hz - 54, s = p.kind === "child" ? 0.75 : 1, sw = Math.sin((t + p.at) * p.speed * 0.55) * 2.2 * s, A = 0.62;
      const line = (a, b, c, e, w) => seg(x + a, y + b, w / 2, x + c, y + e, w / 2, SEPIA, A);
      line(-0.8, -6 * s, -0.8 + sw, 0, 1.1); line(0.8, -6 * s, 0.8 - sw, 0, 1.1);
      if (p.kind === "woman") { seg(x, y - 3.6, 2.3, x, y - 10.2, 1.3, SEPIA, A); seg(x, y - 12.6, 1.6, x, y - 12.6, 1.6, SEPIA, A); seg(x, y - 15.1, 1.4, x, y - 16.6, 1.1, SEPIA, A); }
      else if (p.kind === "man") { line(0, -6, 0, -11, 2.6); seg(x, y - 12.8, 1.7, x, y - 12.8, 1.7, SEPIA, A); seg(x - d * 0.8, y - 13.6, 0.8, x - d * 2, y - 11, 0.3, SEPIA, A); }
      else { line(0, -4.5, 0, -8.2, 2); line(0, -7.4, sw * 1.2, -5.2, 0.9); seg(x, y - 9.6, 1.4, x, y - 9.6, 1.4, SEPIA, A); }
    }
  }
  const [a, b] = all.sky, wide = b - a + 160, turn = wide / 47 + 14, n = Math.floor((t + 9) / turn), u = (t + 9) % turn, dir = n % 2 ? -1 : 1, up = 160 + n * 53 % 26;   // low over the roofs: higher up they cross the page's words, and look like dots on Arabic letters
  if (u < wide / 47) for (const [back, dy, ph] of all.birds) {
    const x = (dir > 0 ? a - 80 : b + 80) + dir * (u * 47 - back), y = hz - up + dy, w = 3.2 + Math.sin(ph + t * 9) * 2;
    seg(x, y, 0.5, x - 4, y - w, 0.5, INK, 0.55); seg(x, y, 0.5, x + 4, y - w, 0.5, INK, 0.55);
  }
  for (const [x0, vy, ph, at] of all.leaves) {
    const fall = 440 / vy, age = (t + at) % fall, x = x0 + age * 4 - Math.cos(ph + age * 1.3) * 10.8, y = hz - 480 + age * vy, r = ph + age * 0.8, c = Math.cos(r), s = Math.sin(r);
    seg(x - c * 2.4, y - s * 2.4, 0.2, x, y, 1.1, LEAF, 0.75); seg(x, y, 1.1, x + c * 2.4, y + s * 2.4, 0.2, LEAF, 0.75);
  }
}
