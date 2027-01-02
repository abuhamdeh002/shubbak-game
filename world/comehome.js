// The foot of the page: today there is only a wall. The windows of the road fly in, each still showing its own town; where one
// lands it is a hole onto home, the way a window is in the game. When the last one lies, with him in it, the frames melt and Sitti's
// window stands whole: the still picture that was under it all the time. It plays once. If anything fails, that picture is simply there.
const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b), soft = (k) => k * k * (3 - 2 * k), out = (k) => 1 - (1 - k) ** 4;
const BAR = 34, RIM = 7, BAND = 11, FLY = 1.15, NEXT = 0.42, LAST = 0.5, SEEN = 0.55, MELT = 1.1;      // sizes in units of the picture, times in seconds
const COLS = 13, WALK = 45, STRIDE = 10.3, HIM = [84, 114.2], PACE = 150;                                  // his sheet: thirteen in a row, eight steps from the 45th
// where each window comes to lie: [x, y, w, h], and from where it comes, in screens. The order is the road's: Gaza is its end, and he is in it.
const WIDE = { size: [1600, 900], low: 0.5, seat: [1076, 706], lamp: [1160, 640], walk: 118, wins: [[760, 70, 330, 330, 0.1, -1.1], [1060, 36, 330, 300, 0.5, -1], [1350, 130, 240, 440, 1, -0.2], [750, 360, 390, 490, 0.15, 1.1], [1000, 300, 410, 220, 1, 0.4], [928, 443, 490, 324, 0.75, 0.9]] };
const TALL = { size: [720, 1280], low: 1, seat: [360, 1136], lamp: [470, 1090], walk: 118, wins: [[130, 690, 300, 210, -1.1, 0.1], [400, 682, 280, 220, 1.1, 0], [470, 776, 200, 350, 1.2, 0.3], [60, 840, 270, 390, -1.2, 0.4], [300, 862, 250, 190, 1.1, 0.5], [206, 893, 440, 304, 0.2, 1.1]] };

const picture = async (src) => { const r = await fetch(src); if (!r.ok) throw new Error(r.status + " " + src); return createImageBitmap(await r.blob()); };      // unpacked beside the page's own work
const turn = () => new Promise((ok) => setTimeout(ok, 24));                                                // one small piece of work, then the page has its turn
const shown = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));                // a picture that is painted over before it was shown is never drawn
const sheet = (w, h) => { const c = document.createElement("canvas"); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };

