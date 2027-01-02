/* HomeMode Web: shared helpers. Written for Safari 12 (iOS 12): no optional chaining, no ?? , no modules. */
(function () {
  "use strict";
  var RW = window.RW = window.RW || {};

  /* ---------- canvas units ----------
     The native app lays out on a canvas 1024 pt high (1194 upright) and scales it to the screen (HomeViewApp.swift Stage).
     Every layout number here is in those canvas points; px() turns them into CSS pixels with the current scale. */
  RW.S = 1;          // CSS px per canvas point
  RW.W = 1366; RW.H = 1024; RW.portrait = false;
  RW.measureStage = function () {
    var vw = window.innerWidth || document.documentElement.clientWidth || screen.width, vh = window.innerHeight || document.documentElement.clientHeight || screen.height;
    // Opened from the Home Screen (standalone, black-translucent status bar), Safari draws the page under the status bar but
    // reports a viewport one status bar shorter, so a strip at the bottom stayed black. Full width means full screen: take the
    // screen's own height then, and size the page to it (a narrower window, as in Split View, keeps what Safari says).
    var stage = document.getElementById("stage"), root=document.documentElement;
    // Measure the actual layout viewport instead of freezing an earlier height.
    // Pixel Shift (homeview-pixel-shift.js) scales the stage a hair for its overscan: the measured box is put back in layout pixels.
    if(stage){stage.style.width="";stage.style.height="";stage.style.right="0";stage.style.bottom="0";var rect=stage.getBoundingClientRect();var k=(RW.PixelShift&&RW.PixelShift.shifted&&RW.PixelShift.k)?RW.PixelShift.k:1;if(rect.width>0&&rect.height>0){vw=rect.width/k;vh=rect.height/k;}}
    if(navigator.standalone && screen.width && screen.height){
      var land=vw>vh, fullW=land?Math.max(screen.width,screen.height):Math.min(screen.width,screen.height),fullH=land?Math.min(screen.width,screen.height):Math.max(screen.width,screen.height);
      if(Math.abs(vw-fullW)<3&&fullH>vh&&fullH-vh<=90)vh=fullH;
    }
    if(stage){stage.style.width=vw+"px";stage.style.height=vh+"px";}
    RW.portrait = vh > vw;
    RW.S = RW.portrait ? vh / 1194 : vh / 1024;
    RW.W = vw / RW.S; RW.H = RW.portrait ? 1194 : 1024;
    RW.vw = vw; RW.vh = vh;
  };
  RW.px = function (v) { return (v * RW.S).toFixed(2) + "px"; };
  /** A text size that never draws below `floor` real pixels (16 by default): help text and errors stay readable on a
      1024-wide iPad, where the canvas scales to 0.75 (persona review). */
  RW.pxText = function (v, floor) { return Math.max(v * RW.S, floor || 16).toFixed(2) + "px"; };
  RW.n = function (v) { return v * RW.S; };

  // Clock preview time is independent of the actual date and device state.
  RW.previewTime = function(d) { var t=new Date(d==null?Date.now():+d); t.setHours(10,9,30,0); return t; };
  RW.faceTime = function(f,d) { return f&&(f.preview||f.thumb||f.thumbOnly)?RW.previewTime(d):new Date(d==null?Date.now():+d); };
  RW.clockHandPath = function(w,l) {
    var r=w/2, n=w*.16, k=l*.25, a=l*.12;
    return "M "+(-n)+" 0 L "+(-n)+" "+(-a)+" C "+(-n)+" "+(-a-w*.55)+" "+(-r)+" "+(-k+w*.35)+" "+(-r)+" "+(-k)+" L "+(-r)+" "+(-l+r)+" Q "+(-r)+" "+(-l)+" 0 "+(-l)+" Q "+r+" "+(-l)+" "+r+" "+(-l+r)+" L "+r+" "+(-k)+" C "+r+" "+(-k+w*.35)+" "+n+" "+(-a-w*.55)+" "+n+" "+(-a)+" L "+n+" 0 Q 0 "+(n*.5)+" "+(-n)+" 0 Z";
  };

  // A quick forward sweep to the frozen preview. Each hand takes at most
  // one revolution; the endpoint is the same 10:09:30 used by every preview.
  RW.previewHandAngles = function(d) {
    var sec=d.getSeconds()+d.getMilliseconds()/1000,min=d.getMinutes()+sec/60,h=(d.getHours()%12)+min/60;
    return [h*30,min*6,sec*6];
  };
  RW.previewHandFrame = function(from,to,p) {
    p=Math.max(0,Math.min(1,p));var q=1-Math.pow(1-p,3);
    return from.map(function(v,i){return p===1?to[i]:v+((to[i]-v+360)%360)*q;});
  };
  RW.sweepPreviewHands = function(root,from) {
    if(!root||!root.querySelectorAll||document.documentElement.classList.contains("reduce")||(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches))return function(){};
    var nodes=root.querySelectorAll("svg g.hh, svg g.hm, svg g.hs"),a=RW.previewHandAngles(from||new Date()),b=RW.previewHandAngles(RW.previewTime(from)),items=[],raf=null,started=null,done=false;
    Array.prototype.forEach.call(nodes,function(el){items.push([el,el.classList.contains("hh")?0:el.classList.contains("hm")?1:2]);});
    if(!items.length)return function(){};
    function draw(p){var angles=RW.previewHandFrame(a,b,p);items.forEach(function(item){item[0].setAttribute("transform","rotate("+angles[item[1]].toFixed(2)+")");});if(root._hvFadeAngle)root._hvFadeAngle(angles[2]);}
    function step(now){if(done)return;if(started===null)started=now;var p=Math.min(1,(now-started)/650);draw(p);if(p<1)raf=requestAnimationFrame(step);else done=true;}
    draw(0);raf=requestAnimationFrame(step);
    return function(){if(!done){done=true;if(raf!==null)cancelAnimationFrame(raf);draw(1);}};
  };

  // Restore live time while the still preview expands. Read the actual drawn
  // angles so a cancelled incoming sweep never creates a discontinuity.
  RW.sweepLiveHands = function(root, duration, complete) {
    var nodes=root&&root.querySelectorAll?root.querySelectorAll(".xf-hands g.hh, .xf-hands g.hm, .xf-hands g.hs"):[],items=[],from=RW.previewHandAngles(RW.previewTime()),raf=null,ended=false,start=Date.now();
    Array.prototype.forEach.call(nodes,function(el){
      var i=el.classList.contains("hh")?0:el.classList.contains("hm")?1:2,m=/rotate\(\s*([-+\d.]+)/.exec(el.getAttribute("transform")||"");
      if(m)from[i]=((+m[1]%360)+360)%360;items.push([el,i]);
    });
    var reduce=document.documentElement.classList.contains("reduce")||(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    function draw(p,now){var goal=RW.previewHandAngles(new Date(now)),angles=RW.previewHandFrame(from,goal,p);items.forEach(function(it){it[0].setAttribute("transform","rotate("+angles[it[1]].toFixed(2)+")");});if(root._hvFadeAngle)root._hvFadeAngle(angles[2]);}
    function done(){if(ended)return;ended=true;draw(1,Date.now());if(complete)complete();}
    function step(){if(ended)return;var now=Date.now(),p=Math.min(1,(now-start)/duration);if(p>=1){done();return;}draw(p,start+duration);raf=requestAnimationFrame(step);}
    if(!items.length||reduce||duration<=0){done();return function(){};}
    draw(0,start+duration);raf=requestAnimationFrame(step);
    return function(){if(!ended){ended=true;if(raf!==null)cancelAnimationFrame(raf);}};
  };

  /* ---------- DOM ---------- */
  RW.el = function (tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  };
  RW.esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  };
  RW.box = function (e, x, y, w, h) {
    var s = e.style; s.left = RW.px(x); s.top = RW.px(y); if (w != null) s.width = RW.px(w); if (h != null) s.height = RW.px(h);
    return e;
  };
  RW.clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  /* ---------- type ---------- */
  RW.FONT = '"Inter", system-ui, "Helvetica Neue", Helvetica, Arial, sans-serif';
  var wcache = {}, probe = null;
  /** Width of a string in CSS px at a size in CSS px, measured by the same text engine that draws it (a hidden span:
      canvas measureText can resolve the system font differently from the page, e.g. SF Pro Text vs Display tracking). */
  RW.textWidth = function (s, size, weight) {
    var key = (weight || 400) + "|" + size.toFixed(2) + "|" + s;
    var c = wcache[key]; if (c != null) return c;
    if (!probe) {
      probe = document.createElement("span");
      probe.style.cssText = "position:absolute;left:-9999px;top:-9999px;white-space:pre;visibility:hidden;line-height:1;font-family:" + RW.FONT.replace(/"/g, "'");
      document.body.appendChild(probe);
    }
    probe.style.fontSize = size.toFixed(2) + "px"; probe.style.fontWeight = weight || 400;
    probe.textContent = s;
    c = probe.getBoundingClientRect().width;
    if (Object.keys(wcache).length > 4000) wcache = {};
    wcache[key] = c; return c;
  };
  /** Canvas-point width (sizes in canvas points). */
  RW.tw = function (s, size, weight) { return RW.textWidth(s, size * RW.S, weight) / RW.S; };
  /** SF Pro's metrics: ascent .952, descent .241 em (a line box of 1.193 em with line-height 1.193); cap height .7046 em.
      Native HMGrid.lineY: centre of a one-line frame whose ink top is at `top`. */
  RW.lineY = function (top, size, ascent) { return top + ((ascent || 0.7046) - 0.3555) * size; };
  /** A one-line text element with its ink top at `top` (canvas pts), centred at x over width w. */
  RW.textBox = function (text, o) {
    // o: {x, top, w, size, weight, align, color, opacity, lines, ascent, cls, letter}
    var size = o.size, lines = o.lines || 1, pitch = size * 1.193;
    var cy = RW.lineY(o.top, size, o.ascent) + (lines === 2 ? pitch / 2 : 0);
    var h = pitch * lines;
    var e = RW.el("div", "tx" + (lines > 1 ? " tx2" : "") + (o.cls ? " " + o.cls : ""));
    e.textContent = text;
    var s = e.style;
    // a few points of slack: a line fitted to its box exactly must not tip into the ellipsis on sub-pixel rounding
    var slack = o.align === "left" ? 4 : 6, x0 = o.align === "left" ? o.x - o.w / 2 : o.x - (o.w + slack) / 2;
    s.left = RW.px(x0); s.width = RW.px(o.w + slack); s.top = RW.px(cy - h / 2); s.height = RW.px(h);
    s.fontSize = RW.px(size); s.fontWeight = o.weight || 400; s.textAlign = o.align || "center";
    if (o.letter) s.letterSpacing = RW.px(o.letter);
    if (o.color) s.color = o.color;
    if (o.opacity != null && o.opacity < 1) s.opacity = o.opacity;
    return e;
  };

  /* ---------- TileText (GridTiles.swift) ---------- */
  RW.TileText = {
    body: 20, secondary: 17, denseSecondary: 15,
    inset: function (width, k) { return Math.min(57 * k, width * 57 / 315); },
    /** full size if it fits, down to 0.8 (never under floor), then two lines between words, else one line truncated. */
    fit: function (s, size, bold, avail, wrap, floor) {
      if (wrap == null) wrap = true;
      // the text box has a few points of slack (textBox): a line that fits within it stays one line
      var w = RW.tw(s, size, bold ? 600 : 400);
      if (w <= avail) return { size: size, lines: 1 };
      if (w * Math.min(1, Math.max(0.8, (floor || 0) / Math.max(1, size))) <= avail + 4) return { size: Math.max(size * avail / w, size * 0.8, floor || 0), lines: 1 };
      var lo = Math.min(1, Math.max(0.8, (floor || 0) / Math.max(1, size)));
      var f = avail / w;
      if (f >= lo) return { size: size * f, lines: 1 };
      if (wrap && s.indexOf(" ") >= 0) {
        var longest = 0;
        s.split(" ").forEach(function (x) { longest = Math.max(longest, RW.tw(x, size * lo, bold ? 600 : 400)); });
        if (longest <= avail) return { size: size * lo, lines: 2 };
      }
      return { size: size * lo, lines: 1 };
    },
    shortName: function (name, room) {
      var n = (name || "").trim(), r = (room || "").trim();
      if (!n) return null;
      if (!r || n.toLowerCase().indexOf(r.toLowerCase()) !== 0) return n;
      var after = n.slice(r.length);
      if (/^[\s0-9]*$/.test(after)) return null;
      if (after[0] !== " " && after[0] !== " ") return n;
      var rest = after.replace(/^[\s \-–—·:_,]+|[\s \-–—·:_,]+$/g, "");
      return rest || null;
    }
  };

  /* ---------- springs (Glass.swift Motion) ----------
     SwiftUI spring(response, dampingFraction): stiffness (2π/response)², damping 4πζ/response, mass 1. Solved analytically,
     so a frame that comes late lands where it should instead of slowing the animation down. */
  RW.Motion = {
    appOpen: [0.26, 1.0], appCloseScale: [0.17, 0.9], appClosePosition: [0.35, 0.85], paging: [0.44, 0.9], homeRise: [0.46, 0.95],
    controlsIn: [0.25, 1.0], push: [0.38, 1.0], sheet: [0.5, 0.9], snappy: [0.3, 0.86], grid: [0.25, 0.86], drop: [0.3, 0.8], suggest: [0.3, 0.86]
  };
  function springAt(t, d0, v0, response, zeta) {
    var w = 2 * Math.PI / response;
    if (zeta >= 1) {
      var e = Math.exp(-w * t);
      var x = e * (d0 + (v0 + w * d0) * t);
      var v = e * (v0 - w * t * (v0 + w * d0));
      return [x, v];
    }
    var wd = w * Math.sqrt(1 - zeta * zeta), ex = Math.exp(-zeta * w * t);
    var A = d0, B = (v0 + zeta * w * d0) / wd;
    var c = Math.cos(wd * t), s = Math.sin(wd * t);
    var xx = ex * (A * c + B * s);
    var vv = ex * ((-zeta * w) * (A * c + B * s) + (-A * wd * s + B * wd * c));
    return [xx, vv];
  }
  RW.springAt = springAt;

  var active = [], rafOn = false;
  function frame(now) {
    var list = active.slice();
    for (var i = 0; i < list.length; i++) list[i]._tick(now);
    if (RW.perf) RW.perf.frame(now, active.length > 0 || RW.perf.forceSample);
    if (active.length || (RW.perf && RW.perf.wantFrames())) requestAnimationFrame(frame); else rafOn = false;
  }
  RW.kick = function () { if (!rafOn) { rafOn = true; requestAnimationFrame(frame); } };

  /** A value that animates with a spring. set(v) jumps; to(v, motion, velocity) animates, keeping current velocity if none given. */
  function Spring(value, onUpdate) {
    this.value = value; this.target = value; this.velocity = 0; this.onUpdate = onUpdate; this.running = false; this._done = null;
  }
  Spring.prototype.set = function (v) {
    this._stop(); this.value = this.target = v; this.velocity = 0; if (this.onUpdate) this.onUpdate(v);
  };
  Spring.prototype.to = function (v, motion, velocity, done) {
    motion = motion || RW.Motion.appOpen;
    this.target = v; this.response = motion[0]; this.zeta = motion[1];
    this.d0 = this.value - v; this.v0 = velocity != null ? velocity : this.velocity; this.t0 = performance.now();
    if (this._done) { var d = this._done; this._done = null; d(false); }
    this._done = done || null;
    if (Math.abs(this.d0) < 1e-4 && Math.abs(this.v0) < 1e-3) { this.value = v; if (this.onUpdate) this.onUpdate(v); this._finish(); return this; }
    if (!this.running) { this.running = true; active.push(this); }
    RW.kick();
    return this;
  };
  Spring.prototype._tick = function (now) {
    var t = Math.max(0, (now - this.t0) / 1000);
    var r = springAt(t, this.d0, this.v0, this.response, this.zeta);
    this.value = this.target + r[0]; this.velocity = r[1];
    var settled = Math.abs(r[0]) < 0.0005 * Math.max(1, Math.abs(this.d0)) + 0.002 && Math.abs(r[1]) < 0.02 * Math.max(1, Math.abs(this.d0));
    if (settled || t > 4) { this.value = this.target; this.velocity = 0; }
    if (this.onUpdate) this.onUpdate(this.value);
    if (settled || t > 4) this._finish();
  };
  Spring.prototype._finish = function () {
    this._stop();
    if (this._done) { var d = this._done; this._done = null; d(true); }
  };
  Spring.prototype._stop = function () {
    if (this.running) { this.running = false; var i = active.indexOf(this); if (i >= 0) active.splice(i, 1); }
  };
  RW.Spring = Spring;
  /** A one-off 0→1 spring. */
  RW.animate = function (motion, onUpdate, done, from, to) {
    var s = new Spring(from == null ? 0 : from, onUpdate);
    s.to(to == null ? 1 : to, motion, 0, done);
    return s;
  };
  /** Linear/eased timed tween for fades (ease: "in", "out", "inout"). */
  RW.tween = function (dur, ease, onUpdate, done) {
    var start = performance.now(), obj = { stop: false };
    var job = { _tick: function (now) {
      if (obj.stop) { remove(); return; }
      var p = Math.min(1, (now - start) / (dur * 1000)), q = p;
      if (ease === "in") q = p * p; else if (ease === "out") q = 1 - (1 - p) * (1 - p); else if (ease === "inout") q = p < .5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p);
      onUpdate(q);
      if (p >= 1) { remove(); if (done) done(); }
    } };
    function remove() { var i = active.indexOf(job); if (i >= 0) active.splice(i, 1); }
    active.push(job); RW.kick();
    return obj;
  };

  /* ---------- time & units ---------- */
  RW.pad2 = function (n) { return (n < 10 ? "0" : "") + n; };
  var locale24 = null;
  RW.use24Hour = function () {
    if (RW.params.h24 === "1") return true;
    if (RW.params.h24 === "0") return false;
    var saved = RW.load("hour24", null);
    if (typeof saved === "boolean") return saved;
    if (/^(de|en-GB|fr|es|it)$/.test(RW.language || "")) return true;
    if (RW.language === "en") return false;
    if (locale24 === null) {
      locale24 = false;
      try { if (window.Intl && Intl.DateTimeFormat) locale24 = new Intl.DateTimeFormat(undefined, { hour: "numeric" }).resolvedOptions().hour12 === false; } catch (e) {}
    }
    return locale24;
  };
  RW.clock = function (d) { var h = d.getHours(); return (RW.use24Hour() ? RW.pad2(h) : h % 12 || 12) + ":" + RW.pad2(d.getMinutes()); };
  RW.DAYS = [window.RW.tr("Sunday"), window.RW.tr("Monday"), window.RW.tr("Tuesday"), window.RW.tr("Wednesday"), window.RW.tr("Thursday"), window.RW.tr("Friday"), window.RW.tr("Saturday")];
  RW.MONTHS = [window.RW.tr("January"), window.RW.tr("February"), window.RW.tr("March"), window.RW.tr("April"), window.RW.tr("May"), window.RW.tr("June"), window.RW.tr("July"), window.RW.tr("August"), window.RW.tr("September"), window.RW.tr("October"), window.RW.tr("November"), window.RW.tr("December")];
  RW.firstWeekday = function(){var v=RW.load("weekStart",null);return v===0||v===1?v:/^(en-GB|de|fr|es|it)$/.test(RW.language)?1:0;};
  RW.weekdayLetters = function(){var a=RW.language==="es"?["D","L","M","X","J","V","S"]:RW.DAYS.map(function(x){return x.charAt(0).toUpperCase();});var f=RW.firstWeekday();return a.slice(f).concat(a.slice(0,f));};
  RW.stateText=function(s){var x=String(s||""),a=x.replace(/_/g," ");return RW.tr(a.charAt(0).toUpperCase()+a.slice(1));};
  RW.shortTime = function (d) { return RW.clock(d) + (RW.use24Hour() ? "" : " " + (d.getHours() < 12 ? "AM" : "PM")); };
  RW.hourLabel = function (d) { var h = d.getHours(); return RW.use24Hour() ? RW.pad2(h) + ":00" : (h % 12 || 12) + (h < 12 ? "AM" : "PM"); };

  /** GET a JSON file (calls back with the object, or null). */
  RW.xhrGet = function (url, cb) {
    var x = new XMLHttpRequest(); x.open("GET", url, true);
    x.onreadystatechange = function () { if (x.readyState === 4) { var o = null; try { o = JSON.parse(x.responseText); } catch (e) {} cb(x.status === 200 ? o : null); } };
    x.send(null);
  };

  /* ---------- sound: one audio context and one audio element for every script ----------
     iOS lets a page make sound only after a touch "unlocks" it. One shared listener does the least inside that touch: it resumes the
     context and plays one silent sample, if a context exists, and plays a silent sample on the shared element, if one was asked
     for. Making a context is slow on old iPads, so nothing makes one on an ordinary touch: a script asks with RW.Audio.ctx() when
     a sound may come (a timer starts, a microphone opens). */
  RW.Audio = (function () {
    var AC = window.AudioContext || window.webkitAudioContext, ctx = null, el = null, ctxWoken = false, elWoken = false, silent = null;
    function silentWav() {
      if (silent) return silent;
      // a 44-byte header and eight silent 8-bit samples at 8 kHz
      var b = [82,73,70,70,44,0,0,0,87,65,86,69,102,109,116,32,16,0,0,0,1,0,1,0,64,31,0,0,64,31,0,0,1,0,8,0,100,97,116,97,8,0,0,0,128,128,128,128,128,128,128,128], str = "";
      for (var i = 0; i < b.length; i++) str += String.fromCharCode(b[i]);
      return (silent = "data:audio/wav;base64," + btoa(str));
    }
    function wakeCtx() {
      if (!ctx || ctxWoken) return;
      try { if (ctx.resume) ctx.resume(); var buf = ctx.createBuffer(1, 1, 22050), src = ctx.createBufferSource(); src.buffer = buf; src.connect(ctx.destination); if (src.start) src.start(0); else src.noteOn(0); ctxWoken = true; } catch (e) {}
    }
    function wakeEl() {
      if (!el || elWoken) return;
      elWoken = true;
      try { el.src = silentWav(); var r = el.play(); if (r && r["catch"]) r["catch"](function () { elWoken = false; }); } catch (e) { elWoken = false; }
    }
    function gesture() { wakeCtx(); wakeEl(); if (ctxWoken && (elWoken || !el)) done(); }
    function done() { ["touchend", "click", "keydown"].forEach(function (ev) { document.removeEventListener(ev, gesture, true); }); }
    ["touchend", "click", "keydown"].forEach(function (ev) { document.addEventListener(ev, gesture, true); });
    return {
      supported: !!AC,
      /** The shared context, made on first ask (null where there's no Web Audio, e.g. iOS 5). Call inside a touch to unlock it at once. */
      ctx: function (inGesture) { if (!AC) return null; if (!ctx) { try { ctx = new AC(); } catch (e) { AC = null; return null; } ["touchend", "click", "keydown"].forEach(function (ev) { document.addEventListener(ev, gesture, true); }); } if (inGesture) wakeCtx(); return ctx; },
      /** The shared <audio> element (for WAV clips and iOS 5); unlocked by the next touch. */
      element: function () { if (!el) { el = new Audio(); el.preload = "auto"; ["touchend", "click", "keydown"].forEach(function (ev) { document.addEventListener(ev, gesture, true); }); } return el; },
      /** Unlock now (call from inside a touch handler). */
      unlock: function () { gesture(); },
      silent: silentWav
    };
  })();

  /* ---------- storage ---------- */
  var NS = "hv.";
  RW.load = function (k, def) { try { var v = localStorage.getItem(NS + k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } };
  RW.save = function (k, v) { try { if (v == null) localStorage.removeItem(NS + k); else localStorage.setItem(NS + k, JSON.stringify(v)); } catch (e) {} };

  RW.uuid = function () { return "t" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); };
  RW.params = (function () {
    var o = {}; location.search.replace(/^\?/, "").split("&").forEach(function (p) { if (!p) return; var kv = p.split("="); o[decodeURIComponent(kv[0])] = kv.length > 1 ? decodeURIComponent(kv[1]) : "1"; });
    return o;
  })();
})();
