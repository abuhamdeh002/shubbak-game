// The front page. First Sitti's room at evening: a stone window the visitor can take hold of, and a row of stones that runs to its sill.
// A word is cut into each: "Every window is a way home." Two of them are gone, and he sits at the gap until a window of the past lies over it.
// Then through the window, over Jaffa, into the street of today, where the page itself is the first window of the level.

const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b), mix = (a, b, k) => a + (b - a) * k;
const soft = (k) => k * k * k * (k * (k * 6 - 15) + 10), out = (k) => 1 - (1 - k) ** 3;
const SILL = 92, MAN = 0.30 / 36;                             // the sill's half in world units; metres per unit: he is 30 cm tall here
const THREAD = [0.72, 0.12, 0.08];
export const TALL = 0.85;                                     // narrower than this: a phone, the row runs above the window

/** Sitti's window: where it hangs, the hand that moves it, the walk through it. */
export class Room {
  constructor(root, way, gift = null) {
    this.root = root; this.way = way; this.pin = root.querySelector(".pin"); this.room = root.querySelector(".room"); this.stones = root.querySelector(".sitti"); this.city = root.querySelector(".city"); this.stonesRow = root.querySelector(".way"); this.gift = gift;
    this.dx = this.dy = this.vx = this.vy = 0; this.walked = 0; this.measure(); this.#hand();
  }

  measure() {
    const W = this.W = innerWidth, H = this.H = this.pin.clientHeight, tall = this.tall = W / H < TALL;
    const y1 = 190 + W * 72 / 270;                             // the same sums are in home.css
    this.m = tall ? Math.min(W / 2.1, Math.max((H - 154 - y1 - W / 10) / 1.887, 90)) : Math.min(Math.max(W / 5.0535, H / 2.8426), H / 2.55, W * 0.44 / 1.62);
    this.home = tall ? [W / 2, H - 140] : [W * (this.way > 0 ? 0.7 : 0.3), H * 0.8];
    this.s = tall ? W / 270 : MAN * this.m; const side = this.side = this.way > 0 ? 1 : -1;
    this.reach = tall ? [-W * 0.12, W * 0.12] : side > 0 ? [-W * 0.13, W * 0.98 - 0.8 * this.m - this.home[0]] : [-(this.home[0] - 0.8 * this.m - W * 0.02), W * 0.13];
    const st = this.room.style; st.setProperty("--m", this.m + "px");
    this.pic = this.#far(); this.#row();
  }

