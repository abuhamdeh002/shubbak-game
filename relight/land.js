// The land behind Jaffa: a thousand hills with a thousand windows each, so there is a window for everyone who finishes the game.
// Six hill towns are path-traced in Blender (blender/jaffa_city.py, HILL=1 ... 6), dark and lit, and stand on the thousand places of
// media/hills.json. Window N > 788 is window (N - 789) % 1000 of hill floor((N - 789) / 1000), for good: never change hills.json or
// hill-slots.json once the game is out.
//
// jaffaLand(gl, { media, size, image, rest, V, unit }) resolves to { total, hills, draw(base, cam, count, w, h), slot(n, cam), hit(x, y, cam, reach), before(h), bring(h) }
// count: how many windows are lit, nearest hills first; or { key, of(h) }, how many of each hill's (key: changes when they do)
// cam: { x, y, z, to, from }, metres the camera has moved from the page's first view; the hills (1 to 1000) it flies to and comes from. Everything is in the picture's 1600 x 900 units.
"use strict";
const LAND = { JAFFA: 788, EACH: 1000, F: 2687.5, HORIZON: 425, DIST: 430 };
LAND.place = (n) => (n <= LAND.JAFFA ? null : { hill: Math.floor((n - LAND.JAFFA - 1) / LAND.EACH), i: (n - LAND.JAFFA - 1) % LAND.EACH });

