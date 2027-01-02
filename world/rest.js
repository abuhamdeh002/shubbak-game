// After the road: the red thread runs on down the page, the choir sings on it, Sitti stitches her cloth and hands out postcards.
const $ = (q, el = document) => el.querySelector(q), root = new URL("..", import.meta.url).href, doc = document.documentElement;
const rtl = doc.dir === "rtl", calm = !doc.classList.contains("js"), clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b), NS = "http://www.w3.org/2000/svg";

/* ---------- the thread ---------- */
const story = $("#story"), choir = $("#voice"), wall = $("#languages"), jaffa = $("#relight"), print = $("#features"), last = $(".last");
/** a spot of an element, measured in its section from the side the page is read from */
const spot = (sec, q, x, y) => { let a = 0, b = 0, e = $(q, sec); const { offsetWidth: w, offsetHeight: h } = e; while (e && e !== sec) { a += e.offsetLeft; b += e.offsetTop; e = e.offsetParent; } a += w * (rtl ? 1 - x : x); return [rtl ? sec.clientWidth - a : a, b + h * y]; };
const edge = (sec) => innerWidth <= 900 ? 6 : parseFloat(getComputedStyle(sec).getPropertyValue("--gutter")) / 2 || 24;
const hang = ([x, y], [u, v], sag) => `C${x + (u - x) * 0.3} ${y + (v - y) * 0.3 + sag} ${x + (u - x) * 0.7} ${y + (v - y) * 0.7 + sag} ${u} ${v}`;
const fall = ([x, y], [u, v]) => `C${x} ${y + (v - y) * 0.55} ${u} ${v - (v - y) * 0.55} ${u} ${v}`;
const key = (sec) => spot(sec, ".last-key", 0.467, 0)[0];
const threads = [
  [story, (w, h, g) => { const from = [(parseFloat(story.dataset.thread) || 0.78) * w, 0], key = spot(story, ".sheet-key", 0.5, 0.05), low = [g, key[1] + 190]; return `M${from}${hang(from, key, 46)}${fall(key, low)}L${g} ${h}`; }],
  [choir, (w, h, g) => { const mid = spot(choir, ".song-wave", 0, 0.5)[1]; return `M${g} 0L${g} ${mid}M${w - g} ${mid}L${w - g} ${h}`; }],
  [wall, (w, h, g) => `M${w - g} 0C${w - g - 5} ${h * 0.3} ${w - g + 5} ${h * 0.7} ${w - g} ${h}`],
  [jaffa, (w, h, g) => `M${w - g} 0L${w - g} ${h}`],
  [print, (w, h, g) => { const to = key(last); return `M${w - g} 0L${w - g} ${h * 0.35}C${w - g} ${h * 1.12} ${to + (w - to) * 0.45} ${h * 0.9} ${to} ${h}`; }],
  [last, (w, h, g) => { const to = key(last); return `M${to} 0L${to} ${spot(last, ".last-key", 0.467, 0.02)[1]}`; }],
].filter(([s]) => s).map(([sec, path]) => {
  const svg = document.createElementNS(NS, "svg"), lines = ["under", ""].map((c) => { const p = document.createElementNS(NS, "path"); if (c) p.setAttribute("class", c); svg.append(p); return p; });
  svg.setAttribute("class", "page-thread"); svg.setAttribute("aria-hidden", "true"); sec.append(svg);
  return { sec, path, lines, svg, size: "" };
});
const STEPS = 24;      // points measured on a thread: each one walks the whole path, so few of them
function lay() {
  for (const t of threads) {
    const w = t.sec.clientWidth, h = t.sec.offsetHeight, size = w + "x" + h + (t.sec.dataset.thread ?? ""); t.top = t.sec.getBoundingClientRect().top + scrollY; if (size === t.size) continue; t.size = size; t.h = h;
    let d; try { d = t.path(w, h, edge(t.sec)); } catch (e) { console.warn("No thread here:", e.message); continue; }
    for (const p of t.lines) p.setAttribute("d", d);
    t.long = t.lines[1].getTotalLength(); t.low = [0]; for (let i = 1; i <= STEPS; i++) t.low.push(Math.max(t.low[i - 1], t.lines[1].getPointAtLength(t.long * i / STEPS).y)); t.shown = -1;
  }
  sew();
}
/** it is drawn as far down as two thirds of the screen */
function sew() {
  asked = false; const head = scrollY + innerHeight * 0.68;
  for (const t of threads) {
    if (!t.long) continue; let k = STEPS; const y = head - t.top; if (!calm && y < t.h) { k = t.low.findIndex((v) => v > y); if (k < 0) k = STEPS; else if (k > 0) k -= (t.low[k] - y) / Math.max(t.low[k] - t.low[k - 1], 1); }
    if (Math.abs(k - t.shown) < 0.01) continue; t.shown = k;
    for (const p of t.lines) { p.style.strokeDasharray = `${t.long * k / STEPS} ${t.long + 9}`; p.style.opacity = k > 0.05 ? "" : 0; }
  }
}
let asked = false; const ask = () => { if (!asked) { asked = true; requestAnimationFrame(sew); } };

