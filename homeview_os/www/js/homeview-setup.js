/* HomeMode initial setup: the animated Hello curtain and the floating iPadOS-style setup assistant.
   Sequence on a fresh display, or after Settings → Erase all settings: Hello curtain → setup assistant → Tutorial →
   the ambient face. The curtain is never shown on a refresh, an update or navigation: it comes only when the display
   profile has never been initialised (kept by the add-on, profile_store.py) or a reset asked for it.
   ES5, no dependencies except the vendored handwriting animation (vendor/apple-hello, MIT, loaded on demand). */
(function () {
  "use strict";
  var RW = window.RW;
  if (!RW || RW.SetupFlow) return;
  var App = RW.App;
  var PENDING = "homeview.setupPending", STEP = "homeview.setupStep";
  var S = RW.SetupFlow = { active: false, layer: null, step: 0 };
  function tr(s) { return RW.tr(s); }
  function esc(s) { return RW.esc(s); }
  function el(c, html) { return RW.el("div", c, html); }
  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function tf(e, v) { e.style.webkitTransform = e.style.transform = v; }
  function vmin(f) { return Math.round(Math.min(window.innerWidth || 1024, window.innerHeight || 768) * f); }
  function reduced() { return document.documentElement.classList.contains("reduce"); }
  function pending() { return ls(PENDING) === "1"; }

  /* ---------- ambient backgrounds: soft radial fields that drift on the compositor ---------- */
  /* each: [left %, top %, size (vmax), colour, strength, drift animation] */
  var HELLO_BG = [[6, -4, 80, "#ee4b3b", 1, "a"], [20, 24, 74, "#f2907a", .9, "b"], [-10, 40, 90, "#f1c757", .95, "c"], [36, 10, 96, "#f6f3ec", .96, "b"], [60, -24, 62, "#cde5f3", .9, "a"]];
  var PANEL_BG = [[-12, -16, 86, "#3d6fd6", 1, "a"], [48, -24, 92, "#5ac8e8", .9, "c"], [22, 38, 96, "#8f6fe6", .92, "b"], [-14, 52, 70, "#e9a85b", .7, "c"], [56, 44, 80, "#f4e5d0", .6, "a"]];
  function rgba(hex, a) { var n = parseInt(hex.slice(1), 16); return "rgba(" + (n >> 16) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + (Math.round(a * 100) / 100) + ")"; }
  function blobs(list) {
    return list.map(function (b) {
      return '<i class="hv-blob drift-' + b[5] + '" style="left:' + b[0] + '%;top:' + b[1] + '%;width:' + b[2] + 'vmax;height:' + b[2] + 'vmax;' +
        'background:radial-gradient(circle at 50% 50%,' + rgba(b[3], b[4]) + ' 0%,' + rgba(b[3], b[4] * .82) + ' 30%,' + rgba(b[3], 0) + ' 66%)"></i>';
    }).join("");
  }
  /* the panel's wallpaper turns a little with each step (one wallpaper, not six) */
  var STEP_HUE = [0, -14, 16, -30, 34, 8];

  /* ---------- illustrations: flat, soft-gradients, the vocabulary of iPadOS setup sheets ---------- */
  function defs(id, a, b) { return '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient></defs>'; }
  function art(inner, id, a, b) { return '<svg viewBox="0 0 320 200" role="img" aria-hidden="true" preserveAspectRatio="xMidYMid meet">' + defs(id, a, b) + inner + '</svg>'; }
  var ART = {
    welcome: function () {
      return art('<ellipse cx="160" cy="118" rx="118" ry="30" fill="rgba(60,90,160,.14)"/>' +
        '<rect x="62" y="28" width="196" height="140" rx="18" fill="#1d1d1f"/><rect x="70" y="36" width="180" height="124" rx="12" fill="url(#g-w)"/>' +
        '<text x="160" y="96" text-anchor="middle" font-family="-apple-system,Helvetica,Arial" font-size="40" font-weight="600" fill="#fff" letter-spacing="-1">9:41</text>' +
        '<text x="160" y="116" text-anchor="middle" font-family="-apple-system,Helvetica,Arial" font-size="11" font-weight="500" fill="rgba(255,255,255,.85)">Tuesday 29 December</text>' +
        '<rect x="86" y="130" width="52" height="22" rx="7" fill="rgba(255,255,255,.28)"/><rect x="144" y="130" width="52" height="22" rx="7" fill="rgba(255,255,255,.28)"/><rect x="202" y="130" width="52" height="22" rx="7" fill="rgba(255,255,255,.28)"/>' +
        '<circle cx="248" cy="46" r="22" fill="#fff" opacity=".95"/><path d="M239 46.5l6 6 12-13" fill="none" stroke="#34a853" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<rect x="132" y="170" width="56" height="10" rx="5" fill="#c9cbce"/>', "g-w", "#4f8df7", "#a86fe6");
    },
    language: function () {
      return art('<circle cx="160" cy="100" r="66" fill="url(#g-l)"/><g fill="none" stroke="rgba(255,255,255,.75)" stroke-width="3">' +
        '<ellipse cx="160" cy="100" rx="28" ry="66"/><ellipse cx="160" cy="100" rx="66" ry="24"/><path d="M160 34v132"/></g>' +
        '<path d="M118 62c14-8 30-6 40 4s10 22 26 24 24-14 42-10" fill="none" stroke="rgba(255,255,255,.9)" stroke-width="4" stroke-linecap="round"/>', "g-l", "#3aa0f5", "#6d6df0");
    },
    profile: function () {
      return art('<circle cx="160" cy="100" r="66" fill="url(#g-p)"/><circle cx="160" cy="84" r="24" fill="#fff"/>' +
        '<path d="M112 150c4-26 24-40 48-40s44 14 48 40a66 66 0 0 1-96 0z" fill="#fff"/>', "g-p", "#5a9cf8", "#8b6cf2");
    },
    appearance: function () {
      return art('<circle cx="160" cy="100" r="66" fill="url(#g-a)"/><path d="M160 34a66 66 0 0 1 0 132z" fill="#1c1c1e"/>' +
        '<circle cx="138" cy="86" r="14" fill="#ffd60a"/><g stroke="#ffd60a" stroke-width="4" stroke-linecap="round"><path d="M138 62v6M138 104v6M114 86h6M156 86h6M121 69l4 4M151 99l4 4M155 69l-4 4M125 99l-4 4"/></g>' +
        '<path d="M196 76a22 22 0 1 0 14 38a26 26 0 0 1-14-38z" fill="#f2f2f7"/>', "g-a", "#f2f2f7", "#e5e5ea");
    },
    room: function () {
      return art('<path d="M160 44l92 70h-18v58a8 8 0 0 1-8 8H94a8 8 0 0 1-8-8v-58H68z" fill="url(#g-r)"/>' +
        '<rect x="128" y="118" width="64" height="44" rx="6" fill="#fff" opacity=".92"/><rect x="134" y="124" width="52" height="32" rx="3" fill="#2c6fe3"/>' +
        '<text x="160" y="145" text-anchor="middle" font-family="-apple-system,Helvetica,Arial" font-size="13" font-weight="600" fill="#fff">9:41</text>' +
        '<circle cx="160" cy="34" r="14" fill="#ff9f0a"/><path d="M160 26a8 8 0 0 1 8 8c0 6-8 14-8 14s-8-8-8-14a8 8 0 0 1 8-8z" fill="#fff"/>', "g-r", "#4fa3f5", "#3dd6b5");
    },
    done: function () {
      return art('<circle cx="160" cy="100" r="66" fill="url(#g-d)"/><path d="M128 102l22 22 44-48" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<circle cx="70" cy="58" r="5" fill="#ffd60a"/><circle cx="252" cy="140" r="4" fill="#ff9f0a"/><circle cx="240" cy="48" r="6" fill="#5ac8fa"/>', "g-d", "#4cd964", "#2bb4a8");
    }
  };

  /* ---------- the Hello curtain ---------- */
  function loadHello(cb) {
    var fired = false; function go() { if (fired) return; fired = true; cb(); }
    if (window.AppleHello) { go(); return; }
    var s = document.createElement("script");
    s.src = "vendor/apple-hello/apple-hello.js"; s.async = true; s.onload = go; s.onerror = go;
    document.head.appendChild(s);
    setTimeout(go, 4000);   // offline or blocked: the cursive word stands in
  }
  function curtain(root, done) {
    var page = el("hv-hello"), word = el("hv-hello-word"), hint = el("hv-hello-hint");
    page.setAttribute("role", "button"); page.setAttribute("tabindex", "0"); page.setAttribute("aria-label", tr("Swipe up to start"));
    page.innerHTML = blobs(HELLO_BG) + '<div class="hv-hello-glow"></div>';
    word.innerHTML = '<span class="hv-hello-fallback">hello</span>';
    page.appendChild(word);
    hint.innerHTML = '<div class="hv-hello-gesture" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none"><path d="M6 21L16 11L26 21" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></div><span>' + esc(tr("Swipe up to start")) + '</span>';
    page.appendChild(hint);
    root.appendChild(page);
    var audio = null, played = false, gone = false, inst = null;
    /* the welcome chime (an original HomeMode recording) plays when the browser allows it, else at the first touch */
    function chime() {
      if (played || gone) return;
      try {
        if (!audio) { audio = new Audio(); audio.src = "sound/hello-welcome.wav"; audio.volume = .7; }
        var p = audio.play();
        if (p && p.then) p.then(function () { played = true; }, function () { played = false; }); else played = true;
      } catch (e) { played = false; }
    }
    function draw() {
      if (gone) return;
      var h = vmin(.135);
      if (window.AppleHello && window.AppleHello.create) {
        try {
          inst = window.AppleHello.create(word, { color: "#ffffff", strokeWidth: 15, height: h, autoStart: false });
          var fb = word.querySelector(".hv-hello-fallback"); if (fb) fb.style.display = "none";
          inst.start();
        } catch (e) { inst = null; }
      }
      var svg = word.querySelector("svg"); if (svg) { svg.style.height = h + "px"; svg.style.width = "auto"; }
    }
    loadHello(draw);
    chime();
    page.addEventListener("pointerdown", chime);
    page.addEventListener("keydown", chime);
    /* the curtain follows the finger: up freely (with a soft limit), down only a little; released past a threshold it
       leaves, otherwise it springs back */
    var y = 0, dragging = false, pid = null, startY = 0, lastY = 0, lastT = 0, vel = 0;
    function set(v) { y = v; tf(page, "translate3d(0," + v + "px,0)"); hint.style.opacity = String(Math.max(0, 1 + v / 160)); }
    function down(e) {
      if (gone || dragging || (e.pointerType === "mouse" && e.button !== 0)) return;
      dragging = true; pid = e.pointerId; startY = lastY = e.clientY; lastT = Date.now(); vel = 0;
      page.classList.remove("spring", "leave"); page.classList.add("dragging");
      try { page.setPointerCapture(pid); } catch (err) {}
      e.preventDefault();
    }
    function move(e) {
      if (!dragging || e.pointerId !== pid) return;
      var now = Date.now(), cy = e.clientY, h = page.offsetHeight || window.innerHeight, dy = cy - startY;
      if (dy > 0) dy *= .18; else { var lim = -h * .9; if (dy < lim) dy = lim + (dy - lim) * .2; }
      if (now - lastT > 0) vel = (cy - lastY) / (now - lastT);
      lastY = cy; lastT = now; set(dy);
    }
    function up(e) {
      if (!dragging || e.pointerId !== pid) return;
      dragging = false; page.classList.remove("dragging");
      var h = page.offsetHeight || window.innerHeight, need = Math.max(80, h * .2);
      if (-y >= need || vel < -.6) release(); else { page.classList.add("spring"); set(0); }
    }
    page.addEventListener("pointerdown", down);
    page.addEventListener("pointermove", move);
    page.addEventListener("pointerup", up);
    page.addEventListener("pointercancel", up);
    /* keyboard and assistive technology: Enter, Space or an upward arrow is the swipe */
    page.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " " || e.key === "ArrowUp") { e.preventDefault(); release(); } });
    function release() {
      if (gone) return; gone = true;
      page.classList.remove("spring", "dragging"); page.classList.add("leave");
      tf(page, "translate3d(0," + (-(page.offsetHeight || window.innerHeight) - 60) + "px,0)");
      hint.style.opacity = "0";
      setTimeout(function () { if (page.parentNode) page.parentNode.removeChild(page); if (inst) inst.destroy(); done(); }, reduced() ? 0 : 620);
    }
    setTimeout(function () { try { page.focus(); } catch (e) {} }, 50);
  }

  /* ---------- the setup assistant ---------- */
  var PAGES = [
    { id: "welcome", title: "Welcome to HomeMode", body: "This display becomes an ambient part of your home: the time, your photos, what is happening in your rooms and your apps, all at a glance. A few choices and it is ready.", art: "welcome" },
    { id: "language", embed: "language", title: "Language and Region", body: "Choose your language and the first day of the week.", art: "language" },
    { id: "profile", embed: "profileEdit", title: "Display Profile", body: "Give this display a name and, if you like, a photo. They are kept in your Home Assistant and shared with its other authorised displays.", art: "profile" },
    { id: "appearance", embed: "appearance", title: "Appearance", body: "Choose a look, surface finish and accent colour. Your clock faces keep their own colours.", art: "appearance" },
    { id: "room", embed: "displayRoom", title: "Choose a Room", body: "Choose where you use this display.", art: "room" },
    { id: "done", title: "Setup Complete", body: "HomeMode is ready. A short tutorial shows how to switch faces, open your apps and reach Control Center.", art: "done", button: "Start Tutorial" }
  ];
  var STEP_IDS = { language: 1, profileEdit: 2, appearance: 3, displayRoom: 4 };

  function assistant(root) {
    var layer = S.layer = { el: root, name: "setupFlow", passThrough: false };
    var bg = el("hv-setup-bg"), panel = el("hv-setup-panel"), page = el("hv-setup-page"), cur = null, curStep = -1, host = null;
    bg.innerHTML = blobs(PANEL_BG);
    var back = document.createElement("button"); back.type = "button"; back.className = "hv-setup-circle hv-setup-back"; back.innerHTML = RW.icon("chevron.left", 20); back.setAttribute("aria-label", tr("Back"));
    var accWrap = el("hv-setup-access-wrap");
    var acc = document.createElement("button"); acc.type = "button"; acc.className = "hv-setup-circle hv-setup-access show"; acc.innerHTML = RW.icon("accessibility", 20); acc.setAttribute("aria-label", tr("Accessibility"));
    var menu = buildMenu();
    accWrap.appendChild(acc); accWrap.appendChild(menu);
    panel.appendChild(page); panel.appendChild(back); panel.appendChild(accWrap);
    root.appendChild(bg); root.appendChild(panel);
    App.push(layer);

    function go(n, animate) {
      n = Math.max(0, Math.min(PAGES.length - 1, n));
      var forward = n >= curStep, def = PAGES[n], old = cur;
      if (host && layer.willClose) { try { layer.willClose(); } catch (e) {} layer.willClose = null; }
      host = null;
      var slide = el("hv-setup-slide"), copy = el("hv-setup-copy"), foot = el("hv-setup-foot");
      var artEl = el("hv-setup-art", ART[def.art]());
      copy.innerHTML = '<h2>' + esc(tr(def.title)) + '</h2><p>' + esc(tr(def.body)) + '</p>';
      var next = document.createElement("button"); next.type = "button"; next.className = "hv-setup-next"; next.textContent = tr(def.button || "Continue");
      foot.appendChild(next);
      slide.appendChild(artEl); slide.appendChild(copy); slide.appendChild(foot);
      if (animate && !reduced()) { slide.className += forward ? " from-right" : " from-left"; }
      page.appendChild(slide);
      void slide.offsetWidth;
      if (def.embed) {
        slide.classList.add("hm-form", "hm-"+def.id);
        host = el("hv-setup-embed");
        copy.appendChild(host);
        if (RW.Settings && RW.Settings.embed) RW.Settings.embed(host, layer, def.embed);
        layer.down = null;
      }
      if (animate && !reduced()) {
        slide.classList.remove("from-right", "from-left"); slide.classList.add("in");
        if (old) { old.classList.add(forward ? "out-left" : "out-right"); setTimeout(function () { if (old.parentNode) old.parentNode.removeChild(old); }, 420); }
      } else if (old && old.parentNode) old.parentNode.removeChild(old);
      cur = slide; curStep = n; S.step = n;
      lsSet(STEP, String(n));
      back.classList.toggle("show", n > 0);
      bg.style.webkitFilter = bg.style.filter = "hue-rotate(" + STEP_HUE[n] + "deg)";
      panel.classList.add("show");
      slide.tabIndex = -1; try { slide.focus({ preventScroll: true }); } catch (e) {}   // keyboard: Enter continues, Escape goes back
    }
    function next() {
      if (curStep >= PAGES.length - 1) { finish(); return; }
      go(curStep + 1, true);
    }
    function backStep() {
      var st = layer.settings;
      if (st && st.history && st.history.length && layer.back) { layer.back(); return; }   // a sub-page opened inside an embedded page
      if (curStep > 0) go(curStep - 1, true);
    }
    function buildMenu() {
      var m = el("hv-setup-menu hv-sf");
      m.innerHTML = '<h3>' + esc(tr("Text Size")) + '</h3><div class="hv-setup-seg" role="group" aria-label="' + esc(tr("Text Size")) + '">' +
        ["Default", "L", "XL", "XXL"].map(function (l, i) { return '<button type="button" data-hv-size="' + i + '" aria-pressed="' + (RW.load("textSize", 0) === i) + '">' + esc(tr(l === "Default" ? "Default" : ["L", "XL", "XXL"][i - 1])) + '</button>'; }).join("") + '</div>' +
        '<label><span>' + esc(tr("Reduce Motion")) + '</span><button type="button" class="st-sw hv-toggle' + (document.documentElement.classList.contains("reduce") ? " on" : "") + '" data-hv-motion role="switch" aria-checked="' + document.documentElement.classList.contains("reduce") + '"><span class="hv-toggle-track"><i></i></span></button></label>' +
        '<label><span>' + esc(tr("Appearance")) + '</span><button type="button" class="st-sw hv-toggle' + (RW.Appearance && RW.Appearance.dark() ? " on" : "") + '" data-hv-dark role="switch" aria-checked="' + (RW.Appearance && RW.Appearance.dark()) + '"><span class="hv-toggle-track"><i></i></span></button></label>';
      m.addEventListener("click", function (e) {
        var b = e.target.closest("[data-hv-size],[data-hv-motion],[data-hv-dark]"); if (!b) return;
        e.stopPropagation();
        if (b.hasAttribute("data-hv-size")) {
          var i = +b.getAttribute("data-hv-size");
          RW.save("textSize", i); applyTextSize(i);
          m.querySelectorAll("[data-hv-size]").forEach(function (x) { x.setAttribute("aria-pressed", String(+x.getAttribute("data-hv-size") === i)); });
        } else if (b.hasAttribute("data-hv-motion")) {
          var on = !document.documentElement.classList.contains("reduce");
          RW.toggleClass(document.documentElement, "reduce", on); RW.save("reduce", on);
          b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on));
        } else if (b.hasAttribute("data-hv-dark")) {
          var dark = !(RW.Appearance && RW.Appearance.dark());
          if (RW.Appearance && RW.Appearance.set) RW.Appearance.set(dark ? "dark" : "light");
          var sw = m.querySelector("[data-hv-dark]"); sw.classList.toggle("on", dark); sw.setAttribute("aria-checked", String(dark));
        }
      });
      return m;
    }
    function applyTextSize(i) {
      var v = ["1", "1.12", "1.25", "1.5"][i] || "1";
      document.documentElement.style.setProperty("--hv-type", v);
      if (RW.SystemSettings && RW.SystemSettings.applyTextSize) RW.SystemSettings.applyTextSize(i);
    }
    acc.addEventListener("click", function (e) { e.stopPropagation(); menu.classList.toggle("show"); });
    root.addEventListener("click", function (e) { if (menu.classList.contains("show") && !e.target.closest(".hv-setup-menu, .hv-setup-access")) menu.classList.remove("show"); });
    back.addEventListener("click", function (e) { e.stopPropagation(); backStep(); });
    panel.addEventListener("click", function (e) { if (e.target.closest(".hv-setup-next")) { e.stopPropagation(); next(); } });
    root.addEventListener("keydown", function (e) {
      var inEmbed = e.target && e.target.closest && e.target.closest(".hv-setup-embed");
      if (e.key === "Escape") { if (menu.classList.contains("show")) { menu.classList.remove("show"); e.preventDefault(); } else if (!inEmbed && curStep > 0) { backStep(); e.preventDefault(); } }
      else if (e.key === "Enter" && !inEmbed && !(e.target && /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(e.target.tagName))) { e.preventDefault(); next(); }
    });
    /* Only the last page ends setup; anything else that closes the surface leaves it to reopen at the next launch. */
    layer.close = teardown;
    layer.relayout = function () { var n = curStep; teardown(); S.open(n); };
    function teardown() {
      if (layer.closing) return; layer.closing = true;
      if (layer.willClose) { try { layer.willClose(); } catch (e) {} }
      if (root.parentNode) root.parentNode.removeChild(root);
      App.pop(layer); S.layer = null; S.active = false;
    }
    /** Ends setup: the profile is marked initialised (one write), the reset flag clears, the Tutorial opens. */
    function finish() {
      lsSet(STEP, null);
      var p = RW.Profile ? RW.Profile.get() : null, name = p && p.name && p.name.trim() ? p.name.trim().slice(0, 40) : "Home display";
      var after = function () {
        lsSet(PENDING, null);
        teardown();
        if (RW.Tutorial && RW.Tutorial.open) setTimeout(function () { RW.Tutorial.open(); }, reduced() ? 0 : 380);
      };
      if (RW.Profile && RW.Profile.save) RW.Profile.save({ name: name }).then(after, after); else after();
    }
    return { go: go };
  }

  /* ---------- entry points ---------- */
  /** Called once at launch, after the profile was fetched. Shows the curtain and assistant only on a first run or a reset. */
    /* The add-on keeps one flag: a display whose profile has never been written is new (profile_store.py); a
       display upgraded from an earlier version already has a profile, so it never sees the curtain again. */
    S.check = function () {
      if (S.layer) return;
      var fresh = function (p) { return pending() || !(p && p.initialized); };
    if (!RW.Profile || !RW.Profile.refresh) { if (pending()) S.start(); return; }
    RW.Profile.refresh().then(function (p) { if (fresh(p)) S.start(); }, function () { if (pending()) S.start(); });
  };
  /** The curtain, then the assistant from its first page. */
  S.start = function () {
    if (S.layer) return;
    S.active = true;
    var a = assistant(el("hv-setup hv-sf")), saved = +ls(STEP);
    if (saved > 0 && saved < PAGES.length) a.go(saved, false);   // resumed after a reload (a language change reloads the page)
    else curtain(S.layer.el, function () { a.go(0, false); });
  };
  /** Reopens the assistant at a step (Settings, the preview harness): without the curtain. */
  S.open = function (step) {
    if (S.layer) return S.layer;
    S.active = true;
    var a = assistant(el("hv-setup hv-sf"));
    a.go(RW.clamp ? RW.clamp(+(step || 0), 0, PAGES.length - 1) : 0, false);
    return S.layer;
  };
  RW.harnessHooks = RW.harnessHooks || [];
  RW.harnessHooks.push({ when: function (p) { return p.setup != null; }, run: function (p) { S.open(p.setup); } });
})();
