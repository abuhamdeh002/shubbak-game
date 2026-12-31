// The front page's director. The words, the wall and the still city are plain HTML; this brings them to life, the light things first:
// at once the shutters and the hand on the window; with the first touch, scroll or quiet moment the game's own world and the live city.
import { Room, street } from "./home.js?v=5881c5cd";

const $ = (q, el = document) => el.querySelector(q), clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
const hero = $(".hero2"), here = new URL(".", import.meta.url).href, root = new URL("..", here).href, rtl = document.documentElement.dir === "rtl", way = rtl ? -1 : 1;
const calm = matchMedia("(prefers-reduced-motion: reduce)"), fine = matchMedia("(pointer: fine)");
const acts = [...hero.querySelectorAll(".act")], WORDS = { past: hero.dataset.past, night: hero.dataset.night, drag: hero.dataset.drag };

// A phone has no windows to pull about: the street is its play, and every play button sends the page to a computer.
if (hero && !fine.matches) {
  const url = location.origin + location.pathname;
  for (const a of document.querySelectorAll("a[data-play]")) {
    const b = document.createElement("button"); b.type = "button"; b.className = a.className; b.textContent = hero.dataset.send; a.replaceWith(b);
    b.addEventListener("click", async () => {
      try { if (navigator.share) await navigator.share({ title: document.title, url }); else { await navigator.clipboard.writeText(url); b.textContent = hero.dataset.sent; } }
      catch (e) { if (e.name !== "AbortError") console.warn("The link was not sent:", e.message); }
    });
  }
}

