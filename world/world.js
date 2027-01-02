// The world of the game, seen through any number of windows. The picture comes from the game's own shaders
// (shaders.js, made by tools/site_shaders.mjs) and its own drawings (tools/site_art.py). A window is only a hole:
// draw() is told where a window is and what time it shows, and paints that piece of the one world.
import SHADERS from "./shaders.js?v=41a868b2";
import { live } from "./life.js?v=41a868b2";

export const NOW = 0, PAST = 1, NIGHT = 2, ALL = 7;
const STILL = ["scenery", "war", "sea", "sea_past", "years", "shut", "lens_edge", "dot_strength", "angle_deg", "cell"];   // values of the city's shader that the website never changes
export const shows = (lens, mask) => (mask >> lens & 1) === 1;
export const TITLE = 24, HEM = 35;      // world units: a window's wooden bar, and the bar with its stitched hem

// lens.gd: one blue-black ink, one warm stock, one hot colour. Each lens is another print of the same city.
const rgb = (h, a = 1) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).concat(a);
const dark = (c, k) => [c[0] * (1 - k), c[1] * (1 - k), c[2] * (1 - k)];
const PAPER = ["F2EBDD", "F0DCB3", "161C35"].map((h) => rgb(h));
const INK = ["1A1C2C", "5A3D14", "74E8D4"].map((h) => rgb(h));
const GROUND = ["2C3152", "7A5520", "2F6F78"].map((h) => rgb(h));
const LIP = ["7880AD", "C99A4A", "74E8D4"].map((h) => rgb(h));
const MOSS = [[rgb("6E7A45"), 0.6], [rgb("8C8A3E"), 0.4], [rgb("6E7A45"), 0]];
const LAMP = [rgb("F6A04D"), rgb("FFB24A"), rgb("F6A04D")];
const VERMILION = rgb("EF4A2F"), KEY_RED = "#B81E14";
export const DOOR = [34, 50];

const VERT = `#version 300 es
in vec2 a;uniform vec4 u_rect,u_view,u_turn;out vec2 v_world,v_uv;
void main(){v_uv=a;vec2 p=u_rect.xy+a*u_rect.zw;v_world=p;vec2 d=p-u_turn.xy;
p=u_turn.xy+vec2(d.x*u_turn.w-d.y*u_turn.z,d.x*u_turn.z+d.y*u_turn.w);vec2 q=(p-u_view.xy)/u_view.zw;gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0,1);}`;
const FRAG = "#version 300 es\nprecision highp float;in vec2 v_world,v_uv;out vec4 o;";
const OWN = {
  flat: FRAG + "uniform vec4 color;void main(){o=color;}",
  // the shadow a window throws on what lies behind it
  shade: FRAG + `uniform vec4 box;uniform vec4 color;uniform float soft;
void main(){vec2 h=box.zw*.5,d=abs(v_world-box.xy-h)-h+4.;float k=length(max(d,0.))+min(max(d.x,d.y),0.)-4.;k=clamp(1.-k/soft,0.,1.);o=vec4(color.rgb,color.a*k*k*(3.-2.*k));}`,
  tex: FRAG + "uniform sampler2D TEXTURE;uniform float alpha;void main(){vec4 t=texture(TEXTURE,v_uv);o=vec4(t.rgb/max(t.a,.001),t.a*alpha);}",
  // four grey pictures side by side become the four channels of one surface map
  join: FRAG + "uniform sampler2D TEXTURE;void main(){vec2 u=v_uv*.5;o=vec4(texture(TEXTURE,u).r,texture(TEXTURE,u+vec2(.5,0)).r,texture(TEXTURE,u+vec2(0,.5)).r,texture(TEXTURE,u+.5).r);}",
  // level.gd DoorGlow and DoorRing, his soft contact shadow: rounds of colour, laid one over the other
  rounds: FRAG + `uniform vec4 at;uniform vec4 col[8];uniform vec4 disc[8];uniform int n;
void main(){vec4 s=vec4(0);float px=fwidth(v_world.x)*.75;for(int i=0;i<n;i++){vec4 d=disc[i];float r=length((v_world-at.xy-vec2(0,d.w))/vec2(1,d.y));
float k=d.z>0.?smoothstep(d.z*.5+px,d.z*.5-px,abs(r-d.x)):smoothstep(d.x+px,d.x-px,r);float a=col[i].a*k;s.rgb=mix(s.rgb,col[i].rgb,a/max(s.a+a*(1.-s.a),.0001));s.a+=a*(1.-s.a);}o=s;}`,
  // the lamplight over the threshold: a slanting band that fades with an ease
  pool: FRAG + `uniform vec4 at;uniform vec4 color;uniform float hw;
void main(){float k=clamp((v_world.y-at.y)/4.,0.,1.);float w=mix(hw-4.,hw+34.,k);float px=fwidth(v_world.x);
float a=smoothstep(w+px,w-px,abs(v_world.x-at.x))*(1.-k)*(1.-k)*step(at.y,v_world.y);o=vec4(color.rgb,color.a*a);}`,
};

