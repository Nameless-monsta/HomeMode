/* HomeMode: Pixel Shift (Display Protection).
   Moves the whole HomeMode stage by a few CSS pixels every few minutes, as static-image reduction does on TVs and signage:
   absolute offsets from the original centre (never cumulative, so nothing drifts), a shuffled bag of positions on both axes
   (no repeated position), a random 2–5 minute interval, and the transform only (compositor work, nothing per frame).
   The stage is also scaled by a hair so the picture overscans the viewport: a shift never shows an uncovered edge.
   One shared scheduler; the same per-display preference (browser storage, like the other display settings) serves the
   setup step and Settings → Display & Brightness. Paused when hidden, in setup, while editing, during a touch or with the
   keyboard up; resumed from now (missed shifts are not replayed). Off: timers cancelled, the stage restored at once.
   It may help reduce image retention; it cannot prevent burn-in, and the copy never says so. ES5. */
(function () {
  "use strict";
  var RW = window.RW, App = RW.App;
  if (!RW || RW.PixelShift) return;
  var KEY = "pixelShift";
  var AMPLITUDES = [["subtle", "Subtle", 2], ["standard", "Standard", 4], ["enhanced", "Enhanced", 6]];
  var MIN_MS = 2 * 60 * 1000, MAX_MS = 5 * 60 * 1000, EASE_S = 1.6, RECHECK_MS = 5000, QUIET_MS = 2000;
  // a test may shorten the interval (?pixshift=<ms> or <minMs>-<maxMs>) or drive the clock (useClock)
  var clock = { now: function () { return Date.now(); }, set: function (fn, ms) { return setTimeout(fn, ms); }, clear: function (t) { clearTimeout(t); }, rnd: Math.random };
  var range = null, m = /^(\d+)(?:-(\d+))?$/.exec(RW.params.pixshift || "");
  if (m) { var a0 = +m[1], a1 = m[2] ? +m[2] : a0; range = [Math.min(a0, a1), Math.max(a0, a1)]; }

  function amp(id) { for (var i = 0; i < AMPLITUDES.length; i++) if (AMPLITUDES[i][0] === id) return AMPLITUDES[i]; return AMPLITUDES[0]; }
  function reduced() { return document.documentElement.classList.contains("reduce") || !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); }
  var S = {
    stage: null, x: 0, y: 0, k: 1, shifted: false, paused: "starting", nextAt: 0,
    timer: null, bag: [], last: null, count: 0, log: [],

    /** The validated preference: { enabled, amplitude }. Default on, Subtle (nothing saved: a new display, or one upgraded from 1.0.0). */
    settings: function () {
      var v = RW.load(KEY, null) || {};
      return { enabled: v.enabled !== false, amplitude: amp(v.amplitude)[0] };
    },
    set: function (patch) {
      var v = RW.load(KEY, null) || {};
      if (patch && typeof patch === "object") {
        if (patch.enabled != null) v.enabled = !!patch.enabled;
        if (patch.amplitude != null && amp(patch.amplitude)[0] === patch.amplitude) v.amplitude = patch.amplitude;
        RW.save(KEY, v);
      }
      S.apply(); return S.settings();
    },
    amplitudePx: function () { return amp(S.settings().amplitude)[2]; },
    options: function () { return AMPLITUDES.map(function (a) { return [RW.tr(a[1]) + " ±" + a[2], a[0]]; }); },
    label: function () { return RW.tr(amp(S.settings().amplitude)[1]) + " ±" + amp(S.settings().amplitude)[2]; },
    /** The interval in whole minutes, [least, most], for a sentence. */
    minutes: function () { return [Math.round((range ? range[0] : MIN_MS) / 60000), Math.round((range ? range[1] : MAX_MS) / 60000)]; },
    reducedMotion: reduced,

    /* ---------- where the stage is ---------- */
    /** The overscan: the stage is drawn a little larger than the viewport, by the amplitude and a pixel of margin. */
    factor: function () {
      var stage = S.stage, vw = stage && stage.clientWidth ? stage.clientWidth : (RW.vw || 1024), vh = stage && stage.clientHeight ? stage.clientHeight : (RW.vh || 768);
      return 1 + 2 * (S.amplitudePx() + 1) / Math.max(1, Math.min(vw, vh));
    },
    /** Canvas-space CSS px from a screen point (the inverse of the stage transform). While a shift is gliding, the live
        matrix is read, so a finger that lands mid-move is mapped where the picture really is. */
    mapPoint: function (sx, sy) {
      var x = S.x, y = S.y, k = S.k;
      if (S.gliding && S.stage) {
        var m2 = /matrix\(([-\d.e]+),\s*([-\d.e]+),\s*([-\d.e]+),\s*([-\d.e]+),\s*([-\d.e]+),\s*([-\d.e]+)\)/.exec(getComputedStyle(S.stage).webkitTransform || getComputedStyle(S.stage).transform || "");
        if (m2 && isFinite(+m2[1]) && isFinite(+m2[5]) && isFinite(+m2[6])) { k = +m2[1]; x = +m2[5]; y = +m2[6]; }
      }
      var cx = (RW.vw || 0) / 2 * (1 - k), cy = (RW.vh || 0) / 2 * (1 - k);
      return { x: (sx - x - cx) / k, y: (sy - y - cy) / k };
    },
    /** Screen CSS px from a canvas-space point (the transform itself). */
    toScreen: function (x, y) { return { x: S.x + (RW.vw || 0) / 2 * (1 - S.k) + x * S.k, y: S.y + (RW.vh || 0) / 2 * (1 - S.k) + y * S.k }; },
    paint: function (immediate) {
      var st = S.stage && S.stage.style; if (!st) return;
      var anim = !immediate && !reduced();
      st.webkitTransition = st.transition = anim ? "-webkit-transform " + EASE_S + "s ease-in-out, transform " + EASE_S + "s ease-in-out" : "none";
      if (S.shifted) st.webkitTransform = st.transform = "translate(" + S.x.toFixed(2) + "px," + S.y.toFixed(2) + "px) scale(" + S.k.toFixed(5) + ")";
      else { st.webkitTransform = st.transform = ""; S.x = 0; S.y = 0; }
      RW.toggleClass(document.documentElement, "hv-pixel-shift", S.shifted);
      clearTimeout(S.glideT);
      if (anim) { S.gliding = true; S.glideT = setTimeout(function () { S.gliding = false; }, EASE_S * 1000 + 80); } else S.gliding = false;
    },
    /** Applies the preference: off restores the stage at once and cancels everything; on schedules (a fresh interval when asked). */
    apply: function () {
      var c = S.settings(), was = S.shifted, wasAmp = S.applied;
      S.k = S.factor();
      if (!c.enabled) { S.cancel(); S.shifted = false; S.paused = "off"; S.bag = []; S.last = null; S.applied = null; S.paint(true); if (was) log("off: restored"); return; }
      if (wasAmp && wasAmp !== c.amplitude) {
        // an intensity change (RC1 audit §3, reproduced on WIP2): the old list and place are against the old bounds.
        // The picture is brought inside the new overscan first (the paint below shows the clamped place), then moves fresh.
        S.bag = []; S.last = null;
        var A = S.amplitudePx();
        S.x = Math.max(-A, Math.min(A, S.x)); S.y = Math.max(-A, Math.min(A, S.y));
      }
      S.applied = c.amplitude;
      if (S.shifted) S.paint(false);   // an amplitude change: the overscan changes, the clamped place shows at once
      if (!S.timer) S.schedule();
    },
    /** The 3 x 3 lattice round the centre; the corners twice, so most shifts move on both axes. Shuffled; the last place first. */
    refill: function () {
      var A = S.amplitudePx(), list = [], dx, dy, n, i, j, t;
      for (dx = -1; dx <= 1; dx++) for (dy = -1; dy <= 1; dy++) for (n = (dx && dy) ? 2 : 1; n > 0; n--) list.push([dx * A, dy * A]);
      for (i = list.length - 1; i > 0; i--) { j = Math.floor(clock.rnd() * (i + 1)); t = list[i]; list[i] = list[j]; list[j] = t; }
      var last = S.last || [0, 0];   // nothing yet: the picture sits at its origin, so the centre is the previous place
      if (list.length > 1 && list[list.length - 1][0] === last[0] && list[list.length - 1][1] === last[1]) { t = list[list.length - 1]; list[list.length - 1] = list[0]; list[0] = t; }   // the end is drawn first
      S.bag = list;
    },
    nextPos: function () {
      if (!S.bag.length) S.refill();
      var last = S.last || [0, 0], p = S.bag.pop();   // the first move leaves the origin: the centre is never its place
      while (p[0] === last[0] && p[1] === last[1] && S.bag.length) p = S.bag.pop();
      if (p[0] === last[0] && p[1] === last[1]) { S.refill(); p = S.bag.pop(); if (p[0] === last[0] && p[1] === last[1] && S.bag.length) p = S.bag.pop(); }   // the bag's last one: never twice
      S.last = p; return p;
    },
    /** Why nothing should move just now, or null. */
    busy: function () {
      if (document.hidden) return "hidden";
      if (RW.SetupFlow && RW.SetupFlow.active) return "setup";
      if ((App && App.editingNow) || (App && App.galleryOpen) || (RW.HomeScreen && RW.HomeScreen.editing)) return "editing";
      if (RW.Alias && RW.Alias.editing && RW.Alias.editing()) return "renaming";
      if (RW.Display && RW.Display.asleep) return "asleep";
      if (S.pointers > 0 || (App && clock.now() - (App.touchAt || 0) < QUIET_MS)) return "touch";
      var a = document.activeElement;   // the keyboard, or a control that has focus (keyboard and assistive navigation): it must not move
      if (a && a !== document.body && a !== document.documentElement && (!S.stage || S.stage.contains(a))) return "focus";
      return null;
    },
    schedule: function () {
      S.cancel();
      if (!S.settings().enabled) return;
      var lo = range ? range[0] : MIN_MS, hi = range ? range[1] : MAX_MS, ms = Math.floor(lo + clock.rnd() * (hi - lo + 1));
      S.nextAt = clock.now() + ms;
      S.timer = clock.set(S.fire, ms);
    },
    fire: function () {
      S.timer = null;
      if (!S.settings().enabled) { S.paused = "off"; return; }
      var why = S.busy();
      if (why) { S.paused = why; S.timer = clock.set(S.fire, RECHECK_MS); return; }   // paused: looked at again soon; nothing is replayed
      S.paused = null;
      S.shift(false);
      S.schedule();
    },
    shift: function (forced) {
      var p = S.nextPos();
      S.x = p[0]; S.y = p[1]; S.shifted = true; S.k = S.factor();
      S.paint(false);
      S.count++;
      log(forced ? "forced" : "shift");
    },
    cancel: function () { if (S.timer != null) { clock.clear(S.timer); S.timer = null; } S.nextAt = 0; },
    /** Puts the stage back to its original place now and cancels every timer (teardown; tests). */
    restore: function () { S.cancel(); S.shifted = false; S.x = 0; S.y = 0; S.bag = []; S.last = null; S.paint(true); },
    /** A pause reason may have gone (a finger lifted, a field blurred): a pending recheck happens at once, in its own time. */
    note: function () { if (S.timer && S.paused && !S.busy() && !document.hidden) S.schedule(); },
    pointers: 0,
    /** For Settings and tests: what the scheduler is doing now. */
    state: function () {
      var c = S.settings();
      return { enabled: c.enabled, amplitude: c.amplitude, amplitudePx: S.amplitudePx(), x: S.x, y: S.y, k: +S.k.toFixed(5), shifted: S.shifted, paused: S.paused, count: S.count,
        nextInMs: S.nextAt ? Math.max(0, S.nextAt - clock.now()) : null, intervalMs: range || [MIN_MS, MAX_MS], reducedMotion: reduced(), log: S.log.slice(-12) };
    },
    useClock: function (c) { if (c.now) clock.now = c.now; if (c.set) clock.set = c.set; if (c.clear) clock.clear = c.clear; if (c.rnd) clock.rnd = c.rnd; S.apply(); },
  };
  S._test = { force: function () { S.cancel(); S.shift(true); S.schedule(); }, restore: S.restore, refill: S.refill };
  function log(what) { S.log.push(clock.now() + " " + what + " " + S.x + "," + S.y); if (S.log.length > 40) S.log.splice(0, S.log.length - 40); }
  RW.PixelShift = S;

  /* ---------- wiring ---------- */
  function start() { S.stage = App.stage || document.getElementById("stage"); S.apply(); }
  // this file loads before main.js boots the app: the stage exists a moment later
  (function wait() { if (App && App.stage) start(); else setTimeout(wait, 60); })();
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) S.cancel();   // hidden: nothing moves; back: a fresh interval from now
    else if (S.settings().enabled && !S.timer) S.schedule();
  });
  ["focusin", "focusout", "keydown", "keyup"].forEach(function (ev) { document.addEventListener(ev, function () { setTimeout(S.note, 0); }, true); });
  // a finger or a mouse on the screen: whatever is under it must not move
  ["touchstart", "touchend", "touchcancel"].forEach(function (ev) {
    document.addEventListener(ev, function (e) { S.pointers = e && e.touches ? e.touches.length : 0; setTimeout(S.note, 0); }, { passive: true, capture: true });
  });
  ["mousedown", "mouseup"].forEach(function (ev, i) { document.addEventListener(ev, function () { S.pointers = i ? 0 : 1; setTimeout(S.note, 0); }, true); });
  // a resize or a turn: the overscan follows the new size, the place stays
  window.addEventListener("resize", function () { S.k = S.factor(); if (S.shifted) S.paint(true); });
  window.addEventListener("orientationchange", function () { setTimeout(function () { S.k = S.factor(); if (S.shifted) S.paint(true); }, 350); });
})();
