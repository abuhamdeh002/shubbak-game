// The flags are birds. Each folds down its middle and flies, Palestine first: one flock, a dove, the key, the window it opens; then every flag goes home.
// One canvas over the page, one draw call for the birds and one for their shadows on the paper. At rest the flags are plain page elements again.
const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b), mix = (a, b, k) => a + (b - a) * k, ease = (k) => (k = clamp(k)) * k * (3 - 2 * k);
const FAR = 1000, COLS = 16, ROWS = 16, PER = 12;      // the eye's height over the paper in px; the sheet of flags; numbers to a bird
const DOVE = 5.2, KEY = 10.4, WINDOW = 14.4, HOME = 19.2;            // seconds

/* ---------- drawings the flock fills, in a box of 100; each part moves by itself ---------- */
const arch = (c, l, r, top, foot) => { c.moveTo(l, foot); c.lineTo(l, top + (r - l) / 2); c.arc((l + r) / 2, top + (r - l) / 2, (r - l) / 2, Math.PI, 0); c.lineTo(r, foot); c.closePath(); };
const leaf = (side) => (c) => {
  c.lineWidth = 1.6; c.beginPath(); const x = side < 0 ? [29, 49] : [71, 51], q = side < 0 ? [Math.PI, 1.5 * Math.PI] : [0, 1.5 * Math.PI];
  c.moveTo(x[1], 13); c.lineTo(x[1], 87); c.lineTo(x[0], 87); c.lineTo(x[0], 34); c.arc(50, 34, 21, ...q, side > 0);
  for (const y of [34, 52, 70]) { c.moveTo(x[0], y); c.lineTo(x[1], y); } c.moveTo((x[0] + x[1]) / 2, 17); c.lineTo((x[0] + x[1]) / 2, 87); c.stroke();
};
const path = (d) => (c) => c.fill(new Path2D(d), "evenodd");
const SHAPES = {
  dove: { heart: [50, 40], parts: [                                    // seen from above, flying up the page
    path("M50 13C54 13 57 17 57 22C60 30 60 48 56 60L64 86C59 90 55 91 50 91C45 91 41 90 36 86L44 60C40 48 40 30 43 22C43 17 46 13 50 13Z"),
    path("M40 30C32 20 16 18 -8 38C2 37 6 40 9 45C14 42 18 44 21 50C27 47 34 50 41 53Z"), path("M60 30C68 20 84 18 108 38C98 37 94 40 91 45C86 42 82 44 79 50C73 47 66 50 59 53Z")] },
  key: { heart: [18, 33], parts: [path("M18 33A17 17 0 1 0 18 67A17 17 0 1 0 18 33ZM18 41A9 9 0 1 1 18 59A9 9 0 1 1 18 41ZM34 46H97V54H34ZM38 42H43V58H38ZM73 54H80V72H73ZM86 54H95V72H86ZM80 60H86V65H80Z")] },
  window: { heart: [50, 7], parts: [(c) => { c.lineWidth = 4.5; c.beginPath(); arch(c, 24, 76, 8, 93); c.stroke(); c.fillRect(17, 92, 66, 4); }, leaf(-1), leaf(1)] },
};

/** n points spread evenly over a drawing: [x, y, part], in order round its middle, so a bird keeps its side from shape to shape */
function fill({ parts, heart }, n) {
  const R = 96, u = 120 / R, cv = Object.assign(document.createElement("canvas"), { width: R, height: R }), c = cv.getContext("2d", { willReadFrequently: true }), X = [], Y = [], Q = [];
  parts.forEach((draw, part) => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, R, R); c.setTransform(R / 120, 0, 0, R / 120, R / 12, R / 12); draw(c); const d = c.getImageData(0, 0, R, R).data; for (let i = 0; i < R * R; i++) if (d[i * 4 + 3] > 127) { X.push((i % R + 0.5) * u - 10); Y.push((Math.floor(i / R) + 0.5) * u - 10); Q.push(part); } });
  const m = X.length, x = Float32Array.from(X), y = Float32Array.from(Y), q = Uint8Array.from(Q), far = new Float32Array(m).fill(1e9), out = []; let at = 0;
  while (out.length < n) {                              // each time the spot farthest from all that are taken
    const px = x[at], py = y[at], pq = q[at]; out.push([px, py, pq]); let best = -1;
    for (let i = 0; i < m; i++) { const dx = x[i] - px, dy = y[i] - py, d = dx * dx + dy * dy + (q[i] === pq ? 0 : 6); if (d < far[i]) far[i] = d; if (far[i] > best) { best = far[i]; at = i; } }
  }
  out.sort((a, b) => Math.atan2(a[1] - 50, a[0] - 50) - Math.atan2(b[1] - 50, b[0] - 50));
  out.gap = Math.sqrt(m / n) * u; out.heart = out.reduce((b, p, i) => Math.hypot(p[0] - heart[0], p[1] - heart[1]) < Math.hypot(out[b][0] - heart[0], out[b][1] - heart[1]) ? i : b, 0);
  return out;
}

