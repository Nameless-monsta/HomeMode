/* HomeMode Soundscapes — a standalone, fully offline ambient sound app.
   Seven real recordings (CC0, see sound/soundscapes/manifest.json) loop seamlessly through two audio elements
   that hand over to each other; a category whose recording cannot play falls back to the original procedural
   synthesis below. The selection is a column of large names over a bokeh field coloured by the highlighted
   sound; the playback page is the field itself with a close button, a volume capsule, the name and play/pause.
   Registration is additive; the timer engine and the other media apps are untouched. Plain ES5 for old WebKit. */
(function () {
  "use strict";
  var RW = window.RW, App = RW.App, px = RW.px, esc = RW.esc, icon = RW.icon, tr = RW.tr;

  /* ---------- the catalogue: seven real, licensed recordings, looped seamlessly ---------- */
  var DIR = "sound/soundscapes/";
  var SOUNDS = [
    { id: "fireplace", name: tr("Fireplace"), detail: tr("A crackling fire"), glyph: "flame.fill", kind: "fire",    src: DIR + "fireplace.mp3", tint: ["#ff8a3d", "#ffd36b", "#ff5e2b"], bg: ["#3b1a0c", "#140806"] },
    { id: "forest",    name: tr("Forest"),    detail: tr("Birds in the trees"), glyph: "leaf.fill",   kind: "forest", src: DIR + "forest.mp3",    tint: ["#9be27a", "#3fa66b", "#d6ffb0"], bg: ["#16341f", "#07130b"] },
    { id: "night",     name: tr("Night"),     detail: tr("Crickets and a quiet sky"), glyph: "moon.stars.fill", kind: "wind", src: DIR + "night.mp3", tint: ["#6d7bff", "#b48cff", "#ffe9a8"], bg: ["#0d1030", "#05060f"] },
    { id: "ocean",     name: tr("Ocean"),     detail: tr("Waves on the shore"), glyph: "waves",  kind: "ocean",  src: DIR + "ocean.mp3",    tint: ["#4fd1ff", "#2b6cff", "#c8f3ff"], bg: ["#04223a", "#010d17"] },
    { id: "rain",      name: tr("Rain"),      detail: tr("Steady rain"), glyph: "cloud.rain.fill",  kind: "rain",   src: DIR + "rain.mp3",     tint: ["#8fb6d9", "#4f6fa8", "#dfe9f5"], bg: ["#1a2230", "#0a0d13"] },
    { id: "stream",    name: tr("Stream"),    detail: tr("Water over stones"), glyph: "drop.fill",  kind: "stream", src: DIR + "stream.mp3",    tint: ["#7fe3d3", "#3aa6c9", "#e9fff8"], bg: ["#0c2a2c", "#041011"] },
    { id: "soft-noise", name: tr("Soft Noise"), detail: tr("Deep and even"), glyph: "waveform",  kind: "brown",  src: DIR + "soft-noise.mp3", tint: ["#d9c4a8", "#8a7a6a", "#f3e9d9"], bg: ["#2a2118", "#0f0b08"] }
  ];
  function byId(id) { for (var i = 0; i < SOUNDS.length; i++) if (SOUNDS[i].id === id) return SOUNDS[i]; return null; }
  var MAX_MIX = 3;   // within device limits; single playback always works
  var CROSS = 1.6;   // seconds of overlap when one loop hands over to the next

  /* ---------- the engine: one AudioContext, per-sound node graphs ---------- */
  /* Kept as the fallback: when a recording cannot be loaded or decoded (a browser without MP3, a damaged
     file), its category is synthesised instead, so a selection is never silent. */
  function Engine() {
    this.ctx = null; this.master = null; this.nodes = {}; this.playing = {};
    this.levels = {}; this.timers = {};
  }
  Engine.prototype.ensure = function () {
    if (this.ctx) return true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = 0.9; this.master.connect(this.ctx.destination); } catch (e) { this.ctx = null; return false; }
    return true;
  };
  Engine.prototype.resume = function () {
    if (this.ctx && this.ctx.state === "suspended" && this.ctx.resume) { try { this.ctx.resume(); } catch (e) {} }
  };
  /** A shared looped noise buffer, generated once: 2 s keeps CPU and memory tiny. */
  Engine.prototype.noiseBuffer = function (color) {
    if (!this._buf) this._buf = {};
    if (this._buf[color]) return this._buf[color];
    var ctx = this.ctx, len = Math.floor(ctx.sampleRate * 2), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0), i, v = 0, last = 0;
    if (color === "white") { for (i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; }
    else if (color === "pink") { // Voss/McCartney-style octave stack (original implementation)
      var b = [0, 0, 0, 0, 0, 0, 0];
      for (i = 0; i < len; i++) { var w = Math.random() * 2 - 1; b[0] = 0.99886 * b[0] + w * 0.0555179; b[1] = 0.99332 * b[1] + w * 0.0750759; b[2] = 0.969 * b[2] + w * 0.153852; b[3] = 0.8665 * b[3] + w * 0.3104856; b[4] = 0.55 * b[4] + w * 0.5329522; b[5] = -0.7616 * b[5] - w * 0.016898; d[i] = (b[0] + b[1] + b[2] + b[3] + b[4] + b[5] + b[6] + w * 0.5362) * 0.11; b[6] = w * 0.115926; }
    } else { // brown: integrate white noise
      for (i = 0; i < len; i++) { v = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; last = v; d[i] = v * 3.5; }
    }
    this._buf[color] = buf; return buf;
  };
  /** One voice: a looped noise source shaped by filters, plus optional event layers. */
  Engine.prototype.voice = function (s) {
    var ctx = this.ctx, kind = s.kind, out = ctx.createGain(), src = ctx.createBufferSource(), color = /white/.test(kind) ? "white" : /pink/.test(kind) ? "pink" : /brown/.test(kind) ? "brown" : "white";
    src.buffer = this.noiseBuffer(color); src.loop = true;
    var filt = ctx.createBiquadFilter();
    if (kind === "rain" || kind === "storm") { filt.type = "bandpass"; filt.frequency.value = 1400; filt.Q.value = 0.45; }
    else if (kind === "ocean") { filt.type = "lowpass"; filt.frequency.value = 420; }
    else if (kind === "wind") { filt.type = "bandpass"; filt.frequency.value = 300; filt.Q.value = 0.8; }
    else if (kind === "fire") { filt.type = "lowpass"; filt.frequency.value = 900; }
    else if (kind === "forest") { filt.type = "lowpass"; filt.frequency.value = 600; }
    else if (kind === "stream") { filt.type = "bandpass"; filt.frequency.value = 900; filt.Q.value = 0.6; }
    else { filt.type = "lowpass"; filt.frequency.value = 12000; }
    var shaper = ctx.createGain(); shaper.gain.value = /rain|storm|stream/.test(kind) ? 0.5 : /ocean|wind/.test(kind) ? 0.65 : /fire/.test(kind) ? 0.55 : 0.5;
    src.connect(filt); filt.connect(shaper); shaper.connect(out); out.connect(this.master);
    var layers = [];
    // slow breathing (waves/wind); birds, thunder and crackle are short scheduled events
    if (kind === "ocean" || kind === "wind") {
      try {
        var lfo = ctx.createOscillator(), lg = ctx.createGain();
        lfo.frequency.value = kind === "ocean" ? 0.085 : 0.05; lg.gain.value = shaper.gain.value * 0.55;
        lfo.connect(lg); lg.connect(shaper.gain); lfo.start(); layers.push(lfo);
      } catch (e) {}
    }
    var self = this;
    function blip(type) {
      if (!self.playing[s.id]) return;
      try {
        var o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime, f = o.frequency;
        if (type === "bird") { f.value = 2200 + Math.random() * 1400; o.frequency.setValueAtTime(f.value, t); o.frequency.exponentialRampToValueAtTime(1400 + Math.random() * 900, t + 0.14); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.03); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.2); }
        else if (type === "crackle") { var n2 = ctx.createBufferSource(); n2.buffer = self.noiseBuffer("white"); var hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 2600; g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05); n2.connect(hp); hp.connect(g); g.connect(out); n2.start(t); n2.stop(t + 0.06); }
        else if (type === "thunder") { var n3 = ctx.createBufferSource(); n3.buffer = self.noiseBuffer("brown"); var lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 120; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.25); g.gain.exponentialRampToValueAtTime(0.001, t + 2.6); n3.connect(lp); lp.connect(g); g.connect(out); n3.start(t); n3.stop(t + 2.7); }
      } catch (e) {}
    }
    var evKind = kind === "forest" ? "bird" : kind === "fire" ? "crackle" : kind === "storm" ? "thunder" : null;
    if (evKind) {
      var ev = setInterval(function () {
        if (!self.playing[s.id]) return;
        var chance = evKind === "thunder" ? 0.12 : 0.6;
        if (Math.random() < chance) blip(evKind);
        if (evKind === "thunder" || Math.random() < 0.45) blip(evKind);
      }, 2600);
      layers.push({ stop: function () { clearInterval(ev); } });
    }
    src.start();
    return { out: out, src: src, layers: layers };
  };
  Engine.prototype.play = function (id) {
    var s = SOUNDS.filter(function (x) { return x.id === id; })[0];
    if (!s || this.playing[id]) return false;
    if (!this.ensure()) return false;
    if (Object.keys(this.playing).length >= MAX_MIX) return false;   // single playback always available
    this.resume();
    try { this.nodes[id] = this.voice(s); } catch (e) { return false; }
    this.playing[id] = true; this.fadeTo(id, this.levels[id] != null ? this.levels[id] : 0.8, 0.6);
    return true;
  };
  Engine.prototype.fadeTo = function (id, v, secs) {
    var n = this.nodes[id]; if (!n || !this.ctx) return;
    var t = this.ctx.currentTime, g = n.out.gain;
    try { g.cancelScheduledValues(t); g.setValueAtTime(Math.max(0.0001, g.value), t); g.linearRampToValueAtTime(Math.max(0, v), t + (secs || 0.3)); } catch (e) { g.value = v; }
  };
  Engine.prototype.stop = function (id, fade) {
    var self = this, n = this.nodes[id];
    if (!n || !this.playing[id]) return;
    this.playing[id] = false;
    var finish = function () {
      try { n.src.stop(); } catch (e) {}
      (n.layers || []).forEach(function (l) { try { l.stop(); } catch (e) {} });
      try { n.out.disconnect(); } catch (e) {}
      if (self.nodes[id] === n) delete self.nodes[id];
    };
    if (fade) { this.fadeTo(id, 0.0001, fade); setTimeout(finish, fade * 1000 + 80); } else finish();
  };
  Engine.prototype.stopAll = function (fade) {
    var self = this; Object.keys(this.playing).forEach(function (id) { self.stop(id, fade); });
  };
  Engine.prototype.dispose = function () {
    var self = this; Object.keys(this.playing).forEach(function (id) { self.stop(id, 0); });
    if (this.master) { try { this.master.disconnect(); } catch (e) {} }
    if (this.ctx) { try { this.ctx.close(); } catch (e) {} this.ctx = null; }
    this._buf = null;
  };

  /* ---------- the recordings: two elements per sound hand over to each other over CROSS seconds ---------- */
  function Loops(engine) { this.E = engine; this.ctx = null; this.master = null; this.items = {}; this.timer = 0; }
  Loops.prototype.ensure = function () {
    if (this.ctx) return true;
    if (!this.E.ensure()) return false;
    this.ctx = this.E.ctx; this.master = this.E.master; return true;
  };
  Loops.prototype.make = function (s) {
    var it = { gain: this.ctx.createGain(), ga: this.ctx.createGain(), gb: this.ctx.createGain(), a: null, b: null, active: "a", handing: false, failed: false, error: null };
    it.gain.gain.value = 0; it.ga.gain.value = 1; it.gb.gain.value = 1;
    it.ga.connect(it.gain); it.gb.connect(it.gain); it.gain.connect(this.master);
    var self = this;
    function element(key) {
      var el = document.createElement("audio");
      el.src = s.src; el.preload = "auto";
      el.addEventListener("error", function () { if (self.items[s.id] !== it) return; it.failed = true; it.error = "load"; self.onFail(s.id); });
      self.ctx.createMediaElementSource(el).connect(it[key]);
      return el;
    }
    it.a = element("ga"); it.b = element("gb");
    return it;
  };
  Loops.prototype.onFail = function (id) { if (this.failHandler) this.failHandler(id); };
  Loops.prototype.ramp = function (param, to, secs) {
    var t = this.ctx.currentTime;
    try { param.cancelScheduledValues(t); param.setValueAtTime(Math.max(0.0001, param.value), t); param.linearRampToValueAtTime(Math.max(0, to), t + (secs || 0.3)); } catch (e) { param.value = to; }
  };
  Loops.prototype.play = function (id, level, secs) {
    var s = byId(id), it = this.items[id];
    if (!s) return false;
    if (!this.ensure()) return false;
    if (!it) { try { it = this.items[id] = this.make(s); } catch (e) { return false; } }
    if (it.failed) return false;
    this.E.resume();
    var el = it[it.active], self = this;
    try { if (!it.handing && el.paused && el.currentTime >= (el.duration || 60) - .05) el.currentTime = 0; } catch (e) {}
    var p = el.play();
    if (p && p.then) p.then(null, function () { if (self.items[s.id] !== it) return; it.failed = true; it.error = "play"; self.onFail(id); });
    this.ramp(it.gain.gain, level, secs);
    if (!this.timer) this.timer = setInterval(function () { self.tick(); }, 250);
    return true;
  };
  Loops.prototype.pause = function (id, secs) {
    var it = this.items[id]; if (!it || !this.ctx) return;
    if (!secs) { this.dispose(id); if (!Object.keys(this.items).length) { clearInterval(this.timer); this.timer=0; } return; }
    this.ramp(it.gain.gain, 0, secs);
    var self = this;
    setTimeout(function () { if(self.isOn(id)) return; try { it.a.pause(); it.b.pause(); } catch (e) {} if (!Object.keys(self.items).some(function (k) { return self.isOn(k); })) { clearInterval(self.timer); self.timer = 0; } }, (secs || 0) * 1000 + 60);
  };
  Loops.prototype.setLevel = function (id, level, secs) { var it = this.items[id]; if (it && this.isOn(id)) this.ramp(it.gain.gain, level, secs); };
  Loops.prototype.tick = function () {
    var self = this;
    Object.keys(this.items).forEach(function (id) {
      var it = self.items[id]; if (!it || it.handing || !self.isOn(id)) return;
      var key = it.active, cur = it[key], okey = key === "a" ? "b" : "a", oth = it[okey], d = cur.duration;
      if (!d || !isFinite(d)) return;
      if (cur.currentTime >= d - CROSS) {
        it.handing = true;
        var t = self.ctx.currentTime, g = it[key === "a" ? "ga" : "gb"], h = it[okey === "a" ? "ga" : "gb"];
        try { oth.currentTime = 0; } catch (e) {}
        var p = oth.play(); if (p && p.then) p.then(null, function () {});
        try {
          h.gain.cancelScheduledValues(t); h.gain.setValueAtTime(0, t); h.gain.linearRampToValueAtTime(1, t + CROSS);
          g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(1, t); g.gain.linearRampToValueAtTime(0, t + CROSS);
        } catch (e) {}
        setTimeout(function () { try { cur.pause(); } catch (e2) {} it.active = okey; it.handing = false; }, CROSS * 1000 + 80);
      }
    });
  };
  Loops.prototype.dispose = function (id) {
    var it = this.items[id]; if (!it) return;
    try { it.a.pause(); it.b.pause(); it.a.removeAttribute("src"); it.b.removeAttribute("src"); it.a.load(); it.b.load(); } catch (e) {}
    try { it.gain.disconnect(); it.ga.disconnect(); it.gb.disconnect(); } catch (e) {}
    delete this.items[id];
  };
  Loops.prototype.disposeAll = function () { var self = this; Object.keys(this.items).forEach(function (id) { self.dispose(id); }); clearInterval(this.timer); this.timer = 0; };

  /* ---------- preferences: favourites, per-sound volume, master volume, sleep timer ---------- */
  var P = {
    prefs: function () { var p = RW.load("soundscapes.prefs", {}) || {}; return { favorites: Array.isArray(p.favorites) ? p.favorites : [], volumes: p.volumes && typeof p.volumes === "object" ? p.volumes : {}, master: typeof p.master === "number" ? p.master : 0.9 }; },
    save: function (p) { RW.save("soundscapes.prefs", p); }
  };
  var E = new Engine(), L = new Loops(E), on = {}, fallback = {};
  L.isOn = function (id) { return !!on[id]; }
  function level(id) { var v = P.prefs().volumes[id]; return typeof v === "number" ? v : 0.8; }
  L.failHandler = function (id) {
    if (!on[id] || fallback[id]) return;
    fallback[id] = true;          // the recording could not play: synthesise the category instead
    L.dispose(id);
    E.levels[id] = level(id);
    E.play(id);
    if (SS.onFallback) SS.onFallback(id);
  };
  var SS = RW.Soundscapes = {
    sounds: SOUNDS, engine: E, loops: L, maxMix: MAX_MIX, crossfade: CROSS,
    /** Ids currently sounding (on this display). */
    playing: function () { return Object.keys(on).filter(function (id) { return on[id]; }); },
    isPlaying: function (id) { return !!on[id]; },
    /** Starts (fade in) or stops (fade out) one sound. Returns whether it is sounding now. */
    toggle: function (id, secs) {
      if (!byId(id)) return false;
      if (on[id]) { this.stop(id, secs == null ? 0.7 : secs); return false; }
      this.start(id, secs == null ? 1.2 : secs); return !!on[id];
    },
    start: function (id, secs) {
      if (on[id] || !byId(id)) return on[id];
      if (fallback[id]) { E.levels[id]=level(id); if(E.play(id)) on[id]=true; return !!on[id]; }
      if (Object.keys(on).length >= MAX_MIX) return false;   // single playback always available
      var ok = L.play(id, level(id), secs);
      if (!ok && !fallback[id]) { fallback[id] = true; E.levels[id] = level(id); ok = E.play(id); }
      on[id] = !!ok;
      if (!ok) delete on[id];
      return ok;
    },
    stop: function (id, secs) {
      if (!on[id]) return;
      on[id] = false; delete on[id];
      if (fallback[id]) E.stop(id, secs); else L.pause(id, secs);
    },
    /** True when a category is being synthesised (its recording could not play). */
    isFallback: function (id) { return !!fallback[id]; },
    setVolume: function (id, v) { var p = P.prefs(); p.volumes[id] = v; P.save(p); E.levels[id] = v; L.setLevel(id, v, 0.15); if (E.playing[id]) E.fadeTo(id, v, 0.15); },
    setMaster: function (v) { var p = P.prefs(); p.master = v; P.save(p); if (E.master) E.master.gain.value = v; },
    favorites: function () { return P.prefs().favorites; },
    favorite: function (id, onFav) { var p = P.prefs(); p.favorites = p.favorites.filter(function (x) { return x !== id; }); if (onFav) p.favorites.push(id); P.save(p); },
    stopAll: function (fade) { var self = this; this.playing().forEach(function (id) { self.stop(id, fade); }); },
    /** Everything that sounds stops after ms (a gradual fade): the sleep timer. 0 cancels. */
    sleepIn: null,
    setSleep: function (ms) {
      clearTimeout(this._sleepT); this._sleepT = null; this.sleepIn = ms ? Date.now() + ms : null;
      if (ms) { var self = this; this._sleepT = setTimeout(function () { self.sleepIn = null; self.stopAll(6); if (SS.onSleep) SS.onSleep(); }, ms); }
      if (SS.onSleepChange) SS.onSleepChange();
    },
    /** Other places the sound could play: Home Assistant media players that can play a URL. The recordings are
        served by this add-on behind Home Assistant's sign-in, so only this display can reach them; the list stays
        empty until an add-on exposes a reachable stream, and the control is then shown. */
    outputs: function () { return [{ id: "local", label: tr("This display"), local: true }]; },
    dispose: function () { this.stopAll(0); L.disposeAll(); E.dispose(); }
  };
  if (E.master) E.master.gain.value = P.prefs().master;

  /* ---------- the bokeh field: soft circles in the highlighted sound's colours ---------- */
  /* each: [x %, y %, size (vmax), colour index, drift] */
  var FIELD = [[8, 18, 48, 2, "a"], [58, -8, 60, 0, "b"], [72, 54, 54, 1, "c"], [-10, 66, 52, 1, "b"], [34, 72, 40, 2, "a"], [44, 30, 30, 0, "c"], [86, 22, 34, 1, "a"], [18, 44, 22, 0, "b"]];
  function fieldHTML(tint, bg) {
    var h = '<i class="ss-base" style="background:radial-gradient(120% 100% at 30% 0%,' + bg[0] + ' 0%,' + bg[1] + ' 100%)"></i>';
    FIELD.forEach(function (b) {
      var c = tint[b[3] % tint.length];
      h += '<i class="ss-orb drift-' + b[4] + '" style="left:' + b[0] + '%;top:' + b[1] + '%;width:' + b[2] + 'vmax;height:' + b[2] + 'vmax;background:radial-gradient(circle at 50% 50%,' + c + ' 0%,' + c + 'b8 24%,' + c + '59 46%,' + c + '00 70%)"></i>';
    });
    return h;
  }
  function reduced() { return document.documentElement.classList.contains("reduce"); }

  /* ---------- the page ---------- */
  function soundscapesPage(inner, layer) {
    var W = RW.W, H = RW.H, m = Math.min(W, H), portrait = H > W;
    inner.classList.add("ss-root");
    var root = RW.el("div", "ss"), bgA = RW.el("div", "ss-bg"), bgB = RW.el("div", "ss-bg"), list = RW.el("div", "ss-list"), play = RW.el("div", "ss-play"), front = bgA, back = bgB;
    var prefs = P.prefs(), view = null, hi = byId("ocean") || SOUNDS[0], closing = false;
    root.appendChild(bgA); root.appendChild(bgB); root.appendChild(list); root.appendChild(play); root.appendChild(RW.el("div", "ss-home"));
    inner.appendChild(root);
    function paint(bg, s) { bg.innerHTML = fieldHTML(s.tint, s.bg); }
    paint(front, hi);
    bgB.classList.add("back");
    /* the highlighted sound colours the field; a change crossfades the two layers */
    function highlight(s, instant) {
      if (!s) return;
      var changed = s !== hi, old = hi; hi = s;
      if (changed) {
        paint(back, s);
        back.classList.remove("back"); front.classList.add("back");
        var t = front; front = back; back = t;
        if (instant || reduced()) { front.style.transition = "none"; back.style.transition = "none"; setTimeout(function () { front.style.transition = ""; back.style.transition = ""; }, 20); }
      }
      Array.prototype.forEach.call(list.children, function (li) { li.classList.toggle("hi", li.getAttribute("data-id") === s.id); li.setAttribute("aria-selected", li.getAttribute("data-id") === s.id ? "true" : "false"); });
      if (changed && SS.onHighlight) SS.onHighlight(s, old);
    }
    /* the list */
    list.setAttribute("role", "listbox"); list.setAttribute("aria-label", tr("Soundscapes"));
    SOUNDS.forEach(function (s) {
      var b = document.createElement("button"); b.type = "button"; b.className = "ss-item"; b.setAttribute("data-id", s.id); b.setAttribute("role", "option"); b.setAttribute("aria-selected", "false");
      b.innerHTML = '<span class="ss-dot" aria-hidden="true"></span><span class="ss-name">' + esc(tr(s.name)) + '</span>';
      b.addEventListener("click", function () { highlight(s); open(s, true); });
      b.addEventListener("contextmenu", function (e) { e.preventDefault(); toggleFavorite(s.id); });   // a long press on a touch display
      list.appendChild(b);
    });
    function toggleFavorite(id) {
      var fav = P.prefs().favorites.indexOf(id) >= 0; SS.favorite(id, !fav);
      var li = list.querySelector('[data-id="' + id + '"]'); if (li) li.classList.toggle("fav", !fav);
    }
    function markPlaying() {
      Array.prototype.forEach.call(list.children, function (li) { li.classList.toggle("playing", !!on[li.getAttribute("data-id")]); });
    }
    /* which name sits at the middle of the display colours the field */
    var scrollT = 0;
    function nearest() {
      var mid = list.getBoundingClientRect().top + list.clientHeight / 2, best = null, d = 1e9;
      Array.prototype.forEach.call(list.children, function (li) {
        var r = li.getBoundingClientRect(), dd = Math.abs(r.top + r.height / 2 - mid);
        if (dd < d) { d = dd; best = li; }
      });
      return best ? byId(best.getAttribute("data-id")) : null;
    }
    list.addEventListener("scroll", function () { clearTimeout(scrollT); scrollT = setTimeout(function () { highlight(nearest()); }, 40); }, { passive: true });
    function scrollTo(s, smooth) {
      var li = list.querySelector('[data-id="' + s.id + '"]'); if (!li) return;
      var top = li.offsetTop - (list.clientHeight - li.offsetHeight) / 2;
      if (list.scrollTo) list.scrollTo({ top: Math.max(0, top), behavior: smooth && !reduced() ? "smooth" : "auto" }); else list.scrollTop = top;
    }
    /* ---------- the playback page ---------- */
    var cur = null, volumePanel = null;
    function outsideVolume(e) {
      if (volumePanel && !volumePanel.hud.hidden && !volumePanel.hud.contains(e.target) && !volumePanel.button.contains(e.target)) volumePanel.show(false);
    }
    document.addEventListener("pointerdown", outsideVolume, true);
    function open(s, autoplay) {
      cur = s; view = "play"; highlight(s);
      paint(bgA, s); paint(bgB, s);
      play.innerHTML =
        '<button type="button" class="ss-circle ss-close" aria-label="' + esc(tr("Back to Soundscapes")) + '">' + icon("chevron.left", 24) + '</button>' +
        '<div class="ss-capsule">' +
          '<button type="button" class="ss-cap-btn ss-output" aria-label="' + esc(tr("Sound output")) + '">' + icon("airplay.audio", Math.round(m * .022)) + '</button>' +
          '<button type="button" class="ss-cap-btn ss-timer' + (SS.sleepIn ? " on" : "") + '" aria-label="' + esc(tr("Sleep timer")) + '">' + icon("timer", Math.round(m * .022)) + '</button>' +
          '<button type="button" class="ss-cap-btn ss-volume-btn" aria-label="'+esc(tr("Volume"))+'" aria-expanded="false" aria-controls="ss-volume-menu">'+icon("speaker.wave.2.fill",22)+'</button></div>'+
        '<div class="ss-hud" id="ss-volume-menu" hidden>'+
          '<div class="ss-device">'+RW.appIconArt("soundscapes",20/RW.S)+'<strong>'+esc(SS.outputs()[0].label)+'</strong></div>'+
          '<div class="ss-hud-row"><button type="button" class="ss-low" aria-label="'+esc(tr("Mute"))+'"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M4 9H8L15 3V21L8 15H4Z"/></svg></button>'+
          '<span class="ss-meter"><input type="range" min="0" max="1" step="0.01" class="ss-vol-input" aria-label="' + esc(tr("Volume")) + '" value="' + level(s.id) + '"></span>'+
          '<button type="button" class="ss-high" aria-label="'+esc(tr("Increase volume"))+'">'+icon("speaker.wave.2.fill",21)+'</button></div></div>'+
        '<div class="ss-sheet" hidden></div>' +
        '<h2 class="ss-title">' + esc(tr(s.name)) + '</h2>' +
        '<p class="ss-sub">' + esc(tr(s.detail)) + (SS.isFallback(s.id) ? ' · ' + esc(tr("Synthesised")) : '') + '</p>' +
        '<button type="button" class="ss-circle ss-toggle" aria-label="' + esc(tr("Play")) + '">' + icon("play.fill", Math.round(m * .04)) + '</button>';
      var sheet = play.querySelector(".ss-sheet"), vol = play.querySelector(".ss-vol-input"), toggle = play.querySelector(".ss-toggle");
      function syncToggle() {
        var playing = !!on[s.id];
        toggle.innerHTML = icon(playing ? "pause.fill" : "play.fill", Math.round(m * .04));
        toggle.setAttribute("aria-label", playing ? tr("Pause") : tr("Play")); toggle.classList.toggle("on", playing);
        play.querySelector(".ss-sub").textContent = tr(s.detail) + (SS.isFallback(s.id) ? " · " + tr("Synthesised") : "");
      }
      function closeSheet() { sheet.hidden = true; }
      function openSheet(html) { reveal(false); sheet.innerHTML = html; sheet.hidden = false; }
      play.querySelector(".ss-close").addEventListener("click", function (e) { e.stopPropagation(); closeSheet(); close(); });
      toggle.addEventListener("click", function (e) { e.stopPropagation(); SS.toggle(s.id,0); syncToggle(); markPlaying(); });
      var hud=play.querySelector(".ss-hud"), volumeButton=play.querySelector(".ss-volume-btn"), low=play.querySelector(".ss-low"), previous=+vol.value||.6;
      function reveal(visible){
        hud.hidden=!visible;
        volumeButton.setAttribute("aria-expanded",String(visible));
      }
      volumeButton.addEventListener("click",function(){closeSheet();reveal(hud.hidden);});
      low.addEventListener("click",function(){
        if(+vol.value){previous=+vol.value;vol.value=0;}else vol.value=previous;
        adjust();
      });
      play.querySelector(".ss-high").addEventListener("click",function(){vol.value=Math.min(1,+vol.value+.0625);adjust();});
      function showLevel(){
        low.setAttribute("aria-label",tr(+vol.value?"Mute":"Unmute"));
        low.setAttribute("aria-pressed",String(+vol.value===0));
        var percent=Math.round(100*vol.value)+"%";
        vol.style.setProperty("--ss-fill",percent);
        vol.setAttribute("aria-valuetext",percent);
      }
      showLevel();
      function adjust(){ showLevel(); SS.setVolume(s.id, +vol.value); }
      vol.addEventListener("input",adjust); vol.addEventListener("change",adjust);
      volumePanel = {hud:hud,button:volumeButton,show:reveal,open:function(){closeSheet();reveal(true);}};
      play.querySelector(".ss-timer").addEventListener("click", function (e) {
        e.stopPropagation();
        if (!sheet.hidden && sheet.getAttribute("data-kind") === "timer") { closeSheet(); return; }
        var opts = [[0, "Off"], [15, "15 min"], [30, "30 min"], [45, "45 min"], [60, "1 hour"], [120, "2 hours"]], now = SS.sleepIn ? SS.sleepIn - Date.now() : 0;
        openSheet('<div class="ss-sheet-title">' + esc(tr("Sleep timer")) + '</div>' + opts.map(function (o) {
          var on = o[0] ? (now > 0 && Math.abs(now - o[0] * 60000) < 60000) : !SS.sleepIn;
          return '<button type="button" class="ss-row' + (on ? " on" : "") + '" data-min="' + o[0] + '"><span>' + esc(tr(o[1])) + '</span>' + (on ? icon("checkmark", Math.round(m * .02)) : "") + '</button>';
        }).join(""));
        sheet.setAttribute("data-kind", "timer");
      });
      play.querySelector(".ss-output").addEventListener("click", function (e) {
        e.stopPropagation();
        if (!sheet.hidden && sheet.getAttribute("data-kind") === "output") { closeSheet(); return; }
        var outs = SS.outputs() || [], h = '<div class="ss-sheet-title">' + esc(tr("Sound output")) + '</div>';
        outs.forEach(function (o) { h += '<button type="button" class="ss-row on" data-out="' + esc(o.id) + '"><span>' + esc(o.label) + '</span>' + icon("checkmark", Math.round(m * .02)) + '</button>'; });
        openSheet(h); sheet.setAttribute("data-kind", "output");
      });
      sheet.addEventListener("click", function (e) {
        var r = e.target.closest("[data-min],[data-out]"); if (!r) return;
        e.stopPropagation();
        if (r.hasAttribute("data-min")) { SS.setSleep(+r.getAttribute("data-min") * 60000); closeSheet(); play.querySelector(".ss-timer").classList.toggle("on", !!SS.sleepIn); }
        else closeSheet();
      });
      syncToggle();
      if (autoplay && !on[s.id]) { SS.stopAll(0); SS.start(s.id); syncToggle(); markPlaying(); }
      root.classList.add("in-play"); inner.classList.add("hm-playing");
      play.classList.add("show");
      setTimeout(function () { try { toggle.focus({ preventScroll: true }); } catch (e) {} }, 50);
    }
    function close() {
      view = "list"; cur = null; volumePanel = null;
      play.classList.remove("show"); root.classList.remove("in-play"); inner.classList.remove("hm-playing");
      setTimeout(function () { if (view === "list") play.innerHTML = ""; }, reduced() ? 0 : 400);
      markPlaying();
      scrollTo(hi, false);
    }
    function onKey(e) {
      if (e.target && e.target.closest && e.target.closest(".hm-home,.hm-exit")) return;
      if (closing) return;
      if (view === "play" && volumePanel) {
        // The OS owns output gain. A forwarded hardware event only reveals the app mixer.
        if (/^(Audio)?Volume(Up|Down|Mute)$/.test(e.key)) { volumePanel.open(); return; }
        if (e.key === "Escape" && !volumePanel.hud.hidden) {
          e.preventDefault(); volumePanel.show(false); volumePanel.button.focus(); return;
        }
      }
      if (e.key === "Escape") { e.preventDefault(); if (view === "play") close(); else if (layer.close) layer.close(); return; }
      if (view === "play" && e.target && e.target.closest && e.target.closest("button,input")) return;
      if (view === "play") { if (e.key === " " || e.key === "Enter") { e.preventDefault(); var t = play.querySelector(".ss-toggle"); if (t) t.click(); } return; }
      var i = SOUNDS.indexOf(hi);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); var n = SOUNDS[Math.max(0, Math.min(SOUNDS.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))]; if (n) { highlight(n); scrollTo(n, true); } }
      else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(hi, true); }
    }
    document.addEventListener("keydown", onKey);
    SS.onHighlight = function () {};
    SS.onFallback = function (id) { if (view === "play" && cur && cur.id === id) markPlaying(); };
    SS.onSleep = function () { if (view === "play") { var t = play.querySelector(".ss-timer"); if (t) t.classList.remove("on"); markPlaying(); } };
    markPlaying();
    Array.prototype.forEach.call(list.children, function (li) { li.classList.toggle("fav", P.prefs().favorites.indexOf(li.getAttribute("data-id")) >= 0); });
    var start = SS.playing()[0] || hi;
    highlight(start, true); scrollTo(start, false);
    layer.down = function () { return null; };
    layer.willClose = function () { closing = true; document.removeEventListener("pointerdown",outsideVolume,true); volumePanel=null; clearTimeout(scrollT); SS.setSleep(0); SS.stopAll(0); document.removeEventListener("keydown", onKey); SS.onHighlight = SS.onFallback = SS.onSleep = null; };
    layer.relayout = function () { var v = view, c = cur; layer.closing = true; App.pop(layer); App.openScreen("soundscapes", null); };
  }
  App.screens.soundscapes = [soundscapesPage, "rgb(8,10,14)", false];
  RW.registerApp("soundscapes", { title: tr("Soundscapes"), open: function (r) { App.openScreen("soundscapes", r || null); } });
  RW.harnessHooks = RW.harnessHooks || [];
  RW.harnessHooks.push({ when: function (p) { return p.mediaapp === "soundscapes"; }, run: function () { App.openScreen("soundscapes", null); } });
})();
