// Old Jaffa at night, live. The city is path-traced in Blender (blender/jaffa_city.py) as two layers of light:
// the dark city, and the light of its 788 windows alone. Light only adds, so each window can be lit by itself here,
// with its true glow on the stone around it. The sky, the sea and its reflections are computed for every frame.
// Each window owns one stitch of the game's 14 tatreez motifs (788 stitches), laid as light on the water.
//
// jaffa(canvas, { media, motifs, moon }) resolves to a scene: { slots, stitch(n), light(n, amount), draw(view, seconds, cam, count), pace(ms), more() }
// more() brings the thousand hills behind the city (land.js): then cam moves over the land, and count windows are lit in all.
// The picture is 1600 x 900 units; the water line is at 600.
"use strict";
const JAFFA = { W: 1600, H: 900, SEA: 600, V: (document.currentScript.src.match(/\?.*/) || [""])[0] };   // V: the published version, passed on to the media

/** Waits until a program is built. Any question put to a busy graphics card stops the page, so the first one comes only when it has caught up. */
async function linked(gl, prog) {
  const turn = (ms) => new Promise((ok) => setTimeout(ok, ms)), mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), par = gl.getExtension("KHR_parallel_shader_compile"); gl.flush();
  for (let i = 0; mark && i < 250 && !gl.isContextLost(); i++) { await turn(12); if (gl.getSyncParameter(mark, gl.SYNC_STATUS) === gl.SIGNALED) break; }
  gl.deleteSync(mark); if (par) while (!gl.getProgramParameter(prog, par.COMPLETION_STATUS_KHR) && !gl.isContextLost()) await turn(12);
}

