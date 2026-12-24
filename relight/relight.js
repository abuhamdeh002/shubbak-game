"use strict";
// Relight Jaffa, for relight/ (English) and ar/relight/ (Arabic).
const HERE = new URL(".", document.currentScript.src).href;   // this folder, from either page
const rtl = document.documentElement.dir === "rtl";
// ---- settings ----------------------------------------------------------------------------------------
// The counter Worker's address (worker/relight-counter). Empty: the page shows the city with no windows lit.
// The pages' Content-Security-Policy lets the page reach *.workers.dev only: a counter on another domain needs
// that domain added to connect-src in relight/index.html and ar/relight/index.html.
const COUNTER_URL = "";
const REFRESH_MS = 5 * 60 * 1000;
// The city never changes: window N is always media/slots.json's Nth. Do not render a new layout after launch,
// or every shared link points somewhere else.
const { W, H, SEA } = JAFFA;

// ---- drawing: jaffa.js paints the picture; here is what is lit, and where we look ---------------------------------------
const cv = document.getElementById("city"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
let city = null, lit = 0, mine = 0, asked = 0, picked = 0, dream = false, view = { k: 1, ox: 0, oy: 0 }, live = [1, 0, 0, 1, 0, 0];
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
let shown = 0, last = 0, level = [];   // windows light one by one when the page opens, and as new finishes come in
function pin(id, n) {
  const el = document.getElementById(id); el.hidden = !n; if (!n) return;
  const [x, y, w, h] = city.slots[(n - 1) % city.slots.length], d = dpr();
  el.style.left = (live[0] * (x + w / 2) + live[4]) / d + "px"; el.style.top = (live[3] * (y + h / 2) + live[5]) / d + "px";
}
function draw(t) {
  if (!city) return;
  if (!calm && !city.due(t)) return requestAnimationFrame(draw);
  const q = calm ? 1 : city.pace(t);
  if (q !== quality) { zoom.x *= q / quality; zoom.y *= q / quality; quality = q; fit(); }
  const k = view.k * zoom.z, N = city.slots.length, dt = Math.min(.1, (t - last) / 1000), goal = dream ? Math.max(lit, N) : lit; last = t;
  live = [k, 0, 0, k, view.ox * zoom.z + zoom.x, view.oy * zoom.z + zoom.y];
  if (calm) shown = goal;
  else if (!filmOn) shown += Math.max(-540 * dt, Math.min(goal - shown, Math.max(7, goal / 4) * dt));   // windows wait for the film to end
  for (let i = 0; i < N; i++) {   // once every window is lit, the city fills again: a second light in the same rooms
    const want = (i < Math.floor(shown) ? 1 : 0) + (i + N < Math.floor(shown) ? .6 : 0);
    if (level[i] !== want) { level[i] = calm ? want : level[i] < want ? Math.min(want, level[i] + dt * 1.6) : Math.max(want, level[i] - dt * 3); city.light(i + 1, level[i]); }
  }
  city.draw({ k, x: live[4], y: live[5] }, calm ? 3 : t / 1000);
  pin("mine", mine); pin("tap", picked); if (picked) pin("pick", picked);
  if (!calm) requestAnimationFrame(draw);
}
// ---- the words that change as you use the page (the rest are in each page's HTML) -------------------------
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
  copied: " نُسخ الرابط.",
  tonight: "العودة إلى الليلة", every: "شاهدها وكلّ نوافذها مضاءة",
} : {
  none: "No windows lit yet. The first one is waiting.",
  lit: (n) => `<b>${fmt(n)}</b> ${n === 1 ? "window is" : "windows are"} lit. <span class="ar" lang="ar">${litAr(n)}</span>`,
  ask: "Type the number the game gave you.",
  nobody: (n) => `No one has that number yet. Only ${fmt(n)} ${n === 1 ? "window is" : "windows are"} lit, so try a number from 1 to ${fmt(n)}.`,
  yours: (n) => `Window ${fmt(n)} is lit, circled in red.`,
  tip: (n, on, motif) => `Window <b>${fmt(n)}</b> · ${on ? "lit" : "still dark"}<br>a stitch in ${esc(motif.name)}`,
  copied: " Link copied.",
  tonight: "Back to tonight", every: "See it with every window lit",
};
// ---- zoom, pan, and tap a window to see its number --------------------------------------------------------
const redraw = () => { if (calm) draw(0); };
function zoomAt(f, mx, my) {   // mx, my: the device pixel that stays put
  const z = Math.min(5, Math.max(1, zoom.z * f)), r = z / zoom.z;
  zoom.x = mx - (mx - zoom.x) * r; zoom.y = my - (my - zoom.y) * r; zoom.z = z; clampPan(); redraw();
}
// The nearest window slot to a point on screen, if one is close enough. Its number is its place in the lighting order.
function pick(X, Y) {
  if (!city) return;
  const d = dpr(), a = live[0], wx = (X * d - live[4]) / a, wy = (Y * d - live[5]) / a, tol = Math.max(5, 14 * d / a);
  let best = -1, bd = tol * tol;
  if (wy < SEA) city.slots.forEach(([x, y, w, h], i) => { const dx = x + w / 2 - wx, dy = y + h / 2 - wy, q = dx * dx + dy * dy; if (q < bd) { bd = q; best = i; } });
  picked = best + 1; label(); redraw();
}
function label() {
  const tip = document.getElementById("pick"); tip.hidden = !picked;
  if (picked) tip.innerHTML = SAY.tip(picked, picked <= lit, city.stitch(picked).motif);
}
const ptrs = new Map(); let moved = 0;
cv.addEventListener("wheel", (e) => { e.preventDefault(); const d = dpr(); zoomAt(Math.exp(-e.deltaY * .0015), e.clientX * d, e.clientY * d); }, { passive: false });
cv.addEventListener("pointerdown", (e) => { try { cv.setPointerCapture(e.pointerId); } catch (_) { /* drag still works inside the canvas */ } ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptrs.size === 1) moved = 0; });
cv.addEventListener("pointermove", (e) => {
  const p = ptrs.get(e.pointerId), d = dpr(); if (!p) return;
  if (ptrs.size === 1) {   // drag: pan
    zoom.x += (e.clientX - p.x) * d; zoom.y += (e.clientY - p.y) * d; moved += Math.abs(e.clientX - p.x) + Math.abs(e.clientY - p.y);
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
document.getElementById("zreset").addEventListener("click", () => { zoom.z = 1; zoom.x = zoom.y = 0; redraw(); });
function showCount() {
  document.getElementById("count").innerHTML = lit ? SAY.lit(lit) : SAY.none;
}
function find(n) {
  const out = document.getElementById("found"), share = document.getElementById("share");
  asked = n; mine = 0; share.hidden = true; history.replaceState(null, "", location.pathname + location.search);
  if (!Number.isInteger(n) || n < 1) { out.textContent = SAY.ask; asked = 0; }
  // Only real finishes have a window: a number past the count belongs to no one yet.
  else if (n > lit) out.textContent = lit ? SAY.nobody(lit) : SAY.none;
  else { mine = n; history.replaceState(null, "", "#w=" + n); share.hidden = false; out.textContent = SAY.yours(n); }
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
  dream = !dream; e.currentTarget.setAttribute("aria-pressed", String(dream));
  e.currentTarget.textContent = dream ? SAY.tonight : SAY.every; redraw();
});
let filmOn = !calm && !/w=\d/.test(location.hash) && !sessionStorage.getItem("film");
const trip = { want: 0, at: 0, end: 0 };   // seconds: where the scroll asks to be, where the eased camera is, where the film hands over
function endFilm() {
  if (!filmOn) return;
  filmOn = false; sessionStorage.setItem("film", "1"); intro.classList.add("gone"); document.body.classList.remove("film");
  setTimeout(() => { URL.revokeObjectURL(film.src); intro.remove(); }, 1300);
}
function travel(dt) {
  if (!filmOn || !trip.end) return;
  trip.want = Math.min(trip.end, Math.max(0, trip.want + dt));
  document.getElementById("go").classList.add("done");
}
let lastScrub = 0, paintRoom = null;
function scrub(now) {
  if (!filmOn) return;
  trip.at += (trip.want - trip.at) * (1 - Math.exp(-Math.min(.1, (now - (lastScrub || now)) / 1000) * 8)); lastScrub = now;   // same feel at any frame rate
  if (!film.seeking && film.readyState > 1) {
    paintRoom(Math.round(innerWidth * dpr()), Math.round(innerHeight * dpr())); document.getElementById("closed").hidden = true;
    if (Math.abs(film.currentTime - trip.at) > 1 / 48) film.currentTime = trip.at;
  }
  document.getElementById("trip").style.width = (trip.end ? trip.at / trip.end * 100 : 0) + "%";
  if (trip.end && trip.at > trip.end - .05) endFilm(); else requestAnimationFrame(scrub);
}
if (filmOn) {
  intro.hidden = false; document.body.classList.add("film");
  film.muted = film.playsInline = true; film.preload = "auto";
  fetch(HERE + "media/room.mp4?v=41f143bc" + JAFFA.V).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); })
    .then((b) => { film.src = URL.createObjectURL(b); film.addEventListener("loadeddata", async () => {
      try { paintRoom = roomPainter(room, film); } catch (e) { console.warn("No opening film:", e.message); return endFilm(); }
      await film.play().then(() => film.pause(), () => {});   // iPhones show no frame of a film that never played
      trip.end = film.duration - 1 / 24; requestAnimationFrame(scrub);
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
fit(); showCount();
// the moon hangs on the side the words are not
jaffa(cv, { media: HERE + "media/", motifs: HERE + "../assets/tatreez.json", moon: rtl ? 270 : 1330 }).then((c) => {
  city = c; level = new Array(c.slots.length).fill(0); document.getElementById("dream").hidden = false; requestAnimationFrame(draw);
}).catch((e) => { console.warn("Live city off, still picture on:", e.message); cv.hidden = true; });
const w = Number((location.hash.match(/w=(\d+)/) || [])[1]); if (w) { document.getElementById("n").value = rtl ? ar(w) : w; find(w); }
refresh(); setInterval(refresh, REFRESH_MS);
