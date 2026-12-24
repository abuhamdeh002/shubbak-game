// The front page. First Sitti's room at evening: a stone window the visitor can take hold of, a boy on its sill, a key on the wall.
// Then through the window, over Jaffa, into the street of today, where the page itself is the first window of the level.

const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b), mix = (a, b, k) => a + (b - a) * k;
const soft = (k) => k * k * k * (k * (k * 6 - 15) + 10), out = (k) => 1 - (1 - k) ** 3;
const SILL = 92, MAN = 0.30 / 36;                             // the sill's half in world units; metres per unit: he is 30 cm tall here
const THREAD = [0.72, 0.12, 0.08];

/** Sitti's window: where it hangs, the hand that moves it, the walk through it. */
export class Room {
  constructor(root, way) {
    this.root = root; this.way = way; this.pin = root.querySelector(".pin"); this.room = root.querySelector(".room"); this.stones = root.querySelector(".sitti"); this.city = root.querySelector(".city");
    this.dx = this.dy = this.vx = this.vy = 0; this.walked = 0; this.measure(); this.#hand();
  }

  measure() {
    const W = this.W = innerWidth, H = this.H = this.pin.clientHeight, tall = this.tall = W / H < 0.85;
    this.m = tall ? Math.min(W / 2.1, Math.max((H - 330) / 2.22, 120)) : Math.min(Math.max(W / 5.0535, H / 2.8426), H / 2.55, W * 0.44 / 1.62);
    this.home = tall ? [W / 2, H - 0.3 * this.m] : [W * (this.way > 0 ? 0.7 : 0.3), H * 0.8];
    this.s = MAN * this.m;
    const side = this.way > 0 ? 1 : -1, far = tall ? this.home[0] - 24 : 1.5 * this.m;    // the key hangs on the side of the words
    this.key = -side * far / this.s; this.side = side;
    this.reach = tall ? [-W * 0.12, W * 0.12] : side > 0 ? [-W * 0.13, W * 0.98 - 0.8 * this.m - this.home[0]] : [-(this.home[0] - 0.8 * this.m - W * 0.02), W * 0.13];
    const st = this.room.style; st.setProperty("--m", this.m + "px"); st.setProperty("--kx", this.home[0] + this.key * this.s + "px"); st.setProperty("--ky", this.home[1] - 66 * this.s + "px");
    this.pic = this.#far();
  }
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
      let rx = this.rest ?? 0; if (!this.touched && t > 0) rx += 26 * -this.side * Math.exp(-(((t % 9) - 3.2) ** 2) * 6);      // it stirs, so a hand comes to try it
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

  /** His first place: the sill, and behind the wall the street as it was, on the same ground. */
  place(on) {
    const room = this;
    return this.spot = {
      root: this.pin,
      level(w, h) {
        room.measure(); const { s, side, key, tall } = room, far = w / s, wide = tall ? 118 : 140, left = side > 0 ? key + 13 : key - 13 - wide;
        return { s, at: [...room.home], way: -side, start: [side * 14, 0], route: [[side * 14, 0], [key + side * 9, 0]], door: null, rest: !room.woken, leap: 44, streets: [[-far, far], [-far, far]], bottom: 60,
          blocks: [[-SILL, 0, SILL * 2, 18, 1], [-far, 0, far * 2, 70, 6]], spots: { 1: [left, -96, wide, 128], 2: [left, -96, wide, 128] } };
      },
      view() {
        const { k, tx, ty } = room.at(), { s, x, y, home } = room, u = s * k;
        return { x: tx + (x - SILL * s) * k, y: ty + (y - 64 * s) * k, w: SILL * 2 * u, h: 76 * u, glass: true, rim: true, alpha: 1 - clamp((k - 1.25) / 0.7), cam: { s: u, at: [tx + home[0] * k, ty + home[1] * k] } };
      },
      scene(stage) {
        const b = stage.boy, has = room.has, nail = [key(), -66], hand = [b.x + b.face * 3, b.y - 2];
        function key() { return room.key; }
        if (!has && Math.abs(b.x - nail[0]) < 13 && stage.wins.some((v) => v.fade > 0.25 && nail[0] > v.x - 2 && nail[0] < v.x + v.w + 2)) { room.has = true; room.took = stage.world.clock; b.squash = 0.6; stage.lv.route = [[nail[0] + room.side * 9, 0], [room.side * 14, 0]]; b.via = 1; on("key"); }
        return { hung: has ? null : nail, ground: 0, far: 0, strokes: has ? (lens, seg) => rope([nail, [nail[0], -1.2], [mix(nail[0], b.x, 0.5), -1.2], [b.x - b.face * 7, -1.2], hand], seg) : null };
      },
      wake(stage) { room.woken = true; stage.lv.rest = false; },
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