/** scene: the section. places: [{ name, src }], six, in the road's order. Resolves when the first picture of it is painted; then play() may be called. */
export async function comehome(scene, root, places, { rtl = false, late = () => false } = {}) {
  const view = scene.querySelector(".scene-view"), words = [...scene.querySelector(".wrap").children];
  const tall = matchMedia("(max-aspect-ratio: 17/20)").matches, L = tall ? TALL : WIDE, [PW, PH] = L.size;
  const [home, bare, wood, boy] = await Promise.all([tall ? "relight/media/home-open-tall.webp?v=f8888890" : rtl ? "relight/media/home-open-ar.webp?v=f03ffeed" : "relight/media/home-open.webp?v=4bc12aa9", tall ? "relight/media/today-tall.webp?v=ff1a5356" : "relight/media/today.webp?v=f589933e", "world/wood.webp?v=d3ac30ea", "world/boy.webp?v=b8b7b86f"].map((f) => picture(root + f)));
  await document.fonts?.load('600 18px "Readex Pro"', places.map((p) => p.name).join(""));
  const cv = document.createElement("canvas"), g = cv.getContext("2d", { alpha: false }); cv.className = "comehome"; let W, H, D, k, X, Y, wins, night, asleep = true, t0 = 0, then = 0, over = false;

  /** The frame of a window, with its town in it: painted once, then only moved. */
  async function frame(rect, { name, src }, s) {
    const [, , w, h] = rect, pad = 40, town = await picture(src), iw = w - 2 * RIM, ih = h - BAR - RIM, sw = Math.min(town.width, iw / ih * town.height), sh = sw * ih / iw; await turn();
    const c = sheet((w + 2 * pad) * s, (h + 2 * pad) * s), q = c.getContext("2d"); q.scale(s, s); q.translate(pad, pad);
    q.save(); q.shadowColor = "#0a0814cc"; q.shadowBlur = 26 * s; q.shadowOffsetY = 12 * s; q.fillStyle = "#1c120d"; q.fillRect(0, 0, w, h); q.restore();
    q.save(); q.beginPath(); q.rect(0, 0, w, h); q.rect(RIM, BAR, w - 2 * RIM, h - BAR - RIM); q.clip("evenodd"); for (let y = 0; y < h; y += wood.height / 2) for (let x = 0; x < w; x += wood.width / 2) q.drawImage(wood, x, y, wood.width / 2, wood.height / 2);      // laid as planks: a pattern makes the page wait for the graphics card
    q.fillStyle = "#1a0d0899"; q.fillRect(0, 0, w, h); q.restore(); q.strokeStyle = "#0b0706"; q.lineWidth = 1.5; q.strokeRect(0.75, 0.75, w - 1.5, h - 1.5); q.strokeRect(RIM, BAR, w - 2 * RIM, h - BAR - RIM);
    q.fillStyle = "#8d8a96"; for (const x of [8, w - 8]) { q.beginPath(); q.arc(x, 8, 2, 0, 7); q.fill(); }
    q.imageSmoothingQuality = "high"; q.drawImage(town, (town.width - sw) / 2, (town.height - sh) / 2, sw, sh, RIM, BAR, iw, ih); town.close();
    q.fillStyle = "#160f1c"; q.fillRect(RIM, BAR, w - 2 * RIM, BAND);                    // her needlework under the bar
    for (let x = RIM + 5; x < w - RIM - 8; x += 13) { q.fillStyle = "#c8322b"; q.fillRect(x + 3, BAR + 1, 3, 9); q.fillRect(x, BAR + 4, 9, 3); q.fillStyle = "#f0b04a"; q.fillRect(x + 3, BAR + 4, 3, 3); }
    const label = sheet(w * s, BAR * s), b = label.getContext("2d"); b.scale(s, s); b.font = '600 18px "Readex Pro", sans-serif'; b.fillStyle = "#f6ecd8"; b.textBaseline = "middle"; b.direction = rtl ? "rtl" : "ltr"; b.textAlign = rtl ? "right" : "left"; b.fillText(name, rtl ? w - 20 : 20, BAR / 2 + 1);
    await turn(); return { full: c, label, pad };
  }

  async function measure() {
    W = view.clientWidth; H = view.clientHeight; D = Math.min(devicePixelRatio || 1, 2, 2560 / W); cv.width = Math.round(W * D); cv.height = Math.round(H * D);
    k = Math.max(W / PW, H / PH); X = (W - PW * k) / 2; Y = (H - PH * k) * L.low;
    const box = view.getBoundingClientRect(); words.at = words.map((e) => { const r = e.getBoundingClientRect(); return [r.left - box.left, r.top - box.top, r.right - box.left, r.bottom - box.top]; });
    const under = tall ? (Math.max(...words.at.map((r) => r[3])) + 10 - Y) / k : 0;      // on a phone the words are above: no window lands on them
    wins = []; for (const [i, [x, y, w, h, fx, fy]] of L.wins.entries()) { const top = Math.max(y, under), r = [rtl ? PW - x - w : x, top, w, Math.max(h - (top - y), 120)]; wins.push({ r, from: [rtl ? -fx : fx, fy], at: i * NEXT + (i === L.wins.length - 1 ? LAST : 0), turn: (i % 2 ? 1 : -1) * (0.1 + 0.03 * i), ...await frame(r, places[i], k * D) }); }
    const c = sheet(9 * 150, 204), q = c.getContext("2d"); for (let i = 0; i < 9; i++) { const cell = i ? WALK + i - 1 : 0; q.drawImage(boy, cell % COLS * 150, Math.floor(cell / COLS) * 204, 150, 204, i * 150, 0, 150, 204); }
    q.globalCompositeOperation = "source-atop"; q.fillStyle = "#1a14263d"; q.fillRect(0, 0, c.width, 204); night = await createImageBitmap(c); boy.close();
  }

  /** The whole room or the bare wall, or the part of it that shows in r. */
  function lay(im, r = [0, 0, PW, PH], flip = false) { const s = im.width / PW; g.save(); if (flip) { g.translate(PW, 0); g.scale(-1, 1); } g.drawImage(im, ...r.map((v) => v * s), ...r); g.restore(); }

  /** He, in the light of the evening: pose 0 stands, 1 to 8 walk. */
  function him(x, foot, pose, alpha = 1, on = g) { on.save(); on.globalAlpha = alpha; on.translate(x, foot); if (rtl) on.scale(-1, 1); on.drawImage(night, pose * 150, 0, 150, 204, -HIM[0] / 2, -HIM[1] + 0.6, ...HIM); on.restore(); }

  function draw(t) {
    const end = wins.at(-1).at + FLY, whole = soft(clamp((t - end - SEEN) / MELT)), way = rtl ? -1 : 1, seat = rtl ? PW - L.seat[0] : L.seat[0], went = clamp((t - end - 0.1) * PACE, 0, L.walk), sits = clamp((t - end - 0.1 - L.walk / PACE) / 0.3), pose = went > 0 && went < L.walk ? 1 + Math.floor(went / STRIDE) % 8 : 0;
    g.setTransform(D * k, 0, 0, D * k, D * X, D * Y); g.globalAlpha = 1; g.imageSmoothingQuality = "high";
    lay(bare, undefined, rtl); g.fillStyle = "#0d122673"; g.fillRect(-PW, -PH, 3 * PW, 3 * PH);           // the wall of today is cold
    for (const [i, v] of wins.entries()) {
      const p = (t - v.at) / FLY; if (p <= 0) continue;
      const [x, y, w, h] = v.r, e = out(clamp(p)), far = 1 - e, size = 1 + 0.75 * far, inner = [x + RIM, y + BAR, w - 2 * RIM, h - BAR - RIM], here = soft(clamp((t - v.at - FLY * 0.72) / 0.8));
      const cx = x + w / 2 + v.from[0] * far * W / k * 0.8, cy = y + h / 2 + (v.from[1] * far + Math.sin(Math.PI * e) * -0.05) * H / k * 0.8;
      g.save(); g.translate(cx, cy); g.rotate(v.turn * far * 1.6); g.scale(size, size); g.translate(-w / 2, -h / 2);
      g.globalAlpha = clamp(p * 6); g.drawImage(v.full, -v.pad, -v.pad, w + 2 * v.pad, h + 2 * v.pad);
      const a = [X + (cx - w * size / 2) * k, Y + (cy - h * size / 2) * k, X + (cx + w * size / 2) * k, Y + (cy - h * size / 2 + BAR * size + 12) * k];
      v.said = !words.at.some((r) => a[0] < r[2] && a[2] > r[0] && a[1] < r[3] && a[3] > r[1]); if (v.said) g.drawImage(v.label, 0, 0, w, BAR);      // never a name on the page's own words
      if (here > 0) { g.restore(); g.save(); g.globalAlpha = here; lay(home, inner); if (here < 1) { g.globalCompositeOperation = "lighter"; g.globalAlpha = Math.sin(Math.PI * here) * 0.4; g.fillStyle = "#ffb85c"; g.fillRect(...inner); } }
      if (i === wins.length - 1 && (here > 0 || p >= 1)) {                                                                // he walks in his window, and is only ever seen inside one; while it flies he is painted in it (a tilted cut-out costs a browser 0.1 s)
        g.restore(); g.save();
        if (p < 1) { g.translate(cx, cy); g.scale(size, size); g.translate(-x - w / 2, -y - h / 2); }
        g.beginPath(); g.rect(...inner); g.clip(); if (!whole && sits < 1) him(seat - way * (L.walk - went), L.seat[1], pose, 1 - sits);
      }
      g.restore();
    }
    if (whole > 0) {
      g.globalAlpha = whole; lay(home); if (sits < 1) him(seat - way * (L.walk - went), L.seat[1], pose, 1 - sits);
      const lx = rtl ? PW - L.lamp[0] : L.lamp[0], glow = g.createRadialGradient(lx, L.lamp[1], 0, lx, L.lamp[1], 760), f = Math.sin(Math.PI * whole);      // the lamp is lit
      for (const [at, al] of [[0, 0.55], [0.12, 0.34], [0.3, 0.17], [0.6, 0.05], [1, 0]]) glow.addColorStop(at, `rgba(255,184,92,${al})`);
      g.globalCompositeOperation = "lighter"; g.globalAlpha = f; g.fillStyle = glow; g.fillRect(-PW, -PH, 3 * PW, 3 * PH); g.globalCompositeOperation = "source-over";
    }
    scene.classList.toggle("sits", sits > 0); return whole >= 1 && sits >= 1;
  }

  function finish() { over = true; watch.disconnect(); cv.remove(); scene.classList.remove("coming"); scene.classList.add("came"); for (const b of [home, bare, wood, night]) b.close(); }
  function tick(now) { if (over || asleep) return; t0 += Math.min((now - (then || now)) / 1000, 0.1); then = now; if (draw(t0)) finish(); else requestAnimationFrame(tick); }
  const watch = new ResizeObserver(() => { if (!over && (view.clientWidth !== W || view.clientHeight !== H)) finish(); });      // another size: the still picture is there

  await measure();
  { const v = wins.at(-1), [x, y, w, h] = v.r, q = v.full.getContext("2d"); q.save(); q.beginPath(); q.rect(RIM, BAR, w - 2 * RIM, h - BAR - RIM); q.clip(); him((rtl ? PW - L.seat[0] + L.walk : L.seat[0] - L.walk) - x, L.seat[1] - y, 0, 1, q); q.restore(); }
  // then every kind of drawing once, one a frame, on a dot nobody sees: a browser draws only what is on the screen, so nothing is new while they fly
  cv.style.cssText = "position: fixed; inset: 0 auto auto 0; width: 8px; height: 8px; opacity: .008; z-index: 99; pointer-events: none"; cv.setAttribute("aria-hidden", "true"); document.body.append(cv);
  const end = wins.at(-1).at + FLY; for (const t of [...wins.flatMap((v) => [v.at + FLY * 0.4, v.at + FLY]), end + 0.4, end + SEEN + 0.2, end + SEEN + MELT / 2, end + 1.05, 0]) { draw(t); await shown(); }
  cv.remove(); cv.style.cssText = "";
  if (late()) return null;                                                                                   // whoever is there already keeps the picture they are looking at
  scene.classList.add("coming"); view.append(cv); watch.observe(view);
  return { play() { if (asleep && !over) { asleep = false; then = 0; requestAnimationFrame(tick); } }, rest() { asleep = true; }, finish };
}
