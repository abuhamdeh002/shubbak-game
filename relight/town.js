// One town in full, for the flight to a window: the walls, domes, windows and trees of Jaffa or of a hill, each in its true place.
// blender/jaffa_city.py writes them down as plain parts (media/town-0 ... 6.json) while it builds the town the pictures are made of,
// so this one can take the picture's place without a jump, and a drone can fly on into its lanes.
//
// jaffaTown(gl, { media, V, image, unit }) resolves to { bring(p), ready(p), path(slot, from), draw(...) }
// Metres: x to the right, y away from the sea, z up; the pictures were taken from (0, -430, 28).
"use strict";

/** The way of the drone to a window: over the fields, over the roofs, along the lane, and round to face it. */
function dronePath(town, slot, from) {
  const H = town.hole.find((h) => h[10] === slot); if (!H) return null;
  const [x, y, z, turn, w, h] = H, out = [Math.sin(turn), -Math.cos(turn)], side = [Math.cos(turn), Math.sin(turn)], eye = [x, y, z + h * .5];
  const add = (a, n, s, up) => [a[0] + out[0] * n + side[0] * s, a[1] + out[1] * n + side[1] * s, a[2] + up];
  const walls = town.wall.map(([X, Y, Z, r, W, D, T]) => [X, Y, Z, Math.cos(r), Math.sin(r), W, D, T]).filter((b) => Math.hypot(b[0] - x, b[1] - y) < 130);
  /** How deep a point sits in the houses (0: free), with a metre to spare. */
  const trees = town.tree.filter((t) => Math.hypot(t[0] - x, t[1] - y) < 130).map(([X, Y, Z, s, k]) => [X, Y, Z + s * [4.3, 5, 9.5, .4, .4][k], s * [2.9, 1.5, 3, 1.5, 1.5][k], s * [2.3, 6.4, 3, 1.2, 1.2][k]]);      // middle, half width, half height
  const deep = (p, room) => { let most = 0; for (const [X, Y, Z, r, t] of trees) { const q = Math.min(r + room - Math.hypot(p[0] - X, p[1] - Y), t + room - Math.abs(p[2] - Z)); if (q > most) most = q; } for (const [X, Y, Z, c, s, W, D, T] of walls) { const dx = p[0] - X, dy = p[1] - Y, u = dx * c + dy * s, v = dy * c - dx * s, q = Math.min(u + room, W + room - u, v + room, D + room - v, Z + T + room - p[2]); if (q > most) most = q; } return most; };
  const spline = (P) => {                                    // through every point, soft
    const pts = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(i - 1, 0)], b = P[i], c = P[i + 1], d = P[Math.min(i + 2, P.length - 1)]; for (let k = 0; k < 40; k++) { const t = k / 40; pts.push(b.map((_, j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); } }
    pts.push(P.at(-1)); return pts;
  };
  const blur = (A, n) => { for (; n > 0; n--) A = A.map((p, i) => (i && i < A.length - 1 ? p.map((v, j) => (A[i - 1][j] + 2 * v + A[i + 1][j]) / 4) : p)); return A; };
  /** From here, is the whole window in sight? */
  const sees = (e) => [-1, 1].every((k) => { const a = add(eye, .15, k * (w / 2 + .45), 0); for (let t = 0; t < .96; t += .04) if (deep(e.map((v, i) => v + (a[i] - v) * t), .04)) return false; return true; });
  let best = null, tried = 0;
  const toUs = [from[0] - x, from[1] - y], far = Math.hypot(...toUs), sight = [toUs[0] / far, toUs[1] / far];
  const ends = [3.9, 3.1, 2.4, 1.8].flatMap((stop) => [0, 1.3, -1.3].map((off) => ({ stop, off, end: add(eye, stop, off, .05) }))), good = ends.filter((e) => !deep(e.end, .35) && sees(e.end)).slice(0, 3);
  const ways = (good.length ? good : ends.slice(0, 1)).flatMap((e, j) => [19, 13, 8, 4, 0].flatMap((glide) => (from[0] < x ? [-1, 1] : [1, -1]).flatMap((s, i) => [.3, 2.2, 5].map((up) => ({ ...e, glide, s, up, like: (19 - glide) * .05 + up * .02 + j * .5 + i * .01 }))))).sort((a, b) => a.like - b.like);
  for (const { stop, end, glide, s, up, like } of ways) {         // the one we like best comes first; the first free one is taken
    const lane = add(eye, stop + .4, s * glide, up), roof = add(eye, 24, s * (glide + 13), 11 + up), field = [x + sight[0] * 120 + side[0] * s * 38, y + sight[1] * 120 + side[1] * s * 38, z * .45 + 21];
    const pts = blur(spline(glide ? [from, field, roof, lane, end] : [from, field, [x + sight[0] * 30, y + sight[1] * 30, z + 7], end]), 24); let hit = 0; for (let i = 60; i < pts.length; i++) hit += deep(pts[i], .55) * 3;
    if (!best || like + hit < best.cost) best = { cost: like + hit, hit, pts }; if (!hit || ++tried > 50) break;
  }
  const pts = best.pts, N = pts.length, run = [0]; for (let i = 1; i < N; i++) run.push(run[i - 1] + Math.hypot(...pts[i].map((v, j) => v - pts[i - 1][j])));
  const long = run[N - 1], ease = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  // where it looks: straight on as the picture did, then where it goes, then only at the window
  let look = pts.map((p, i) => {
    let j = i; while (j < N - 1 && run[j] - run[i] < 26) j++; const left = long - run[i], t = [0, 1, 2].map((k) => eye[k] - p[k]), a = [0, 1, 2].map((k) => pts[j][k] - p[k]), n = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
    const T = n(t), A = n(a), k = .45 + .55 * (1 - ease(7, 34, left)), q = ease(0, long * .3, run[i]), d = n([0, 1, 2].map((e) => (T[e] * k + A[e] * (1 - k)) * q + [0, 1, 0][e] * (1 - q))); return [Math.atan2(d[0], d[1]), Math.asin(d[2])];
  });
  const last = look[N - 1]; look = blur([...look, ...Array(12).fill(last)], 30).slice(0, N);
  const miss = last.map((v, j) => v - look[N - 1][j]); look = look.map((v, i) => v.map((q, j) => q + miss[j] * (1 - ease(0, 14, long - run[i]))));      // softening moved the last look a little: bring it back
  const A = 7, steady = (k) => { const e = k * k * (3 - 2 * k); return long - ((long + A) * (A / (long + A)) ** e - A); };      // as fast as the land is wide, and slower and slower as the wall comes near
  return { long, eye, out, stop: Math.hypot(...eye.map((v, k) => v - pts[N - 1][k])), side, hole: H, clear: !best.hit,
    at(k) { const d = steady(k); let i = 1; while (i < N - 1 && run[i] < d) i++; const t = Math.min(1, Math.max(0, (d - run[i - 1]) / (run[i] - run[i - 1] || 1))), m = (a, b) => a + (b - a) * t, g = Math.min(i + 3, N - 1), o = Math.max(i - 3, 0);
      return { p: pts[i].map((v, j) => m(pts[i - 1][j], v)), yaw: m(look[i - 1][0], look[i][0]), pitch: m(look[i - 1][1], look[i][1]), bank: Math.max(-.16, Math.min(.16, (look[g][0] - look[o][0]) / Math.max(run[g] - run[o], .5) * 2.4)) * ease(2, 16, long - d), left: long - d }; } };
}

