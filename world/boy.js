// The rules of the game, ported from core/regions.gd, world/level.gd and world/hero.gd: the top window owns the spot,
// only what a window shows is solid, and while no window sees him his time stands still.
import { DOOR, HEM, shows } from "./world.js?v=41a868b2";

const SPEED = 230, ACCEL = 2600, AIR = 1500, G = 1500, JUMP = 560, COYOTE = 0.1, BUFFER = 0.12, HX = 8, HY = 15;
const STEP = 1 / 60;
const toward = (a, b, d) => (a < b ? Math.min(a + d, b) : Math.max(a - d, b));
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

/** Which piece of the world each window really controls. windows: top-most first, { x, y, w, h, lens, bar }. */
export function owned(windows) {
  const out = [], covered = [];
  for (const v of windows) {
    const top = v.bar ?? 0;                                   // a wooden bar on top is no hole
    let pieces = [[v.x, v.y + top, v.x + v.w, v.y + v.h]];
    const all = (pieces[0][2] - pieces[0][0]) * (pieces[0][3] - pieces[0][1]);
    for (const c of covered) pieces = pieces.flatMap((p) => minus(p, c));
    let seen = 0;
    for (const p of pieces) if (p[2] - p[0] > 0.5 && p[3] - p[1] > 0.5) { out.push({ r: p, lens: v.lens, of: v }); seen += (p[2] - p[0]) * (p[3] - p[1]); }
    v.seen = all > 0 ? clamp(seen / all, 0, 1) : 0;           // how much of it can be seen: its light on the others
    covered.push([v.x, v.y, v.x + v.w, v.y + v.h]);
  }
  return out;
}
function minus(r, c) {
  const x0 = Math.max(r[0], c[0]), y0 = Math.max(r[1], c[1]), x1 = Math.min(r[2], c[2]), y1 = Math.min(r[3], c[3]);
  if (x0 >= x1 || y0 >= y1) return [r];
  const out = [];
  if (y0 > r[1]) out.push([r[0], r[1], r[2], y0]);
  if (y1 < r[3]) out.push([r[0], y1, r[2], r[3]]);
  if (x0 > r[0]) out.push([r[0], y0, x0, y1]);
  if (x1 < r[2]) out.push([x1, y0, r[2], y1]);
  return out;
}

/** The pieces of the level that exist right now. */
export function solid(blocks, pieces) {
  const out = [];
  for (const b of blocks) for (const o of pieces) {
    if (!shows(o.lens, b[4])) continue;
    const x0 = Math.max(b[0], o.r[0]), y0 = Math.max(b[1], o.r[1]), x1 = Math.min(b[0] + b[2], o.r[2]), y1 = Math.min(b[1] + b[3], o.r[3]);
    if (x1 - x0 > 0.5 && y1 - y0 > 0.5) out.push([x0, y0, x1, y1, y0 > b[1] + 0.5]);   // last: its top edge is cut by a window, not a floor to aim for
  }
  return out;
}

const at = (pieces, x, y) => pieces.find((o) => x >= o.r[0] && x < o.r[2] && y >= o.r[1] && y < o.r[3]);

export class Boy {
  /** level: { blocks, start: [x, y feet], route: [[x, y feet], ...], door: [x, y], way: 1 or -1, leap }. on(event): "seen", "unseen", "land", "jump", "step", "fell", "home", "wait". */
  constructor(level, sheet, on = () => {}) { this.sheet = sheet; this.on = on; this.enter(level); }

  enter(level) {
    this.level = level; this.x = level.start[0]; this.y = level.start[1] - HY; this.vx = this.vy = 0;
    this.face = level.way; this.seen = true; this.floor = true; this.coyote = this.buf = this.fall = this.stepT = 0;
    this.squash = 0.35; this.sv = 0; this.pause = 0; this.shadow = 1; this.gone = 0; this.flying = -1; this.slide = 0;
    this.anim = level.rest ? "sit" : "idle"; this.t = 0; this.idle = 0; this.landT = this.turnT = 0; this.faced = this.face; this.done = this.waiting = false;
    this.safe = [this.x, this.y]; this.left = 0; this.px = this.x; this.py = this.y; this.hands = 0; this.via = 0; this.key = { x: 0, jump: false }; this.travel = 0;
  }

  /** The ground under him is carried somewhere, and he with it. */
  carry(dx, dy) { this.x += dx; this.px += dx; this.y += dy; this.py += dy; this.safe[0] += dx; this.safe[1] += dy; }

