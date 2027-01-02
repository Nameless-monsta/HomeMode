/* HomeMode Web: what a display on the wall needs.
   - Keep awake (HomeViewApp.swift isIdleTimerDisabled): the Screen Wake Lock where Safari has it (iOS 16.4+), else a tiny silent
     looping inline video. Settings: Keep Screen On (Always, During the Day, Never; the day is outside the night hours of
     RW.load("nightMode")) and Sleep after (2, 5, 10 min, Never: the screen fades to black, a touch wakes it).
   - The doorbell (AppModel home.onDoorbell → LiveCameraView(ring: true) + Chime.doorbell() + a banner): an event entity
     (event_type pressed / ring), a binary sensor turning on, or the Home Assistant event rehome_doorbell opens the live camera
     full screen with a two-tone chime, for 60 s or until X.
   - Notifications (HomeAssistant.swift persistentNotifications / rehomeNotify → RootView BannerView): new persistent
     notifications and rehome_notify events as a glass banner at the top. Tap expands it; swipe up dismisses it (a persistent one
     in Home Assistant too).
   - Offline: a quiet "Reconnecting…" pill after 3 s ("Home Assistant is restarting" when it says so), tiles greyed while their
     state is older than the drop, and the last snapshot kept in localStorage so the next start draws at once.
   Flags: ?doorbell=1 (rings; =fallback uses the built-in camera view)  ?notify=1|expand|event  ?offline=1|restart|boot
   Plain ES5 for old Safari. */
