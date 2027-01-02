// The stage: one level, pinned to the visitor's screen. The page shows today. Every window they open, a real one of their
// browser or one on the page, is a hole onto that same level, at the place where the window lies.
import { NOW, PAST, ALL, TITLE, DOOR } from "./world.js?v=41a868b2";
import { Boy, owned } from "./boy.js?v=41a868b2";
import { settle } from "./life.js?v=41a868b2";

export const NAMES = ["now", "past", "night"];
const THEN = 2, DARK = 4;            // masks: solid only in the past, only at night
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
const ease = (k) => k * k * (3 - 2 * k);

/** The level for a screen of w x h css pixels. He starts on the left and the door is on the right; way -1 is its mirror. */
export function level(w, h, way) {
  const tall = w / h < 0.8, s = tall ? clamp(w / 300, 1, 2.2) : clamp(Math.min(w / 620, h / 340), 0.9, 2.8), half = w / s / 2, far = half + 500, end = Math.min(half - 72, 262);
  let l;
  if (tall) l = {   // a phone: over the bridge to the right, then back up over the night's stairs
    s, at: [w / 2, h * 0.84], start: [-half + 24, 0], door: [-half + 26, -232], route: [[88, 0], [27, -86], [-41, -134], [-half + 43, -182]],
    blocks: [[-far, 0, far - 66, 60, ALL], [-66, 0, 136, 18, THEN], [70, 0, far, 60, ALL], [2, -86, 50, 14, DARK], [-66, -134, 50, 14, DARK], [-far, -182, far - 84, 30, ALL]],
    spots: { 1: [-half + 6, -46, 158, 84], 2: [-76, -224, 146, 154] },
  };
  else l = {
    s, at: [w / 2, h * 0.74], start: [-half + 46, 0], door: [end, -185], route: [[66, 0], [121, -45], [185, -91], [end + 17, -135]],
    blocks: [[-far, 0, far - 170, 60, ALL], [-170, 0, 170, 18, THEN], [0, 0, 80, 60, ALL], [96, -45, 50, 16, DARK], [160, -91, 50, 16, DARK], [222, -135, far, 40, ALL]],
    spots: { 1: [-290, -84, 204, 126], 2: [88, -212, 214, 222] },
  };
  if (way < 0) {
    const m = ([x, y, W, ...r]) => [-x - W, y, W, ...r];
    l.blocks = l.blocks.map(m); l.start[0] *= -1; l.door[0] = -l.door[0] - DOOR[0]; l.route = l.route.map(([x, y]) => [-x, y]); l.spots = { 1: m(l.spots[1]), 2: m(l.spots[2]) };
  }
  return { ...l, way, tall, leap: 44, bottom: (h - l.at[1]) / s + 60 };
}

/**
 * A place: { root: the element he is in, level(w, h, way), and, when the page is not simply a hole as big as root:
 *   view(stage): { x, y, w, h } in css pixels on the page (or null), plus frame: draw it as a wooden window, glass: paint nothing but him, alpha,
 *   and s, at when this picture has a scale of its own }, scene(stage): more for the painter }
 */

/** Where a browser window's page begins on the screen, in the units of screenX. */
function corner(w, zoom) {
  if ("mozInnerScreenX" in w) return [w.mozInnerScreenX, w.mozInnerScreenY];
  const side = Math.max((w.outerWidth - w.innerWidth * zoom) / 2, 0);
  return [w.screenX + side, w.screenY + Math.max(w.outerHeight - w.innerHeight * zoom - side, 0)];
}

