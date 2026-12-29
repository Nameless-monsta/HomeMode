/* HomeMode Web: the two-screen first-run welcome (after Setup.swift), the live camera view
   (LiveCamera.swift), and the faces' own timers from Settings → Faces (AppModel autoCycleTick, photoMinutes).
   Flags: ?setup=1 (&setuppage=0–1, &setupdemo=still|light|swipe|door|home, &setupflavour=addon|hosted)   ?camera=<entity_id>|1
   Plain ES5 for old Safari. */
(function () {
  "use strict";
  var RW = window.RW, App = RW.App, Home = RW.Home, px = RW.px, icon = RW.icon, esc = RW.esc;

  function div(cls, html) { return RW.el("div", cls, html); }
  function f(sz) { return "font-size:" + px(sz) + ";"; }
  function harnessRun() { var p = RW.params; return !!(p.screen || p.settings || p.home || p.detail || p.cc || p.edit || p.pick || p.dim || p.add || p.swipe || p.bench || p.assistant || p.camera || p.face); }
  /* ================= faces change by themselves (Settings → Faces) ================= */
  (function () {
    var lastCycle = Date.now(), lastPhoto = Date.now(), lastTouch = 0, stage = document.getElementById("stage");
    function touched() { lastTouch = Date.now(); }
    stage.addEventListener("touchstart", touched, true); stage.addEventListener("mousedown", touched, true);
    setInterval(function () {
      var now = Date.now();
      if (RW.load("autoCycle", false) && App.faces.length > 1 && !App.layers.length && !App.editingNow && !(App.face() && App.face().editing) && now - lastTouch > 30000 &&
          now - lastCycle > RW.load("cycleMinutes", 10) * 60000) {
        lastCycle = now; App.goTo((App.index + 1) % App.faces.length);
      }
      if (now - lastPhoto > RW.load("photoMinutes", 5) * 60000 && !document.hidden) {
        lastPhoto = now; RW.photoIndex = (RW.photoIndex || 0) + 1;
        for (var k in App.faceObjs) { var fo = App.faceObjs[k]; if (fo.refreshKinds && !fo.editing) fo.refreshKinds(["photo", "rotate"]); }
      }
    }, 15000);
  })();

  /* ================= Setup: the first-run welcome =================
     Two screens, then the sample home (owner: "the intro thing is way too long. And it needs to like actually show what it does
     and how to set it up"). Screen 1 shows HomeMode working: a scaled copy of the real faces, the real live camera view and the real
     Home Screen sheet, looping light on → swipe → doorbell → Home Screen (transform and opacity only; a still frame in classic mode
     and with Reduce Motion). Screen 2 is the numbered steps of the flavour that ships (STEPS below). Skip, top right, always closes.
     Native's longer SetupView (Find Your Home, Hey HomeMode, Faces, Stand and Sleep, Music, Done) is no longer the first run. Shown once per browser; never in a ?demo=1 or harness run unless ?setup=1. */
  // brand kit v2 "Mist Blue": Mist Blue welcome, Cloud White steps, Fog Gray cards, Deep Slate ink and buttons
  var SU = { page: "#F7F9FA", card: "#E3E9ED", ink: "#2D4051", grey: "rgb(94,110,124)", mist: "#CEDDE6", pages: 2 };
  /** The wordmark (900 × 298) at a width, with the brand's clear space (half the tablet body's height) on every side. */
  RW.brandWordmark = function (w, tone) {
    var h = w * 160 / 900, clear = h * 0.2;
    return '<img class="rw-wordmark" alt="HomeMode" src="img/brand/wordmark-' + (tone || (RW.Appearance && RW.Appearance.dark() ? "white" : "slate")) + '.png?v=100" style="width:' + px(w) + ';height:' + px(h) + ';margin:' + px(clear) + ' auto">';
  };

  /* How to set it up, one list per flavour. "addon" ships today (the Home Assistant add-on with a license key); "hosted" is the
     coming web app ("Option 2"). Pick with SETUP_FLAVOUR, or RW.hosted = true, or ?setupflavour=hosted to preview.
     A step: [symbol, title, detail, doneWithARealHome]. With a real home connected the done steps show a check. */
  var SETUP_FLAVOUR = "addon";
  var STEPS = {
    addon: {
      title: window.RW.tr("How to Set It Up"),
      steps: [
        ["house.fill", window.RW.tr("Try the sample home"), window.RW.tr("Made-up rooms, lights and cameras to tap around."), true],
        ["cart.fill", window.RW.tr("Buy HomeMode"), window.RW.tr("One key covers one household with up to three installs."), true],
        ["key.fill", window.RW.tr("Paste your key"), window.RW.tr("In HomeMode, swipe up, tap Settings, then HomeMode License."), true],
        ["checkmark.circle.fill", window.RW.tr("Your home appears"), window.RW.tr("HomeMode shows your own rooms, lights and cameras."), false]
      ],
      primary: window.RW.tr("Try the Sample Home"), primaryHome: window.RW.tr("Show My Home"), secondary: window.RW.tr("I Have a Key")
    },
    hosted: {
      title: window.RW.tr("How to Set It Up"),
      steps: [
        ["safari.fill", window.RW.tr("Open the HomeMode site"), window.RW.tr("In Safari on the iPad."), true],
        ["square.and.arrow.up", window.RW.tr("Add to Home Screen"), window.RW.tr("Share → Add to Home Screen. It opens full screen."), true],
        ["house.fill", window.RW.tr("Try it"), window.RW.tr("The sample home works right away."), true],
        ["cart.fill", window.RW.tr("Buy HomeMode"), window.RW.tr("One key covers one household with up to three installs."), true],
        ["link", window.RW.tr("Connect Home Assistant"), window.RW.tr("Sign in to it. The HomeMode bridge only if it can't be reached."), false]
      ],
      primary: window.RW.tr("Try the Sample Home"), primaryHome: window.RW.tr("Show My Home"), secondary: window.RW.tr("I Have a Key")
    }
  };
  function flavourName() { var p = RW.params.setupflavour; return STEPS[p] ? p : RW.hosted ? "hosted" : SETUP_FLAVOUR; }
  function realHome() { return !!(Home.ha && !Home.ha.fake && Home.connected); }

  /* ---------- screen 1's demo: a small copy of the real UI ----------
     The copies are made once when Setup opens (cloneNode of the built face pages and of the Home Screen sheet; the live camera
     view is drawn with lcChrome, the same code as the real one), inside one box at the stage's full size scaled down. The loop is a
     list of poses; each changes only transforms and opacities through CSS transitions, one timer at a time, stopped on close. */
  function demo(dw, dh) {
    var vw = RW.vw, vh = RW.vh, W = RW.W, H = RW.H, k = Math.min(dw / W, (dh || dw * H / W) / H), timers = [], copies = 0, d = { el: null, chips: [], frozen: false };
    // the page's shape is wider (or taller) than the iPad drawn: the copy box is the iPad's shape, the whole page shows (nothing
    // cut), centred on one wallpaper; the camera picture and the Home Screen's dimming fill all of it, so there are no bands
    var mw = vw * dw / (W * k), mh = vh * (dh || H * k) / (H * k), cx = (mw - vw) / 2, cy = (mh - vh) / 2;
    var mini = d.el = div("su-mini"); mini.style.width = mw + "px"; mini.style.height = mh + "px";
    tf(mini, "scale(" + k.toFixed(4) + ")");
    var strip = div("su-strip su-t"); mini.appendChild(strip);
    strip.style.left = cx + "px"; strip.style.top = cy + "px"; strip.style.width = vw + "px"; strip.style.height = vh + "px";
    // the faces: the one on show and the next one
    // the face on show, unless it has no light that is off: then the first Home face that has one (three faces built at most)
    var n = App.faces.length, ia = App.index, ib, pages = [], lt = null, tries = 0, j, i2, kind;
    for (j = 0; j < n && tries < 3; j++) {
      i2 = (App.index + j) % n; kind = RW.faceKind ? RW.faceKind(App.faces[i2]) : App.faces[i2];
      if (j > 0 && !/^home/i.test(String(kind))) continue;
      tries++; App.ensureFace(i2);
      if ((lt = offLight(i2))) { ia = i2; break; }
    }
    // the face it swipes to: the next one drawn with HTML (a face drawn on a canvas, like Flow, copies blank)
    ib = (ia + 1) % Math.max(1, n);
    // when the iPad drawn is a different shape from the page, a tile face first: it sits on the screen's wallpaper, with no bands
    var tileFace = -1;
    if (cx || cy) for (j = 1; j < n && tileFace < 0; j++) { i2 = (ia + j) % n; if (/^home/i.test(String(RW.faceKind ? RW.faceKind(App.faces[i2]) : App.faces[i2]))) { App.ensureFace(i2); if (App.pages[i2] && !App.pages[i2].querySelector("canvas")) tileFace = i2; } }
    if (tileFace >= 0) ib = tileFace;
    for (j = 1, tries = 0; tileFace < 0 && j < n && tries < 3; j++) {
      i2 = (ia + j) % n; tries++; App.ensureFace(i2);
      if (App.pages[i2] && !App.pages[i2].querySelector("canvas")) { ib = i2; break; }
    }
    [ia, ib].forEach(function (i, slot) {
      App.ensureFace(i);
      var src = App.pages[i], pg = src ? copy(src) : div("page");
      pg.style.left = slot * vw + "px"; pg.style.borderRadius = ""; strip.appendChild(pg); pages.push(pg);
      // a face's own full-page background (Analog's colour, a full-bleed photo) stretches over the bands above and below
      if (src && (cx || cy)) for (var q = 0; q < src.children.length && q < pg.children.length; q++) {
        var sc = src.children[q], st2 = window.getComputedStyle ? getComputedStyle(sc) : sc.style;
        var full = function (v, all) { return v === "100%" || parseFloat(v) >= all - 2; };
        if (full(st2.width, vw) && full(st2.height, vh) && !sc.querySelector(".tile")) {
          var cs = pg.children[q].style; cs.top = -cy + "px"; cs.height = mh + "px"; cs.left = -cx + "px"; cs.width = mw + "px";
        }
      }
    });
    /** A copy of real UI with its own ids (an icon's gradients point at its own defs, not at a hidden original's). */
    function copy(src) {
      var pre = "su" + (++copies) + "-", w = document.createElement("div");
      w.innerHTML = src.outerHTML.replace(/\bid="([^"]+)"/g, 'id="' + pre + '$1"').replace(/url\((['"]?)#([^)'"]+)\1\)/g, "url(#" + pre + "$2)").replace(/href="#([^"]+)"/g, 'href="#' + pre + '$1"');
      var c = w.firstChild, from = src.querySelectorAll("canvas"), to = c.querySelectorAll("canvas"), q;
      for (q = 0; q < from.length && q < to.length; q++) { try { to[q].getContext("2d").drawImage(from[q], 0, 0); } catch (e) {} }   // canvases copy blank
      c.style.webkitTransform = c.style.transform = ""; c.style.zIndex = ""; c.style.opacity = ""; c.style.display = ""; c.style.visibility = "visible";
      return c;
    }
    // a light that is off: its copy is the one that turns on
    function offLight(i) {
      var fo = App.faceObjs[App.faces[i]]; if (!fo || !fo.tiles || fo.modular) return null;
      for (var id in fo.tiles) {
        var t = fo.tiles[id], a = t.it && t.it.kind === "accessory" && RW.accOf ? RW.accOf(t.it) : null;
        if (a && a.kind === "light" && !a.isOn && a.reachable && t.el && t.y + t.h <= H) return t;
      }
      return null;
    }
    var lightSlot = lt ? 0 : -1, tile = null, tc = null, lit = null, color0 = "";
    if (lt) {
      var all = App.pages[ia].querySelectorAll(".tile"), at = Array.prototype.indexOf.call(all, lt.el);
      tile = at >= 0 ? pages[0].querySelectorAll(".tile")[at] : null;
      tc = tile && tile.querySelector(".tc");
      if (tc) {
        lit = div("su-lit su-t"); lit.style.borderRadius = tc.style.borderRadius; tc.insertBefore(lit, tc.firstChild);
        color0 = tc.style.color; tc.classList.add("su-t");
      } else lt = null;
    }
    // the doorbell rings: the live camera view, with the sample home's visitor
    var cam = div("lc su-cam su-t"), cams = Home.cameras || [], door = cams.filter(function (c) { return /door/i.test(c.id + " " + c.name); })[0];
    cam.innerHTML = '<div class="lc-pic">' + (RW.coverHTML && RW.demoDoorbellVisitor ? RW.coverHTML(RW.demoDoorbellVisitor()) : "") + '</div>';
    lcChrome(cam, door ? door.name : window.RW.tr("Front Door"), W, H, null);
    // the picture fills the whole mini screen; the buttons keep their places on the page-sized area in the middle
    if (cx || cy) { var kids = cam.children; for (var q = 0; q < kids.length; q++) if (!/(^|\s)lc-pic(\s|$)/.test(kids[q].className)) { kids[q].style.marginLeft = cx + "px"; kids[q].style.marginTop = cy + "px"; } }
    mini.appendChild(cam);
    // the Home Screen rises: a copy of the real sheet (drawn now if it never was), widgets included
    var hs = div("su-hs su-t"), hsDim = div("su-hsdim su-t"), HS = RW.HomeScreen;
    mini.appendChild(hsDim); mini.appendChild(hs);
    hs.style.left = cx + "px"; hs.style.top = cy + "px"; hs.style.width = vw + "px"; hs.style.height = vh + "px";
    if (HS && HS.build) {
      try {
        HS.build(); HS.draw();
        var was = HS.open_; HS.open_ = true; HS.refreshWidgets(); HS.open_ = was;
        var sh = copy(HS.sheet); sh.classList.remove("editing"); hs.appendChild(sh);
      } catch (e) { hs.innerHTML = ""; }
    }
    var finger = div("su-finger su-t"), fd = 64; finger.style.width = finger.style.height = px(fd); mini.appendChild(finger);

    /* the poses: each is a patch on the one before */
    var tx = lt ? lt.x + lt.w * 0.5 : W / 2, ty = lt ? lt.y + lt.h * 0.24 : H / 2, poses = [], chipNames = [];
    var base = { strip: 0, lit: 0, press: 0, cam: 0, hs: 0, fx: tx, fy: ty, fo: 0, fs: 1, fade: 0, chip: -1 };
    function chip(name) { chipNames.push(name); return chipNames.length - 1; }
    function add(ms, patch) { poses.push([ms, patch]); }
    function light() {
      var c = chip(window.RW.tr("Tap a light"));
      add(500, { chip: c, fx: tx, fy: ty, fo: 1, fs: 1.15 });
      add(450, { fs: 0.85, press: 1 });
      add(160, { lit: 1, press: 0, fs: 1 });
      add(450, { fo: 0 });
      add(700, {});
    }
    function swipe() {
      var c = chip(window.RW.tr("Swipe faces"));
      add(300, { chip: c, fx: W * 0.78, fy: H * 0.56, fo: 1, fs: 1 });
      add(380, { strip: n > 1 ? 1 : 0, fx: W * 0.22 });
      add(520, { fo: 0 });
      add(700, {});
    }
    if (lightSlot === 0) { light(); swipe(); } else { swipe(); if (lt) light(); }
    var cd = chip(window.RW.tr("See who's at the door"));
    add(300, { chip: cd, cam: 1 });
    add(2300, { cam: 0 });
    var ch = chip(window.RW.tr("Swipe up for apps"));
    add(500, { chip: ch, fx: W / 2, fy: H - 50, fo: 1, fs: 1 });
    add(320, { hs: 1, fy: H * 0.42 });
    add(480, { fo: 0 });
    add(1900, { hs: 0 });
    add(700, { fade: 1 });
    d.chipNames = chipNames; d.poses = poses;

    function poseAt(i) { var p = {}, k2; for (k2 in base) p[k2] = base[k2]; for (var j = 0; j <= i && j < poses.length; j++) for (k2 in poses[j][1]) p[k2] = poses[j][1][k2]; return p; }
    function apply(p, animate) {
      if (!animate) mini.classList.add("su-now");
      tf(strip, "translate3d(" + (p.strip ? -vw : 0) + "px,0,0)");
      if (lit) { lit.style.opacity = p.lit ? 1 : 0; tc.style.color = p.lit ? "rgba(0,0,0,.8)" : color0; tf(tc, p.press ? "scale(.95)" : ""); }
      cam.style.opacity = p.cam ? 1 : 0; tf(cam, p.cam ? "scale(1)" : "scale(.9)");
      tf(hs, "translate3d(0," + (p.hs ? 0 : vh + cy + 2) + "px,0)"); hsDim.style.opacity = p.hs ? 0.3 : 0;
      finger.style.opacity = p.fo; tf(finger, "translate3d(" + RW.n(p.fx - fd / 2).toFixed(1) + "px," + RW.n(p.fy - fd / 2).toFixed(1) + "px,0) scale(" + p.fs + ")");
      mini.style.opacity = p.fade ? 0 : 1;
      for (var i = 0; i < d.chips.length; i++) RW.toggleClass(d.chips[i], "on", i === p.chip);
      d.pose = p;
      if (!animate) { void mini.offsetWidth; mini.classList.remove("su-now"); }
    }
    /** The loop: one timer at a time; it waits while the page is hidden. */
    d.play = function () {
      d.stop(); d.frozen = false;
      var i = 0;
      apply(poseAt(-1), false);
      (function next() {
        if (i >= poses.length) { timers.push(setTimeout(function () { apply(poseAt(-1), false); timers.push(setTimeout(d.play, 60)); }, 360)); return; }
        timers.push(setTimeout(function () {
          if (document.hidden) { timers.push(setTimeout(next, 1000)); return; }
          d.step = i; apply(poseAt(i), true); i++; next();
        }, poses[i][0]));
      })();
    };
    d.stop = function () { while (timers.length) clearTimeout(timers.pop()); };
    /** A still frame: the light on (classic mode, Reduce Motion, ?setupdemo=still), or one named pose for screenshots. */
    d.still = function (name) {
      d.stop(); d.frozen = true;
      var want = { light: window.RW.tr("Tap a light"), swipe: window.RW.tr("Swipe faces"), door: window.RW.tr("See who's at the door"), home: window.RW.tr("Swipe up for apps") }[name], idx = -1, i;
      if (want) for (i = 0; i < poses.length; i++) if (poses[i][1].chip === chipNames.indexOf(want)) { idx = i; break; }
      if (want && idx >= 0) {
        // the pose where that part is fully on screen
        var p = poseAt(idx), j = idx;
        while (j + 1 < poses.length && !(name === "light" ? p.lit : name === "swipe" ? p.strip : name === "door" ? p.cam : p.hs)) p = poseAt(++j);
        if (name === "home" || name === "swipe") { p.fo = 0.9; }
        apply(p, false); return;
      }
      var s = poseAt(-1); s.lit = 1; apply(s, false);
    };
    return d;
  }
  function tf(el, v) { el.style.webkitTransform = el.style.transform = v; }

  RW.Setup = {
    layer: null,
    STEPS: STEPS,
    flavour: flavourName,
    open: function (o) {
      o = o || {};
      if (RW.Setup.layer) return RW.Setup.layer;
      var W = RW.W, H = RW.H, u = Math.min(W, H) / 1024, portrait = RW.portrait;
      var el = div("su"), pagesEl = div("su-pages"), chrome = div("su-chrome");
      el.appendChild(pagesEl); el.appendChild(chrome);
      var layer = RW.Setup.layer = { el: el, name: "setup", passThrough: false, reopened: !!o.reopened };
      var st = { step: RW.clamp(+(o.page || 0) || 0, 0, SU.pages - 1), cur: null, demo: null };

      function capsule(t, primary, act, x, y, w) {
        var c = div("su-cap" + (primary ? "" : " rim"), esc(t)); c.setAttribute("data-act", act); c.setAttribute("role", "button"); c.setAttribute("aria-label", t);
        RW.box(c, x, y, w, 76 * u); c.style.borderRadius = px(38 * u); c.style.fontSize = px(30 * u); c.style.lineHeight = px(76 * u);
        return c;
      }
      function fitSize(s, size, width, weight, lines) { var w = RW.tw(s, size, weight); return w <= width * lines ? size : Math.max(size * 0.7, size * width * lines / w); }

      /* ---------- screen 1: what it does ---------- */
      function whatItDoes(pg) {
        pg.classList.add("su-welcome");
        // a real iPad's shape: at most 1.43 : 1 (the 11-inch; older iPads are 4:3), even when Safari's bars make the page wider.
        // The copy keeps the page's own shape, centred, on one wallpaper that fills the screen (see demo()).
        var head = window.RW.tr("Your home, on an old iPad."), RA = Math.min(1.43, Math.max(W, H) / Math.min(W, H)), bez, dw, dh, dx, dy, tx, ty, tw, hs, capX, capY, capW, align;
        if (!portrait) {
          dw = Math.min(W * 0.5, 780 * u); dh = dw / RA; bez = dw * 0.034;
          dx = W - 80 * u - dw - 2 * bez; dy = (H - (dh + 2 * bez + 74 * u)) / 2 + 12 * u;
          tx = 90 * u; tw = dx - tx - 70 * u; ty = dy; align = "left";
          hs = fitSize(head, Math.min(68 * u, tw / 6.2), tw, 700, 3);
          capW = Math.min(tw, 380 * u); capX = tx; capY = dy + dh + 2 * bez - 76 * u;
        } else {
          dh = H * 0.45; dw = dh / RA; bez = dw * 0.045;
          dx = (W - dw - 2 * bez) / 2; dy = H * 0.265;
          tx = 70 * u; tw = W - 140 * u; ty = H * 0.085; align = "center";
          hs = fitSize(head, 62 * u, tw, 700, 1);
          capW = W * 0.6; capX = (W - capW) / 2; capY = H - 150 * u;
        }
        var text = div("su-hello su-" + align); RW.box(text, tx, ty, tw);
        text.innerHTML = RW.brandWordmark(portrait ? 250 * u : Math.min(tw * 0.62, 280 * u)) +
          '<div class="su-head" style="' + f(hs) + 'line-height:1.12;margin-top:' + px((portrait ? 26 : 44) * u) + '">' + esc(head) + '</div>';
        pg.appendChild(text);
        var dev = div("su-dev"); RW.box(dev, dx, dy, dw + 2 * bez, dh + 2 * bez); dev.style.borderRadius = px(Math.min(dw, dh) * 0.085 + bez);
        var scr = div("su-scr"); RW.box(scr, bez, bez, dw, dh); scr.style.borderRadius = px(Math.min(dw, dh) * 0.06);
        if (RW.Wall && RW.wallpaper) RW.Wall.get(RW.wallpaper(), function (c) { scr.style.backgroundImage = RW.cssURL ? RW.cssURL(c.normal) : "url(" + c.normal + ")"; });
        dev.appendChild(scr); pg.appendChild(dev);
        var dm = st.demo = demo(dw, dh); scr.appendChild(dm.el);
        var chips = div("su-chips" + (portrait ? " wrap" : "")); if (portrait) RW.box(chips, 40 * u, dy + dh + 2 * bez + 16 * u, W - 80 * u); else RW.box(chips, dx - 40 * u, dy + dh + 2 * bez + 22 * u, dw + 2 * bez + 80 * u);
        var cf = 21 * u, cw2 = 0; dm.chipNames.forEach(function (c) { cw2 += RW.tw(c, cf, 600) + 46 * u; });
        if (!portrait && cw2 > dw + 2 * bez + 80 * u) cf = Math.max(15 * u, cf * (dw + 2 * bez + 80 * u - dm.chipNames.length * 46 * u) / (cw2 - dm.chipNames.length * 46 * u));
        chips.innerHTML = dm.chipNames.map(function (c) { return '<span class="su-chip" style="' + f(cf) + 'padding:' + px(8 * u) + ' ' + px(18 * u) + ';margin:' + px(5 * u) + ' ' + px(5 * u) + ';border-radius:' + px(20 * u) + '">' + esc(c) + '</span>'; }).join("");
        pg.appendChild(chips);
        dm.chips = chips.querySelectorAll(".su-chip");
        pg.appendChild(capsule(window.RW.tr("Continue"), true, "next", capX, capY, capW));
        var still = RW.params.setupdemo || (RW.classic || document.documentElement.classList.contains("reduce") ? "still" : "");
        if (still) dm.still(still); else dm.play();
      }

      /* ---------- screen 2: how to set it up ---------- */
      function howTo(pg) {
        var fl = STEPS[flavourName()], steps = fl.steps, real = realHome(), cur = -1, i, h = "";
        for (i = 0; i < steps.length; i++) if (!(real && steps[i][3])) { cur = i; break; }
        var title = div("su-title"); RW.box(title, 90 * u, portrait ? H * 0.1 : H * 0.12, W - 180 * u);
        title.innerHTML = '<div class="ell" style="' + f(portrait ? 64 * u : 72 * u) + 'line-height:1.2">' + esc(fl.title) + '</div>';
        pg.appendChild(title);
        function num(i2, done) {
          var d = 56 * u;
          return '<span class="su-num' + (done ? " done" : i2 === cur ? " cur" : "") + '" style="width:' + px(d) + ';height:' + px(d) + ';line-height:' + px(d) + ';border-radius:' + px(d / 2) + ';' + f(28 * u) + '">' +
            (done ? icon("checkmark", RW.n(26 * u)) : String(i2 + 1)) + '</span>';
        }
        function glyph(sym) { return '<span class="su-gl" style="width:' + px(52 * u) + ';height:' + px(52 * u) + ';border-radius:' + px(13 * u) + '">' + icon(sym, RW.n(30 * u)) + '</span>'; }
        var list = div("su-steps" + (portrait ? " col" : " row"));
        if (!portrait) {
          var x0 = 90 * u, gap = 44 * u, cw = (W - 2 * x0 - (steps.length - 1) * gap) / steps.length, y0 = H * 0.32;
          RW.box(list, x0, y0, W - 2 * x0);
          for (i = 0; i < steps.length; i++) {
            var s = steps[i], done = real && s[3];
            h += '<div class="su-step' + (i === cur ? " cur" : "") + '" data-step="' + i + '" style="width:' + px(cw) + ';min-height:' + px(290 * u) + ';margin-right:' + px(i < steps.length - 1 ? gap : 0) + ';padding:' + px(26 * u) + ' ' + px(24 * u) + ';border-radius:' + px(26 * u) + ';border-width:' + px(3 * u) + '">' +
              '<div class="su-sthead" style="height:' + px(56 * u) + ';margin-bottom:' + px(22 * u) + '">' + num(i, done) + '<span class="su-glr">' + glyph(s[0]) + '</span></div>' +
              '<div class="su-stt" style="' + f(29 * u) + '">' + esc(s[1]) + '</div><div class="su-std" style="' + f(22 * u) + 'margin-top:' + px(8 * u) + '">' + esc(s[2]) + '</div></div>';
            if (i < steps.length - 1) h += '<span class="su-arrow" style="left:' + px((i + 1) * cw + i * gap + gap / 2 - 11 * u) + ';top:' + px(26 * u + 28 * u - 11 * u) + '">' + icon("chevron.right", RW.n(22 * u)) + '</span>';
          }
        } else {
          var px0 = 70 * u;
          RW.box(list, px0, H * 0.22, W - 2 * px0);
          for (i = 0; i < steps.length; i++) {
            var s2 = steps[i], done2 = real && s2[3];
            h += '<div class="su-step' + (i === cur ? " cur" : "") + '" data-step="' + i + '" style="padding:' + px(22 * u) + ' ' + px(96 * u) + ' ' + px(22 * u) + ' ' + px(108 * u) + ';margin-bottom:' + px(18 * u) + ';border-radius:' + px(26 * u) + ';border-width:' + px(3 * u) + '">' +
              '<span class="su-numl" style="left:' + px(28 * u) + ';margin-top:' + px(-28 * u) + '">' + num(i, done2) + '</span><span class="su-glr" style="right:' + px(26 * u) + ';margin-top:' + px(-26 * u) + '">' + glyph(s2[0]) + '</span>' +
              '<div class="su-stt" style="' + f(31 * u) + '">' + esc(s2[1]) + '</div><div class="su-std" style="' + f(23 * u) + 'margin-top:' + px(4 * u) + '">' + esc(s2[2]) + '</div></div>';
          }
        }
        list.innerHTML = h; pg.appendChild(list);
        if (!portrait) layer.evenCards = function () {   // the cards in a row share the tallest one's height (one measure, once)
          var cs = list.querySelectorAll(".su-step"), hi = 0, j;
          for (j = 0; j < cs.length; j++) hi = Math.max(hi, cs[j].offsetHeight);
          for (j = 0; j < cs.length; j++) cs[j].style.height = hi + "px";
        };
        var p1 = real ? fl.primaryHome : fl.primary;
        if (!portrait) {
          var bw = Math.min(440 * u, (W - 180 * u - 24 * u) / 2), by = H * 0.77;
          pg.appendChild(capsule(p1, true, "try", W / 2 - 12 * u - bw, by, bw));
          pg.appendChild(capsule(fl.secondary, false, "key", W / 2 + 12 * u, by, bw));
        } else {
          var pw = W * 0.7, py = H - 150 * u - 94 * u;
          pg.appendChild(capsule(p1, true, "try", (W - pw) / 2, py, pw));
          pg.appendChild(capsule(fl.secondary, false, "key", (W - pw) / 2, py + 94 * u, pw));
        }
        // the one promise, in plain words (Settings → Privacy shows it live)
        var pv = div("su-privacy", window.RW.tr("Your home stays in your home. HomeMode talks to one outside address, for the license. See Settings \u2192 Privacy."));
        pv.style.fontSize = px(21 * u);
        RW.box(pv, 60 * u, portrait ? H - 62 * u : H * 0.77 + 76 * u + 26 * u, W - 120 * u);
        pg.appendChild(pv);
      }

      function drawChrome() {
        var dots = "";
        for (var i = 0; i < SU.pages; i++) dots += '<i style="width:' + px(10 * u) + ';height:' + px(10 * u) + ';margin:0 ' + px(6 * u) + ';opacity:' + (i === st.step ? 0.85 : 0.2) + '"></i>';
        chrome.innerHTML = '<div class="su-dots" style="top:' + px(78 * u - 5 * u) + ';height:' + px(10 * u) + '">' + dots + '</div>' +
          window.RW.tr('<div class="su-skip" data-act="skip" role="button" aria-label="Skip" style="right:') + px(36 * u) + ';top:' + px(78 * u - 28 * u) + ';height:' + px(56 * u) + ';line-height:' + px(56 * u) + ';padding:0 ' + px(26 * u) + ';border-radius:' + px(28 * u) + ';' + f(27 * u) + window.RW.tr('">Skip</div>');
        if (st.step > 0) {
          var b = RW.glassCircle("chevron.left", 76 * u, true, function () { go(st.step - 1); }, "su-back");
          RW.box(b, 48 * u, 40 * u); b.style.position = "absolute"; chrome.appendChild(b);
        }
      }
      /** A page change pushes from the trailing edge (back: the leading one), 0.4 s on the compositor. */
      function go(step, instant) {
        step = RW.clamp(step, 0, SU.pages - 1);
        var forward = step >= st.step, old = st.cur, pg = div("su-pg");
        if (st.demo) { st.demo.stop(); st.demo = null; }
        RW.box(pg, 0, 0, W, H); layer.evenCards = null; if (step === 0) whatItDoes(pg); else howTo(pg); pagesEl.appendChild(pg);
        if (layer.evenCards) layer.evenCards();
        st.step = step; st.cur = pg; drawChrome();
        if (!old || instant || document.documentElement.classList.contains("reduce")) { if (old && old.parentNode) old.parentNode.removeChild(old); return; }
        tf(pg, "translate3d(" + (forward ? 100 : -100) + "%,0,0)");
        void pg.offsetWidth;
        pg.classList.add("su-anim"); old.classList.add("su-anim");
        tf(pg, "translate3d(0,0,0)");
        tf(old, "translate3d(" + (forward ? -100 : 100) + "%,0,0)");
        setTimeout(function () { if (old.parentNode) old.parentNode.removeChild(old); pg.classList.remove("su-anim"); }, 430);
      }
      /** Closes Setup for good (this browser). how: "sample" (Skip, Try the Sample Home) or "key" (Settings → HomeMode License). */
      function finish(how) {
        if (layer.closing) return; layer.closing = true;
        RW.save("setupDone", true);
        if (st.demo) { st.demo.stop(); st.demo = null; }
        el.classList.add("su-out"); el.style.opacity = 0;
        setTimeout(function () { App.pop(layer); RW.Setup.layer = null; }, 320);
        var sl = layer.reopened && RW.Settings && RW.Settings.layer();
        if (how === "key") { if (RW.Settings) setTimeout(function () { RW.Settings.open("license"); }, sl ? 0 : 340); }
        else if (sl) setTimeout(function () { sl.close(); }, 330);
        layer.how = how;
      }
      el.addEventListener("click", function (e) {
        var t = e.target, a = t.closest ? t.closest("[data-act]") : null;
        if (!a) return;
        e.stopPropagation();
        var act = a.getAttribute("data-act");
        if (act === "next") go(st.step + 1);
        if (act === "skip" || act === "try") finish("sample");
        if (act === "key") finish("key");
      });
      layer.down = function () { return null; };
      layer.close = function () { finish("sample"); };
      layer.willClose = function () { if (st.demo) st.demo.stop(); };
      layer.relayout = function () { var s = st.step; if (st.demo) st.demo.stop(); App.pop(layer); RW.Setup.layer = null; RW.Setup.open({ page: s, reopened: layer.reopened }); };
      layer.go = go; layer.state = function () { return { step: st.step, demo: st.demo }; };
      App.push(layer);
      go(st.step, true);
      el.style.opacity = 0; void el.offsetWidth; el.classList.add("su-in"); el.style.opacity = 1;
      return layer;
    },
    /** First run: once per browser, never in a ?demo=1 or harness run (?setup=1 shows it). */
    maybe: function () {
      var p = RW.params;
      return; // Local HomeMode does not show the vendor activation walkthrough.
    }
  };

  /* ================= the live camera (LiveCameraView) =================
     Full screen: the picture (Home Assistant's MJPEG stream over the snapshot, through the add-on), the name and "Live"
     centred under a dark top gradient, a red close button, a yellow talk button and the glass camera grid. No clock. */
  /** The live view's chrome over its picture: the top gradient, the name and "Live", the red close, yellow talk and glass grid
      buttons (native's sizes: 15 % circles at 88 % H). acts: { symbol: onTap }; without it the buttons are only drawn (Setup's demo). */
  function lcChrome(el, name, W, H, acts) {
    var m = Math.min(W, H), d = m * 0.15, cy = H - m * 0.12, btns = {};
    var grad = div("lc-grad"); RW.box(grad, 0, 0, W, m * 0.2); el.appendChild(grad);
    var title = div("lc-title"); RW.box(title, 0, m * 0.103 - m * 0.043 * 0.97, W, m * 0.12);
    title.innerHTML = '<div class="ell" style="' + f(m * 0.043) + 'font-weight:600;line-height:1.193">' + esc(name) + '</div><div style="' + f(m * 0.031) + 'margin-top:' + px(m * 0.006) + window.RW.tr(';opacity:.68">Live</div>');
    el.appendChild(title);
    function round(sym, cls, x, gsz) {
      var b = div("lc-btn " + cls, icon(sym, RW.n(d * (gsz || 0.32))));
      RW.box(b, x, cy - d / 2, d, d);
      if (acts) { b.id = "live-" + sym; b.setAttribute("role","button"); b.tabIndex=0; b.setAttribute("aria-label",sym==="xmark"?"Close":sym==="mic.fill"?"Hold to talk":"Camera overview"); if(sym!=="mic.fill") b.onkeydown=function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();b.click();}}; if(acts[sym]) b.addEventListener("click", function (e) { e.stopPropagation(); acts[sym](); }); }
      el.appendChild(b); btns[sym] = b;
    }
    round("xmark", "red", m * 0.05); round("mic.fill", "yellow", W / 2 - d / 2); round("square.grid.2x2.fill", "glass", W - m * 0.04 - d, 0.29);
    return btns;
  }
  var ART = { "camera.front_doorbell": 0, "camera.backyard": 1, "camera.driveway": 2 };
  RW.LiveCamera = {
    layer: null,
    open: function (id) {
      var cams = Home.cameras || [], cam = id ? cams.filter(function (c) { return c.id === id; })[0] : cams[0];
      if (!cam || RW.LiveCamera.layer) return null;
      var W = RW.W, H = RW.H, fake = Home.ha && Home.ha.fake;
      var el = div("lc"), pic = div("lc-pic");
      el.appendChild(pic);
      // the sample home: the native app's own camera frames (js/demo-photos.js), else the generated art
      if (fake) pic.innerHTML = RW.coverHTML && RW.demoCamera ? RW.coverHTML(RW.demoCamera(cam.id)) : RW.art(ART[cam.id] != null ? ART[cam.id] : cams.indexOf(cam));
      var layer = RW.LiveCamera.layer = { el: el, name: "camera", passThrough: false, cam: cam, talking: false };
      var btns = lcChrome(el, cam.name, W, H, {
        "xmark": function () { layer.close(); },
        "square.grid.2x2.fill": function () {
          // A buyer may hide the camera face, or keep only a second instance of it.
          // Always open a camera overview instead of silently closing back to a tile.
          var i = -1;
          App.faces.some(function (id, n) { if ((RW.faceKind ? RW.faceKind(id) : id) === "homeCamera") { i = n; return true; } return false; });
          layer.close();
          setTimeout(function () {
            App.layers.slice().reverse().forEach(function (l) { if (l.close && (i >= 0 || l.name !== "homeApp")) l.close(); });
            if (i >= 0) App.goTo(i);
            else App.openScreen("homeApp", null);
          }, 320);
        }
      });
      var viewer = RW.cameraViewer(layer, pic, btns, fake);
      layer.close = function () {
        if (layer.closing) return; layer.closing = true; RW.LiveCamera.layer = null;
        viewer.close();
        el.style.opacity = 0;
        setTimeout(function () { App.pop(layer); }, 300);
      };
      layer.relayout = function () { var c = cam.id; layer.close(); setTimeout(function () { RW.LiveCamera.open(c); }, 320); };
      layer.down = function (p) {
        if (p.y > H - 70 || p.x < 36) { var s0 = p; return { claimed: false, move: function (q) { if (q.y - s0.y < -90 || q.x - s0.x > 140) { this.claimed = true; layer.close(); this.move = function () {}; } }, up: function () {}, cancel: function () {} }; }
        return null;
      };
      App.push(layer);
      el.style.opacity = 0; void el.offsetWidth; el.classList.add("lc-in"); el.style.opacity = 1;
      return layer;
    }
  };
  // the Home app's camera cells open it (pages.js draws them without ids: their order is Home.cameras')
  document.addEventListener("click", function (e) {
    var t = e.target, cell = t && t.closest && t.closest(".hp-cam"); if (!cell) return;
    var card = cell.closest(".card") || document, cells = card.querySelectorAll(".hp-cam"), i = Array.prototype.indexOf.call(cells, cell), cam = (Home.cameras || []).filter(function(c){return c.id===cell.getAttribute("data-camera-id");})[0] || (Home.cameras || [])[i];
    if (cam) { e.stopPropagation(); RW.LiveCamera.open(cam.id); }
  });

  /* ================= flags and first run ================= */
  RW.harnessHooks = RW.harnessHooks || [];
  RW.harnessHooks.push({ when: function (p) { return !!p.camera; }, run: function (p) { RW.LiveCamera.open(p.camera === "1" ? null : p.camera); } });
  /* On a first open the welcome waits for Home Assistant; until then a plain launch screen in the welcome's colours covers the
     faces, so no face flashes first (the owner: "it does the first clock page first and then goes to the setup"). */
  var cover = null;
  if (false) {
    var stg = document.getElementById("stage");
    if (stg) {
      cover = div("su-cover"); cover.innerHTML = RW.brandWordmark ? RW.brandWordmark(Math.min(RW.W, RW.H) * 0.3) : "";
      stg.appendChild(cover);
      setTimeout(function () { dropCover(); }, 8000);   // never stays
    }
  }
  function dropCover() { if (!cover) return; var c = cover; cover = null; c.style.opacity = 0; setTimeout(function () { if (c.parentNode) c.parentNode.removeChild(c); }, 350); }
  RW.Setup.dropCover = dropCover;
  (function first() {
    var tries = 0;
    (function wait() {
      if (!Home.connected && tries++ < 30) { setTimeout(wait, 150); return; }
      setTimeout(function () {
        RW.Setup.maybe();
        setTimeout(dropCover, RW.Setup.layer ? 350 : 0);   // under the welcome once it is in, or straight away if it isn't coming
      }, 700);
    })();
  })();
})();
