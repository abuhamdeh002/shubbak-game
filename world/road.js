// The road home. Scrolling (or a hand that pushes the wall) walks him along Sitti's wall: he is only ever seen inside a window.
// Behind him the past comes back, ahead of him is today; the red thread follows him.
import { dress } from "./thread.js?v=40fa04dd";

const road = document.querySelector(".road"), clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b), soft = (k) => k * k * (3 - 2 * k);
const COLS = 13, WALK = [45, 8, 4.6], RUN = [10, 12, 6.4], IDLE = [0, 10], JUMP = 23, SLOW = 0.85, UNIT = 0.0088;      // cells of his sheet: first, how many, units a step; how far he comes in the street for a step along the wall; one unit of the game in metres of wall

/** What he climbs in a place: [where, how high it is from there on] in units from the middle. He hops from one height to the next: [height, is he in the air]. */
function climb(path, x) {
  let up = 0, air = false, was = 0;
  for (const [at, h] of path) {
    const k = clamp((x - at + (h > was ? 15 : -4)) / 11);
    if (k > 0 && k < 1) { air = true; up += 7 * Math.sin(Math.PI * k); }
    up += (h - was) * soft(k); was = h;
  }
  return [up, air];
}

function live() {
  const next = document.querySelector("#story");
  const pin = road.querySelector(".road-pin"), wall = road.querySelector(".road-wall"), rtl = document.documentElement.dir === "rtl", way = rtl ? 1 : -1;
  const places = [...road.querySelectorAll(".place")].map((el) => {
    const v = (n) => parseFloat(el.style.getPropertyValue(n)), $ = (q) => el.querySelector(q);
    return { el, from: v("--from"), to: v("--to"), at: v("--at"), half: v("--half"), street: $(".street"), was: $(".was"), past: $(".was img"), him: $(".him"), path: (el.dataset.path?.match(/-?\d+/g) ?? []).map(Number).flatMap((n, i, a) => i % 2 ? [] : [[n, a[i + 1]]]), shine: $(".shine"), say: $(".say"), lit: -1 };
  });
  // Gaza is the end of the road: he comes to the middle of it, and there the wall stands still
  const long = places.at(-1).to, stop = () => Math.min(long * m, places.at(-1).at * m + W / 2) - W;
  let m = 1, top = 0, run = 1, W = 1, on = false, last = 0, seen = null, gone = 0, step = 0, face = 1, speed = 0, still = 9, shown = -1;
  W = pin.clientWidth; m = wall.offsetWidth / long; const draw = dress(road.querySelector(".thread"), places, long, (stop() + W) / m);

  // On a phone a window is as wide as the screen. The name of the place stands still while he is there, then makes room for the next one.
  function stand() {
    const phone = matchMedia("(max-aspect-ratio: 17/20)").matches;
    places.forEach((p, i) => { const near = Math.min(...[places[i - 1], places[i + 1]].filter(Boolean).map((q) => Math.abs(q.at - p.at))) * m; p.rest = phone ? Math.max(0, near / 2 - W * 0.14) : 0; p.say.style.translate = p.say.style.opacity = ""; });
  }

  function measure() {
    W = pin.clientWidth; m = wall.offsetWidth / long; top = road.offsetTop; run = Math.max(1, road.offsetHeight - pin.offsetHeight); shown = -1; stand();
    draw.end = (stop() + W / 2) / m; if (next) next.dataset.thread = ((draw.tail * m - stop()) / W).toFixed(4);       // where the thread leaves the wall: the next part takes it up there
  }

  function frame(now) {
    if (!on) return;
    requestAnimationFrame(frame);
    const dt = Math.min((now - (last || now)) / 1000, 0.1); last = now;
    const x = clamp((scrollY - top) / run) * stop(), c = (x + W / 2) / m, u = UNIT * m, walked = seen === null ? 0 : (c - seen) * SLOW / UNIT;
    seen = c; speed += (Math.abs(walked) / Math.max(dt, 0.004) - speed) * (1 - Math.exp(-dt * 12));
    if (Math.abs(walked) > 0.02) { face = Math.sign(walked); still = 0; step += Math.abs(walked); } else still += dt;
    gone += dt;
    let cell;
    if (still > 0.12) cell = IDLE[0] + Math.floor(gone * 5) % IDLE[1];
    else { const [a, n, far] = speed > 150 ? RUN : WALK; cell = a + Math.floor(step / far) % n; }
    if (x === shown && cell === draw.cell) return;
    shown = x; draw.cell = cell;
    wall.style.transform = `translate3d(${(way * x).toFixed(2)}px,0,0)`;
    for (const p of places) {
      if (p.to * m < x - 8 || p.from * m > x + W + 8) continue;                                  // behind the page's edge
      const here = (c - p.from) * m, city = (p.at + (1 - SLOW) * (c - p.at) - p.from) * m - 540 * u, edge = here - 1040 * u, lit = soft(clamp((c - p.at + p.half * 1.1) / (p.half * 2.2))) * 0.85;
      p.street.style.transform = `translate3d(${city.toFixed(2)}px,0,0)`;
      p.was.style.transform = `translate3d(${edge.toFixed(2)}px,0,0)`;
      p.past.style.transform = `translate3d(${(city - edge).toFixed(2)}px,0,0)${rtl ? " scaleX(-1)" : ""}`;
      const [up, air] = climb(p.path, SLOW * (c - p.at) / UNIT), pose = air ? JUMP : cell;
      p.him.style.transform = `translate3d(${(here - 74 * u / 4).toFixed(2)}px,${(-up * u).toFixed(2)}px,0)${face < 0 ? ` translateX(${-(150 - 148) * u / 4}px) scaleX(-1)` : ""}`;
      p.him.style.setProperty("--col", pose % COLS); p.him.style.setProperty("--row", Math.floor(pose / COLS));
      if (p.rest) { const d = (p.at - c) * m, off = Math.abs(d); p.say.style.translate = `calc(-50% + ${(-d).toFixed(1)}px) ${p === places.at(-1) ? (0.16 * m).toFixed(1) + "px" : 0}`; p.say.style.opacity = clamp(1 - (off - p.rest) / (W * 0.1)).toFixed(2); }
      if (Math.abs(lit - p.lit) > 0.004) { p.lit = lit; p.shine.style.opacity = lit.toFixed(3); }
    }
    draw(c);
  }

  // a hand on the wall pushes it along, and lets go with a throw
  let hold = null, throwing = 0;
  pin.addEventListener("pointerdown", (e) => { if (e.button || e.target.closest("a, button")) return; hold = { x: e.clientX, y: scrollY, id: e.pointerId, v: 0, t: e.timeStamp, at: e.clientX }; throwing = 0; });
  pin.addEventListener("pointermove", (e) => {
    if (!hold || hold.id !== e.pointerId) return;
    const d = (e.clientX - hold.x) * way; if (!hold.on && Math.abs(d) < 6) return;
    if (!hold.on) { hold.on = true; pin.setPointerCapture(e.pointerId); pin.classList.add("held"); }
    const k = run / stop(); scrollTo({ top: clamp(hold.y + d * k, top, top + run), behavior: "instant" });
    const dt = Math.max(e.timeStamp - hold.t, 1) / 1000; hold.v += ((e.clientX - hold.at) * way * k / dt - hold.v) * 0.4; hold.t = e.timeStamp; hold.at = e.clientX;
  });
  const drop = (e) => {
    if (!hold) return; const { on: was, v, t } = hold; hold = null; pin.classList.remove("held");
    if (!was || e.type === "pointercancel" || e.timeStamp - t > 90) return;
    let speed = clamp(v, -4000, 4000), then = performance.now(); const mine = ++throwing;
    requestAnimationFrame(function fly(now) {
      const dt = Math.min((now - then) / 1000, 0.05); then = now; if (throwing !== mine || Math.abs(speed) < 20) return;
      scrollTo({ top: clamp(scrollY + speed * dt, top, top + run), behavior: "instant" }); speed *= Math.exp(-dt * 3.2); requestAnimationFrame(fly);
    });
  };
  pin.addEventListener("pointerup", drop); pin.addEventListener("pointercancel", drop);
  for (const e of ["wheel", "touchstart", "keydown"]) addEventListener(e, () => { throwing++; }, { passive: true });

  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { road.classList.add("near"); io.disconnect(); for (const i of road.querySelectorAll("img")) i.loading = "eager"; } }, { rootMargin: "150% 0px" }).observe(road);
  new ResizeObserver(measure).observe(document.body);
  new IntersectionObserver(([e]) => { const was = on; on = e.isIntersecting; if (on && !was) { measure(); last = 0; seen = null; requestAnimationFrame(frame); } }, { rootMargin: "20% 0px" }).observe(road);
}

if (road) { if (document.documentElement.classList.contains("js")) live(); else dress(road.querySelector(".thread"), [], 0); }