// one round-ended stroke per instance, smooth at any size: people, birds, smoke, dust, the red thread
const STROKES = [`#version 300 es
in vec2 a;in vec3 p,q;in vec4 c;uniform vec4 u_view;uniform float px;out vec2 w;flat out vec3 P,Q;flat out vec4 C;
void main(){vec2 lo=min(p.xy-p.z,q.xy-q.z)-1./px,hi=max(p.xy+p.z,q.xy+q.z)+1./px;w=mix(lo,hi,a);P=p;Q=q;C=c;vec2 s=(w-u_view.xy)/u_view.zw;gl_Position=vec4(s.x*2.-1.,1.-s.y*2.,0,1);}`,
`#version 300 es
precision highp float;in vec2 w;flat in vec3 P,Q;flat in vec4 C;uniform float px;out vec4 o;
void main(){vec2 b=Q.xy-P.xy;float h=clamp(dot(w-P.xy,b)/max(dot(b,b),1e-6),0.,1.),d=length(w-P.xy-b*h)-mix(P.z,Q.z,h);o=vec4(C.rgb,C.a*clamp(.5-d*px,0.,1.));}`];
const MOST = 1500;

const BLEND = {
  mix: (g) => g.blendFuncSeparate(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA, g.ONE, g.ONE_MINUS_SRC_ALPHA),
  add: (g) => g.blendFuncSeparate(g.SRC_ALPHA, g.ONE, g.ZERO, g.ONE),
  mul: (g) => g.blendFuncSeparate(g.DST_COLOR, g.ZERO, g.ZERO, g.ONE),
};

const picture = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + " " + r.status);
  const blob = await r.blob();
  try { return await createImageBitmap(blob, { premultiplyAlpha: "none", colorSpaceConversion: "none" }); } catch { /* an older browser: a plain picture */ }
  const im = new Image(); im.src = URL.createObjectURL(blob); await im.decode(); return im;
};

/** The old key on its cord (level.gd DoorKey), drawn once, large. */
function keyPicture(k) {
  const c = document.createElement("canvas"); c.width = 16 * k; c.height = 44 * k;
  const x = c.getContext("2d"); x.scale(k, k); x.translate(8, 12); x.lineCap = "butt";
  const key = (ox, oy, col, grow) => {
    const line = (x0, y0, x1, y1, w) => { x.lineWidth = Math.max(w, 0.05); x.beginPath(); x.moveTo(ox + x0, oy + y0); x.lineTo(ox + x1, oy + y1); x.stroke(); };
    x.strokeStyle = x.fillStyle = col;
    for (const [px, py] of [[0, 3.8], [-2.14, 7.3], [2.14, 7.3]]) { x.lineWidth = Math.max(1.25 + grow, 0.05); x.beginPath(); x.arc(ox + px, oy + py, 1.8, 0, 7); x.stroke(); }
    x.beginPath(); x.arc(ox, oy + 6.1, Math.max(1.2 + grow / 2, 0.05), 0, 7); x.fill();
    const w = 2 + grow; line(0, 8.4, 0, 27.6, w); x.beginPath(); x.arc(ox, oy + 27.6, Math.max(w, 0.4) / 2, 0, 7); x.fill();
    line(-2, 10.4, 2, 10.4, 0.8 + grow); line(-1.7, 11.4, 1.7, 11.4, 0.5 + grow); line(-2, 22.1, 2, 22.1, 0.7 + grow);
    for (const [rx, ry, rw, rh] of [[0, 22.8, 2.2, 5.6], [2.2, 22.8, 0.7, 4.2], [2.9, 22.8, 1.1, 5.6], [4, 24.1, 1.3, 3.1]]) {
      const g = grow / 2; if (rw + 2 * g > 0 && rh + 2 * g > 0) x.fillRect(ox + rx - g, oy + ry - g, rw + 2 * g, rh + 2 * g);
    }
  };
  x.strokeStyle = "rgb(26,18,18)"; x.lineWidth = 0.9; x.beginPath(); x.moveTo(0, -10); x.lineTo(0, 2.4); x.stroke();
  key(0.9, 0.9, "rgba(8,8,13,.55)", 0.6); key(0, 0, KEY_RED, 0); key(-0.5, -0.4, "rgba(255,204,179,.28)", -1.1);
  return c;
}