  /** Lets time pass. windows: as in owned(). Returns true while anything moves. */
  pass(dt, windows) {
    this.left = Math.min(this.left + dt, 0.1);
    const pieces = owned(windows), parts = solid(this.level.blocks, pieces);
    this.pieces = pieces; this.parts = parts;
    this.#unstick(parts);
    while (this.left >= STEP) { this.px = this.x; this.py = this.y; this.#step(pieces, parts); this.left -= STEP; }
    this.#draw(dt);
  }

  /** What the picture needs, drawn between two steps so 120 and 144 Hz screens stay smooth. */
  look() {
    const k = this.seen ? this.left / STEP : 1;
    return { x: this.px + (this.x - this.px) * k, y: this.py + (this.y - this.py) * k, face: this.face, anim: this.anim, frame: this.frame, squash: this.squash,
      pause: this.pause, shadow: this.shadow, gone: this.gone, light: this.flying >= 0, slide: this.slide };
  }

  // a floor that comes up through him lifts him; a wall pushes him out (level.gd _unstick)
  #unstick(parts) {
    for (let i = 0; i < 6; i++) {
      const p = parts.find((r) => this.x + HX > r[0] + 0.1 && this.x - HX < r[2] - 0.1 && this.y + HY > r[1] + 0.1 && this.y - HY < r[3] - 0.1);
      if (!p) return;
      const up = this.y + HY - p[1];
      if (up <= 26) this.y -= up;
      else { const l = this.x + HX - p[0], r = p[2] - this.x + HX; this.x += l < r ? -l - 0.5 : r + 0.5; }
      this.px = this.x; this.py = this.y;
    }
  }

  #step(pieces, parts) {
    if (this.flying >= 0) { this.flying = Math.min(this.flying + STEP / 0.9, 1); if (this.flying === 1 && !this.done) { this.done = true; this.on("home"); } return; }
    const here = at(pieces, this.x, this.y);
    if (here) this.last = here.r;
    else if (this.seen && !this.floor && this.vy > 40 && this.last && this.y >= this.last[3] - 2) return this.#fell();
    if (!!here !== this.seen) { this.seen = !!here; this.on(this.seen ? "seen" : "unseen"); }
    if (!this.seen) return;
    const { x: move, jump } = this.hands > 0 ? this.#hands(parts) : this.#mind(pieces, parts);
    if (this.hands > 0 && (this.hands = Math.max(this.hands - STEP, 0)) === 0) this.lost = true;
    if (this.lost && this.floor) { this.lost = false; this.#lost(); }
    this.buf = jump ? BUFFER : this.buf - STEP;
    this.coyote = this.floor ? COYOTE : this.coyote - STEP;
    if (!this.floor) { this.vy = Math.min(this.vy + G * STEP, 1400); this.fall = Math.max(this.fall, this.vy); }
    this.vx = toward(this.vx, move * SPEED, (this.floor ? ACCEL : AIR) * STEP);
    if (this.buf > 0 && this.coyote > 0) { this.vy = -JUMP; this.buf = this.coyote = 0; this.squash = 0.28; this.sv = 0; this.floor = false; this.on("jump"); }
    if (Math.abs(move) > 0.1) this.face = Math.sign(move);
    const was = this.floor;
    this.#slide(parts, this.vx * STEP, this.vy * STEP);
    if (this.floor && !was) {
      if (this.fall >= 120) { const hard = clamp(this.fall / 900, 0, 1); this.squash = -(0.12 + 0.26 * hard); this.sv = 0; this.landT = 0.13; this.on("land", hard); }
      this.fall = 0; this.stepT = 0;
    }
    if (this.floor) {
      this.safeT = Math.abs(this.vx) < 60 || !this.safeT ? (this.safeT ?? 0) + STEP : this.safeT;
      const under = this.level.blocks.find((b) => b[4] === 7 && this.x > b[0] + 14 && this.x < b[0] + b[2] - 14 && Math.abs(this.y + HY - b[1]) < 2);
      if (under) this.safe = [this.x, this.y];                // solid in every time: a fall puts him back here
      if (Math.abs(this.vx) > 40 && (this.stepT += STEP) > 0.21) { this.stepT = 0; this.on("step"); }
    }
    this.sv += (-this.squash * 520 - this.sv * 22) * STEP; this.squash = clamp(this.squash + this.sv * STEP, -0.45, 0.45);
    const d = this.level.door;
    if (d && this.x + HX > d[0] + 2 && this.x - HX < d[0] + DOOR[0] - 2 && this.y + HY > d[1] + 2 && this.y - HY < d[1] + DOOR[1] - 2) { this.flying = 0; this.fromX = this.x; this.vx = this.vy = 0; this.on("door"); }
    if (this.y > (this.level.bottom ?? 4000)) this.#fell();
  }