const VS = `#version 300 es
layout(location=0) in vec2 g; layout(location=1) in vec4 A; layout(location=2) in vec4 B; layout(location=3) in vec4 C;
uniform vec2 view; uniform float shade, now; out vec3 at; out vec2 uv; out vec2 q; flat out vec3 k;
void main() {
  float w = B.y * .5, a = abs(g.x), v = g.y * .5 + .5, spine = max(0., 1. - a / .17), fold = B.z;
  vec3 flag = vec3(g.x, g.y * .75, 0.);
  // the same sheet of cloth, drawn out to two wings, a head and a tail
  float lead = mix(.40, -.12, pow(a, 1.5)) + .26 * sin(3.1416 * a) + spine * .5, trail = mix(-.36, -.2, a) - .1 * sin(9.4 * a) * a - spine * .62;
  float up = C.y * sin(C.x - a * 1.1) + .12, reach = 1.28 * a;
  vec3 bird = vec3(sign(g.x) * reach * cos(up), mix(trail, lead, v) - .12 * a * abs(sin(up)), reach * sin(up));
  vec3 p = mix(flag, bird, fold); p.z += .55 * sin(3.1416 * fold) * a * (1. - .5 * fold);                  // it closes a little like a book on the way
  p.z += B.w * .3 * (g.x * .5 + .5) * sin(g.x * 3.4 + g.y * 1.3 - now * 10. + C.z);
  p *= w; float cb = cos(B.x), sb = sin(B.x); p = vec3(p.x * cb - p.z * sb, p.y, p.x * sb + p.z * cb);
  float ch = cos(A.w), sh = sin(A.w); vec3 o = vec3(A.x + p.x * ch + p.y * sh, A.y + p.x * sh - p.y * ch, A.z + p.z);
  at = o; q = g; k = vec3(C.w, fold, C.z);
  uv = (vec2(mod(C.z, ${COLS}.), floor(C.z / ${COLS}.)) + clamp(vec2(g.x * .5 + .5, .5 - g.y * .5), .012, .988)) / vec2(${COLS}., ${ROWS}.);
  if (shade > 0.) { o.xy += o.z * vec2(.22, .42); k.x *= .2 / (1. + max(o.z, 0.) / 170.) * smoothstep(0., 14., o.z); o.z = 0.; }
  vec2 s = view * .5 + (o.xy - view * .5) * ${FAR}. / (${FAR}. - min(o.z, 820.));
  gl_Position = vec4(s.x / view.x * 2. - 1., 1. - s.y / view.y * 2., -o.z / 2000., 1.);
}`;
const FS = `#version 300 es
precision highp float; in vec3 at; in vec2 uv; in vec2 q; flat in vec3 k; uniform sampler2D sheet; uniform float shade; out vec4 c;
void main() {
  float rim = max(abs(q.x), abs(q.y));
  if (shade > 0.) { float a = k.x * (1. - smoothstep(.55, 1., rim) * .75); c = vec4(vec3(.10, .11, .17) * a, a); return; }
  vec3 n = normalize(cross(dFdx(at), dFdy(at))); if (n.z < 0.) n = -n;
  vec3 col = k.z < 0. ? vec3(.975, .95, .89) : texture(sheet, uv).rgb;
  if (k.z < 0. && q.x > .45 && q.y > .3) col = vec3(.80, .22, .17);                    // a letter, with its stamp
  float light = mix(1., .60 + .52 * max(0., dot(n, normalize(vec3(-.45, -.55, .9)))), clamp(length(n.xy) * 4., 0., 1.));
  col *= light; float px = fwidth(rim); col = mix(col, vec3(.10, .11, .17), smoothstep(1. - 1.6 * px, 1. - .4 * px, rim) * .55 * k.y);      // an ink line round it, so white wings show on paper
  col = mix(col, vec3(.10, .11, .17), (1. - smoothstep(0., .07, abs(q.x))) * .22 * k.y);                                                      // and the crease
  c = vec4(col, 1.) * k.x;
}`;
// what is seen when the flock's window opens: Jaffa, lit
const VP = `#version 300 es
layout(location=0) in vec2 g; uniform vec2 view; uniform vec4 box; out vec2 q; void main() { q = g; vec2 s = box.xy + g * box.zw; gl_Position = vec4(s.x / view.x * 2. - 1., 1. - s.y / view.y * 2., .5, 1.); }`;
const FP = `#version 300 es
precision highp float; in vec2 q; uniform vec4 box; uniform float open, iris, zoom; uniform sampler2D town; out vec4 c;
void main() {
  vec2 p = q * box.zw; float r = box.z, d = p.y < r - box.w ? length(p - vec2(0., r - box.w)) - r : abs(p.x) - r; d = max(d, length(p) - iris * (length(box.zw) + 4.));
  float a = clamp(.5 - d, 0., 1.) * smoothstep(0., .12, open); vec2 t = vec2(.5, .485) + q * vec2(box.z / box.w * .5625, 1.) * .47 * zoom;
  vec3 col = texture(town, t).rgb; float edge = smoothstep(-26., 0., d); c = vec4(mix(col * mix(.35, 1.08, open), vec3(.10, .11, .17), edge * .55) * a, a);
}`;

