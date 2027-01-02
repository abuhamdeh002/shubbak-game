/* The first puzzles of the real game, in this page. Nothing loads before the click; nothing stays on the device.
   tools/build_web_demo.py makes the files in game/. How it all fits together: docs/web_export.md */
(() => {
  "use strict";
  const one = s => document.querySelector(s);
  const stage = one(".stage"), canvas = one(".stage canvas"), at = one(".play-at"), say = one(".load-say"), thread = one(".thread");
  const pauseCard = one("#pause"), endCard = one("#end");
  const game = new URL("game/", document.currentScript.src).href;
  const lang = document.documentElement.lang;
  const count = new Intl.NumberFormat(lang === "ar" ? "ar-u-nu-arab" : "en");
  const mb = new Intl.NumberFormat(lang === "ar" ? "ar-u-nu-arab" : "en", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const fill = (s, i, n) => s.replace("{i}", i).replace("{n}", n);
  const is = s => stage.dataset.state === s;

  const down = new Map();   // the keys held right now

  /* idle > loading > playing <> paused > ended, or failed */
  function go(state) {
    stage.dataset.state = state;
    document.body.classList.toggle("on", ["playing", "paused", "ended"].includes(state));
    listen();
    if (!is("playing")) {   // the game never hears a key let go under a card, and he would run on
      for (const [code, key] of down) canvas.dispatchEvent(new KeyboardEvent("keyup", { code, key }));
      return;
    }
    last = 0;
    if (held) { const f = held; held = null; requestAnimationFrame(f); }
    canvas.focus();
  }
  function fail(why) {
    stage.dataset.why = why;
    pauseCard.close();
    go("failed");
  }

  /* ---- the picture: the game draws through requestAnimationFrame, so holding its next frame back is the pause ---- */
  const raf = window.requestAnimationFrame.bind(window);
  let held = null, size = null, opened = 0;
  window.requestAnimationFrame = f => is("loading") || is("playing") ? raf(t => {
    if (size && !holding) { [canvas.width, canvas.height] = size; size = null; }   // right before it draws, so no empty frame shows
    try { f(t); } catch (e) { fail("stopped"); throw e; }
    if (is("loading") && opened && ++opened > 4) go("playing");   // the title is drawn: the page's picture of it comes alive
    if (is("playing")) pace(t);
  }) : (held = f, 0);

  /* every pixel of a sharp screen, up to 2560 x 1440 of them; fewer on a machine that cannot keep up */
  const MOST = 2560 * 1440;
  let share = 1, last = 0, gaps = [], before = 0;
  let holding = false;   // a window in the hand: a new size now would pull it out of the hand
  for (const [e, v] of [["pointerdown", true], ["pointerup", false], ["pointercancel", false], ["blur", false]]) addEventListener(e, () => { holding = v; }, true);
  function fit() {
    const w = stage.clientWidth, h = stage.clientHeight;
    const d = Math.min(devicePixelRatio, Math.max(1, Math.sqrt(MOST / (w * h)))) * share;
    if (w && h) size = [Math.round(w * d), Math.round(h * d)];
  }
  function pace(t) {
    if (last) gaps.push(t - last);
    last = t;
    if (gaps.length < 90) return;
    const ms = gaps.sort((a, b) => a - b)[45];
    gaps = [];
    if (ms < 22 || share < .5) return;
    if (before && ms > before * .9) { share /= .75; before = Infinity; fit(); }   // it did not help: the pixels were not the trouble
    else if (before !== Infinity) { before = ms; share *= .75; fit(); }
  }
  let resting;
  new ResizeObserver(() => { clearTimeout(resting); resting = setTimeout(fit, 120); }).observe(stage);

  /* ---- the sound: only while he plays, and only while the page is in front ---- */
  let sound;
  const Ctx = window.AudioContext;
  if (Ctx) window.AudioContext = class extends Ctx { constructor(o) { super(o); sound = this; listen(); } };
  const listen = () => { sound?.[is("playing") && !document.hidden ? "resume" : "suspend"](); };
  document.addEventListener("visibilitychange", () => { last = 0; listen(); });

  /* ---- the download: real bytes, unpacked here, so the size is the same on any host ---- */
  const TYPES = { "index.wasm": "application/wasm", "index.pck": "application/octet-stream" }, got = {};
  const fetched = window.fetch.bind(window);
  window.fetch = async (url, o) => {
    const name = String(url.url ?? url).split("/").pop();
    if (!TYPES[name]) return fetched(url, o);
    const r = await fetched(`${game}${name}.gz?v=${stage.dataset.v}`);
    if (!r.ok) throw new Error(`${name}: ${r.status}`);
    got[name] = 0;
    const counted = r.body.pipeThrough(new TransformStream({ transform(part, out) { got[name] += part.length; progress(); out.enqueue(part); } }));
    return new Response(counted.pipeThrough(new DecompressionStream("gzip")), { headers: { "Content-Type": TYPES[name] } });
  };
  let heard = 0;   // when the last bytes came
  const QUIET = 20000;
  function progress() {
    heard = performance.now();
    const all = +stage.dataset.bytes, n = Math.min(all, Object.values(got).reduce((a, b) => a + b, 0)), p = 100 * n / all;
    thread.style.setProperty("--p", p.toFixed(1));
    thread.ariaValueNow = Math.round(p);
    one(".load").classList.toggle("opening", p >= 100);
    say.textContent = p < 100 ? fill(say.dataset.say, mb.format(n / 1e6), mb.format(all / 1e6)) : say.dataset.open;
  }

  /* ---- the click ---- */
  async function start() {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
    if (!gl || !window.DecompressionStream) return fail("cannot");
    // The engine also builds its 3D shader, which a flat game never uses; on Windows that alone takes two seconds.
    const source = gl.shaderSource.bind(gl);
    gl.shaderSource = (s, code) => source(s, !code.includes("SceneData") ? code : gl.getShaderParameter(s, gl.SHADER_TYPE) === gl.VERTEX_SHADER
      ? "#version 300 es\nvoid main() { gl_Position = vec4(0.0); }" : "#version 300 es\nprecision mediump float;\nout vec4 c;\nvoid main() { c = vec4(0.0); }");
    go("loading");
    progress();
    const wait = setInterval(() => {   // a line that goes dead closes nothing: without this the thread would stand still for ever
      if (!is("loading") || +thread.ariaValueNow >= 100) clearInterval(wait);
      else if (performance.now() - heard > QUIET) { clearInterval(wait); fail("load"); }
    }, 1000);
    fit();
    [canvas.width, canvas.height] = size;
    try {
      await new Promise((ok, no) => document.head.append(Object.assign(document.createElement("script"), { src: `${game}index.js?v=${stage.dataset.v}`, onload: ok, onerror: no })));
      await new window.Engine({
        canvas, executable: game + "index", mainPack: game + "index.pck", canvasResizePolicy: 0, persistentPaths: [], focusCanvas: false,
        args: ["--", "--stage", "--demo", "--lang=" + lang], onPrint() {}, onExit: () => fail("stopped"),
      }).startGame();
    } catch (e) { console.error(e); fail("load"); }
  }
  // The engine's loader drops the error when a file fails, and would wait for ever.
  addEventListener("unhandledrejection", () => { if (is("loading")) fail("load"); });

  /* ---- what the game tells the page, and what it hangs here for the page to call: mute(on), again() ---- */
  window.shubbak = {
    calm: matchMedia("(prefers-reduced-motion: reduce)").matches,
    level(i, n) { opened ||= 1; at.textContent = i ? fill(at.dataset.say, count.format(i), count.format(n)) : ""; },
    leave: pause,
    end() { go("ended"); endCard.showModal(); },
  };

  /* ---- the bar, the cards, the keys ---- */
  const tap = (code, key) => { for (const t of ["keydown", "keyup"]) canvas.dispatchEvent(new KeyboardEvent(t, { code, key })); };
  function pause() { if (is("playing")) { go("paused"); pauseCard.showModal(); } }
  const does = {
    restart: () => tap("KeyR", "r"),
    help: () => tap("KeyH", "h"),
    sound(b) { const off = b.textContent === b.dataset.on; b.textContent = off ? b.dataset.off : b.dataset.on; window.shubbak.mute(off); },
    full: () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(),
    pause,
    continue: () => pauseCard.close(),
    over() { pauseCard.close(); tap("KeyR", "r"); },
    async send() {
      const b = one('[data-do="send"]'), { ask, sent } = b.dataset, url = new URL("../w/#50.50", location.href).href;
      try { if (navigator.share && !matchMedia("(pointer: fine)").matches) await navigator.share({ title: document.title, text: ask, url }); else { await navigator.clipboard.writeText(`${ask} ${url}`); b.textContent = sent; } }
      catch (e) { if (e.name !== "AbortError") { console.warn("The link was not sent:", e.message); prompt(ask, url); } }
    },
    again() { endCard.close(); go("playing"); window.shubbak.again(); },
  };
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-do]");
    if (!b) return;
    does[b.dataset.do](b);
    if (is("playing")) canvas.focus();
  });
  one(".play-bar").addEventListener("mousedown", e => { if (is("playing") && !e.target.closest("a")) e.preventDefault(); });   // the game keeps the keyboard
  pauseCard.addEventListener("close", () => { if (is("paused")) go("playing"); });
  endCard.addEventListener("cancel", e => e.preventDefault());
  const full = one("[data-do=full]");
  full.hidden = !document.fullscreenEnabled;
  document.addEventListener("fullscreenchange", () => { full.ariaPressed = !!document.fullscreenElement; });
  addEventListener("keydown", e => {
    if (!is("playing")) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); pause(); }
    else if (/^F\d/.test(e.key) || ((e.ctrlKey || e.metaKey) && !/^(Arrow.+|Control|Meta|Shift|Alt|z)$/i.test(e.key))) e.stopImmediatePropagation();   // reload, find, zoom: the browser's own
    else down.set(e.code, e.key);
  }, true);
  addEventListener("keyup", e => { down.delete(e.code); }, true);
  stage.addEventListener("webglcontextlost", e => { e.stopImmediatePropagation(); fail("stopped"); }, true);
  one(".again").addEventListener("click", () => location.reload());

  /* ---- a phone has no keyboard to walk him with ---- */
  const can = matchMedia("(any-pointer: fine) and (min-width: 640px)").matches;
  const button = one(".start button");
  button.hidden = !can;
  stage.toggleAttribute("data-touch", !can);
  for (const t of document.querySelectorAll(".touch")) t.hidden = can;
  button.addEventListener("click", start);
})();
