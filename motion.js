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

  /* ---------- 1. Opening: the arch draws itself, then the iris opens (once a session) ---------- */
  var hero = document.querySelector(".hero");
  function lightHero() { if (hero) hero.classList.add("lit"); }

  function intro() {
    var seen = false;
    try { seen = sessionStorage.getItem("shubbak-intro") === "1"; sessionStorage.setItem("shubbak-intro", "1"); } catch (e) {}
    if (!motion || seen) { lightHero(); return; }
    var c = document.createElement("div");
    c.className = "curtain";
    c.setAttribute("aria-hidden", "true");
    c.innerHTML =
      '<svg viewBox="0 0 200 160">' +
      '<path class="arch" pathLength="1" d="M50 140 V68 Q52 36 100 16 Q148 36 150 68 V140"/>' +
      '<path class="key" pathLength="1" d="M94 6 h12 l-1.5 11 h-9 z"/>' +
      '<path class="sill" pathLength="1" d="M43 141 H157"/>' +
      '<path class="x" d="M100 40 a7 7 0 1 1 -.1 0 M92 53 a7 7 0 1 0 .1 0 M108 53 a7 7 0 1 1 -.1 0 M100 60 V122 M100 106 h13 v12 h-13"/></svg>';
    document.body.prepend(c);
    var timer;
    var events = ["pointerdown", "keydown", "wheel", "touchstart"];
    function open() {
      clearTimeout(timer);
      events.forEach(function (t) { removeEventListener(t, open); });
      c.classList.add("open");
      lightHero();
      setTimeout(function () { c.remove(); }, 950);
    }
    events.forEach(function (t) { addEventListener(t, open, { passive: true }); });
    timer = setTimeout(open, 1550);
  }

  /* ---------- 2. Settle: things enter like paper (and screenshots open like windows) ---------- */
  function settle() {
    if (!motion) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    document.querySelectorAll(".settle").forEach(function (el, i) { io.observe(el); });
    document.querySelectorAll(".gallery a").forEach(function (a, i) { a.style.setProperty("--i", i % 3); });
  }

  /* ---------- 3. The film: real trailer frames, scrubbed by scroll, in 4 chapters ---------- */
  function film() {
    var sec = document.querySelector(".film");
    if (!sec || !motion) return null;
    var counts = JSON.parse(sec.getAttribute("data-counts"));
    var total = counts.reduce(function (a, b) { return a + b; }, 0);
    var track = sec.querySelector(".film-track");
    var canvas = sec.querySelector(".film-canvas");
    var ctx = canvas.getContext("2d");
    var chapters = sec.querySelectorAll(".chapter");
    var bar = sec.querySelector(".film-progress span");
    var frames = new Array(total);
    var want = 0, shown = -1, active = -1, started = false;
    var pageReady = document.readyState === "complete";
    if (!pageReady) addEventListener("load", function () { pageReady = true; dispatchEvent(new Event("scroll")); });
    sec.classList.add("film-on");

    function size() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = Math.round(canvas.clientWidth * dpr);
      canvas.width = w;
      canvas.height = Math.round(w * 416 / 1024);
      shown = -1;
      draw();
    }
    function draw() {
      if (want === shown) return;
      for (var d = 0; d < total; d++) { // nearest frame that has loaded
        var im = frames[want - d] || frames[want + d];
        if (im) { ctx.drawImage(im, 0, 0, canvas.width, canvas.height); shown = frames[want] ? want : -1; return; }
      }
    }
    function load() {
      if (started) return;
      started = true;
      var order = [], seen = {};
      [8, 4, 2, 1].forEach(function (s) {
        for (var i = 0; i < total; i += s) if (!seen[i]) { seen[i] = 1; order.push(i); }
      });
      order.forEach(function (i) {
        var im = new Image();
        im.decoding = "async";
        im.onload = function () { frames[i] = im; if (shown !== want) draw(); };
        im.src = base + "assets/film/" + ("00" + i).slice(-3) + ".webp";
      });
    }
    addEventListener("resize", size);
    size();
    return function (vh) {
      var r = track.getBoundingClientRect();
      if (pageReady && r.top < vh * 2.5) load(); // after the hero has loaded
      if (r.bottom < -vh || r.top > vh * 1.5) return;
      var p = clamp(-r.top / (r.height - vh));
      want = Math.round(p * (total - 1));
      draw();
      var acc = 0, ch = 0;
      for (var k = 0; k < counts.length; k++) { acc += counts[k]; if (want < acc) { ch = k; break; } ch = k; }
      if (ch !== active) {
        chapters.forEach(function (li, j) { li.classList.toggle("active", j === ch); });
        active = ch;
      }
      bar.style.transform = "scaleX(" + p.toFixed(4) + ")";
    };
  }

  /* ---------- 4. Try it: drag the windows (pointer, touch and keyboard) ---------- */
  function desk() {
    var area = document.querySelector(".desk");
    if (!area) return;
    var wins = area.querySelectorAll(".dwin");
    var note = document.querySelector(".desk-note");
    var z = 10, told = false;
    var pos = [];
    var play = area.hasAttribute("data-play");   // the boy is here: windows may sink low to make a first step
    function place(w, i) {
      var p = pos[i];
      var maxX = area.clientWidth - w.offsetWidth, maxY = area.clientHeight - (play ? 40 : w.offsetHeight);
      var ox = w.offsetLeft, oy = w.offsetTop;
      p.x = clamp(p.x, -ox, maxX - ox);
      p.y = clamp(p.y, -oy, maxY - oy);
      w.style.transform = "translate(" + p.x + "px," + p.y + "px)";
    }
    function raise(w) { w.style.zIndex = ++z; }
    function moved() {
      if (told || !note) return;
      told = true;
      note.textContent = note.getAttribute("data-after");
    }
    wins.forEach(function (w, i) {
      pos[i] = { x: 0, y: 0 };
      var grip = document.createElement("span");
      grip.className = "grip";
      w.appendChild(grip);
      var sx, sy, px, py, drag = false;
      var vx = 0, vy = 0, lt = 0, lx = 0, ly = 0, glide = 0;   // throw: px per frame, from the last moves
      w.addEventListener("pointerdown", function (e) {
        if (e.button !== 0) return;
        cancelAnimationFrame(glide);
        raise(w);
        drag = true; sx = e.clientX; sy = e.clientY; px = pos[i].x; py = pos[i].y;
        vx = vy = 0; lt = e.timeStamp; lx = e.clientX; ly = e.clientY;
        w.setPointerCapture(e.pointerId);
        w.classList.add("held");
        doc.classList.add("dragging");
      });
      w.addEventListener("pointermove", function (e) {
        if (!drag) return;
        var dt = e.timeStamp - lt;
        if (dt > 0) {
          vx = vx * 0.6 + (e.clientX - lx) / dt * 16 * 0.4;
          vy = vy * 0.6 + (e.clientY - ly) / dt * 16 * 0.4;
        }
        lt = e.timeStamp; lx = e.clientX; ly = e.clientY;
        pos[i].x = px + e.clientX - sx;
        pos[i].y = py + e.clientY - sy;
        place(w, i);
      });
      function slide() {   // the throw slows to a stop and stops dead at the desk's edge (no bounce)
        var bx = pos[i].x + vx, by = pos[i].y + vy;
        pos[i].x = bx; pos[i].y = by;
        place(w, i);
        if (pos[i].x !== bx) vx = 0;
        if (pos[i].y !== by) vy = 0;
        vx *= 0.93; vy *= 0.93;
        if (Math.abs(vx) + Math.abs(vy) > 0.25) glide = requestAnimationFrame(slide);
      }
      function end(e) {
        if (!drag) return;
        drag = false;
        w.classList.remove("held");
        doc.classList.remove("dragging");
        if (Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) > 6) moved();
        if (motion && e.timeStamp - lt < 90 && Math.abs(vx) + Math.abs(vy) > 1.5) glide = requestAnimationFrame(slide);
      }
      w.addEventListener("pointerup", end);
      w.addEventListener("pointercancel", end);
      w.addEventListener("keydown", function (e) {
        var step = e.shiftKey ? 48 : 16;
        var dx = { ArrowLeft: -step, ArrowRight: step }[e.key] || 0;
        var dy = { ArrowUp: -step, ArrowDown: step }[e.key] || 0;
        if (e.key === "Enter" || e.key === " ") { raise(w); e.preventDefault(); return; }
        if (!dx && !dy) return;
        e.preventDefault();
        raise(w);
        pos[i].x += dx; pos[i].y += dy;
        place(w, i);
        moved();
      });
    });
    addEventListener("resize", function () { wins.forEach(place); });
  }

  /* ---------- 5. Scroll-linked pieces: hero depth, places band, Sitti's letter, the ink flood ---------- */
  function scrollers() {
    if (!motion) return [];
    var out = [];
    var bg = document.querySelector(".hero-bg img");
    var inner = document.querySelector(".hero .wrap");
    if (bg && inner) out.push(function (vh, y) {
      if (y > vh * 1.3) return;
      bg.style.transform = "translate3d(0," + (y * 0.16).toFixed(1) + "px,0) scale(1.08)";
      inner.style.transform = "translate3d(0," + (y * 0.3).toFixed(1) + "px,0)";
      inner.style.opacity = (1 - clamp(y / (vh * 0.85)) * 0.85).toFixed(3);
    });

    var band = document.querySelector(".places");
    if (band) {
      var row = band.querySelector(".places-row");
      out.push(function (vh) {
        var r = band.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) return;
        var x = (vh - r.top) * 0.45;
        row.style.transform = "translate3d(" + (rtl ? x : -x).toFixed(1) + "px,0,0)";
      });
    }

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
        var p = clamp((vh * 0.88 - r.top) / (r.height + vh * 0.38));
        var n = Math.round(p * spans.length);
        if (n === lit) return;
        spans.forEach(function (s, i) { s.classList.toggle("on", i < n); });
        lit = n;
      });
    }

    var flood = document.querySelector(".flood");
    if (flood) {
      var wrap = flood.parentElement;
      out.push(function (vh) {
        var r = wrap.getBoundingClientRect();
        if (r.top > vh || r.bottom < 0) return;
        var p = clamp((vh - r.top) / (vh * 0.7));
        flood.style.clipPath = p >= 1 ? "none" : "circle(" + (p * 150).toFixed(2) + "% at 50% 100%)";
      });
    }
    return out;
  }

  /* ---------- One frame loop for everything scroll-linked: read, then write ---------- */
  function run() {
    var parts = scrollers();
    var f = film();
    if (f) parts.push(f);
    var fl = fly();
    if (fl) parts.push(fl);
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

  /* ---------- 6. Look through a window: the cursor is a liquid lens onto the past (or the night) ---------- */
  function lens() {
    var box = document.querySelector(".lens");
    if (!box) return;
    var stage = box.querySelector(".lens-stage");
    var label = box.querySelector(".lens-time");
    var live = box.querySelector(".lens-live");
    var srcs = { past: stage.getAttribute("data-past"), night: stage.getAttribute("data-night") };
    var cv = document.createElement("canvas");
    cv.className = "lens-canvas";
    cv.setAttribute("aria-hidden", "true");
    stage.appendChild(cv);
    var ctx = cv.getContext("2d");
    var mk = document.createElement("canvas"), mx = mk.getContext("2d");
    var imgs = {}, mode = "past", full = 0, fullTo = 0, inside = false, raf = 0;
    var N = motion ? 7 : 1;   // the head and its trailing drops; reduced motion: one lens, no trail
    var trail = [], target = { x: 0.5, y: 0.45 };
    for (var i = 0; i < N; i++) trail.push({ x: 0.5, y: 0.45 });
    function load(k) {
      if (imgs[k]) return;
      var im = new Image();
      im.onload = kick;
      im.src = srcs[k];
      imgs[k] = im;
    }
    function size() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = mk.width = Math.round(stage.clientWidth * dpr);
      cv.height = mk.height = Math.round(stage.clientHeight * dpr);
      kick();
    }
    function kick() { if (!raf) raf = requestAnimationFrame(draw); }
    function draw() {
      raf = 0;
      var w = cv.width, h = cv.height, top = imgs[mode], moving = false;
      ctx.clearRect(0, 0, w, h);
      if (!top || !top.naturalWidth || !w) return;
      for (var j = 0; j < N; j++) {   // each drop chases the one before it: the liquid trail
        var p = trail[j], to = j ? trail[j - 1] : target, k = motion ? (j ? 0.38 : 0.22) : 1;
        p.x += (to.x - p.x) * k;
        p.y += (to.y - p.y) * k;
        if (Math.abs(to.x - p.x) + Math.abs(to.y - p.y) > 0.0008) moving = true;
      }
      full += (fullTo - full) * (motion ? 0.09 : 1);
      if (Math.abs(fullTo - full) > 0.002) moving = true; else full = fullTo;
      mx.globalCompositeOperation = "source-over";
      mx.clearRect(0, 0, w, h);
      if (inside) {
        var R = Math.min(w, h) * 0.36;
        for (var d = 0; d < N; d++) {
          var q = trail[d], r = R * (1 - d * 0.11), cx = q.x * w, cy = q.y * h;
          var g = mx.createRadialGradient(cx, cy, r * 0.5, cx, cy, r);
          g.addColorStop(0, "#000");
          g.addColorStop(1, "rgba(0,0,0,0)");
          mx.fillStyle = g;
          mx.beginPath();
          mx.arc(cx, cy, r, 0, 6.2832);
          mx.fill();
        }
      }
      if (full > 0.001) {   // the iris: the whole window turns to that time
        mx.fillStyle = "#000";
        mx.beginPath();
        mx.arc(w / 2, h / 2, full * Math.hypot(w, h) * 0.55, 0, 6.2832);
        mx.fill();
      }
      mx.globalCompositeOperation = "source-in";
      mx.drawImage(top, 0, 0, w, h);
      ctx.drawImage(mk, 0, 0);
      if (moving) kick();
    }
    function at(e) {
      var r = stage.getBoundingClientRect();
      target.x = (e.clientX - r.left) / r.width;
      target.y = (e.clientY - r.top) / r.height;
    }
    stage.addEventListener("pointerenter", function (e) {
      at(e);
      if (!inside) trail.forEach(function (p) { p.x = target.x; p.y = target.y; });
      inside = true;
      load(mode);
      kick();
    });
    stage.addEventListener("pointermove", function (e) { at(e); inside = true; kick(); });
    stage.addEventListener("pointerleave", function () { inside = false; kick(); });
    // the buttons turn the whole window: for keyboards, screen readers, and anyone who'd rather click
    var times = box.querySelectorAll("[data-time]");
    times.forEach(function (b) {
      b.addEventListener("click", function () {
        var t = b.getAttribute("data-time");
        if (t === "now") {
          fullTo = 0;
        } else {
          mode = t;
          load(t);
          fullTo = 1;
        }
        times.forEach(function (o) { o.setAttribute("aria-pressed", String(o === b)); });
        label.textContent = b.getAttribute("data-label");
        label.className = "tag lens-time tag-" + t;
        if (live) live.textContent = b.getAttribute("data-say");
        kick();
      });
    });
    box.classList.add("lens-on");
    addEventListener("resize", size);
    size();
    load("past");
  }

  /* ---------- 7. The tatreez book: 14 motifs stitched cross by cross; turn one over for its reading ---------- */
  function stitch(cv, grid, colors) {
    var c2 = cv.getContext("2d"), rows = grid.length, cols = 0;
    grid.forEach(function (row) { cols = Math.max(cols, row.length); });
    var cell = Math.floor(Math.min(cv.width / cols, cv.height / rows));
    var ox = (cv.width - cell * cols) / 2, oy = (cv.height - cell * rows) / 2, pad = cell * 0.16;
    c2.lineWidth = Math.max(1.4, cell * 0.24);
    c2.lineCap = "round";
    grid.forEach(function (row, y) {
      for (var x = 0; x < row.length; x++) {
        var col = colors[row.charAt(x)];
        if (!col) continue;
        var px = ox + x * cell, py = oy + y * cell;
        c2.strokeStyle = col;
        c2.beginPath();
        c2.moveTo(px + pad, py + pad);
        c2.lineTo(px + cell - pad, py + cell - pad);
        c2.moveTo(px + cell - pad, py + pad);
        c2.lineTo(px + pad, py + cell - pad);
        c2.stroke();
      }
    });
  }

  function tatreez() {
    var host = document.querySelector(".book");
    if (!host || !window.fetch) return;
    var ar = doc.lang === "ar";
    fetch(base + "assets/tatreez.json").then(function (r) { return r.json(); }).then(function (data) {
      var list = document.createElement("ul");
      list.className = "book-cards";
      data.motifs.forEach(function (mo) {
        var li = document.createElement("li");
        var b = document.createElement("button");
        b.type = "button";
        b.className = "card";
        b.setAttribute("aria-pressed", "false");
        var front = document.createElement("span"), back = document.createElement("span");
        front.className = "card-face card-front";
        back.className = "card-face card-back";
        var cv = document.createElement("canvas");
        cv.width = cv.height = 240;
        cv.setAttribute("aria-hidden", "true");
        stitch(cv, mo.grid, data.colors);
        front.appendChild(cv);
        [[front, "card-name", ar ? mo.name_ar : mo.name],
         [back, "card-name", ar ? mo.name_ar : mo.name],
         [back, "card-other", ar ? mo.name : mo.name_ar],
         [back, "card-read", ar ? mo.reading_ar : mo.reading]].forEach(function (t) {
          var s = document.createElement("span");
          s.className = t[1];
          s.textContent = t[2];   // text only: no HTML from data
          if (t[1] === "card-other") s.lang = ar ? "en" : "ar";
          t[0].appendChild(s);
        });
        b.appendChild(front);
        b.appendChild(back);
        b.addEventListener("click", function () {
          b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true"));
        });
        li.appendChild(b);
        list.appendChild(li);
      });
      host.insertBefore(list, host.querySelector("figcaption"));
      host.classList.add("book-on");
    }).catch(function () {});   // the still picture of the book stays
  }

  /* ---------- 8. Erase: close a window and what lives only there turns to ink dust (then it comes back) ---------- */
  function erase() {
    var area = document.querySelector(".desk");
    if (!area) return;
    var note = document.querySelector(".desk-note");
    var fx = document.createElement("canvas");
    fx.className = "desk-fx";
    fx.setAttribute("aria-hidden", "true");
    area.appendChild(fx);
    var c2 = fx.getContext("2d"), parts = [], raf = 0, dpr = 1, STEP = 5, LIFE = 64;
    area.querySelectorAll(".dwin").forEach(function (w) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "dwin-close";
      b.setAttribute("aria-label", w.getAttribute("data-close"));
      b.textContent = "×";
      b.addEventListener("pointerdown", function (e) { e.stopPropagation(); });   // a click, not a drag
      b.addEventListener("click", function (e) { e.stopPropagation(); close(w); });
      w.appendChild(b);
      w.addEventListener("keydown", function (e) {
        if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); close(w); }
      });
    });
    function close(w) {
      if (w.classList.contains("gone")) return;
      var img = w.querySelector("img"), a = area.getBoundingClientRect(), r = img.getBoundingClientRect();
      if (motion) burst(img, r.left - a.left, r.top - a.top, r.width, r.height);
      w.classList.add("gone");
      if (note) note.textContent = note.getAttribute("data-gone");
      setTimeout(function () { w.classList.remove("gone"); }, motion ? 2600 : 1600);
    }
    function burst(img, x0, y0, w, h) {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      fx.width = Math.round(area.clientWidth * dpr);
      fx.height = Math.round(area.clientHeight * dpr);
      var s = document.createElement("canvas");
      s.width = Math.ceil(w / STEP);
      s.height = Math.ceil(h / STEP);
      var sx = s.getContext("2d");
      sx.drawImage(img, 0, 0, s.width, s.height);
      var px = sx.getImageData(0, 0, s.width, s.height).data;
      for (var y = 0; y < s.height; y++) {
        for (var x = 0; x < s.width; x++) {
          var i = (y * s.width + x) * 4;
          if (px[i + 3] < 40) continue;
          parts.push({ x: x0 + x * STEP, y: y0 + y * STEP, vx: 0.3 + Math.random() * 1.5, vy: -0.4 - Math.random() * 1.1,
            wait: Math.round((x / s.width) * 24 + Math.random() * 8), life: 0,
            c: "rgb(" + px[i] + "," + px[i + 1] + "," + px[i + 2] + ")" });
        }
      }
      if (!raf) raf = requestAnimationFrame(tick);
    }
    function tick() {
      raf = 0;
      c2.setTransform(dpr, 0, 0, dpr, 0, 0);
      c2.clearRect(0, 0, fx.width, fx.height);
      var alive = [];
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        if (p.wait > 0) {
          p.wait--;   // still part of the window: the dissolve sweeps from one edge to the other
        } else {
          p.life++;
          p.x += p.vx;
          p.y += p.vy;
          p.vy -= 0.012;
          p.vx *= 0.99;
        }
        if (p.life >= LIFE) continue;
        c2.globalAlpha = 1 - p.life / LIFE;
        c2.fillStyle = p.c;
        c2.fillRect(p.x, p.y, STEP - 1, STEP - 1);
        alive.push(p);
      }
      c2.globalAlpha = 1;
      parts = alive;
      if (parts.length) raf = requestAnimationFrame(tick);
    }
  }

  /* ---------- 9. Flythrough: scrolling flies the camera down a tunnel of the game's windows ---------- */
  function fly() {
    var sec = document.querySelector(".fly");
    if (!sec || !motion) return null;
    sec.classList.add("fly-on");
    var track = sec.querySelector(".fly-track"), world = sec.querySelector(".fly-world");
    var head = sec.querySelector(".fly-text"), tail = sec.querySelector(".fly-end");
    var wins = [].slice.call(sec.querySelectorAll(".fly-win"));
    var depths = wins.map(function (w) { return parseFloat(w.style.getPropertyValue("--z")) || 0; });
    var far = Math.max.apply(null, depths) + 700;
    return function (vh) {
      var r = track.getBoundingClientRect();
      if (r.bottom < -vh || r.top > vh * 1.5) return;
      var p = clamp(-r.top / (r.height - vh));
      var cam = p * far;
      world.style.transform = "translate3d(0,0," + cam.toFixed(1) + "px)";
      for (var k = 0; k < wins.length; k++) {
        var ez = cam - depths[k];   // > 0: in front of the screen plane; past ~600 it would hit the viewer
        var o = ez > 650 ? 0 : ez > 350 ? (650 - ez) / 300 : ez < -2800 ? 0 : ez < -1900 ? (ez + 2800) / 900 : 1;
        wins[k].style.opacity = o.toFixed(3);
        wins[k].style.visibility = o > 0 ? "visible" : "hidden";
      }
      head.style.opacity = (1 - clamp(p * 5)).toFixed(3);
      tail.style.opacity = clamp((p - 0.82) * 6).toFixed(3);
    };
  }

  /* ---------- 10. The road home: click a place and a red thread draws his road there ---------- */
  function road() {
    var box = document.querySelector(".road");
    if (!box) return;
    var svg = box.querySelector("svg"), line0 = box.querySelector(".road-base"), done = box.querySelector(".road-done");
    var L = line0.getTotalLength();
    var stops = [].slice.call(box.querySelectorAll(".stop"));
    var view = box.querySelector(".road-view"), pic = view.querySelector("img");
    var title = view.querySelector(".road-title"), line = view.querySelector(".road-line");
    var shown = 0, raf = 0;
    stops.forEach(function (s) { var im = new Image(); im.src = s.getAttribute("data-img"); });   // so a click swaps at once
    function placeStops() {
      var sr = svg.getBoundingClientRect(), br = box.querySelector(".road-map").getBoundingClientRect(), k = sr.width / 360;
      stops.forEach(function (s) {
        var pt = line0.getPointAtLength(parseFloat(s.getAttribute("data-at")) * L);
        s.style.left = (sr.left - br.left + pt.x * k).toFixed(1) + "px";
        s.style.top = (sr.top - br.top + pt.y * k).toFixed(1) + "px";
        s.classList.toggle("l", pt.x > 180);   // labels sit on the inside of each bend
      });
    }
    function draw(len) { done.style.strokeDasharray = len.toFixed(1) + " " + L.toFixed(1); }
    function go(i) {
      var s = stops[i], from = shown, to = parseFloat(s.getAttribute("data-at")) * L, t0 = performance.now(), dur = motion ? 1100 : 0;
      cancelAnimationFrame(raf);
      (function step(t) {
        var p = dur ? clamp((t - t0) / dur) : 1;
        shown = from + (to - from) * (1 - Math.pow(1 - p, 3));
        draw(shown);
        if (p < 1) raf = requestAnimationFrame(step);
      })(t0);
      stops.forEach(function (o, k) {
        o.setAttribute("aria-pressed", String(k === i));
        o.classList.toggle("passed", parseFloat(o.getAttribute("data-at")) * L <= to);
      });
      pic.src = s.getAttribute("data-img");
      pic.alt = s.getAttribute("data-alt");
      title.textContent = s.getAttribute("data-title");
      line.textContent = s.getAttribute("data-line");
      view.classList.remove("reveal");
      void view.offsetWidth;   // restart the reveal
      view.classList.add("reveal");
    }
    stops.forEach(function (s, k) { s.addEventListener("click", function () { go(k); }); });
    box.classList.add("road-on");
    addEventListener("resize", placeStops);
    placeStops();
    draw(0);
    stops[0].classList.add("passed");
  }

  /* ---------- 11. The screenshots on a cylinder: drag it (it carries on and settles), arrows, or Tab ---------- */
  function cylinder() {
    var g = document.querySelector(".gallery");
    if (!g || !motion) return;
    var items = [].slice.call(g.children), n = items.length, step = 360 / n;
    var ring = document.createElement("div");
    ring.className = "ring";
    items.forEach(function (a) { ring.appendChild(a); });
    g.appendChild(ring);
    g.classList.add("ring-on");
    var rtl = doc.dir === "rtl";
    var nav = document.createElement("div");
    nav.className = "ring-nav";
    var labels = rtl ? ["الصورة السابقة", "الصورة التالية"] : ["Previous screenshot", "Next screenshot"];
    [[-1, "‹"], [1, "›"]].forEach(function (d, k) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "btn ring-btn";
      b.setAttribute("aria-label", labels[k]);
      b.textContent = rtl ? (d[0] < 0 ? "›" : "‹") : d[1];
      b.addEventListener("click", function () { turnTo(Math.round(angle / step) * step + d[0] * step); });
      nav.appendChild(b);
    });
    g.parentNode.insertBefore(nav, g.nextSibling);
    var angle = 0, v = 0, r = 0, raf = 0, dragging = false, sx = 0, sa = 0, lx = 0, lt = 0, movedPx = 0, target = null;
    function layout() {
      var w = items[0].offsetWidth;
      r = Math.round(w / 2 / Math.tan(Math.PI / n)) + 28;
      items.forEach(function (a, k) { a.style.transform = "rotateY(" + (k * step) + "deg) translateZ(" + r + "px)"; });
      render();
    }
    function render() {
      ring.style.transform = "translateZ(" + (-r) + "px) rotateY(" + (-angle).toFixed(2) + "deg)";
      items.forEach(function (a, k) {   // the windows facing away dim, so the front one reads
        var d = Math.cos((k * step - angle) * Math.PI / 180);
        a.style.opacity = (0.25 + 0.75 * Math.max(0, d)).toFixed(3);
      });
    }
    function tick() {
      raf = 0;
      if (target !== null) {
        angle += (target - angle) * 0.14;
        if (Math.abs(target - angle) < 0.05) { angle = target; target = null; }
      } else {
        angle += v;
        v *= 0.94;
        if (Math.abs(v) < 0.08) { v = 0; target = Math.round(angle / step) * step; }   // settle on the nearest window
      }
      render();
      if (target !== null || v) raf = requestAnimationFrame(tick);
    }
    function turnTo(a) { v = 0; target = a; if (!raf) raf = requestAnimationFrame(tick); }
    // on the gallery, not the ring: near 90 and 270 degrees the ring is edge-on and Chrome stops hit testing it
    g.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      dragging = true; movedPx = 0; sx = lx = e.clientX; sa = angle; lt = e.timeStamp; v = 0; target = null;
      g.setPointerCapture(e.pointerId);
    });
    g.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      var dt = e.timeStamp - lt;
      if (dt > 0) v = v * 0.5 + (-(e.clientX - lx) * 0.22 / dt * 16) * 0.5;
      lx = e.clientX; lt = e.timeStamp;
      movedPx = Math.max(movedPx, Math.abs(e.clientX - sx));
      angle = sa - (e.clientX - sx) * 0.22;
      render();
    });
    function release() {
      if (!dragging) return;
      dragging = false;
      if (!raf) raf = requestAnimationFrame(tick);
    }
    g.addEventListener("pointerup", release);
    g.addEventListener("pointercancel", release);
    // The gallery holds the pointer, so a click lands on it: open the front window, or turn towards the side clicked.
    // By angle, not by position: with the ring edge-on, Chrome's own hit tests and boxes are wrong.
    g.addEventListener("click", function (e) {
      if (e.target.closest("a")) return;   // Enter on a link, or our own click below
      if (movedPx > 6) { movedPx = 0; return; }   // the end of a drag
      var b = g.getBoundingClientRect(), side = e.clientX - (b.left + b.width / 2), front = Math.round(angle / step);
      if (Math.abs(side) > items[0].offsetWidth / 2) turnTo((front + (side > 0 ? 1 : -1)) * step);
      else items[((front % n) + n) % n].click();
    });
    g.addEventListener("dragstart", function (e) { e.preventDefault(); });
    items.forEach(function (a, k) {   // Tab brings each window to the front
      a.addEventListener("focus", function () { turnTo(k * step + Math.round((angle - k * step) / 360) * 360); });
    });
    addEventListener("resize", layout);
    layout();
  }

  /* ---------- 12. Your browser is the level: the boy, gravity, and the door marked THE KEY ---------- */
  function walk() {
    var area = document.querySelector(".desk[data-play]");
    var card = area && area.querySelector(".desk-end");
    if (!card) return;
    var note = document.querySelector(".desk-note");
    var wish = document.querySelector(".cta .btn-primary");   // the page's own wishlist button: one link to keep up to date
    if (wish) card.insertBefore(wish.cloneNode(true), card.querySelector(".desk-again"));
    var cv = document.createElement("canvas");
    cv.className = "desk-play";
    cv.setAttribute("aria-hidden", "true");
    area.appendChild(cv);
    var c2 = cv.getContext("2d"), dpr = 1, raf = 0, seen = true, last = 0;
    var wins = [].slice.call(area.querySelectorAll(".dwin"));
    var was = [];   // each window's top edge last frame: a window lifts him or carries him
    var BW = 14, G = 0.55, SPEED = 2.6, DW = 30, DH = 46, FLOOR = -2;
    var keys = { l: false, r: false, jump: false }, b, won;

    function reset() {
      b = { x: 16, y: area.clientHeight, vy: 0, on: FLOOR, step: 0, face: 1 };
      won = false;
      card.hidden = true;
    }
    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(area.clientWidth * dpr);
      cv.height = Math.round(area.clientHeight * dpr);
    }
    function step(k) {
      var a = area.getBoundingClientRect(), W = area.clientWidth, H = area.clientHeight;
      var base = Math.round(H * 0.36), dx0 = W - 16 - DW;
      var plats = [{ id: -1, x0: dx0 - 14, x1: W, top: base, prev: base, dx: 0 }];   // the door's sill
      wins.forEach(function (w, i) {
        var r = w.getBoundingClientRect();
        var p = { id: i, x0: r.left - a.left, x1: r.right - a.left, top: r.top - a.top };
        var o = was[i] || p;
        was[i] = p;
        p.prev = o.top;
        p.dx = p.x0 - o.x0;
        if (!w.classList.contains("gone")) plats.push(p);   // close a window and he falls
      });
      plats.forEach(function (p) { if (p.id === b.on) b.x += p.dx; });   // ride the window being dragged
      var dir = won ? 0 : (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
      b.x = clamp(b.x + dir * SPEED * k, 0, W - BW);
      if (dir) b.face = dir;
      b.step = dir ? b.step + k : 0;
      if (keys.jump && b.on !== null && !won) b.vy = -Math.sqrt(2 * G * H * 0.22);   // about a fifth of the desk high
      keys.jump = false;
      var feet = b.y;
      b.vy = Math.min(b.vy + G * k, 14);
      b.y += b.vy * k;
      b.on = null;
      if (b.vy >= 0) {   // one-way tops: land on the highest edge his feet crossed (or that rose up under him)
        var best = null;
        plats.forEach(function (p) {
          if (b.x + BW > p.x0 + 3 && b.x < p.x1 - 3 && feet <= p.prev + 1 && b.y >= p.top && (!best || p.top < best.top)) best = p;
        });
        if (best) { b.y = best.top; b.vy = 0; b.on = best.id; }
      }
      if (b.y >= H) { b.y = H; b.vy = 0; b.on = FLOOR; }
      if (!won && b.x + BW > dx0 && b.x < dx0 + DW && b.y > base - DH && b.y <= base + 1) win();
      draw(W, H, base, dx0);
    }
    function draw(W, H, base, dx0) {
      c2.setTransform(dpr, 0, 0, dpr, 0, 0);
      c2.clearRect(0, 0, W, H);
      c2.lineWidth = 2;
      c2.lineCap = "round";
      c2.strokeStyle = "#D9A441";
      c2.fillStyle = "rgba(217,164,65,.14)";
      c2.beginPath();   // the door: an arch like the opening's, on its sill
      c2.moveTo(dx0, base);
      c2.lineTo(dx0, base - DH + DW / 2);
      c2.arc(dx0 + DW / 2, base - DH + DW / 2, DW / 2, Math.PI, 0);
      c2.lineTo(dx0 + DW, base);
      c2.fill();
      c2.stroke();
      c2.fillStyle = "#D9A441";
      c2.fillRect(dx0 + DW - 9, base - DH * 0.45, 3, 4);
      c2.strokeStyle = "#F2EBDD";
      c2.beginPath();
      c2.moveTo(dx0 - 14, base + 1);
      c2.lineTo(W, base + 1);
      c2.stroke();
      c2.fillStyle = "#FF8A70";
      c2.font = '600 11px "Readex Pro", sans-serif';
      c2.textAlign = "center";
      c2.fillText(area.getAttribute("data-door") || "THE KEY", dx0 + DW / 2, base - DH - 8);
      var cx = b.x + BW / 2, y = b.y, sw = motion ? Math.sin(b.step * 0.35) * 4 : 0, f = b.face;
      c2.strokeStyle = c2.fillStyle = "#F2EBDD";
      c2.lineWidth = 3;
      c2.beginPath();   // the boy: legs, body, head
      c2.moveTo(cx, y - 12); c2.lineTo(cx - 2 + sw, y - 1);
      c2.moveTo(cx, y - 12); c2.lineTo(cx + 2 - sw, y - 1);
      c2.moveTo(cx, y - 12); c2.lineTo(cx, y - 21);
      c2.stroke();
      c2.beginPath();
      c2.arc(cx, y - 25.5, 4.5, 0, 6.2832);
      c2.fill();
      c2.strokeStyle = "#EF4A2F";   // Sitti's key on its red thread
      c2.lineWidth = 1.5;
      c2.beginPath();
      c2.moveTo(cx, y - 20);
      c2.lineTo(cx + 3 * f, y - 15);
      c2.stroke();
      c2.fillStyle = "#D9A441";
      c2.fillRect(cx + 3 * f - 1.5, y - 15, 3, 4);
    }
    function tick(t) {
      raf = 0;
      var k = last ? clamp((t - last) / 16.67, 0, 2) : 1;
      last = t;
      step(k);
      if (seen) raf = requestAnimationFrame(tick); else last = 0;
    }
    function win() {
      won = true;
      keys.l = keys.r = false;
      card.hidden = false;
      if (note) note.textContent = card.getAttribute("data-say");
      if (area.contains(document.activeElement)) (card.querySelector("a") || card.querySelector("button")).focus();
    }
    card.querySelector(".desk-again").addEventListener("click", function () { reset(); area.focus(); });

    // keyboard: A/D and Space anywhere on the desk; arrows only on the desk itself (on a window they move it)
    var map = { ArrowLeft: "l", a: "l", A: "l", ArrowRight: "r", d: "r", D: "r", " ": "jump", ArrowUp: "jump", w: "jump", W: "jump" };
    function key(e, on) {
      var k = map[e.key], tag = e.target.tagName;
      if (!k || e.ctrlKey || e.metaKey || e.altKey || tag === "A" || tag === "BUTTON") return;
      if (e.key.indexOf("Arrow") === 0 && e.target !== area) return;
      e.preventDefault();
      if (k !== "jump") keys[k] = on;
      else if (on && !e.repeat) keys.jump = true;
    }
    area.addEventListener("keydown", function (e) { key(e, true); });
    area.addEventListener("keyup", function (e) { key(e, false); });
    area.addEventListener("focusout", function (e) { if (!area.contains(e.relatedTarget)) keys.l = keys.r = false; });

    // touch: hold-to-walk buttons under the desk (CSS hides them where there is a mouse)
    var pad = document.createElement("div");
    pad.className = "desk-pad";
    var say = function (k, d) { return area.getAttribute("data-" + k) || d; };   // the Arabic page gives its own words
    [["l", say("left", "Walk left"), "←"], ["jump", say("jump", "Jump"), say("jump", "Jump")], ["r", say("right", "Walk right"), "→"]].forEach(function (d) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn";
      btn.tabIndex = -1;   // keyboards have the keys
      btn.setAttribute("aria-label", d[1]);
      btn.textContent = d[2];
      btn.addEventListener("pointerdown", function (e) {
        e.preventDefault();
        btn.setPointerCapture(e.pointerId);
        keys[d[0]] = true;
      });
      ["pointerup", "pointercancel"].forEach(function (t) {
        btn.addEventListener(t, function () { if (d[0] !== "jump") keys[d[0]] = false; });
      });
      pad.appendChild(btn);
    });
    area.parentNode.insertBefore(pad, area.nextSibling);

    reset();
    size();
    addEventListener("resize", size);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (e) {   // only run while the desk is on screen
        seen = e[0].isIntersecting;
        if (seen && !raf) raf = requestAnimationFrame(tick);
      }).observe(area);
    } else {
      raf = requestAnimationFrame(tick);
    }
  }

  /* ---------- 13. The menu: marks the section on screen, and closes once a link is picked ---------- */
  function menu() {
    var list = document.getElementById("site-menu");
    if (!list) return;
    list.addEventListener("click", function (e) {
      if (e.target.closest("a") && list.hidePopover && list.matches(":popover-open")) list.hidePopover();
    });
    if (!("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (entries) {   // one line across the screen, 40% down
      entries.forEach(function (e) {
        var a = list.querySelector('a[href="#' + e.target.id + '"]');
        if (e.isIntersecting) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current");
      });
    }, { rootMargin: "-40% 0px -60% 0px" });
    list.querySelectorAll('a[href^="#"]').forEach(function (a) { io.observe(document.querySelector(a.getAttribute("href"))); });
  }

  /* ---------- 14. Lightbox: a screenshot opens large over the page; without it the link opens the file ---------- */
  function lightbox() {
    var g = document.querySelector(".gallery");
    if (!g || !window.HTMLDialogElement) return;
    var links = [].slice.call(g.querySelectorAll("a")), at = 0;
    var say = rtl ? ["الصورة السابقة", "الصورة التالية", "إغلاق"] : ["Previous screenshot", "Next screenshot", "Close"];
    var box = document.createElement("dialog");
    box.className = "lightbox";
    box.setAttribute("aria-labelledby", "lightbox-cap");
    box.innerHTML = '<img alt=""><p id="lightbox-cap" aria-live="polite"></p><div class="lightbox-row">' +
      '<button type="button" class="btn" aria-label="' + say[0] + '">' + (rtl ? "→" : "←") + '</button><span></span>' +
      '<button type="button" class="btn" aria-label="' + say[1] + '">' + (rtl ? "←" : "→") + '</button>' +
      '<button type="button" class="btn">' + say[2] + "</button></div>";
    document.body.appendChild(box);
    var b = box.querySelectorAll("button"), num = function (n) { return n.toLocaleString(rtl ? "ar-EG" : "en"); };
    function show(k) {
      at = (k + links.length) % links.length;
      box.querySelector("img").src = links[at].href;
      box.querySelector("p").textContent = links[at].querySelector("img").alt;
      box.querySelector("span").textContent = num(at + 1) + " / " + num(links.length);
    }
    g.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return;   // "open in a new tab"
      var a = e.target.closest("a");
      if (!a) return;
      e.preventDefault();
      show(links.indexOf(a));
      box.showModal();
    });
    b[0].addEventListener("click", function () { show(at - 1); });
    b[1].addEventListener("click", function () { show(at + 1); });
    b[2].addEventListener("click", function () { box.close(); });
    box.addEventListener("click", function (e) { if (e.target === box) box.close(); });   // the dark around it
    box.addEventListener("keydown", function (e) {
      var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (d) { e.preventDefault(); show(at + (rtl ? -d : d)); }
    });
    box.addEventListener("close", function () { links[at].focus({ preventScroll: true }); });   // the ring turns to the last one seen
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

  /* ---------- 15. Relight Jaffa: the lamp uncovers the lit city ---------- */
  function relight() {
    var box = document.querySelector(".compare"), lamp = box && box.querySelector("input");
    if (!lamp) return;
    var city = null, seen = false, loading = false, cv = document.createElement("canvas");
    function set() {
      box.style.setProperty("--p", lamp.value);
      if (!city) return;
      // each window catches as the lamp passes it, and lays its stitch on the water
      var at = lamp.value * 16.8 - 40;
      city.slots.forEach(function (s, i) { city.light(i + 1, clamp((at - (rtl ? 1600 - s[0] : s[0])) / 40)); });
    }
    lamp.addEventListener("input", set);
    set();   // a reload can keep the old value
    if (!motion || !("IntersectionObserver" in window)) return;   // the two stills stay
    function frame(t) {
      if (!seen) return;
      if (!city.due(t)) return requestAnimationFrame(frame);
      var k = city.pace(t) * Math.min(2, window.devicePixelRatio || 1) * box.clientWidth / 1600, w = Math.round(1600 * k), h = Math.round(900 * k);
      if (cv.width !== w) { cv.width = w; cv.height = h; }
      city.draw({ k: k, x: 0, y: 0 }, t / 1000);
      requestAnimationFrame(frame);
    }
    function load() {
      loading = true;
      var s = document.createElement("script"), v = (css.getAttribute("href").match(/\?.*/) || [""])[0];
      s.src = base + "relight/jaffa.js" + v;
      s.onload = function () {
        window.jaffa(cv, { media: base + "relight/media/", motifs: base + "assets/tatreez.json" }).then(function (c) {
          city = c; set(); cv.setAttribute("aria-hidden", "true"); box.insertBefore(cv, lamp); requestAnimationFrame(frame);
        }).catch(function (e) { console.warn("Live Jaffa off, stills on:", e.message); });
      };
      document.head.appendChild(s);
    }
    new IntersectionObserver(function (es) {
      var now = es[es.length - 1].isIntersecting;
      if (now && !loading) load();
      if (now && !seen && city) requestAnimationFrame(frame);
      seen = now;
    }, { rootMargin: "300px" }).observe(box);
  }

  intro();
  settle();
  desk();
  erase();
  walk();
  lens();
  tatreez();
  road();
  cylinder();
  lightbox();
  relight();
  countries();
  menu();
  run();
})();