async function jaffa(canvas, { media, motifs, moon = 1330 }) {   // moon: how far across the picture it hangs
  const { W, SEA, V } = JAFFA;
  // It starts in small pieces, so the page under it never stops: every heavy step waits for a pause in the scrolling (the still
  // pictures stand there until then), and pictures are unpacked off the page's own thread.
  let moved = performance.now(); const scrolls = () => { moved = performance.now(); }; addEventListener("scroll", scrolls, { passive: true });
  const rest = async () => { do await new Promise((ok) => setTimeout(ok, Math.max(0, moved + 120 - performance.now()))); while (performance.now() - moved < 120); };
  const image = async (src) => {
    const r = await fetch(src + V); if (!r.ok) throw new Error(src + " " + r.status); const blob = await r.blob();
    try { return await createImageBitmap(blob, { premultiplyAlpha: "none", colorSpaceConversion: "none" }); } catch { /* an older browser: a plain picture */ }
    const im = new Image(); im.src = URL.createObjectURL(blob); await im.decode(); return im;
  };
  const size = Math.min(screen.width, screen.height) < 700 ? "-small" : "";   // phones
  const [night, lamps, mask, boats, slots, book] = await Promise.all([
    image(media + `jaffa-night${size}.webp`), image(media + `jaffa-lamps${size}.webp`), image(media + `jaffa-mask${size}.webp`), image(media + "jaffa-boats.webp"),
    fetch(media + "slots.json" + V).then((r) => r.json()), fetch(motifs + V).then((r) => r.json())]);
  await rest();
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl) throw new Error("WebGL 2 is not available");

  // ---- the stitches: 14 motifs in two rows, stitched in the order of the game's acts, row by row ------------------
  const COLS = 118, ROWS = 31, stitches = [];
  const THREAD = { r: [255, 52, 30], g: [122, 176, 62], y: [255, 190, 84], p: [188, 84, 190], k: [214, 142, 88] };
  for (let line = 0; line < 2; line++) {
    const set = book.motifs.slice(line * 7, line * 7 + 7), wide = set.reduce((s, m) => s + m.grid[0].length, 0);
    const gap = (COLS - wide) / 7; let x = gap / 2;
    for (const m of set) {
      const top = line * 16 + Math.floor((15 - m.grid.length) / 2);
      m.grid.forEach((row, j) => [...row].forEach((c, i) => { if (c !== ".") stitches.push({ x: Math.round(x) + i, y: top + j, c: THREAD[c], motif: m }); }));
      x += m.grid[0].length + gap;
    }
  }
  if (stitches.length !== slots.length) throw new Error(`${slots.length} windows but ${stitches.length} stitches`);

  // ---- textures ------------------------------------------------------------------------------------------------------
  const tex = (unit, filter, mips) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : filter);
  };
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  for (const [i, im] of [night, lamps].entries()) { await rest(); tex(i, gl.LINEAR, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, im); await rest(); gl.activeTexture(gl.TEXTURE0 + i); gl.generateMipmap(gl.TEXTURE_2D); }
  await rest();
  tex(2, gl.LINEAR, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, mask); gl.generateMipmap(gl.TEXTURE_2D);
  await rest();
  // how much of the window light reaches each point, from the windows that are lit
  const share = new Uint8Array(W * SEA); tex(3, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, W, SEA, 0, gl.RED, gl.UNSIGNED_BYTE, share);
  const cloth = new Uint8Array(COLS * ROWS * 4); tex(4, gl.LINEAR, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, COLS, ROWS, 0, gl.RGBA, gl.UNSIGNED_BYTE, cloth); gl.generateMipmap(gl.TEXTURE_2D);
  tex(5, gl.LINEAR, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, boats); gl.generateMipmap(gl.TEXTURE_2D);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);

  // Every point belongs to the windows near it, the nearest by far the most: inside a pane, only to that pane.
  const REACH = 56, all = new Float32Array(W * SEA), lit = new Float32Array(W * SEA), amounts = new Float32Array(slots.length);
  function spread(i, into, by) {
    const [x, y, w, h] = slots[i];
    const x0 = Math.max(0, Math.floor(x - REACH)), x1 = Math.min(W - 1, Math.ceil(x + w + REACH)), y0 = Math.max(0, Math.floor(y - REACH)), y1 = Math.min(SEA - 1, Math.ceil(y + h + REACH));
    for (let v = y0; v <= y1; v++) {
      const dy = Math.max(y - v - .5, 0, v + .5 - y - h);
      for (let u = x0; u <= x1; u++) {
        const dx = Math.max(x - u - .5, 0, u + .5 - x - w), d = dx * dx + dy * dy, fade = 1 - d / (REACH * REACH);
        if (fade > 0) into[v * W + u] += by * fade * fade / ((d + .4) * (d + .4));
      }
    }
    return [y0, y1];
  }
  for (let i = 0, since = performance.now(); i < slots.length; i++) { spread(i, all, 1); if (performance.now() - since > 6) { await rest(); since = performance.now(); } }
  let sum = 0, dirty = null;
  function light(n, amount) {      // window n (1-based) shines by amount: 0 dark, 1 lit, up to 2
    const i = n - 1, by = amount - amounts[i]; if (!by) return;
    const [a, b] = spread(i, lit, by); amounts[i] = amount; sum += by;
    dirty = dirty ? [Math.min(dirty[0], a), Math.max(dirty[1], b)] : [a, b];
    const s = stitches[i], o = (s.y * COLS + s.x) * 4; cloth.set([...s.c, 255].map((v) => v * Math.min(1, amount)), o);
  }
  // aim: how bright each window should be, (slot, i) => amount. They are lit a few milliseconds a frame, so a sweep over all of them never stops the page.
  let want = null, turn = 0;
  function aim(f) { want = f; turn = 0; }
  function follow() { for (const t = performance.now(); want && performance.now() - t < 4; turn++) { if (turn >= slots.length) { want = null; break; } light(turn + 1, want(slots[turn], turn)); } }
  function upload() {
    if (!dirty) return;
    const [a, b] = dirty, rest = sum / slots.length; dirty = null;
    for (let p = a * W; p < (b + 1) * W; p++) share[p] = Math.min(255, 127 * (all[p] > 0 ? Math.max(0, lit[p]) / all[p] : rest) + .5);
    gl.activeTexture(gl.TEXTURE3); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, a, W, b - a + 1, gl.RED, gl.UNSIGNED_BYTE, share, a * W);
    gl.activeTexture(gl.TEXTURE4); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, COLS, ROWS, gl.RGBA, gl.UNSIGNED_BYTE, cloth); gl.generateMipmap(gl.TEXTURE_2D);
  }

  // ---- the picture ---------------------------------------------------------------------------------------------------
  const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.), 0., 1.); }`));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float;
uniform sampler2D uNight, uLamps, uMask, uShare, uCloth, uBoats, uLand, uTown; uniform float uTownOn;      // the town in full (town.js) lies over the picture once we fly into it
uniform vec3 uView;     // page units per device pixel, and the page point at the top left
uniform vec2 uRes; uniform float uT;
uniform vec3 uHome, uMove, uCam; uniform vec2 uFar;   // the same for the sky and the land behind; from the city's picture to theirs; is the land here, is the city behind us
out vec4 outColor;
const float SEA = 600., HORIZON = 425.03, EYE = 28., F = 2687.5;
const vec2 CITY = vec2(1600., 600.);

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.; a *= .5; } return s; }

const vec2 MOON = vec2(${moon}., 118.); const float MR = 25.;
vec3 sky(vec2 p, bool full) {
  float up = clamp((SEA - p.y) / 600., 0., 1.4);
  vec3 c = mix(vec3(.030, .050, .112), vec3(.0060, .0100, .034), pow(up, .62));
  c += vec3(.016, .012, .012) * exp(-up * 5.);                        // the last warmth over the land
  vec2 m = p - MOON; float d = length(m);
  c += vec3(.36, .45, .66) * (.055 * exp(-d / 42.) + .040 * exp(-d / 190.));
  if (!full) { c += vec3(.9, .92, 1.) * .8 * smoothstep(MR, MR - 6., d); return c; }
  // thin cloud, silver near the moon
  float cl = smoothstep(.46, .92, fbm(vec2(p.x * .0034 + uT * .004, p.y * .011) + .6 * fbm(p * .006 - uT * .003)));
  // stars: three sizes of grid, each star with its own place, colour and flicker
  float star = 0.; vec3 tint = vec3(0.);
  for (int k = 0; k < 3; k++) {
    float g = k == 0 ? 46. : k == 1 ? 24. : 13.; vec2 q = p / g + float(k) * 17.3, id = floor(q); float h = hash(id + 3.1);
    if (h > (k == 0 ? .78 : k == 1 ? .80 : .78)) {
      vec2 at = .15 + .7 * vec2(hash(id + 1.7), hash(id + 9.2)); float r = length(fract(q) - at) * g, w = max(.42, .6 * uHome.x), b = pow(hash(id + 5.5), 3.) * (k == 0 ? 1.5 : k == 1 ? .6 : .26) + .05;
      float tw = 1. + .35 * sin(uT * (1.2 + 3. * h) + h * 90.) * (1. - up * .6);
      float v = b * tw * exp(-r * r / (w * w)) * (.36 / (w * w)) ;
      tint += v * mix(vec3(1., .82, .62), vec3(.72, .84, 1.), hash(id + 2.2));
    }
  }
  c += tint * (1. - .85 * cl) * smoothstep(.02, .35, up) * smoothstep(MR + 1., MR + 16., d);
  // the moon: a lit crescent on a ball that earthlight just shows
  if (d < MR + 1.5) {
    float edge = smoothstep(MR + .6 * uHome.x, MR - .6 * uHome.x, d); vec3 n = vec3(m / MR, sqrt(max(0., 1. - dot(m, m) / (MR * MR))));
    float sunny = smoothstep(-.02, .30, dot(n, normalize(vec3(.78, .30, -.34))));
    float seas = .62 + .38 * smoothstep(.30, .62, fbm(n.xy * 2.3 + 4.)) + .12 * (fbm(n.xy * 9.) - .5);
    c = mix(c, vec3(1., .965, .88) * seas * (1.7 * sunny + .022), edge);
  }
  c += cl * (vec3(.010, .013, .022) + vec3(.30, .36, .50) * .20 * exp(-d / 150.));
  return c;
}

// the sky, and the land under it
vec3 back(vec2 q, float lod, bool full) {
  vec3 s = sky(q, full); if (uFar.x == 0.) return s;
  float fall = q.y - 236.; if (fall > -6.) {                          // the ground between the hills: fields and terrace walls under the moon, rising gently to the horizon
    float d = max(uCam.y + 75. - .0703 * uCam.z, 20.) * F / max(fall, 1.), foot = d / F * uHome.x; vec2 w = vec2((q.x - 800.) * d / F + uCam.x, d + uCam.z);
    float fields = mix(.5, vnoise(w * vec2(.011, .007)), exp(-foot * .012)), wall = w.y * .055 + 1.6 * vnoise(w * .012), line = smoothstep(.16, .04, abs(fract(wall) - .5)) * exp(-foot * foot * 40.);
    float trees = smoothstep(.62, .78, vnoise(w * .11)) * exp(-foot * foot * 9.), air = exp(-d / 7000.);
    vec3 g = vec3(.0120, .0145, .0165) * (.35 + 1.2 * fields) * (1. - .6 * trees) + vec3(.004, .0044, .0053) * line; g *= 1. + .9 * smoothstep(200., 1200., uCam.z); s = mix(s, mix(s * .9 + vec3(.002, .003, .006), g, air), smoothstep(-6., 5., fall) * (1. - smoothstep(7600., 9300., w.y) * smoothstep(900., 2200., d)) * uFar.x);      // no empty fields behind the last hill
  }
  vec2 uv = (q - uHome.yz) / uHome.x / uRes; if (uv.y < 0. || uv.y > 1.) return s;
  vec4 l = lod < 0. ? texture(uLand, vec2(uv.x, 1. - uv.y)) : textureLod(uLand, vec2(uv.x, 1. - uv.y), lod + .4); l *= uFar.x;
  return s * (1. - l.a) + l.rgb * l.rgb * 2. / max(l.a, .02);
}

float glow(vec2 p) { return texture(uShare, p / CITY).r * 2.008; }
// city and sky at a point above the water line; lod blurs the city
vec3 scene(vec2 p, float lod, bool full) {
  vec2 uv = vec2(p.x, max(p.y, 0.)) / CITY; vec3 s = back(p * uMove.x + uMove.yz, lod, full);
  if (p.y < 0. || p.x < 0. || p.x > 1600.) return s;
  vec3 a = lod < 0. ? texture(uNight, uv).rgb : textureLod(uNight, uv, lod).rgb, b = lod < 0. ? texture(uLamps, uv).rgb : textureLod(uLamps, uv, lod).rgb;
  float k = lod < 0. ? texture(uMask, uv).r : textureLod(uMask, uv, lod).r;
  return s * (1. - k) + a * a + b * b * (lod < 0. ? 2.3 : 3.6) * glow(p);
}

// the slope of the water along and across our view, at a point of the sea in metres; pix is what a pixel covers
vec2 slope(vec2 p, vec2 pix) {
  vec2 s = vec2(0.); float gust = .65 + .7 * vnoise(p * vec2(.012, .02) + vec2(uT * .03, 0.));
  p += 1.4 * vec2(vnoise(p * .23 + uT * .1), vnoise(p * .21 + 31. - uT * .08));
  for (int k = 0; k < 9; k++) {
    float L = 19. * pow(.66, float(k)), a = -1.35 + 2.399 * float(k); a = 1.57 + .75 * sin(a * 3.1);     // wave length, and heading: mostly toward us
    vec2 dir = vec2(cos(a), sin(a)); float w = 6.2832 / L;
    float seen = exp(-pow(dot(abs(dir), pix) / L * 1.9, 2.));
    s += dir * cos(dot(dir, p) * w + uT * sqrt(9.8 * w) * .55 + float(k) * 2.1) * .0060 * (1. + .10 * float(k)) * seen;
  }
  return s * gust;
}

// the embroidery: which stitch lies at a point of the water, and how much thread is under it
vec4 thread(vec2 p, vec2 s) {
  float g = p.y + 400.; vec2 c = vec2((p.x - 800.) / (g * .01005) + 59., 31. - 158290. * (1. / g - 1. / 1284.)) + s;
  if (c.x < -3. || c.y < -3. || c.x >= 121. || c.y >= 34.) return vec4(0.);
  vec4 halo = textureLod(uCloth, c / vec2(118., 31.), 1.3) * .5 + textureLod(uCloth, c / vec2(118., 31.), 2.4) * .5;
  vec4 t = texelFetch(uCloth, ivec2(c), 0); vec2 f = fract(c) - .5;
  float px = uView.x / (g * .01005), a = abs(f.x + f.y), b = abs(f.x - f.y), w = .15 + px * .35;
  float over = smoothstep(w + .07 + px, w, a), under = smoothstep(w + .07 + px, w, b) * (1. - .55 * over);
  float round_ = smoothstep(.56, .40, max(abs(f.x), abs(f.y)));
  float ply = .78 + .22 * cos((f.x - f.y) * 34.) * smoothstep(.05, .02, px);                       // twisted cotton
  float on = t.a * max(over, under) * round_ * (c.x < 0. || c.y < 0. || c.x >= 118. || c.y >= 31. ? 0. : 1.);
  return vec4(t.rgb * t.rgb * on * ply * (.72 + .56 * hash(floor(c))) + halo.rgb * halo.rgb * .34, on);
}

vec3 water(vec2 p) {
  float down = p.y - HORIZON, d = EYE * F / down;                    // metres out from the camera
  vec2 w = vec2((p.x - 800.) * d / F, d), pix = vec2(d / F, d * d / (EYE * F)) * uView.x;
  vec2 s = slope(w, pix);
  float near = smoothstep(SEA, 900., p.y), rough = mix(.0052, .0088, near);
  float j = hash(gl_FragCoord.xy * .37 + fract(uT) * 7.) - .5; vec3 c = vec3(0.); float sum = 0.;
  for (int i = 0; i < 12; i++) {
    float q = (float(i) + .5 + j) / 12. * 2. - 1., g = exp(-q * q * 2.2);
    float y = 2. * SEA - p.y - 2. * F * (s.y + q * rough * 2.1) * .55, x = p.x + 2. * F * s.x * (EYE / d) * 1.4;
    y = y > SEA ? 2. * SEA - y : y;
    c += g * scene(vec2(x, min(y, SEA - 13.)), 1.6 + 1.6 * abs(q), false); sum += g;
  }
  c /= sum;
  float graze = down / F, fres = .02 + .98 * pow(1. - clamp(graze + s.y * 1.6, 0., 1.), 7.5);
  c = c * mix(.92, .74, near) * fres * 1.25 + vec3(.0035, .0080, .0150);
  c *= mix(.55, 1., smoothstep(SEA, SEA + 9., p.y));                 // the dark foot of the wharf
  // the stitches: thread of light lying on the swell, catching on the crests
  vec4 t = thread(p, s * vec2(9., 15.));
  // Dyed thread: it takes the city's own light off the water, so it breaks and flares on the same ripples.
  float scale = (p.y + 400.) / 1150., grain = vnoise(vec2(p.x * .085, p.y * 1.05) / scale + vec2(uT * .35, uT * .9 + 9. * s.y));
  float glint = pow(smoothstep(.18, .95, grain + 7. * s.y), 1.7), lum = dot(c, vec3(.35, .45, .2));
  c = c * (1. - .72 * t.a) + t.rgb * (.085 + lum * 1.9 + (.10 + lum * 7.) * glint * 1.5);
  return c;
}

// three fishing boats moored along the wharf, each riding the swell on its own, with its own dark reflection
vec4 boat(vec2 p) {
  float k = p.x < 480. ? 0. : p.x < 1050. ? 1. : 2., ph = uT * .8 + k * 2.1, line = 604.5, a = .016 * sin(ph);
  vec2 at = vec2(k < .5 ? 330. : k < 1.5 ? 775. : 1228., line); float dim = 1.;
  if (p.y > line) { p.y = 2. * line - p.y + (p.y - line) * .2; p.x += 90. * slope(vec2(p.x, p.y) * .16, vec2(.1)).x; dim = .42 * smoothstep(660., 612., 2. * line - p.y); }
  vec2 q = p - at; q = vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a) + .7 * sin(ph * 1.3)) + at;
  return texture(uBoats, vec2(q.x / 1600., (q.y - 520.) / 100.)) * (dim < 1. ? vec4(vec3(dim), 1.9 * dim) : vec4(1.));
}

void main() {
  vec2 p = uView.yz + vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) * uView.x;
  vec2 q = p * uMove.x + uMove.yz; vec3 c = vec3(0.); vec4 town = uTownOn > 0. ? texelFetch(uTown, ivec2(gl_FragCoord.xy), 0) * uTownOn : vec4(0.);
  if (uFar.y < 1. && town.a < .997) {
    c = p.y < SEA ? scene(p, -1., true) : water(p);
    vec4 b = p.y > 520. && p.y < 690. ? boat(p) : vec4(0.); b.rgb *= b.rgb; c = c * (1. - b.a) + b.rgb;
  }
  if (uFar.y > 0. && town.a < .997) c = mix(c, back(uHome.yz + vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) * uHome.x, -1., true), uFar.y);
  c = c * (1. - town.a) + town.rgb * town.rgb * 2. / max(town.a, .02);
  // film: a soft shoulder that keeps lamp colour, a slight vignette, and grain so dark blues never band
  c *= 1.18; c = mix(c * c * 3.2, c, smoothstep(0., .22, max(c.r, max(c.g, c.b)))); float l = max(c.r, max(c.g, c.b)); vec3 k = c / max(l, 1e-4); l = 1. - exp(-l * 1.12); c = mix(k * l, 1. - exp(-c * 1.12), .35);
  if (uFar.y > 0.) q = uHome.yz + vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) * uHome.x; q = mix(q, vec2(1600., 900.) * vec2(gl_FragCoord.x / uRes.x, 1. - gl_FragCoord.y / uRes.y), uTownOn); vec2 v = (q - vec2(800., 430.)) / vec2(1150., 800.); c *= 1. - .30 * min(dot(v, v), 1.3);
  c = pow(max(c, 0.), vec3(1. / 2.2));
  outColor = vec4(c + (hash(gl_FragCoord.xy + fract(uT) * 61.) - .5) * .012, 1.);
}`));
  gl.linkProgram(prog);
  await linked(gl, prog);
  await rest(); removeEventListener("scroll", scrolls);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error([...gl.getAttachedShaders(prog) ?? []].map((s) => gl.getShaderInfoLog(s)).join("") || gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const at = (n) => gl.getUniformLocation(prog, n);
  ["uNight", "uLamps", "uMask", "uShare", "uCloth", "uBoats"].forEach((n, i) => gl.uniform1i(at(n), i));
  const spare = 6; gl.uniform1i(at("uLand"), 12); gl.uniform1i(at("uTown"), 15); const uTownOn = at("uTownOn");
  const uView = at("uView"), uRes = at("uRes"), uT = at("uT"), uHome = at("uHome"), uCam = at("uCam"), uMove = at("uMove"), uFar = at("uFar"), still = { x: 0, y: 0, z: 0 };
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;      // then the clock stands still, and nothing may wait for it
  let hills = null, coming = null, came = 0, towns = null, building = null;
  const script = (name) => new Promise((ok, no) => { const s = document.createElement("script"); s.src = media + "../" + name + V; s.onload = ok; s.onerror = no; document.head.append(s); });

  // How sharp this computer can paint and stay smooth: 1, or less once frames keep taking over 38 ms (a phone held at 30 fps is fine).
  // A covered window also runs slow, so once frames are quick again it tries full sharpness, twice at most.
  let quality = 1, mean = 16, frames = 0, before = 0, tries = 2;
  function pace(ms) {
    const dt = ms - before; before = ms;
    if (dt <= 0 || dt >= 250) return quality;
    mean += (dt - mean) * .06; frames++;
    if (frames > 60 && mean > 38 && quality > .45) { quality *= .8; frames = 0; mean = 16; }
    else if (frames > 240 && mean < 20 && quality < 1 && tries > 0) { quality = 1; frames = 0; tries--; }
    return quality;
  }

  return {
    slots, light, aim, pace,
    get land() { return hills; },
    more: () => coming ??= (async () => { if (!window.jaffaLand) await script("land.js"); return hills = await jaffaLand(gl, { media, size, image, rest, V, unit: spare }); })(),
    /** The towns in full, for the flight to one window (town.js). */
    towns: () => building ??= (async () => { if (!window.jaffaTown) await script("town.js"); return towns = await jaffaTown(gl, { media, V, image, unit: 13 }); })(),
    due: (ms) => ms - before > 12,   // fast screens ask 120 to 240 times a second; about 60 to 80 is plenty
    stitch: (n) => stitches[n - 1],
    // view: { k, x, y } = device pixels per page unit, and where the page's corner lands; cam: how far we have flown (land.js); count: windows lit in all; drone: { p, shot, light, fade }, a town to stand in
    draw(view, seconds, cam = still, count = 0, drone = null) {
      follow(); upload(); const inside = drone && towns?.draw(drone.p, canvas.width, canvas.height, drone.shot, drone.light, seconds) ? drone.fade : 0;
      if (hills) { hills.draw(view, cam, count, canvas.width, canvas.height); came ||= seconds; }
      const d = Math.max(30, 430 - cam.z), f = 430 / d, ox = 800 * (1 - f) - cam.x * 2687.5 / d, oy = 425.03 * (1 - f) + cam.y * 2687.5 / d, gone = inside === 1 ? 1 : Math.min(1, Math.max(0, (200 - 430 + cam.z) / 110));
      gl.useProgram(prog); gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform3f(uView, 1 / (view.k * f), (-view.x / view.k - ox) / f, (-view.y / view.k - oy) / f); gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform3f(uHome, 1 / view.k, -view.x / view.k, -view.y / view.k); gl.uniform3f(uMove, f, ox, oy); gl.uniform2f(uFar, !hills ? 0 : calm ? 1 : Math.min(1, Math.max(.001, seconds - came) / 1.2), gone);
      gl.uniform1f(uTownOn, inside); gl.uniform3f(uCam, cam.x, cam.y, cam.z); gl.uniform1f(uT, seconds % 3600);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
