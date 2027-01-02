"use strict";
// Relight Jaffa, for relight/ (English) and ar/relight/ (Arabic).
const HERE = new URL(".", document.currentScript.src).href;   // this folder, from either page
const rtl = document.documentElement.dir === "rtl";
// ---- settings ----------------------------------------------------------------------------------------
// The counter Worker's address (worker/relight-counter). Empty: the page shows the city with no windows lit.
const COUNTER_URL = "";
const REFRESH_MS = 5 * 60 * 1000;
// Windows 1 to 788 are Jaffa's, in the order of media/slots.json. Every thousand after that is the next hill of the land behind it
// (land.js). None of it ever changes: do not render a new layout after launch, or every shared link points somewhere else.
const { W, H, SEA } = JAFFA;

// ---- drawing: jaffa.js paints the picture; here is what is lit, and where we look ---------------------------------------
const cv = document.getElementById("city"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
let city = null, lit = 0, mine = 0, asked = 0, picked = 0, dream = false, view = { k: 1, ox: 0, oy: 0 }, live = [1, 0, 0, 1, 0, 0];
const cam = { x: 0, y: 0, z: 0 };       // how far over the land we have flown, in metres; at 0 we stand before Jaffa, from the sea
let land = null, trip = null, there = 0;      // the thousand hills, the flight that is on, and the hill we stand before (1 to 1000; 0: Jaffa)
const zoom = { z: 1, x: 0, y: 0 };   // the visitor's own zoom and pan, in device pixels, on top of the fitted view
// device pixels per CSS pixel: capped, so a 4K screen does not paint 8 million pixels of sea every frame
let quality = 1;
const dpr = () => quality * Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.7e6 / (innerWidth * innerHeight)));
function fit() {
  const d = dpr(); cv.width = innerWidth * d; cv.height = innerHeight * d;
  // on a phone the city stands low and wide, and the night goes on up behind the words
  const k = innerWidth / innerHeight < .8 ? Math.max(innerWidth / 760, innerHeight / 1900) : Math.max(innerWidth / W, innerHeight / H); view = { k: k * d, ox: (innerWidth - W * k) / 2 * d, oy: (innerHeight - H * k) * d };
  clampPan();
}
// the zoomed picture always covers the screen
function clampPan() {
  zoom.x = Math.min(0, Math.max(cv.width * (1 - zoom.z), zoom.x)); zoom.y = Math.min(0, Math.max(cv.height * (1 - zoom.z), zoom.y));
}
let last = 0, level = [];
// Light runs out from where the visitor stands: the first windows before them in the same moment, the last hill of the land three
// seconds later. tonight: the finished windows, as the page opens; every: all of them, when the visitor asks to see it.
const wave = { tonight: 0, every: 0, from: 0 }, LONG = 3.2, run = (s, late) => Math.min(1, Math.max(0, (s - late) / 1));
/** How long the light needs to hill h (from 0), or to Jaffa (-1), in seconds. */
function late(h) {
  const at = (i) => (i < 0 ? [0, 430] : land.hills[i]), [x, z] = at(h), [X, Z] = at(wave.from - 1);
  return 2.2 * Math.sqrt(Math.min(1, Math.hypot(x - X, z - Z) / 9000));
}
const many = (h) => { const size = h < 0 ? N0 : LAND.EACH, have = Math.min(size, Math.max(0, h < 0 ? lit : lit - N0 - h * LAND.EACH)), l = land ? late(h) : 0; return have * run(wave.tonight, l) + (size - have) * run(wave.every, l); };
const aside = () => land && cam.x * LAND.F / LAND.DIST;      // how far Jaffa has moved to the side, in the picture
function pin(id, n) {
  const el = document.getElementById(id); el.hidden = !n || !!trip || !!dive; if (el.hidden) return;
  const m = land ? (n - 1) % land.total + 1 : n, s = m <= N0 ? cam.z ? null : city.slots[m - 1].with(0, city.slots[m - 1][0] - aside()) : land && land.slot(m, cam); el.hidden = !s; if (!s) return;
  const [x, y, w, h] = s, d = dpr(); el.style.left = (live[0] * (x + w / 2) + live[4]) / d + "px"; el.style.top = (live[3] * (y + h / 2) + live[5]) / d + "px";
}
// ---- flying over the land: up over Jaffa, across the hills, down before the one that holds the window ------------------------
const soft = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * k * (k * (6 * k - 15) + 10); };
function fly(hill, n = 0) {      // n: the window to look at, in the middle of a screen that is narrower than the city
  if (!land) return; if (hill) land.bring(hill - 1).catch((e) => console.warn("The hill stays soft:", e.message));
  const a = { ...cam }, b = hill ? land.before(hill - 1) : { x: 0, y: 0, z: 0 }, far = Math.hypot(b.x - a.x, b.z - a.z); cam.from = there; cam.to = there = hill; document.body.classList.toggle("inland", !!hill); home.hidden = !hill;
  const room = (W - cv.width / view.k) / 2;
  if (n && room > 200) { const s = hill ? land.slot(n, b) : city.slots[n - 1], off = s[0] + s[2] / 2 - W / 2; b.x += (hill ? off : Math.min(room, Math.max(-room, off))) * (hill ? LAND.DIST * land.hills[hill - 1][5] / 100 : LAND.DIST) / LAND.F; }
  else if (hill && innerWidth > 1000) {                             // it stands beside the words, not under them, and so does the window
    b.x -= (rtl ? -25 : 25); const r = document.querySelector("main").getBoundingClientRect(), s = n && land.slot(n, b), m = land.hills[hill - 1][5] / 100 * LAND.DIST / LAND.F;
    if (s) { const at = s[0] + s[2] / 2, edge = ((rtl ? r.left - 30 : r.right + 30) * dpr() - view.ox) / view.k; if (rtl ? at > edge : at < edge) b.x += (at - edge) * m; }
  }
  if (Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) < 1) return;
  if (calm) { Object.assign(cam, b); Object.assign(zoom, { z: 1, x: 0, y: 0 }); return draw(0); }
  trip = { a, b, from: 0, ms: 2600 + 900 * Math.log1p(far / 900), up: 125 + far * .013, z: { ...zoom } }; document.body.classList.add("flying");
}
function flight(t) {
  if (!trip) return; trip.from ||= t; const { a, b, up } = trip, k = Math.min(1, (t - trip.from) / trip.ms), e = soft(k), out = b.z >= a.z;
  // it comes down to the far end as slowly as it left the near one
  const reach = Math.abs(b.z - a.z) + LAND.DIST, near = (q) => reach ** (1 - q) * LAND.DIST ** q - LAND.DIST, go = Math.abs(b.z - a.z) < 1 ? e : 1 - near(out ? e : 1 - e) / (reach - LAND.DIST), q = out ? go : 1 - go;
  cam.z = a.z + (b.z - a.z) * q; cam.y = a.y + (b.y - a.y) * q + up * Math.sin(Math.PI * Math.min(1, k * 1.04)) ** 1.4 * (k < .96 ? 1 : 1 - soft((k - .96) / .04)); cam.x = a.x + (b.x - a.x) * soft((k - .18) / .74);
  for (const c of ["z", "x", "y"]) zoom[c] = trip.z[c] + ((c === "z" ? 1 : 0) - trip.z[c]) * soft(k * 2.5);
  if (k === 1) { Object.assign(cam, b); trip = null; document.body.classList.remove("flying"); }
}
// ---- the last part of the way: a drone flies on into the town, to one window (town.js) --------------------------------------
let dive = null;      // { n, p: which town, slot, flip, hill, path, k: 0 far, 1 at the window, way: 1 there or -1 back, fade, open, on }
const door = document.getElementById("door"), burning = (n) => n <= lit || dream;
/** How a town stands in the land: middle, distance of its foot, height, size. */
const stands = (h) => (h ? (([X, Z, E, , m, q]) => ({ X, Z, E, q: q / 100, s: m ? -1 : 1 }))(land.hills[h - 1]) : { X: 0, Z: LAND.DIST, E: 0, q: 1, s: 1 });
const inTown = (c, o) => [(c.x - o.X) / o.q * o.s, (c.z - o.Z) / o.q, (28 + c.y - o.E) / o.q];
function diveTo(n) {
  if (!land || !n || n > land.total) return; const hill = n > N0 ? LAND.place(n).hill + 1 : 0, p = hill ? land.hills[hill - 1][3] + 1 : 0;
  const d = dive = { n, p, hill, slot: hill ? LAND.place(n).i : n - 1, o: stands(hill), k: 0, way: 1, fade: 0, open: 0, on: 0 }; document.body.classList.add("diving");
  city.towns().then(async (T) => { await T.bring(p); d.T = T; if (calm) draw(0); }).catch((e) => { console.warn("No flight to the window:", e.message); if (dive === d) stepOut(); });
}
function stepOut() { dive = null; cam.hide = 0; door.hidden = true; document.body.classList.remove("diving", "at-window"); redraw(); }
function away() { if (!dive) return; door.hidden = true; document.body.classList.remove("at-window"); if (calm || !dive.path) return stepOut(); dive.way = -1; }
/** One moment of it. Returns what jaffa.js needs to paint the town, and turns our own view with it. */
function drone(t, dt) {
  const d = dive; if (!d?.T) return null;
  if (!d.path) { if (trip && trip.ms - (t - trip.from) > 1100) return null; d.from = { ...(trip ? trip.b : cam) }; d.path = d.T.path(d.p, d.slot, inTown(d.from, d.o)); if (!d.path) { stepOut(); return null; } if (calm) { d.k = d.fade = 1; } }
  const was = d.k; d.k = Math.min(1, Math.max(0, d.k + d.way * dt / (d.way > 0 ? 8.2 : 3.2))); d.fade = Math.min(1, Math.max(0, d.fade + (d.way > 0 ? dt / .7 : d.k < .06 ? -dt / .5 : 0)));
  if (d.way < 0 && !d.fade) { stepOut(); return null; }
  const a = d.path.at(d.k), base = { k: view.k * zoom.z, x: view.ox * zoom.z + zoom.x, y: view.oy * zoom.z + zoom.y }, e = soft((d.k - .04) / .62), W_ = cv.width, H_ = cv.height, p = a.p, still = calm ? 0 : Math.min(1, d.k * 3), s = t / 1000;
  if (trip) { const c = inTown(cam, d.o), b = inTown(d.from, d.o); for (let i = 0; i < 3; i++) p[i] += c[i] - b[i]; }      // it sets off while the long flight is still coming to rest
  const step = still * (a.left < 90 ? 1 : .4); p[0] += .05 * step * Math.sin(s * 1.7); p[2] += .045 * step * Math.sin(s * 3.1) * (.5 + .5 * Math.min(1, a.left / 6)) + .02 * step * Math.sin(s * 1.1);      // carried, not on rails
  const css = H_ / innerHeight, mid = H_ * .42, drop = d.path.hole[5] * .5 + .6, stop = d.path.stop, low = (innerHeight - (innerWidth > 1500 ? 20 : 80) - (innerWidth < 600 ? 124 : 66)) * css;      // the number under the window stays above our words
  const near = Math.max(H_ * .36, Math.min(Math.max(H_ * .8, Math.min(W_, H_) * .9), stop * (low - mid) / drop)), focal = (LAND.F * base.k) ** (1 - e) * near ** e, px = (base.x + 800 * base.k) * (1 - e) + W_ / 2 * e, py = (base.y + LAND.HORIZON * base.k) * (1 - e) + mid * e; d.low = (mid + drop * near / stop) / css;
  const glowing = burning(d.n), here = d.way > 0 && a.left < 7; if (calm) { d.open = d.on = glowing ? 1 : 0; } else { d.open = Math.min(1, Math.max(0, d.open + (here && glowing ? dt / 1.3 : d.way < 0 && a.left > 30 ? -dt : 0))); d.on = Math.min(1, Math.max(0, d.on + (d.open > .35 && glowing ? dt / .9 : -dt * 2))); }
  if (d.k === 1 && (was < 1 || calm) && door.hidden) arrived(d.n);
  Object.assign(cam, { x: d.o.X + d.o.s * d.o.q * p[0], z: d.o.Z + d.o.q * p[1], y: d.o.E + d.o.q * p[2] - 28, hide: d.fade === 1 ? d.hill : 0 }); if (d.way < 0 && d.k === 0) Object.assign(cam, d.from);
  const k = focal / LAND.F, flick = d.on < 1 && !calm ? d.on * (.75 + .25 * Math.sin(s * 47) * Math.sin(s * 31)) : d.on;
  return { view: { k, x: px - 800 * k - a.yaw * d.o.s * focal, y: py - LAND.HORIZON * k + a.pitch * focal },
    p: d.p, fade: d.fade, shot: { p, yaw: a.yaw, pitch: a.pitch, bank: calm ? 0 : a.bank, focal, px, py, left: a.left, flip: d.o.s < 0 }, light: { lit: Math.floor(many(d.hill - 1)), mine: d.slot, on: flick, open: d.open, number: d.n } };
}
function arrived(n) {
  document.body.classList.add("at-window"); door.hidden = false; document.getElementById("words").innerHTML = SAY.here(n, n <= lit); document.getElementById("copy").hidden = n > lit; document.getElementById("glow").hidden = n <= lit || dream; document.getElementById("away").focus({ preventScroll: true });
}
function draw(t) {
  if (!city) return;
  if (!calm && !city.due(t)) return requestAnimationFrame(draw);
  const q = calm ? 1 : city.pace(t);
  if (q !== quality) { zoom.x *= q / quality; zoom.y *= q / quality; quality = q; fit(); }
  const k = view.k * zoom.z, N = city.slots.length, dt = Math.min(.1, (t - last) / 1000); last = t; if (!calm) flight(t);
  live = [k, 0, 0, k, view.ox * zoom.z + zoom.x, view.oy * zoom.z + zoom.y];
  if (calm) { wave.tonight = LONG; wave.every = dream ? LONG : 0; }
  else if (!filmOn) { wave.tonight = Math.min(LONG, wave.tonight + dt); wave.every = Math.min(LONG, Math.max(0, wave.every + (dream ? dt : -2 * dt))); }      // windows wait for the film to end
  const here = many(-1);
  for (let i = 0; i < N; i++) {
    const want = i < Math.floor(here) ? 1 : 0;
    if (level[i] !== want) { level[i] = calm ? want : level[i] < want ? Math.min(want, level[i] + dt * 5) : Math.max(want, level[i] - dt * 5); city.light(i + 1, level[i]); }
  }
  const air = drone(t, dt);
  city.draw(air ? air.view : { k, x: live[4], y: live[5] }, calm ? 3 : t / 1000, cam, { key: [lit, wave.tonight, wave.every, wave.from].join(), of: many }, air);
  pin("mine", mine); pin("tap", picked); if (picked) pin("pick", picked);
  if (!calm) requestAnimationFrame(draw);
}
// ---- the words that change as you use the page (the rest are in each page's HTML) -------------------------
const N0 = 788;                                            // Jaffa's own windows
const fmt = (n) => n.toLocaleString("en-US"), ar = (n) => n.toLocaleString("ar-EG");
// Arabic counts differently for one, two, a few and many
const litAr = (n) => ({ one: "<b>نافذة واحدة</b> مضاءة.", two: "<b>نافذتان</b> مضاءتان.", few: `<b>${ar(n)}</b> نوافذ مضاءة.` })[new Intl.PluralRules("ar").select(n)] || `<b>${ar(n)}</b> نافذة مضاءة.`;
// Text from a file goes into the page as text, never as markup.
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const SAY = rtl ? {
  none: "لا نوافذ مضاءة بعد. النافذة الأولى تنتظر.",
  lit: litAr,
  ask: "اكتب الرقم الذي أعطتك إيّاه اللعبة.",
  nobody: (n) => `لا أحد يحمل هذا الرقم بعد. جرّب رقمًا من ١ إلى ${ar(n)}.`,
  yours: (n) => `النافذة ${ar(n)} مضاءة، وحولها دائرة حمراء.`,
  tip: (n, on, motif) => `النافذة <b>${ar(n)}</b> · ${on ? "مضاءة" : "ما زالت معتمة"}<br>غرزة من زخرفة ${esc(motif.name_ar)}`,
  hill: (n, on, h) => `النافذة <b>${ar(n)}</b> · ${on ? "مضاءة" : "ما زالت معتمة"}<br>على التلّة ${ar(h)}`,
  here: (n, on) => `النافذة <b>${ar(n)}</b> ${on ? "مضاءة." : dream ? "كما ستبدو حين يُنهي لاعبها اللعبة." : "ما زالت معتمة، تنتظر لاعبها."}`, go: "طِر إليها",
  copied: " نُسخ الرابط.",
  tonight: "العودة إلى الليلة", every: "شاهدها وكلّ نوافذها مضاءة",
} : {
  none: "No windows lit yet. The first one is waiting.",
  lit: (n) => `<b>${fmt(n)}</b> ${n === 1 ? "window is" : "windows are"} lit. <span class="ar" lang="ar">${litAr(n)}</span>`,
  ask: "Type the number the game gave you.",
  nobody: (n) => `No one has that number yet. Only ${fmt(n)} ${n === 1 ? "window is" : "windows are"} lit, so try a number from 1 to ${fmt(n)}.`,
  yours: (n) => `Window ${fmt(n)} is lit, circled in red.`,
  tip: (n, on, motif) => `Window <b>${fmt(n)}</b> · ${on ? "lit" : "still dark"}<br>a stitch in ${esc(motif.name)}`,
  hill: (n, on, h) => `Window <b>${fmt(n)}</b> · ${on ? "lit" : "still dark"}<br>on hill ${fmt(h)}`,
  here: (n, on) => `Window <b>${fmt(n)}</b> ${on ? "is lit." : dream ? "as it will look when its player finishes." : "is still dark. It waits for its player."}`, go: "Fly to it",
  copied: " Link copied.",
  tonight: "Back to tonight", every: "See it with every window lit",
};
// ---- zoom, pan, and tap a window to see its number --------------------------------------------------------
const redraw = () => { if (calm) draw(0); };
function zoomAt(f, mx, my) {
  if (dive) return;   // mx, my: the device pixel that stays put
  const z = Math.min(5, Math.max(1, zoom.z * f)), r = z / zoom.z;
  zoom.x = mx - (mx - zoom.x) * r; zoom.y = my - (my - zoom.y) * r; zoom.z = z; clampPan(); redraw();
}
// The nearest window to a point on screen, if one is close enough. Its number is its place in the lighting order.
function pick(X, Y) {
  if (!city || trip || dive) return;
  const d = dpr(), a = live[0], wx = (X * d - live[4]) / a, wy = (Y * d - live[5]) / a, tol = Math.max(5, 14 * d / a);
  let best = -1, bd = tol * tol;
  if (wy < SEA && !there) city.slots.forEach(([x, y, w, h], i) => { const dx = x + w / 2 - aside() - wx, dy = y + h / 2 - wy, q = dx * dx + dy * dy; if (q < bd) { bd = q; best = i; } });
  picked = best + 1 || land && (there || wy < SEA) && land.hit(wx, wy, cam, tol) || 0;
  const hill = picked > N0 ? LAND.place(picked).hill + 1 : 0; if (hill && hill !== there) { picked = 0; fly(hill); }      // a hill far off: go and see it
  label(); redraw();
}
function label() {
  const tip = document.getElementById("pick"); tip.hidden = !picked;
  if (!picked) return; tip.innerHTML = picked > N0 ? SAY.hill(picked, picked <= lit, LAND.place(picked).hill + 1) : SAY.tip(picked, picked <= lit, city.stitch(picked).motif);
  const go = document.createElement("button"); go.type = "button"; go.textContent = SAY.go; go.addEventListener("click", () => { const n = picked; picked = 0; label(); visit(n); }); tip.append(go);
}
const ptrs = new Map(); let moved = 0;
cv.addEventListener("wheel", (e) => { e.preventDefault(); const d = dpr(); zoomAt(Math.exp(-e.deltaY * .0015), e.clientX * d, e.clientY * d); }, { passive: false });
cv.addEventListener("pointerdown", (e) => { try { cv.setPointerCapture(e.pointerId); } catch (_) { /* drag still works inside the canvas */ } ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptrs.size === 1) moved = 0; });
cv.addEventListener("pointermove", (e) => {
  const p = ptrs.get(e.pointerId), d = dpr(); if (!p) return;
  if (ptrs.size === 1) {   // drag: pan
    if (!dive) zoom.x += (e.clientX - p.x) * d; if (!dive) zoom.y += (e.clientY - p.y) * d; moved += Math.abs(e.clientX - p.x) + Math.abs(e.clientY - p.y);
    p.x = e.clientX; p.y = e.clientY; clampPan(); redraw(); return;
  }
  const [a, b] = [...ptrs.values()], before = Math.hypot(a.x - b.x, a.y - b.y);   // two fingers: pinch
  p.x = e.clientX; p.y = e.clientY; moved = Infinity;
  const after = Math.hypot(a.x - b.x, a.y - b.y); if (before > 0) zoomAt(after / before, (a.x + b.x) / 2 * d, (a.y + b.y) / 2 * d);
});
cv.addEventListener("pointerup", (e) => { if (ptrs.delete(e.pointerId) && !ptrs.size && moved < 6) pick(e.clientX, e.clientY); });
cv.addEventListener("pointercancel", (e) => { ptrs.delete(e.pointerId); moved = Infinity; });
const mid = () => [cv.width / 2, cv.height / 2];
document.getElementById("zin").addEventListener("click", () => zoomAt(1.6, ...mid()));
document.getElementById("zout").addEventListener("click", () => zoomAt(1 / 1.6, ...mid()));
document.getElementById("zreset").addEventListener("click", () => { zoom.z = 1; zoom.x = zoom.y = 0; mine = asked = 0; redraw(); });
const home = document.getElementById("home"); home.addEventListener("click", () => { picked = mine = asked = 0; label(); fly(0); });
function showCount() {
  document.getElementById("count").innerHTML = lit ? SAY.lit(lit) : SAY.none;
}
/** Over the land, and on to the window itself. */
function visit(n) { if (!land || filmOn) return; const m = (n - 1) % land.total + 1; if (dive) stepOut(); fly(m > N0 ? LAND.place(m).hill + 1 : 0, m); diveTo(m); }
document.getElementById("away").addEventListener("click", away); addEventListener("keydown", (e) => { if (e.key === "Escape" && dive) away(); });
document.getElementById("copy").addEventListener("click", async () => { try { await navigator.clipboard.writeText(location.href.replace(/#.*|$/, "#w=" + dive.n)); document.getElementById("words").insertAdjacentText("beforeend", SAY.copied); } catch (e) { console.warn("The link was not copied:", e.message); } });
document.getElementById("glow").addEventListener("click", () => { document.getElementById("dream").click(); if (dive) arrived(dive.n); });      // a dark window, seen lit
function find(n) {
  const out = document.getElementById("found"), share = document.getElementById("share");
  asked = n; mine = 0; share.hidden = true; history.replaceState(null, "", location.pathname + location.search);
  if (!Number.isInteger(n) || n < 1) { out.textContent = SAY.ask; asked = 0; }
  // Only real finishes have a window: a number past the count belongs to no one yet.
  else if (n > lit) { out.textContent = lit ? SAY.nobody(lit) : SAY.none; if (land && n <= land.total) visit(n); }      // it is there already, dark
  else { mine = n; visit(n); history.replaceState(null, "", "#w=" + n); share.hidden = false; out.textContent = SAY.yours(n); }
  if (calm) draw(0);
}
// Forgiving input: "4,504", "4 504", "#4504" and Arabic-Indic digits all mean 4504.
const toN = (v) => {
  const d = String(v).replace(/[\u0660-\u0669]/g, (c) => c.charCodeAt(0) - 0x660).replace(/[\u06F0-\u06F9]/g, (c) => c.charCodeAt(0) - 0x6F0)
    .replace(/[\s,.'’#\u066C]/g, "");
  return /^\d{1,12}$/.test(d) ? Number(d) : NaN;
};
document.getElementById("find").addEventListener("submit", (e) => {
  e.preventDefault();
  const box = document.getElementById("n"), out = document.getElementById("found");
  out.classList.remove("ok"); box.classList.remove("bad"); void out.offsetWidth; // restart the animation
  find(toN(box.value));
  (mine ? out : box).classList.add(mine ? "ok" : "bad");
});
document.getElementById("share").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(location.href); document.getElementById("found").textContent += SAY.copied; } catch (_) {}
});
document.getElementById("lang").addEventListener("click", (e) => { e.currentTarget.hash = location.hash; });   // the same window in the other language
async function refresh() {
  if (!COUNTER_URL) return;
  try { const r = await fetch(COUNTER_URL, { cache: "no-store" }); const d = await r.json();
    if (Number.isInteger(d.count) && d.count >= lit) { lit = d.count; showCount(); if (asked) find(asked); label(); if (calm) draw(0); }
  } catch (_) { /* keep the city as it was */ }
}
addEventListener("resize", () => { fit(); if (calm) draw(0); });
// Preview without the Worker, on the maker's own PC only: index.html?preview=4504 lights that many windows.
// (Never on the live site: a shared link must not show a made-up count.)
const preview = Number(new URLSearchParams(location.search).get("preview"));
if (/^(localhost|127\.0\.0\.1|)$/.test(location.hostname) && Number.isInteger(preview) && preview > 0) lit = preview;
// The film opens the first visit of a session, and the visitor's scroll drives it: forward, back, at their pace.
// Not for reduced motion, nor for a link to one window. It is fetched whole so every frame can be seeked on any host.
const intro = document.getElementById("intro"), room = document.getElementById("room"), film = document.createElement("video");
document.getElementById("dream").addEventListener("click", (e) => {
  dream = !dream; if (!wave.every) wave.from = there; e.currentTarget.setAttribute("aria-pressed", String(dream));
  e.currentTarget.textContent = dream ? SAY.tonight : SAY.every; redraw();
  if (!city) { const s = document.getElementById("still"); s.dataset.dark ??= s.src; s.src = dream ? HERE + "media/jaffa-lit.webp?v=1ecd9375" : s.dataset.dark; }      // the live city is not here yet: the picture answers
});
const seen = (v) => { try { return v ? sessionStorage.setItem("film", v) : sessionStorage.getItem("film"); } catch { return null; } };   // a browser that blocks all cookies throws here
let filmOn = !calm && !/w=\d/.test(location.hash) && !seen();
const reel = { want: 0, at: 0, end: 0 };   // seconds: where the scroll asks to be, where the eased camera is, where the film hands over
function endFilm() {
  if (!filmOn) return;
  filmOn = false; seen("1"); intro.classList.add("gone"); document.body.classList.remove("film");
  setTimeout(() => { URL.revokeObjectURL(film.src); intro.remove(); }, 1300);
}
function travel(dt) {
  if (!filmOn || !reel.end) return;
  reel.want = Math.min(reel.end, Math.max(0, reel.want + dt));
  document.getElementById("go").classList.add("done");
}
let lastScrub = 0, paintRoom = null;
function scrub(now) {
  if (!filmOn) return;
  reel.at += (reel.want - reel.at) * (1 - Math.exp(-Math.min(.1, (now - (lastScrub || now)) / 1000) * 8)); lastScrub = now;   // same feel at any frame rate
  if (!film.seeking && film.readyState > 1) {
    paintRoom(Math.round(innerWidth * dpr()), Math.round(innerHeight * dpr())); document.getElementById("closed").hidden = true;
    if (Math.abs(film.currentTime - reel.at) > 1 / 48) film.currentTime = reel.at;
  }
  document.getElementById("trip").style.width = (reel.end ? reel.at / reel.end * 100 : 0) + "%";
  if (reel.end && reel.at > reel.end - .05) endFilm(); else requestAnimationFrame(scrub);
}
if (filmOn) {
  intro.hidden = false; document.body.classList.add("film");
  film.muted = film.playsInline = true; film.preload = "auto";
  fetch(HERE + "media/room.mp4?v=41f143bc" + JAFFA.V).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); })
    .then((b) => { film.src = URL.createObjectURL(b); film.addEventListener("loadeddata", async () => {
      try { paintRoom = roomPainter(room, film); } catch (e) { console.warn("No opening film:", e.message); return endFilm(); }
      await film.play().then(() => film.pause(), () => {});   // iPhones show no frame of a film that never played
      reel.end = film.duration - 1 / 24; requestAnimationFrame(scrub);
    }, { once: true }); film.load(); })
    .catch(endFilm);   // no film: straight to the city
  film.addEventListener("error", endFilm);
  intro.addEventListener("wheel", (e) => { e.preventDefault(); travel(e.deltaY * (e.deltaMode ? 40 : 1) * .008); }, { passive: false });
  let ty = null;
  intro.addEventListener("touchstart", (e) => { ty = e.touches[0].clientY; }, { passive: true });
  intro.addEventListener("touchmove", (e) => { const y = e.touches[0].clientY; if (ty !== null) travel((ty - y) * .015); ty = y; }, { passive: true });
  addEventListener("keydown", (e) => {
    if (!filmOn) return;
    if (e.key === "Escape") endFilm();
    else if (["ArrowDown", "PageDown", " "].includes(e.key) && e.target === document.body) { e.preventDefault(); travel(1.5); }
    else if (["ArrowUp", "PageUp"].includes(e.key) && e.target === document.body) { e.preventDefault(); travel(-1.5); }
  });
  document.getElementById("skip").addEventListener("click", endFilm);
} else intro.remove();
if (innerWidth < 700) document.querySelector(".more").open = false;      // on a phone the words would cover the city
fit(); showCount();
// the moon hangs on the side the words are not
jaffa(cv, { media: HERE + "media/", motifs: HERE + "../assets/tatreez.json", moon: rtl ? 270 : 1330 }).then((c) => {
  city = c; level = new Array(c.slots.length).fill(0); requestAnimationFrame(draw);
  c.more().then((l) => { land = l; if (mine) setTimeout(find, 900, mine); redraw(); setTimeout(() => city.towns().catch((e) => console.warn("The towns stay pictures:", e.message)), 1500); }).catch((e) => console.warn("The hills stay away:", e.message));
}).catch((e) => { console.warn("Live city off, still picture on:", e.message); cv.hidden = true; });
const w = Number((location.hash.match(/w=(\d+)/) || [])[1]); if (w) { document.getElementById("n").value = rtl ? ar(w) : w; find(w); }
refresh(); setInterval(refresh, REFRESH_MS);