async function jaffaLand(gl, { media, size, image, rest, V, unit }) {
  const { F, HORIZON, DIST, EACH, JAFFA: FIRST } = LAND, get = (f) => fetch(media + f + V).then((r) => { if (!r.ok) throw new Error(f + " " + r.status); return r.json(); });
  const [night, lamps, mask, hills, slots] = await Promise.all([image(media + `hills-night${size}.webp`), image(media + `hills-lamps${size}.webp`), image(media + "hills-mask.webp"), get("hills.json"), get("hill-slots.json")]);
  await rest();
  const N = hills.length, COLS = 2, ROWS = 3, total = FIRST + N * EACH;
  const tex = (u, mips, near) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); for (const a of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, a, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, near ? gl.NEAREST : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, near ? gl.NEAREST : mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); return t; };
  const put = async (u, im) => { const t = tex(u, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, im); await rest(); gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); return t; };
  await put(unit, night); await rest(); await put(unit + 1, lamps); await rest(); await put(unit + 2, mask); await rest();

  // whose light each point of a hill is: the turn, 0 to 999, of the nearest window
  const PW = 640, PH = 360, ranks = new Uint8Array(PW * COLS * PH * ROWS * 2).fill(255), far = new Float32Array(PW * PH); let since = performance.now();
  for (let p = 0; p < slots.length; p++) {
    far.fill(1e9); const ox = (p % COLS) * PW, oy = Math.floor(p / COLS) * PH, k = PW / 1600;
    for (let i = 0; i < EACH; i++) {
      const [x, y, w, h] = slots[p][i].map((v) => v * k), R = 15, x0 = Math.max(0, x - R | 0), x1 = Math.min(PW - 1, x + w + R | 0), y0 = Math.max(0, y - R | 0), y1 = Math.min(PH - 1, y + h + R | 0);
      for (let v = y0; v <= y1; v++) for (let u = x0; u <= x1; u++) {
        const dx = Math.max(x - u - .5, 0, u + .5 - x - w), dy = Math.max(y - v - .5, 0, v + .5 - y - h), d = dx * dx + dy * dy, a = v * PW + u;
        if (d < far[a]) { far[a] = d; const o = ((oy + v) * PW * COLS + ox + u) * 2; ranks[o] = i & 255; ranks[o + 1] = i >> 8; }
      }
      if (performance.now() - since > 5) { await rest(); since = performance.now(); }
    }
  }
  tex(unit + 3, false, true); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, PW * COLS, PH * ROWS, 0, gl.RG, gl.UNSIGNED_BYTE, ranks);
  // the hill he flies to, at full size
  const nearTex = [tex(unit + 4, true), tex(unit + 5, true)]; let near = -1, asked = -1;
  for (const u of [4, 5]) { gl.activeTexture(gl.TEXTURE0 + unit + u); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3)); gl.generateMipmap(gl.TEXTURE_2D); }
  async function bring(p) {
    if (asked === p) return; asked = p; near = -1;
    const two = await Promise.all(["night", "lamps"].map((k) => image(media + `hill-${p + 1}-${k}.webp`))); if (asked !== p) return;
    two.forEach((im, i) => { gl.activeTexture(gl.TEXTURE0 + unit + 4 + i); gl.bindTexture(gl.TEXTURE_2D, nearTex[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); }); near = p; dirty = true;
  }

  // ---- the hills, far ones first, each one picture standing in the land ------------------------------------------------
  const prog = gl.createProgram(), shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); };
  shader(gl.VERTEX_SHADER, `#version 300 es
precision highp float;
layout(location = 0) in vec4 aBox;    // where it stands: left, top, size against its picture, distance
layout(location = 1) in vec4 aTown;   // which picture, mirrored, windows lit (0 to 1000), how solid it is
uniform vec3 uBase; uniform vec2 uRes;
out vec2 vAt; flat out vec4 vTown; flat out vec2 vFar;     // distance, and how much steeper than the picture we look down on it
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); float down = clamp((aBox.y + 600. * aBox.z - 425.) / 2687.5 - .0655, 0., .42); c.y *= 1. + .5 * down; vec2 p = (aBox.xy + c * vec2(1600., 900.) * aBox.z) * uBase.x + uBase.yz;
  vAt = vec2(mix(c.x, 1. - c.x, aTown.y), c.y); vTown = aTown; vFar = vec2(aBox.w, down);
  gl_Position = vec4(p / uRes * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
}`);
  shader(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float;
uniform sampler2D uHNight, uHLamps, uHMask, uRank, uNNight, uNLamps; uniform float uNear;
in vec2 vAt; flat in vec4 vTown; flat in vec2 vFar;
out vec4 outColor;
void main() {
  // seen from above, the foot of a round hill comes towards us in the middle: the picture is drawn down there, its top stays
  float side = (vAt.x - .5) / .47, belly = .5 * vFar.y * sqrt(max(1. - side * side, 0.)), foot = .655; vec2 q = vec2(vAt.x, vAt.y < foot + belly ? .05 + (vAt.y - .05) * (foot - .05) / (foot - .05 + belly) : vAt.y - belly);
  vec2 cell = vec2(mod(vTown.x, 2.), floor(vTown.x / 2.)), grid = vec2(2., 3.), uv = (cell + clamp(q, .002, .998)) / grid, dx = dFdx(vAt), dy = dFdy(vAt);
  float a = textureGrad(uHMask, uv, dx / grid, dy / grid).r * vTown.w; float skirt = smoothstep(foot - .01, foot + .03, q.y), high = smoothstep(.01, .12, vFar.y);
  a *= 1. - skirt * high * smoothstep(.0, .26, q.y - foot + .12 * side * side); if (a < .004) discard;
  vec3 n, l;
  if (vTown.x == uNear) { n = textureGrad(uNNight, q, dx, dy).rgb; l = textureGrad(uNLamps, q, dx, dy).rgb; } else { n = textureGrad(uHNight, uv, dx / grid, dy / grid).rgb; l = textureGrad(uHLamps, uv, dx / grid, dy / grid).rgb; }
  vec2 r = texture(uRank, uv).rg * 255.; float turn = r.x + r.y * 256., part = vTown.z / 1000.;
  float small = smoothstep(1.2, 5., max(length(dx) * 1600., length(dy) * 900.) / 5.);           // a window smaller than a point: its share of the light
  float on = mix(step(turn + .5, vTown.z), part, small * .75);
  float air = exp(-max(vFar.x - 430., 0.) / 9000.);                                                // night air between us and the hill
  float own = fract(vTown.x * .37 + vFar.x * .0731);                                               // no two hills burn alike
  vec3 glow = l * l * 2.3 * on, deep = glow * vec3(1.04, .74, .32);                                // far lamps go amber and sink into the air
  float away = smoothstep(450., 2600., vFar.x); glow = mix(glow, deep * mix(.55, 1.05, own), away) * mix(1., .42, smoothstep(2500., 15000., vFar.x));
  vec3 c = n * n * mix(1.5, .8, away) * mix(.5, 1., air) + vec3(.016, .023, .044) * (1. - air) + glow
    + vec3(1., .50, .17) * .085 * part * skirt * mix(.25, 1., high) * exp(-max(q.y - foot, 0.) * 11.) * max(1. - side * side, 0.) * mix(.5, 1., air);      // their light on the olive ground
  outColor = vec4(sqrt(min(c * .5, 1.)) * a, a);
}`);
  gl.linkProgram(prog); await linked(gl, prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("the land: " + gl.getAttachedShaders(prog).map((s) => gl.getShaderInfoLog(s)).join(""));
  const at = (n) => gl.getUniformLocation(prog, n), uBase = at("uBase"), uRes = at("uRes"), uNear = at("uNear");
  gl.useProgram(prog); ["uHNight", "uHLamps", "uHMask", "uRank", "uNNight", "uNLamps"].forEach((n, i) => gl.uniform1i(at(n), unit + i));
  const vao = gl.createVertexArray(), buf = gl.createBuffer(), data = new Float32Array(N * 8);
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
  const paper = tex(unit + 6, true), frame = gl.createFramebuffer(); let fw = 0, fh = 0, painted = "", dirty = true;

  /** Where to stand to see hill h (from 0) as we see Jaffa from the sea. */
  const before = (h) => { const [X, Z, E, , , size] = hills[h], q = size / 100; return { x: X, y: E + 28 * (q - 1), z: Z - DIST * q }; };
  /** Where hill h's picture lies for this camera: left, top, size, distance. Null once it is beside or behind us. */
  function box(h, cam) {
    const [X, Z, E, , , size] = hills[h], d = Z - cam.z, s = size / 100 * DIST / d; if (d < 30 || s > 1.54) return null;
    return [800 + (X - cam.x) * F / d - 800 * s, HORIZON + (28 + cam.y - E) * F / d - 600 * s, s, d];
  }
  /** 1, or less for a hill that stands in the way of the one we come to: all in front of it, and those close behind, so that it has the sky to itself. */
  function clear(h, d, cam) {
    let seen = 1; for (const t of [cam.to, cam.from]) if (t && t - 1 !== h) {
      const [X, Z, , , , size] = hills[t - 1], far = Z - cam.z, way = Math.max(0, Math.min(1, (far - DIST * size / 100) / 900)), back = d - far;
      if (back <= 0) seen = Math.min(seen, way); else if (back < 900) seen = Math.min(seen, Math.max(way, (back - 500) / 400, (Math.abs(hills[h][0] - X) - 260) / 160));
    }
    return seen;
  }
  const lit = (h, count) => (count.of ? count.of(h) : Math.min(EACH, Math.max(0, count - FIRST - h * EACH)));
  /** The land as light (its square root, by half) over clear sky, for a base view { k, x, y } of the picture. Painted again only when something changed. */
  function draw(base, cam, count, w, h) {
    const key = [base.k, base.x, base.y, cam.x, cam.y, cam.z, cam.to, cam.from, cam.hide, count.key ?? Math.floor(count), w, h].join(); if (key === painted && !dirty) return; painted = key; dirty = false;
    const x0 = -base.x / base.k, x1 = (w - base.x) / base.k, y0 = -base.y / base.k, y1 = (h - base.y) / base.k, big = [], seen = [];
    for (let i = 0; i < N; i++) {                             // near ones first: the ground before a near hill hides what stands lower behind it
      if (cam.hide === i + 1) continue; const b = box(i, cam); if (!b || b[0] > x1 || b[0] + 1600 * b[2] < x0 || b[1] > y1 || b[1] + 900 * b[2] < y0) continue;
      const foot = b[1] + 600 * b[2], mid = b[0] + 800 * b[2]; let solid = Math.min(1, (1.53 - b[2]) / .4, clear(i, b[3], cam));
      for (const [f, l, r, q] of big) if (mid > l && mid < r && foot > f) solid = Math.min(solid, 1 - Math.min(1, (foot - f) / 12) * q);
      if (b[2] > .3) big.push([foot, b[0], b[0] + 1600 * b[2], Math.min(1, (b[2] - .3) / .2) * solid]);
      if (solid > .01) seen.push([b, i, solid]);
    }
    let n = 0; for (const [b, i, solid] of seen.reverse()) { data.set(b, n * 8); data.set([hills[i][3], hills[i][4], lit(i, count), solid], n * 8 + 4); n++; }
    gl.activeTexture(gl.TEXTURE0 + unit + 6);
    if (fw !== w || fh !== h) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, fw = w, fh = h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, paper, 0); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog); gl.uniform3f(uBase, base.k, base.x, base.y); gl.uniform2f(uRes, w, h); gl.uniform1f(uNear, near);
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 8);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.disable(gl.BLEND);
    gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.generateMipmap(gl.TEXTURE_2D);
  }
  /** The place on the picture of window n of the land: x, y, width, height. */
  function slot(n, cam) {
    const p = LAND.place(n), b = box(p.hill, cam); if (!b) return null; const [x, y, w, h] = slots[hills[p.hill][3]][p.i];
    return [b[0] + (hills[p.hill][4] ? 1600 - x - w : x) * b[2], b[1] + y * b[2], w * b[2], h * b[2]];
  }
  /** The window under a point of the picture: the nearest one of the first hill there. */
  function hit(x, y, cam, reach) {
    for (let h = 0; h < N; h++) {
      const b = box(h, cam); if (!b || b[2] > 1.1 || clear(h, b[3], cam) < .5) continue; let u = (x - b[0]) / b[2]; const v = (y - b[1]) / b[2]; if (u < 0 || u > 1600 || v < 0 || v > 900) continue; if (hills[h][4]) u = 1600 - u;
      let best = -1, near = Math.max(12, reach / b[2]) ** 2; slots[hills[h][3]].forEach(([sx, sy, w, t], i) => { const d = (sx + w / 2 - u) ** 2 + (sy + t / 2 - v) ** 2; if (d < near) { near = d; best = i; } });
      if (best >= 0) return FIRST + h * EACH + best + 1;
    }
    return 0;
  }
  return { total, unit: unit + 6, hills, before, bring: (h) => bring(hills[h][3]), draw, slot, hit };
}