export class World {
  /** canvas: shown on the page, or none (then everything is copied out). */
  constructor(base, canvas) {
    this.base = base;
    this.canvas = canvas ?? document.createElement("canvas");
    this.shown = !!canvas;
    const g = this.gl = this.canvas.getContext("webgl2", { antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
    if (!g) throw new Error("no WebGL2");
    this.lost = false;
    this.canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.lost = true; });
    this.clock = 0;                                    // seconds, for everything that moves by itself
    this.sky = [0, 0, 0, 90]; this.moon = [0, -90];    // the lens's own sky
    this.calm = false; this.detail = 1;
  }

  /** Compiles and loads off the main thread where the browser can. */
  async load() {
    const g = this.gl, par = g.getExtension("KHR_parallel_shader_compile");
    const vs = g.createShader(g.VERTEX_SHADER); g.shaderSource(vs, VERT); g.compileShader(vs);
    const make = (name, glsl, uniforms = {}, blend = "mix") => {
      const fs = g.createShader(g.FRAGMENT_SHADER); g.shaderSource(fs, glsl); g.compileShader(fs);
      const id = g.createProgram(); g.attachShader(id, vs); g.attachShader(id, fs); g.bindAttribLocation(id, 0, "a"); g.linkProgram(id);
      return { name, id, fs, uniforms, blend };
    };
    // The painted city is one shader for all three worlds: seconds of building on a first visit. One small one for each, with what never changes written in, is ready several times sooner.
    const { paper, ...others } = SHADERS, fixed = (lens) => Object.entries({ lens_id: ["int", lens], ...(lens === NOW ? {} : { live_sky: ["float", 0] }), ...Object.fromEntries(STILL.map((k) => [k, paper.uniforms[k]])) })
      .reduce((s, [k, [type, v]]) => s.replace(`uniform ${type} ${k};`, `const ${type} ${k}=${type === "float" ? v.toFixed(3) : v};`), paper.glsl);
    const list = [...[PAST, NOW, NIGHT].map((lens) => make("paper" + lens, fixed(lens), paper.uniforms)), ...Object.entries(OWN).map(([k, v]) => make(k, v)), ...Object.entries(others).map(([k, v]) => make(k, v.glsl, v.uniforms, v.blend))];
    const pics = Promise.all(["stone.webp", "wood.webp", "boy.webp"].map((f) => picture(this.base + f)).concat(fetch(this.base + "boy.json").then((r) => r.json())));
    if (par) for (const p of list) while (!g.getProgramParameter(p.id, par.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 8));
    this.p = {}; const rest = () => new Promise((r) => setTimeout(r, 0));      // a breath between two heavy steps: the page goes on scrolling
    for (const p of list) {
      await rest();
      if (!g.getProgramParameter(p.id, g.LINK_STATUS)) throw new Error(`${p.name}: ${g.getShaderInfoLog(p.fs) || g.getProgramInfoLog(p.id)}`);
      p.at = {}; let unit = 0;
      for (let i = g.getProgramParameter(p.id, g.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
        const u = g.getActiveUniform(p.id, i), key = u.name.replace(/\[0\]$/, "");
        p.at[key] = { loc: g.getUniformLocation(p.id, u.name), type: u.type, unit: u.type === g.SAMPLER_2D ? unit++ : 0 };
      }
      g.useProgram(p.id);
      for (const [k, [, def]] of Object.entries(p.uniforms)) if (def !== null) this.#set(p, k, def);
      this.p[p.name] = p;
    }
    const vs2 = g.createShader(g.VERTEX_SHADER), fs2 = g.createShader(g.FRAGMENT_SHADER), id = g.createProgram();
    g.shaderSource(vs2, STROKES[0]); g.shaderSource(fs2, STROKES[1]); g.compileShader(vs2); g.compileShader(fs2); g.attachShader(id, vs2); g.attachShader(id, fs2);
    ["a", "p", "q", "c"].forEach((n, i) => g.bindAttribLocation(id, i, n)); g.linkProgram(id);
    if (!g.getProgramParameter(id, g.LINK_STATUS)) throw new Error("strokes: " + g.getProgramInfoLog(id));
    this.strokes = { id, view: g.getUniformLocation(id, "u_view"), px: g.getUniformLocation(id, "px"), data: new Float32Array(MOST * 10), n: 0, buf: g.createBuffer() };
    g.bindBuffer(g.ARRAY_BUFFER, this.strokes.buf); g.bufferData(g.ARRAY_BUFFER, MOST * 40, g.DYNAMIC_DRAW);
    [[1, 3, 0], [2, 3, 12], [3, 4, 24]].forEach(([i, n, at]) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, 40, at); g.vertexAttribDivisor(i, 1); });
    this.seg = (x0, y0, r0, x1, y1, r1, c, a) => { const s = this.strokes; if (s.n < MOST) s.data.set([x0, y0, r0, x1, y1, r1, c[0], c[1], c[2], a], s.n++ * 10); };
    const quad = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, quad);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW);
    g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    g.enable(g.BLEND);
    const [stone, wood, boy, sheet] = await pics;
    await rest(); this.stone = this.#surface(stone); await rest(); this.wood = this.#surface(wood);
    await rest(); this.boy = this.#texture(boy, true); this.sheet = sheet;
    await rest(); this.key = this.#texture(keyPicture(12), true);
    this.ready = true;
    return this;
  }

  #texture(im, smooth) {
    const g = this.gl, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, smooth ? g.LINEAR : g.NEAREST);
    if (smooth) { g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); }
    else g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST);
    return t;
  }

  /** A canvas as a picture for the scene. */
  picture(c) { return this.#texture(c, true); }

  #surface(im) {
    const g = this.gl, from = this.#texture(im, false), w = im.width / 2, h = im.height / 2, t = g.createTexture();
    g.bindTexture(g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, 1 + Math.floor(Math.log2(Math.max(w, h))), g.RGBA8, w, h);
    const f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0);
    g.viewport(0, 0, w, h); g.disable(g.BLEND);
    // rows stay in the picture's own order (first row first), as the game's textures are read
    this.common = { u_view: [0, 1, 1, -1] }; this.stamp = {};
    this.#quad("join", [0, 0, 1, 1], { TEXTURE: from });
    g.enable(g.BLEND); g.bindFramebuffer(g.FRAMEBUFFER, null); g.deleteFramebuffer(f); g.deleteTexture(from);
    g.bindTexture(g.TEXTURE_2D, t); g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
    return t;
  }

  #set(p, k, v) {
    const u = p.at[k], g = this.gl;
    if (!u) return;
    switch (u.type) {
      case g.FLOAT: v.length ? g.uniform1fv(u.loc, v) : g.uniform1f(u.loc, v); break;
      case g.FLOAT_VEC2: g.uniform2fv(u.loc, v); break;
      case g.FLOAT_VEC3: g.uniform3fv(u.loc, v); break;
      case g.FLOAT_VEC4: g.uniform4fv(u.loc, v); break;
      case g.FLOAT_MAT4: g.uniformMatrix4fv(u.loc, false, v); break;
      case g.SAMPLER_2D: g.activeTexture(g.TEXTURE0 + u.unit); g.bindTexture(g.TEXTURE_2D, v); g.uniform1i(u.loc, u.unit); break;
      default: g.uniform1i(u.loc, v);
    }
  }

  #quad(name, rect, values, turn) {
    const p = this.p[name], g = this.gl;
    if (this.now !== p) { g.useProgram(p.id); this.now = p; if (this.blend !== p.blend) { BLEND[p.blend](g); this.blend = p.blend; } }
    if (p.stamp !== this.stamp) { p.stamp = this.stamp; for (const k in this.common) this.#set(p, k, this.common[k]); }
    for (const k in values) this.#set(p, k, values[k]);
    this.#set(p, "u_rect", rect); this.#set(p, "u_turn", turn ?? [0, 0, 0, 1]);
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
  }

  /** Draws what seg() has collected. */
  #ink() {
    const g = this.gl, s = this.strokes;
    if (!s.n) return;
    g.useProgram(s.id); this.now = null; BLEND.mix(g); this.blend = "mix";
    g.uniform4fv(s.view, this.common.u_view); g.uniform1f(s.px, this.common.px_per_unit);
    g.bindBuffer(g.ARRAY_BUFFER, s.buf); g.bufferSubData(g.ARRAY_BUFFER, 0, s.data, 0, s.n * 10);
    g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, s.n); s.n = 0;
  }

  /** A canvas on the page keeps the page's size; one of its own only ever grows. */
  size(W, H) {
    const c = this.canvas;
    if (!this.shown) { W = Math.max(W, c.width); H = Math.max(H, c.height); }
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  }

  /**
   * Paints one view for a canvas in another window. Chrome hands the picture over on the graphics card; Firefox fetches the
   * whole page canvas for it, and then reading back just this piece is many times faster. So: time both, keep the better.
   */
  paintInto(ctx, view, scene, px, W, H) {
    const g = this.gl, c = this.canvas, w = this.way ??= { by: 0, ms: [0, 0], n: [0, 0] }, t0 = performance.now(), by = w.n[0] < 6 ? 0 : w.n[1] < 6 && w.ms[0] > 4 ? 1 : w.by;
    for (let ty = 0; ty < H; ty += c.height) for (let tx = 0; tx < W; tx += c.width) {
      const tw = Math.min(c.width, W - tx), th = Math.min(c.height, H - ty);
      this.look(view.x + tx / px, view.y + ty / px, px, tw, th); this.draw(view, scene);
      if (!by) { ctx.drawImage(c, 0, 0, tw, th, tx, ty, tw, th); continue; }
      if (this.pix?.length !== tw * th * 4) { this.pix = new Uint8ClampedArray(tw * th * 4); this.row = new Uint8ClampedArray(tw * 4); }
      g.readPixels(0, c.height - th, tw, th, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(this.pix.buffer));
      const line = tw * 4, d = this.pix;                       // its rows come bottom first
      for (let a = 0, b = (th - 1) * line; a < b; a += line, b -= line) { this.row.set(d.subarray(a, a + line)); d.copyWithin(a, b, b + line); d.set(this.row, b); }
      ctx.putImageData(new ImageData(d, tw, th), tx, ty);
    }
    const ms = performance.now() - t0; w.ms[by] = w.n[by] < 2 ? ms : w.ms[by] * 0.8 + ms * 0.2; w.n[by]++; if (w.n[1] >= 6) w.by = w.ms[1] < w.ms[0] ? 1 : 0;
  }

  /** Where the next pictures go: the world point in the canvas's top left corner, device pixels per unit, and how much of the canvas. */
  look(x, y, px, W, H) {
    this.cam = { x, y, px, W, H }; this.now = this.blend = null; this.stamp = {};
    this.common = { u_view: [x, y, W / px, H / px], u_vp: [0, this.canvas.height - H, W, H], TIME: this.calm ? 40 : this.clock, px_per_unit: px };
    this.gl.viewport(0, this.canvas.height - H, W, H);
  }

  /**
   * Paints what one window shows.
   * view:  { x, y, w, h (the window, world units), lens, frame: draw its wood and hem, hold: 0..1 while it is carried,
   *          fade: 0..1 its light coming up, swing, seed, seen: the share of it that can be seen, clip: [x, y, w, h] paint only this }
   * scene: { blocks: [[x, y, w, h, mask]], door: [x, y] or null, doorOpen, ground: the y he walks on, boy, life,
   *          windows: [view...] top first, far: the point the far hills follow }
   */
  draw(view, scene) {
    const g = this.gl, { x, y, w, h, lens } = view, { x: cx, y: cy, px, W, H } = this.cam, up = this.canvas.height;
    const c = view.clip ?? [x, y, w, h], X0 = Math.max(Math.round((c[0] - cx) * px), 0), Y0 = Math.max(Math.round((c[1] - cy) * px), 0);
    const X1 = Math.min(Math.round((c[0] + c[2] - cx) * px), W), Y1 = Math.min(Math.round((c[1] + c[3] - cy) * px), H);
    if (X1 <= X0 || Y1 <= Y0) return;
    g.enable(g.SCISSOR_TEST); g.scissor(X0, up - Y1, X1 - X0, Y1 - Y0);
    const wins = scene.windows ?? [view], R = new Float32Array(32), L = new Float32Array(8).fill(-1);
    wins.slice(0, 8).forEach((v, i) => { R.set([v.x, v.y, v.x + v.w, v.y + v.h], i * 4); L[i] = v.lens + 0.49 * (v.seen ?? 1); });
    const t = this.clock, d = scene.door, hz = (scene.ground ?? 470) + 50, top = hz - 520;
    this.now = this.blend = null; this.stamp = {};
    this.common = {
      u_view: [cx, cy, W / px, H / px], u_vp: [(x - cx) * px, up - (y + h - cy) * px, w * px, h * px], TIME: this.calm ? 40 : t,
      origin: [x, y], view_size: [w, h], far_x: scene.far ?? x, horizon: hz, sky_anchor: [scene.far ?? 0, top], paper_detail: this.detail, px_per_unit: px, hem: view.bare ? 0 : HEM,
      jaffa_sky: this.sky, jaffa_moon: this.moon, win_rect_a: R.subarray(0, 16), win_rect_b: R.subarray(16), win_lens_a: L.subarray(0, 4), win_lens_b: L.subarray(4),
      win_light: scene.light ?? 1, door_lamp: d ? [d[0] + 17, d[1] + 25, 0.9 + 0.1 * Math.sin(t * 2.1), 7] : [0, 0, 0, 0],
    };
    const [sx, sy, sw, sh] = [cx + X0 / px, cy + Y0 / px, (X1 - X0) / px, (Y1 - Y0) / px], whole = [x, y, w, h];
    const see = (r, m = 0) => r[0] - m < sx + sw && r[0] + r[2] + m > sx && r[1] - m < sy + sh && r[1] + r[3] + m > sy;
    this.#quad("paper" + lens, whole, { paper: PAPER[lens], dots: INK[lens], live_sky: lens === NOW && scene.liveSky ? 1 : 0, 
      grain_boil: this.calm ? 0 : 0.25, olive_shimmer: this.calm ? 0 : 0.5, lamp_flicker: this.calm ? 0 : 0.18 });
    if (scene.life && this.detail) { live(scene.life, lens, this.calm ? 12 : t, hz, this.seg); this.#ink(); }
    for (const b of scene.blocks) if (shows(lens, b[4]) && see(b, 8)) this.#block(b, lens);
    if (scene.carved && lens === PAST && see(scene.carved.rect)) this.#quad("tex", scene.carved.rect, { TEXTURE: scene.carved.t, alpha: 1 });   // words cut into the stone
    if (d && see([d[0], d[1], 34, 50], 60)) this.#door(d, lens, scene.doorOpen ?? 0, scene.doorGlow ?? 1);
    if (scene.strokes) { scene.strokes(lens, this.seg, t); this.#ink(); }   // thread and dust, behind him
    if (scene.hung) this.#key(...scene.hung);
    if (scene.boy && lens === NIGHT) this.#rim(scene.boy, [0.62, 0.93, 0.95]);
    if (scene.boy) this.#boy(scene.boy, see);
    const air = { lens_id: lens, clock: this.calm ? 40 : t + (view.phase ?? 0), calm: this.calm ? 1 : 0, detail: this.detail };
    this.#quad("atmosphere_grade", whole, { ...air, grade_amount: 1 });
    this.#quad("atmosphere_light", whole, { ...air, strength: (view.fade ?? 1) * (1 + 0.22 * (view.hold ?? 0)), grain_amount: 1 });
    if (view.frame) this.#frame(view);
    g.disable(g.SCISSOR_TEST);
  }

  /** Only him, over whatever the page shows there: the sill of a window that is already a picture. */
  glass(view, scene, alpha = 1) {
    this.gl.disable(this.gl.SCISSOR_TEST);
    if (scene.strokes) { scene.strokes(-1, this.seg, this.clock); this.#ink(); }
    if (!scene.boy || alpha <= 0) return;
    const b = alpha < 1 ? { ...scene.boy, gone: Math.max(scene.boy.gone ?? 0, 1 - alpha) } : scene.boy;
    if (view.rim) this.#rim(b, [1, 0.72, 0.36]);
    this.#boy(b, () => true);
  }

  /** A thin edge of light round him, so that he reads on a dark ground. */
  #rim(b, colour) { for (const [dx, dy, a] of [[-0.9, -0.5, 0.5], [0.9, -0.5, 1], [0, -1, 0.8], [1.2, 0.3, 0.7]]) this.#boy({ ...b, x: b.x + dx, y: b.y + dy, shadow: 0, glow: [...colour, a] }, () => true); }

  /** The key on its cord, swinging a little from a nail at x, y. */
  #key(x, y) { const swing = this.calm ? 0.03 : Math.sin(this.clock * 1.25) * 0.08 + Math.sin(this.clock * 0.53) * 0.04; this.#quad("tex", [x - 8, y - 12, 16, 44], { TEXTURE: this.key, alpha: 1 }, [x, y, Math.sin(swing), Math.cos(swing)]); }

  /** Empties the page's canvas. */
  wipe() { const g = this.gl; g.disable(g.SCISSOR_TEST); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); }

  /** The soft shadow of a window that lies on the page. */
  shadow(v) {
    this.gl.disable(this.gl.SCISSOR_TEST); const k = v.hold ?? 0, m = 16 + 14 * k;
    this.#quad("shade", [v.x - m, v.y - m, v.w + 2 * m, v.h + 2 * m + 8], { box: [v.x + 1, v.y + 5 + 5 * k, v.w - 2, v.h], soft: m, color: [0.03, 0.03, 0.07, 0.5] });
  }

  /** Only a window's wood and hem, over nothing: for a strip that travels with its window. */
  bar(view) {
    const g = this.gl, { x, y, px, W, H } = this.cam;
    g.enable(g.SCISSOR_TEST); g.scissor(0, this.canvas.height - H, W, H); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.disable(g.SCISSOR_TEST);
    this.now = this.blend = null; this.stamp = {};
    this.common = { u_view: [x, y, W / px, H / px], u_vp: [(view.x - x) * px, this.canvas.height - (view.y + view.h - y) * px, view.w * px, view.h * px], TIME: this.calm ? 40 : this.clock,
      origin: [view.x, view.y], view_size: [view.w, view.h], px_per_unit: px };
    this.#frame(view);
  }

  /** A window's title, on its wood. It is part of the picture, so a window that lies above covers it. */
  #title(v) {
    const k = Math.min(Math.ceil(this.cam.px * 2) / 2, 6), id = `${v.title}|${k}|${v.rtl ? 1 : 0}`, c = (this.titles ??= new Map());
    if (!c.has(id)) {
      const e = document.createElement("canvas"), x = e.getContext("2d"), font = `600 ${11 * k}px "Readex Pro", system-ui, sans-serif`; x.font = font;
      e.width = Math.ceil(x.measureText(v.title).width + 4 * k); e.height = Math.ceil(TITLE * k); x.font = font; x.textBaseline = "middle"; x.direction = v.rtl ? "rtl" : "ltr"; x.textAlign = "center";
      x.shadowColor = "rgba(0,0,0,.6)"; x.shadowBlur = 2 * k; x.fillStyle = "#F2EBDD"; x.fillText(v.title, e.width / 2, e.height * 0.52);
      c.set(id, { t: this.#texture(e, true), w: e.width / k });
    }
    const { t, w } = c.get(id); this.#quad("tex", [v.rtl ? v.x + v.w - w - 9 : v.x + 9, v.y, w, TITLE], { TEXTURE: t, alpha: 1 });
  }

  #frame(v) {
    this.#quad("frame", [v.x, v.y, v.w, v.h], { wood_tex: this.wood, lens_id: v.lens, seed: v.seed ?? 3, lift: Math.max(v.hold ?? 0, v.hover ? 0.4 : 0), swing: v.swing ?? 0, flash: 0, hem: 1, detail: this.detail });
    if (v.title && v.w > 60) this.#title(v);
  }

  #block(b, lens) {
    const r = b.slice(0, 4);
    if (lens === NIGHT) for (let k = 0; k < 2; k++) { const e = 6 - 3 * k; this.#quad("flat", [r[0] - e, r[1] - e, r[2] + 2 * e, r[3] + 2 * e], { color: [...LIP[2].slice(0, 3), 0.06 + 0.05 * k] }); }
    else for (let k = 0; k < 3; k++) this.#quad("flat", [r[0] + 1 + k, r[1] + 2 + 1.6 * k, r[2], r[3]], { color: [...dark(PAPER[lens], 0.85), 0.075 - 0.018 * k] });
    this.#quad("ink", r, { ink: GROUND[lens], lip: LIP[lens], rect: r, seed: (r[0] * 0.37 + r[1] * 0.11) % 97, lens_id: lens, stone_tex: this.stone,
      moss: MOSS[lens][0], moss_amount: MOSS[lens][1], night: lens === NIGHT ? 1 : 0, wake: b[5] ?? 1 });
  }

  #door([dx, dy], lens, open, life) {
    const cx = dx + 17, cy = dy + 25, t = this.calm ? 0.6 : this.clock, warm = LAMP[lens].slice(0, 3), breath = 0.5 + 0.5 * Math.sin(t * 2.1);
    const a = (0.72 + 0.28 * breath + 0.06 * Math.sin(t * 13) * Math.sin(t * 3.7)) * life, s = 1 + 0.05 * breath, strong = lens === NIGHT ? 1.6 : 1;
    const col = [], disc = [];
    for (let i = 0; i < 6; i++) { const k = i / 5; col.push(...warm, 0.035 * strong * (1 - k * 0.6) * a); disc.push((21 + k * 26) * s, 1.25, 0, 25 * 0.35 * s); }
    const pad = (n) => [...n, ...Array(32 - n.length).fill(0)];
    if (life > 0) {
      this.#quad("rounds", [cx - 70, cy - 70, 140, 150], { at: [cx, cy, 0, 0], col: pad(col), disc: pad(disc), n: 6 });
      this.#quad("pool", [cx - 60, dy + 50, 120, 4.4], { at: [cx, dy + 50, 0, 0], hw: 17, color: [...warm, 0.55 * strong * a] });
      this.#quad("flat", [cx - 23, dy + 50, 46, 1], { color: [...warm.map((c) => c + (1 - c) * 0.3), Math.min(0.45 * strong * a, 1)] });
    }
    this.#quad("door", [dx - ROOM[0], dy - ROOM[1], 34 + ROOM[0] * 2 + 4, 50 + ROOM[1]], { door: [dx, dy, 34, 50], open, lens_id: lens, breath, stone_tex: this.stone, wood_tex: this.wood });
    if (!life) return;
    this.#key(cx, dy + 6);
    const ring = t % 2.4, c2 = [], d2 = [];
    for (const [k, far, al, wide] of [[ring / 1.4, 30, 0.45, 1.4], [(ring - 0.18) / 1.4, 22, 0.22, 1]]) {
      const on = k > 0 && k < 1 && !this.calm; c2.push(...VERMILION.slice(0, 3), on ? (1 - k) * al * life : 0); d2.push(7 + (1 - (1 - k) ** 3) * far, 1, wide, 0);
    }
    this.#quad("rounds", [cx - 40, cy - 38, 80, 80], { at: [cx, cy + 2, 0, 0], col: pad(c2), disc: pad(d2), n: 2 });
  }

  #boy(b, see) {
    if (!see([b.x - 40, b.y - 50, 80, 80])) return;
    const foot = b.y + 15, m = this.sheet, k = m.px;
    if (b.shadow > 0) this.#quad("rounds", [b.x - 12, foot - 4, 24, 8], { at: [b.x, foot, 0, 0], n: 2,
      col: [...INK[0].slice(0, 3), 0.1 * b.shadow, ...INK[0].slice(0, 3), 0.08 * b.shadow, ...Array(24).fill(0)], disc: [10, 0.22, 0, 0, 6.5, 0.22, 0, 0, ...Array(24).fill(0)] });
    const tall = 1 + (b.squash ?? 0) * 0.22, wide = 1 / Math.sqrt(Math.max(tall, 0.5)), f = b.face < 0 ? -1 : 1, i = m.anims[b.anim][0] + b.frame;
    const cw = m.cell[0] / k * wide, ch = m.cell[1] / k * tall, fx = m.feet[0] / k * wide, fy = m.feet[1] / k * tall;
    this.#quad("dissolve", [b.x + (b.slide ?? 0) - f * fx, foot - fy, f * cw, ch], { TEXTURE: this.boy, glow: b.glow ?? [0, 0, 0, 0], amount: b.gone ?? 0, edge: b.light ? [1, 0.86, 0.56, 1] : VERMILION, pause: b.pause ?? 0, cells: 40 / 6,
      u_cell: [i % m.cols * m.cell[0] / m.size[0], Math.floor(i / m.cols) * m.cell[1] / m.size[1], m.cell[0] / m.size[0], m.cell[1] / m.size[1]] });
    if (b.pause > 0) for (const o of [-4.5, 1.5]) this.#quad("flat", [b.x + o, b.y - 47, 3, 9], { color: [...INK[0].slice(0, 3), b.pause] });
  }
}
const ROOM = [10, 20];   // level.gd DOOR_ROOM: what the arch and its shadow need around the exit
