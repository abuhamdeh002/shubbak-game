// SHUBBAK site motion. No libraries. Everything here is extra: the page reads fine without it.
// Motion follows DESIGN.md §7: things settle like paper, leave fast, never bounce.
(function () {
  "use strict";
  var doc = document.documentElement;
  var motion = doc.classList.contains("js"); // set in <head> only when motion is fine
  var rtl = doc.dir === "rtl";
  var css = document.querySelector('link[rel="stylesheet"][href*="site.css"]');
  var base = css ? css.getAttribute("href").split("site.css")[0] : "";
  var clamp = function (v, a, b) { return Math.min(b === undefined ? 1 : b, Math.max(a || 0, v)); };
  window.__settle = true; // tells the head fallback this file loaded

  function script(src) {   // a file of the live city, fetched only when it is needed
    return new Promise(function (ok, no) {
      var s = document.createElement("script");
      s.src = base + src + (css.getAttribute("href").match(/\?.*/) || [""])[0];
      s.onload = ok; s.onerror = no;
      document.head.appendChild(s);
    });
  }
  var live = null, cityCanvas = document.createElement("canvas");
  cityCanvas.setAttribute("aria-hidden", "true");
  window.liveCity = function () {   // one city for the hero and for Relight: it moves to where the visitor is
    return live = live || script("relight/jaffa.js").then(function () {
      return window.jaffa(cityCanvas, { media: base + "relight/media/", motifs: base + "assets/tatreez.json", moon: rtl ? 270 : 1330 });
    }).then(function (city) { return { city: city, cv: cityCanvas }; });
  };

  /* ---------- 2. Settle: things enter like paper ---------- */
  function settle() {
    if (!motion) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    document.querySelectorAll(".settle").forEach(function (el, i) { io.observe(el); });
  }

  /* ---------- 5. Scroll-linked pieces: Sitti's letter ---------- */
  function scrollers() {
    if (!motion) return [];
    var out = [];
    var letter = document.querySelector(".letter .ink");
    if (letter) {
      var words = letter.textContent.trim().split(/\s+/);
      letter.textContent = "";
      var spans = words.map(function (w, i) {
        var s = document.createElement("span");
        s.className = "lw";
        s.textContent = w + (i < words.length - 1 ? " " : "");
        letter.appendChild(s);
        return s;
      });
      var lit = -1;
      out.push(function (vh) {
        var r = letter.getBoundingClientRect();
        var p = clamp((vh * 0.94 - r.top) / (r.height + vh * 0.14));
        var n = Math.round(p * spans.length);
        if (n === lit) return;
        spans.forEach(function (s, i) { s.classList.toggle("on", i < n); });
        lit = n;
      });
    }

    return out;
  }

  /* ---------- One frame loop for everything scroll-linked: read, then write ---------- */
  function run() {
    var parts = scrollers();
    if (!parts.length) return;
    var ticking = false;
    function frame() {
      ticking = false;
      var vh = window.innerHeight, y = window.scrollY;
      for (var i = 0; i < parts.length; i++) parts[i](vh, y);
    }
    function ask() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", ask);
    frame();
  }

  /* ---------- 13. The menu: marks the section on screen, and closes once a link is picked ---------- */
  function menu() {
    var list = document.getElementById("site-menu");
    if (!list) return;
    list.addEventListener("click", function (e) {
      if (e.target.closest("a") && list.hidePopover && list.matches(":popover-open")) list.hidePopover();
    });
    var bar = document.querySelector(".top"), was = scrollY;   // it steps aside on the way down, so it never lies on the words, and comes back on the way up
    addEventListener("scroll", function () {
      var y = scrollY; if (Math.abs(y - was) < 6) return;
      bar.classList.toggle("away", y > was && y > innerHeight * 0.5 && !bar.contains(document.activeElement) && !list.matches(":popover-open")); was = y;
    }, { passive: true });
    if (!("IntersectionObserver" in window)) return;
    var words = document.querySelector(".hero-words"), top = document.querySelector(".top");
    if (words) new IntersectionObserver(function (es) { top.classList.toggle("past", !es[es.length - 1].isIntersecting || scrollY > 200); }, { threshold: [0, 1] }).observe(words);
    var io = new IntersectionObserver(function (entries) {   // one line across the screen, 40% down
      entries.forEach(function (e) {
        var a = list.querySelector('a[href="#' + e.target.id + '"]');
        if (e.isIntersecting) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current");
      });
    }, { rootMargin: "-40% 0px -60% 0px" });
    list.querySelectorAll('a[href^="#"]').forEach(function (a) { io.observe(document.querySelector(a.getAttribute("href"))); });
  }

  /* ---------- 16. Languages and countries: a flag names its languages, a language lights its flags ---------- */
  function countries() {
    var box = document.querySelector(".flags"), say = document.querySelector(".flags-say");
    if (!box || !say) return;
    var flags = [].slice.call(box.children), langs = [].slice.call(document.querySelectorAll(".langs button")), picked = -1;
    var ar = document.documentElement.lang === "ar";
    var num = function (n) { return ar ? n.toLocaleString("ar-EG") : String(n); };
    function bdi(text) { var b = document.createElement("bdi"); b.textContent = text; return b; }   // Arabic and Latin names share the line
    function line(head, parts) {
      say.replaceChildren(bdi(head));
      if (!parts) return;
      var s = document.createElement("span");
      parts.forEach(function (p, i) { s.append(i ? (ar ? "، " : ", ") : " · ", bdi(p)); });
      say.append(s);
    }
    function rest() {   // nothing under the pointer: the picked language, or the hint
      if (picked < 0) return line(say.dataset.tip);
      var n = box.querySelectorAll(".on").length;
      line(langs[picked].textContent, [n ? (ar ? "عدد الأعلام: " + num(n) : n + (n === 1 ? " flag" : " flags")) : (ar ? "لا علم متّفق عليه" : "no agreed flag")]);
    }
    function show(li) {
      var names = li.dataset.l.split(" ").map(function (i) { return langs[i].textContent; });
      var more = names.length - 8;
      line(li.title, names.slice(0, 8).concat(more > 0 ? ["+" + num(more)] : []));
    }
    box.addEventListener("pointerover", function (e) { if (e.target.dataset.l) show(e.target); });
    box.addEventListener("click", function (e) { if (e.target.dataset.l) show(e.target); });
    box.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") rest(); });
    langs.forEach(function (b, i) {
      b.addEventListener("click", function () {
        picked = picked === i ? -1 : i;
        langs.forEach(function (o, j) { o.setAttribute("aria-pressed", String(j === picked)); });
        box.classList.toggle("picked", picked >= 0);
        flags.forEach(function (f) { f.classList.toggle("on", picked >= 0 && f.dataset.l.split(" ").indexOf(String(picked)) >= 0); });
        rest();
      });
    });
    rest();
  }

  /* ---------- 15. Relight Jaffa: he sails past with the lamp, and the city lights behind him ---------- */
  function relight() {
    var box = document.querySelector(".compare"), lamp = box && box.querySelector("input");
    if (!lamp) return;
    var boat = box.querySelector(".boat"), T, count = box.querySelector(".lit b"), city = null, seen = false, loading = false, was = +lamp.value, cv = cityCanvas, far = 0;
    function ease(k) { k = clamp(k); return k * k * (3 - 2 * k); }
    function set() {   // the picture can be wider than the screen: the boat runs over what is seen of it
      T = boat.offsetWidth / 2 + 8;   // half of --thumb
      var half = (lamp.offsetWidth - 2 * T) * lamp.value / 100, w = box.offsetWidth;
      var p = (rtl ? w - (lamp.offsetLeft + lamp.offsetWidth - T - half) : lamp.offsetLeft + T + half) / w * 100, v = lamp.value / 100, at = p * 16.8 - 40;
      // the ends of the city can lie past the screen's edge: from the one end none is lit, at the other all are
      at = -60 + (at + 60) * ease(v / 0.15); at += (1660 - at) * ease((v - 0.8) / 0.2);
      box.style.setProperty("--p", p);
      if (city && count) { var n = city.slots.filter(function (s) { return at - (rtl ? 1600 - s[0] : s[0]) >= 20; }).length + sweep(at); count.textContent = n.toLocaleString(rtl ? "ar-EG" : "en-US"); var x = (rtl ? 100 - p : p) / 100 * w, lo = lamp.offsetLeft, e = Math.min(count.parentNode.offsetWidth / 2 + 10, lamp.offsetWidth / 2); box.style.setProperty("--n", clamp(x, lo + e, lo + lamp.offsetWidth - e) + "px"); }
      if (city && cv.parentNode === box) city.aim(function (s) { return clamp((at - (rtl ? 1600 - s[0] : s[0])) / 40); });   // each window catches as he passes it, and lays its stitch on the water
    }
    /** The thousand hills behind the city light with the same sweep. How many windows that is. */
    function sweep(at) {
      if (!city.land) return 0;
      var n = 0; far = { key: at, lit: city.land.hills.map(function (h) { var x = Math.min(1640, Math.max(-40, 800 + h[0] * 2687.5 / h[1])), k = Math.round(1000 * clamp((at - (rtl ? 1600 - x : x) + 40) / 60)); n += k; return k; }), of: function (h) { return far.lit[h]; } };
      return n;
    }
    lamp.addEventListener("input", function () { box.classList.add("touched"); if (Math.abs(lamp.value - was) >= 1) { box.style.setProperty("--face", (lamp.value > was) === rtl ? -1 : 1); was = +lamp.value; } set(); });   // the bow turns the way he goes
    addEventListener("resize", set); if (count && window.ResizeObserver) new ResizeObserver(set).observe(count.parentNode);   // the count grows with its number and with the reader's text size
    set();   // a reload can keep the old value
    if (!motion || !("IntersectionObserver" in window)) return;   // the two stills stay
    function frame(t) {
      if (!seen) return;
      if (!box.classList.contains("touched")) {   // he comes in with the scroll: the city starts dark, and the first windows light behind him
        var b = box.getBoundingClientRect(), v = Math.round(clamp((innerHeight - b.top) / (innerHeight * 1.1)) * 56) / 2;
        if (+lamp.value !== v) { lamp.value = v; set(); }
      }
      if (!city.due(t)) return requestAnimationFrame(frame);
      if (cv.parentNode !== box) { box.insertBefore(cv, lamp); set(); }
      // only what the screen shows is painted: on a phone the picture is three times as wide
      var d = city.pace(t) * Math.min(2, window.devicePixelRatio || 1), wide = Math.min(box.clientWidth, box.parentNode.clientWidth), left = (box.clientWidth - wide) / 2, w = Math.round(wide * d), h = Math.round(box.clientHeight * d);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      cv.style.left = left + "px"; cv.style.width = wide + "px";
      city.draw({ k: box.clientWidth / 1600 * d, x: -left * d, y: 0 }, t / 1000, undefined, far);
      requestAnimationFrame(frame);
    }
    function load() {
      loading = true;
      window.liveCity().then(function (l) {
        city = l.city; set(); if (seen) requestAnimationFrame(frame);
        return city.more().then(set);
      }).catch(function (e) { console.warn("Live Jaffa off, stills on:", e.message); });
    }
    new IntersectionObserver(function (es) {
      var now = es[es.length - 1].isIntersecting;
      if (now && !loading) load();
      if (now && !seen && city) requestAnimationFrame(frame);
      seen = now;
    }, { rootMargin: "300px" }).observe(box);
  }

  settle();
  relight();
  countries();
  menu();
  run();
})();