function live() {
  hero.classList.add("live");
  const pin = $(".pin", hero), room = new Room(hero, way), state = { q: 0, title: hero.dataset.today }, born = performance.now();
  let world, stage, sill, town, loading, act = -1, then = 0, on = false, begun = false;

  const show = (n) => { if (n === act) return; act = n; acts.forEach((el, i) => { el.classList.toggle("on", i === n); el.inert = i !== n; }); };

  const board = document.createElement("canvas");              // the drawing board is set up while the page is quiet, not under a scrolling thumb; it loads nothing
  addEventListener("load", () => setTimeout(() => board.getContext("webgl2", { antialias: false, depth: false, stencil: false, powerPreference: "high-performance" }), 700));

  async function wake() {
    const [{ World }, { Stage, level }] = await Promise.all([import("./world.js?v=5881c5cd"), import("./stage.js?v=5881c5cd")]), c = board;
    c.id = "world"; c.setAttribute("aria-hidden", "true"); pin.append(c);
    world = new World(here, c); await world.load();
    sill = room.place((e) => { if (e === "key") hero.classList.add("has-key"); }); town = street(pin, state, level);
    stage = new Stage(world, sill, { way, words: WORDS, base: root, say: told }); hero.classList.add("awake"); return stage;
  }
  const engine = () => (loading ??= wake().catch((e) => { console.warn("The live windows stay shut:", e.message); hero.classList.add("still"); throw e; }));
  const city = () => { if (city.asked) return; city.asked = true; window.liveCity().then((l) => room.bring(l)).catch((e) => console.warn("Live Jaffa off, the picture stays:", e.message)); };

  // what he does turns the page's words
  function told(e, d) {
    if (!stage || stage.place !== town) return;
    const him = stage.boy, over = him.x * way > stage.lv.route[0][0] * way - 14 && him.y > -40;
    if (e === "home") { show(9); setTimeout(show, world.calm ? 0 : 2000, 3); }   // no words while the last window opens over the page
    else if (act === 3) return;
    else if (act < 1 && stage.wins.some((v) => v.lens === 1)) show(1); else if (act < 2 && over && (e === "land" || e === "wait")) show(2);
    if (e === "open" && d.lens === 2) acts[2].classList.add("done");
  }

  /** A click opens a real window of the browser if it lets us. It must happen inside the click, so the engine had better be there. */
  async function open(lens) {
    let early = null; const real = fine.matches && outerHeight - innerHeight > 16;      // Brave and others hide where a window stands: they say it has no frame. Theirs opens on the page, or it would look onto the wrong place
    if (!stage && real) try { early = window.open(`${root}${["", "past", "night"][lens]}.html`, "shubbak-" + ["", "past", "night"][lens], `popup,width=420,height=340,left=${Math.round(screenX + room.home[0])},top=${Math.round(screenY + room.home[1])}`); } catch { /* blocked */ }
    try { await engine(); } catch { early?.close(); location.hash = "try"; return; }
    stage.enter(state.q > 0 ? town : sill);                   // woken by this very click, it still stands at the opening window
    if (stage.place === sill) sill.wake(stage);
    stage.show(lens, real, early);
  }
  hero.addEventListener("click", (e) => { const b = e.target.closest("[data-open]"); if (b) { e.preventDefault(); open(b.dataset.open === "night" ? 2 : 1); } });
  const toStreet = (behavior) => scrollTo({ top: hero.offsetTop + pin.clientHeight * 2.05, behavior });
  document.addEventListener("click", (e) => { const a = e.target.closest('a[href$="#try"]:not([data-open])'); if (a && a.pathname === location.pathname) { e.preventDefault(); toStreet("smooth"); } });
  if (location.hash === "#try") toStreet("instant");

  /** Words give way to a window, never text on text: first the lines, then the title. The button stays, or the visitor is stuck. */
  function room4(el) {
    const [title, text] = el.children, top = el.getBoundingClientRect(), t = text.getBoundingClientRect(), less = [0, t.bottom - title.getBoundingClientRect().bottom, t.bottom - top.top];
    const free = less.findIndex((cut) => !stage?.wins.some((v) => { const b = v.el?.getBoundingClientRect(); return b && b.left < top.right && b.right > top.left && b.top < top.bottom - cut && b.bottom > top.top; })), level = free < 0 ? 2 : free;
    if (el.dataset.less !== String(level)) { el.dataset.less = level; el.style.setProperty("--lift", -less[level] + "px"); }
  }

  function frame(now) {
    if (!on) return;
    requestAnimationFrame(frame); const dt = Math.min((now - (then || now)) / 1000, 0.1); then = now;
    const H = pin.clientHeight, y = -hero.getBoundingClientRect().top;
    room.walk(clamp(y / (H * 1.05))); state.q = clamp((y - H * 1.02) / (H * 0.95)); state.from = room.lantern; room.hidden = !!stage && state.q >= 1;
    const [dx, dy] = room.tick(dt, (now - born) / 1000 - 2.4); room.glow(now, dt);
    if (y > 8 && !begun) { begun = true; engine().catch(() => {}).then(city); }
    if (stage) {
      if (stage.place === sill && (dx || dy)) { const b = stage.lv.blocks[0], s = room.s; b[0] += dx / s; b[1] += dy / s; if (Math.abs(stage.boy.x - b[0] - 92) < 96 && stage.boy.y < b[1] + 6) stage.boy.carry(dx / s, dy / s); }
      stage.enter(state.q > 0 ? town : sill); stage.tick(now);
    }
    if (acts[act]) room4(acts[act]);
    hero.classList.toggle("walking", y > 40); hero.classList.toggle("harbour", y > H * 0.82 && y < H * 1.2); hero.classList.toggle("arrived", state.q > 0.9);
    if (state.q > 0.9 && act < 0) show(stage?.wins.some((v) => v.lens === 1) ? 1 : 0);
  }
  new IntersectionObserver(([e]) => { const was = on; on = e.isIntersecting; if (on && !was) { then = 0; requestAnimationFrame(frame); } if (!on && stage) { for (const v of [...stage.wins]) if (v.el) stage.close(v); world.wipe(); } }, { rootMargin: "10% 0px" }).observe(hero);
  addEventListener("resize", () => room.measure());
  const soon = window.requestIdleCallback ?? ((f) => setTimeout(f, 900)), lean = navigator.connection?.saveData || !fine.matches;
  if (!lean) setTimeout(() => import("./warm.js?v=5881c5cd").then((m) => m.warm(hero.querySelector('img[src*=".webp"]').currentSrc)).catch((e) => console.warn("Not warmed:", e.message)), 2600);   // once the opening has played
  for (const e of ["pointerdown", "keydown"]) addEventListener(e, () => { engine().catch(() => {}).then(city); }, { once: true, passive: true });
  if (!lean) addEventListener("load", () => soon(() => { engine().catch(() => {}).then(city); }));
  if (!lean && document.readyState === "complete") soon(() => { engine().catch(() => {}).then(city); });
  Object.assign(window, { shubbak: { room, get stage() { return stage; }, engine } });
}

if (hero && !calm.matches && CSS.supports("clip-path", "polygon(evenodd, 0 0, 1px 0, 1px 1px)")) live(); else hero?.classList.add("still");