/* ---------- the choir: how loud it sings is how far the thread swings ---------- */
function sing() {
  const a = $("audio[data-wave]"); if (!a) return;
  const wave = [...a.dataset.wave].map(Number), say = rtl ? ["شغّل المقطع", "أوقف المقطع", "موضع المقطع"] : ["Play the clip", "Pause the clip", "Place in the clip"], box = a.parentElement, make = (html) => { const t = document.createElement("template"); t.innerHTML = html; return t.content.firstElementChild; };
  const btn = make('<button type="button" class="btn song-btn"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="play" d="M7 4v16l13-8z"/><path class="pause" d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg></button>');
  const song = make('<div class="song-wave"><canvas aria-hidden="true"></canvas><input type="range" min="0" max="24" step="0.1" value="0"></div>'), foot = make('<div class="song-foot"><span class="song-time" aria-hidden="true"></span></div>');
  const cv = $("canvas", song), bar = $("input", song), time = $(".song-time", foot), g = cv.getContext("2d"), note = $(".note", box); bar.setAttribute("aria-label", say[2]);
  const num = (s) => { s = Math.floor(s); return rtl ? "٠:" + (s < 10 ? "٠" : "") + s.toLocaleString("ar-EG") : "0:" + String(s).padStart(2, "0"); };
  let swing = 0, then = 0, turn = 0, busy = false;
  const loud = (u) => { const i = u * (wave.length - 1), k = Math.floor(i), f = i - k; return (wave[k] + ((wave[k + 1] ?? wave[k]) - wave[k]) * f * f * (3 - 2 * f)) / 8; };
  function draw() {
    const d = Math.min(2, devicePixelRatio || 1), w = song.clientWidth, h = song.clientHeight; if (!w) return; if (cv.width !== Math.round(w * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    g.setTransform(rtl ? -d : d, 0, 0, d, rtl ? w * d : 0, 0); g.clearRect(0, 0, w, h); g.lineCap = g.lineJoin = "round";
    const at = Number(bar.value) / 24, near = (u) => Math.exp(-(((u - at) * 9) ** 2)), waves = clamp(w / 24, 22, 60);
    const line = (from, to, off) => { g.beginPath(); for (let x = from; x <= to; x += 2) { const u = x / w, open = Math.min(1, u * 14, (1 - u) * 14), y = h / 2 + Math.sin(u * waves * 6.283) * Math.cos(turn * (1 + u)) ** (swing ? 1 : 0) * loud(u) * open * h * (0.34 + 0.14 * swing * near(u)); g[x === from ? "moveTo" : "lineTo"](x, y + off); } g.stroke(); };
    g.lineWidth = 3.5; g.strokeStyle = "#0006"; line(0, w, 4); g.lineWidth = 3; g.strokeStyle = "#8f3a35"; line(at * w, w, 0); g.strokeStyle = "#ee4a34"; if (at > 0) line(0, at * w, 0);
    time.textContent = num(Number(bar.value)) + " / " + num(24); bar.setAttribute("aria-valuetext", num(Number(bar.value)));
  }
  function tick(now) {
    const dt = Math.min((now - (then || now)) / 1000, 0.1); then = now; const on = !a.paused; if (on) bar.value = a.currentTime;
    if (!calm) { swing += ((on ? 1 : 0) - swing) * (1 - Math.exp(-dt * 5)); turn += dt * 11 * swing; if (!on && swing < 0.02) { swing = 0; turn = 0; } }
    draw(); busy = on || swing > 0; if (busy) requestAnimationFrame(tick);
  }
  const wake = () => { btn.setAttribute("aria-label", say[a.paused ? 0 : 1]); btn.classList.toggle("on", !a.paused); if (!busy) { busy = true; then = 0; requestAnimationFrame(tick); } };
  btn.addEventListener("click", () => { if (a.paused) a.play().catch(wake); else a.pause(); }); for (const e of ["play", "pause", "ended"]) a.addEventListener(e, wake);
  a.addEventListener("error", () => { btn.remove(); song.replaceWith(a); });
  bar.addEventListener("input", () => { a.currentTime = Number(bar.value); draw(); });
  box.prepend(btn); a.replaceWith(song); note.replaceWith(foot); foot.append(note); new ResizeObserver(draw).observe(song); wake();
}

/* ---------- the cloth: fourteen motifs, stitched cross by cross; pick one for its reading ---------- */
async function cloth(book) {
  const { colors, motifs } = await (await fetch(root + "assets/tatreez.json")).json(), list = document.createElement("ul"), cap = $("figcaption", book); list.className = "motifs"; cap.textContent = cap.dataset.tip; cap.setAttribute("aria-live", "polite");
  /** One motif, stitch by stitch on a canvas of its own. */
  const sew = (cv, { grid }, size) => {
    const most = Math.max(...grid.map((r) => r.length)), s = Math.floor(size / Math.max(grid.length, most)), x0 = (size - s * most) / 2, y0 = (size - s * grid.length) / 2, dots = []; cv.width = cv.height = size;
    grid.forEach((row, y) => [...row].forEach((c, x) => { if (colors[c]) dots.push([x0 + x * s, y0 + y * s, colors[c]]); })); const g = cv.getContext("2d");
    return { done: 0, at: 0, to(k) { const m = Math.round(dots.length * clamp(k)); g.lineCap = "round"; g.lineWidth = s * 0.25; for (; this.done < m; this.done++) { const [x, y, c] = dots[this.done], p = s * 0.16; g.strokeStyle = c; g.beginPath(); g.moveTo(x + p, y + p); g.lineTo(x + s - p, y + s - p); g.moveTo(x + s - p, y + p); g.lineTo(x + p, y + s - p); g.stroke(); } } };
  };
  const hoop = document.createElement("div"), big = document.createElement("canvas"), read = document.createElement("p"); hoop.className = "hoop"; big.setAttribute("aria-hidden", "true"); read.setAttribute("aria-live", "polite"); hoop.append(big, read); cap.removeAttribute("aria-live"); let large;
  /** The picked one is stitched large, with its name and its reading beside it. */
  function pick(mo, done) {
    const name = document.createElement("b"), other = document.createElement("bdi"), dot = document.createElement("i"); name.textContent = rtl ? mo.name_ar : mo.name; other.textContent = rtl ? mo.name : mo.name_ar; other.lang = rtl ? "en" : "ar"; dot.textContent = " · ";
    read.replaceChildren(name, dot, other, document.createElement("br"), rtl ? mo.reading_ar : mo.reading); large = sew(big, mo, 560); if (calm || done) large.to(1); else { large.at = performance.now(); run(); }
  }
  const work = motifs.map((mo) => {
    const li = document.createElement("li"), b = document.createElement("button"), cv = document.createElement("canvas"); b.type = "button"; b.setAttribute("aria-pressed", "false"); b.setAttribute("aria-label", rtl ? mo.name_ar : mo.name); b.append(cv); li.append(b); list.append(li);
    b.addEventListener("click", () => { for (const o of list.querySelectorAll("button")) o.setAttribute("aria-pressed", String(o === b)); pick(mo); });
    return sew(cv, mo, 224);
  });
  let going = false; const run = () => { if (!going) { going = true; requestAnimationFrame(tick); } };
  function tick(now) { let left = false; for (const o of [...work, large]) if (o?.at) { const k = (now - o.at) / (o === large ? 1100 : 750); o.to(k); if (k < 1) left = true; else o.at = 0; } going = left; if (left) requestAnimationFrame(tick); }
  cap.after(hoop, list); book.classList.add("book-on"); lay(); const first = () => { list.querySelector("button").setAttribute("aria-pressed", "true"); pick(motifs[0], true); };
  first(); if (calm) for (const o of work) o.to(1); else new IntersectionObserver(([e], io) => { if (!e.isIntersecting) return; io.disconnect(); const t = performance.now(); work.forEach((o, i) => { o.at = t + i * 70; }); run(); }, { rootMargin: "0px 0px -12% 0px" }).observe(list);
}

/* ---------- a flag or a language: she hands you her postcard in it ---------- */
let birds = null;                                         // the flags as birds (flock.js), once the wall is near
function cards() {
  const box = $(".postcard"), flags = $(".flags"), langs = [...document.querySelectorAll(".langs button")]; if (!box) return; const tip = $("img", box).dataset.alt, count = new Map(); let want = 0;
  async function hand(b) {
    if (!b?.dataset.card) return; const img = new Image(700, 540), mine = ++want; img.src = `${root}assets/cards/${b.dataset.card}.webp`; img.alt = tip + b.title;
    try { await img.decode(); } catch (e) { console.warn("That postcard did not come:", e.message); return; } if (mine !== want) return;
    img.className = "new"; img.style.setProperty("--tilt", (Math.random() * 4 - 2).toFixed(2) + "deg"); for (const o of box.children) o.alt = ""; box.append(img); while (box.children.length > 3) box.firstElementChild.remove();
  }
  flags.addEventListener("click", ({ target: li }) => { if (!li.dataset.l) return; const all = li.dataset.l.split(" ").map((i) => langs[i]).filter((b) => b.dataset.card), n = count.get(li) ?? 0; if (li.dataset.c) all.sort((a, b) => (b.dataset.card === li.dataset.c) - (a.dataset.card === li.dataset.c)); count.set(li, n + 1); $(".mine", flags)?.classList.remove("mine"); li.classList.add("mine"); birds?.home(); (birds?.carry(li) ?? Promise.resolve()).then(() => hand(all[n % all.length])); });   // tap again for its next language
  for (const b of langs) b.addEventListener("click", () => hand(b));
}

sing(); cards();
if (wall) addEventListener("scroll", () => $(".flags").firstElementChild.classList.add("up"), { once: true, passive: true });      // the first scroll fetches the sheet of flags, so nobody meets grey boxes
if (wall) new IntersectionObserver(([e], io) => { if (!e.isIntersecting) return; io.disconnect(); const all = [...$(".flags").children];      // they are drawn when they are near, a row at a time
  (function row() { for (const li of all.splice(0, 24)) li.classList.add("up"); if (all.length) requestAnimationFrame(row); })(); }, { rootMargin: "1600px 0px" }).observe(wall);
if (wall && !calm) new IntersectionObserver(async ([e], io) => {      // every flag is a bird: they fly once by themselves when the wall is met, and again when asked
  if (!e.isIntersecting) return; io.disconnect(); const ul = $(".flags"), b = $(".fly", wall), word = b.textContent, still = matchMedia("(prefers-reduced-motion: reduce)"); b.hidden = false;
  try { const { flock } = await import("./flock.js?v=17a20547"); birds = flock(ul, root, { rtl, card: $(".postcard"), onstate: (up) => { b.textContent = up ? b.dataset.home : word; } }); if (!birds) throw new Error("no WebGL 2"); await birds.prepare(); }
  catch (x) { console.warn("The flags stay on the wall:", x.message); birds = null; b.hidden = true; return; }
  let met = still.matches, wait = 0; b.addEventListener("click", () => { met = true; if (birds.flying) birds.home(); else birds.fly(); }); ul.addEventListener("click", () => { met = true; });
  new IntersectionObserver(([v], o) => { clearTimeout(wait); if (met) return o.disconnect(); if (v.intersectionRect.height > innerHeight * 0.55) wait = setTimeout(() => { if (!met) { met = true; birds.fly(); } }, 700); }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20) }).observe(ul);
}, { rootMargin: "1200px 0px" }).observe(wall);
const book = $(".book"); if (book) new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); cloth(book).catch((x) => { console.warn("The still cloth stays:", x.message); book.classList.add("book-off"); }); } }, { rootMargin: "900px 0px" }).observe(book);
lay(); addEventListener("scroll", ask, { passive: true }); new ResizeObserver(lay).observe(document.body); document.fonts?.ready.then(lay);

// "Take the key.": the key on the thread is the button too, for whoever takes the words at their word
if (last) $(".last-key", last).addEventListener("click", () => $(".cta .btn", last).click());
/* ---------- the end: the windows of the road come home ---------- */
if (last && !calm && !matchMedia("(prefers-reduced-motion: reduce)").matches) new IntersectionObserver(async ([e], io) => {
  if (!e.isIntersecting) return; io.disconnect(); const seen = () => { const r = last.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; };
  try {
    const { comehome } = await import("./comehome.js?v=17a20547"), places = [...document.querySelectorAll(".road .place")].map((p) => ({ name: $("h3", p).textContent, src: $(".was img", p).currentSrc || $(".was img", p).src }));
    const home = await comehome(last, root, places, { rtl, late: seen }); if (!home) return;
    new IntersectionObserver(([v]) => { if (v.intersectionRect.height > innerHeight * 0.6) home.play(); else if (!v.isIntersecting) home.rest(); }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20) }).observe(last);
  } catch (x) { console.warn("The last window is there already:", x.message); }
}, { rootMargin: "4200px 0px" }).observe(last);