  #fell() {
    this.on("fell");
    [this.x, this.y] = this.safe; this.px = this.x; this.py = this.y; this.vx = this.vy = 0; this.floor = true; this.seen = true; this.last = null; this.fall = 0; this.squash = 0.35; this.sv = 0; this.idle = 0; this.target = null; this.#lost();
  }

  #slide(parts, dx, dy) {
    const E = 0.01;
    let nx = this.x + dx;
    for (const r of parts) if (this.y + HY > r[1] + E && this.y - HY < r[3] - E) {
      if (dx > 0 && this.x + HX <= r[0] + E && nx + HX > r[0]) { nx = r[0] - HX; this.vx = 0; }
      if (dx < 0 && this.x - HX >= r[2] - E && nx - HX < r[2]) { nx = r[2] + HX; this.vx = 0; }
    }
    this.travel += Math.abs(nx - this.x); this.x = nx;
    let ny = this.y + dy, floor = false;
    const snap = this.floor && this.vy >= 0 ? 4 : 0;          // he keeps his feet on small dips
    for (const r of parts) if (this.x + HX > r[0] + E && this.x - HX < r[2] - E) {
      if (dy >= 0 && this.y + HY <= r[1] + E && ny + HY + snap >= r[1]) { ny = r[1] - HY; floor = true; }
      if (dy < 0 && this.y - HY >= r[3] - E && ny - HY < r[3]) { ny = r[3] + HY; this.vy = 0; }
    }
    if (floor) this.vy = 0;
    this.y = ny; this.floor = floor;
  }

  #hands(parts) {
    const j = this.key.jump, x = this.key.x; this.key.jump = false; if (!this.level.kerb) return { x, jump: j };
    const room = x && this.floor ? this.#room(parts, x) : 99;      // before her window nobody can run him off an edge, or jump him out of the picture
    return { x: room > 26 ? x : room > 7 ? x * clamp(room / 26, 0.3, 1) * 0.8 : 0, jump: false };
  }
  /** How far the floor under him goes on, that way. */
  #room(parts, way) {
    const feet = this.y + HY, under = parts.filter((r) => this.x + HX > r[0] && this.x - HX < r[2] && Math.abs(r[1] - feet) < 1.5);
    let edge = way > 0 ? Math.max(...under.map((r) => r[2])) : Math.min(...under.map((r) => r[0]));
    for (let again = true; again;) { again = false; for (const r of parts) if (Math.abs(r[1] - feet) < 1.5 && (way > 0 ? r[0] <= edge + 1 && r[2] > edge + 1 : r[2] >= edge - 1 && r[0] < edge - 1)) { edge = way > 0 ? r[2] : r[0]; again = true; } }
    return (edge - this.x) * way;
  }
  /** The visitor's own keys: they lead for a while, then he finds his way again. */
  steer(x, jump) { this.key.x = x; if (jump) this.key.jump = true; this.hands = x ? 1e9 : 1.6; this.target = null; if (x) this.on("steer"); }

  /**
   * He knows the way home; he only needs ground. level.route: the places he goes to, one after the other, [x, y of his feet].
   * On the same floor he walks, stops at an edge, and hops a small gap when he can see the other side. To another height he
   * jumps only when a window has made that place real; until then he waits below it.
   */
  #mind(pieces, parts) {
    if (this.level.rest) return { x: 0, jump: false };          // nobody has called him yet
    const L = this.level, R = L.route, feet = this.y + HY, there = (x, y) => parts.find((r) => !r[4] && Math.abs(r[1] - y) < 2 && x > r[0] - 1 && x < r[2] + 1);
    if (!this.floor) {                                        // in the air: come down on the spot he picked
      if (!this.target) return { x: 0, jump: false };
      const [tx, ty] = this.target, dh = ty - HY - this.y, left = Math.max((-this.vy + Math.sqrt(Math.max(this.vy * this.vy + 2 * G * dh, 0))) / G, 0.05);
      return { x: clamp((tx - this.x) / (left * SPEED), -1, 1), jump: false };
    }
    this.target = null;
    let [gx, gy] = R[this.via];
    if (Math.abs(gy - feet) > 2) {                            // up a step
      const from = R[this.via - 1], p = there(gx, gy);
      if (from && Math.abs(from[1] - feet) < 2 && Math.abs(from[0] - this.x) > 10) [gx, gy] = from;
      else if (!p || !at(pieces, gx, gy - 12) || !at(pieces, (gx + this.x) / 2, Math.min(gy, feet) - 20)) { this.#toward(gx); return this.#rest(); }
      else { this.waiting = false; this.target = [clamp(gx, p[0] + HX + 1, p[2] - HX - 1), gy]; this.#toward(gx); return { x: this.face, jump: true }; }
    } else if (Math.abs(gx - this.x) < 5 && this.via < R.length - 1) { this.via++; return { x: 0, jump: false }; }
    const way = Math.sign(gx - this.x) || L.way, room = this.#room(parts, way);
    if ((gx - this.x) * way < room) return { x: way * clamp(Math.abs(gx - this.x) / 24, 0.35, 1), jump: false };
    if (room > 26) return { x: way, jump: false };
    for (const r of parts) {                                  // the other side of a small gap
      const near = way > 0 ? r[0] : r[2], gap = (near - this.x) * way;
      if (r[4] || r[2] - r[0] < 22 || Math.abs(r[1] - feet) > 1.5 || gap < 8 || gap > (L.leap ?? 60) || !at(pieces, (this.x + near) / 2, feet - 20)) continue;
      this.waiting = false; this.target = [near + way * 22, r[1]]; return { x: way, jump: true };
    }
    return room > 7 ? { x: way * clamp(room / 26, 0.3, 1) * 0.8, jump: false } : this.#rest();
  }

  #toward(x) { if (Math.abs(x - this.x) > 4) this.face = Math.sign(x - this.x); }
  /** After a fall, or when the visitor has walked him somewhere: which place on the way is next? */
  #lost() { const feet = this.y + HY, i = this.level.route.findIndex((r) => Math.abs(r[1] - feet) < 2); if (i >= 0) this.via = i; }

  #rest() { if (!this.waiting && Math.abs(this.vx) < 5) { this.waiting = true; this.on("wait"); } return { x: 0, jump: false }; }

  // which drawing (hero_art.gd)
  #draw(dt) {
    const A = this.sheet.anims;
    const play = (name, speed = 1, again = false) => { if (this.anim !== name || again) { this.anim = name; this.t = 0; } else this.t += dt * speed; };
    this.pause = toward(this.pause, this.seen ? 0 : 1, dt * 7);
    this.shadow = toward(this.shadow, this.floor && this.flying < 0 ? 1 : 0, dt * 8);
    if (this.flying >= 0) {
      const e = this.flying * this.flying * (3 - 2 * this.flying), c = this.level.door[0] + DOOR[0] / 2;
      play("reach"); this.slide = (c - this.fromX) * e * 0.8; this.gone = clamp((this.flying - 0.3) / 0.7, 0, 1); this.gone = this.gone * this.gone * (3 - 2 * this.gone);
    } else if (this.seen) {
      const moving = Math.abs(this.vx) > 30 && this.floor, still = !moving && this.floor, was = this.idle;
      if (moving) this.waiting = false;
      this.idle = still ? this.idle + dt : 0; this.landT -= dt; this.turnT -= dt; this.slide = 0;
      if (this.face !== this.faced) { this.faced = this.face; if (this.floor) this.turnT = 0.12; }
      const over = this.t * A[this.anim][2] >= A[this.anim][1];
      if (!this.floor) { play("air"); this.t = (this.vy > 520 ? 4 : this.vy > 150 ? 3 : this.vy > -120 ? 2 : this.vy > -380 ? 1 : 0); }
      else if (this.landT > 0) play("land");
      else if (this.turnT > 0) play("turn");
      else if (moving) play("run", clamp(Math.abs(this.vx) / SPEED, 0.45, 1) * 2);
      else if (this.idle > 6 || this.level.rest) { if (this.anim === "sit" || (this.anim === "sitdown" && over)) play("sit"); else play("sitdown"); }
      else if (was < 2.6 && this.idle >= 2.6) play("glance", 1, true);
      else if (this.anim === "glance" && !over) play("glance");
      else play("idle");
    }
    const [, n, fps, loop] = A[this.anim], i = Math.floor(this.anim === "air" ? this.t : this.t * fps);
    this.frame = loop ? i % n : Math.min(i, n - 1);
  }
}
export { HEM };