export class Stage {
  /** place: where he is first. words: { past, night } titles. say(event, detail). */
  constructor(world, place, { way = 1, words = {}, base = "", say = () => {}, cap = 2 } = {}) {
    Object.assign(this, { world, place, way, words, base, say, cap });
    this.wins = []; this.off = null; this.zoom = 1; this.near = 0; this.keys = new Set();
    this.boy = new Boy(this.#level(), world.sheet, (e, d) => this.#heard(e, d));
    const down = (e) => this.#calibrate(e, window);
    addEventListener("pointerdown", down, { capture: true, passive: true }); addEventListener("pointermove", down, { passive: true });
    addEventListener("pointerup", () => this.raise(), { passive: true });
    addEventListener("pagehide", () => this.close()); addEventListener("resize", () => this.#level());
    this.#listen(window);
  }

  /** The place has other measures now: he starts it again. */
  replace() { this.#level(true); }

  #level(fresh) {
    const w = innerWidth, h = innerHeight, old = this.lv;
    if (!fresh && old && old.w === w && Math.abs(old.h - h) < 120) return old;      // a phone's address bar comes and goes
    this.lv = Object.assign((this.place.level ?? level)(w, h, this.way), { w, h });
    const half = w / this.lv.s / 2, streets = this.lv.streets ?? [[this.lv.blocks[1][0], this.lv.blocks[1][0] + this.lv.blocks[1][2]], [-half, half]];
    this.life = settle(7, streets, [-half, half]);
    if (old && this.boy) {
      this.boy.enter(this.lv);
      for (const v of this.wins) {                                // the windows stay where they are on the screen
        if (v.el) { const k = old.s / this.lv.s; v.x = (old.at[0] + v.x * old.s - this.lv.at[0]) / this.lv.s; v.y = (old.at[1] + v.y * old.s - this.lv.at[1]) / this.lv.s; v.w *= k; v.h = (v.h - TITLE) * k + TITLE; this.#put(v); }
        v.home = undefined; v.moved = false; v.fade = 0;
        if (v.gift && this.lv.gift) { [v.x, v.y, v.w, v.h] = this.lv.gift; v.y -= TITLE; v.h += TITLE; this.#put(v); }      // it hangs in its gap, wherever that is now
      }
    }
    return this.lv;
  }

  /** The page has scrolled to another place. The windows that are open now look onto that one. */
  enter(place) { if (place === this.place) return; for (const v of this.wins.filter((o) => o.gift)) this.close(v); this.place = place; this.home = false; this.dawn = 0; this.near = 0; this.pulled = false; this.#level(true); for (const v of this.wins) if (v.el) { this.#cue(v); v.el.style.display = ""; place.root.append(v.el); const [x, y, w, h] = this.lv.spots[v.lens]; v.to = [x, y - TITLE, w, h + TITLE]; this.#put(v); } }

  // ---------------------------------------------------------------- windows

  /** Opens a window of the past or the night: a real one when the browser lets us, else one on the page. early: it was opened before we were here, so it has yet to find its place. */
  show(lens, real = true, early = null) {
    const old = this.wins.find((v) => v.lens === lens && !v.gift);
    if (old) { if (old.win) old.win.focus(); else this.#top(old); return old; }
    const v = (real && this.#real(lens, early)) || this.#paper(lens); v.early = !!early;
    this.wins.unshift(v); v.born = performance.now(); this.say("open", v);
    return v;
  }

  /** A window somebody else left open: it hangs where they left it, and nobody can move it. */
  hang(title) {
    const v = this.#paper(1, { title, spot: this.lv.gift }); v.gift = true; v.born = performance.now(); this.wins.push(v); return v;
  }

  #real(lens, early) {
    const { s, at, spots } = this.lv, [x, y, w, h] = spots[lens], [px, py] = this.#page(), z = this.zoom;
    const left = Math.round(px + (at[0] + x * s) * z - 8), top = Math.round(py + (at[1] + y * s) * z - 66);
    let win = early;
    try { win ??= window.open(`${this.base}${NAMES[lens]}.html`, "shubbak-" + NAMES[lens], `popup,width=${Math.round(w * s * z)},height=${Math.round(h * s * z)},left=${left},top=${top}`); } catch { /* blocked */ }
    if (!win) { this.blocked = true; this.say("blocked"); return null; }
    return { lens, win, x, y, w, h, spot: [left, top], hold: 0, fade: 0, seed: lens * 7 };
  }

  /** The same window, on the page: for phones, and for browsers that block real ones. */
  #paper(lens, { title = this.words[NAMES[lens]] ?? NAMES[lens], spot } = {}) {
    const el = document.createElement("div"), v = { lens, el, title, rtl: this.way < 0, bar: TITLE, frame: true, hold: 0, fade: 0, swing: 0, sv: 0, seed: lens * 7 };
    el.className = `hole hole-${NAMES[lens]}`; if (!this.pulled && !spot) this.#cue(v); if (!spot) el.tabIndex = 0; el.setAttribute("role", "group"); el.setAttribute("aria-label", title);
    [v.x, v.y, v.w, v.h] = spot ?? this.lv.spots[lens]; v.y -= TITLE; v.h += TITLE;
    if (spot) { el.classList.add("hung"); this.place.root.append(el); this.#put(v, el); return v; }
    el.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      el.setPointerCapture(e.pointerId); el.focus({ preventScroll: true }); this.#top(v); v.to = null; v.grab = [e.clientX, e.clientY, v.x, v.y]; el.classList.add("held"); e.preventDefault();
    });
    el.addEventListener("pointermove", (e) => {
      if (!v.grab) return;
      const { s, at, w, h } = this.lv, [cx, cy, x, y] = v.grab;
      v.x = clamp(x + (e.clientX - cx) / s, (30 - at[0]) / s - v.w + 20, (w - at[0]) / s - 40); v.y = clamp(y + (e.clientY - cy) / s, -at[1] / s + 4, (h - at[1]) / s - 40);
      this.#put(v); if (!v.moved && Math.hypot(v.x - x, v.y - y) > 8) { v.moved = true; this.#pulled(); this.say("move", v); }
    });
    for (const n of ["pointerup", "pointercancel"]) el.addEventListener(n, () => { v.grab = null; el.classList.remove("held"); });
    el.addEventListener("keydown", (e) => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!d) return;
      e.preventDefault(); e.stopPropagation(); v.to = null; v.x += d[0] * 10; v.y += d[1] * 10; this.#put(v); if (!v.moved) { v.moved = true; this.#pulled(); this.say("move", v); }
    });
    this.place.root.append(el); this.#put(v, el);
    return v;
  }
  #put(v, el = v.el) { const { s, at } = this.lv, r = this.place.root.getBoundingClientRect(); el.style.cssText = `width:${v.w * s}px;height:${v.h * s}px;--bar:${TITLE * s}px;transform:translate(${at[0] + v.x * s - r.left}px,${at[1] + v.y * s - r.top}px)`; }
  /** "Drag me" on the bar of the first window of a place, until somebody does. */
  #cue(v) { if (v.lens !== 1 || !this.words.drag || v.el.querySelector(".pull")) return; const b = document.createElement("b"); b.className = "pull"; b.textContent = this.words.drag; v.el.append(b); }
  #pulled() { this.pulled = true; for (const v of this.wins) v.el?.querySelector(".pull")?.remove(); }      // they know now
  #top(v) { this.wins = [v, ...this.wins.filter((o) => o !== v)]; this.wins.forEach((o, i) => { if (o.el) o.el.style.zIndex = 9 - i; }); }

  /** A click on the page brings the browser to the front; the open windows belong above it. */
  raise() { for (const v of [...this.wins].reverse()) if (v.win && !v.win.closed) try { v.win.focus(); } catch { /* it is gone */ } }

  close(v) { for (const o of v ? [v] : this.wins) { if (o.win) try { o.win.close(); } catch { /* it is gone */ } o.el?.remove(); } this.wins = v ? this.wins.filter((o) => o !== v) : []; }

  // the exact place of a page on the screen is only told by the pointer; between two pointers the frame's size says it well enough
  #calibrate(e, w) {
    if (!e.screenX && !e.screenY) return;
    const z = this.zoom, off = [e.screenX - e.clientX * z - w.screenX, e.screenY - e.clientY * z - w.screenY], c = corner(w, z), d = [c[0] - w.screenX, c[1] - w.screenY];
    if (Math.abs(off[0] - d[0]) > 700 || Math.abs(off[1] - d[1]) > 400) return;        // a browser that reports something else
    if (w === window) this.off = off; else { const v = this.wins.find((o) => o.win === w); if (v) v.off = off; }
  }
  #page() { return this.off ? [screenX + this.off[0], screenY + this.off[1]] : corner(window, this.zoom); }

  #listen(w) {
    const k = { ArrowLeft: "l", ArrowRight: "r", KeyA: "l", KeyD: "r", ArrowUp: "u", KeyW: "u", Space: "u" };
    const go = () => this.boy.steer((this.keys.has("r") ? 1 : 0) - (this.keys.has("l") ? 1 : 0), false);
    w.addEventListener("keydown", (e) => {
      const a = k[e.code];
      if (!a || !this.live || e.ctrlKey || e.metaKey || e.altKey || e.target?.closest?.("a,button,input,textarea,select,summary")) return;
      e.preventDefault(); if (e.repeat) return;
      if (a === "u") this.boy.steer((this.keys.has("r") ? 1 : 0) - (this.keys.has("l") ? 1 : 0), true); else { this.keys.add(a); go(); }
    });
    w.addEventListener("keyup", (e) => { const a = k[e.code]; if (a && this.keys.delete(a)) go(); });
    w.addEventListener("blur", () => { if (this.keys.size) { this.keys.clear(); go(); } });
  }