async function jaffaTown(gl, { media, V, image, unit }) {
  const COMMON = `#version 300 es
precision highp float; precision highp int;
uniform mat4 uCam; uniform vec3 uEye; uniform float uLit, uAir, uMine, uMineOn, uOpen, uTime, uFocal;
const float DEEP = 10.;
vec3 warmth(float h) { return h < .45 ? mix(vec3(1., .195, .016), vec3(1., .323, .045), h / .45) : mix(vec3(1., .323, .045), vec3(1., .479, .117), (h - .45) / .55); }
float hash1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float burns(float slot) { return slot < -.5 ? 0. : abs(slot - uMine) < .5 ? uMineOn : step(slot + .5, uLit); }
`, LIGHT = `
uniform sampler2D uNoise; uniform highp sampler2DShadow uShadow; uniform mat4 uMoon; uniform vec4 uLamp; uniform vec3 uLampOut; uniform highp sampler3D uStreet;
const vec3 MOON = vec3(.719, -.449, .530);
/* the lanterns of Jaffa's quay and lanes, as the air round them */
float street(vec3 p) { float v = texture(uStreet, (p - vec3(-180., -6., 0.)) / vec3(360., 126., 66.)).r; return v * v; }
vec4 noise(vec2 p) { return texture(uNoise, p); }
float moonlit(vec3 p, vec3 n) {
  vec4 q = uMoon * vec4(p + n * .22, 1.); vec3 s = q.xyz * .5 + .5; if (any(lessThan(s, vec3(0.))) || any(greaterThan(s, vec3(1.)))) return 1.;
  float t = 0.; for (int i = 0; i < 4; i++) t += texture(uShadow, vec3(s.xy + (vec2(i & 1, i >> 1) - .5) * .0007, s.z - .0006)); return t * .25;
}
/* the light the pictures were made in: the moon from the right, a little blue from the sky, and the lamp of the window we come to */
vec3 lights(vec3 p, vec3 n, float open) {
  vec3 c = vec3(.456, .578, 1.) * .197 * max(dot(n, MOON), 0.) * moonlit(p, n) + vec3(.107, .198, .552) * .060 * open * (.65 + .35 * n.z) + vec3(.10, .11, .15) * .012 * open + vec3(1., .46, .17) * .013 * min(uLit / 700., 1.) * open;      // and a little of every lamp that burns
  c += vec3(1., .40, .11) * .50 * street(p + n * .5) * (.45 + .55 * max(-n.y, max(n.z, 0.) * .8));
  vec3 l = uLamp.xyz - p; float d = dot(l, l); c += vec3(1., .42, .12) * uLamp.w * (.35 + .65 * max(dot(n, normalize(l)), 0.)) * max(dot(normalize(-l), uLampOut) * .8 + .35, 0.) / (1. + d * 1.1);
  return c;
}
vec3 stone(vec2 uv, vec3 p, float tint, float plaster, float fine) {
  vec3 base = tint < .5 ? mix(vec3(.610, .468, .275), vec3(.791, .686, .503), tint * 2.) : mix(vec3(.791, .686, .503), vec3(.672, .515, .323), tint * 2. - 1.);
  float row = floor(uv.y / .31), x = uv.x / .62 + .5 * mod(row, 2.); vec2 cell = vec2(floor(x), row), f = vec2(fract(x), fract(uv.y / .31)); vec4 wob = noise(uv * .11), big = noise(p.xy * .013 + p.z * .021), grain = noise(uv * .9);
  float own = noise((cell + .5) / 256. * 7.).x; vec2 e = min(f, 1. - f) * vec2(.62, .31); float gap = smoothstep(.006, .022 + .02 * wob.y, min(e.x, e.y));
  vec3 s = base * mix(.74, 1.16, own) * mix(1., mix(.60, 1., gap), fine) * mix(1., .80 + .4 * grain.z, fine);
  float coat = plaster * smoothstep(.40, .50, big.y * .6 + wob.z * .4); vec3 lime = mix(vec3(.694, .610, .456), vec3(.604, .628, .604), fract(tint * 3.7)) * (.93 + .14 * grain.y);
  s = mix(s, lime, coat); s *= mix(.72, 1.05, smoothstep(.25, .65, big.x)); s *= mix(.72, 1., smoothstep(.25, .55, noise(uv * vec2(.19, .017)).w)); return s * .62;
}
vec3 paint(float t) { return t < .28 ? vec3(.048, .156, .168) : t < .52 ? vec3(.078, .034, .017) : t < .72 ? vec3(.028, .098, .184) : t < .88 ? vec3(.147, .070, .027) : vec3(.212, .323, .262); }
/* light as the page's other pictures keep it: its square root, by half */
vec4 kept(vec3 c, float a) { c += vec3(.0030, .0036, .0052) * (1. + 1.6 * min(uLit / 700., 1.)) * uAir; c *= mix(2.9, 1., smoothstep(0., .6, uAir)); return vec4(sqrt(min(c * 2.35 * .5, 1.)) * a, a); }      // near a wall the eye gets used to the dark
vec4 glow(vec3 c) { return vec4(sqrt(min(c * .5, 1.)), 1.); }
`;
  const build = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, COMMON + vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); } gl.linkProgram(p); return p; };
  const SOLID = COMMON + LIGHT + `
in vec3 vPos, vNor; in vec2 vUv; flat in vec4 vKind; out vec4 outColor;
void main() {
  vec3 n = normalize(vNor), c; float d = distance(uEye, vPos), fine = smoothstep(.16, .03, d / uFocal), kind = vKind.x, open = 1., a = 1.;
  if (kind > 6.5) { outColor = glow(vec3(.80, .55, .28) * .62); return; }      // the face of the clock
  if (kind < .5) { c = stone(vUv, vPos, vKind.y, vKind.z, fine); open = mix(.30, 1., smoothstep(-1.5, 5.5, vPos.z - vKind.w)); }
  else if (kind < 1.5) c = paint(vKind.y); else if (kind < 2.5) c = vec3(.01); else if (kind < 3.5) c = vec3(.105, .068, .041) * (.6 + .8 * noise(vUv * vec2(.5, .05)).x);
  else if (kind < 4.5) { float r = abs(sin(vUv.x * 7.85)), t = fract(vUv.y * 2.4); c = mix(vec3(.156, .034, .016), vec3(.40, .115, .060), noise(vPos.xy * .07).x) * mix(1., (.55 + .6 * r) * (.75 + .35 * t), fine); }
  else if (kind < 5.5) { vec4 t = noise(vPos.xy * .019), g = noise(vPos.xy * .21); c = mix(vec3(.068, .050, .029), mix(vec3(.140, .105, .054), vec3(.075, .083, .037), t.y), smoothstep(.3, .6, t.x)) * (.7 + .6 * g.x); a = smoothstep(238., 205., abs(vPos.x)) * smoothstep(236., 190., vPos.y); }
  else {                                                        // the sea before Jaffa: the sky in it, broken by the swell
    vec2 q = vPos.xy; float w = noise(q * vec2(.006, .021) + uTime * .004).x + noise(q * vec2(.013, .047) - uTime * .006).y - 1.; vec3 v = normalize(vPos - uEye); float f = pow(1. - clamp(-v.z + w * .12, 0., 1.), 6.);
    outColor = glow(vec3(.0035, .008, .015) * 1.5 + vec3(.030, .050, .112) * f * .22 + vec3(1., .46, .22) * (.03 + .30 * smoothstep(-.25, .35, w + noise(q * vec2(.05, .21) + uTime * .01).z - .5)) * street(vec3(q.x + w * 14., 2., 5.)) * smoothstep(-330., 0., q.y) + vec3(.5, .22, .07) * uLit / 1000. * smoothstep(-130., 0., q.y) * (.05 + max(w, 0.) * .5)); return;
  }
  outColor = kept(c * lights(vPos, n, open), a);
}`;
  const CUBE = `layout(location = 0) in vec4 aPos; layout(location = 1) in vec4 aSize; layout(location = 2) in vec3 aLook;
const int F[36] = int[36](0,1,5,0,5,4, 1,3,7,1,7,5, 3,2,6,3,6,7, 2,0,4,2,4,6, 4,5,7,4,7,6, 0,2,3,0,3,1);
const vec3 N[6] = vec3[6](vec3(0,-1,0), vec3(1,0,0), vec3(0,1,0), vec3(-1,0,0), vec3(0,0,1), vec3(0,0,-1));
vec3 put(vec3 p) { float c = cos(aPos.w), s = sin(aPos.w); return vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z); }
vec3 corner() { int i = F[gl_VertexID % 36]; return vec3(i & 1, (i >> 1) & 1, i >> 2) * aSize.xyz; }
`;
  const boxes = build(CUBE + `out vec3 vPos, vNor; out vec2 vUv; flat out vec4 vKind;
void main() { int f = gl_VertexID / 6; vec3 p = corner(); vPos = put(p) + aPos.xyz; vNor = put(N[f]); vUv = f > 3 ? p.xy : vec2((f == 0 || f == 2 ? p.x : p.y) + aPos.x * .37 + aPos.y * .21, vPos.z); vKind = vec4(aSize.w, aLook.xy, aLook.z > .5 ? aPos.z + DEEP : -99.); gl_Position = uCam * vec4(vPos, 1.); }`, SOLID);
  const shapes = build(`layout(location = 0) in vec3 aAt; layout(location = 1) in vec3 aNor; layout(location = 2) in vec2 aUv; layout(location = 3) in vec3 aLook;
out vec3 vPos, vNor; out vec2 vUv; flat out vec4 vKind; void main() { vPos = aAt; vNor = aNor; vUv = aUv; vKind = vec4(aLook, -99.); gl_Position = uCam * vec4(aAt, 1.); }`, SOLID);
  const HOLE = `layout(location = 0) in vec4 aPos; layout(location = 1) in vec4 aSize; layout(location = 2) in vec3 aLook;
vec3 along, out_;
void frame_() { along = vec3(cos(aPos.w), sin(aPos.w), 0.); out_ = vec3(sin(aPos.w), -cos(aPos.w), 0.); }
`;
  // a window: the thickness of the wall, its wooden frame, and a real small room behind the glass
  const holes = build(HOLE + `out vec2 vAt; out vec3 vPos, vSee; flat out vec4 vSize, vLook; flat out vec3 vOut, vAlong;
void main() { frame_(); vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); float w = aSize.x, h = aSize.y; vAt = vec2((c.x * 2. - 1.) * (w * 1.04 + .2), mix(-.24, h + .3, c.y));
  vPos = aPos.xyz + along * vAt.x + vec3(0., 0., vAt.y) + out_ * .035; vec3 v = vPos - uEye; vSee = vec3(dot(v, along), v.z, -dot(v, out_)); vSize = aSize; vLook = vec4(aLook, 0.); vOut = out_; vAlong = along; gl_Position = dot(v, out_) < 0. ? uCam * vec4(vPos, 1.) : vec4(2., 2., 2., 1.); }`, COMMON + LIGHT + `
uniform sampler2D uPlate; in vec2 vAt; in vec3 vPos, vSee; flat in vec4 vSize, vLook; flat in vec3 vOut, vAlong; out vec4 outColor;
float W, H, RISE;
float edge(vec2 p) { float s = H - RISE, x = W * .5; if (p.y < s || RISE < .01) return max(abs(p.x) - x, max(-p.y, p.y - H)); vec2 q = vec2(p.x / x, (p.y - s) / RISE); return (length(q) - 1.) * min(x, RISE); }
vec3 room(vec2 at, vec3 v, float id, float on, vec3 warm) {                         // what the eye meets in there: walls, a hanging cloth, a table, the lamp
  vec3 lo = vec3(-1.7, -1., 0.), hi = vec3(1.7, H + .55, 3.1), o = vec3(at, 0.), i = 1. / v, t = max((lo - o) * i, (hi - o) * i); float k = min(t.x, min(t.y, t.z)); vec3 q = o + v * k, lamp = vec3(mix(-.45, .45, hash1(id + 2.)), H * .78, 1.5);
  vec3 wall = mix(vec3(.62, .50, .36), vec3(.45, .52, .50), step(.6, hash1(id + 5.)));
  if (k == t.z) { vec2 c = (q.xy - vec2(.0, H * .42)) / vec2(.62, .55); if (max(abs(c.x), abs(c.y)) < 1.) { vec2 g = floor((c * .5 + .5) * vec2(21., 19.)) - vec2(10., 9.); float s = abs(g.x) + abs(g.y); bool on_ = mod(s, 5.) < 1.5 || (abs(g.x) < 1.5 && abs(g.y) < 6.) || max(abs(c.x), abs(c.y)) > .9; wall = on_ ? vec3(.42, .035, .028) : vec3(.62, .55, .42); } }
  else if (k == t.y) wall = q.y < 0. ? vec3(.24, .12, .07) * (.7 + .5 * step(.5, fract(q.x * 2.2))) : wall * .8; else wall *= .85;
  vec3 l = lamp - q; float d = dot(l, l); vec3 c = wall * warm * 2.6 / (.35 + d * .55);
  float ty = (-.18 - o.y) / v.y; if (v.y < 0. && ty > 0. && ty < k) { vec3 b = o + v * ty; if (length(b.xz - vec2(0., 1.9)) < .62) { l = lamp - b; c = vec3(.5, .46, .4) * warm * 2.4 / (.35 + dot(l, l) * .55); } }
  vec3 to = lamp - o; float near = length(to - v * max(dot(to, v), 0.)); c += warm * (1.8 * smoothstep(.15, .05, near) + .16 / (.05 + near * near * 5.)); return c * on;
}
void main() {
  W = vSize.x; H = vSize.y; RISE = vSize.z; float kind = vSize.w, flags = vLook.x, paint_ = vLook.y, slot = vLook.z, on = burns(slot), d = edge(vAt), far = length(vSee), fine = smoothstep(.35, .06, far / uFocal * 4.), id = slot + 1. + 31. * paint_;
  bool mine = abs(slot - uMine) < .5; vec3 v = normalize(vSee), warm = warmth(hash1(id)), wood = paint(mine ? .6 : paint_), c; vec3 lit = lights(vPos, vOut, .85);
  float leaf = mine ? uOpen : flags > 1.5 ? 1. : -1., tall = H * .97, x = abs(vAt.x), a = W * .5; vec2 p = vAt;
  if (leaf >= 0. && kind < .5) {                                // shutters: closed they meet in the middle, open they lie on the wall
    float turn = cos(3.14159 * leaf), lo = turn > 0. ? a - a * turn : a, hi = turn > 0. ? a : a - a * turn;
    bool in_ = x > lo + .01 && x < hi - .01 && vAt.y > .01 && vAt.y < tall && (turn < 0. || d < 0.);
    if (in_) { float s = (x - lo) / (hi - lo), rim = min(min(s, 1. - s) * a, min(vAt.y, tall - vAt.y)), slat = fract(vAt.y * 9.); c = wood * (rim < .055 ? 1.1 : .62 + .5 * slat) * (.8 + .4 * noise(vAt * vec2(.9, .12)).x); outColor = kept(c * lit * (.55 + .45 * abs(turn)), 1.); return; }
  }
  if (d > 0.) {
    if (vAt.y < 0. && vAt.y > -.14 && x < a + .14 && kind < .5) { c = stone(vec2(vAt.x, .15), vPos, .7, 0., 0.) * (vAt.y > -.03 ? 1.5 : .95); outColor = kept(c * (lit + warm * on * .22), 1.); return; }
    if (mod(flags, 2.) > .5 && d < .17 && vAt.y > 0.) { float joint = smoothstep(.0, .012, abs(fract(atan(vAt.y - H + RISE, vAt.x) * 2.6) - .5) * .38); c = stone(vec2(d * 2., 3.1), vPos, .62, 0., 0.) * mix(1., .75 + .3 * joint, fine) * (d > .145 ? .7 : 1.12); outColor = kept(c * (lit + warm * on * .10 * (1. - d * 4.)), 1.); return; }
    discard;
  }
  float thick = kind > 1.5 ? 2.4 : .33; vec2 g = p + v.xy / max(v.z, .05) * thick;
  if (edge(g) > 0.) { c = stone(vec2(vPos.x + vPos.y, vPos.z), vPos, .5, 0., 0.); outColor = kept(c * (lit * .38 + (kind < .5 ? warm * on * .55 : vec3(0.))), 1.); return; }      // the depth of the wall
  if (kind > 1.5) { outColor = kept(vec3(.0006, .0007, .0011), 1.); return; }
  if (kind > .5) { c = wood * (.75 + .35 * step(.06, fract(g.x * 5. + .5))) * (.7 + .5 * noise(g * vec2(.8, .07)).x); outColor = kept(c * lit * .7, 1.); return; }
  float bar = max(smoothstep(-.075, -.065, edge(g)), max(step(abs(g.x), .032), step(min(abs(g.y - H * .36), abs(g.y - H * .7)), .03)));
  if (bar > .5 && fine > .0) { c = wood * (lit * .8 + warm * on * .5); vec3 pane = warm * 1.25 * on; outColor = vec4(mix(glow(pane).rgb, kept(c, 1.).rgb, fine), 1.); return; }
  vec3 dark = vec3(.0022, .0028, .0052) + vec3(.018, .028, .058) * pow(1. - v.z, 3.) + vec3(.010, .014, .024) * smoothstep(.1, .9, noise(vPos.xz * .07).x) * .4;
  vec2 cu = vec2(abs(g.x) / a, g.y / H); float folds = .7 + .5 * sin(cu.x * 46. + 3. * sin(g.y * 2.)), cloth = smoothstep(.02, -.03, .70 + .18 * cu.y * cu.y - cu.x);
  vec3 near_ = room(g, v, id, on, warm); near_ = mix(near_, warm * vec3(.95, .9, .8) * folds * .75 * on, cloth * .85);
  c = mix(warm * 1.45 * on * (.65 + .6 * smoothstep(0., .8, g.y / H)), near_, smoothstep(.22, .05, far / uFocal * 4.)); outColor = glow(dark + c);
}`);
  // the light a window throws on its own wall and into the air
  const halos = build(HOLE + `out vec2 vAt; flat out vec3 vCol; uniform float uHalo;
void main() { frame_(); vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; float on = burns(aLook.z), w = aSize.x; vAt = c; vec3 m = aPos.xyz + vec3(0., 0., aSize.y * .5) + out_ * .09, v = m - uEye; float far = length(v); vCol = sqrt(warmth(hash1(aLook.z + 1. + 31. * aLook.y))) * on * uHalo * smoothstep(1.5, 12., far) * (abs(aLook.z - uMine) < .5 ? 1.4 : 1.);
  vec3 p = m + along * c.x * (w * 2.3 + .6) + vec3(0., 0., c.y * (aSize.y * 1.5 + .4)); gl_Position = on > .01 && dot(v, out_) < 0. ? uCam * vec4(p, 1.) : vec4(2., 2., 2., 1.); }`, `#version 300 es
precision highp float; in vec2 vAt; flat in vec3 vCol; out vec4 outColor; void main() { float r = dot(vAt, vAt); float k = max(1. - r, 0.); outColor = vec4(vCol * k * k * .15, 0.); }`);
  const green = build(`layout(location = 0) in vec4 aPos; layout(location = 1) in vec2 aLook; out vec3 vPos; out vec2 vUv; flat out float vKind;
void main() { float k = aLook.x; vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); vec2 size = k == 1. ? vec2(3.2, 12.8) : k == 2. ? vec2(8.6, 12.4) : k > 2. ? vec2(3.4, 2.5) : vec2(6.4, 6.4); vec3 f = vec3(normalize(uEye.xy - aPos.xy), 0.), r = vec3(-f.y, f.x, 0.);
  float flip = fract(aPos.x * 7.3) > .5 ? 1. : -1., low = k > 2. ? -.5 : 0.; vPos = aPos.xyz + (r * (c.x - .5) * size.x + vec3(0., 0., (c.y + low) * size.y * aLook.y)) * aPos.w + f * .4 * aPos.w; float cell = k > 2. ? 0. : k; vec2 q = vec2(flip > 0. ? c.x : 1. - c.x, c.y); if (k > 2.) q.y = .42 + .56 * q.y; vUv = vec2((cell + .01 + .98 * q.x) / 3., 1. - q.y); vKind = k; gl_Position = uCam * vec4(vPos, 1.); }`, COMMON + LIGHT + `
uniform sampler2D uGreen; in vec3 vPos; in vec2 vUv; flat in float vKind; out vec4 outColor;
void main() { vec4 t = texture(uGreen, vUv); if (t.a < .35 || distance(uEye, vPos) < 1.6 + 1.4 * hash1(dot(floor(gl_FragCoord.xy), vec2(.0671, .1137)))) discard;      // never a face full of leaves
  vec3 c = t.rgb * t.rgb / max(t.a * t.a, .01); if (vKind == 4.) c = c.g * vec3(1.9, .25, .9); float m = moonlit(vPos, vec3(0., 0., 1.)); vec3 l = uLamp.xyz - vPos;
  outColor = vec4(sqrt(min(c * (.35 + .65 * m) * .5 + c * vec3(1., .42, .12) * uLamp.w * 6. / (1. + dot(l, l)), 1.)), 1.); }`);
  const plates = build(`uniform vec4 uAt; uniform vec2 uSide; out vec2 vUv; out vec3 vPos;
void main() { vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); vUv = vec2(c.x, 1. - c.y); vec2 o = vec2(uSide.y, -uSide.x); vPos = uAt.xyz + vec3(uSide * (c.x - .5) * uAt.w + o * .05, (c.y - .5) * abs(uAt.w) * .4); gl_Position = uCam * vec4(vPos, 1.); }`, COMMON + LIGHT + `
uniform sampler2D uPlate; uniform vec2 uSide; in vec2 vUv; in vec3 vPos; out vec4 outColor;
void main() { vec4 t = texture(uPlate, vUv); if (t.a < .5) discard; vec3 o = vec3(uSide.y, -uSide.x, 0.); outColor = kept(t.rgb * t.rgb * (lights(vPos, o, 1.) * 1.6 + vec3(.05, .045, .04)), 1.); }`);
  const bulbs = build(`layout(location = 0) in vec3 aAt; void main() { gl_Position = uCam * vec4(aAt + normalize(uEye - aAt) * .5, 1.); gl_PointSize = clamp(uFocal * 1.5 / distance(uEye, aAt), 3., 420.); }`, `#version 300 es
precision highp float; out vec4 outColor; void main() { vec2 p = gl_PointCoord * 2. - 1.; float r = length(p); outColor = vec4(vec3(1., .74, .42) * (smoothstep(.16, .08, r) * .8 + .22 * pow(max(1. - r, 0.), 2.5)), 0.); }`);
  const shade = build(CUBE + `void main() { gl_Position = uCam * vec4(put(corner()) + aPos.xyz, 1.); }`, `#version 300 es
precision mediump float; void main() {}`), shade2 = build(`layout(location = 0) in vec3 aAt; void main() { gl_Position = uCam * vec4(aAt, 1.); }`, `#version 300 es
precision mediump float; void main() {}`);
  const progs = { boxes, shapes, holes, halos, green, plates, bulbs, shade, shade2 }, at = {};
  await linked(gl, plates);
  for (const [k, p] of Object.entries(progs)) {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`the town (${k}): ` + gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join("") + gl.getProgramInfoLog(p));
    at[k] = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; at[k][n] = gl.getUniformLocation(p, n); }
  }

  // ---- what never changes: noise, leaves, the moon's shadow map ----------------------------------------------------------
  const tex = (u, wrap, min, mag = gl.LINEAR) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); for (const a of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, a, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag); return t; };
  const NS = 256, raw = new Uint8Array(NS * NS * 4); { let seed = 1948; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, sum = new Float32Array(NS * NS * 4);
    for (const [n, k] of [[16, .4], [32, .27], [64, .19], [128, .14]]) { const g = Float32Array.from({ length: n * n * 4 }, rnd); for (let y = 0; y < NS; y++) for (let x = 0; x < NS; x++) { const u = x / NS * n, v = y / NS * n, i = u | 0, j = v | 0, a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), I = (i + 1) % n, J = (j + 1) % n; for (let c = 0; c < 4; c++) sum[(y * NS + x) * 4 + c] += k * ((g[(j * n + i) * 4 + c] * (1 - s) + g[(j * n + I) * 4 + c] * s) * (1 - t) + (g[(J * n + i) * 4 + c] * (1 - s) + g[(J * n + I) * 4 + c] * s) * t); } }
    sum.forEach((v, i) => { raw[i] = Math.min(255, Math.max(0, (v - .5) * 330 + 127)); }); }
  const noiseT = tex(unit, gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, NS, NS, 0, gl.RGBA, gl.UNSIGNED_BYTE, raw); gl.generateMipmap(gl.TEXTURE_2D);
  const leaves = await image(media + "town-green.webp"), greenT = tex(unit, gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, leaves); gl.generateMipmap(gl.TEXTURE_2D);
  const plateT = tex(unit, gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR), SH = 2048, moonT = tex(unit, gl.CLAMP_TO_EDGE, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SH, SH, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  const moonF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, moonF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, moonT, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const moonM = (() => {                                       // a box of light over the town, seen from the moon
    const M = [.719, -.449, .530], r = [-M[1], M[0], 0], l = Math.hypot(...r), R = r.map((v) => v / l), U = [M[1] * R[2] - M[2] * R[1], M[2] * R[0] - M[0] * R[2], M[0] * R[1] - M[1] * R[0]], C = [0, 52, 38], dot = (a) => a[0] * C[0] + a[1] * C[1] + a[2] * C[2], sx = 1 / 142, sy = 1 / 104, sz = 1 / 210;
    return new Float32Array([R[0] * sx, U[0] * sy, -M[0] * sz, 0, R[1] * sx, U[1] * sy, -M[1] * sz, 0, R[2] * sx, U[2] * sy, -M[2] * sz, 0, -dot(R) * sx, -dot(U) * sy, dot(M) * sz, 1]);
  })();

  // ---- one town, as buffers ----------------------------------------------------------------------------------------------
  const towns = new Map(); let live = -1, held = null;
  const pause = () => new Promise((ok) => setTimeout(ok, 0));
  const vao = (data, list, per = 0, index = null) => { const v = gl.createVertexArray(), b = gl.createBuffer(), all = list.reduce((a, n) => a + n, 0) * 4; gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); let o = 0; list.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, all, o); gl.vertexAttribDivisor(i, per); o += n * 4; });
    const made = [b]; if (index) { const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); made.push(e); } gl.bindVertexArray(null); return { v, made, n: index ? index.length : data.length / (all / 4) }; };
  function shapesOf(T, sea) {
    const V_ = [], I = []; const add = (p, n, u, l) => { V_.push(...p, ...n, ...u, ...l); return V_.length / 11 - 1; };
    for (const [[x, y, z], seg0, prof, kind, tint, plaster] of T.turn) { const seg = Math.min(seg0, 18), rows = []; let run = 0;
      prof.forEach(([r, h], j) => { const a = prof[Math.max(j - 1, 0)], b = prof[Math.min(j + 1, prof.length - 1)], dr = b[0] - a[0], dh = b[1] - a[1], l = Math.hypot(dr, dh) || 1; if (j) run += Math.hypot(r - prof[j - 1][0], h - prof[j - 1][1]); const row = []; for (let k = 0; k <= seg; k++) { const q = 2 * Math.PI * k / seg, c = Math.cos(q), s = Math.sin(q); row.push(add([x + r * c, y + r * s, z + h], [c * dh / l, s * dh / l, -dr / l], [q * Math.max(r, 1), run], [kind, tint, plaster])); } rows.push(row); });
      for (let j = 0; j < rows.length - 1; j++) for (let k = 0; k < seg; k++) I.push(rows[j][k], rows[j][k + 1], rows[j + 1][k + 1], rows[j][k], rows[j + 1][k + 1], rows[j + 1][k]); }
    for (const P of T.roof) { const e = (a, b) => [0, 1, 2].map((k) => P[b][k] - P[a][k]), a = e(0, 1), b = e(0, P.length - 1), n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...n) || 1, s = n[2] < 0 ? -1 / l : 1 / l, L = Math.hypot(...a) || 1, w = a.map((v) => v / L), N = n.map((v) => v * s), up = [N[1] * w[2] - N[2] * w[1], N[2] * w[0] - N[0] * w[2], N[0] * w[1] - N[1] * w[0]], id = P.map((p) => { const d = [0, 1, 2].map((k) => p[k] - P[0][k]); return add(p, N, [d[0] * w[0] + d[1] * w[1] + d[2] * w[2], d[0] * up[0] + d[1] * up[1] + d[2] * up[2]], [4, 0, 0]); }); for (let k = 1; k < id.length - 1; k++) I.push(id[0], id[k], id[k + 1]); }
    (T.clock ?? []).forEach((P, n) => { const id = P.map((p) => add(p, [0, -1, 0], [0, 0], [n ? 2 : 7, 0, 0])); for (let k = 1; k < id.length - 1; k++) I.push(id[0], id[k], id[k + 1]); });
    const G = T.ground, gz = (i, j) => G.z[Math.min(Math.max(j, 0), G.z.length - 1)][Math.min(Math.max(i, 0), G.wide - 1)], o = V_.length / 11;
    for (let j = 0; j < G.z.length; j++) for (let i = 0; i < G.wide; i++) { const nx = gz(i - 1, j) - gz(i + 1, j), ny = gz(i, j - 1) - gz(i, j + 1), l = Math.hypot(nx, ny, 2 * G.step), y = G.y + G.step * j; add([G.x + G.step * i, y, gz(i, j) - (sea && y < 9 ? 30 : 0)], [nx / l, ny / l, 2 * G.step / l], [0, 0], [5, 0, 0]); if (i && j) { const a = o + j * G.wide + i; I.push(a - G.wide - 1, a - G.wide, a, a - G.wide - 1, a, a - 1); } }
    if (sea) { const q = [[-1500, -1500], [1500, -1500], [1500, .2], [-1500, .2]].map(([x, y]) => add([x, y, 0], [0, 0, 1], [0, 0], [6, 0, 0])); I.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
    return vao(new Float32Array(V_), [3, 3, 2, 3], 0, new Uint32Array(I));
  }
  /** What the lanterns give, in steps of a metre and a half: 15 along the quay, the others on the walls of the lanes. */
  const airT = gl.createTexture(), AIR = [240, 84, 44];
  function air(lamps) {
    const [W, D, H] = AIR, a = new Float32Array(lamps.length ? W * D * H : 1);
    lamps.forEach(([X, Y, Z], n) => { const quay = n < 15, R = quay ? 20 : 11, at = (v, o) => (v - o) / 1.5 - .5, [i, j, k] = [at(X, -180), at(Y, -6), at(Z, 0)], r = R / 1.5, span = (c, m) => [Math.max(0, Math.ceil(c - r)), Math.min(m - 1, Math.floor(c + r))], [i0, i1] = span(i, W), [j0, j1] = span(j, D), [k0, k1] = span(k, H);
      for (let z = k0; z <= k1; z++) for (let y = j0; y <= j1; y++) for (let x = i0; x <= i1; x++) { const d = 2.25 * ((x - i) ** 2 + (y - j) ** 2 + (z - k) ** 2), e = 1 - d / (R * R); if (e > 0) a[(z * D + y) * W + x] += e * e * (quay ? .62 / (1 + d / 90) : 1.5 / (1 + d / 6)); } });
    const b = Uint8Array.from(a, (v) => 255 * Math.sqrt(Math.min(v, 1))), [w, d, h] = lamps.length ? AIR : [1, 1, 1];
    gl.activeTexture(gl.TEXTURE0 + unit + 2); gl.bindTexture(gl.TEXTURE_3D, airT); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, w, d, h, 0, gl.RED, gl.UNSIGNED_BYTE, b); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
  }
  /** Town p (0: Jaffa, 1 to 6: the hills' pictures) is fetched and built while the drone is still over the land. */
  function bring(p) {
    if (!towns.has(p)) { const job = (async () => {
      const r = await fetch(`${media}town-${p}.json${V}`); if (!r.ok) throw new Error(`town ${p} ${r.status}`); const T = await r.json(); await pause();
      const box = [...T.wall.map((w) => [...w.slice(0, 7), 0, w[7], w[8], 1]), ...T.box.map((b) => [...b, 0])];
      const t = { T, boxes: vao(new Float32Array(box.flat()), [4, 4, 3], 1) }; await pause();
      t.holes = vao(new Float32Array(T.hole.flat()), [4, 4, 3], 1); await pause();
      t.bulbs = T.lamp.length && vao(new Float32Array(T.lamp.flat()), [3]); t.green = vao(new Float32Array(T.tree.flatMap(([x, y, z, s, k, q]) => [x, y, z, s, k, q])), [4, 2], 1); t.shapes = shapesOf(T, !p); await pause();
      if (live < 0) { shadow(t); air(T.lamp); await pause(); job.done = t; draw(p, fw || gl.drawingBufferWidth, fh || gl.drawingBufferHeight, { p: [0, -430, 28], yaw: 0, pitch: 0, bank: 0, focal: 2000, px: 0, py: 0, left: 9 }, { lit: 0, mine: 0, on: 0, open: 0, number: 1 }, 0); live = -1; await pause(); }      // once unseen, so the card knows every brush before the flight
      return t;
    })(); towns.set(p, job); job.then((t) => { job.done = t; }, () => towns.delete(p)); }
    for (const old of [...towns.keys()].slice(0, -2)) { const t = towns.get(old).done; if (t && old !== live) { for (const k of ["boxes", "holes", "green", "shapes", "bulbs"]) if (t[k]) { gl.deleteVertexArray(t[k].v); t[k].made.forEach((b) => gl.deleteBuffer(b)); } towns.delete(old); } }
    return towns.get(p);
  }
  const ready = (p) => towns.get(p)?.done;
  const on = (k) => { gl.useProgram(progs[k]); return at[k]; };
  function shadow(t) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, moonF); gl.viewport(0, 0, SH, SH); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
    gl.uniformMatrix4fv(on("shade").uCam, false, moonM); gl.bindVertexArray(t.boxes.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, t.boxes.n); gl.uniformMatrix4fv(on("shade2").uCam, false, moonM); gl.bindVertexArray(t.shapes.v); gl.drawElements(gl.TRIANGLES, t.shapes.n, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(null); gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /** The enamel plate under the window: its number, in both hands. */
  function plate(n) {
    if (held === n) return; held = n; const c = document.createElement("canvas"); c.width = 640; c.height = 256; const x = c.getContext("2d"), a = n.toLocaleString("ar-EG", { useGrouping: false }), b = String(n);
    x.fillStyle = "#f4f1e6"; x.beginPath(); x.roundRect(2, 2, 636, 252, 34); x.fill(); x.fillStyle = "#123a7c"; x.beginPath(); x.roundRect(16, 16, 608, 224, 24); x.fill(); x.fillStyle = "#f7f4ea"; x.textAlign = "center"; x.textBaseline = "middle"; x.direction = "ltr";
    const fit = (s, size) => { do x.font = `600 ${size}px "Readex Pro", sans-serif`; while (x.measureText(s).width > 560 && (size -= 4) > 20); }; fit(a, 128); x.fillText(a, 320, 98); fit(b, 66); x.fillText(b, 320, 192);
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, plateT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
  }

  // ---- the picture: painted with soft edges, then handed to jaffa.js as one sheet --------------------------------------------
  const sheet = tex(unit + 2, gl.CLAMP_TO_EDGE, gl.LINEAR), frame = gl.createFramebuffer(), soft = gl.createFramebuffer(), ink = gl.createRenderbuffer(), depth = gl.createRenderbuffer(); let fw = 0, fh = 0;
  function size(w, h) {
    if (fw === w && fh === h) return; fw = w; fh = h; const many = Math.min(w * h > 2.3e6 ? 2 : 4, gl.getParameter(gl.MAX_SAMPLES));
    gl.activeTexture(gl.TEXTURE0 + unit + 2); gl.bindTexture(gl.TEXTURE_2D, sheet); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindRenderbuffer(gl.RENDERBUFFER, ink); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, many, gl.RGBA8, w, h); gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, many, gl.DEPTH_COMPONENT24, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, soft); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, ink); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sheet, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /**
   * shot: { p: the eye, yaw, pitch, bank, focal: in pixels, px, py: where on the screen it looks, flip: a mirrored hill }
   * light: { lit: windows lit here, mine: the slot we come to, on: how bright it burns, open: its shutters, number }
   */
  function draw(p, w, h, shot, light, seconds) {
    const t = ready(p); if (!t) return false; size(w, h); if (live !== p) { live = p; shadow(t); air(t.T.lamp); }
    const { yaw, pitch, bank, focal, px, py } = shot, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), F = [sy * cp, cy * cp, sp], R0 = [cy, -sy, 0], U0 = [-sy * sp, -cy * sp, cp], cb = Math.cos(bank), sb = Math.sin(bank), R = R0.map((v, i) => (v * cb + U0[i] * sb) * (shot.flip ? -1 : 1)), U = U0.map((v, i) => v * cb - R0[i] * sb), E = shot.p;
    const dot = (a) => -(a[0] * E[0] + a[1] * E[1] + a[2] * E[2]), near = Math.min(4, Math.max(.2, shot.left * .05)), far = 1900, a = 2 * focal / w, b = 2 * focal / h, ox = 2 * px / w - 1, oy = 1 - 2 * py / h, zz = (far + near) / (far - near), zw = -2 * far * near / (far - near), M = new Float32Array(16);
    [...R, dot(R)].forEach((r, i) => { const u = [...U, dot(U)][i], f = [...F, dot(F)][i]; M[i * 4] = a * r + ox * f; M[i * 4 + 1] = b * u + oy * f; M[i * 4 + 2] = zz * f + (i === 3 ? zw : 0); M[i * 4 + 3] = f; });
    const H = t.T.hole.find((o) => o[10] === light.mine), lamp = H ? [H[0] + Math.sin(H[3]) * .5, H[1] - Math.cos(H[3]) * .5, H[2] + H[5] * .55] : [0, 0, -99];
    gl.bindFramebuffer(gl.FRAMEBUFFER, soft); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    const bind = (u, T) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, T); }; bind(unit, noiseT); bind(unit + 1, moonT);
    const start = (k) => { const u = on(k); gl.uniformMatrix4fv(u.uCam, false, M); gl.uniform3f(u.uEye, ...E); gl.uniform1f(u.uLit, light.lit); gl.uniform1f(u.uAir, Math.min(1, shot.left / 300)); gl.uniform1f(u.uMine, light.mine); gl.uniform1f(u.uMineOn, light.on); gl.uniform1f(u.uOpen, light.open); gl.uniform1f(u.uTime, seconds); gl.uniform1f(u.uFocal, focal); gl.uniform1i(u.uNoise, unit); gl.uniform1i(u.uShadow, unit + 1); gl.uniform1i(u.uStreet, unit + 2); gl.uniformMatrix4fv(u.uMoon, false, moonM); gl.uniform4f(u.uLamp, ...lamp, light.on * .55 * light.open); if (H) gl.uniform3f(u.uLampOut, Math.sin(H[3]), -Math.cos(H[3]), 0); return u; };
    start("boxes"); gl.bindVertexArray(t.boxes.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, t.boxes.n);
    start("shapes"); gl.bindVertexArray(t.shapes.v); gl.drawElements(gl.TRIANGLES, t.shapes.n, gl.UNSIGNED_INT, 0);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -6); start("holes"); gl.bindVertexArray(t.holes.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, t.holes.n); gl.disable(gl.POLYGON_OFFSET_FILL);
    let u = start("green"); bind(unit, greenT); gl.uniform1i(u.uGreen, unit); gl.bindVertexArray(t.green.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, t.green.n);
    if (H && light.number && shot.left < 60) { plate(light.number); u = start("plates"); bind(unit, plateT); gl.uniform1i(u.uPlate, unit); gl.uniform4f(u.uAt, H[0], H[1], H[2] - .36, Math.min(.92, H[4] * .85) * (shot.flip ? -1 : 1)); gl.uniform2f(u.uSide, Math.cos(H[3]), Math.sin(H[3])); gl.bindVertexArray(t.none ??= gl.createVertexArray()); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.DST_ALPHA, gl.ONE, gl.ZERO, gl.ONE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-3, -10); u = start("halos"); gl.uniform1f(u.uHalo, 1); gl.bindVertexArray(t.holes.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, t.holes.n);
    gl.disable(gl.POLYGON_OFFSET_FILL); if (t.bulbs) { start("bulbs"); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(t.bulbs.v); gl.drawArrays(gl.POINTS, 0, t.bulbs.n); } gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, soft); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, frame); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); bind(unit + 2, sheet); return true;
  }
  return { bring, ready, draw, unit: unit + 2, path: (p, slot, from) => dronePath(ready(p).T, slot, from) };
}
