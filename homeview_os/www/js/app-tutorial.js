/* HomeMode Tutorial: the gesture tour of the display. Full-screen black, one large illustration of the display
   running its real interface per page, a bold heading, a line of grey text, a pagination of one dash and dots, and a
   round check mark that closes it. No header, no Next or Previous. Opens by itself after setup and from Settings →
   Tutorial only; it is not an app in the drawer, the Add Apps gallery, the widgets or the faces. ES5. */
(function () {
  "use strict";
  var RW = window.RW, App = RW.App;
  if (!RW || RW.Tutorial) return;
  var T = RW.Tutorial = { layer: null, index: 0 };
  function tr(s) { return RW.tr(s); }
  function esc(s) { return RW.esc(s); }
  function el(c, html) { return RW.el("div", c, html); }
  function tf(e, v) { e.style.webkitTransform = e.style.transform = v; }
  function reduced() { return document.documentElement.classList.contains("reduce"); }
  /** Voice activation is only mentioned when Home Assistant's pipeline really has a wake word for this display. */
  function voice() { try { return !!(RW.Wake && RW.Wake.info && RW.Wake.info.wake && RW.Wake.info.name && RW.Wake.want && RW.Wake.want() && RW.Assist && RW.Assist.canMic && RW.Assist.canMic()); } catch (e) { return false; } }
  function pages() {
    return [
      { key: "faces", title: "Switch between ambient faces", body: "Swipe left and right to switch to a different face." },
      { key: "apps", title: "See your apps", body: "Swipe up from the bottom edge of the screen to see all apps." },
      { key: "cc", title: "Open Control Center", body: "Swipe down from the top right corner of the screen to adjust brightness, volume, and more." },
      { key: "assistant", title: "Ask your assistant", body: voice() ? "Say “Hey HomeMode”, or swipe down from the top edge of the screen, to start a conversation with your assistant." : "Swipe down from the top edge of the screen to start a conversation with your assistant." }
    ];
  }
  /* the round display: the display's own proportions, a silver rim on a dark bezel, a perforated silver base */
  function device(inner, extra) {
    return '<div class="tu-device"><div class="tu-bezel"><div class="tu-screen">' + inner + '</div></div><div class="tu-base"></div></div>' + (extra || "");
  }
  function arrow(dir) { return '<div class="tu-arrow tu-arrow-' + dir + '" aria-hidden="true"><i></i></div>'; }
  function facePreset(kind, prefs, tint) { return { kind: kind, key: "tutorial", label: "Tutorial", prefs: prefs || {}, tint: tint || {}, wall: null }; }

  /* ---------- the four illustrations, each drawn with HomeMode's own renderers ---------- */
  var cleanups = [];
  function stopPreviews() { cleanups.forEach(function (fn) { try { fn(); } catch (e) {} }); cleanups = []; }
  function preview(host, preset, fallback) {
    if (RW.FaceCatalog && RW.FaceCatalog.preview) {
      try {
        /* the face renders at RW.W × RW.H units (px() scales by RW.S): the host's size in units over that */
        var u = RW.S || 1, w = (host.offsetWidth || 100) / u, h = (host.offsetHeight || 100) / u;
        var scale = Math.min(w / (RW.W || w), h / (RW.H || h));
        cleanups.push(RW.FaceCatalog.preview(preset, scale, host));
        return;
      } catch (e) {}
    }
    host.innerHTML = fallback || "";
  }
  function drawFaces(screen) {
    var now = screen.querySelector(".tu-face-a"), next = screen.querySelector(".tu-face-b");
    preview(now, facePreset("clock", { digitalLayout: "stacked", digitalInfo: "dateWeather" }, {}), '<div class="tu-fallback tu-fb-clock">9:41</div>');
    preview(next, facePreset("analog", { analogStyle: 4, "dateComplication.analog": true }, {}), '<div class="tu-fallback tu-fb-indigo"></div>');
  }
  function drawApps(screen) {
    var ids = ["clock", "weather", "calendar", "reminders", "photos", "music", "tv", "soundscapes"], h = "";
    ids.forEach(function (id) { var a = RW.appIconArt ? RW.appIconArt(id, 64) : null; h += '<span class="tu-icon">' + (a || "") + '</span>'; });
    screen.innerHTML = '<div class="tu-wall"></div><div class="tu-grid">' + h + '</div><div class="tu-dock"><span class="tu-icon">' + (RW.appIconArt ? RW.appIconArt("safari", 64) || "" : "") + '</span><span class="tu-icon">' + (RW.appIconArt ? RW.appIconArt("homeApp", 64) || "" : "") + '</span></div>' + arrow("up");
  }
  function drawCC(screen) {
    var I = function (n) { return RW.icon(n, 18); };
    screen.innerHTML = '<div class="tu-cc">' +
      '<div class="tu-cc-media"><span class="tu-cc-art"></span><span class="tu-cc-title"></span><span class="tu-cc-transport">' + I("backward.fill") + I("pause.fill") + I("forward.fill") + '</span></div>' +
      '<div class="tu-cc-col tu-cc-bright"><span class="tu-cc-ic">' + I("sun.max.fill") + '</span><span class="tu-cc-fill"></span></div>' +
      '<div class="tu-cc-col tu-cc-vol"><span class="tu-cc-ic">' + I("speaker.wave.2.fill") + '</span><span class="tu-cc-fill"></span></div>' +
      '<div class="tu-cc-row">' + ["wifi", "bell.fill", "waveform", "circle.lefthalf.filled"].map(function (n, i) { return '<span class="tu-cc-tgl' + (i < 2 ? " on" : "") + '">' + I(n) + '</span>'; }).join("") + '</div>' +
      '</div>' + arrow("down-right");
  }
  function drawAssistant(screen) {
    preview(screen.querySelector(".tu-face-a"), facePreset("photos", { photoAlbum: "artwork", photoClockLarge: false, photoWidgets: [] }, {}), '<div class="tu-fallback tu-fb-warm"></div>');
    var orb = screen.querySelector(".tu-orb"); orb.innerHTML = '<span class="tu-wave"><i></i><i></i><i></i><i></i><i></i></span>';
  }
  var DRAW = { faces: drawFaces, apps: drawApps, cc: drawCC, assistant: drawAssistant };
  var SCREEN_HTML = {
    faces: function () { return device('<div class="tu-face tu-face-a"></div><div class="tu-face tu-face-b"></div>' + arrow("left")); },
    apps: function () { return device(""); },
    cc: function () { return device(""); },
    assistant: function () { return device('<div class="tu-face tu-face-a"></div><div class="tu-orb"></div>' + arrow("down")); }
  };

  /* ---------- the page ---------- */
  function tutorialPage(inner, layer) {
    var list = pages(), n = list.length;
    inner.classList.add("tu-root");
    var root = el("tu hv-sf"), strip = el("tu-strip"), dots = el("tu-dots"), h = "";
    list.forEach(function (p) {
      h += '<section class="tu-page" aria-label="' + esc(tr(p.title)) + '"><div class="tu-art">' + SCREEN_HTML[p.key]() + '</div>' +
        '<div class="tu-copy"><h2>' + esc(tr(p.title)) + '</h2><p>' + esc(p.key === "assistant" && voice() ? tr(p.body).replace("Hey HomeMode",function(){return RW.Wake.info.name;}) : tr(p.body)) + '</p></div></section>';
    });
    strip.innerHTML = h;
    for (var i = 0; i < n; i++) dots.appendChild(document.createElement("i"));
    var done = document.createElement("button"); done.type = "button"; done.className = "tu-done"; done.innerHTML = RW.icon("checkmark", 22); done.setAttribute("aria-label", tr("Close Tutorial"));
    root.appendChild(strip); root.appendChild(dots); root.appendChild(done); root.appendChild(el("tu-home"));
    inner.appendChild(root);
    var W = function () { return inner.offsetWidth || RW.W || window.innerWidth; };   // the card is small until it has opened: measure every time
    root.style.setProperty("--tu-ratio", String(Math.max(.6, Math.min(2.2, (RW.W || 4) / (RW.H || 3)))));   // the illustration keeps this display's proportions
    var x = 0, idx = 0, dragging = false, pid = null, sx = 0, lx = 0, lt = 0, vel = 0, at = 0;
    var facesDrawn = {};
    function drawScreen(i) {
      var pg = strip.children[i]; if (!pg || facesDrawn[i]) return; facesDrawn[i] = true;
      try { DRAW[list[i].key](pg.querySelector(".tu-screen")); } catch (e) { console.log("[tutorial] " + e); }
    }
    function setX(v) { x = v; tf(strip, "translate3d(" + v + "px,0,0)"); }
    function current() { return -x / W(); }
    function paint() { idx = Math.max(0, Math.min(n - 1, Math.round(current()))); for (var i = 0; i < n; i++) dots.children[i].className = i === idx ? "on" : ""; }
    function snapTo(i) { i = Math.max(0, Math.min(n - 1, i)); strip.classList.add("tu-snap"); setX(-i * W()); paint(); drawScreen(i); if (i < n - 1) drawScreen(i + 1); }
    /* the finger is tracked on the window (no pointer capture: it would take the check mark's own taps away) */
    function down(e) {
      if (dragging || (e.pointerType === "mouse" && e.button !== 0) || (e.target.closest && e.target.closest(".tu-done"))) return;
      dragging = true; pid = e.pointerId; sx = lx = e.clientX; lt = Date.now(); vel = 0; at = Math.round(-x / W()); strip.classList.remove("tu-snap");
      window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    }
    function move(e) {
      if (!dragging || e.pointerId !== pid) return;
      var now = Date.now(), cx = e.clientX, dx = cx - sx;
      if ((at === 0 && dx > 0) || (at === n - 1 && dx < 0)) dx *= .3;   // the ends resist
      if (now - lt > 0) vel = (cx - lx) / (now - lt);
      lx = cx; lt = now; setX(-at * W() + dx); paint();
    }
    function up(e) {
      if (!dragging || e.pointerId !== pid) return;
      dragging = false;
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
      var c = current(), target = vel < -.5 ? Math.ceil(c - .1) : vel > .5 ? Math.floor(c + .1) : Math.round(c);
      snapTo(target);
    }
    root.addEventListener("pointerdown", down);
    /* keyboard: the arrows turn the pages, Escape closes (a mouse drag and the arrows are the finger's equals) */
    function onKey(e) {
      if (layer.closing) return;
      if (e.key === "ArrowRight") { e.preventDefault(); snapTo(idx + 1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); snapTo(idx - 1); }
      else if (e.key === "Escape") { e.preventDefault(); close(); }
    }
    document.addEventListener("keydown", onKey);
    done.addEventListener("click", function (e) { e.stopPropagation(); close(); });
    function close() { if (layer.close) layer.close(); }
    layer.down = function () { return null; };   // nothing underneath reacts while the Tutorial is up
    layer.willClose = function () { stopPreviews(); document.removeEventListener("keydown", onKey); };
    layer.relayout = function () { var i = idx; layer.closing = true; stopPreviews(); App.pop(layer); T.layer = null; T.open(i); };
    var start = RW.clamp ? RW.clamp(T.index || 0, 0, n - 1) : 0;
    snapTo(start);
    /* the card is small until it has opened: the real faces are drawn again at their true size then */
    layer.didOpen = function () { stopPreviews(); facesDrawn = {}; snapTo(start); };

  }
  App.screens.tutorial = [tutorialPage, "#000", false];
  /** Opens the Tutorial on a page (default: the first). A second call while it is open only turns the page. */
  T.open = function (index) {
    T.index = +(index || 0) || 0;
    if (T.layer && !T.layer.closing) return T.layer;
    var l = App.morph(null, "#000", false, function (inner, layer) { layer.name = "tutorial"; tutorialPage(inner, layer); });
    T.layer = l;
    l.didClose = function () { if (T.layer === l) T.layer = null; };
    l.open();
    return l;
  };
  /* Reachable only from Settings → Tutorial: a hidden app, so the drawer, the Add Apps gallery, the widgets and the faces never list it. */
  RW.registerApp("tutorial", { title: tr("Tutorial"), hidden: true, open: function () { T.open(0); } });
  if (RW.registerSettingsPage) RW.registerSettingsPage({
    id: "tutorial", title: "Tutorial", symbol: "hand.draw.fill", tint: "#0a84ff", keywords: "tutorial tour gestures onboarding help learn swipe faces apps control center assistant",
    build: function () { var U = RW.SettingsUI; return U.group(null, U.line(U.label(tr("HomeMode Tutorial")) + RW.icon("chevron.right", 14), ' data-tutorial-open role="button" tabindex="0"'), tr("Learn the gestures: switching faces, opening your apps, Control Center and your assistant.")); },
    onClick: function (e) { if (!e.target.closest("[data-tutorial-open]")) return false; T.open(0); return true; }
  });
  RW.harnessHooks = RW.harnessHooks || [];
  RW.harnessHooks.push({ when: function (p) { return p.tutorial != null; }, run: function () { T.open(+p.tutorial || 0); } });
})();