(function () {
  "use strict";
  var RW = window.RW, App = RW.App, Home = RW.Home, px = RW.px, esc = RW.esc;
  var D = RW.Display = { asleep: false };

  function div(cls, html) { return RW.el("div", cls, html); }
  function now() { return Date.now(); }
  function closest(t, sel) { return t && t.closest ? t.closest(sel) : null; }
  function f(sz) { return "font-size:" + px(sz) + ";"; }
  var rootEl = null;
  /** Everything here draws in one fixed layer above the stage (its touches never reach the face's router). */
  function root() { if (!rootEl) { rootEl = div("de-root"); document.body.appendChild(rootEl); } return rootEl; }

  RW.addIcons({ "de.restart": "M20.99 4.35 20.83 4.03 20.6 3.84 20.32 3.75 19.96 3.81 18 5.69 17.12 4.95 16.15 4.32 14.57 3.63 12.88 3.25 11.73 3.18 10.58 3.26 8.89 3.65 7.31 4.36 6.35 4.99 5.48 5.74 5.29 6.08 5.27 6.36 5.36 6.64 5.63 6.91 6.19 7 8.06 5.65 9.62 4.99 11.52 4.68 13.44 4.87 14.57 5.22 15.42 5.63 16.94 6.75 15.09 8.65 15.01 9.15 15.33 9.62 15.75 9.75 20.35 9.74 20.78 9.53 20.99 9.1 21 4.43ZM16.75 17.81 15.52 18.56 14.18 19.06 12.28 19.32 10.85 19.19 9.03 18.6 7.8 17.87 7.06 17.25 8.91 15.36 8.97 14.78 8.61 14.34 8.25 14.25 3.7 14.25 3.26 14.44 3.01 14.85 3 19.57 3.22 20.03 3.6 20.24 3.9 20.24 4.23 20.08 6 18.31 7.58 19.52 8.59 20.05 9.66 20.45 10.77 20.7 11.9 20.81 13.97 20.65 15.36 20.26 16.68 19.65 18.1 18.65 18.59 18.18 18.71 17.92 18.64 17.36 18.2 17.01 17.63 17.07 17.12 17.51Z" });

  /* ================= settings ================= */
  var DEF = { keepOn: "always", sleepAfter: 0, doorbell: null, camera: null, chime: true, notify: true, sound: true };
  /** RW.load("screen") = { keepOn, sleepAfter (minutes, 0 = never), doorbell (null = automatic, "none", "event" or an entity),
      camera (null = automatic), chime, notify, sound }. */
  function prefs() { var p = RW.load("screen", null) || {}, o = {}, k; for (k in DEF) o[k] = p[k] !== undefined ? p[k] : DEF[k]; return o; }
  function setPref(k, v) { var p = RW.load("screen", null) || {}; p[k] = v; RW.save("screen", p); Awake.apply(); Sleep.schedule(); }
  D.prefs = prefs; D.setPref = setPref;

  /** The night schedule (RW.load("nightMode") = { on, start, end }, hours; "22:30" or minutes are read too). */
  function hourOf(v, def) {
    if (v == null || v === "") return def;
    if (typeof v === "number") return v > 24 ? v / 60 : v;
    var m = /^(\d{1,2})(?::(\d{2}))?/.exec(String(v));
    return m ? +m[1] + (m[2] ? +m[2] / 60 : 0) : def;
  }
  function nightHours() { var n = RW.load("nightMode", null) || {}; return { start: hourOf(n.start, 22), end: hourOf(n.end, 7) }; }
  D.isNightHours = function (d) {
    var n = nightHours(), s = n.start, e = n.end; d = d || new Date();
    var h = d.getHours() + d.getMinutes() / 60;
    if (s === e) return false;
    return s > e ? (h >= s || h < e) : (h >= s && h < e);
  };
  function hourText(h) { var d = new Date(); d.setHours(Math.floor(h), Math.round((h % 1) * 60), 0, 0); return RW.shortTime(d); }

  /* ================= keep awake ================= */
  var VIDEO_MP4 = "data:video/mp4;base64,AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAXZbW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAfQAAAPoAAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwAAAmt0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAPoAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAABAAAAAQAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAD6AAAAAAAABAAAAAAHjbWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAABAAAAAgABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAABjm1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAAU5zdGJsAAAAunN0c2QAAAAAAAAAAQAAAKphdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAABAAEABIAAAASAAAAAAAAAABFExhdmM2My4xLjEwMiBsaWJ4MjY0AAAAAAAAAAAAAAAAGP//AAAAMGF2Y0MBQsAe/+EAF2dCwB6mEXsBEAAAAwAQAAADAEDxYuEYAQAGaMhCAZSyAAAAEHBhc3AAAAABAAAAAQAAABRidHJ0AAAAAAAACowAAAAAAAAAGHN0dHMAAAAAAAAAAQAAAAQAACAAAAAAFHN0c3MAAAAAAAAAAQAAAAEAAAAcc3RzYwAAAAAAAAABAAAAAQAAAAEAAAABAAAAJHN0c3oAAAAAAAAAAAAAAAQAAAKFAAAACgAAAAoAAAAKAAAAIHN0Y28AAAAAAAAABAAABhwAAAixAAAIywAACOUAAAKZdHJhawAAAFx0a2hkAAAAAwAAAAAAAAAAAAAAAgAAAAAAAD6AAAAAAAAAAAAAAAABAQAAAAABAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAJGVkdHMAAAAcZWxzdAAAAAAAAAABAAA+gAAABAAAAQAAAAACEW1kaWEAAAAgbWRoZAAAAAAAAAAAAAAAAAAAH0AAAEKAVcQAAAAAAC1oZGxyAAAAAAAAAABzb3VuAAAAAAAAAAAAAAAAU291bmRIYW5kbGVyAAAAAbxtaW5mAAAAEHNtaGQAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAAYBzdGJsAAAAfnN0c2QAAAAAAAAAAQAAAG5tcDRhAAAAAAAAAAEAAAAAAAAAAAABABAAAAAAH0AAAAAAADZlc2RzAAAAAAOAgIAlAAIABICAgBdAFQAAAAAAH0AAAAE4BYCAgAUViFblAAaAgIABAgAAABRidHJ0AAAAAAAAH0AAAAE4AAAAIHN0dHMAAAAAAAAAAgAAABAAAAQAAAAAAQAAAoAAAAAoc3RzYwAAAAAAAAACAAAAAQAAAAEAAAABAAAAAgAAAAQAAAABAAAAWHN0c3oAAAAAAAAAAAAAABEAAAATAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAACRzdGNvAAAAAAAAAAUAAAYJAAAIoQAACLsAAAjVAAAI7wAAABpzZ3BkAQAAAHJvbGwAAAACAAAAAf//AAAAHHNiZ3AAAAAAcm9sbAAAAAEAAAARAAAAAQAAAGF1ZHRhAAAAWW1ldGEAAAAAAAAAIWhkbHIAAAAAAAAAAG1kaXJhcHBsAAAAAAAAAAAAAAAALGlsc3QAAAAkqXRvbwAAABxkYXRhAAAAAQAAAABMYXZmNjMuMS4xMDIAAAAIZnJlZQAAAv5tZGF03ABMYXZjNjMuMS4xMDIAAjBADgAAAnIGBf//btxF6b3m2Ui3lizYINkj7u94MjY0IC0gY29yZSAxNjUgcjMyMjIgYjM1NjA1YSAtIEguMjY0L01QRUctNCBBVkMgY29kZWMgLSBDb3B5bGVmdCAyMDAzLTIwMjUgLSBodHRwOi8vd3d3LnZpZGVvbGFuLm9yZy94MjY0Lmh0bWwgLSBvcHRpb25zOiBjYWJhYz0wIHJlZj0xNiBkZWJsb2NrPTE6MDowIGFuYWx5c2U9MHgxOjB4MTMxIG1lPXVtaCBzdWJtZT0xMCBwc3k9MSBwc3lfcmQ9MS4wMDowLjAwIG1peGVkX3JlZj0xIG1lX3JhbmdlPTI0IGNocm9tYV9tZT0xIHRyZWxsaXM9MiA4eDhkY3Q9MCBjcW09MCBkZWFkem9uZT0yMSwxMSBmYXN0X3Bza2lwPTEgY2hyb21hX3FwX29mZnNldD0tMiB0aHJlYWRzPTEgbG9va2FoZWFkX3RocmVhZHM9MSBzbGljZWRfdGhyZWFkcz0wIG5yPTAgZGVjaW1hdGU9MSBpbnRlcmxhY2VkPTAgYmx1cmF5X2NvbXBhdD0wIGNvbnN0cmFpbmVkX2ludHJhPTAgYmZyYW1lcz0wIHdlaWdodHA9MCBrZXlpbnQ9MjUwIGtleWludF9taW49MiBzY2VuZWN1dD00MCBpbnRyYV9yZWZyZXNoPTAgcmNfbG9va2FoZWFkPTYwIHJjPWNyZiBtYnRyZWU9MSBjcmY9NTEuMCBxY29tcD0wLjYwIHFwbWluPTAgcXBtYXg9NjkgcXBzdGVwPTQgaXBfcmF0aW89MS40MCBhcT0xOjEuMDAAgAAAAAtliIICnkxQABCBwAEYIAcBGCAHARggBwEYIAcAAAAGQZocBT1AARggBwEYIAcBGCAHARggBwAAAAZBmioBT1ABGCAHARggBwEYIAcBGCAHAAAABkGaOwEvUAEYIAcBGCAHARggBwEYIAc=";
  var VIDEO_WEBM = "data:video/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQRChYECGFOAZwEAAAAAAAfPEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHWTbuMU6uEElTDZ1OsggGkTbuMU6uEHFO7a1Osgge57AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsCrXsYMPQkBNgIxMYXZmNjMuMS4xMDJXQYxMYXZmNjMuMS4xMDJEiYhAn2AAAAAAABZUrmtAyK4BAAAAAAAATteBAXPFiJSnawqJZc3vnIEAIrWcg3VuZIiBAIaFVl9WUDiDgQEj44OEHc1lAOCQsIEQuoEQmoECVbCEVbmBAVXugQDsAQAAAAAAAAIAAK4BAAAAAAAAaNeBAnPFiEnmcJw9DOrCnIEAIrWcg3VuZIiBAIaGQV9PUFVTVqqDYy6gVruEBMS0AIOBAiPjg4QBMS0A4ZGfgQG1iEC/QAAAAAAAYmSBEFXugQBjopNPcHVzSGVhZAEBOAFAHwAAAAAAElTDZ0DTc3OfY8CAZ8iZRaOHRU5DT0RFUkSHjExhdmY2My4xLjEwMnNz1WPAi2PFiJSnawqJZc3vZ8igRaOHRU5DT0RFUkSHk0xhdmM2My4xLjEwMiBsaWJ2cHhnyKFFo4hEVVJBVElPTkSHkzAwOjAwOjAyLjAwMDAwMDAwMABzc9ZjwItjxYhJ5nCcPQzqwmfIoUWjh0VOQ09ERVJEh5RMYXZjNjMuMS4xMDIgbGlib3B1c2fIoUWjiERVUkFUSU9ORIeTMDA6MDA6MDIuMDA4MDAwMDAwAB9DtnVFNueBAKOLggAAgAgL5jsjq2Cjo4EAAIAQAgCdASoQABAAAEcIhYWIhYSIAgIADA1gAP7/q1CAo4qCABWACAissw7Go4qCACmACAissw7Go4qCAD2ACAissw7Go4qCAFGACAissw7Go4qCAGWACAissw7Go4qCAHmACAissw7Go4qCAI2ACAissw7Go4qCAKGACAissw7Go4qCALWACAissw7Go4qCAMmACAissw7Go4qCAN2ACAissw7Go4qCAPGACAissw7Go4qCAQWACAissw7Go4qCARmACAissw7Go4qCAS2ACAissw7Go4qCAUGACAissw7Go4qCAVWACAissw7Go4qCAWmACAissw7Go4qCAX2ACAissw7Go4qCAZGACAissw7Go4qCAaWACAissw7Go4qCAbmACAissw7Go4qCAc2ACAissw7Go4qCAeGACAissw7Go4qCAfWACAissw7Go5WBAfQAsQEAARAQABgAGFgv9AAIAACjioICCYAICKyzDsajioICHYAICKyzDsajioICMYAICKyzDsajioICRYAICKyzDsajioICWYAICKyzDsajioICbYAICKyzDsajioICgYAICKyzDsajioIClYAICKyzDsajioICqYAICKyzDsajioICvYAICKyzDsajioIC0YAICKyzDsajioIC5YAICKyzDsajioIC+YAICKyzDsajioIDDYAICKyzDsajioIDIYAICKyzDsajioIDNYAICKyzDsajioIDSYAICKyzDsajioIDXYAICKyzDsajioIDcYAICKyzDsajioIDhYAICKyzDsajioIDmYAICKyzDsajioIDrYAICKyzDsajioIDwYAICKyzDsajioID1YAICKyzDsajioID6YAICKyzDsajlYED6ACxAQABEBAAGAAYWC/0AAgAAKOKggP9gAgIrLMOxqOKggQRgAgIrLMOxqOKggQlgAgIrLMOxqOKggQ5gAgIrLMOxqOKggRNgAgIrLMOxqOKggRhgAgIrLMOxqOKggR1gAgIrLMOxqOKggSJgAgIrLMOxqOKggSdgAgIrLMOxqOKggSxgAgIrLMOxqOKggTFgAgIrLMOxqOKggTZgAgIrLMOxqOKggTtgAgIrLMOxqOKggUBgAgIrLMOxqOKggUVgAgIrLMOxqOKggUpgAgIrLMOxqOKggU9gAgIrLMOxqOKggVRgAgIrLMOxqOKggVlgAgIrLMOxqOKggV5gAgIrLMOxqOKggWNgAgIrLMOxqOKggWhgAgIrLMOxqOKggW1gAgIrLMOxqOKggXJgAgIrLMOxqOKggXdgAgIrLMOxqOVgQXcALEBAAEQEAAYABhYL/QACAAAo4qCBfGACAissw7Go4qCBgWACAissw7Go4qCBhmACAissw7Go4qCBi2ACAissw7Go4qCBkGACAissw7Go4qCBlWACAissw7Go4qCBmmACAissw7Go4qCBn2ACAissw7Go4qCBpGACAissw7Go4qCBqWACAissw7Go4qCBrmACAissw7Go4qCBs2ACAissw7Go4qCBuGACAissw7Go4qCBvWACAissw7Go4qCBwmACAissw7Go4qCBx2ACAissw7Go4qCBzGACAissw7Go4qCB0WACAissw7Go4qCB1mACAissw7Go4qCB22ACAissw7Go4qCB4GACAissw7Go4qCB5WACAissw7Go4qCB6mACAissw7Go4qCB72ACAissw7GoJahioIH0QAICKyzDsabgQd1ooQAzf5gHFO7a5G7j7OBALeK94EB8YICffCBEA==";
  var Awake = D.awake = { how: "off", lock: null, video: null, wanted: false, pending: false, retryLock: false };
  Awake.want = function () {
    if (Bell.until > now()) return true;   // a ringing doorbell keeps the screen on whatever the setting
    var m = prefs().keepOn;
    if (m === "never") return false;
    if (m === "day") return !D.isNightHours();
    return true;
  };
  Awake.apply = function () {
    Awake.wanted = Awake.want() && !document.hidden;
    if (Awake.wanted) Awake.acquire(); else Awake.release();
  };
  Awake.acquire = function () {
    if (Awake.lock || Awake.pending) return;
    var wl = navigator.wakeLock;
    if (wl && wl.request && !RW.params.nowakelock) {
      Awake.pending = true;
      var fail = function () { Awake.pending = false; Awake.retryLock = true; startVideo(); };
      try {
        wl.request("screen").then(function (s) {
          Awake.pending = false; Awake.retryLock = false;
          if (!Awake.wanted) { try { s.release(); } catch (e) {} return; }
          Awake.lock = s; Awake.how = "wakeLock"; stopVideo();
          if (s.addEventListener) s.addEventListener("release", function () { if (Awake.lock === s) { Awake.lock = null; Awake.how = "off"; if (!document.hidden) setTimeout(Awake.apply, 500); } });
        }, fail);
      } catch (e) { fail(); }
      return;
    }
    startVideo();
  };
  Awake.release = function () {
    if (Awake.lock) { var l = Awake.lock; Awake.lock = null; try { l.release(); } catch (e) {} }
    stopVideo(); Awake.how = "off";
  };
  /** The older way: a 16 × 16 black, silent, muted inline video that loops (iOS 10+ plays it by itself; older iPads after a touch). */
  function startVideo() {
    if (!Awake.wanted) return;
    var v = Awake.video;
    if (!v) {
      v = Awake.video = document.createElement("video");
      v.setAttribute("muted", ""); v.muted = true; v.setAttribute("playsinline", ""); v.setAttribute("webkit-playsinline", "");
      v.setAttribute("loop", ""); v.loop = true; v.setAttribute("preload", "auto"); v.className = "de-video";
      var a = document.createElement("source"); a.type = "video/mp4"; a.src = VIDEO_MP4; v.appendChild(a);
      var b = document.createElement("source"); b.type = "video/webm"; b.src = VIDEO_WEBM; v.appendChild(b);
      document.body.appendChild(v);
    }
    playVideo();
  }
  function playVideo() {
    var v = Awake.video; if (!v || !Awake.wanted || Awake.lock) return;
    try {
      var p = v.play();
      if (p && p.then) p.then(function () { if (!Awake.lock) Awake.how = "video"; }, function () { if (!Awake.lock) Awake.how = "waiting"; });
      else Awake.how = "video";
    } catch (e) { Awake.how = "waiting"; }
  }
  function stopVideo() { if (Awake.video) { try { Awake.video.pause(); } catch (e) {} } }
  /** A touch: the lock or the video may need one (Safari asks for a user gesture). */
  Awake.touched = function () {
    if (!Awake.wanted) return;
    if (Awake.retryLock && !Awake.lock && !Awake.pending) { Awake.retryLock = false; Awake.acquire(); }
    if (!Awake.lock && Awake.video && Awake.video.paused) playVideo();
  };

  /* ================= sleep after ================= */
  var Sleep = D.sleep = { el: null, last: now(), t: null };
  Sleep.mins = function () { return +prefs().sleepAfter || 0; };
  Sleep.schedule = function () {
    clearTimeout(Sleep.t); Sleep.t = null;
    var m = Sleep.mins(); if (!m || D.asleep) return;
    Sleep.t = setTimeout(Sleep.check, Math.max(1000, Sleep.last + m * 60000 - now()));
  };
  /** Touches only note the time; the one timer looks again when it fires. */
  Sleep.touch = function () { Sleep.last = now(); if (!Sleep.t && !D.asleep) Sleep.schedule(); };
  Sleep.check = function () {
    Sleep.t = null;
    var m = Sleep.mins(); if (!m || D.asleep) return;
    var left = Sleep.last + m * 60000 - now();
    if (left > 500) { Sleep.t = setTimeout(Sleep.check, left); return; }
    if (Sleep.blocked()) { Sleep.last = now(); Sleep.schedule(); return; }
    Sleep.sleep();
  };
  Sleep.blocked = function () { return !!(Bell.layer || Bell.until > now() || Banner.expanded || Banner.touching); };
  Sleep.sleep = function () {
    if (D.asleep) return;
    var el = Sleep.el || Sleep.build();
    D.asleep = true; document.documentElement.classList.add("rw-asleep");
    clearTimeout(Sleep.hideT); el.style.display = "block"; void el.offsetWidth; el.classList.add("on");
  };
  Sleep.wake = function () {
    Sleep.last = now();
    if (!D.asleep) return;
    D.asleep = false; document.documentElement.classList.remove("rw-asleep");
    var el = Sleep.el; el.classList.remove("on");
    clearTimeout(Sleep.hideT); Sleep.hideT = setTimeout(function () { if (!D.asleep) el.style.display = "none"; }, 450);
    Sleep.schedule();
  };
  Sleep.build = function () {
    var el = Sleep.el = div("de-sleep"); root().appendChild(el);
    // the waking touch is swallowed: it lands on nothing underneath
    function own(e) { e.stopPropagation(); if (e.cancelable) e.preventDefault(); }
    el.addEventListener("touchstart", function (e) { own(e); Sleep.wake(); });
    el.addEventListener("touchmove", own); el.addEventListener("touchend", own);
    el.addEventListener("mousedown", function (e) { own(e); Sleep.wake(); });
    el.addEventListener("click", own);
    return el;
  };

  /* ================= sounds (TimerService.swift Chime) =================
     Through the shared RW.Audio (util.js): its one capture listener unlocks the context and the element on a touch. Web Audio where
     there is one (iOS 6+); on iOS 5 the same tones as a WAV on the shared <audio> element. A context is asked for only when a sound
     may come: a few seconds after the first load when a sound setting is on (so the first touch can unlock it before a doorbell
     rings), when a sound is about to play, and when a sound setting or a test is tapped. Never on an ordinary touch. */
  var Sound = D.sound = { prepared: false };
  function soundWanted() { var p = prefs(); return (p.chime !== false && Bell.chosen() != null) || (p.notify !== false && p.sound !== false); }
  /** Ask for the shared context (or the element without Web Audio). inGesture: from a tap, so it unlocks at once. */
  Sound.prepare = function (inGesture) {
    Sound.prepared = true;
    var c = RW.Audio.ctx(inGesture);
    if (!c) { RW.Audio.element(); if (inGesture) RW.Audio.unlock(); }
    return c;
  };
  function gainNode(c) { return c.createGain ? c.createGain() : c.createGainNode(); }
  /** One struck tone: the note with two quiet overtones, a fast attack and an exponential ring-out over dur seconds. */
  function strike(c, out, freq, at, dur) {
    [[1, 1], [2, 0.16], [3, 0.05]].forEach(function (pt) {
      var o = c.createOscillator(), g = gainNode(c);
      o.frequency.value = freq * pt[0];
      g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(pt[1], at + 0.008); g.gain.exponentialRampToValueAtTime(0.0005, at + dur);
      o.connect(g); g.connect(out);
      if (o.start) { o.start(at); o.stop(at + dur + 0.05); } else { o.noteOn(at); o.noteOff(at + dur + 0.05); }
    });
  }
  /** pattern: [[Hz, start s, ring-out s]]. */
  Sound.play = function (pattern, vol) {
    vol=vol*(RW.SoundPrefs?RW.SoundPrefs.volume("alert",Sound.critical===true):1);if(vol<=0)return false;
    var c = Sound.prepare(false), total = 0;
    pattern.forEach(function (p) { total = Math.max(total, p[1] + p[2]); });
    D.lastSound = { pattern: pattern, at: now() };
    if (c) {
      try {
        if (c.resume && c.state === "suspended") c.resume();
        var master = gainNode(c), t0 = c.currentTime + 0.03; master.gain.value = vol; master.connect(c.destination);
        pattern.forEach(function (p) { strike(c, master, p[0], t0 + p[1], p[2]); });
        return true;
      } catch (e) { return false; }
    }
    try {
      var el = RW.Audio.element(); el.src = wav(pattern, total, vol);
      var pr = el.play(); if (pr && pr.then) pr.then(null, function () {});   // still waiting for the first touch
      return true;
    } catch (e2) { return false; }
  };
  /** Ding-dong: native's 988 Hz then 784 Hz, struck like a bell. */
  Sound.doorbell = function () { return Sound.play([[988, 0, 1.4], [784, 0.42, 2.0]], 0.55); };
  Sound.notify = function () { return Sound.play([[740, 0, 0.35], [988, 0.09, 0.5]], 0.3); };
  /** The tones as an 8-bit mono WAV data URI (11 kHz), for a Safari without Web Audio. */
  function wav(pattern, total, vol) {
    var rate = 11025, n = Math.max(1, Math.ceil(rate * total)), bytes = [], i, j, s;
    vol = vol == null ? 0.5 : vol;
    function u32(v) { return String.fromCharCode(v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255); }
    function u16(v) { return String.fromCharCode(v & 255, (v >> 8) & 255); }
    for (i = 0; i < n; i++) {
      var t = i / rate, v = 0;
      for (j = 0; j < pattern.length; j++) {
        var p = pattern[j], dt = t - p[1];
        if (dt >= 0 && dt < p[2]) { var env = Math.min(1, dt / 0.008) * Math.pow(0.001, dt / p[2]); v += env * (Math.sin(2 * Math.PI * p[0] * dt) + 0.16 * Math.sin(4 * Math.PI * p[0] * dt)); }
      }
      s = Math.round(128 + RW.clamp(v * vol * 90, -127, 127));
      bytes.push(String.fromCharCode(s));
    }
    var data = bytes.join("");
    var head = "RIFF" + u32(36 + n) + "WAVEfmt " + u32(16) + u16(1) + u16(1) + u32(rate) + u32(rate) + u16(1) + u16(8) + "data" + u32(n);
    return "data:audio/wav;base64," + btoa(head + data);
  }

  /* ================= the doorbell ================= */
  var Bell = D.bell = { until: 0, last: 0, layer: null, t: null };
  function nameOf(s) { return (s && s.attributes && s.attributes.friendly_name) || (s ? s.entity_id.split(".")[1].replace(/_/g, " ") : ""); }
  function words(id) { var s = Home.states[id]; return (id.replace(/[._]/g, " ") + " " + nameOf(s)).toLowerCase(); }
  function bellish(id) { var s = Home.states[id]; return /door ?bell|\bring\b|\bchime\b/.test(words(id)) || !!(s && s.attributes && s.attributes.device_class === "doorbell"); }
  /** What can ring: event entities, and binary sensors classed occupancy, sound or nothing. Doorbell-looking ones first. */
  Bell.candidates = function () {
    var out = [], k, s, dc, hidden = (Home.areas && Home.areas.hidden) || {};
    for (k in Home.states) {
      if (hidden[k]) continue;
      s = Home.states[k]; dc = (s.attributes && s.attributes.device_class) || "";
      if (k.indexOf("event.") === 0 || (k.indexOf("binary_sensor.") === 0 && (dc === "" || dc === "occupancy" || dc === "sound"))) out.push(k);
    }
    out.sort(function (a, b) {
      var x = bellish(a) ? 0 : 1, y = bellish(b) ? 0 : 1; if (x !== y) return x - y;
      x = a.indexOf("event.") === 0 ? 0 : 1; y = b.indexOf("event.") === 0 ? 0 : 1; if (x !== y) return x - y;
      return nameOf(Home.states[a]).localeCompare(nameOf(Home.states[b]));
    });
    return out;
  };
  /** The doorbell in use: null (None), "event" (only the rehome_doorbell event) or an entity. Not chosen yet: the first doorbell-looking
      entity, as native finds it by name, else the event alone. */
  Bell.chosen = function () {
    var p = prefs().doorbell;
    if (p === "none") return null;
    if (p) return p;
    var c = Bell.candidates();
    return c.length && bellish(c[0]) ? c[0] : "event";
  };
  /** The camera to show: the chosen one, else one on the doorbell's own device, else one named like a front door, else the first. */
  Bell.camera = function (bell) {
    var p = prefs().camera, cams = Home.cameras || [], dev = Home.areas && Home.areas.device || {}, i;
    for (i = 0; i < cams.length; i++) if (cams[i].id === p) return p;
    var d = bell && dev[bell];
    if (d) for (i = 0; i < cams.length; i++) if (dev[cams[i].id] === d) return cams[i].id;
    for (i = 0; i < cams.length; i++) if (/door ?bell|front door|porch|entry/.test((cams[i].id.replace(/[._]/g, " ") + " " + cams[i].name).toLowerCase())) return cams[i].id;
    return cams[0] ? cams[0].id : null;
  };
  var PRESS = { pressed: 1, press: 1, ring: 1, ding: 1, doorbell: 1, single_press: 1 };
  /** Every state change passes here first (Home.changed): the chosen doorbell turning on, or its event firing. */
  Bell.check = function (d) {
    var id = d && d.entity_id, ch = Bell.chosen(); if (!id || !ch || id !== ch) return;
    var nw = d.new_state, old = d.old_state || Home.states[id];
    if (!nw || !old || nw.state === old.state) return;
    var bad = { unavailable: 1, unknown: 1 };
    if (bad[nw.state] || bad[old.state]) return;   // Home Assistant restarting restores the entity: not a press
    if (id.indexOf("event.") === 0) { if (!PRESS[String((nw.attributes || {}).event_type || "").toLowerCase()]) return; }
    else if (!(old.state === "off" && nw.state === "on")) return;
    Bell.ring({ name: nameOf(nw), from: id });
  };
  /** o: { name, from (entity), camera, chime }. */
  Bell.ring = function (o) {
    o = o || {};
    if (now() - Bell.last < 4000) return false;
    Bell.last = now();
    var cam = o.camera || Bell.camera(o.from), p = prefs();
    Bell.until = now() + 60000; Awake.apply();
    Sleep.wake();
    if (p.chime !== false && o.chime !== false) Sound.doorbell();
    // native also posts a banner; over the live view it would cover the camera's own name, so it shows only without a camera
    if (!cam) Banner.post({ kind: "doorbell", symbol: "video.doorbell.fill", tint: "#0A84FF", title: o.name || window.RW.tr("Doorbell"), body: window.RW.tr("Someone is at the door"), sound: false });
    Bell.show(cam);
    return true;
  };
  Bell.show = function (cam) {
    clearTimeout(Bell.t);
    var L = RW.LiveCamera;
    if (!cam) { Bell.t = setTimeout(Bell.done, 60000); return; }
    if (L && L.open) {
      var cur = L.layer;
      if (cur && cur.cam && cur.cam.id === cam) { Bell.adopt(cur); return; }
      if (cur && cur.close) { cur.close(); setTimeout(function () { Bell.adopt(L.open(cam)); }, 330); return; }
      Bell.adopt(L.open(cam));
      return;
    }
    Bell.adopt(Bell.fallback(cam));
  };
  /** The live view's layer closes by itself after 60 s; X (or anything else that closes it) ends the ring. */
  Bell.adopt = function (layer) {
    clearTimeout(Bell.t);
    if (!layer) { Bell.t = setTimeout(Bell.done, 60000); return; }
    Bell.layer = layer; layer.ring = true;
    visitor(layer);
    if (!layer.deWrapped) {
      layer.deWrapped = true;
      var c0 = layer.close;
      layer.close = function () { if (Bell.layer === layer) Bell.done(); return c0.apply(this, arguments); };
    }
    Bell.t = setTimeout(function () { if (Bell.layer === layer && layer.close) layer.close(); }, 60000);
  };
  /** The sample home rings with someone at the door (js/demo-photos.js); its idle frame stays the camera's everywhere else. */
  function visitorPic(cam) { return Home.ha && Home.ha.fake && cam === "camera.front_doorbell" && RW.demoDoorbellVisitor ? RW.demoDoorbellVisitor() : null; }
  function visitor(layer) {
    var url = visitorPic(layer.cam && layer.cam.id), pic = url && layer.el && layer.el.querySelector(".lc-pic");
    if (pic && RW.coverHTML) pic.innerHTML = RW.coverHTML(url);
  }
  Bell.done = function () { clearTimeout(Bell.t); Bell.t = null; Bell.layer = null; Bell.until = 0; Awake.apply(); };
  /** Without the live camera port (js/app-extra.js): the camera's picture full screen, fetched again every second. */
  Bell.fallback = function (cam) {
    var W = RW.W, H = RW.H, m = Math.min(W, H), d = m * 0.15, fake = Home.ha && Home.ha.fake, el = div("de-cam"), img = new Image(), t = null, closed = false, name = cam;
    (Home.cameras || []).forEach(function (c) { if (c.id === cam) name = c.name; });
    img.className = "de-cam-img"; el.appendChild(img);
    function src() { return fake ? visitorPic(cam) || (RW.demoCamera ? RW.demoCamera(cam) : "img/demo/camera-" + cam.split(".")[1] + ".jpg") : RW.haImage("/api/camera_proxy/" + encodeURIComponent(cam)) + "?t=" + now(); }
    // the next frame loads off screen and replaces the one shown, so a slow Wi-Fi never piles requests up
    function next() {
      if (closed) return;
      var n = new Image();
      n.onload = function () { if (closed) return; img.src = n.src; t = setTimeout(next, fake ? 60000 : 1000); };
      n.onerror = function () { if (!closed) t = setTimeout(next, 3000); };
      n.src = src();
    }
    next();
    var grad = div("lc-grad"); RW.box(grad, 0, 0, W, m * 0.2); el.appendChild(grad);
    var title = div("lc-title"); RW.box(title, 0, m * 0.103 - m * 0.043 * 0.97, W, m * 0.12);
    title.innerHTML = '<div class="ell" style="' + f(m * 0.043) + 'font-weight:600;line-height:1.193">' + esc(name) + '</div><div style="' + f(m * 0.031) + 'margin-top:' + px(m * 0.006) + window.RW.tr(';opacity:.68">Live</div>');
    el.appendChild(title);
    var x = div("lc-btn red", RW.icon("xmark", RW.n(d * 0.32))); x.id = "live-xmark"; RW.box(x, m * 0.05, H - m * 0.12 - d / 2, d, d); el.appendChild(x);
    var layer = { el: el, name: "camera", passThrough: false, cam: { id: cam, name: name } };
    x.addEventListener("click", function (e) { e.stopPropagation(); layer.close(); });
    layer.close = function () {
      if (closed) return; closed = true; clearTimeout(t);
      el.style.opacity = 0; setTimeout(function () { App.pop(layer); }, 300);
    };
    layer.relayout = function () { layer.close(); };
    layer.down = function () { return null; };
    App.push(layer);
    el.style.opacity = 0; void el.offsetWidth; el.style.opacity = 1;
    return layer;
  };

  /* ================= banners (RootView BannerView) =================
     Native: 620 pt wide at most, 24 from the top, padding 22, corner 32; the symbol 28 semibold in a 48 column, 16 to the text;
     the title 24 bold on one line, the message 21 at 80% on up to three. Shown 5 s (a rehome_notify timeout changes it). */
  var Banner = D.banner = { el: null, cur: null, t: null, expanded: false, touching: false, y: 0, spring: null, keep: false };
  var queue=[];
  Banner.resetQueue=function(){if(RW.Notices)RW.Notices.reset();queue=[];Banner.hide(false);};
  Home.on(function(w){
    if(!w||!w.id||!/^update\./.test(w.id)||RW.Access&&RW.Access.restricted())return;
    var s=Home.states[w.id],a=s&&s.attributes||{},k=w.id;
    if(!s||s.state!=="on"){
      queue=queue.filter(function(x){return x.updateKey!==k;});
      if(Banner.cur&&Banner.cur.updateKey===k)Banner.hide(false);
      RW.save("lastAlert."+k,"");return;
    }
    var v=a.latest_version||"available";
    if(RW.load("lastAlert."+k,"")===v||a.in_progress)return;
    if(Banner.post({updateKey:k,symbol:"gearshape.fill",title:a.friendly_name||k,body:(a.installed_version||"—")+" → "+v+(a.release_summary?" · "+a.release_summary:"")}))RW.save("lastAlert."+k,v);
  });
  Banner.post = function (n) {
    if (window.RW.Access && RW.Access.restricted() && !RW.Access.can("notifications")) return;   // Guest Mode (1.2.0)
    if (RW.Household) RW.Household.record(n.title || "Home notice", n.body || n.message || "");
    var p = prefs();
    var pref=RW.SoundPrefs&&RW.SoundPrefs.get(),critical=!!(n.critical&&pref&&pref.critical);
    if(n.kind!=="doorbell"&&!critical&&(!p.notify||(pref&&!pref.notifications)))return false;
    Sleep.wake();
    if(RW.Notices&&!n.id&&!n.updateKey&&n.kind!=="doorbell")RW.Notices.event(n);
    Sound.critical=critical;
    if (n.sound === "doorbell" || n.sound === "chime") Sound.doorbell();
    else if (n.sound !== false && (p.sound||critical) && n.kind !== "doorbell") Sound.notify();
    Sound.critical=false;
    if(Banner.cur&&!critical&&n.kind!=="doorbell"){
      if(n.id)queue=queue.filter(function(x){return x.id!==n.id;});
      queue.push(n);if(queue.length>40)queue.shift();
    }else Banner.show(n);
    return true;
  };
  function topY() { return 24 + (Pill.visible ? 52 : 0); }
  Banner.width = function () { return Math.min(410/RW.S, RW.W - 48); };
  Banner.build = function () {
    var el = Banner.el = div("de-banner"); root().appendChild(el);
    var s0 = null;
    function pt(e) { var t = e.changedTouches ? e.changedTouches[0] : e; return { x: t.clientX / RW.S, y: t.clientY / RW.S, t: now() }; }
    function down(e) {
      if (!Banner.cur) return;
      e.stopPropagation();
      s0 = pt(e); s0.y0 = Banner.y; s0.moved = false; s0.prev = s0;
      Banner.touching = true; clearTimeout(Banner.t);
      if (Banner.spring) Banner.spring._stop();
      el.classList.remove("de-anim");
    }
    function move(e) {
      if (!s0) return;
      e.stopPropagation(); if (e.cancelable) e.preventDefault();
      var p = pt(e), dy = p.y - s0.y;
      if (Math.abs(dy) > 8 || Math.abs(p.x - s0.x) > 8) s0.moved = true;
      if (p.t - s0.prev.t > 30) { s0.v = (p.y - s0.prev.y) / Math.max(1, p.t - s0.prev.t); s0.prev = p; }
      setY(s0.y0 + (dy < 0 ? dy : dy * 0.25));
    }
    function up(e) {
      if (!s0) return;
      e.stopPropagation(); if (e.cancelable) e.preventDefault();
      var p = pt(e), s = s0, dy = p.y - s.y; s0 = null; Banner.touching = false;
      if (!s.moved) { Banner.toggle(); return; }
      if (dy < -40 || (dy < -12 && (s.v || 0) < -0.5)) { Banner.hide(true); return; }
      Banner.moveTo(0); Banner.arm();
    }
    function cancel() { if (!s0) return; s0 = null; Banner.touching = false; Banner.moveTo(0); Banner.arm(); }
    el.addEventListener("touchstart", down); el.addEventListener("touchmove", move); el.addEventListener("touchend", up); el.addEventListener("touchcancel", cancel);
    el.addEventListener("mousedown", function (e) {
      if (e.button !== 0) return; down(e);
      var mm = function (ev) { move(ev); }, mu = function (ev) { up(ev); window.removeEventListener("mousemove", mm); window.removeEventListener("mouseup", mu); };
      window.addEventListener("mousemove", mm); window.addEventListener("mouseup", mu);
    });
    el.addEventListener("click", function (e) { e.stopPropagation(); });
    return el;
  };
  /** A colour from a notification, only if it is plainly a colour (a name, #hex, rgb()/rgba()/hsl()): it goes into a style. */
  function safeColor(c) { c = String(c == null ? "" : c).replace(/^\s+|\s+$/g, ""); return /^(#[0-9a-f]{3,8}|[a-z]{3,20}|(rgb|rgba|hsl|hsla)\([0-9.,%\s]{3,40}\))$/i.test(c) ? c : null; }
  Banner.draw = function () {
    var n = Banner.cur, el = Banner.el; if (!n) return;
    var W = Banner.width(), open = Banner.expanded, lines = open ? 14 : 3, lh = 21 * 1.25;
    RW.box(el, (RW.W - W) / 2, topY()+(RW.Island&&RW.Island.open?52/RW.S:0), W);
    el.style.padding = px(22); el.style.borderRadius = px(32);
    RW.toggleClass(el, "open", open);
    var meta = open ? '<div class="de-b-meta" style="' + f(17) + 'margin-top:' + px(10) + '">' + esc((n.id ? "Home Assistant" : n.kind === "doorbell" ? window.RW.tr("Doorbell") : "HomeMode") + " · " + RW.shortTime(new Date(n.at || now())) + (n.id ? window.RW.tr(" · Swipe up to dismiss") : "")) + '</div>' : "";
    el.innerHTML = '<div class="de-b-ic" style="left:' + px(22) + ';width:' + px(48) + ';height:' + px(48) + ';margin-top:' + px(-24) + ';padding-top:' + px(9) + ';-webkit-box-sizing:border-box;box-sizing:border-box;color:' + (n.tint || "#fff") + '">' + (RW.playerIcon||RW.icon)(n.symbol || "bell.fill", RW.n(30)) + '</div>' +
      '<div class="de-b-tx" style="margin-left:' + px(48 + 16) + '">' +
      '<div class="de-b-t ell" style="' + f(24) + 'line-height:1.193">' + esc(n.title || "") + '</div>' +
      (n.body ? '<div class="de-b-m' + (open ? "" : " clamp") + '" style="' + f(21) + 'line-height:' + px(lh) + ';max-height:' + px(lh * lines) + '">' + esc(n.body) + '</div>' : "") + meta + '</div>';
  };
  Banner.hiddenY = function () { var h = Banner.el ? Banner.el.offsetHeight / RW.S : 160; return -(topY() + h + 90/RW.S); };
  function setY(y) { Banner.y = y; var s = Banner.el.style; s.webkitTransform = s.transform = "translate3d(0," + px(y) + ",0)"; }
  /** To y: a spring on newer iPads, a CSS transition in classic mode. */
  Banner.moveTo = function (y, done) {
    var el = Banner.el;
    if (RW.classic) {
      el.classList.add("de-anim"); void el.offsetWidth; setY(y);
      clearTimeout(Banner.at); Banner.at = setTimeout(function () { el.classList.remove("de-anim"); if (done) done(); }, 380);
      return;
    }
    if (!Banner.spring) Banner.spring = new RW.Spring(Banner.y, setY);
    else { Banner.spring.value = Banner.y; if (!Banner.spring.running) Banner.spring.velocity = 0; }
    Banner.spring.to(y, [0.5, 0.825], null, function (fin) { if (fin && done) done(); });
  };
  Banner.show = function (n) {
    var el = Banner.el || Banner.build(), was = !!Banner.cur && el.style.display !== "none";
    n.at = n.at || now();
    Banner.cur = n; Banner.expanded = false;
    clearTimeout(Banner.hideT);
    el.style.display = "block";
    Banner.draw();
    if (!was) { if (Banner.spring) Banner.spring._stop(); el.classList.remove("de-anim"); setY(Banner.hiddenY()); void el.offsetWidth; }
    else setY(Math.min(Banner.y, -14));   // a new one over the last: a small drop into place
    Banner.moveTo(0);
    Banner.arm();
  };
  Banner.arm = function () {
    clearTimeout(Banner.t); Banner.t = null;
    var n = Banner.cur; if (!n || Banner.expanded || Banner.touching || Banner.keep) return;
    var s = n.timeout != null ? +n.timeout : 5; if (!(s > 0)) return;   // timeout 0: stays until swiped away
    Banner.t = setTimeout(function () { Banner.hide(false); }, s * 1000);
  };
  Banner.toggle = function () { if (!Banner.cur) return; Banner.expanded = !Banner.expanded; Banner.draw(); Banner.moveTo(0); Banner.arm(); };
  /** dismiss: swiped away, so a persistent notification is dismissed in Home Assistant too. */
  Banner.hide = function (dismiss) {
    var n = Banner.cur; if (!n) return;
    clearTimeout(Banner.t); Banner.cur = null; Banner.expanded = false; Banner.touching = false;
    if(queue.length)setTimeout(function(){if(!Banner.cur&&queue.length&&prefs().notify&&!(RW.Access&&RW.Access.restricted()))Banner.show(queue.shift());},420);
    Banner.moveTo(Banner.hiddenY(), function () { if (!Banner.cur) Banner.el.style.display = "none"; });
    clearTimeout(Banner.hideT); Banner.hideT = setTimeout(function () { if (!Banner.cur && Banner.el) Banner.el.style.display = "none"; }, 1200);
  };
  Banner.relayout = function () { if (Banner.cur && Banner.el) { Banner.draw(); setY(Banner.y); } };

  /* ---------- message text (HomeAssistant.swift plain / plainCapped / symbol) ---------- */
  function plain(s) { return String(s == null ? "" : s).replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*_`#]/g, "").replace(/^\s+|\s+$/g, ""); }
  function capped(s, limit) { var p = plain(s); limit = limit || 240; return p.length > limit ? p.slice(0, limit - 1).replace(/\s+$/, "") + "…" : p; }
  var MDI = { "mdi:bell": "bell.fill", "mdi:doorbell": "bell.fill", "mdi:door": "door.left.hand.closed", "mdi:door-open": "door.left.hand.open",
    "mdi:lock": "lock.fill", "mdi:lock-open": "lock.open.fill", "mdi:washing-machine": "washer.fill", "mdi:tumble-dryer": "dryer.fill",
    "mdi:dishwasher": "dishwasher.fill", "mdi:package-variant": "shippingbox.fill", "mdi:robot-vacuum": "robotic.vacuum.fill",
    "mdi:water": "drop.fill", "mdi:fire": "flame.fill", "mdi:thermometer": "thermometer.medium", "mdi:alert": "exclamationmark.triangle.fill",
    "mdi:car": "car.fill", "mdi:garage": "door.garage.closed", "mdi:garage-open": "door.garage.open", "mdi:motion-sensor": "figure.walk.motion",
    "mdi:battery-alert": "battery.25percent", "mdi:information": "info.circle.fill", "mdi:home": "house.fill" };
  function symbolFor(ic) {
    if (!ic) return "bell.fill";
    ic = String(ic);
    if (ic.indexOf("mdi:") === 0) return MDI[ic] || "bell.fill";
    return RW.hasSymbol && !RW.hasSymbol(ic) ? "bell.fill" : ic;
  }
  D.plain = plain; D.symbolFor = symbolFor;

  /* ---------- Home Assistant's persistent notifications ----------
     The first "current" batch is what was already there: only later "added" ones become banners (native). */
  var PN = D.pn = { seen: {} };
  PN.handle = function (ev) {
    var kind = ev && ev.type, list = (ev && ev.notifications) || {}, k;
    if(RW.Notices)RW.Notices.batch(kind,list);
    if(kind==="removed")queue=queue.filter(function(x){return !x.id||!Object.prototype.hasOwnProperty.call(list,x.id);});
    if(kind==="current")PN.seen=Object.create(null);
    for (k in list) {
      if (kind === "removed") { delete PN.seen[k]; if (Banner.cur && Banner.cur.id === k) Banner.hide(false); continue; }
      if (PN.seen[k]&&kind!=="updated") continue;
      PN.seen[k] = 1;
      if (kind !== "added"&&kind!=="updated") continue;
      var n = list[k] || {};
      Banner.post({ id: k, symbol: "bell.badge.fill", title: capped(n.title || "", 80) || "Home Assistant", full:n.message,body: capped(n.message || "") });
    }
  };
  /** Before persistent_notification/subscribe (Home Assistant before 2023.6): the event says something changed, the list says what. */
  PN.legacy = function (ha) {
    function fetch(first) {
      ha.send({ type: "persistent_notification/get" }).then(function (arr) {
        var cur = {}, k;
        (arr || []).forEach(function (n) { if (n && n.notification_id) cur[n.notification_id] = n; });
        for (k in PN.seen) if (!cur[k]) { if(RW.Notices)RW.Notices.batch("removed",{[k]:1});delete PN.seen[k];queue=queue.filter(function(x){return x.id!==k;}); }
        PN.handle({ type: first ? "current" : "added", notifications: cur });
      }, function () {});
    }
    ha.subscribe("persistent_notifications_updated", function () { fetch(false); }).then(null, function () {});
    fetch(true);
  };
  function onNotify(ev) {
    var d = (ev && ev.data) || {}, snd = d.sound;
    if (snd === false || snd === "none" || snd === "off" || snd === "false") snd = false;
    Banner.post({ image:d.image||d.data&&d.data.image,full:d.message||d.body,symbol: symbolFor(d.icon), tint: safeColor(d.color), title: capped(d.title || "Home Assistant", 80), body: capped(d.message != null ? d.message : d.body || ""), timeout: d.timeout != null && !isNaN(+d.timeout) ? +d.timeout : null, sound: snd, critical: d.critical===true });
  }

  /* ================= offline ================= */
  var Net = D.net = { online: false, everOnline: false, fresh: false, dropAt: 0, restart: false, cached: false, pillT: null };
  function setStale(v) { RW.toggleClass(document.documentElement, "rw-stale", v); }
  function isOnline() { var s = Home.status; return s === "Connected" || s === "Sample home"; }
  function onStatus() {
    var on = isOnline();
    if (on !== Net.online) {
      Net.online = on;
      if (on) Net.everOnline = true;
      else {
        Net.dropAt = now();
        if (Net.fresh) Cache.save();   // the last good picture, before it goes stale
        Net.fresh = false;
        if (Home.accessories && Home.accessories.length) setStale(true);
      }
    }
    if (on) { clearTimeout(Net.pillT); Net.pillT = null; }
    else if (!Net.pillT && !Pill.visible) Net.pillT = setTimeout(function () { Net.pillT = null; Pill.update(); }, 3000);
    Pill.update();
  }
  Net.restarting = function (v) { Net.restart = !!v; Pill.update(); };
  Net.loaded = function () {
    var st = Home.config && Home.config.state;
    Net.restarting(!!(st && st !== "RUNNING"));
  };

  var Pill = D.pill = { el: null, visible: false };
  Pill.want = function () { return (!Net.online && !Net.pillT) || (Net.online && Net.restart); };
  Pill.text = function () { return Net.restart ? window.RW.tr("Home Assistant is restarting") : (Net.everOnline || Net.cached ? window.RW.tr("Reconnecting…") : window.RW.tr("Connecting…")); };
  Pill.update = function () {
    var want = Pill.want();
    if (want) Pill.draw();
    if (want === Pill.visible) return;
    Pill.visible = want;
    var el = Pill.el || Pill.build();
    clearTimeout(Pill.hideT);
    if (want) { el.style.display = "block"; void el.offsetWidth; el.classList.add("on"); }
    else { el.classList.remove("on"); Pill.hideT = setTimeout(function () { if (!Pill.visible) el.style.display = "none"; }, 450); }
    Banner.relayout();
  };
  Pill.build = function () { var el = Pill.el = div("de-pill"); root().appendChild(el); return el; };
  Pill.draw = function () {
    var el = Pill.el || Pill.build(), t = Pill.text(), key = t + "|" + RW.S;
    if (Pill.key === key) return; Pill.key = key;
    el.style.top = px(16); el.style.height = px(40); el.style.lineHeight = px(40); el.style.padding = "0 " + px(18); el.style.borderRadius = px(20);
    el.innerHTML = '<span class="de-p-ic" style="margin-right:' + px(8) + '">' + RW.icon(Net.restart ? "de.restart" : "wifi.exclamationmark", RW.n(19)) + '</span><span style="' + f(17) + '">' + esc(t) + '</span>';
  };

  /* ---------- the last snapshot ----------
     Only what draws the faces: the tile domains, weather and the sun, with no tokens (access_token and ?token= stripped), no
     people, places, phones or calendars. RW.load("cache.ha") (the sample home keeps its own, "cache.demo"). */
  var Cache = D.cache = { mode: "ha", t: null, dirty: false };
  var KEEP = { light: 1, "switch": 1, input_boolean: 1, fan: 1, lock: 1, climate: 1, cover: 1, media_player: 1, vacuum: 1, camera: 1, binary_sensor: 1,
    weather: 1, sun: 1, scene: 1, script: 1, event: 1, alarm_control_panel: 1, humidifier: 1, water_heater: 1, valve: 1 };
  var SENSOR = { temperature: 1, humidity: 1, battery: 1, power: 1, energy: 1, illuminance: 1, pressure: 1, pm25: 1, pm10: 1, carbon_dioxide: 1, aqi: 1 };
  var DROP = { access_token: 1, token: 1, latitude: 1, longitude: 1, gps_accuracy: 1, media_content_id: 1, entity_picture_local: 1, forecast: 1 };
  Cache.key = function (mode) { return "cache." + (mode || Cache.mode); };
  function keep(s) {
    var id = s.entity_id, dom = id.split(".")[0], dc = s.attributes && s.attributes.device_class;
    return KEEP[dom] === 1 || (dom === "sensor" && !!SENSOR[dc]);
  }
  function clean(s) {
    var a = s.attributes || {}, o = {}, k, v;
    for (k in a) {
      if (DROP[k] || /token/i.test(k)) continue;
      v = a[k];
      if (typeof v === "string" && /[?&]token=/.test(v)) v = v.replace(/([?&])token=[^&]*&?/, "$1").replace(/[?&]$/, "");
      o[k] = v;
    }
    return { entity_id: s.entity_id, state: s.state, attributes: o, last_changed: s.last_changed, last_updated: s.last_updated };
  }
  Cache.snapshot = function () {
    var states = [], ids = {}, k, ar = Home.areas || {}, areas = { byEntity: {}, hidden: {}, device: {}, platform: {} }, cfg = Home.config || {};
    for (k in Home.states) { var s = Home.states[k]; if (s && keep(s)) { states.push(clean(s)); ids[k] = 1; } }
    ["byEntity", "hidden", "device", "platform"].forEach(function (m) { var src = ar[m] || {}; for (var e in src) if (ids[e]) areas[m][e] = src[e]; });
    var w = Home.weather, wx = null;
    if (w) wx = { place: w.place, temp: w.temp, cond: w.cond, humidity: w.humidity, high: w.high, low: w.low, isDay: w.isDay,
      hours: (w.hours || []).map(function (h) { return { time: +h.time, temp: h.temp, cond: h.cond, day: h.day }; }),
      days: (w.days || []).map(function (d) { return { date: +d.date, high: d.high, low: d.low, cond: d.cond }; }) };
    return { v: 1, t: now(), cfg: { location_name: cfg.location_name, unit_system: { temperature: cfg.unit_system && cfg.unit_system.temperature }, state: "RUNNING" },
      areas: areas, states: states, climateOrder: (Home.climateOrder || []).filter(function (i) { return ids[i]; }), weather: wx };
  };
  Cache.save = function () {
    clearTimeout(Cache.t); Cache.t = null; Cache.dirty = false;
    if (!Home.states || !Home.accessories || !Home.accessories.length) return false;
    var s;
    try { s = JSON.stringify(Cache.snapshot()); } catch (e) { return false; }
    if (s.length > 1500000) return false;
    try { localStorage.setItem("hv." + Cache.key(), s); Cache.savedAt = now(); Cache.bytes = s.length; return true; }
    catch (e2) { try { localStorage.removeItem("hv." + Cache.key()); } catch (e3) {} return false; }
  };
  /** Soon after a full load, and at most every two minutes for single changes; never while a finger is down. */
  Cache.later = function (ms) {
    if (Cache.t || !Net.fresh) return;
    Cache.t = setTimeout(function () { Cache.t = null; if (!Net.fresh) return; if (now() - Sleep.last < 1500) { Cache.later(2000); return; } Cache.save(); }, ms);
  };
  Cache.restore = function (mode) {
    var c = RW.load(Cache.key(mode), null);
    if (!c || c.v !== 1 || !c.states || !c.states.length || now() - c.t > 14 * 864e5) return false;
    var cfg = c.cfg || {};
    Home.config = cfg; Home.name = cfg.location_name || window.RW.tr("Home");
    Home.unitF = !!(cfg.unit_system && /F/.test(cfg.unit_system.temperature || ""));
    var a = c.areas || {}; Home.areas = { byEntity: a.byEntity || {}, hidden: a.hidden || {}, device: a.device || {}, platform: a.platform || {} };
    Home.states = {}; c.states.forEach(function (s) { Home.states[s.entity_id] = s; });
    Home.climateOrder = c.climateOrder || [];
    Home.rebuild();
    var w = c.weather;
    if (w) {
      w.hours = (w.hours || []).map(function (h) { h.time = new Date(h.time); return h; });
      w.days = (w.days || []).map(function (d) { d.date = new Date(d.date); return d; });
      Home.weather = w;
    }
    Net.cached = true; Net.fresh = false; setStale(true);
    // the face waits up to 3 s for Home Assistant before drawing tiles (face.js render): the snapshot is drawn now
    RW.bootTime = Math.min(RW.bootTime || now(), now() - 3001);
    Home.emit("all");
    return true;
  };

  /* ================= hooks into Home (data.js is not changed) ================= */
  var start0 = Home.start, load0 = Home.load, changed0 = Home.changed;
  Home.start = function (mode) {
    Cache.mode = mode === "demo" ? "demo" : "ha";
    var boot = RW.params.offline === "boot", ready0 = null;
    if (mode !== "demo" || boot) { try { Cache.restore(Cache.mode); } catch (e) { console.log("[display] cache: " + e); } }
    if (boot && mode === "demo") {
      // ?offline=boot: the sample home doesn't answer until D.sim.online(), as a Home Assistant that is still out of reach
      ready0 = RW.HA.prototype.ready;
      RW.HA.prototype.ready = function () { var self = this; Sim.pendingReady = function () { ready0.call(self); }; this.setStatus(window.RW.tr("Connecting…")); };
    }
    try { start0.apply(this, arguments); } finally { if (ready0) RW.HA.prototype.ready = ready0; }
    onStatus();
  };
  Home.load = function () {
    var ha = this.ha, pr = load0.apply(this, arguments);
    if (pr && pr.then) pr.then(function () { afterLoad(ha); });
    return pr;
  };
  Home.changed = function (d) {
    try { Bell.check(d); } catch (e) { console.log("[display] doorbell: " + e); }
    return changed0.apply(this, arguments);
  };
  /** After each (re)connection: the events this file listens to (a reconnect clears every subscription). */
  function afterLoad(ha) {
    if (!ha || ha !== Home.ha) return;
    var ok = function () {}, quiet = function () {};
    ha.subscribe("homemode_notify", onNotify).then(ok,quiet);
    ha.subscribe("rehome_notify", onNotify).then(ok, quiet);
    ha.subscribe("rehome_doorbell", function (ev) {
      var d = (ev && ev.data) || {};
      if (Bell.chosen() == null) return;
      Bell.ring({ camera: d.camera || d.entity_id || null, name: d.title || d.name || null, chime: d.chime === false ? false : null });
    }).then(ok, quiet);
    ha.subscribe("homeassistant_stop", function () { Net.restarting(true); }).then(ok, quiet);
    ha.subscribe("homeassistant_started", function () { Net.restarting(false); }).then(ok, quiet);
    var id = ha.nextId; ha.subs[id] = PN.handle;
    ha.send({ type: "persistent_notification/subscribe" }).then(ok, function (e) {
      delete ha.subs[id];
      if (ha === Home.ha && e && e.code === "unknown_command") PN.legacy(ha);
    });
    Net.loaded();
  }
  Home.on(function (what) {
    if (what === "status") { onStatus(); return; }
    if (what === "all") {
      if (isOnline() && Home.connected) { Net.fresh = true; setStale(false); Cache.later(4000); }
      if (!Sound.prepared && Home.connected && !Sound.t) Sound.t = setTimeout(function () {
        // only once nothing moves (it takes 100-240 ms on an old iPad, which a swipe would feel)
        var go = function () { if (!Sound.prepared && soundWanted()) Sound.prepare(false); };
        if (RW.App && RW.App.whenIdle) RW.App.whenIdle(go, 1500); else go();
      }, 4000);
      return;
    }
    if (what && what.id && Net.fresh) Cache.later(120000);
  });

  /* ================= the page's own events ================= */
  (function () {
    // light: a time stamp, and the keep-awake video or lock only when it is still waiting for a touch (sound: RW.Audio's own listener)
    function touched() { Sleep.touch(); if (Awake.wanted && !Awake.lock) Awake.touched(); }
    document.addEventListener("touchstart", function () { Sleep.touch(); }, true);
    document.addEventListener("touchend", touched, true);
    document.addEventListener("mousedown", touched, true);
    document.addEventListener("keydown", touched, true);
    document.addEventListener("visibilitychange", function () { if (document.hidden) { if (Net.fresh) Cache.save(); } Awake.apply(); });
    window.addEventListener("pagehide", function () { if (Net.fresh) Cache.save(); });
    var rt; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { Pill.key = null; if (Pill.visible) Pill.draw(); Banner.relayout(); }, 260); });
    // During the Day: the lock follows the night hours (once a minute is plenty)
    setInterval(function () { Awake.apply(); }, 60000);
    Awake.apply(); Sleep.schedule();
  })();

  /** Pretend drops for the sample home (?offline=, the self-test): Home Assistant stops answering as a closed socket would. */
  var Sim = D.sim = {
    drop: function (restart) {
      var ha = Home.ha; if (!ha || !ha.fake) return false;
      if (restart && ha.fake.fire) ha.fake.fire("homeassistant_stop", {});
      ha.send = function () { return Promise.reject(new Error("offline")); };
      for (var k in ha.pending) { try { ha.pending[k].reject(new Error("closed")); } catch (e) {} }
      ha.pending = {}; ha.subs = {};
      ha.setStatus(window.RW.tr("Reconnecting…"));
      return true;
    },
    online: function () {
      if (Sim.pendingReady) { var r = Sim.pendingReady; Sim.pendingReady = null; r(); return true; }
      var ha = Home.ha; if (!ha || !ha.fake) return false;
      delete ha.send; ha.ready();
      return true;
    }
  };

  /** The doorbell now: the sample home's event entity fires (the whole path); with a real home, or another doorbell, it just rings. */
  D.testDoorbell = function () {
    var ha = Home.ha, ch = Bell.chosen();
    Bell.last = 0;
    if (ha && ha.fake && ch && ch !== "event" && Home.states[ch]) {
      if (ch.indexOf("event.") === 0) { ha.fake.update(ch, function (s) { s.state = new Date().toISOString(); s.attributes.event_type = (s.attributes.event_types || ["ring"])[0] || "ring"; }); return; }
      ha.fake.update(ch, function (s) { s.state = "on"; });
      setTimeout(function () { ha.fake.update(ch, function (s) { s.state = "off"; }); }, 3000);
      return;
    }
    Bell.ring({ name: ch && Home.states[ch] ? nameOf(Home.states[ch]) : null, from: ch });
  };
  /** A sample notification: in the sample home through Home Assistant's own service; with a real home only on this screen. */
  D.testNotification = function (kind) {
    var ha = Home.ha;
    if (kind === "event") {
      if (ha && ha.fake) { ha.send({ type: "fire_event", event_type: "rehome_notify", event_data: { title: window.RW.tr("Package"), message: window.RW.tr("A package was left at the front door."), icon: "mdi:package-variant" } }); return; }
      onNotify({ data: { title: window.RW.tr("Package"), message: window.RW.tr("A package was left at the front door."), icon: "mdi:package-variant" } }); return;
    }
    if (ha && ha.fake) { ha.call("persistent_notification", "create", null, { notification_id: "washer_" + now(), title: window.RW.tr("Washer"), message: window.RW.tr("The **wash** is done and ready for the dryer. [Details](/config)") }); return; }
    Banner.post({ symbol: "bell.badge.fill", title: window.RW.tr("Test Notification"), body: window.RW.tr("Notifications from Home Assistant appear here.") });
  };

  RW.harnessHooks = RW.harnessHooks || [];
  RW.harnessHooks.push({ when: function (p) { return !!p.doorbell; }, run: function (p) {
    if (p.doorbell === "fallback") { D.savedLive = RW.LiveCamera; RW.LiveCamera = null; }
    D.testDoorbell();
  } });
  RW.harnessHooks.push({ when: function (p) { return !!p.notify; }, run: function (p) {
    Banner.keep = true;
    D.testNotification(p.notify === "event" ? "event" : null);
    if (p.notify === "expand") setTimeout(function () { Banner.toggle(); }, 700);
  } });
  RW.harnessHooks.push({ when: function (p) { return p.offline === "1" || p.offline === "restart"; }, run: function (p) { Sim.drop(p.offline === "restart"); } });

  /* ================= Settings → Screen & Doorbell ================= */
  var KEEP_OPTS = [[window.RW.tr("Always"), "always"], [window.RW.tr("During the Day"), "day"], [window.RW.tr("Never"), "never"]];
  var SLEEP_OPTS = [["2 min", 2], ["5 min", 5], ["10 min", 10], [window.RW.tr("Never"), 0]];
  function labelOf(opts, v) { for (var i = 0; i < opts.length; i++) if (opts[i][1] === v) return opts[i][0]; return opts[0][0]; }
  function bellOptions() { return [[window.RW.tr("None"), "none"]].concat(Bell.candidates().map(function (id) { return [nameOf(Home.states[id]), id]; })).concat([[window.RW.tr("Automations Only"), "event"]]); }
  function camOptions() { return [[window.RW.tr("Automatic"), null]].concat((Home.cameras || []).map(function (c) { return [c.name, c.id]; })); }
  function bellLabel() {
    var ch = Bell.chosen();
    if (ch == null) return window.RW.tr("None");
    if (ch === "event") return window.RW.tr("Automations Only");
    return Home.states[ch] ? nameOf(Home.states[ch]) : ch;
  }
  function camLabel() {
    var p = prefs().camera, cams = Home.cameras || [], c = Bell.camera(Bell.chosen()), i;
    for (i = 0; i < cams.length; i++) if (cams[i].id === p) return cams[i].name;
    for (i = 0; i < cams.length; i++) if (cams[i].id === c) return window.RW.tr("Automatic (") + cams[i].name + ")";
    return cams.length ? window.RW.tr("Automatic") : window.RW.tr("No Cameras");
  }
  function awakeText() {
    var p = prefs();
    if (!Awake.wanted) return p.keepOn === "never" ? window.RW.tr("Off") : window.RW.tr("Off for the Night");
    return { wakeLock: window.RW.tr("On"), video: window.RW.tr("On (compatible)"), waiting: window.RW.tr("On after a touch") }[Awake.how] || window.RW.tr("On");
  }
  D.settingsPage = function () {
    var U = RW.SettingsUI, p = prefs(), n = nightHours(), h = "";
    h += U.group(null, U.row(window.RW.tr("Keep Screen On"), U.popUp("de-keep", labelOf(KEEP_OPTS, p.keepOn))) + U.sep() + U.row(window.RW.tr("Sleep after"), U.popUp("de-sleep", labelOf(SLEEP_OPTS, +p.sleepAfter || 0))) + U.sep() + U.row(window.RW.tr("Screen"), U.value(awakeText())),
      window.RW.tr("Keep Screen On stops the iPad dimming and locking while HomeMode is open. During the Day lets it lock from ") + hourText(n.start) + " to " + hourText(n.end) + ", the night hours under Display & Night. Sleep after fades the screen to black when nobody has touched it for that long; a touch wakes it, and so does the doorbell.");
    h += U.group(window.RW.tr("Older iPads"), U.line(U.label(window.RW.tr("Set Auto-Lock to Never"), U.S.grey)),
      window.RW.tr("On iPads before iPadOS 16.4 a web page can't always keep the screen on by itself. In the iPad's Settings, set Display & Brightness › Auto-Lock to Never, or lock the iPad to HomeMode with Guided Access (Accessibility › Guided Access)."));
    h += U.group(window.RW.tr("Doorbell"), U.row(window.RW.tr("Doorbell"), U.popUp("de-bell", bellLabel())) + U.sep() + U.row(window.RW.tr("Camera"), U.popUp("de-cam", camLabel())) + U.sep() + U.row(window.RW.tr("Chime"), U.toggle("de-chime", p.chime !== false)) + U.sep() + U.action(window.RW.tr("Ring Now"), "de-ring"),
      window.RW.tr("When the doorbell rings, its camera fills the screen for a minute with a chime. An automation can ring it too, with the event rehome_doorbell. The chime plays once the screen has been touched since HomeMode opened."));
    h += U.group(window.RW.tr("Notifications"), U.row(window.RW.tr("Show Notifications"), U.toggle("de-notify", p.notify !== false)) + U.sep() + U.row(window.RW.tr("Sound"), U.toggle("de-sound", p.sound !== false)) + U.sep() + U.action(window.RW.tr("Send a Test Notification"), "de-test"),
      "Home Assistant's notifications appear at the top of the screen. Tap one to read all of it; swipe it up to hide it on this display. Automations can send one with the event rehome_notify.");
    return h;
  };
  D.settingsClick = function (e, st, redraw) {
    var U = RW.SettingsUI, t = e.target, pop = closest(t, "[data-pop]"), sw = closest(t, "[data-sw]"), act = closest(t, "[data-act]"), id;
    function after(k) { return function (v) { setPref(k, v); if (redraw) redraw(); }; }
    if (pop) {
      id = pop.getAttribute("data-pop"); if (id.indexOf("de-") !== 0) return false;
      var p = prefs();
      if (id === "de-keep") U.openMenu(pop, KEEP_OPTS, labelOf(KEEP_OPTS, p.keepOn), after("keepOn"));
      if (id === "de-sleep") U.openMenu(pop, SLEEP_OPTS, labelOf(SLEEP_OPTS, +p.sleepAfter || 0), after("sleepAfter"));
      if (id === "de-bell") U.openMenu(pop, bellOptions(), bellLabel(), after("doorbell"));
      if (id === "de-cam") { var co = camOptions(), cur = prefs().camera, cl = window.RW.tr("Automatic"); co.forEach(function (o) { if (o[1] === cur) cl = o[0]; }); U.openMenu(pop, co, cl, after("camera")); }
      return true;
    }
    if (sw) {
      id = sw.getAttribute("data-sw"); if (id.indexOf("de-") !== 0) return false;
      var key = { "de-chime": "chime", "de-notify": "notify", "de-sound": "sound" }[id];
      if (key) { setPref(key, prefs()[key] === false); if (prefs()[key] && key !== "notify") Sound.prepare(true); }
      return true;
    }
    if (act) {
      id = act.getAttribute("data-act"); if (id.indexOf("de-") !== 0) return false;
      Sound.prepare(true);
      if (id === "de-ring") { var l = RW.Settings && RW.Settings.layer(); if (l && l.close) l.close(); setTimeout(D.testDoorbell, 450); }
      if (id === "de-test") D.testNotification();
      return true;
    }
    return false;
  };
  if (RW.registerSettingsPage) {
    RW.registerSettingsPage({ id: "screen", title: window.RW.tr("Screen & Doorbell"), symbol: "bell.badge.fill", tint: "rgb(255,59,48)", after: "display",
      keywords: "screen keep awake on sleep auto-lock lock dim black doorbell door bell camera chime ring notifications notification banner alerts sound offline",
      build: D.settingsPage, onClick: D.settingsClick });
  }
})();