  // where a real window is now, in the level's own units
  #track(v, now) {
    const w = v.win;
    if (w.closed) return false;
    try {
      const c = w.document?.getElementById("hole");
      if (!c || !w.innerWidth) return true;
      if (!v.ctx || v.canvas !== c) {
        v.canvas = c; v.ctx = c.getContext("2d", { alpha: false }); this.#listen(w); w.document.title = this.words[NAMES[v.lens]] ?? NAMES[v.lens];
        w.addEventListener("focus", () => this.#top(v)); w.addEventListener("pointermove", (e) => this.#calibrate(e, w), { passive: true }); w.addEventListener("pointerdown", (e) => this.#calibrate(e, w), { passive: true });
        this.say("ready", v);
      }
      // some browsers open a tab, or a window as large as they like, or hide where it stands: ask once, else the window goes on the page
      if (!v.sized) {
        const { s } = this.lv, z = this.zoom, hides = w.outerHeight - w.innerHeight * z < 16, big = hides || w.innerWidth > v.w * s * 1.4 || w.innerHeight > v.h * s * 1.5;      // no frame at all: this browser does not tell where its windows stand
        if (!big && (!v.early || v.asked)) v.sized = true;
        else if (now - v.born > 900) { w.close(); this.say("blocked"); this.wins.splice(this.wins.indexOf(v), 1, this.#paper(v.lens)); return true; }
        else { if (!v.asked && now - v.born > 250) { v.asked = true; const [l, t] = v.spot; w.resizeTo(v.w * s * z + w.outerWidth - w.innerWidth * z, v.h * s * z + w.outerHeight - w.innerHeight * z); w.moveTo(l, t); } return true; }
      }
      const z = this.zoom, [px, py] = this.#page(), [x, y] = v.off ? [w.screenX + v.off[0], w.screenY + v.off[1]] : corner(w, z), { s, at } = this.lv;
      const nx = ((x - px) / z - at[0]) / s, ny = ((y - py) / z - at[1]) / s;
      if (v.home === undefined) v.home = [nx, ny];
      else if (!v.moved && Math.hypot(nx - v.home[0], ny - v.home[1]) > 8) { v.moved = true; this.say("move", v); }
      // a picture reaches the glass a frame later than the window itself: aim for where the hand will be
      const dt = Math.max(now - (v.read ?? now - 16), 1), [ox, oy] = v.raw ?? [nx, ny], still = nx === ox && ny === oy, k = Math.min(dt / 30, 1);
      v.go = still ? [0, 0] : [(v.go?.[0] ?? 0) * (1 - k) + (nx - ox) / dt * k, (v.go?.[1] ?? 0) * (1 - k) + (ny - oy) / dt * k];
      v.read = now; v.raw = [nx, ny]; v.speed = Math.hypot(...v.go) * 16; const lead = clamp(dt, 6, 20);
      v.x = nx + v.go[0] * lead; v.y = ny + v.go[1] * lead; v.w = w.innerWidth / s; v.h = w.innerHeight / s;
    } catch { return true; }                                    // not ours yet: it is still loading
    return true;
  }

  // ---------------------------------------------------------------- time

  #heard(e, d) { if (e === "home") { this.home = true; for (const v of this.wins) if (v.el) v.el.style.display = "none"; } this.say(e, d); }

  /** One moment: windows, then him, then the picture of every window. */
  tick(now) {
    if (now - this.then < 7.5) return;                          // more than 130 pictures a second only makes heat
    const dt = clamp((now - (this.then ?? now)) / 1000, 0, 0.1); this.#pace(now - (this.then ?? now)); this.then = now;
    const { world, lv, place } = this, { s, at } = lv, b0 = place.root.getBoundingClientRect(), own = place.view && (place.view(this) ?? { x: 0, y: -1e4, w: 0, h: 0 }), r = own ? { left: own.x, top: own.y, right: own.x + own.w, bottom: own.y + own.h } : b0;
    world.clock += dt; this.live = b0.bottom > innerHeight * 0.35 && b0.top < innerHeight * 0.65;
    for (const v of [...this.wins]) if (v.win && !this.#track(v, now)) { this.wins = this.wins.filter((o) => o !== v); this.say("close", v); }
    const cut = own?.frame ? (v) => v : (v, a, b) => clamp(v, a, b), page = { lens: NOW, x: (cut(r.left, 0, 1e5) - at[0]) / s, y: (cut(r.top, 0, 1e5) - at[1]) / s, w: 0, h: 0, bare: !own?.frame, frame: own?.frame, title: own?.title, rtl: this.way < 0, fade: own?.fade ?? 1, glass: own?.glass, rim: own?.rim, alpha: own?.alpha, cam: own?.cam };
    page.w = (cut(r.right, -1e5, innerWidth) - at[0]) / s - page.x; page.h = (cut(r.bottom, -1e5, innerHeight) - at[1]) / s - page.y;
    const wins = page.w > 0 && page.h > 0 ? [...this.wins, page] : [...this.wins];
    this.boy.pass(dt, wins.filter((v) => v === page || v.fade > 0.25).map((v) => ({ ...v, bar: 0 })));   // a new window counts once it is there to be seen; behind a wooden bar he walks on
    const b = this.boy, dx = lv.door ? Math.abs(b.x - lv.door[0] - DOOR[0] / 2) : 1e3, want = lv.door && Math.abs(b.y + 15 - lv.door[1] - DOOR[1]) < 60 ? clamp((170 - dx) / 120, 0, 1) : 0;
    if (this.home) this.dawn = this.world.calm ? 1 : Math.min(this.dawn + dt / 2.2, 1);
    this.near += (want - this.near) * (1 - Math.exp(-dt * 6));
    for (const v of this.wins) {
      const held = v.grab || (v.win && v.speed > 0.4) ? 1 : 0; v.hold += (held - v.hold) * (1 - Math.exp(-dt * 12)); if (v.ctx || v.el) v.fade = Math.min(v.fade + dt / 1.4, 1);
      if (v.to) { const k = 1 - Math.exp(-dt * 5), t = v.to; v.x += (t[0] - v.x) * k; v.y += (t[1] - v.y) * k; v.w += (t[2] - v.w) * k; v.h += (t[3] - v.h) * k; if (Math.abs(t[0] - v.x) + Math.abs(t[1] - v.y) + Math.abs(t[2] - v.w) + Math.abs(t[3] - v.h) < 0.2) { [v.x, v.y, v.w, v.h] = t; v.to = null; } this.#put(v); }      // it settles into its place
      if (v.el) { const vx = dt ? (v.x - (v.lx ?? v.x)) / dt : 0; v.lx = v.x; v.sv += ((clamp(-vx * 0.012, -7, 7) - v.swing) * 170 - v.sv * 20) * Math.min(dt, 0.033); v.swing = clamp(v.swing + v.sv * Math.min(dt, 0.033), -7, 7); }
    }
    this.scene = { blocks: lv.blocks, door: lv.door, doorOpen: ease(this.near), doorGlow: this.home ? 1.4 : 1, ground: 0, far: 0, boy: b.gone >= 1 ? null : b.look(), life: this.life, liveSky: this.liveSky, windows: wins.map((v) => ({ ...v, seen: v.seen ?? 1 })), ...place.scene?.(this) };
    if (this.dawn && lv.door) this.scene.windows.unshift(this.flood = this.#flood(page));
    this.#paint(page, wins);
  }

  /** He is home: one last window of the past opens out of the door, over the others, until its frame is past the page's edge and the whole village stands again. */
  #flood({ x, y, w, h }) {
    x -= 16; w += 32; y -= 64; h += 80;
    const [dx, dy] = this.lv.door, k = ease(this.dawn), l = dx + (x - dx) * k, t = dy + (y - dy) * k;
    return { lens: PAST, seen: 1, frame: true, title: this.words[NAMES[PAST]] ?? NAMES[PAST], rtl: this.way < 0, seed: 7, x: l, y: t, w: dx + DOOR[0] + (x + w - dx - DOOR[0]) * k - l, h: dy + DOOR[1] + (y + h - dy - DOOR[1]) * k - t };
  }

  // Too slow for this machine? Paint fewer pixels rather than fewer pictures.
  #pace(ms) {
    if (!ms || ms > 120) return;
    this.sum = (this.sum ?? 0) + ms; this.count = (this.count ?? 0) + 1;
    if (this.count < 45) return;
    const mean = this.sum / this.count; this.sum = this.count = 0;
    if (mean > 19 && this.sharp > 0.6) this.sharp = Math.max(this.sharp * 0.8, 0.6);
  }

  #paint(page) {
    const { world, scene, lv } = this, { s, at } = lv, c = world.canvas, dpr = this.sharp = Math.min(this.sharp ?? this.cap, devicePixelRatio || 1);
    const box = c.getBoundingClientRect(), W = Math.round(box.width * dpr), H = Math.round(box.height * dpr);
    world.size(W, H);
    // The real windows first: each is painted on the page's own canvas and copied over before the page itself is painted.
    // Where a copy is dear, a frame carries one: the window he is in or the one in the visitor's hand, then the one that waited longest.
    const real = this.wins.filter((v) => v.ctx), dear = (world.way?.ms[world.way.by] ?? 0) > 3, x = this.boy.x, y = this.boy.y;
    if (dear) real.sort((a, b) => b.due - a.due);
    for (const v of real) v.due = (v.due ?? 0) + (x > v.x - 12 && x < v.x + v.w + 12 && y > v.y - 20 && y < v.y + v.h + 20 ? 2 : 1) + (v.speed > 0.05 ? 2 : 0);
    for (const v of dear ? real.slice(0, 1) : real) {
      const w = v.win, d = Math.min(w.devicePixelRatio || 1, 2), cw = Math.round(w.innerWidth * d), ch = Math.round(w.innerHeight * d);
      if (!cw || !ch) continue;
      if (v.canvas.width !== cw || v.canvas.height !== ch) { v.canvas.width = cw; v.canvas.height = ch; }
      v.due = 0; world.paintInto(v.ctx, { ...v, bare: true }, scene, cw / v.w, cw, ch);
    }
    world.wipe();
    if (page.glass) { const m = page.cam ?? lv; world.look((box.left - m.at[0]) / m.s, (box.top - m.at[1]) / m.s, dpr * m.s, W, H); world.glass(page, scene, page.alpha); }
    world.look((box.left - at[0]) / s, (box.top - at[1]) / s, dpr * s, W, H);
    if (!page.glass && page.w > 0 && page.h > 0) { if (page.frame) world.shadow(page); world.draw(page, scene); }
    if (page.w > 0 && page.h > 0) for (const v of [...this.wins].reverse()) if (v.el) { world.shadow(v); world.draw(v, scene); }
    if (this.dawn && lv.door) { world.shadow(this.flood); world.draw(this.flood, scene); }
  }
}