  /** The row of stones, in the level's own units: where it lies, its two gaps, and every word, to be cut into the stones of the past as well. */
  #row() {
    const { s, W, tall, home } = this, { k, tx, ty } = this.at(), pin = this.pin.getBoundingClientRect(), el = this.stonesRow, px = (x) => (x - pin.left - tx) / k;
    const r = el.getBoundingClientRect(), top = (r.top - pin.top - ty) / k, at = this.base = tall ? [W / 2, top] : [...home], u = (x) => (px(x) - at[0]) / s;
    const span = (q) => { const b = el.querySelector(q).getBoundingClientRect(); return [u(b.left), u(b.right)]; }, look = getComputedStyle(el.firstElementChild), size = parseFloat(look.fontSize);
    const words = [...el.querySelectorAll(".st")].map((w) => { const t = document.createRange(); t.selectNodeContents(w.firstChild); const b = t.getBoundingClientRect(); return { text: w.textContent, x: u(b.left), w: b.width / k / s, lost: !!w.closest(".gone") }; });
    const last = span(".way > .st:last-child"); this.row = { l: u(r.left), r: u(r.right), h: r.height / k / s, gone: span(".gone"), gift: span(".gift"), last: (last[0] + last[1]) / 2, words, font: `${look.fontWeight} SIZEpx ${look.fontFamily}`, size: size / s };
    this.key = (this.row.gone[0] + this.row.gone[1]) / 2; this.cut = null;
  }

  /** The words of the row as a picture, for the stones of the past. */
  #carve(world) {
    if (this.cut) return this.cut;
    const { l, r, h, words, font, size } = this.row, q = Math.min(this.s * Math.min(devicePixelRatio || 1, 2), 2048 / (r - l)), c = document.createElement("canvas"), x = c.getContext("2d");
    c.width = Math.ceil((r - l) * q); c.height = Math.ceil(h * q); x.font = font.replace("SIZE", size * q); x.direction = this.side > 0 ? "ltr" : "rtl"; x.textAlign = "center";
    for (const w of words) {
      const m = x.measureText(w.text), y = (c.height + (m.fontBoundingBoxAscent ?? size * q * 0.9) - (m.fontBoundingBoxDescent ?? size * q * 0.3)) / 2, mid = (w.x + w.w / 2 - l) * q;
      x.fillStyle = "rgba(38,18,6,.9)"; for (const [dx, dy] of [[0, 1.3], [-0.7, 0.4], [0.7, 0.4], [0, -0.5]]) x.fillText(w.text, mid + dx * q, y + dy * q);
      x.fillStyle = w.lost ? "#FFF3D0" : "#E9CF98"; x.fillText(w.text, mid, y);
    }
    if (this.was) world.gl.deleteTexture(this.was);
    return this.cut = { rect: [l, 0, r - l, h], t: this.was = world.picture(c) };
  }

  /** Where the visitor's own window lay when it bore him, as two numbers from 1 to 99: all that a link has to carry. */
  note(v) { const [a, b] = this.row.gone, n = (g) => Math.round(50 + 49 * clamp(g, -1, 1)); return [n((v.x + v.w / 2 - this.key) / Math.max((v.w - b + a) / 2, 1)), n((v.y + v.h / 2 + 16) / 40)]; }
  get x() { return this.home[0] + this.dx; }
  get y() { return this.home[1] + this.dy; }

  #hand() {
    const el = this.stones;
    el.addEventListener("pointerdown", (e) => { if (e.button || this.walked > 0.1) return; el.setPointerCapture(e.pointerId); this.grab = [e.clientX - this.dx, e.clientY - this.dy]; el.classList.add("held"); this.touched = true; if (e.pointerType === "mouse") e.preventDefault(); });
    el.addEventListener("pointermove", (e) => {
      if (!this.grab) return;
      const [a, b] = this.reach, x = e.clientX - this.grab[0], y = e.clientY - this.grab[1], pull = (v) => Math.sign(v) * 90 * (1 - Math.exp(-Math.abs(v) / 90));
      this.to = [x < a ? a + pull(x - a) : x > b ? b + pull(x - b) : x, pull(y)];
    });
    for (const n of ["pointerup", "pointercancel"]) el.addEventListener(n, () => { this.grab = null; el.classList.remove("held"); });
    el.addEventListener("keydown", (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); this.touched = true; this.rest = clamp((this.rest ?? this.dx) + d * 40, ...this.reach); } });
  }

  /** Moves the window towards the hand, or to rest. Returns how far it went, in pixels. */
  tick(dt, t) {
    const from = [this.dx, this.dy];
    if (this.grab && this.to) { const k = 1 - Math.exp(-dt * 40); this.dx += (this.to[0] - this.dx) * k; this.dy += (this.to[1] - this.dy) * k; this.vx = this.vy = 0; this.rest = clamp(this.dx, ...this.reach); }
    else {
      let rx = this.rest ?? 0; if (!this.touched && t > 0) rx += 26 * (this.tall ? -this.side : this.side) * Math.exp(-(((t % 9) - 3.2) ** 2) * 6);      // it stirs, so a hand comes to try it
      for (let left = dt; left > 0; left -= 1 / 120) { const h = Math.min(left, 1 / 120); this.vx += ((rx - this.dx) * 90 - this.vx * 15) * h; this.vy += (-this.dy * 90 - this.vy * 15) * h; this.dx += this.vx * h; this.dy += this.vy * h; }
    }
    this.paint(); return [this.dx - from[0], this.dy - from[1]];
  }

  /** p: 0 in the room, 1 out over the city. */
  walk(p) { this.walked = p; }

  /** Where a point of the room is on the page now, and how large the room is. */
  at() { const { W, H, m, x, y, walked: p } = this, k = Math.exp(Math.log(Math.max(W / (m * 0.6), H / (m * 1.25))) * soft(p)), cx = x, cy = y - 0.86 * m, g = (k - 1) / (k - 1 + 0.9) || 0; return { k, tx: mix(cx, W / 2, g) - cx * k, ty: mix(cy, H / 2, g) - cy * k }; }

  paint() {
    const { k, tx, ty } = this.at(), p = this.walked, st = this.room.style, { W, H, m } = this;
    st.setProperty("--x", this.x.toFixed(2) + "px"); st.setProperty("--y", this.y.toFixed(2) + "px");
    st.transform = `translate(${tx.toFixed(2)}px,${ty.toFixed(2)}px) scale(${k.toFixed(4)})`; st.visibility = p >= 1 ? "hidden" : ""; st.filter = p > 0.3 ? `brightness(${1 - 0.7 * clamp((p - 0.3) / 0.6)})` : "";
    this.pic = this.#far(); if (this.lit) return;
    const { x, y: top, k: w } = this.pic, still = this.city.firstElementChild;
    still.style.width = w * 1600 + "px"; still.style.height = w * 900 + "px"; still.style.transform = `translate(${x.toFixed(2)}px,${top.toFixed(2)}px)`;
  }

  /** Jaffa behind the wall: where its picture (1600 x 900) lies on the page. It does not care where the window hangs. */
  #far() {
    const { W, H, m, home, walked } = this, c = soft(clamp(walked * 1.05)), k = mix(3.3 * m / 1600, Math.max(W / 1600, H / 900) * 1.02, c);
    return { k, x: mix(home[0], W / 2, c) - 800 * k, y: mix(home[1] - 0.74 * m, H / 2, c) - 450 * k };
  }

  /** The live city takes the still picture's place. mine: the window nearest to the middle; it comes on as we fly out. */
  bring({ city, cv }) {
    const far = (s) => Math.abs(s[0] - 800) + Math.abs(s[1] - 440);
    this.mine = city.slots.reduce((best, s, i) => (far(s) < far(city.slots[best]) ? i : best), 0); this.lit = city; this.lamp = 0; this.cv = cv;
  }

  /** Paints the city when it is due. */
  glow(t, dt) {
    const city = this.lit; if (!city || this.hidden || !city.due(t)) return;
    if (this.cv.parentNode !== this.city) { this.city.append(this.cv); this.cv.style.left = this.cv.style.width = ""; city.aim((s, i) => (i === this.mine ? this.lamp * 2 : 0)); }      // it was down at Relight
    this.lamp += (clamp((this.walked - 0.72) / 0.2) - this.lamp) * (1 - Math.exp(-dt * 5)); city.light(this.mine + 1, this.lamp * 2);
    const d = city.pace(t) * Math.min(2, devicePixelRatio || 1), w = Math.round(this.W * d), h = Math.round(this.H * d), { k, x, y } = this.pic;
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
    city.draw({ k: k * d, x: x * d, y: y * d }, t / 1000);
  }
  /** That one window's middle, on the page. */
  get lantern() { const [x, y] = this.lit?.slots[this.mine] ?? [800, 440], p = this.pic; return [p.x + x * p.k, p.y + y * p.k]; }

  /** His first place: the row of words and the sill; behind the wall the street as it was, on the same ground. */
  place(on) {
    const room = this;
    return this.spot = {
      root: this.pin,
      level(w, h) {
        room.measure(); const { s, side, tall, row, gift, base } = room, far = w / s, gap = row.gone, end = room.end = tall ? row.last : side * 14, wide = gap[1] - gap[0] + 44;
        const holes = room.mended ? [] : gift ? [row.gift, gap] : [gap], first = holes[0]; holes.sort((a, b) => a[0] - b[0]);
        const stones = []; let x = tall || side > 0 ? row.l : row.l - 26; for (const [a, b] of [...holes, [row.r + (tall || side < 0 ? 0 : 26), 0]]) { if (a - x > 1) stones.push([x, 0, a - x, 18, 1]); x = b; }
        const start = room.sat || !first ? end : side > 0 ? first[0] - 15 : first[1] + 15, own = tall ? [side > 0 ? row.l : row.r - wide, -68, wide, 104] : [side > 0 ? -60 - wide : 60, -190, wide, 104], other = row.gift[1] - row.gift[0] + 26;
        return { s, at: [...base], way: side, start: [start, 0], route: [[start, 0], [end, 0]], door: null, rest: room.sat || !room.woken, leap: 0, kerb: true, streets: [[-far, far], [-far, far]], bottom: 60,
          blocks: [[tall ? -1e5 : -SILL, 0, SILL * 2, 18, 1], [-far, 0, far * 2, 420, 6], ...stones], spots: { 1: own, 2: own },      // the first one is the sill: it goes where her window goes
          gift: gift && [(row.gift[0] + row.gift[1]) / 2 + gift[0] * 5 - other / 2, -56 + gift[1] * 5, other, 92] };
      },
      view() {
        const { k, tx, ty } = room.at(), { s, x, base, row, tall } = room, u = s * k, l = Math.min(base[0] + row.l * s, tall ? 1e5 : x - SILL * s), r = Math.max(base[0] + row.r * s, tall ? 0 : x + SILL * s);
        return { x: tx + l * k, y: ty + (base[1] - 64 * s) * k, w: (r - l) * k, h: 76 * u, glass: true, rim: true, alpha: 1 - clamp((k - 1.25) / 0.7), cam: { s: u, at: [tx + base[0] * k, ty + base[1] * k] } };
      },
      scene(stage) {
        const b = stage.boy, has = room.has, nail = [room.key, -66], hand = [b.x + b.face * 3, b.y - 2], over = stage.wins.find((v) => !v.gift && v.fade > 0.25 && nail[0] > v.x - 2 && nail[0] < v.x + v.w + 2);
        if (!has && Math.abs(b.x - nail[0]) < 13 && over) { room.has = true; b.squash = 0.6; on("key", room.note(over)); }
        if (!room.sat && Math.abs(b.x - room.end) < 7 && b.floor && !stage.lv.rest) { room.sat = true; stage.lv.rest = true; b.face = -room.side; on("sat"); }
        return { hung: has ? null : nail, ground: 0, far: 0, carved: room.#carve(stage.world), strokes: has ? (lens, seg) => rope([nail, [nail[0], -1.2], [mix(nail[0], b.x, 0.5), -1.2], [b.x - b.face * 7, -1.2], hand], seg) : null };
      },
      wake(stage) { room.woken = true; if (!room.sat) stage.lv.rest = false; },
      /** The lost stones are back in today's row as well. */
      mend(stage) { room.mended = true; const { gone, gift } = room.row; for (const [a, b] of [gone, gift]) stage.lv.blocks.push([a - 1, 0, b - a + 2, 18, 1]); },
    };
  }
}

