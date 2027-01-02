/* HomeMode Web: the stage, one touch router, the face pager (FacePager.swift), pages growing out of tiles (RootView.swift TileMorph),
   Control Center (ControlCenter.swift), and the frame watcher that turns the frosted glass flat on slow iPads. */
(function () {
  "use strict";
  var RW = window.RW, Home = RW.Home, px = RW.px;

  RW.haptic = function () { try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) {} };

  /* ================= frame watcher =================
     Frosted glass (-webkit-backdrop-filter) stays only where animations hold 60 fps. Frame times are sampled whenever something
     animates; if more than a fifth of them are late (> 25 ms) over the last 90 animated frames, the glass turns flat (html.flat)
     and stays flat on this iPad. ?glass=flat / ?glass=full overrides. */
  RW.perf = {
    last: 0, samples: [], all: [], forceSample: false, spans: [], span: null,
    frame: function (now, animating) {
      if (this.last && animating) {
        var ms = now - this.last;
        if (ms < 200) { this.samples.push(ms); this.all.push(ms); if (this.span) this.span.ms.push(ms); if (this.bspan) this.bspan.ms.push(ms); }
        if (this.samples.length > 90) this.samples.shift();
        if (this.all.length > 5000) this.all.splice(0, 1000);
        if (!this.decided && this.samples.length >= 90) this.judge();
      }
      this.last = animating ? now : 0;
    },
    wantFrames: function () { return this.forceSample; },
    judge: function () {
      var late = this.samples.filter(function (m) { return m > 25; }).length;
      if (late > 18 && !RW.params.glass && !RW.load("glassUser", false)) { this.decided = true; RW.save("glass", "flat"); document.documentElement.classList.add("flat"); console.log("[perf] slow frames: flat glass"); }
      if (this.samples.length >= 90 && late <= 4) this.decided = true;
    },
    begin: function (name) { this.span = { name: name, ms: [], t: performance.now() }; },
    /** The benchmark's own span, not ended by the animations it drives. */
    benchBegin: function (name) { this.bspan = { name: name, ms: [], t: performance.now() }; },
    benchEnd: function () { var s = this.bspan; this.bspan = null; return this.summary(s); },
    end: function () { var s = this.span; this.span = null; var r = this.summary(s); if (r) this.spans.push(r); return r; },
    summary: function (s) {
      if (!s || !s.ms.length) return null;
      var ms = s.ms.slice().sort(function (a, b) { return a - b; }), n = ms.length, dur = (performance.now() - s.t) / 1000;
      var mean = ms.reduce(function (a, b) { return a + b; }, 0) / n;
      return { name: s.name, frames: n, fps: +(1000 / mean).toFixed(1), mean: +(ms.reduce(function (a, b) { return a + b; }, 0) / n).toFixed(1), p95: +ms[Math.min(n - 1, Math.floor(n * 0.95))].toFixed(1), worst: +ms[n - 1].toFixed(1), late: ms.filter(function (m) { return m > 25; }).length };
    }
  };
  (function () {
    var g = RW.params.glass || RW.load("glass", null);
    if (g === "flat") document.documentElement.classList.add("flat");
  })();

  /* ================= stage ================= */
  var App = RW.App = {
    faces: ["homeModular", "homeModularPlus", "modular"], index: 0, faceObjs: {}, layers: [], editingNow: false
  };
  App.boot = function () {
    RW.measureStage();
    var stage = this.stage = document.getElementById("stage");
    this.pagerEl = RW.el("div", "pager"); stage.appendChild(this.pagerEl);
    this.overlay = RW.el("div", "overlays"); stage.appendChild(this.overlay);
    this.dimEl = RW.el("div", "screendim"); stage.appendChild(this.dimEl);
    // the faces on the display (faces-extra.js lists every kind); ?face= shows one that isn't there, without saving it
    var kinds = RW.FaceKinds ? RW.FaceKinds.all : ["homeModular", "homeModularPlus", "modular"];
    // the sample home's faces and order, the owner's choice (2026-11-06): Photos first, then Plus, Analog, Home Modular, Flow
    // and a real home's too (2026-11-06): the same order, opening on Home Modular Plus the first time
    if (!(RW.load("faces", null) || []).length) this.faces = ["photos", "homeModularPlus", "analog", "homeModular", "flow"].filter(function (f) { return kinds.indexOf(f) >= 0; });
    var saved = RW.load("faces", null); if (saved && saved.length) { saved = saved.filter(function (f) { return kinds.indexOf(String(f).split("~")[0]) >= 0; }); if (saved.length) this.faces = saved; }
    if (RW.params.faces === "all") this.faces = kinds.slice();   // test flag: every face kind in the pager (shown, not saved)
    // the sample home also shows the Sandbot face, last, until its owner chooses faces of their own (shown, not saved); the demo always does
    if ((RW.params.demo || (RW.sampleMode && !(RW.load("faces", null) || []).length)) && kinds.indexOf("bb8") >= 0 && this.faces.indexOf("bb8") < 0) this.faces = this.faces.concat(["bb8"]);
    var fp = RW.params.face; if (fp && RW.FaceKinds && RW.FaceKinds.alias[fp]) fp = RW.FaceKinds.alias[fp];
    if (fp && kinds.indexOf(fp) >= 0 && this.faces.indexOf(fp) < 0) this.faces = this.faces.concat([fp]);
    this.index = Math.max(0, this.faces.indexOf(fp));
    if (!fp) this.index = Math.min(this.faces.length - 1, RW.load("faceIndex", 0));
    // the first start on a real home (after the sample home, whatever face it was left on): Home Modular Plus
    if (!fp && !RW.sampleMode && !RW.load("realStarted", false)) {
      var plus = this.faces.indexOf("homeModularPlus"); if (plus >= 0) { this.index = plus; RW.save("faceIndex", plus); }
      RW.save("realStarted", true);
    }
    if (RW.Access && RW.Access.restricted()) {   // Guest Mode: only the allowed faces, never an unlisted one even if a link names it
      var keep = (RW.FaceKinds ? RW.FaceKinds.all : ["clock"]).filter(RW.Access.face); this.faces = keep.length ? keep : ["clock"]; this.index = Math.max(0, this.faces.length - 1);
    }
    this.buildPages();
    this.router();
    var self = this, rt;
    function resize() { clearTimeout(rt); rt = setTimeout(function () { self.relayout(); }, 80); }
    window.addEventListener("resize", resize);
    if(window.visualViewport)window.visualViewport.addEventListener("resize",resize);
    if (window.ResizeObserver) { this.stageObserver = new ResizeObserver(resize); this.stageObserver.observe(stage); }
    window.addEventListener("orientationchange", function () { setTimeout(function () { self.relayout(); }, 300); });
    // a Home Screen launch can settle its viewport a moment after the first layout
    setTimeout(function () { self.relayout(); }, 600); setTimeout(function () { self.relayout(); }, 1600);
    Home.on(function (what) { self.homeChanged(what); });
    this.clockLoop();
    document.addEventListener("visibilitychange", function () { if (!document.hidden) self.homeChanged("all"); });
    this.setDim(RW.load("dim", 0));
  };
  App.relayout = function () {
    var oldW = RW.vw, oldH = RW.vh;
    RW.measureStage();
    if (oldW === RW.vw && oldH === RW.vh) {
      if (RW.HomeScreen && RW.HomeScreen.isOpen() && RW.HomeScreen.layer.relayout) RW.HomeScreen.layer.relayout();
      return;
    }
    for (var k in this.faceObjs) this.faceObjs[k].build();
    this.layoutPages(0);
    this.layers.forEach(function (l) { if (l.relayout) l.relayout(); });
  };
  /** One page per face. A face is made and built only when it is the one on screen or next to it (FacePager keeps the neighbours
      built): the rest wait until a swipe brings them near, so ten faces cost an old iPad no more at launch than three. */
  App.buildPages = function () {
    var self = this;
    this.pagerEl.innerHTML = ""; this.pages = [];
    this.faces.forEach(function () { var pg = RW.el("div", "page"); self.pagerEl.appendChild(pg); self.pages.push(pg); });
    for (var u = 0; u < this.pages.length; u++) this.pageUnder(u);   // every page has its wallpaper under it from the start
    for (var k in this.faceObjs) if (this.faces.indexOf(k) < 0) delete this.faceObjs[k];   // removed from the display: nothing updates it
    this.index = Math.max(0, Math.min(this.faces.length - 1, this.index));
    this.ensureNear(this.index);
    this.offset = 0; this.layoutPages(0);
  };
  /** What a page shows before (and under) its face: the plain wallpaper, the same picture the face starts on, so it is decoded once
      and a page that isn't drawn yet is never black (owner: "it shows black, then takes about 3 seconds"). Modular has its colour
      field; the Clock face is black by design. */
  App.pageUnder = function (i) {
    var pg = this.pages[i], kind = RW.faceKind ? RW.faceKind(this.faces[i]) : this.faces[i]; if (!pg) return;
    var bg = kind === "clock" ? "" : kind === "modular" ? (RW.Modular && RW.Modular.colors ? "c:" + RW.Modular.colors().field : "") : (RW.Wall ? "u:" + RW.Wall.src(RW.wallpaper(this.faces[i])) : "");
    if (pg.underKey === bg) return;
    pg.underKey = bg; var st = pg.style;
    st.backgroundColor = bg.charAt(0) === "c" ? bg.slice(2) : "";
    st.backgroundImage = bg.charAt(0) === "u" ? (RW.cssURL ? RW.cssURL(bg.slice(2)) : "url(\"" + bg.slice(2) + "\")") : "";   // (a bundled path; quoted)
    st.backgroundSize = "cover"; st.backgroundPosition = "50% 50%";
  };
  App.needsBuild = function (i) { var f = this.faceObjs[this.faces[i]]; return !!this.faces[i] && (!f || f.builtKey !== RW.vw + "x" + RW.vh || f.el.parentNode !== this.pages[i]); };
  /** The face of page i, made, built at this screen size and on its page. */
  App.ensureFace = function (i) {
    var kind = this.faces[i]; if (!kind || !this.pages[i]) return null;
    this.pageUnder(i);
    var f = this.faceObjs[kind];
    if (!f) f = this.faceObjs[kind] = RW.makeFace ? RW.makeFace(kind) : new RW.Face(kind);
    if (f.el.parentNode !== this.pages[i] && !this.galleryOpen) this.pages[i].appendChild(f.el);
    if (f.builtKey !== RW.vw + "x" + RW.vh) { f.build(); f.builtKey = RW.vw + "x" + RW.vh; }
    return f;
  };
  App.ensureNear = function (i) { this.ensureFace(i); this.ensureFace(i - 1); this.ensureFace(i + 1); };
  /** After a page has landed: the faces around it are built in idle time, one per slot (the landed one, then both neighbours, then
      the next one out each way), never in the landing frame and never while a finger or a slide moves (FacePager builds its new
      neighbours a moment after landing). A swipe that starts meanwhile just postpones the queue. */
  App.afterLand = function () {
    var self = this, c = this.index, order = [c, c + 1, c - 1, c + 2, c - 2];
    clearTimeout(this.nearT);
    function slot(ms) {
      self.nearT = setTimeout(function () {
        if (self.moving || self.galleryOpen || Date.now() - (self.touchAt || 0) < 300) { slot(150); return; }
        // a face whose first build ran out of its slot's budget draws its remaining tiles first (Face.render's drawUntil)
        var part = null, k;
        for (k = 0; k < order.length + 1 && !part; k++) { var fi = self.faceObjs[self.faces[k === 0 ? c : order[k - 1]]]; if (fi && fi.undrawn) part = fi; }
        if (part) { part.drawUntil = Date.now() + App.SLOT_MS; part.render(); part.drawUntil = null; }
        else while (order.length) {
          var i = order.shift();
          if (i >= 0 && i < self.faces.length && self.needsBuild(i)) {
            var kind = self.faces[i], f = self.faceObjs[kind] || (self.faceObjs[kind] = RW.makeFace ? RW.makeFace(kind) : new RW.Face(kind));
            f.drawUntil = Date.now() + App.SLOT_MS; self.ensureFace(i); f.drawUntil = null;
            self.layoutPages(self.offset || 0); break;
          }
        }
        var more = false; for (k = 0; k < self.faces.length; k++) { var fo = self.faceObjs[self.faces[k]]; if (fo && fo.undrawn) more = true; }
        if (order.length || more) slot(120);
      }, ms);
    }
    slot(c === this.builtAt ? 120 : 60);
    this.builtAt = c;
  };
  /** An idle slot's script budget for drawing tiles: about half a frame at 6× CPU, so the slot with its style and layout stays
      within one frame. (Faces without the budget, the non-grid ones, build in one slot: at most 12 ms at 6×.) */
  App.SLOT_MS = 6;
  App.face = function () { return this.faceObjs[this.faces[this.index]]; };
  /** Every page at its place: x = (i - current) × pitch + offset; a page off its rest rounds its corners with the same short-edge radius as the gallery and shrinks to 97%.
      Only the face on screen is live, and not while a page slides or the gallery is up (FacePager's faceLive): the others don't tick,
      and their CSS animations (second hands, clouds) pause. */
  App.layoutPages = function (offset) {
    this.flat = document.documentElement.classList.contains("flat");
    var W = RW.vw, pitch = W * 1.025, cur = this.index;
    for (var i = 0; i < this.pages.length; i++) {
      var pg = this.pages[i], x = (i - cur) * pitch + offset * RW.S, s = pg.style, f = this.faceObjs[this.faces[i]], jf = this.jumpFrom;
      // a programmatic change of any distance (Automatic, the gallery) slides only the page left and its target, side by side
      if (jf != null && this.moving) { if (i === jf) x = (jf > cur ? 1 : -1) * pitch + offset * RW.S; else if (i !== cur) { s.visibility = "hidden"; continue; } }
      if (f && f.el.parentNode === pg) f.live = i === cur && !this.moving && !this.galleryOpen;
      var idle = i !== cur || !!this.galleryOpen;
      if (pg.idle !== idle) { pg.idle = idle; RW.toggleClass(pg, "idle", idle); if (!idle && RW.resyncSweeps) RW.resyncSweeps(pg); }
      var near = Math.abs(i - cur) <= 1;
      if (!near && !this.moving) { s.visibility = "hidden"; continue; }
      s.visibility = "visible";
      // a neighbour at rest waits in place under the face at 0.2%, not off-screen: Safari paints only what is in the viewport (and
      // drops what is at opacity 0), so an off-screen neighbour was painted (wallpaper, glass) in the swipe's first frames: black
      var rest = !this.moving && i !== cur;
      if (rest) x = 0;
      s.opacity = rest ? "0.002" : "";
      s.zIndex = i === cur ? "2" : "1";   // inside the pager's own stack (app.css .pager z-index 0): never above an overlay
      s.pointerEvents = i === cur ? "" : "none";
      var d = Math.abs(x - Math.round(x / pitch) * pitch), k = RW.classic ? 0 : Math.min(1, d / (W * 0.03)), sc = 1 - 0.03 * k;
      s.webkitTransform = s.transform = "translate3d(" + x.toFixed(2) + "px,0,0)" + (k > 0.001 ? " scale(" + sc.toFixed(4) + ")" : "");
      // flat glass (a slower iPad): no rounded-corner clip while paging, only the transform (a clip re-masks the page every frame)
      var radius = k > 0.001 && !this.flat ? Math.min(RW.W,RW.H) * .132 * k : 0;
      s.borderRadius = radius ? (radius*RW.S).toFixed(1)+"px" : "0";
      if (f && f.el.parentNode === pg && f.setPageRadius) f.setPageRadius(radius);
      var rounded = radius > 0;
      if (pg._pagingRounded !== rounded) {
        pg._pagingRounded = rounded; RW.toggleClass(pg,"hv-paging-rounded",rounded);
      }
    }
  };
  /** Classic iPads: the page lands with a CSS transition (the compositor runs it), from wherever the finger left it. */
  App.settleCSS = function (off, done) {
    var self = this;
    this.moving = true; this.layoutPages(off);
    for (var i = 0; i < this.pages.length; i++) { void this.pages[i].offsetWidth; this.pages[i].classList.add("anim"); }
    this.offset = 0; this.layoutPages(0);
    clearTimeout(this.settleT);
    this.settleT = setTimeout(function () { for (var j = 0; j < self.pages.length; j++) self.pages[j].classList.remove("anim"); self.moving = false; self.jumpFrom = null; self.layoutPages(0); self.afterLand(); if (done) done(); }, 460);
  };
  App.goTo = function (i, velocity) {
    updateGlass(null);
    if (RW.Access && RW.Access.restricted()) {   // Guest Mode: a swipe stops at the next allowed face
      var dir = i > this.index ? 1 : -1, j = Math.max(0, Math.min(this.faces.length - 1, i));
      while (j >= 0 && j < this.faces.length && !RW.Access.face(this.faces[j])) j += dir;
      i = (j < 0 || j >= this.faces.length) ? this.index : j;
    }
    var self = this, from = this.index;
    i = Math.max(0, Math.min(this.faces.length - 1, i));
    var off = this.offset + (i - from) * RW.W * 1.025;
    this.jumpFrom = Math.abs(i - from) > 1 ? from : null;
    if (this.jumpFrom != null) off = (i > from ? 1 : -1) * RW.W * 1.025;
    this.index = i; RW.save("faceIndex", i);
    this.ensureFace(i);   // a jump of any distance (Automatic, the keyboard) slides the target in built
    if (RW.classic) { this.settleCSS(off); return; }
    this.moving = true;
    if (!this.pageSpring) this.pageSpring = new RW.Spring(off, function (v) { self.offset = v; self.layoutPages(v); });
    this.pageSpring.set(off);
    RW.perf.begin("page");
    var rem = -off, v0 = velocity == null ? 0 : velocity;
    this.pageSpring.to(0, RW.Motion.paging, v0, function (done) { if (done) { self.moving = false; self.jumpFrom = null; self.layoutPages(0); self.lastPage = RW.perf.end(); self.afterLand(); } });
  };

  /* ================= touches ================= */
  App.pt = function (e) {
    var t = e.changedTouches ? e.changedTouches[0] : e;
    // canvas points of a screen point: Pixel Shift's stage transform (homeview-pixel-shift.js) is undone, so a tap lands on
    // the tile it is drawn over even while the stage is displaced
    var x = t.clientX, y = t.clientY;
    if (RW.PixelShift && RW.PixelShift.shifted) { var q = RW.PixelShift.mapPoint(x, y); x = q.x; y = q.y; }
    return { x: x / RW.S, y: y / RW.S, t: performance.now() };
  };
  App.router = function () {
    var self = this, stage = this.stage, tr = null, start = null, mode = null, samples = [], touchSeen = 0, ccCandidate=false,assistEdge=false;
    function down(e, isTouch) {
      if (isTouch) touchSeen = Date.now(); else if (Date.now() - touchSeen < 800) return;
      assistEdge=false;
      if (e.touches && e.touches.length > 1) {cancel();return;}
      var p = self.pt(e), target = e.target;
      start = p; start.target = target; mode = null; samples = [p]; tr = null;
      var top = self.layers[self.layers.length - 1];
      if(!top&&((target.closest&&target.closest(".hv-face-scroll input,.hv-face-scroll select,.hv-face-scroll button,.hv-face-scroll [data-metric]"))||(target.tagName==="HV-LAUNDRY-FACE"&&e.composedPath&&e.composedPath().some(function(n){return n.matches&&n.matches("button,.scene .stage");})))){mode="face-native";return;}
      var f0=self.face();
      ccCandidate=(!top||top.name==="homeScreen"||top.name==="homeApp")&&!(f0&&f0.editing)&&!(RW.HomeScreen&&(RW.HomeScreen.editing||RW.HomeScreen.addEl||RW.HomeScreen.styleEl||RW.HomeScreen.menuEl))&&p.x>RW.W*.70&&p.y<Math.max(44/RW.S,RW.H*.12)&&!(target.closest&&target.closest("input,select,textarea,[contenteditable]"));
      if(ccCandidate){mode="cc-edge";return;}
      assistEdge=!!(RW.Assistant&&RW.Assistant.launch&&!RW.Assistant.layer&&!self.editingNow&&
        (!top||top.name==="homeScreen"||top.name==="homeApp")&&!(f0&&f0.editing)&&
        !(RW.HomeScreen&&(RW.HomeScreen.editing||RW.HomeScreen.addEl||RW.HomeScreen.styleEl||RW.HomeScreen.menuEl))&&
        p.x>=RW.W*.30&&p.x<=RW.W*.70&&p.y<Math.max(44/RW.S,RW.H*.11)&&
        !(target.closest&&target.closest("input,select,textarea,[contenteditable],button,[role=button]")));
      if (top) { tr = top.down ? top.down(p, target) : null; mode = "layer"; if (!tr && top.passThrough !== true) return; if (tr) return; }
      var f = self.face();
      tr = f ? f.down(p, target) : null;
    }
    function move(e) {
      if (!start) return;
      var p = self.pt(e); samples.push(p); while (samples.length > 2 && p.t - samples[0].t > 80) samples.shift();
      var dx = p.x - start.x, dy = p.y - start.y;
      if(mode==="assist-edge"){
        if(e.cancelable)e.preventDefault();return;
      }
      if(assistEdge){
        if(Math.abs(dx)>16/RW.S&&Math.abs(dx)>=Math.abs(dy)||dy< -10/RW.S)assistEdge=false;
        else if(dy>10/RW.S&&dy>Math.abs(dx)*1.35){
          if(tr&&tr.cancel)tr.cancel();tr=null;mode="assist-edge";
          if(e.cancelable)e.preventDefault();return;
        }
      }
      if(mode==="face-native"||mode==="face-scroll")return;
      // the bottom band (max(44pt, 14% of the height)) belongs to the Home Screen raise (below): a scroll drag
      // only claims touches that start above it, or the drawer swipe is swallowed on short displays (Echo Show 5)
      if(!mode&&start.target.closest&&start.target.closest(".hv-face-scroll")&&start.y<RW.H-Math.max(44/RW.S,RW.H*.14)){
        if(Math.abs(dx)+Math.abs(dy)>8&&(Math.abs(dy)>=Math.abs(dx)||start.target.closest("[data-strip],.hv-ap-map"))){if(tr)tr.cancel();tr=null;mode="face-scroll";return;}
        if(Math.abs(dx)+Math.abs(dy)<=8)return;
      }
      if(mode==="cc-edge"){
        if(dy>12/RW.S&&Math.abs(dy)>Math.abs(dx)*1.35){tr=RW.CC.raise(start);mode="cc";tr.move(p);if(e.cancelable)e.preventDefault();}
        else if(Math.abs(dx)>20/RW.S||dy< -15/RW.S){mode="edge-cancel";}
        return;
      }
      if (mode === "layer") { if (tr) { tr.move(p); if (tr.claimed && e.cancelable) e.preventDefault(); } return; }
      if (mode === "pager") { self.dragPager(dx); if (e.cancelable) e.preventDefault(); return; }
      if (mode === "cc") { if(tr)tr.move(p);if (e.cancelable) e.preventDefault(); return; }
      if (tr && tr.claimed) { tr.move(p); if (e.cancelable) e.preventDefault(); return; }
      var f = self.face(), editing = f && f.editing;
      // up from the bottom quarter of a face raises the Home Screen under the finger (RootView edgeSwipes)
      if (!mode && !editing && RW.HomeScreen && start.y > RW.H - Math.max(44/RW.S,RW.H*.14) && dy < -10 && Math.abs(dy) > Math.abs(dx)) { if (tr) tr.cancel(); tr = RW.HomeScreen.raise(start); mode = "layer"; tr.move(p); if (e.cancelable) e.preventDefault(); return; }
      if (!mode && !editing && Math.abs(dx) > 24 && Math.abs(dx) > Math.abs(dy) && (start.target.closest&&start.target.closest(".hv-face-scroll")||start.y > 90 && start.y < RW.H - 90)) {
        if (tr) tr.cancel(); tr = null; mode = "pager"; self.pagerSlop = dx > 0 ? 24 : -24; self.dragPager(dx); if (e.cancelable) e.preventDefault(); return;
      }
      if (tr) tr.move(p);
      if (e.cancelable && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) e.preventDefault();
    }
    function up(e) {
      if (!start) return;
      var p = self.pt(e);
      if(mode==="assist-edge"){
        var pull=(p.y-start.y)*RW.S, sideways=Math.abs(p.x-start.x)*RW.S;
        start=tr=mode=null;assistEdge=false;
        if(e.cancelable)e.preventDefault();
        if(pull>=56&&pull>sideways*1.35)RW.Assistant.launch();
        return;
      }
      // iOS 5–9.2 wait 300 ms before a tap becomes a click: on classic iPads a still tap clicks at once (text fields keep their own)
      if (RW.classic && e.type === "touchend" && mode !== "pager" && Math.hypot(p.x - start.x, p.y - start.y) < 10 && start.target && !/^(INPUT|TEXTAREA|SELECT|OPTION|LABEL)$/.test(start.target.tagName) && !(start.target.closest && start.target.closest("a[href]"))) {
        if (e.cancelable) e.preventDefault();
        var ce = document.createEvent("MouseEvents");
        ce.initMouseEvent("click", true, true, window, 1, 0, 0, p.x * RW.S, p.y * RW.S, false, false, false, false, 0, null);
        var tgt = start.target;
        setTimeout(function () { tgt.dispatchEvent(ce); }, 0);
      }
      if (mode === "pager") {
        var v = 0; if (samples.length > 1) { var a = samples[0], b = samples[samples.length - 1]; if (b.t - a.t > 12) v = (b.x - a.x) / ((b.t - a.t) / 1000); }
        self.endPager(p.x - start.x, v);
      } else if (tr) tr.up(p, e.target);
      tr = null; start = null; mode = null;
    }
    function cancel() { assistEdge=false; if (tr && tr.cancel) tr.cancel(); if (mode === "pager") self.endPager(0, 0); tr = null; start = null; mode = null; }
    var opt = { passive: false };
    stage.addEventListener("touchstart", function (e) { down(e, true); }, opt);
    stage.addEventListener("touchmove", move, opt);
    stage.addEventListener("touchend", up, opt);
    stage.addEventListener("touchcancel", cancel, opt);
    stage.addEventListener("mousedown", function (e) { if (e.button !== 0) return; down(e, false); var mm = function (ev) { move(ev); }, mu = function (ev) { up(ev); window.removeEventListener("mousemove", mm); window.removeEventListener("mouseup", mu); }; window.addEventListener("mousemove", mm); window.addEventListener("mouseup", mu); });
    // keyboard paging on desktop
    window.addEventListener("keydown", function (e) { if (self.layers.length) { if (e.key === "Escape") self.closeTop(); return; } if (e.shiftKey && (e.key === "A" || e.key === "a") && RW.HomeScreen) { e.preventDefault(); RW.HomeScreen.open(); return; } if (e.shiftKey && (e.key === "S" || e.key === "s") && RW.Settings) { e.preventDefault(); RW.Settings.open(); return; } if (e.shiftKey && (e.key === "F" || e.key === "f") && RW.Gallery && self.face()) { e.preventDefault(); RW.Gallery.open({kind:self.face().id}); return; } if (e.key === "ArrowRight") self.goTo(self.index + 1); if (e.key === "ArrowLeft") self.goTo(self.index - 1); });
    // no page zoom, and no rubber-banding of the whole page (older Safari drags the page itself): only real lists scroll
    document.addEventListener("gesturestart", function (e) { e.preventDefault(); });
    document.addEventListener("touchmove", function (e) {
      var t = e.target;
      if (!(t && t.closest && t.closest(".hp-scroll, .pk-scroll, .cz-body, .wp-body, .cal-body, .ic-log, .st-scroll, .ck-scroll, .rw-scroll, .rh-household, .hv-face-scroll, .bi-scroll, input[type=range]")) && e.cancelable) e.preventDefault();
    }, { passive: false });
  };
  App.dragPager = function (dx) {
    if (!this.moving) updateGlass(null);
    if (this.pageSpring) this.pageSpring._stop();
    if (RW.classic && this.settleT) { clearTimeout(this.settleT); this.settleT = null; for (var j = 0; j < this.pages.length; j++) this.pages[j].classList.remove("anim"); }
    if (!this.moving) RW.perf.begin("swipe");   // nothing is built here: afterLand built the neighbours; one not built yet shows its wallpaper
    this.touchAt = Date.now();
    this.jumpFrom = null;
    this.moving = true;
    dx -= this.pagerSlop || 0;
    var atEnd = (this.index === 0 && dx > 0) || (this.index === this.faces.length - 1 && dx < 0);
    this.offset = atEnd ? dx * 0.2 : dx;
    this.layoutPages(this.offset);
    RW.perf.forceSample = true; RW.kick();
  };
  App.endPager = function (dx, v) {
    RW.perf.forceSample = false;
    var W = RW.W, predicted = (dx - (this.pagerSlop || 0)) + v * 0.25 / 1;
    var next = this.index;
    if (predicted < -W * 0.3 && this.index < this.faces.length - 1) next++;
    if (predicted > W * 0.3 && this.index > 0) next--;
    var self = this, off = this.offset + (next - this.index) * W * 1.025;
    this.index = next; RW.save("faceIndex", next);
    if (RW.classic) { this.settleCSS(off, function () { self.lastSwipe = RW.perf.end(); }); return; }
    if (!this.pageSpring) this.pageSpring = new RW.Spring(off, function (val) { self.offset = val; self.layoutPages(val); });
    this.pageSpring.set(off);
    var vel = Math.abs(off) > 1 ? v : 0;
    this.pageSpring.to(0, RW.Motion.paging, vel, function (done) { if (done) { self.moving = false; self.layoutPages(0); self.lastSwipe = RW.perf.end(); self.afterLand(); } });
  };
  App.editing = function (on) { this.editingNow = on; RW.toggleClass(document.documentElement, "rearranging", on); };

  /* ================= live data → faces ================= */
  App.homeChanged = function (what) {
    var self = this;
    if (what === "all" || what === "weather" || what === "events" || what === "status") {
      this.pendingWhat = this.pendingWhat === "all" ? "all" : what;   // (an "all" arriving behind a "weather" isn't lost)
      if (this.pendingAll) return;
      this.pendingAll = true;
      requestAnimationFrame(function () {
        var w = self.pendingWhat, cur = self.faces[self.index]; self.pendingAll = false; self.pendingWhat = null;
        // only the face on screen redraws now, and not while a page slides; the others are marked and redrawn one per idle slot
        // (redrawing every face in one frame was 100–110 ms at 6× CPU: the boot's "all" landing in a swipe was its 117–200 ms frame)
        for (var k in self.faceObjs) {
          var f = self.faceObjs[k]; if (f.dragID) continue;
          if (k === cur && !self.moving) { if (w === "all" && !f.draft) f.render(); f.refresh(); f.staleWhat = null; }
          else f.staleWhat = f.staleWhat === "all" ? "all" : w;
        }
        self.refreshStale();
        self.layers.forEach(function (l) { if (l.update) l.update(w); });
      });
      return;
    }
    // music.js says "music" when the default speaker or source changes: everything that shows Now Playing redraws
    if (what === "music") { for (var km in this.faceObjs) this.faceObjs[km].refresh("media_player.*"); this.layers.forEach(function (l) { if (l.update) l.update(what); }); return; }
    if (what && what.id) {
      for (var k2 in this.faceObjs) this.faceObjs[k2].refresh(what.id);
      this.layers.forEach(function (l) { if (l.update) l.update(what); });
    }
  };
  /** Runs fn once nothing has moved or been touched for `quietMs` (default 1000): no page sliding, no finger on the pager, no layer
      opening. For one-off heavy work at launch (an audio context, a cache warm-up) that must not land in a swipe's frame. */
  App.whenIdle = function (fn, quietMs) {
    var self = this, q = quietMs || 1000;
    (function wait() {
      setTimeout(function () {
        var busy = self.moving || Date.now() - (self.touchAt || 0) < q || (self.layers && self.layers.some(function (l) { return l.animating; }));
        if (busy) wait(); else fn();
      }, 250);
    })();
  };
  /** A face's own full redraw (face.js: the tiles' first appearance 3 s after launch) goes now only for the face on screen at
      rest; any other is marked and redrawn in an idle slot. true: deferred. */
  App.deferRender = function (f) {
    if (f === this.face() && !this.moving) return false;
    f.staleWhat = "all"; this.refreshStale(); return true;
  };
  /** Faces marked by homeChanged redraw in idle time: the one on screen first, then its neighbours, then the rest, one per slot. */
  App.refreshStale = function () {
    var self = this; clearTimeout(this.staleT);
    this.staleT = setTimeout(function () {
      if (self.moving || Date.now() - (self.touchAt || 0) < 300) { self.refreshStale(); return; }
      var c = self.index, order = [c, c + 1, c - 1], i, f = null, kind;
      for (i = 0; i < self.faces.length; i++) if (order.indexOf(i) < 0) order.push(i);
      for (i = 0; i < order.length && !f; i++) { kind = self.faces[order[i]]; var o = kind && self.faceObjs[kind]; if (o && (o.staleWhat || o.undrawn) && !o.dragID) f = o; }
      if (!f) return;
      var w = f.staleWhat; f.staleWhat = null;
      // within one frame: a grid face draws its tiles 6 ms per slot (Face.render's drawUntil), the rest in the next slots
      f.drawUntil = Date.now() + App.SLOT_MS;
      if ((w === "all" || !w) && !f.draft) f.render(); if (w) f.refresh();
      f.drawUntil = null;
      self.refreshStale();
    }, 120);
  };
  // Keep the modern renderer out of the old Safari startup path. Only the
  // visible face owns lenses. Reconcile on the existing clock tick so bursts
  // of Home Assistant events do not rebuild canvases on every sensor update.
  var lensRequested = false;
  function updateGlass(face) {
    var classes = document.documentElement.classList;
    if (!face || !face.layer || !/^(homeModular|homeModularPlus|modular)$/.test(face.kind) ||
        App.moving || face.editing || document.hidden || RW.classic || classes.contains("flat") || classes.contains("style-flat")) face = null;
    if (RW.syncGlass) {
      try { RW.syncGlass(face); }
      catch (error) {
        console.warn("Using standard Modular tiles", error);
        var cleanup = RW.syncGlass;
        RW.syncGlass = null;
        try { cleanup(null); } catch (ignored) {}
      }
    } else if (face && !lensRequested && window.ResizeObserver && window.CSS &&
               CSS.supports("color", "color-mix(in srgb, white, black)") &&
               (CSS.supports("backdrop-filter", "blur(1px)") || CSS.supports("-webkit-backdrop-filter", "blur(1px)"))) {
      lensRequested = true;
      var script = document.createElement("script");
      script.src = "js/modular-lens.js";
      document.head.appendChild(script);
    }
  }
  App.clockLoop = function () {
    var self = this, lastMin = -1;
    function tick() {
      var now = new Date();
      var f = self.face(); if (f && !document.hidden) f.tick(now);
      updateGlass(f);
      if (now.getMinutes() !== lastMin) { lastMin = now.getMinutes(); for (var k in self.faceObjs) self.faceObjs[k].minute(); self.layers.forEach(function (l) { if (l.minute) l.minute(); }); var cl = document.querySelectorAll("[data-clock]"); for (var i = 0; i < cl.length; i++) cl[i].textContent = RW.clock(cl[i].closest(".hv-face-preview")?RW.previewTime(now):now); }
      setTimeout(tick, 1000 - now.getMilliseconds() + 5);
    }
    tick();
  };

  /* ================= layers (pages over the face) ================= */
  App.push = function (layer) { this.layers.push(layer); this.overlay.appendChild(layer.el); document.documentElement.classList.add("covered"); };
  App.pop = function (layer) {
    var i = this.layers.indexOf(layer); if (i >= 0) this.layers.splice(i, 1);
    if (layer.el.parentNode) layer.el.parentNode.removeChild(layer.el);
    if (!this.layers.length) document.documentElement.classList.remove("covered");
  };
  App.closeTop = function () { var l = this.layers[this.layers.length - 1]; if (l && l.close) l.close(); };

  /** A page that grows out of the tile that opened it (TileMorph): one Motion.appOpen spring takes the card from the tile's rect to
      the full screen, its corners from the tile's radius toward square, the page scaled to fill the card; `fade` pages (the light page)
      fade their content in over the last 30%. Closing flies it back with Motion.appClosePosition and fades it into the tile. */
  App.morph = function (from, plate, fade, buildContent) {
    var self = this, W = RW.W, H = RW.H;
    var card = RW.el("div", "card"), inner = RW.el("div", "card-in"), plateEl = RW.el("div", "card-plate");
    plateEl.style.background = plate;
    inner.style.width = px(W); inner.style.height = px(H);
    card.appendChild(plateEl); card.appendChild(inner);
    var layer = { el: card, inner: inner };
    buildContent(inner, layer);
    from = from || { x: W / 2 - 60, y: H / 2 - 60, w: 120, h: 120 };
    function apply(q) {
      var qq = Math.max(0, Math.min(1, q));
      var w = from.w + (W - from.w) * q, h = from.h + (H - from.h) * q, x = from.x * (1 - q), y = from.y * (1 - q);
      var r = qq >= 0.999 ? 0 : Math.min(w, h) * 0.12 * (qq < 0.97 ? 1 : (1 - qq) / 0.03);
      var cs = card.style; cs.left = px(x); cs.top = px(y); cs.width = px(w); cs.height = px(h); cs.borderRadius = px(Math.max(0, r));
      var s = Math.max(w / W, h / H), ox = (w - W * s) / 2, oy = (h - H * s) / 2;
      inner.style.webkitTransform = inner.style.transform = "translate3d(" + (ox * RW.S).toFixed(2) + "px," + (oy * RW.S).toFixed(2) + "px,0) scale(" + s.toFixed(4) + ")";
      inner.style.opacity = fade ? Math.max(0, Math.min(1, (qq - 0.7) / 0.3)) : 1;
      plateEl.style.opacity = qq >= 1 ? 0 : (fade ? Math.min(1, qq / 0.5) : 1);
    }
    layer.apply = apply;
    apply(0);
    this.push(layer);
    layer.open = function (cb) {
      RW.perf.begin("open");
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        layer.spring = RW.animate(RW.Motion.appOpen, apply, function (d) { if (d) { self.lastOpen = RW.perf.end(); card.classList.add("full"); if (layer.didOpen) layer.didOpen(); if (cb) cb(); } });
      }); });
    };
    layer.close = function () {
      if (layer.closing) return; layer.closing = true; card.classList.remove("full");
      if (layer.willClose) layer.willClose();
      RW.perf.begin("close");
      var faded = false;
      layer.spring = RW.animate(RW.Motion.appClosePosition, function (q) {
        apply(q);
        if (q < 0.35 && !faded) { faded = true; RW.tween(0.1, "in", function (t) { card.style.opacity = 1 - t; }); }
      }, function () { self.lastClose = RW.perf.end(); self.pop(layer); if (layer.didClose) layer.didClose(); }, 1, 0);
    };
    layer.relayout = function () {
      if (layer.closing) return;
      if (!layer.resizeContent) { layer.close(); return; }
      W = RW.W; H = RW.H;
      from = {x:W/2-60,y:H/2-60,w:120,h:120};
      inner.style.width = px(W); inner.style.height = px(H);
      apply(1); layer.resizeContent();
    };
    if (RW.classic) this.morphCSS(layer, from, apply);
    return layer;
  };
  /** Classic iPads: the card is the full page from the start, zoomed down onto the tile and faded, and a CSS transition (run by
      the compositor) brings it to full size; closing zooms it back into the tile. No per-frame layout or clipping. */
  App.morphCSS = function (layer, from, apply) {
    var self = this, card = layer.el, W = RW.W, H = RW.H;
    apply(1);
    function toTile() {
      var s0 = Math.max(from.w / W, from.h / H, 0.05), tx = (from.x + from.w / 2 - W / 2) * RW.S, ty = (from.y + from.h / 2 - H / 2) * RW.S;
      card.style.webkitTransform = card.style.transform = "translate3d(" + tx.toFixed(1) + "px," + ty.toFixed(1) + "px,0) scale(" + s0.toFixed(4) + ")";
      card.style.opacity = 0;
    }
    toTile();
    layer.open = function (cb) {
      RW.perf.begin("open");
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        void card.offsetWidth; card.classList.add("anim");
        card.style.webkitTransform = card.style.transform = "none"; card.style.opacity = 1;
        setTimeout(function () { card.classList.remove("anim"); card.classList.add("full"); self.lastOpen = RW.perf.end(); if (layer.didOpen) layer.didOpen(); if (cb) cb(); }, 440);
      }); });
    };
    layer.close = function () {
      if (layer.closing) return; layer.closing = true; card.classList.remove("full");
      if (layer.willClose) layer.willClose();
      RW.perf.begin("close");
      card.classList.add("anim"); card.classList.add("closing"); toTile();
      setTimeout(function () { self.lastClose = RW.perf.end(); self.pop(layer); if (layer.didClose) layer.didClose(); }, 340);
    };
  };

  /* ================= glass controls ================= */
  /** Round glass button (GlassCircle): dark glass on dark pages, white on light ones. */
  RW.glassCircle = function (sym, size, light, onTap, id) {
    var b = RW.el("div", "gcircle" + (light ? " light" + (light === "white" ? " onwhite" : "") : ""), RW.icon(sym, RW.n(size * 0.42)));
    b.style.width = b.style.height = px(size);
    if (id) b.id = id;
    // a name VoiceOver can say (persona review): from the glyph
    var said = { xmark: window.RW.tr("Close"), "chevron.left": window.RW.tr("Back"), plus: window.RW.tr("Add"), "forward.fill": window.RW.tr("Next"), "photo.stack": window.RW.tr("Albums"), "paintpalette.fill": window.RW.tr("Colors"), "airplay.audio": window.RW.tr("Choose speaker") }[sym];
    b.setAttribute("role", "button"); if (said) b.setAttribute("aria-label", said);
    b.addEventListener("click", function (e) { e.stopPropagation(); onTap(); });
    return b;
  };
  /** The X, centred title and time row (AppTopBar): sizes in % of the short side m (1024 sideways, the width upright). */
  RW.topBar = function (title, light, onClose) {
    var m = RW.portrait ? Math.min(RW.W, 1024) : 1024, inset = m * 0.06, btn = m * 0.09, tsz = m * 0.03 / 0.705;
    var bar = RW.el("div", "topbar" + (light ? " light" : ""));
    bar.style.height = px(inset + btn);
    var x = RW.glassCircle("xmark", btn, light, onClose, "close"); RW.box(x, inset, inset); bar.appendChild(x);
    if (title) { var t = RW.el("div", "tb-title ell", RW.esc(title)); t.style.fontSize = px(tsz); t.style.top = px(inset); t.style.height = px(btn); t.style.lineHeight = px(btn); t.style.left = px(inset + btn + tsz * 3); t.style.right = px(m * 0.09 + tsz * 3); bar.appendChild(t); }
    var c = RW.el("div", "tb-time num"); c.setAttribute("data-clock", "1"); c.textContent = RW.clock(new Date());
    c.style.fontSize = px(tsz); c.style.top = px(inset); c.style.height = px(btn); c.style.lineHeight = px(btn); c.style.right = px(m * 0.09); bar.appendChild(c);
    bar.style.opacity = 0;
    setTimeout(function () { RW.tween(0.2, "in", function (q) { bar.style.opacity = q; }); }, 280);
    return bar;
  };

  App.setDim = function (v) { RW.save("dim", v); this.dimEl.style.opacity = v; this.dimEl.style.display = v > 0.01 ? "block" : "none"; };
})();
