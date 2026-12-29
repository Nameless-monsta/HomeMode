/* HomeMode Night Mode — the whole interface as Apple's StandBy does at night: the screen dims
   and shows items with a red tint so it's not intrusive in a dark room (Apple, "Use StandBy on
   iPhone"). One red-monochrome filter over the stage keeps the typography, geometry, layouts and
   clock faces exactly as they are; wallpapers and bright surfaces are dimmed rather than hidden.
   Activation is configurable: by hand, on a schedule (across midnight), sunset to sunrise
   (HA's sun.sun), or any Home Assistant entity (a Companion-app sensor, a Shortcut-driven
   input_boolean, an automation). Stored with RW.save("nightMode") in this display's browser,
   like the other display preferences. Plain ES5 for old Safari. */
(function () {
  "use strict";
  var RW = window.RW;
  var MODES = ["manual", "schedule", "sun", "entity"];

  function defaults() { return { enabled: false, mode: "manual", start: 22, end: 7, entity: null, intensity: 55, autoReturn: true, on: false, pinned: false }; }
  /** The stored configuration, normalized (unknown keys dropped, values clamped). */
  function settings() {
    var c = RW.load("nightMode", null) || {}, d = defaults();
    if (MODES.indexOf(c.mode) < 0) c.mode = "manual";
    if (typeof c.enabled !== "boolean") c.enabled = d.enabled;
    c.start = clampHour(c.start, d.start); c.end = clampHour(c.end, d.end);
    c.intensity = isFinite(c.intensity) ? Math.max(0, Math.min(100, +c.intensity)) : d.intensity;
    if (c.entity != null && (typeof c.entity !== "string" || !/^([a-z0-9_]+)\.[a-z0-9_]+$/.test(c.entity))) c.entity = null;
    if (typeof c.autoReturn !== "boolean") c.autoReturn = d.autoReturn;
    if (typeof c.on !== "boolean") c.on = d.on;
    if (typeof c.pinned !== "boolean") c.pinned = d.pinned;
    return c;
  }
  function clampHour(v, d) { return isFinite(v) ? Math.max(0, Math.min(23, Math.floor(+v))) : d; }
  function put(c) { RW.save("nightMode", c); NM.apply(); return c; }

  var run = { lastSource: null, override: null, previewUntil: 0, timer: 0 };

  function inWindow(start, end) {
    var h = new Date().getHours();
    return start > end ? (h >= start || h < end) : (h >= start && h < end);
  }
  /** What the activation source alone says (no override, no master switch). */
  function sourceActive(c) {
    c = c || settings();
    if (c.mode === "manual") return c.on;
    if (c.mode === "schedule") return inWindow(c.start, c.end);
    if (c.mode === "sun") {
      var s = RW.Home && RW.Home.states ? RW.Home.states["sun.sun"] : null;
      return !!(s && s.state === "below_horizon");
    }
    if (c.mode === "entity") {
      var e = RW.Home && RW.Home.states ? RW.Home.states[c.entity] : null;
      return !!(e && e.state === "on");
    }
    return false;
  }

  var NM = RW.NightMode = {
    settings: settings,
    sourceActive: function (c) { return sourceActive(c); },   // exposed for tests
    /** Night Mode is on now: enabled, not in a preview gap, plus the source (or its override/pin). */
    active: function () {
      if (RW.params.nightmode === "0") return false;
      if (RW.params.nightmode) return true;                    // ?nightmode=1: the test/screenshot harness
      var c = settings();
      if (run.previewUntil && Date.now() < run.previewUntil) return true;   // Settings' Preview works before Night Mode is enabled
      if (!c.enabled) return false;
      var src = sourceActive(c);
      // a source change ends a manual override (with auto-return on, the display follows the source again)
      if (run.lastSource != null && run.lastSource !== src) run.override = null;
      run.lastSource = src;
      if (run.previewUntil && Date.now() < run.previewUntil) return true;
      if (c.mode === "manual") return c.on;
      if (!c.autoReturn && c.pinned) return true;               // no auto-return: stays red until turned off
      return run.override != null ? run.override : src;
    },
    /** The manual toggle (Control Centre, Settings, the Siri AI app): what it does depends on the mode. */
    toggle: function () {
      var c = settings(), now = this.active(), next = !now;
      if (!c.enabled) c.enabled = true;         // the manual control also brings the setting on
      if (c.mode === "manual") { c.enabled = next; c.on = next; c.pinned = false; run.override = null; }
      else {
        // scheduled/sun/entity: an override this way until the source itself changes; without auto-return it stays on
        run.lastSource = sourceActive(c);
        run.override = next;
        c.pinned = next && !c.autoReturn;
      }
      put(c);
      return next;
    },
    set: function (k, v) {
      var c = settings();
      if (["entity","start","end","autoReturn"].indexOf(k) >= 0) { run.override = null; c.pinned = false; }
      if (k === "entity") c.entity = v || null;
      else if (k === "mode") { c.mode = MODES.indexOf(v) >= 0 ? v : "manual"; if (c.mode === "manual") c.on = c.enabled; c.pinned = false; run.override = null; run.lastSource = null; }
      else if (k === "intensity") c.intensity = Math.max(0, Math.min(100, +v || 0));
      else if (k === "autoReturn") c.autoReturn = !!v;
      else if (k === "on") { c.on = !!v; c.pinned = false; run.override = null; }
      else if (k === "enabled") { c.enabled = !!v; if (c.mode === "manual") c.on = c.enabled; c.pinned = false; run.override = null; }
      else if (k === "start" || k === "end") c[k] = clampHour(v, c[k]);
      put(c);
    },
    /** Which entity states can drive Night Mode, for the Settings picker. */
    entityOptions: function () {
      var out = [], H = RW.Home;
      for (var k in (H && H.states) || {}) {
        var dom = k.split(".")[0];
        if (["input_boolean", "switch", "binary_sensor"].indexOf(dom) >= 0) {
          var s = H.states[k], nm = (s.attributes && s.attributes.friendly_name) || k;
          out.push([nm + " · " + s.state, k]);
        }
      }
      out.sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });
      return out;
    },
    /** The entity's live state for the Settings row, or "" when it cannot be read. */
    entityState: function () {
      var c = settings(), H = RW.Home;
      if (!c.entity || !H || !H.states || !H.states[c.entity]) return "";
      return H.states[c.entity].state;
    },
    /** Preview from Settings: on for `ms`, then back to whatever the configuration says. */
    preview: function (ms) {
      run.previewUntil = Date.now() + (ms || 15000);
      NM.apply();
      clearTimeout(run.previewT);
      run.previewT = setTimeout(function () { run.previewUntil = 0; NM.apply(); }, ms || 15000);
    },
    endPreview: function () { run.previewUntil = 0; clearTimeout(run.previewT); NM.apply(); },
    previewing: function () { return !!run.previewUntil && Date.now() < run.previewUntil; },

    /* ---------- the appearance itself ---------- */
    /** Applies/removes the night appearance on <html>. The filter lives in CSS; the intensity sets its variables. */
    apply: function () {
      var on = NM.active(), root = document.documentElement;
      RW.toggleClass(root, "night-mode", on);
      // brightness over the red monochrome: 100 % ≈ 0.72 of the light, 0 % ≈ 0.34 — StandBy-dim, still readable
      if (root.style && root.style.setProperty) root.style.setProperty("--nm-brightness", (0.34 + 0.38 * (settings().intensity / 100)).toFixed(3));
      // Keep automatic mode status current when a schedule or HA entity changes while Settings is open.
      if (document.querySelectorAll && RW.tr) {
        var items = document.querySelectorAll("[data-nm-status]");
        for (var i = 0; i < items.length; i++) items[i].textContent = RW.tr(on ? "Active now" : "Waiting for activation");
        var actions = document.querySelectorAll('[data-act="nmToggle"]');
        for (var j = 0; j < actions.length; j++) {
          var label = RW.tr(on ? "Turn Off Now" : "Turn On Now");
          var target = actions[j].querySelector(".st-tx");
          if (target) target.textContent = label;
          actions[j].setAttribute("aria-label", label);
        }
      }
    }
  };

  /* ---------- the clocks that keep it current ---------- */
  function recheck() { if (NM.active() !== document.documentElement.classList.contains("night-mode")) NM.apply(); }
  (function loop() { run.timer = setTimeout(function () { recheck(); loop(); }, 20000); })();
  document.addEventListener("visibilitychange", function () { if (!document.hidden) recheck(); });
  if (RW.Home && RW.Home.onEntity) {
    // sunset-to-sunrise and entity triggers are HA state: re-evaluate whenever any entity changes
    RW.Home.onEntity(function () { recheck(); });
  }
  NM.apply();
})();