/** The red thread through a row of points. */
export function rope(points, seg, wide = 0.85) { for (let i = 1; i < points.length; i++) { const [a, b] = [points[i - 1], points[i]]; seg(a[0], a[1], wide, b[0], b[1], wide, THREAD, 1); } }

/** The street of today: one small window of the city that grows until it is the whole page. state: { q: 0..1, title, from: [x, y] } */
export function street(root, state, level) {
  return { root, level, view() {
    const q = state.q, W = innerWidth, H = innerHeight, tall = W / H < 0.85, a = soft(clamp(q / 0.42)), g = soft(clamp((q - 0.36) / 0.64)), [fx, fy] = state.from ?? [W / 2, H / 2];
    const w = mix(mix(10, tall ? W * 0.74 : W * 0.4, a), W + 24, g), h = mix(mix(14, tall ? H * 0.36 : H * 0.5, a), H + 160, g);
    const up = root.getBoundingClientRect().top; if (up < -H) return null;             // the page scrolls on; the world behind it does not
    return { x: mix(fx, W / 2, a) - w / 2, y: mix(mix(fy, tall ? H * 0.72 : H * 0.6, a) - h / 2, -100, g) + up, w, h, frame: g < 1, title: state.title, fade: clamp(q / 0.2) };
  } };
}