export function flock(box, root, { rtl = false, card = null, onstate = () => {} } = {}) {
  const cv = document.createElement("canvas"); cv.className = "flock"; cv.setAttribute("aria-hidden", "true");
  const gl = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: "high-performance" }); if (!gl) return null;      // the card the page already uses: another one would have to be woken
  const program = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); } gl.linkProgram(p); return new Proxy({}, { get: (m, n) => n === "p" ? p : (m[n] ??= gl.getUniformLocation(p, n)) }); };
  const birds = program(VS, FS), view = program(VP, FP), li = [...box.children], N = li.length, data = new Float32Array((N * 2) * PER);
  const NX = 16, NY = 6, grid = [], idx = [];
  for (let y = 0; y <= NY; y++) for (let x = 0; x <= NX; x++) grid.push(x / NX * 2 - 1, y / NY * 2 - 1);
  for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) { const i = y * (NX + 1) + x; idx.push(i, i + 1, i + NX + 1, i + 1, i + NX + 2, i + NX + 1); }
  const buffer = (kind, d, use) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, d, use); return b; };
  const many = gl.createVertexArray(); gl.bindVertexArray(many);
  buffer(gl.ARRAY_BUFFER, new Float32Array(grid), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const live = buffer(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, PER * 4, i * 16); gl.vertexAttribDivisor(i + 1, 1); }
  buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
  const one = gl.createVertexArray(); gl.bindVertexArray(one); buffer(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
  const picture = async (src, wide) => { const got = await fetch(src); if (!got.ok) throw new Error(got.status + " " + src); const img = await createImageBitmap(await got.blob(), wide ? { resizeWidth: wide, resizeQuality: "high" } : {}); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const s of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, s, gl.CLAMP_TO_EDGE); return t; };
  let sheet = null, town = null, shapes = null, ready = null;

  const rnd = (i, s) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
  const all = li.map((el, i) => ({ el, i, cell: +el.style.getPropertyValue("--x") + COLS * +el.style.getPropertyValue("--y"), mode: "home", x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, turn: 0, bank: 0, fold: 0, ripple: 0, beat: rnd(i, 1) * 6, amp: 0, size: 40, lag: rnd(i, 2), pull: mix(4.6, 7.4, rnd(i, 3)), far: Math.cbrt(rnd(i, 4)), ang: rnd(i, 5) * 6.283, tip: rnd(i, 6) * 2 - 1, letter: 0 }));
  let W = 0, H = 0, w = 40, t = 0, last = 0, on = false, going = false, k = 1, slow = 0, frames = 0, mx = -1e4, my = -1e4, base = null; const mid = { x: 0, y: 0, s: 0 }, say = document.querySelector(".flags-say"); let pinned = false;      // on a phone the card stays on the screen: the flock keeps under it

  function measure() {                                  // where each flag lives, from the wall's own corner; the wall is asked once a frame
    W = innerWidth; H = innerHeight; const b = box.getBoundingClientRect(); w = li[0].offsetWidth; const o = li[0].offsetParent === box ? [0, 0] : [box.offsetLeft, box.offsetTop];
    for (const f of all) { f.hx = f.el.offsetLeft - o[0] + w / 2; f.hy = f.el.offsetTop - o[1] + w * 0.375; }
    const cx = b.width / 2, cy = b.height / 2; [...all].sort((a, c) => Math.atan2(a.hy - cy, a.hx - cx) - Math.atan2(c.hy - cy, c.hx - cx)).forEach((f, i) => { f.rank = i; });
    pinned = !!say && getComputedStyle(say).position === "sticky"; const d = Math.min(devicePixelRatio || 1, 2) * k; cv.width = Math.round(W * d); cv.height = Math.round(H * d); cv.style.width = W + "px"; cv.style.height = H + "px";
  }
  const place = (now) => { base = box.getBoundingClientRect(); const top = clamp(Math.max(base.top, pinned ? say.getBoundingClientRect().bottom + 24 : 0), 0, H), foot = clamp(base.bottom, 0, H), s = Math.min(pinned ? W * 0.86 : base.width * 0.94, (foot - top) * 0.86, 640), x = base.left + base.width / 2, y = (top + foot) / 2, e = now ? 1 : 0.12; mid.x = mix(mid.x, x, e); mid.y = mix(mid.y, y, e); mid.s = mix(mid.s, s, e); mid.seen = foot - top; };

  /** where a bird of the flock wants to be, and which way it looks when it hovers there */
  function want(f, out) {
    const name = t < DOVE ? "" : t < KEY ? "dove" : t < WINDOW ? "key" : "window", dir = rtl ? -1 : 1;
    if (!name) {                                        // one cloud, turning over itself like starlings at dusk
      const s = t - f.lag * 0.45, R = Math.min(W, H) * 0.3 * f.far, a = f.ang + s * 1.1 + f.far * 1.6 * Math.sin(s * 0.9), flat = 0.5 + 0.35 * Math.sin(s * 1.3 + 1);
      const px = R * Math.cos(a) * 1.5, py = R * Math.sin(a) * flat, lean = 0.7 * Math.sin(s * 0.8);
      out[0] = W / 2 + W * 0.25 * Math.sin(s * 1.25 + (rtl ? 3.1 : 0)) + px * Math.cos(lean) - py * Math.sin(lean); out[1] = H / 2 + H * 0.24 * Math.sin(s * 1.9 + 0.6) + px * Math.sin(lean) + py * Math.cos(lean);
      out[2] = 210 + 130 * Math.sin(s * 1.1) + f.tip * 190; out[3] = 0; out[4] = w * 1.15; return;
    }
    const S = shapes[name]; let r = f.rank; if (f.i === 0) r = S.heart; else if (r === S.heart) r = all[0].rank;
    const rise = name === "dove" ? 120 : 60; let [x, y, part] = S[r], z = rise + f.tip * 14; const s = t - { dove: DOVE, key: KEY, window: WINDOW }[name]; out[3] = 0.9 * dir;
    if (name === "dove") {                              // all of them are one bird, and it beats its own wings
      const beat = Math.sin(s * 4.6), lean = 0.42 + 0.1 * Math.sin(s * 0.9), a = 0.12 + 0.85 * beat, side = part === 1 ? 41 : 59;
      if (part) { const d = x - side, bend = a - Math.abs(d) * 0.006; x = side + d * Math.cos(bend); z += Math.abs(d) / 100 * mid.s * Math.sin(bend) * 0.8; } z -= beat * 14; x = 50 + (x - 50) * 0.88; y = 50 + (y - 50) * 0.88;
      const u = x - 50, v = y - 50 + 2 * beat; x = 50 + u * Math.cos(lean) - v * Math.sin(lean); y = 50 + u * Math.sin(lean) + v * Math.cos(lean); out[3] = lean * dir; }
    if (name === "key") { const a = Math.PI * 2 * ease((s - 1.7) / 1.3), d = (y - 50) / 100 * mid.s; y = 50 + (y - 50) * Math.cos(a); z += d * Math.sin(a); out[3] = 1.571 * dir; }
    if (name === "window") { if (part) { const a = 1.95 * open(), side = part === 1 ? 29 : 71, d = x - side; x = side + d * Math.cos(a); z += Math.abs(d) / 100 * mid.s * Math.sin(a) * 0.45; } out[3] = 0; }
    const e = 1 - rise / FAR; out[0] = W / 2 + (mid.x + (x - 50) / 100 * mid.s * dir - W / 2) * e; out[1] = H / 2 + (mid.y + (y - 50) / 100 * mid.s - H / 2) * e;      // drawn where it should be seen, though the eye is over the middle of the screen
    out[2] = z; out[4] = clamp(S.gap / 100 * mid.s * 1.8, w * 0.45, w * 1.05);
  }
  const open = () => ease((t - WINDOW - 1.6) / 1.4);

  const start = (f, mode, wait, long, to) => { Object.assign(f, { mode, wait, long, to, s: 0, fx: f.x, fy: f.y, fz: f.z, fvx: f.vx, fvy: f.vy, fvz: f.vz, ft: f.turn }); };
  const near = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function wake(f) { if (f.mode !== "home") return; f.x = base.left + f.hx; f.y = base.top + f.hy; f.z = f.vx = f.vy = f.vz = f.turn = f.bank = f.fold = f.ripple = f.amp = 0; f.size = w; f.el.classList.add("away"); }
  const cardAt = (f) => { const b = card.getBoundingClientRect(); return [b.left + b.width * (0.46 + 0.08 * rnd(f.i, 9)), b.top - 2]; };
  const T = [0, 0, 0, 0, 0];

  function step(f, dt) {
    if (f.mode === "flock") {
      const s = t - f.off;
      if (s < 0) { f.x = base.left + f.hx; f.y = base.top + f.hy; f.ripple = ease(1 + s / 0.9); return; }
      want(f, T); const dx = T[0] - mx, dy = T[1] - my, d = Math.hypot(dx, dy) || 1; if (d < 130) { T[0] += dx / d * (130 - d) * 1.1; T[1] += dy / d * (130 - d) * 1.1; T[2] += 130 - d; }       // they make way for a hand
      const p = f.pull * mix(0.25, 1, ease(s / 1.1)), ax = p * p * (T[0] - f.x) - 2 * p * f.vx * 0.86, ay = p * p * (T[1] - f.y) - 2 * p * f.vy * 0.86, az = p * p * (T[2] - f.z) - 2 * p * f.vz;
      f.vx += ax * dt; f.vy += ay * dt; f.vz += az * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
      const v = Math.hypot(f.vx, f.vy), go = ease((v - 45) / 150), want_ = near(mix(0, near(Math.atan2(f.vx, -f.vy) - T[3]), go) + T[3] - f.turn), by = want_ * (1 - Math.exp(-dt * 7));
      f.turn += by; f.bank = mix(f.bank, clamp(by / dt * 0.16, -0.9, 0.9), 1 - Math.exp(-dt * 6)); f.fold = ease(s / 0.55); f.ripple = 1 - ease(s / 0.7);
      f.beat += dt * mix(9, 17, clamp(v / 900 + Math.max(0, f.vz) / 300)); f.amp = mix(f.amp, mix(0.5, 0.95, go), 1 - Math.exp(-dt * 5)); f.size = mix(f.size, T[4], 1 - Math.exp(-dt * 3.5)); return;
    }
    if (f.mode === "perch") {                           // it waits on Sitti's card with its wings half shut
      const [x, y] = cardAt(f); f.x = x; f.y = y; f.z = 8; f.s += dt; f.beat += dt * 5; f.amp = mix(f.amp, 0.25, dt * 6); f.letter = Math.max(0, f.letter - dt * 3.2); f.vx = f.vy = f.vz = 0; if (f.s > 1.1) start(f, "land", 0, 1.05, null); return;
    }
    f.wait -= dt; if (f.wait > 0) return;
    f.s = Math.min(1, f.s + dt / f.long); const s = f.s, s2 = s * s, s3 = s2 * s, L = f.long, [x, y] = f.to ? f.to(f) : [base.left + f.hx, base.top + f.hy], pvx = f.x, pvy = f.y;
    const h0 = 2 * s3 - 3 * s2 + 1, h1 = s3 - 2 * s2 + s, h2 = 3 * s2 - 2 * s3, h3 = s3 - s2, lift = f.mode === "carry" ? 230 : 60;
    f.x = h0 * f.fx + h1 * L * f.fvx + h2 * x; f.y = h0 * f.fy + h1 * L * f.fvy + h2 * y + h3 * L * (f.to ? 260 : -190); f.z = Math.max(0, h0 * f.fz + h1 * L * f.fvz + lift * Math.sin(Math.PI * s) * (1 - s * 0.4));
    f.vx = (f.x - pvx) / dt; f.vy = (f.y - pvy) / dt; const down = ease((s - 0.62) / 0.38);
    if (f.mode === "land") { const a = near(Math.atan2(f.vx, -f.vy) - f.turn); f.turn = near(f.turn + a * (1 - Math.exp(-dt * 8)) * (1 - down)); f.turn *= 1 - down * down; f.fold = 1 - ease((s - 0.66) / 0.3); f.ripple = Math.sin(Math.PI * clamp((s - 0.6) / 0.4)) * 0.9; f.bank *= 1 - down; f.size = mix(f.size, w, down); f.beat += dt * 13; f.amp = mix(0.95, 0.4, down); if (s >= 1) { f.mode = "home"; f.el.classList.remove("away"); } }
    else { f.turn += near(Math.atan2(f.vx, -f.vy) - f.turn) * (1 - Math.exp(-dt * 10)); f.fold = ease(s / 0.3); f.beat += dt * 17; f.amp = 0.95; f.size = mix(w, w * 1.35, Math.sin(Math.PI * s * 0.5)); f.letter = ease(s / 0.25); if (s >= 1) { f.mode = "perch"; f.s = 0; f.done?.(); f.done = null; } }
  }

  function draw() {
    let n = 0; const put = (...v) => { data.set(v, n++ * PER); };
    for (const f of all) { if (f.mode === "home") continue; if (f.letter > 0) { const grow = f.mode === "perch" ? 1 - f.letter : 0; put(f.x, f.y + (f.mode === "perch" ? 6 + 90 * grow : 0) + w * 0.34, Math.max(1, f.z - 14), 0.12 * Math.sin(f.beat * 0.4), 0, w * mix(0.72, 4.2, grow) * (f.mode === "perch" ? 1 : f.letter), 0, 0.25, 0, 0, -1, f.mode === "perch" ? f.letter : 1); } put(f.x, f.y, f.z, f.turn, f.bank, f.size, f.fold, f.ripple, f.beat, f.amp, f.cell, 1); }
    gl.viewport(0, 0, cv.width, cv.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (!n) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, live); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * PER);
    const pass = (shade) => { gl.useProgram(birds.p); gl.bindVertexArray(many); gl.uniform2f(birds.view, W, H); gl.uniform1f(birds.now, last / 1000); gl.uniform1f(birds.shade, shade); gl.bindTexture(gl.TEXTURE_2D, sheet); gl.drawElementsInstanced(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0, n); };
    gl.disable(gl.DEPTH_TEST); pass(1); const o = going && town ? open() : 0;
    if (o > 0) { gl.useProgram(view.p); gl.bindVertexArray(one); gl.bindTexture(gl.TEXTURE_2D, town); gl.uniform2f(view.view, W, H); const s = mid.s / 100; gl.uniform4f(view.box, mid.x, mid.y + 0.5 * s, 26 * s, 42.5 * s); gl.uniform1f(view.open, o); gl.uniform1f(view.iris, 1 - ease((t - HOME) / 0.7)); gl.uniform1f(view.zoom, mix(1, 0.86, ease((t - WINDOW - 1.6) / 4))); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.enable(gl.DEPTH_TEST); pass(0);
  }

  function home(quick) {                                // Palestine led them out, and is the last one in
    t = Math.max(t, HOME); const p = all[0], len = Math.hypot(W, H);
    for (const f of all) if (f.mode === "flock") { if (t < f.off + 0.02 && f.z === 0) { f.mode = "home"; f.el.classList.remove("away"); continue; } const d = Math.hypot(f.hx - p.hx, f.hy - p.hy) / len; start(f, "land", 0, quick ? 0.75 + 0.35 * f.lag : f.i ? 1.15 + 0.8 * f.lag + 0.7 * (1 - d) : 3, null); f.wait = 0; }
    onstate(false);
  }
  function frame(now) {
    if (!on) return; const dt = clamp((now - last) / 1000, 0.001, 0.045); if (last && ++frames > 8) { slow = mix(slow, now - last, 0.1); if (slow > 34 && k > 0.5) { k *= 0.7; slow = 16; frames = 0; measure(); } } last = now;       // a tired machine gets fewer pixels
    place(false); if (going) { t += dt; if (t < HOME && mid.seen < H * 0.22) home(true); else if (t >= HOME && all.some((f) => f.mode === "flock")) home(false); }
    let up = 0; for (const f of all) if (f.mode !== "home") { step(f, dt); up++; } draw();
    if (!up && !(going && t < HOME + 0.8)) { on = going = false; cv.remove(); return; } requestAnimationFrame(frame);
  }
  function run() { cv.classList.toggle("under", going && pinned); if (on) return; on = true; last = 0; frames = 0; slow = 16; document.body.append(cv); requestAnimationFrame((n) => { last = n - 16; frame(n); }); }
  addEventListener("resize", () => { if (on) measure(); });
  addEventListener("pointermove", (e) => { mx = e.clientX; my = e.clientY; }, { passive: true }); addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse") mx = my = -1e4; }, { passive: true });
  cv.addEventListener("webglcontextlost", () => { on = going = false; cv.remove(); for (const f of all) { f.mode = "home"; f.el.classList.remove("away"); f.done?.(); f.done = null; } sheet = null; onstate(false); });

  return {
    get flying() { return going && t < HOME; }, get busy() { return on; }, all,
    /** the slow things, in small steps while nothing moves: the drawings, and one bird on a canvas nobody sees, so the graphics card is ready */
    prepare() {
      return ready ??= (async () => {
        const rest = () => new Promise((ok) => setTimeout(ok, 30)); sheet = await picture(root + "assets/flags.webp?v=9792c3bf"); await rest();
        await rest();
        for (const { p } of [birds, view]) if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error("the flags: " + gl.getAttachedShaders(p).map((o) => gl.getShaderInfoLog(o)).join(""));      // asked only now: an early question stops the page
        const made = {}; for (const [n, s] of Object.entries(SHAPES)) { made[n] = fill(s, N); await rest(); } shapes = made;
        W = H = 8; all[0].mode = "flock"; draw(); all[0].mode = "home"; W = H = 0;
      })();
    },
    async fly() {
      await this.prepare(); if (!sheet || going) return; going = true; picture(root + "relight/media/jaffa-lit.webp?v=1ecd9375", 1024).then((x) => { town = x; }, (e) => console.warn("No view from the window:", e.message));
      measure(); place(true); if (mid.seen < H * 0.22) { going = false; return; } t = 0; const p = all[0];
      for (const f of all) { wake(f); f.mode = "flock"; f.off = f.i ? 1.15 + Math.hypot(f.hx - p.hx, f.hy - p.hy) / 620 + f.lag * 0.3 : 0.35; } onstate(true); run();
    },
    home() { if (going && t < HOME) home(true); },
    /** one flag takes Sitti's letter to her card; resolves when it is there */
    carry(el) {
      const f = all[li.indexOf(el)]; if (!shapes || !sheet || !card || !f || going || f.mode === "carry") return Promise.resolve(); if (!on) measure(); place(true);
      const b = card.getBoundingClientRect(); if (b.bottom < 0 || b.top > H) return Promise.resolve();
      wake(f); f.done?.(); start(f, "carry", 0, 0.85, cardAt); f.fvx = 0; f.fvy = -300; f.fvz = 200; run(); return new Promise((ok) => { f.done = ok; setTimeout(ok, 1500); });
    },
  };
}
