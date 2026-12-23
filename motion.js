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
  var cityFile = null;
  function liveCity(cv) {
    cityFile = cityFile || script("relight/jaffa.js");
    return cityFile.then(function () { return window.jaffa(cv, { media: base + "relight/media/", motifs: base + "assets/tatreez.json" }); });
  }

  /* ---------- 1. Opening: scrolling opens Sitti's shutters and walks out over Jaffa, its windows lighting ---------- */
  function opening() {
    var sec = document.querySelector(".hero");
    if (!sec) return null;
    sec.classList.add("lit");
    var stage = sec.querySelector(".scene-stage"), words = sec.querySelector(".wrap"), end = sec.querySelector(".hero-end"), view = sec.querySelector(".scene-view"), still = view.firstElementChild, play = sec.querySelector("video");
    if (motion) play.play().catch(function () {});   // refused: the poster stays
    if (!motion || (navigator.connection && navigator.connection.saveData)) return null;
    sec.classList.add("opens");
    if (words.offsetHeight > stage.clientHeight) { sec.classList.remove("opens"); return null; }   // low screen or large text: a plain page
    var tall = matchMedia("(max-aspect-ratio: 17/20)").matches, AJAR = 1.9;   // seconds of film that play by themselves
    var film = document.createElement("video"), cityCv = document.createElement("canvas"), roomCv = document.createElement("canvas"), halo = document.createElement("i");
    halo.className = "halo";
    var p = 0, at = 0, last = 0, born = 0, painted = "", near1 = 0, mine = 0, seen = true, running = false, city = null, paint = null;

    function frame(t) {
      if (!seen) { running = false; last = 0; return; }
      requestAnimationFrame(frame);
      born = born || t;
      var stop = film.duration - 1 / 24, ajar = Math.min(AJAR, (t - born) / 1000);
      at += (ajar + (stop - ajar) * clamp(p / 0.84) - at) * (1 - Math.exp(-Math.min(0.1, (t - (last || t)) / 1000) * 8));
      last = t;
      var w = stage.clientWidth, h = stage.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1), q = at / stop;
      if (!film.seeking && film.readyState > 1) {
        var lower = tall ? 1 - clamp((q - 0.2) / 0.5) : 0, key = [film.currentTime, w, h, lower].join();
        if (key !== painted) { paint(Math.round(w * dpr), Math.round(h * dpr), rtl, lower); painted = key; }
        if (view.firstElementChild !== cityCv) { view.replaceChildren(cityCv, halo, roomCv); }
        if (Math.abs(film.currentTime - at) > 1 / 48) film.currentTime = at;
      }
      // then on, towards one dark window, and it lights: the visitor's own, if they finish the game
      near1 += (clamp((p - 0.84) / 0.13) - near1) * 0.07;
      if (at < 1 || !city.due(t)) return;   // the shutters are still closed
      city.light(mine + 1, near1 * 2);
      // far off and framed by the window at first, then all around: the same glide as the camera's (window_room.py)
      var u = clamp((q - 0.22) / 0.7), near = u * u * u * (u * (u * 6 - 15) + 10), foot = 0.88 + 0.12 * clamp((q - 0.2) / 0.25);
      var d = city.pace(t) * dpr, k = (w / h < 0.8 ? Math.max(w / 760, h / 1900) : Math.max(w / 1600, h / 900)) * (0.62 + 0.38 * near);
      var mid = w / 2 + (tall ? 0 : (rtl ? -1 : 1) * 0.165 * Math.max(w, h * 16 / 9) * (1 - near));
      if (cityCv.width !== Math.round(w * d) || cityCv.height !== Math.round(h * d)) { cityCv.width = Math.round(w * d); cityCv.height = Math.round(h * d); }
      var x = mid - 800 * k, y = h * foot - 900 * k, z = 1 + near1, wx = x + city.slots[mine][0] * k, wy = y + city.slots[mine][1] * k;
      city.draw({ k: k * z * d, x: (wx - (wx - x) * z) * d, y: (wy - (wy - y) * z) * d }, t / 1000);
      end.style.opacity = halo.style.opacity = near1.toFixed(3);
      halo.style.translate = wx.toFixed(1) + "px " + wy.toFixed(1) + "px";
    }
    function go() { if (!running && seen && paint) { running = true; requestAnimationFrame(frame); } }
    function plain(e) {
      console.warn("No opening film, still picture on:", e && e.message);
      paint = null; seen = false;
      sec.classList.remove("opens");
      words.style.cssText = "";
      view.replaceChildren(still);
    }
    addEventListener("resize", function () {   // turned on its side, or too low for the words: the plain page
      if (sec.classList.contains("opens") && (words.offsetHeight > stage.clientHeight || tall !== matchMedia("(max-aspect-ratio: 17/20)").matches)) plain({ message: "the screen changed shape" });
    });
    function load() {
      film.muted = film.playsInline = true;
      film.preload = "auto";
      Promise.all([
        // fetched whole, so every frame can be reached on any host
        fetch(base + (tall ? "relight/media/home-tall.mp4?v=7ca11109" : "relight/media/home.mp4?v=c5ca7166")).then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(function (b) {
          return new Promise(function (ok, no) {
            film.onloadeddata = ok; film.onerror = function () { no(new Error("film")); };
            film.src = URL.createObjectURL(b);
            film.load();
          });
        }),
        script("relight/room.js"),
        liveCity(cityCv)
      ]).then(function (all) {
        if (!sec.classList.contains("opens")) return;
        city = all[2];
        var far = function (s) { return Math.abs(s[0] - 800) + Math.abs(s[1] - 440); };
        city.slots.forEach(function (s, i) { if (far(s) < far(city.slots[mine])) mine = i; });
        var first = window.roomPainter(roomCv, film);
        return film.play().then(function () { film.pause(); film.currentTime = 0; }, function () {}).then(function () { paint = first; go(); });   // iPhones show no frame of a film that never played
      }).catch(plain);
    }
    if (document.readyState === "complete") load(); else addEventListener("load", load);

    return function (vh) {
      if (!sec.classList.contains("opens")) return;
      var r = sec.getBoundingClientRect(), way = r.height - stage.clientHeight;
      p = clamp((vh - stage.clientHeight - r.top) / way);
      seen = r.bottom > 0;
      var gone = clamp((p - 0.03) / 0.2);
      words.style.opacity = (1 - gone).toFixed(3);
      words.style.transform = "translate3d(0," + (-gone * 60).toFixed(1) + "px,0)";
      words.style.visibility = gone < 1 ? "" : "hidden";
      if (gone < 1) play.play().catch(function () {}); else play.pause();
      go();
    };
  }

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
      square = matchMedia("(max-width: 820px)").matches;
      canvas.height = square ? w : Math.round(w * 416 / 1024);
      shown = -1;
      draw();
    }
    // phones see a square of each frame, around the action: [frame, middle of the action across the picture]
    var square = false, eye = [[0, .33], [6, .38], [12, .5], [21, .5], [22, .24], [30, .46], [36, .66], [43, .8], [44, .45], [66, .5], [72, .55], [84, .8], [93, .76], [94, .3], [108, .42], [125, .45], [126, .35], [144, .32], [162, .4]];
    function look(f) {
      for (var i = 1; i < eye.length && eye[i][0] < f; i++);
      var a = eye[i - 1], b = eye[Math.min(i, eye.length - 1)];
      return clamp((a[1] + (b[1] - a[1]) * clamp((f - a[0]) / Math.max(1, b[0] - a[0]))) * 1024 - 208, 0, 608);
    }
    function draw() {
      if (want === shown) return;
      for (var d = 0; d < total; d++) { // nearest frame that has loaded
        var im = frames[want - d] || frames[want + d];
        if (im) { ctx.drawImage(im, square ? look(want) : 0, 0, square ? 416 : 1024, 416, 0, 0, canvas.width, canvas.height); shown = frames[want] ? want : -1; return; }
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

  /* ---------- 5. Scroll-linked pieces: places band, Sitti's letter, the ink flood ---------- */
  function scrollers() {
    if (!motion) return [];
    var out = [];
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
    var o = opening();
    if (o) parts.push(o);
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

  /* ---------- 9. The voice, stitched: each column of crosses is how loud the clip is there ---------- */
  function voice() {
    var a = document.querySelector("audio[data-wave]");
    if (!a) return;
    var wave = a.getAttribute("data-wave").split("").map(Number), say = rtl ? ["شغّل المقطع", "أوقف المقطع", "موضع المقطع"] : ["Play the clip", "Pause the clip", "Place in the clip"];
    var box = document.createElement("div");
    box.className = "song";
    box.innerHTML = '<button type="button" class="btn song-btn"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="play" d="M7 4v16l13-8z"/><path class="pause" d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg></button>' +
      '<div class="song-wave"><canvas aria-hidden="true"></canvas><canvas class="sung" aria-hidden="true"></canvas><input type="range" min="0" max="24" step="0.1" value="0"></div><span class="song-time" aria-hidden="true"></span>';
    var btn = box.querySelector("button"), cvs = box.querySelectorAll("canvas"), bar = box.querySelector("input"), time = box.querySelector(".song-time");
    bar.setAttribute("aria-label", say[2]);
    var num = function (s) { s = Math.floor(s); return rtl ? "٠:" + (s < 10 ? "٠" : "") + s.toLocaleString("ar-EG") : "0:" + (s < 10 ? "0" : "") + s; };
    function show() {
      var t = Number(bar.value), left = (100 - t / 24 * 100).toFixed(2) + "%";
      cvs[1].style.clipPath = rtl ? "inset(0 0 0 " + left + ")" : "inset(0 " + left + " 0 0)";
      time.textContent = num(t) + " / " + num(24);
      bar.setAttribute("aria-valuetext", num(t));
    }
    function state() { btn.setAttribute("aria-label", say[a.paused ? 0 : 1]); box.classList.toggle("on", !a.paused); if (!a.paused) requestAnimationFrame(tick); }
    function tick() { if (a.paused) return; bar.value = a.currentTime; show(); requestAnimationFrame(tick); }
    function sew() {
      var few = cvs[0].clientWidth < 640, w = few ? wave.filter(function (v, i) { return i % 2; }) : wave.slice(), mid = 8, grid = [];
      if (rtl) w.reverse();
      for (var y = 1; y < 16; y++) grid.push(w.map(function (v) { return Math.abs(y - mid) < v ? "x" : " "; }).join(""));
      [].forEach.call(cvs, function (c, i) {
        var d = Math.min(2, window.devicePixelRatio || 1);
        c.width = Math.round(c.clientWidth * d); c.height = Math.round(c.clientWidth * d * 15 / w.length);
        stitch(c, grid, { x: getComputedStyle(c).color });
      });
    }
    btn.addEventListener("click", function () { if (a.paused) a.play().catch(state); else a.pause(); });
    ["play", "pause", "ended"].forEach(function (e) { a.addEventListener(e, state); });
    a.addEventListener("error", function () { box.replaceWith(a); });   // back to the browser's own player and its message
    bar.addEventListener("input", function () { a.currentTime = Number(bar.value); show(); });
    a.replaceWith(box);
    addEventListener("resize", sew);
    sew(); show(); state();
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
    new IntersectionObserver(function (es, io) {   // fetched as the map comes near, so a click swaps at once
      if (!es.some(function (e) { return e.isIntersecting; })) return;
      io.disconnect();
      stops.forEach(function (s) { new Image().src = s.getAttribute("data-img"); });
    }, { rootMargin: "800px" }).observe(box);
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
    // The game's own rules: a window is a hole into his world, he stands on what shows in it, the front window wins.
    // Ground in each picture: left, right and height as parts of the picture. A window's top edge holds him too.
    var GROUND = {
      now: [[0, 1, 0], [0, 1, 0.847, "home"]],
      past: [[0, 1, 0], [0, 1, 0.962, "home"]],
      night: [[0, 1, 0], [0, 1, 0.891], [0.063, 0.365, 0.703], [0.467, 0.768, 0.502], [0.804, 1, 0.332, "door"]]   // a missed stair lands on the street
    };
    var wins = [].map.call(area.querySelectorAll(".dwin"), function (w) {
      return { el: w, ground: GROUND[w.className.match(/dwin-(\w+)/)[1]] };
    });
    var was = {};   // where each ground was last frame: a window carries him
    var boy = new Image(), door = new Image();
    boy.src = base + "assets/boy.webp?v=b8b7b86f";
    door.src = base + "assets/door.webp?v=d80e1903";
    var BW = 14, G = 0.55;
    var keys = { l: false, r: false, jump: false }, b, won;

    function reset() {
      b = { x: 0, y: 1e4, vy: 0, on: null, step: 0, face: 1, show: 0 };   // outside: the next step brings him home
      won = false;
      card.hidden = true;
    }
    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(area.clientWidth * dpr);
      cv.height = Math.round(area.clientHeight * dpr);
    }
    function step(k, t) {
      var a = area.getBoundingClientRect(), W = area.clientWidth, H = area.clientHeight, grounds = [], open = [];
      var tall = wins[0].el.offsetWidth * 0.15;   // his height in these pictures: his jump and stride go by it, so no jump clears a window
      var foot = tall * 0.18;   // either foot on a ledge holds him
      wins.forEach(function (w, n) {
        if (w.el.classList.contains("gone")) return;   // close a window and its ground is gone
        var r = w.el.getBoundingClientRect(), x = r.left - a.left, y = r.top - a.top;
        open.push({ x0: x, x1: x + r.width, y0: y, y1: y + r.height, z: Number(getComputedStyle(w.el).zIndex) });
        w.ground.forEach(function (g, i) {
          var p = { id: n + "." + i, is: g[3], x0: x + g[0] * r.width, x1: x + g[1] * r.width, top: y + g[2] * r.height, z: open[open.length - 1].z };
          var o = was[p.id] || p;
          p.dx = p.x0 - o.x0;
          p.dy = p.top - o.top;
          was[p.id] = p;
          grounds.push(p);
        });
      });
      function shows(p, x) {   // no window in front hides this spot
        return x > p.x0 && x < p.x1 && !open.some(function (w) { return w.z > p.z && x > w.x0 && x < w.x1 && p.top >= w.y0 && p.top < w.y1; });
      }
      if (b.y > H + 60) {   // he fell out of the world: back on the ground of today's window, else the past's
        b.y = H + 61;
        b.vy = 0;
        b.show = 0;
        grounds.some(function (p) {
          if (p.is !== "home" || p.top > H) return false;
          for (var x = Math.max(p.x0, 0) + 24; x < Math.min(p.x1, W) - 12; x += 8) {
            if (shows(p, x)) { b.x = x - BW / 2; b.y = p.top; b.on = p.id; b.face = 1; return true; }
          }
        });
      }
      grounds.forEach(function (p) { if (p.id === b.on) { b.x += p.dx; b.y += p.dy; } });   // ride the window being dragged
      var dir = won ? 0 : (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
      b.x = clamp(b.x + dir * (1 + tall / 40) * k, 0, W - BW);
      if (dir) b.face = dir;
      b.step = dir ? b.step + k : 0;
      b.show = Math.min(1, b.show + 0.06 * k);
      if (keys.jump && b.on !== null && !won) b.vy = -Math.sqrt(2 * G * tall * 1.93);
      keys.jump = false;
      var feet = b.y, cx = b.x + BW / 2;
      b.vy = Math.min(b.vy + G * k, 14);
      b.y += b.vy * k;
      b.on = null;
      if (b.vy >= 0) {   // one-way ground: land on the highest his feet crossed (or that rose up under him, or is a small step up)
        var best = null;
        grounds.forEach(function (p) {
          if (feet <= Math.max(p.top, p.top - p.dy) + tall / 8 && b.y >= p.top && (shows(p, cx - foot) || shows(p, cx + foot)) && (!best || p.top < best.top)) best = p;
        });
        if (best) { b.y = best.top; b.vy = 0; b.on = best.id; }
      }
      var man = Math.max(30, tall), sill = grounds.filter(function (p) { return p.is === "door"; })[0], d = null;
      if (sill && shows(sill, (sill.x0 + sill.x1) / 2)) d = { x: (sill.x0 + sill.x1) / 2, y: sill.top, h: man * 1.3 };
      if (d && !won && Math.abs(cx - d.x) < d.h * 0.25 && b.y > d.y - d.h && b.y <= d.y + 1) win();
      draw(W, H, man, d, t);
    }
    function draw(W, H, man, d, t) {
      c2.setTransform(dpr, 0, 0, dpr, 0, 0);
      c2.clearRect(0, 0, W, H);
      if (d) {   // the game's door on the highest stair, its ring breathing
        c2.strokeStyle = "rgba(255,138,112," + (motion ? 0.45 + 0.25 * Math.sin(t / 420) : 0.5) + ")";
        c2.lineWidth = 1.5;
        c2.beginPath();
        c2.arc(d.x, d.y - d.h * 0.48, d.h * (motion ? 0.6 + 0.04 * Math.sin(t / 420) : 0.6), 0, Math.PI * 2);
        c2.stroke();
        if (door.naturalWidth) c2.drawImage(door, d.x - d.h * 0.367, d.y - d.h + 1, d.h * 0.735, d.h);
      }
      var cell = b.on === null ? 13 : b.step ? Math.floor(b.step * 0.3) % 12 : 12;   // assets/boy.webp: 12 running, 1 standing, 1 in the air
      if (!boy.naturalWidth) return;
      var s = man / 0.8;   // he fills four fifths of a cell
      c2.save();
      c2.globalAlpha = b.show;
      c2.translate(b.x + BW / 2, b.y);
      c2.scale(b.face, 1);
      c2.drawImage(boy, cell * 96, 0, 96, 96, -s / 2, -s * 0.975, s, s);
      c2.restore();
    }
    function tick(t) {
      raf = 0;
      var k = last ? clamp((t - last) / 16.67, 0, 2) : 1;
      last = t;
      step(k, t);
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
      liveCity(cv).then(function (c) {
        city = c; set(); cv.setAttribute("aria-hidden", "true"); box.insertBefore(cv, lamp); requestAnimationFrame(frame);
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
  desk();
  erase();
  walk();
  lens();
  tatreez();
  voice();
  road();
  relight();
  countries();
  menu();
  run();
})();
