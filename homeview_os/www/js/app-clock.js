/* HomeMode Web: the orange clock apps (ClockApps.swift TimersView: tab 0 Timers, 1 Alarms, 2 World Clock; PresetDial, RunningDial,
   TimerPage with its TickRing, AlarmsTab with Apple's wide switch and the wheel editor, WorldClockTab) and the timers themselves
   (TimerService.swift), plus the Home Screen's Timers widget (HomeScreenGrid.swift TimersWidget).

   Timers and alarms live in this browser (RW.save), timers as absolute end times so a reload keeps them. A timer that ends rings
   with a WebAudio chime (the native Chime pattern) and an on-screen alert (RootView TimerRingOverlay) while the page is open;
   Safari without AudioContext (iOS 5) shows the alert silently.

   For other scripts:  RW.Timers.add(seconds, label) -> timer   RW.Timers.list()   RW.Timers.cancel(id)   pause(id)  resume(id)
   extend(id, seconds)  get(id)  ringing()  left(timer)  text(seconds)  on(fn) -> off   (fn("change") / fn("tick") / fn("ring"))
   Every size is in canvas points; u = the short side / 1024 (Apple points). Plain ES5 for old Safari. */
(function () {
  "use strict";
  var RW = window.RW, App = RW.App, Home = RW.Home, px = RW.px, esc = RW.esc;
  var ORANGE = "rgb(240,139,51)", BLUE = "rgb(10,132,255)";

  /* ================= small helpers ================= */
  /** Text with its first baseline at `base` and its leading / centre / trailing edge at x (native atBaseline): SF's ascent is
      .952 em in a 1.193 em line box. o: { a: "l"|"c"|"r", w: weight, c: colour, cls, clock, act, attrs } */
  function T(html, x, base, size, o) {
    o = o || {};
    var a = o.a || "l", left = a === "l" ? x : a === "c" ? x - 1000 : x - 2000;
    return '<div class="ck-t' + (o.cls ? " " + o.cls : "") + (o.act ? " ck-tap" : "") + '"' + (o.act ? ' data-act="' + o.act + '"' : "") + (o.clock ? ' data-clock="1"' : "") + (o.attrs || "") +
      ' style="left:' + px(left) + ';top:' + px(base - 0.952 * size) + ';width:' + px(2000) + ';text-align:' + (a === "l" ? "left" : a === "c" ? "center" : "right") +
      ';font-size:' + px(size) + (o.w ? ";font-weight:" + o.w : "") + (o.c ? ";color:" + o.c : "") + '">' + html + '</div>';
  }
  RW.ckText = T;
  function bar(u) { var m = 1024 * u; return { inset: m * 0.06, button: m * 0.09, trailing: m * 0.09, time: m * 0.03 / 0.705 }; }
  function boxCSS(x, y, w, h) { return "left:" + px(x) + ";top:" + px(y) + ";width:" + px(w) + ";height:" + px(h); }
  function use12() { return !RW.use24Hour(); }
  function hm(h, m) { return use12() ? [((h + 11) % 12 + 1) + ":" + RW.pad2(m), h < 12 ? "AM" : "PM"] : [RW.pad2(h) + ":" + RW.pad2(m), null]; }
  function timerText(s) { var t = Math.ceil(s - 1e-6); if (t < 0) t = 0; return t >= 3600 ? Math.floor(t / 3600) + ":" + RW.pad2(Math.floor(t % 3600 / 60)) + ":" + RW.pad2(t % 60) : RW.pad2(Math.floor(t / 60)) + ":" + RW.pad2(t % 60); }
  /** HVTimer.text: the widget's "4:59" (no leading zero on the minutes). */
  function shortText(s) { var t = Math.ceil(s - 1e-6); if (t < 0) t = 0; return t >= 3600 ? Math.floor(t / 3600) + ":" + RW.pad2(Math.floor(t % 3600 / 60)) + ":" + RW.pad2(t % 60) : Math.floor(t / 60) + ":" + RW.pad2(t % 60); }
  function unitOf(total) { var mins = Math.floor(total / 60); return mins >= 60 && mins % 60 === 0 ? mins / 60 + window.RW.tr(" HR") : mins + " MIN"; }

  // complication glyphs: Phosphor Icons (MIT, c) 2020-2024), converted to 24-unit filled outlines
  RW.addIcons({
    "rw.timer": "M9.01 1.65 9.26 2.06 9.65 2.24 14.25 2.25 14.78 2.03 15 1.5 14.78 0.97"
     +" 14.35 0.76 9.75 0.75 9.19 1.01 9.01 1.6ZM7 5.27 5.64 6.39 4.52 7.75 3"
     +".69 9.31 3.17 10.99 3 12.75 3.17 14.51 3.69 16.19 4.52 17.75 5.64 19.1"
     +"1 7 20.23 8.56 21.06 10.24 21.58 12 21.75 13.76 21.58 15.44 21.06 17 2"
     +"0.23 18.36 19.11 19.48 17.75 20.31 16.19 20.83 14.51 21 12.75 20.83 10"
     +".99 20.31 9.31 19.48 7.75 18.36 6.39 17 5.27 15.44 4.44 13.76 3.92 12 "
     +"3.75 10.24 3.92 8.56 4.44ZM12.46 13.35 11.9 13.49 11.47 13.28 11.25 12"
     +".75 11.4 12.29 15.29 8.4 15.75 8.25 16.21 8.4 16.49 8.9 16.35 9.46 12."
     +"53 13.28Z",
    "rw.alarm": "M5.9 3.38 5.99 2.9 5.78 2.47 5.25 2.25 4.79 2.4 1.65 5.54 1.5 6 1.65 6"
     +".46 2.15 6.74 2.71 6.6 5.85 3.46ZM18.94 2.28 18.46 2.31 18.1 2.62 18.0"
     +"1 3.1 18.15 3.46 21.29 6.6 21.75 6.75 22.21 6.6 22.49 6.1 22.35 5.54 1"
     +"9.04 2.31ZM20.52 9.86 19.79 8.25 19.14 7.27 18.36 6.39 17 5.27 15.44 4"
     +".44 13.76 3.92 12 3.75 10.24 3.92 8.56 4.44 7 5.27 5.64 6.39 4.52 7.75"
     +" 3.69 9.31 3.17 10.99 3 12.75 3.17 14.51 3.69 16.19 4.52 17.75 5.64 19"
     +".11 7 20.23 8.56 21.06 10.24 21.58 12 21.75 13.76 21.58 15.44 21.06 17"
     +" 20.23 18.36 19.11 19.48 17.75 20.31 16.19 20.83 14.51 21 12.75 20.92 "
     +"11.58 20.69 10.42ZM17.99 12.9 17.74 13.31 17.3 13.5 12 13.5 11.51 13.3"
     +"1 11.25 12.75 11.25 7.5 11.47 6.97 11.81 6.78 12.19 6.78 12.53 6.97 12"
     +".72 7.31 12.75 12 17.35 12.01 17.85 12.29 17.99 12.85Z",
    "rw.repeat": "M2.28 12.19 2.47 12.53 2.81 12.72 3.19 12.72 3.53 12.53 3.72 12.19 3.8"
     +" 11.31 4.03 10.31 4.64 9.08 5.81 7.84 7.31 7.03 9 6.75 18 6.75 18.06 8"
     +".54 18.4 8.91 18.82 9 19.28 8.78 21.56 6.49 21.74 6.15 21.71 5.76 19.2"
     +"8 3.22 18.75 3 18.33 3.13 18.03 3.53 18 5.25 9 5.25 8.12 5.31 6.83 5.6"
     +"1 6.02 5.95 4.89 6.65 4.23 7.23 3.39 8.25 2.77 9.42 2.48 10.25 2.26 12"
     +".1ZM20.9 11.26 20.54 11.4 20.31 11.71 20.07 13.36 19.36 14.92 18.19 16"
     +".16 17.01 16.85 15.34 17.24 6 17.25 5.94 15.46 5.67 15.13 5.18 15 4.72"
     +" 15.22 2.44 17.51 2.26 17.85 2.31 18.29 4.72 20.78 5.25 21 5.67 20.87 "
     +"5.97 20.47 6 18.75 15.44 18.74 16.32 18.62 17.58 18.23 18.75 17.61 19."
     +"45 17.07 20.35 16.11 21.05 14.98 21.52 13.75 21.75 12 21.49 11.44 20.9"
     +"5 11.25Z",
    "rw.stop": "M20.25 5.25 20.25 18.85 20.1 19.41 19.74 19.88 19.32 20.14 18.75 20.25"
     +" 5.25 20.25 4.59 20.1 4.12 19.74 3.86 19.32 3.75 18.75 3.75 5.25 3.9 4"
     +".59 4.26 4.12 4.68 3.86 5.25 3.75 18.85 3.75 19.32 3.86 19.81 4.19 20."
     +"1 4.59 20.25 5.15Z",
    "rw.bell": "M20.69 16.31 20.16 14.84 19.77 13.1 19.57 11.53 19.44 8.77 19.24 7.81 "
     +"18.93 6.88 17.95 5.18 16.57 3.8 14.87 2.82 13.94 2.51 12.98 2.31 11.02"
     +" 2.31 9.13 2.82 8.25 3.25 7.43 3.8 6.05 5.18 5.5 6 4.76 7.81 4.56 8.77"
     +" 4.43 11.53 4.14 13.58 3.74 15.2 3.02 16.98 3.09 17.76 3.64 18.48 4.37"
     +" 18.74 8.33 18.75 8.79 19.94 9.63 20.9 10.35 21.37 11.15 21.65 12.43 2"
     +"1.72 13.26 21.53 14.37 20.9 15.21 19.94 15.67 18.75 19.5 18.75 20.25 1"
     +"8.55 20.73 18.11 20.95 17.63 20.97 16.98 20.79 16.49ZM11.88 20.25 11.2"
     +"1 20.11 10.61 19.77 10.14 19.26 9.88 18.75 14.12 18.75 13.79 19.36 13."
     +"3 19.84 12.68 20.14 12 20.25Z"
  });

  /* ================= gestures shared by the pages ================= */
  var suppressAt = 0;
  function suppressed() { return Date.now() - suppressAt < 300; }
  RW.ckSuppressed = suppressed;
  /** The page's swipe-to-close edges (pages.js edgeClose): up from the bottom edge, or in from the left edge. */
  function edgeTracker(layer, p) {
    if (p.y > RW.H - 70 || p.x < 36) {
      var st = p;
      return { claimed: false, move: function (q) { if (!this.claimed && (q.y - st.y < -90 || q.x - st.x > 140)) { this.claimed = true; layer.close(); } }, up: function () {}, cancel: function () {} };
    }
    return null;
  }
  RW.ckEdge = edgeTracker;
  /** A hold (0.55 s without moving) runs onHold; the click that follows the lift is swallowed (contextMenu on native). */
  function holdTracker(p, onHold) {
    var st = p, fired = false, t = setTimeout(function () { fired = true; RW.haptic(); onHold(); }, 550);
    return { claimed: false, move: function (q) { if (Math.abs(q.x - st.x) > 10 || Math.abs(q.y - st.y) > 10) clearTimeout(t); }, up: function () { clearTimeout(t); if (fired) suppressAt = Date.now(); }, cancel: function () { clearTimeout(t); } };
  }
  RW.ckHold = holdTracker;
  /** A context menu: one or more rows near (x, y), dismissed by a tap anywhere else. */
  function showMenu(parent, x, y, rows, light) {
    var wrap = RW.el("div", "ck-menuwrap"), box = RW.el("div", "ck-menu" + (light ? " light" : "")), w = 300, h = rows.length * 80;
    x = RW.clamp(x - w / 2, 20, RW.W - w - 20); y = RW.clamp(y, 20, RW.H - h - 20);
    box.style.cssText = boxCSS(x, y, w, h) + ";border-radius:" + px(26);
    box.innerHTML = rows.map(function (r, i) { return '<div class="ck-mrow' + (r.red ? " red" : "") + '" data-row="' + i + '" style="height:' + px(80) + ';line-height:' + px(80) + ';font-size:' + px(30) + ';padding:0 ' + px(30) + '">' + esc(r.label) + '</div>'; }).join("");
    wrap.appendChild(box); parent.appendChild(wrap);
    wrap.addEventListener("click", function (e) {
      e.stopPropagation(); if (suppressed()) return;
      var r = e.target.closest ? e.target.closest("[data-row]") : null;
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      if (r) rows[+r.getAttribute("data-row")].fn();
    });
    return wrap;
  }
  RW.ckMenu = showMenu;
  function actOf(e) { var t = e.target; return t && t.closest ? t.closest("[data-act]") : null; }

  /** A picker column (WheelColumn): the selected row big, neighbours smaller and dimmer; drags follow the finger and snap.
      o: { items, index, x, cy, pitch, big, small, rows, wraps, light, w, h, onChange } */
  function Wheel(parent, o) {
    this.o = o; this.index = o.index; this.off = 0; this.els = [];
    for (var k = -o.rows; k <= o.rows; k++) { var e = RW.el("div", "ck-wr num"); parent.appendChild(e); this.els.push(e); }
    this.hit = RW.el("div", "ck-whit"); this.hit.style.cssText = boxCSS(o.x - o.w / 2, o.cy - o.h / 2, o.w, o.h); this.hit.ckWheel = this; parent.appendChild(this.hit);
    this.draw();
  }
  Wheel.prototype.draw = function () {
    var o = this.o, n = o.items.length;
    for (var j = 0; j < this.els.length; j++) {
      var k = j - o.rows, e = this.els[j], idx = o.wraps ? (((this.index + k) % n) + n) % n : this.index + k;
      if (idx < 0 || idx >= n) { e.style.display = "none"; continue; }
      var dist = Math.abs(k + this.off), t = Math.min(dist, 1), size = o.big - (o.big - o.small) * t;
      var v = o.light ? Math.max(0, 1 - 0.55 * t - Math.max(0, dist - 1) * 0.2) : Math.max(0, 1 - 0.7 * t - Math.max(0, dist - 1) * 0.3);
      var g = Math.round(o.light ? 255 - v * 255 : v * 255);
      var s = e.style, cy = o.cy + (k + this.off) * o.pitch;
      s.display = "block"; s.left = px(o.x - 300); s.width = px(600); s.top = px(cy - 0.5965 * size); s.fontSize = px(size); s.color = "rgb(" + g + "," + g + "," + g + ")";
      if (e.textContent !== o.items[idx]) e.textContent = o.items[idx];
    }
  };
  Wheel.prototype.track = function (p) {
    var self = this, o = this.o, n = o.items.length, start = this.index, y0 = p.y;
    if (this.snap) { this.snap.stop = true; this.snap = null; }
    function end() {
      var off0 = self.off; if (!off0) return;
      self.snap = RW.tween(0.2, "out", function (q) { self.off = off0 * (1 - q); self.draw(); });
    }
    return { claimed: true, move: function (q) {
      var total = (q.y - y0) / o.pitch, steps = Math.round(total), ni = start - steps;
      ni = o.wraps ? ((ni % n) + n) % n : RW.clamp(ni, 0, n - 1);
      self.off = o.wraps || ni === start - steps ? total - steps : 0;
      if (ni !== self.index) { self.index = ni; if (o.onChange) o.onChange(ni); }
      self.draw();
    }, up: end, cancel: end };
  };
  RW.ckWheel = Wheel;
  function wheelAt(target) { var h = target && target.closest ? target.closest(".ck-whit") : null; return h ? h.ckWheel : null; }
  RW.ckWheelAt = wheelAt;

  /* ================= the timers (TimerService.swift) ================= */
  var Timers = RW.Timers = { items: [], noSave: false, listeners: [] };
  (function () { var a = RW.load("timers", null); if (a && a.length) Timers.items = a.filter(function (t) { return t && t.id && t.total != null; }); })();
  function save() { if (!Timers.noSave) RW.save("timers", Timers.items.length ? Timers.items : null); }
  function find(x) { var id = x && x.id ? x.id : x; for (var i = 0; i < Timers.items.length; i++) if (Timers.items[i].id === id) return Timers.items[i]; return null; }
  function emit(what) { var l = Timers.listeners.slice(); for (var i = 0; i < l.length; i++) { try { l[i](what); } catch (e) { console.log("[timers] " + e); } } }
  function changed() { save(); emit("change"); schedule(); }
  Timers.left = function (t, at) { if (t.endsAt != null) return Math.max(0, (t.endsAt - (at || Date.now())) / 1000); return t.remaining; };
  Timers.text = timerText;
  Timers.list = function () { return Timers.items.slice(); };
  Timers.get = function (id) { return find(id); };
  Timers.on = function (fn) { Timers.listeners.push(fn); return function () { var i = Timers.listeners.indexOf(fn); if (i >= 0) Timers.listeners.splice(i, 1); }; };
  Timers.add = function (seconds, label) {
    seconds = Math.max(0.1, +seconds || 0);
    var t = { id: RW.uuid(), label: label || window.RW.tr("Timer"), total: seconds, endsAt: Date.now() + seconds * 1000, remaining: seconds, ringing: false };
    Timers.items.push(t); prepareAudio(true); changed(); return t;
  };
  Timers.pause = function (id) { var t = find(id); if (!t || t.endsAt == null || t.ringing) return; t.remaining = Timers.left(t); t.endsAt = null; changed(); };
  Timers.resume = function (id) { var t = find(id); if (!t || t.endsAt != null) return; t.endsAt = Date.now() + t.remaining * 1000; changed(); };
  Timers.toggle = function (id) { var t = find(id); if (!t) return; if (t.endsAt == null) Timers.resume(t); else Timers.pause(t); };
  Timers.extend = function (id, s) { var t = find(id); if (!t) return; t.total += s; if (t.endsAt != null) t.endsAt += s * 1000; else t.remaining += s; changed(); };
  // An unchanged duration leaves the original deadline intact during a rename.
  Timers.edit=function(id,label,seconds){
    var t=find(id);
    if(!t||t.ringing||Timers.left(t)<=0)return false;
    if(seconds!=null){
      if(!isFinite(seconds)||seconds<1||seconds!==Math.floor(seconds))return false;
      t.total=t.remaining=seconds;
      if(t.endsAt!=null)t.endsAt=Date.now()+seconds*1000;
    }
    t.label=String(label||"").trim()||RW.tr("Timer");
    changed();return true;
  };
  Timers.open=function(id){
    if(!find(id))return;
    var active=layerNamed("timers")||layerNamed("clock");
    if(!active){App.openScreen("timers",null);active=layerNamed("timers");}
    if(active&&active.openTimer)active.openTimer(id);
  };
  Timers.cancel = Timers.remove = function (id) {
    var t = find(id); if (!t) return;
    Timers.items.splice(Timers.items.indexOf(t), 1);
    if (!Timers.ringing()) stopRing();
    changed();
  };
  Timers.removeAll = function () { Timers.items = []; stopRing(); changed(); };
  Timers.ringing = function () { for (var i = 0; i < Timers.items.length; i++) if (Timers.items[i].ringing) return Timers.items[i]; return null; };
  Timers.running = function () { return Timers.items.filter(function (t) { return !t.ringing && t.endsAt != null; }); };

  /* ---------- alarms and world clocks (AppModel alarms / worldClocks) ---------- */
  var alarms = null, firedAlarm = "";
  /** The saved alarms; the sample home starts with DemoMode's two (kept in memory until one is changed). */
  function getAlarms() {
    if (alarms) return alarms;
    var s = RW.load("alarms", null);
    if (s) { alarms = s; return alarms; }
    if (!Home.ha) return [];
    alarms = Home.ha.fake ? [{ id: RW.uuid(), hour: 6, minute: 45, label: window.RW.tr("Weekdays"), on: true }, { id: RW.uuid(), hour: 8, minute: 30, label: window.RW.tr("Weekend"), on: false }] : [];
    return alarms;
  }
  function saveAlarms() { RW.save("alarms", alarms || []); schedule(); }
  var worldClocks = RW.load("worldClocks", null) || ["America/New_York", "Europe/London", "Asia/Tokyo"];
  function saveWorld() { RW.save("worldClocks", worldClocks); }
  RW.Alarms = { list: function () { return getAlarms().slice(); }, add: function (hour, minute, label) { getAlarms().push({ id: RW.uuid(), hour: hour, minute: minute, label: label || window.RW.tr("Alarm"), on: true }); saveAlarms(); emit("change"); } };

  /* ---------- the check loop: wakes for the next second of a running timer, else the next minute when an alarm is on ---------- */
  var loopT = null;
  function schedule() {
    clearTimeout(loopT); loopT = null;
    var now = Date.now(), run = Timers.running(), delay = null;
    if (run.length) { prepareAudio(false); var first = run[0]; delay = ((first.endsAt - now) % 1000 + 1000) % 1000 + 8; if (delay < 40) delay += 1000; }
    else if (getAlarms().some(function (a) { return a.on; })) {
      var d = new Date(now), mins = d.getHours() * 60 + d.getMinutes();
      if (getAlarms().some(function (a) { return a.on && ((a.hour * 60 + a.minute - mins) % 1440 + 1440) % 1440 <= 15; })) prepareAudio(false);
      delay = (60 - d.getSeconds()) * 1000 - d.getMilliseconds() + 60;
    }
    if (delay != null) loopT = setTimeout(tick, delay);
  }
  function tick() {
    loopT = null;
    var now = Date.now(), fired = false;
    Timers.items.forEach(function (t) { if (!t.ringing && t.endsAt != null && t.endsAt <= now + 20) { t.ringing = true; fired = true; } });
    // AppModel.alarmTick: an alarm that is on and due this minute rings as a short timer with its label
    var d = new Date(now), key = d.getHours() + ":" + d.getMinutes();
    if (key !== firedAlarm) getAlarms().forEach(function (a) {
      if (a.on && a.hour === d.getHours() && a.minute === d.getMinutes()) { firedAlarm = key; Timers.items.push({ id: RW.uuid(), label: a.label, total: 0.2, endsAt: now - 1, remaining: 0.2, ringing: true }); fired = true; }
    });
    if (fired) { save(); emit("change"); startRing(); } else emit("tick");
    schedule();
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden) tick(); });

  /* ---------- the ring: the native Chime (880 Hz, a rest, 1175 Hz, a rest, looped) through WebAudio ---------- */
  var actx = null, ringSrc = null, ringBuf = null,ringGain=null;
  RW.refreshRingVolume=function(){if(ringGain&&RW.SoundPrefs)ringGain.gain.value=RW.SoundPrefs.volume("alarm");};
  function audio() { if (!actx) actx = RW.Audio.ctx(); return actx; }   // the shared context (util.js RW.Audio)
  // iOS lets a page sound only after a touch wakes the audio with a silent sample. Making the context can take a good part of a
  // second, so it is made only when a sound may come (a timer is added or running, an alarm is due within 15 minutes), never on
  // an ordinary touch; a touch only wakes a context that exists and isn't running yet.
  var woken = false;
  function wake() { if (actx && !woken) { RW.Audio.unlock(); woken = true; } }
  function prepareAudio(inGesture) { if (!actx) audio(); if (inGesture) wake(); }   // the shared listener in util.js wakes it on the next touch
  function chime(c) {
    var pattern = [[880, 0.16], [0, 0.05], [1175, 0.18], [0, 0.5]], rate = c.sampleRate || 44100, total = 0, i, j;
    for (i = 0; i < pattern.length; i++) total += Math.floor(pattern[i][1] * rate);
    var buf = c.createBuffer(1, total, rate), data = buf.getChannelData(0), at = 0;
    for (i = 0; i < pattern.length; i++) {
      var f = pattern[i][0], n = Math.floor(pattern[i][1] * rate);
      for (j = 0; j < n; j++) data[at + j] = f ? Math.sin(2 * Math.PI * f * j / rate) * Math.min(1, j / 400) * Math.min(1, (n - j) / 1600) * 0.67 : 0;
      at += n;
    }
    return buf;
  }
  function soundOn() {
    if (ringSrc) return;
    var c = audio(); if (!c) return;
    try {
      if (c.resume) c.resume();
      if (!ringBuf) ringBuf = chime(c);
      var s = c.createBufferSource(), g = c.createGain ? c.createGain() : c.createGainNode();
      s.buffer = ringBuf; s.loop = true; ringGain=g;g.gain.value = RW.SoundPrefs?RW.SoundPrefs.volume("alarm"):0.8; s.connect(g); g.connect(c.destination);
      if (s.start) s.start(0); else s.noteOn(0);
      ringSrc = s;
    } catch (e) { ringSrc = null; }
  }
  function soundOff() { if (!ringSrc) return; try { if (ringSrc.stop) ringSrc.stop(0); else ringSrc.noteOff(0); } catch (e) {} ringSrc = null;ringGain=null; }

  /* ---------- the alert (RootView TimerRingOverlay): a bell, the label, +1 Min and Stop ---------- */
  var ringLayer = null;
  function startRing() {
    var t = Timers.ringing(); if (!t) return;
    soundOn(); emit("ring");
    if (!App.overlay) { setTimeout(startRing, 500); return; }
    if (ringLayer) { ringLayer.draw(); if (App.layers.indexOf(ringLayer) !== App.layers.length - 1) { App.pop(ringLayer); App.push(ringLayer); } return; }
    var el = RW.el("div", "ck-ring"), cell = RW.el("div", "ck-ring-c"); el.appendChild(cell);
    ringLayer = { el: el, name: "timerRing", passThrough: false, down: function () { return null; }, close: function () { stopAll(); } };
    ringLayer.draw = function () {
      var r = Timers.ringing(); if (!r) return;
      cell.innerHTML = '<div class="ck-ring-tile" style="padding:' + px(60) + ';border-radius:' + px(50) + '"><div class="ck-bell" style="color:#FF9500">' + RW.icon("rw.bell", RW.n(80)) + '</div>' +
        '<div style="font-size:' + px(56) + ';font-weight:700;margin-top:' + px(28) + ';line-height:1.2">' + esc(r.label) + '</div><div style="margin-top:' + px(28) + ';white-space:nowrap">' +
        pill(window.RW.tr("+1 Min"), "plus", "more", "#fff") + '<span style="display:inline-block;width:' + px(18) + '"></span>' + pill(window.RW.tr("Stop"), "rw.stop", "stop", "#FF9500") + '</div></div>';
    };
    function pill(t, sym, act, c) { return '<div class="ck-pill" data-ring="' + act + '" style="height:' + px(76) + ';line-height:' + px(76) + ';padding:0 ' + px(34) + ';border-radius:' + px(38) + ';font-size:' + px(28) + ';color:' + c + '">' + RW.icon(sym, RW.n(26)) + '<span style="margin-left:' + px(10) + '">' + t + '</span></div>'; }
    el.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("[data-ring]") : null; if (!b) return;
      e.stopPropagation();
      var r = Timers.ringing(); if (!r) { stopRing(); return; }
      if (b.getAttribute("data-ring") === "more") { Timers.remove(r); Timers.add(60, r.label); } else Timers.remove(r);
    });
    ringLayer.draw();
    App.push(ringLayer);
  }
  function stopAll() { Timers.items = Timers.items.filter(function (t) { return !t.ringing; }); stopRing(); changed(); }
  function stopRing() {
    soundOff();
    if (ringLayer) { var l = ringLayer; ringLayer = null; App.pop(l); }
  }
  // a reload while one rings rings again
  setTimeout(function () { if (Timers.ringing()) startRing(); schedule(); }, 400);

  /* ================= the dials ================= */
  var PRESETS = [["1", "MIN", 60], ["3", "MIN", 180], ["5", "MIN", 300], ["10", "MIN", 600], ["15", "MIN", 900], ["30", "MIN", 1800], ["1", window.RW.tr("HR"), 3600], ["2", window.RW.tr("HR"), 7200]];
  /** PresetDial / RunningDial disc on a 211-pt box: fill 28/255, 60 thin ticks between r-10 and r-22. */
  function dialSVG(d, filled, start, ops) {
    var h = '<svg class="ck-svg" width="' + RW.n(d).toFixed(1) + '" height="' + RW.n(d).toFixed(1) + '" viewBox="0 0 211 211"><circle cx="105.5" cy="105.5" r="105.5" fill="' + (filled ? ORANGE : "#1c1c1c") + '"/>';
    for (var i = 0; i < 60; i++) {
      var a = start + i / 60 * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a);
      h += '<line x1="' + (105.5 + c * 95.5).toFixed(2) + '" y1="' + (105.5 + s * 95.5).toFixed(2) + '" x2="' + (105.5 + c * 83.5).toFixed(2) + '" y2="' + (105.5 + s * 83.5).toFixed(2) + '" stroke="' + (filled ? "rgb(158,84,26)" : ORANGE) + '" stroke-opacity="' + (ops ? ops(i) : filled ? 0.7 : 0.95) + '" stroke-width="2.2"/>';
    }
    if (filled) h += '<path d="M80.5 105.5H130.5M105.5 80.5V130.5" stroke="#000" stroke-width="7" stroke-linecap="round" fill="none"/>';
    return h + '</svg>';
  }
  var svgCache = {};
  function cachedSVG(d, filled) { var k = d.toFixed(2) + filled + RW.S; return svgCache[k] || (svgCache[k] = dialSVG(d, filled, 0, null)); }
  function centreBase(cy, size) { return cy + 0.352 * size; }
  function presetHTML(p, x, y, u, i) {
    var d = 211 * u;
    return '<div class="ck-dial" data-act="preset" data-i="' + i + '" style="' + boxCSS(x, y, d, d) + '">' + cachedSVG(d, false) +
      T(p[0], d / 2, centreBase(d / 2 - 10 * u, 71.5 * u), 71.5 * u, { a: "c", c: "#fff" }) + T(p[1], d / 2 - 3.5 * u, centreBase(d / 2 + 44.5 * u, 26 * u), 26 * u, { a: "c", w: 600, c: ORANGE }) + '</div>';
  }
  function plusHTML(x, y, u) { var d = 211 * u; return '<div class="ck-dial" data-act="plus" style="' + boxCSS(x, y, d, d) + '">' + cachedSVG(d, true) + '</div>'; }
  /** The orange large title right of the X (cap 6%, baseline 15%), the clock (baseline 11.7%), and the round glass X. */
  function header(root, layer, title, u) {
    var b = bar(u), hd = RW.el("div", "ck-head");
    hd.innerHTML = T(esc(title), b.inset + b.button * 1.22, 153.6 * u, 87.2 * u, { w: 600, c: ORANGE }) + T(RW.clock(new Date()), RW.W - b.trailing, 119.8 * u, b.time, { w: 600, a: "r", cls: "num", clock: true, c: "#fff" });
    root.appendChild(hd);
    var x = RW.glassCircle("xmark", b.button, false, function () { layer.close(); }, "close"); x.classList.add("ck-x"); RW.box(x, b.inset, b.inset); root.appendChild(x);
  }
  /** The dark round "+" at the bottom-right corner: 12.8% across, 5.9% from the edges. */
  function cornerPlus(root, u, act) {
    var d = 131 * u, e = RW.el("div", "ck-cplus");
    e.setAttribute("data-act", act);
    e.style.cssText = boxCSS(RW.W - 60 * u - d, RW.H - 60 * u - d, d, d);
    e.innerHTML = '<svg width="' + RW.n(d).toFixed(1) + '" height="' + RW.n(d).toFixed(1) + '" viewBox="0 0 131 131"><path d="M46.5 65.5H84.5M65.5 46.5V84.5" stroke="' + ORANGE + '" stroke-width="5.5" stroke-linecap="round"/></svg>';
    root.appendChild(e);
  }
  function scroller(root) { var sc = RW.el("div", "wp-body ck-scroll"), c = RW.el("div", "ck-content"); sc.appendChild(c); root.appendChild(sc); return { sc: sc, c: c }; }

  /* ================= Timers tab ================= */
  function timerEditor(root,layer,id){
    var t=find(id);if(!t||t.ringing||layer.ckModal)return;
    var initial=Math.max(1,Math.ceil(Timers.left(t))),wrap=RW.el("div","hf-edit-time");
    var fields=["Hours","Minutes","Seconds"].map(function(name,i){
      var value=[Math.floor(initial/3600),Math.floor(initial/60)%60,initial%60][i];
      return '<label><input type="number" inputmode="numeric" required min="0" max="'+(i?59:Math.max(99,value))+'" value="'+value+'">'+esc(RW.tr(name))+'</label>';
    }).join("");
    wrap.innerHTML='<form role="dialog" aria-label="Edit Timer"><header><button type="button">Cancel</button><strong>Edit Timer</strong><button type="submit">Save</button></header><label class="hf-label">Label<input maxlength="64" type="text"></label><p>Time remaining</p><section>'+fields+'</section><small role="alert"></small></form>';
    root.parentNode.appendChild(wrap);
    var form=wrap.firstElementChild,name=form.querySelector('input[type=text]'),inputs=form.querySelectorAll('input[type=number]');
    name.value=t.label;
    function close(){if(wrap.parentNode)wrap.parentNode.removeChild(wrap);if(layer.ckModal===modal)layer.ckModal=null;}
    var modal=layer.ckModal={dismissTimer:close,id:id};
    form.querySelector("button").focus();
    wrap.onclick=function(e){e.stopPropagation();if(e.target===wrap||e.target===form.querySelector("button"))close();};
    wrap.onkeydown=function(e){e.stopPropagation();if(e.key==="Escape")close();};
    form.onsubmit=function(e){
      e.preventDefault();
      var seconds=+inputs[0].value*3600 + +inputs[1].value*60 + +inputs[2].value;
      if(!seconds){form.querySelector("small").textContent="Set at least one second.";return;}
      close();Timers.edit(id,name.value,seconds===initial?null:seconds);
    };
  }
  function timerMenu(root,layer,id,p){
    showMenu(root,p.x,p.y,[
      {label:RW.tr("Edit"),fn:function(){timerEditor(root,layer,id);}},
      {label:RW.tr("+1 Min"),fn:function(){Timers.extend(id,60);}},
      {label:RW.tr("Delete"),red:true,fn:function(){Timers.remove(id);}}
    ]);
  }
  function timerList(root, layer, u, st, render) {
    var W=RW.W,d=211*u,pitch=241*u,gap=pitch-d,cols=Math.max(3,Math.floor((W-90*u+gap)/pitch));
    var lead=Math.max(45*u,(W-cols*d-(cols-1)*gap)/2),s=scroller(root),rows=[],revealed=null;
    var rowH=Math.max(94,142*u),del=Math.max(100,134*u);
    header(root,layer,RW.tr("Timers"),u);
    s.sc.style.top=px(193*u);s.sc.style.height=px(RW.H-193*u);
    function slide(row,open){
      if(!row)return;
      row.classList.toggle("revealed",open);
      row.firstElementChild.disabled=!open;
      row.lastElementChild.style.transform=open?"translateX("+px(-del)+")":"";
      revealed=open?row:null;
    }
    function build(){
      revealed=null;
      var run=Timers.items,h="",i;
      run.forEach(function(t,j){
        var paused=t.endsAt==null;
        h+='<div class="hf-time-row" data-id="'+esc(t.id)+'" style="'+boxCSS(lead,22*u+j*rowH,W-2*lead,rowH-12*u)+';font-size:'+px(Math.max(18,25*u))+'">'+
          '<button type="button" data-act="delete" disabled style="width:'+px(del)+'">Delete</button><div class="hf-time-front">'+
          '<button type="button" data-act="run"><span class="num ck-rt"></span><span class="ell">'+esc(t.label)+'</span></button>'+
          '<button type="button" data-act="toggle" class="'+(paused?'paused':'')+'">'+(paused?'Resume':'Pause')+'</button></div></div>';
      });
      var py=40*u+run.length*rowH;
      for(i=0;i<=PRESETS.length;i++){
        var x=lead+(i%cols)*pitch,y=py+Math.floor(i/cols)*pitch;
        h+=i<PRESETS.length?presetHTML(PRESETS[i],x,y,u,i):plusHTML(x,y,u);
      }
      s.c.style.height=px(py+Math.ceil((PRESETS.length+1)/cols)*pitch+130*u);
      s.c.innerHTML=h;
      var texts=s.c.querySelectorAll(".ck-rt");
      rows=run.map(function(t,j){return {t:t,txt:texts[j]};});tick();
    }
    function tick(){
      var now=Date.now();rows.forEach(function(r){
        var tx=timerText(Timers.left(r.t,now));if(tx!==r.txt.textContent)r.txt.textContent=tx;
      });
    }
    root.addEventListener("click",function(e){
      var a=actOf(e);if(!a||suppressed()||layer.ckModal)return;
      var k=a.getAttribute("data-act"),row=a.closest(".hf-time-row"),id=row&&row.getAttribute("data-id");
      if(revealed&&!(k==="delete"&&row===revealed)){slide(revealed,false);return;}
      if(k==="delete"&&row&&row===revealed){Timers.remove(id);return;}
      if(k==="toggle"){Timers.toggle(id);return;}
      if(k==="run"&&find(id)){st.selected=id;st.showList=false;render(true);return;}
      if(k==="preset"){var p=PRESETS[+a.getAttribute("data-i")];Timers.add(p[2],p[0]+" "+p[1]);s.sc.scrollTop=0;}
      if(k==="plus")customSheet(root,layer);
    });
    root.oncontextmenu=function(e){var row=e.target.closest(".hf-time-row");if(!row)return;e.preventDefault();
      if(!root.querySelector(".ck-menuwrap"))timerMenu(root,layer,row.getAttribute("data-id"),{x:e.clientX/RW.S,y:e.clientY/RW.S});};
    build();
    return {refresh:build,tick:tick,down:function(p,target){
      var row=target&&target.closest&&target.closest(".hf-time-row");
      if(!row||target.closest('[data-act="delete"]'))return null;
      if(revealed&&revealed!==row)slide(revealed,false);
      var open=row===revealed,front=row.lastElementChild,vertical=false,held=false;
      var hold=holdTracker(p,function(){
        if(layer.closing||!root.parentNode||!row.parentNode||root.querySelector(".ck-menuwrap"))return;
        held=true;slide(row,false);timerMenu(root,layer,row.getAttribute("data-id"),p);
      });
      function finish(show){front.style.transition="";slide(row,show);suppressAt=Date.now();}
      return {claimed:false,move:function(q){
        hold.move(q);
        if(held||vertical)return;
        var dx=q.x-p.x,dy=q.y-p.y;
        if(!this.claimed){
          if(Math.max(Math.abs(dx),Math.abs(dy))<11)return;
          if(Math.abs(dy)>=Math.abs(dx)){vertical=true;return;}
          this.claimed=true;front.style.transition="none";
        }
        front.style.transform="translateX("+px(RW.clamp(dx-(open?del:0),-del,0))+")";
      },up:function(q){hold.up();if(this.claimed)finish(q.x-p.x<(open?del*.32:-del*.32));},
      cancel:function(){hold.cancel();if(this.claimed)finish(open);}};
    }};
  }
  /** The "+" sheet: "20 minutes", a slider from 1 to 180, Start (TimersView customSheet). */
  function customSheet(root, layer) {
    var W = RW.W, H = RW.H, mins = 20, cw = Math.min(W - 80, 640), ch = 440, cx = (W - cw) / 2, cy = (H - ch) / 2;
    var wrap = RW.el("div", "ck-modal hf-timer"), dim = RW.el("div", "ck-dim"), card = RW.el("div", "ck-sheet");
    dim.setAttribute("data-act", "cancel");
    card.style.cssText = boxCSS(cx, cy, cw, ch) + ";border-radius:" + px(38);
    var sw = 30, tw = RW.tw(window.RW.tr("Start"), 28, 600) + 120, th = 28 * 1.193 + 36, tl = 40, tr = cw - 80;
    card.innerHTML = T(window.RW.tr("Add Timer"), cw / 2, 64, 32, { a: "c", w: 600, c: "#fff" }) + T(window.RW.tr("Cancel"), 32, 64, 30, { c: ORANGE, act: "cancel" }) +
      T("20 minutes", cw / 2, 196, 60, { a: "c", w: 300, c: "#fff", cls: "num ck-mins" }) +
      '<div class="ck-slider" style="' + boxCSS(tl - 20, 236, tr + 40, 60) + '"><div class="ck-track" style="' + boxCSS(20, 27, tr, 6) + ';border-radius:' + px(3) + '"><i></i></div><div class="ck-knob" style="' + boxCSS(0, 15, sw, sw) + '"></div></div>' +
      '<div class="ck-start" data-act="start" style="' + boxCSS(cw / 2 - tw / 2, 330, tw, th) + ';border-radius:' + px(th / 2) + ';font-size:' + px(28) + ';line-height:' + px(th) + window.RW.tr('">Start</div>');
    wrap.appendChild(dim); wrap.appendChild(card); root.appendChild(wrap);
    var fill = card.querySelector(".ck-track i"), knob = card.querySelector(".ck-knob"), label = card.querySelector(".ck-mins");
    /** Apple's wording: "45 minutes", "1 HR 30 MIN" once it is an hour or more. */
    function durText(m) {
      if (m < 60) return m + (m === 1 ? window.RW.tr(" minute") : window.RW.tr(" minutes"));
      var h = Math.floor(m / 60), r = m % 60;
      return h + (h === 1 ? window.RW.tr(" HR") : window.RW.tr(" HRS")) + (r ? " " + r + window.RW.tr(" MIN") : "");
    }
    function set(m) { mins = RW.clamp(Math.round(m), 1, 180); var f = (mins - 1) / 179; fill.style.width = (f * 100).toFixed(2) + "%"; knob.style.left = px(20 + f * tr - sw / 2); label.textContent = durText(mins); }
    set(20);
    void wrap.offsetWidth; wrap.classList.add("in");   // the dim fades and the card rises, like a sheet
    function close() {
      wrap.classList.remove("in"); layer.ckModal = null;
      setTimeout(function () { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); }, 280);
    }
    wrap.addEventListener("click", function (e) {
      e.stopPropagation(); var a = actOf(e); if (!a) return;
      var k = a.getAttribute("data-act");
      if (k === "cancel" || a === dim) close();
      if (k === "start") { close(); Timers.add(mins * 60, unitOf(mins * 60)); }
    });
    function slide(q) { set(1 + RW.clamp((q.x - (cx + tl)) / tr, 0, 1) * 179); }
    layer.ckModal = { down: function (p, target) {
      if (target && target.closest && target.closest(".ck-slider")) { slide(p); return { claimed: true, move: slide, up: function () {}, cancel: function () {} }; }
      return null;
    }, set: set };
    return layer.ckModal;
  }

  /* ---------- one timer: the big page (TimerPage + TickRing + DissolveDigits) ---------- */
  function timerPage(root, layer, u, st, render) {
    var W = RW.W, H = RW.H, t = find(st.selected) || Timers.items[0], b = bar(u), unit = unitOf(t.total);
    if(t.total%60)unit=timerText(t.total);
    var R = 415 * u, len = 47 * u, sz = 2 * R + 20 * u, c = sz / 2, i, lines = "";
    for (i = 0; i < 60; i++) {
      var a = -Math.PI / 2 + i / 60 * 2 * Math.PI, co = Math.cos(a), si = Math.sin(a);
      lines += '<line x1="' + (c + co * (R - len + 5 * u)).toFixed(2) + '" y1="' + (c + si * (R - len + 5 * u)).toFixed(2) + '" x2="' + (c + co * (R - 5 * u)).toFixed(2) + '" y2="' + (c + si * (R - 5 * u)).toFixed(2) + '"/>';
    }
    var h = '<svg class="ck-ringsvg" style="' + boxCSS(W / 2 - c, H / 2 - c, sz, sz) + '" width="' + RW.n(sz).toFixed(1) + '" height="' + RW.n(sz).toFixed(1) + '" viewBox="0 0 ' + sz.toFixed(2) + ' ' + sz.toFixed(2) + '"><g stroke="' + ORANGE + '" stroke-width="' + (11 * u).toFixed(2) + '" stroke-linecap="round">' + lines + '</g></svg>';
    if (t.label.toUpperCase() !== unit) h += T(esc(t.label.length>26?t.label.slice(0,25)+"…":t.label), W / 2, H / 2 - 118 * u, (t.label.length>18?29:43.5) * u, { a: "c", w: 500, c: "rgb(189,189,189)" });
    h += T("", W / 2, H / 2 + 72 * u, 188 * u, { a: "c", w: 600, c: "#fff", cls: "num ck-digits" });
    h += T(unit, W / 2, H / 2 + 151 * u, 38 * u, { a: "c", w: 600, c: ORANGE });
    h += T(RW.clock(new Date()), W - b.trailing, 119.8 * u, b.time, { w: 600, a: "r", cls: "num", clock: true, c: "#fff" });
    // the corner discs: timer list (top left), cancel X (bottom left), pause / play (bottom right)
    function disc(act, d, x, y, bg, sym, gs, col, id) { return '<div class="ck-disc" data-act="' + act + '"' + (id ? ' id="' + id + '"' : "") + ' style="' + boxCSS(x - d / 2, y - d / 2, d, d) + ';background:' + bg + ';color:' + col + '">' + RW.icon(sym, RW.n(gs)) + '</div>'; }
    h += disc("list", 97 * u, 98.3 * u, 119.8 * u, "rgb(43,43,43)", "rw.timer", 40 * u, ORANGE, "timer-list");
    h += disc("cancel", 148.5 * u, 104.5 * u, H - 125 * u, "rgb(43,43,43)", "xmark", 50 * u, "#fff", "trash");
    h += disc("pause", 158.7 * u, W - 125 * u, H - 115 * u, ORANGE, t.endsAt == null ? "play.fill" : "pause.fill", 56 * u, "#000", "pause");
    h+='<button type="button" class="hf-detail-edit" data-act="edit" style="top:'+px(83*u)+';left:'+px(170*u)+'">Edit</button>';
    root.innerHTML = h;
    ["list","cancel","pause"].forEach(function(k){
      var el=root.querySelector('[data-act="'+k+'"]');
      el.setAttribute("role","button");el.tabIndex=0;
      el.setAttribute("aria-label",k==="list"?"All timers":k==="cancel"?"Cancel timer":t.endsAt==null?"Resume":"Pause");
      el.onkeydown=function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();el.click();}};
    });
    var ln = root.querySelectorAll(".ck-ringsvg line"), dg = root.querySelector(".ck-digits"), slots = [], lastRem = -1;
    // an hour or more ("1:02:02") is set smaller so it stays inside the ring (native lets it run over)
    var size, dw, cw, mid = H / 2 + 72 * u - 0.352 * 188 * u;
    function digits(s) {
      if (slots.length !== s.length) {
        size = 188 * u * (s.length > 5 ? 0.74 : 1); dw = RW.tw("8", size, 600); cw = RW.tw(":", size, 600);
        dg.style.fontSize = px(size); dg.style.top = px(mid + 0.352 * size - 0.952 * size);
        dg.innerHTML = s.split("").map(function (ch) { return '<span class="ck-slot" style="width:' + px(ch === ":" ? cw : dw) + '"><b class="ck-ph">' + (ch === ":" ? ":" : "8") + '</b><span class="ck-ch">' + ch + '</span></span>'; }).join("");
        slots = []; var sp = dg.querySelectorAll(".ck-slot");
        for (var k = 0; k < sp.length; k++) slots.push({ el: sp[k], ch: s.charAt(k), cur: sp[k].lastChild });
        return;
      }
      slots.forEach(function (sl, k) {
        var ch = s.charAt(k); if (sl.ch === ch) return; sl.ch = ch;
        if (RW.classic) { sl.cur.textContent = ch; return; }
        // only the character that changes crossfades (about 70 ms)
        var old = sl.cur, nw = RW.el("span", "ck-ch ck-fade"); nw.textContent = ch; nw.style.opacity = 0; sl.el.appendChild(nw); sl.cur = nw;
        void nw.offsetWidth; nw.style.opacity = 1; old.classList.add("ck-fade"); old.style.opacity = 0;
        setTimeout(function () { if (old.parentNode) old.parentNode.removeChild(old); }, 140);
      });
    }
    function tick() {
      var tt = find(t.id); if (!tt) return;
      var left = Timers.left(tt), rem = tt.total > 0 ? Math.ceil(left / tt.total * 60 - 1e-6) : 0;
      digits(timerText(left));
      if (rem !== lastRem) {
        lastRem = rem;
        var dimN = Math.max(1, 60 - rem);
        for (var k = 0; k < 60; k++) ln[k].setAttribute("stroke-opacity", k < rem ? 1 : (0.1 + 0.3 * Math.min(1, (59 - k) / dimN)).toFixed(3));
      }
    }
    tick();
    root.addEventListener("click", function (e) {
      var a = actOf(e); if (!a || suppressed()) return;
      var k = a.getAttribute("data-act"), tt = find(t.id); if (!tt) return;
      if (k === "list") { st.selected=null; st.showList = true; render(); }
      if(k==="edit")timerEditor(root,layer,t.id);
      if (k === "cancel") {st.selected=null;st.showList=true;Timers.remove(tt);}
      if (k === "pause") Timers.toggle(tt);
    });
    return { refresh: function () { render(true); }, tick: tick, down:function(p,target){
      if(!target||!target.closest||target.closest("[data-act],.ck-menuwrap"))return null;
      return holdTracker(p,function(){if(!layer.closing&&root.parentNode)timerMenu(root,layer,t.id,p);});
    } };
  }

  /* ================= Alarms tab ================= */
  /** sts-tour_t35.300s: cards 17.7% high, radius 4.4%, fill 23/255; time 72 pt, label 33 pt, Apple's wide switch at the right. */
  function alarmsTab(root, layer, u) {
    var W = RW.W, H = RW.H, s = scroller(root), cw = W - 90 * u, chh = 181 * u, empty = RW.el("div", "ck-empty");
    empty.innerHTML = T(window.RW.tr("No Alarms"), W / 2, H / 2 + 0.352 * 44 * u, 44 * u, { a: "c", w: 500, c: "rgb(128,128,128)" });
    root.appendChild(empty);
    header(root, layer, window.RW.tr("Alarms"), u);
    cornerPlus(root, u, "add");
    function build() {
      var list = getAlarms();
      empty.style.display = list.length ? "none" : "block";
      s.c.style.height = px(233 * u + list.length * (chh + 15 * u) + 200 * u);
      s.c.innerHTML = list.map(function (al, i) {
        var t = hm(al.hour, al.minute), y = 233 * u + i * (chh + 15 * u), sx = cw - 47 * u - 127 * u, sy = 91.5 * u - 28 * u;
        return '<div class="ck-card' + (al.on ? "" : " off") + '" data-alarm="' + al.id + '" style="' + boxCSS(45 * u, y, cw, chh) + ';border-radius:' + px(45 * u) + '">' +
          T(esc(t[0]) + (t[1] ? '<span style="font-size:' + px(36 * u) + '"> ' + t[1] + '</span>' : ""), 45 * u, 98 * u, 72 * u, { cls: "num ck-time" }) +
          T(esc(al.label), 45.5 * u, 143 * u, 35 * u, { cls: "ck-label" }) +
          '<div class="ck-sw' + (al.on ? " on" : "") + '" data-act="sw" data-id="' + al.id + '" style="' + boxCSS(sx, sy, 127 * u, 56 * u) + ';border-radius:' + px(28 * u) + '"><i style="' + boxCSS(al.on ? 127 * u - 76 * u : 5 * u, 5 * u, 71 * u, 46 * u) + ';border-radius:' + px(23 * u) + '"></i></div></div>';
      }).join("") +
        // a browser can't ring when it isn't showing the page: say so, once, under the alarms (app-status.md)
        T(window.RW.tr("Alarms ring while HomeMode is on screen."), 45.5 * u, 233 * u + list.length * (chh + 15 * u) + 30 * u, 26 * u, { cls: "ck-note", c: "rgb(128,128,128)" });
    }
    build();
    root.addEventListener("click", function (e) {
      var a = actOf(e); if (!a || suppressed() || layer.ckModal) return;
      var k = a.getAttribute("data-act");
      if (k === "sw") {
        var id = a.getAttribute("data-id"), al = getAlarms().filter(function (x) { return x.id === id; })[0]; if (!al) return;
        al.on = !al.on; saveAlarms(); if (al.on) prepareAudio(true);
        RW.toggleClass(a, "on", al.on); RW.toggleClass(a.parentNode, "off", !al.on);
        a.firstChild.style.left = px(al.on ? 127 * u - 76 * u : 5 * u);
      }
      if (k === "add") alarmEditor(root, layer, u, build);
    });
    return {
      refresh: build,
      down: function (p, target) {
        var card = target && target.closest ? target.closest("[data-alarm]") : null;
        if (!card || (target.closest && target.closest(".ck-sw"))) return null;
        var id = card.getAttribute("data-alarm");
        return holdTracker(p, function () { var r = RW.rectOf(card); showMenu(root, Math.min(r.x + r.w * 0.3, RW.W - 200), r.y + r.h * 0.5, [{ label: window.RW.tr("Delete"), red: true, fn: function () { alarms = getAlarms().filter(function (x) { return x.id !== id; }); saveAlarms(); build(); } }]); });
      },
      addAlarm: function () { alarmEditor(root, layer, u, build); }
    };
  }
  /** sts-tour_t37.500s: X and orange check at the corners, "Add Alarm", the wheel columns over a 16% pill, then Never / Label. */
  function alarmEditor(root, layer, u, done) {
    var W = RW.W, H = RW.H, cx = W / 2, colDX = 101.5 * u, twelve = use12(), now = new Date(), hour = now.getHours(), minute = now.getMinutes();
    var ed = RW.el("div", "ck-editor"), i, hours = [], mins = [];
    ed.style.cssText = boxCSS(0, 0, W, H);
    var cardTop = Math.min(911 * u - 126.5 * u, H - 253 * u - 30 * u);   // native leaves the card's foot under a 1024-high screen
    ed.innerHTML = '<div class="ck-disc" data-act="x" style="' + boxCSS(60 * u, 60 * u, 90 * u, 90 * u) + ';background:rgb(30,30,30);color:#fff">' + RW.icon("xmark", RW.n(38 * u)) + '</div>' +
      '<div class="ck-disc" data-act="ok" style="' + boxCSS(W - 60 * u - 94 * u, 58 * u, 94 * u, 94 * u) + ';background:' + ORANGE + ';color:#fff">' + RW.icon("checkmark", RW.n(42 * u)) + '</div>' +
      T(window.RW.tr("Add Alarm"), cx, 120 * u, 42.5 * u, { a: "c", w: 600, c: "#fff" }) +
      '<div class="ck-band" style="' + boxCSS(cx - (W - 210 * u) / 2, 444 * u - 82 * u, W - 210 * u, 164 * u) + ';border-radius:' + px(42 * u) + '"></div>' +
      '<div class="ck-ecard" style="' + boxCSS(45 * u, cardTop, W - 90 * u, 253 * u) + ';border-radius:' + px(45 * u) + ';font-size:' + px(41 * u) + '">' +
      '<div class="ck-erow" style="' + boxCSS(38 * u, 0, W - 90 * u - 76 * u, 126 * u) + ';line-height:' + px(126 * u) + '"><span class="ck-eic" style="width:' + px(50 * u) + '">' + RW.icon("rw.repeat", RW.n(34 * u)) + '</span><span style="margin-left:' + px(22 * u) + window.RW.tr('">Never</span><span class="ck-chev">') + RW.icon("chevron.right", RW.n(30 * u)) + '</span></div>' +
      '<div class="ck-ediv" style="' + boxCSS(38 * u, 126 * u, W - 90 * u - 76 * u, 1) + '"></div>' +
      '<div class="ck-erow" style="' + boxCSS(38 * u, 127 * u, W - 90 * u - 76 * u, 126 * u) + ';line-height:' + px(126 * u) + '"><span class="ck-eic" style="width:' + px(50 * u) + '">' + RW.icon("rw.alarm", RW.n(34 * u)) + '</span>' +
      window.RW.tr('<input class="ck-in" type="text" placeholder="Label" autocomplete="off" style="left:') + px(72 * u) + ';width:' + px(W - 90 * u - 76 * u - 72 * u) + ';height:' + px(126 * u) + ';font-size:' + px(41 * u) + '"></div></div>';
    root.appendChild(ed);
    if (twelve) {
      for (i = 0; i < 12; i++) hours.push(String(i === 0 ? 12 : i));
    } else for (i = 0; i < 24; i++) hours.push(RW.pad2(i));
    for (i = 0; i < 60; i++) mins.push(RW.pad2(i));
    function cfg(items, index, x, wraps, onChange) { return { items: items, index: index, x: x, cy: 444 * u, pitch: 153.6 * u, big: 88 * u, small: 49 * u, rows: 2, wraps: wraps, w: 200 * u, h: 560 * u, onChange: onChange }; }
    if (twelve) {
      new Wheel(ed, cfg(hours, hour % 12, cx - 2 * colDX, true, function (v) { hour = Math.floor(hour / 12) * 12 + v; }));
      new Wheel(ed, cfg(mins, minute, cx, true, function (v) { minute = v; }));
      new Wheel(ed, cfg(["AM", "PM"], Math.floor(hour / 12), cx + 2 * colDX, false, function (v) { hour = hour % 12 + 12 * v; }));
    } else {
      new Wheel(ed, cfg(hours, hour, cx - colDX - 5 * u, true, function (v) { hour = v; }));
      new Wheel(ed, cfg(mins, minute, cx + colDX - 3 * u, true, function (v) { minute = v; }));
    }
    // slides up from the bottom (.smooth 0.35 s)
    ed.style.webkitTransform = ed.style.transform = "translate3d(0," + px(H) + ",0)";
    void ed.offsetWidth; ed.classList.add("anim"); ed.style.webkitTransform = ed.style.transform = "translate3d(0,0,0)";
    function close() {
      layer.ckModal = null; ed.style.webkitTransform = ed.style.transform = "translate3d(0," + px(H) + ",0)";
      var inp = ed.querySelector("input"); if (inp) inp.blur();
      setTimeout(function () { if (ed.parentNode) ed.parentNode.removeChild(ed); }, 380);
    }
    ed.addEventListener("click", function (e) {
      e.stopPropagation(); var a = actOf(e); if (!a) return;
      var k = a.getAttribute("data-act");
      if (k === "x") close();
      if (k === "ok") { var lb = ed.querySelector("input").value.trim(); getAlarms().push({ id: RW.uuid(), hour: hour, minute: minute, label: lb || window.RW.tr("Alarm"), on: true }); saveAlarms(); prepareAudio(true); close(); done(); }
    });
    layer.ckModal = { down: function (p, target) { var w = wheelAt(target); return w ? w.track(p) : null; }, setTime: function (h, m) { hour = h; minute = m; } };
  }

  /* ================= World Clock tab ================= */
  // the cities offered, with their standard offset (minutes) and summer-time rule, for Safari without Intl time zones
  var ZONES = [["Pacific/Honolulu", -600, 0], ["America/Anchorage", -540, "us"], ["America/Los_Angeles", -480, "us"], ["America/Vancouver", -480, "us"], ["America/Denver", -420, "us"], ["America/Phoenix", -420, 0],
    ["America/Chicago", -360, "us"], ["America/Mexico_City", -360, 0], ["America/New_York", -300, "us"], ["America/Toronto", -300, "us"], ["America/Halifax", -240, "us"], ["America/Sao_Paulo", -180, 0],
    ["America/Argentina/Buenos_Aires", -180, 0], ["Atlantic/Reykjavik", 0, 0], ["Europe/London", 0, "eu"], ["Europe/Dublin", 0, "eu"], ["Europe/Lisbon", 0, "eu"], ["Europe/Paris", 60, "eu"],
    ["Europe/Berlin", 60, "eu"], ["Europe/Madrid", 60, "eu"], ["Europe/Rome", 60, "eu"], ["Europe/Amsterdam", 60, "eu"], ["Europe/Stockholm", 60, "eu"], ["Europe/Zurich", 60, "eu"], ["Africa/Lagos", 60, 0],
    ["Europe/Athens", 120, "eu"], ["Europe/Helsinki", 120, "eu"], ["Africa/Johannesburg", 120, 0], ["Africa/Nairobi", 180, 0], ["Europe/Istanbul", 180, 0], ["Europe/Moscow", 180, 0], ["Asia/Dubai", 240, 0],
    ["Asia/Karachi", 300, 0], ["Asia/Kolkata", 330, 0], ["Asia/Kathmandu", 345, 0], ["Asia/Bangkok", 420, 0], ["Asia/Jakarta", 420, 0], ["Asia/Singapore", 480, 0], ["Asia/Hong_Kong", 480, 0],
    ["Asia/Shanghai", 480, 0], ["Asia/Manila", 480, 0], ["Australia/Perth", 480, 0], ["Asia/Seoul", 540, 0], ["Asia/Tokyo", 540, 0], ["Australia/Brisbane", 600, 0], ["Australia/Sydney", 600, "au"],
    ["Australia/Melbourne", 600, "au"], ["Pacific/Auckland", 720, "nz"]];
  var ZI = {}; ZONES.forEach(function (z) { ZI[z[0]] = z; });
  /** Midnight UTC of the n-th Sunday (n = -1: the last) of a month. */
  function sunday(y, mo, n) {
    if (n > 0) { var f = new Date(Date.UTC(y, mo, 1)).getUTCDay(); return Date.UTC(y, mo, 1 + (7 - f) % 7 + (n - 1) * 7); }
    var last = new Date(Date.UTC(y, mo + 1, 0)), d = last.getUTCDate() - last.getUTCDay(); return Date.UTC(y, mo, d);
  }
  function ruleOffset(z, t) {
    var std = z[1], y = new Date(t).getUTCFullYear(), H1 = 3600e3, dst = false;
    if (z[2] === "us") dst = t >= sunday(y, 2, 2) + 2 * H1 - std * 60e3 && t < sunday(y, 10, 1) + 2 * H1 - (std + 60) * 60e3;
    else if (z[2] === "eu") dst = t >= sunday(y, 2, -1) + H1 && t < sunday(y, 9, -1) + H1;
    else if (z[2] === "au") dst = t >= sunday(y, 9, 1) + 2 * H1 - std * 60e3 || t < sunday(y, 3, 1) + 3 * H1 - (std + 60) * 60e3;
    else if (z[2] === "nz") dst = t >= sunday(y, 8, -1) + 2 * H1 - std * 60e3 || t < sunday(y, 3, 1) + 3 * H1 - (std + 60) * 60e3;
    return std + (dst ? 60 : 0);
  }
  var fmts = {}, intlOK = null;
  /** Minutes east of UTC for a zone at time t: Intl where Safari has it (10+), else the table above. */
  function zoneOffset(id, t) {
    if (intlOK !== false) {
      try {
        var f = fmts[id] || (fmts[id] = new Intl.DateTimeFormat("en-US", { timeZone: id, hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }));
        var m = f.format(new Date(t)).match(/(\d+)\/(\d+)\/(\d+),?\s+(\d+):(\d+)/);
        if (m) { intlOK = true; var asUTC = Date.UTC(+m[3], +m[1] - 1, +m[2], +m[4] % 24, +m[5]); return Math.round((asUTC - Math.floor(t / 60000) * 60000) / 60000); }
      } catch (e) { if (intlOK === null) intlOK = false; }
    }
    var z = ZI[id]; return z ? ruleOffset(z, t) : -new Date(t).getTimezoneOffset();
  }
  var hereZone = (function () { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || null; } catch (e) { return null; } })();
  function cityName(id) { return id.split("/").pop().replace(/_/g, " "); }
  function zoneNow(id, t) { var d = new Date(t + zoneOffset(id, t) * 60000); return { h: d.getUTCHours(), m: d.getUTCMinutes(), ymd: d.getUTCFullYear() * 10000 + d.getUTCMonth() * 100 + d.getUTCDate() }; }
  function dayWord(z, t) {
    var here = new Date(t), hy = here.getFullYear() * 10000 + here.getMonth() * 100 + here.getDate();
    return z.ymd === hy ? window.RW.tr("Today") : z.ymd > hy ? window.RW.tr("Tomorrow") : window.RW.tr("Yesterday");
  }
  RW.ckZone = { offset: zoneOffset, now: zoneNow };
  /** sts-tour_t42.500s: rows 14.7% high, "Today" 34 pt grey, the city 41 pt semibold, the time 72 pt at the right. */
  function worldTab(root, layer, u) {
    var W = RW.W, s = scroller(root), cw = W - 90 * u, rh = 150.5 * u;
    header(root, layer, window.RW.tr("World Clock"), u);
    cornerPlus(root, u, "add");
    function build() {
      var t = Date.now();
      s.c.style.height = px(233 * u + worldClocks.length * (rh + 15 * u) + 200 * u);
      s.c.innerHTML = worldClocks.map(function (id, i) {
        var z = zoneNow(id, t), tt = hm(z.h, z.m), y = 233 * u + i * (rh + 15 * u);
        return '<div class="ck-card" data-zone="' + esc(id) + '" style="' + boxCSS(45 * u, y, cw, rh) + ';border-radius:' + px(45 * u) + '">' +
          T(dayWord(z, t), 45.5 * u, 62 * u, 35.2 * u, { c: "rgb(140,140,140)" }) +
          T(esc(cityName(id)) + (id === hereZone ? ' <span style="color:' + ORANGE + '">' + RW.icon("location.fill", RW.n(33 * u)) + '</span>' : ""), 46 * u, 111 * u, 41 * u, { w: 600, c: "#fff" }) +
          T(esc(tt[0]) + (tt[1] ? '<span style="font-size:' + px(36 * u) + '"> ' + tt[1] + '</span>' : ""), cw - 52 * u, 101 * u, 72 * u, { a: "r", cls: "num", c: "#fff" }) + '</div>';
      }).join("");
    }
    build();
    root.addEventListener("click", function (e) { var a = actOf(e); if (!a || suppressed() || layer.ckModal) return; if (a.getAttribute("data-act") === "add") cityPicker(root, layer, build); });
    return {
      refresh: build, minute: build,
      down: function (p, target) {
        var card = target && target.closest ? target.closest("[data-zone]") : null; if (!card) return null;
        var id = card.getAttribute("data-zone");
        return holdTracker(p, function () { var r = RW.rectOf(card); showMenu(root, r.x + r.w * 0.3, r.y + r.h * 0.5, [{ label: window.RW.tr("Remove"), red: true, fn: function () { worldClocks = worldClocks.filter(function (x) { return x !== id; }); saveWorld(); build(); } }]); });
      }
    };
  }
  /** "Add City": the cities not shown yet, by name. */
  function cityPicker(root, layer, done) {
    var W = RW.W, H = RW.H, cw = Math.min(W - 80, 640), ch = H - 160, wrap = RW.el("div", "ck-modal"), dim = RW.el("div", "ck-dim"), card = RW.el("div", "ck-sheet");
    dim.setAttribute("data-act", "cancel");
    card.style.cssText = boxCSS((W - cw) / 2, 80, cw, ch) + ";border-radius:" + px(38);
    var list = ZONES.map(function (z) { return z[0]; }).filter(function (id) { return worldClocks.indexOf(id) < 0; }).sort(function (a, b) { return cityName(a) < cityName(b) ? -1 : 1; });
    card.innerHTML = T(window.RW.tr("Add City"), cw / 2, 64, 32, { a: "c", w: 600, c: "#fff" }) + T(window.RW.tr("Cancel"), 32, 64, 30, { c: ORANGE, act: "cancel" }) +
      '<div class="wp-body ck-scroll" style="' + boxCSS(0, 100, cw, ch - 100) + '">' + list.map(function (id) { return '<div class="ck-city" data-act="city" data-id="' + esc(id) + '" style="height:' + px(76) + ';line-height:' + px(76) + ';font-size:' + px(30) + ';padding:0 ' + px(32) + '">' + esc(id.replace(/_/g, " ")) + '</div>'; }).join("") + '</div>';
    wrap.appendChild(dim); wrap.appendChild(card); root.appendChild(wrap);
    layer.ckModal = { down: function () { return null; } };
    wrap.addEventListener("click", function (e) {
      e.stopPropagation(); var a = actOf(e); if (!a) return;
      var k = a.getAttribute("data-act");
      if (k === "city") { worldClocks.push(a.getAttribute("data-id")); saveWorld(); done(); }
      if (k === "city" || k === "cancel") { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); layer.ckModal = null; }
    });
  }

  /* ================= TimersView: one page, three tabs ================= */
  function clockPage(want0) {
    return function (inner, layer) {
      inner.classList.add("ck-page");
      var u = Math.min(RW.W, RW.H) / 1024, st = { showList: false, mode: null, selected:null }, root = RW.el("div", "ck-root"), view = null;
      inner.appendChild(root);
      // the Timers app: the tab it opens on is the one asked for, else the last one used (Timers the first time)
      var tab = want0 != null ? want0 : Timers.items.length ? 0 : RW.clamp(RW.load("clock.tab", null) == null ? 0 : +RW.load("clock.tab", 0) || 0, 0, 2);   // the app is called Timers: Timers first
      var NAMES = [[2, window.RW.tr("World Clock"), "globe"], [1, window.RW.tr("Alarms"), "alarm.fill"], [0, window.RW.tr("Timers"), "timer"]];
      if (RW.Access && RW.Access.restricted() && !RW.Access.app("alarms")) NAMES = NAMES.filter(function (n) { return n[0] !== 1; });   // Guest Mode: no Alarms tab unless the owner allows it
      var tabs = RW.el("div", "ck-tabs");
      function drawTabs() {
        var h = Math.max(44 * u, 46), fs = Math.max(24 * u, 23);   // labels never under 22 pt (review)
        tabs.style.cssText = "bottom:" + px(30 * u) + ";height:" + px(h + 12 * u) + ";padding:" + px(6 * u) + ";border-radius:" + px((h + 12 * u) / 2);
        tabs.innerHTML = NAMES.map(function (n) {
          return '<span class="ck-tab' + (n[0] === tab ? " on" : "") + '" data-cktab="' + n[0] + '" style="height:' + px(h) + ';line-height:' + px(h) + ';padding:0 ' + px(26 * u) + ';border-radius:' + px(h / 2) + ';font-size:' + px(fs) + '">' + esc(n[1]) + '</span>';
        }).join("");
      }
      drawTabs(); inner.appendChild(tabs);
      tabs.addEventListener("click", function (e) {
        e.stopPropagation();
        var t = e.target.closest ? e.target.closest("[data-cktab]") : null; if (!t) return;
        var n = +t.getAttribute("data-cktab"); if (n === tab) return;
        tab = n; RW.save("clock.tab", n); st.showList = false; drawTabs(); render(true);
      });
      layer.openTimer=function(id){
        if(!find(id)||layer.ckModal)return;
        tab=0;st.selected=id;st.showList=false;drawTabs();render(true);
      };
      layer.ckTab = function (n) { tab = n; drawTabs(); render(true); };
      function want() { if (tab === 0) return !st.showList && (find(st.selected) || Timers.items.length === 1) ? "single" : "timers"; return tab === 1 ? "alarms" : "world"; }
      function render(force) {
        if(layer.ckModal&&layer.ckModal.dismissTimer){
          if(find(layer.ckModal.id)&&!find(layer.ckModal.id).ringing)return;
          layer.ckModal.dismissTimer();
        }
        if(st.selected&&!find(st.selected)){st.selected=null;st.showList=true;}
        var m = want();
        if (m === st.mode && view && !force) { view.refresh(); return; }
        if (layer.ckModal) layer.ckModal = null;
        // a fresh root, so the old view's click listener goes with it
        var nr = RW.el("div", "ck-root"); inner.replaceChild(nr, root); root = nr;
        st.mode = m;
        view = (m === "single" ? timerPage : m === "timers" ? timerList : m === "alarms" ? alarmsTab : worldTab)(root, layer, u, st, render);
        layer.ckView = view;
      }
      render();
      var off = Timers.on(function (what) { if (what === "tick") { if (view && view.tick) view.tick(); } else if (what === "change") render(); });
      layer.minute = function () { if (view && view.minute) view.minute(); };
      layer.down = function (p, target) {
        if (layer.ckModal) return layer.ckModal.down ? layer.ckModal.down(p, target) : null;
        var e = edgeTracker(layer, p); if (e) return e;
        return view && view.down ? view.down(p, target) : null;
      };
      layer.didClose = function () { off(); };
    };
  }
  App.screens.clock = [clockPage(null), "#000", false];   // the one Clock app; the three below open it on their tab
  App.screens.timers = [clockPage(0), "#000", false];
  App.screens.alarms = [clockPage(1), "#000", false];
  App.screens.worldClock = [clockPage(2), "#000", false];   // native's World Clock is the third tab of TimersView
  RW.registerApp("clock", { title: window.RW.tr("Timers"), screen: "clock" });   // the owner named it Timers (2026-11-06)
  RW.registerApp("timers", { screen: "timers" });
  RW.registerApp("alarms", { screen: "alarms" });
  RW.registerApp("worldClock", { screen: "worldClock" });
  function layerNamed(n) { for (var i = App.layers.length - 1; i >= 0; i--) if (App.layers[i].name === n) return App.layers[i]; return null; }
  RW.ckLayer = layerNamed;

  /* ================= the Home Screen widget (TimersWidget) ================= */
  var timersWidget = { title: window.RW.tr("Timers"), symbol: "rw.timer", open: "timers", draw: function (el) {
    var t = Timers.items[0], h = '<div class="hs-w ck-tw" style="padding:' + px(24) + '"><div class="ck-twh" style="font-size:' + px(24) + '"><span style="color:#FF9500">' + RW.icon("rw.timer", RW.n(26)) + '</span><b style="margin-left:' + px(10) + window.RW.tr('">Timers</b></div>');
    if (t) {
      h += '<div class="ck-twb" style="left:' + px(24) + ';right:' + px(24) + ';bottom:' + px(24) + '"><div class="num tw-count" style="font-size:' + px(84) + ';font-weight:300;line-height:1.1">' + shortText(Timers.left(t)) + '</div>' +
        '<div class="ell" style="font-size:' + px(22) + ';font-weight:600;color:#FF9500;margin-top:' + px(10) + '">' + esc(t.label.toUpperCase()) + '</div></div>';
    } else {
      var bw = (400 - 48 - 20) / 3;
      h += '<div class="ck-twb" style="left:' + px(24) + ';right:' + px(24) + ';bottom:' + px(24) + '"><div style="height:' + px(80) + ';position:relative">' + [["5", 300], ["10", 600], ["15", 900]].map(function (p, i) {
        return '<div class="ck-twp" data-tw="' + p[1] + '" data-twl="' + p[0] + ' MIN" style="' + boxCSS(i * (bw + 10), 0, bw, 80) + ';border-radius:' + px(20) + ';font-size:' + px(34) + ';line-height:' + px(80) + '">' + p[0] + '</div>';
      }).join("") + '</div><div style="font-size:' + px(18) + ';font-weight:600;color:#FF9500;margin-top:' + px(10) + '">MINUTES</div></div>';
    }
    el.innerHTML = h + '</div>';
    if (!el.ckBound && !(el.closest && el.closest(".hs-add-w"))) {
      el.ckBound = true;
      el.addEventListener("click", function (e) {
        var b = e.target.closest ? e.target.closest("[data-tw]") : null;
        if(RW.HomeScreen && RW.HomeScreen.editing)return;
        if(!b){
          var current=Timers.items[0];if(!current)return;
          e.stopPropagation();
          Timers.open(current.id);
          return;
        }
        e.stopPropagation(); Timers.add(+b.getAttribute("data-tw"), b.getAttribute("data-twl"));
      });
    }
  } };
  RW.registerWidget("timers", timersWidget);
  // the countdown is the one thing on a widget that changes every second (Countdown); a new or removed timer redraws it
  Timers.on(function (what) {
    var ws = document.querySelectorAll('.hs-body [data-widget="timers"]'), i; if (!ws.length) return;
    if (what === "tick") { var t = Timers.items[0], c = document.querySelectorAll('.hs-body [data-widget="timers"] .tw-count'); for (i = 0; i < c.length; i++) if (t) c[i].textContent = shortText(Timers.left(t)); return; }
    for (i = 0; i < ws.length; i++) { try { timersWidget.draw(ws[i]); } catch (e) {} }
  });

  /* ================= screenshot and test flags =================
     ?clockapp=timers|alarms|worldClock   &timersecs=60,300 (those timers, not saved)   &addalarm=1 (the alarm editor)
     ?ring=1 (a timer rings)   ?clockwidgets=1 (the Home Screen with the Timers and Reminders widgets, not saved) */
  RW.harnessHooks = RW.harnessHooks || [];
  RW.harnessHooks.push({ when: function (p) { return !!(p.clockapp || p.ring || p.clockwidgets); }, run: function (p) {
    if (p.timersecs) { Timers.noSave = true; Timers.items = []; p.timersecs.split(",").forEach(function (v) { var n = +v; if (n > 0) Timers.add(n, Math.floor(n / 60) + " MIN"); }); }
    if (p.clockapp) {
      var name = { timers: "timers", alarms: "alarms", worldClock: "worldClock" }[p.clockapp] || "timers";
      App.openScreen(name, null);
      if (p.addalarm) setTimeout(function () { var l = layerNamed("alarms"); if (l && l.ckView && l.ckView.addAlarm) l.ckView.addAlarm(); }, 700);
    }
    if (p.clockwidgets) {
      var load = RW.load;
      RW.load = function (k, d) { return k === "homeItems" ? ["app.music", "widget.timers", "widget.reminders", "app.homeApp", "app.weather", "app.safari", "app.timers", "app.reminders", "app.settings"] : load(k, d); };
      RW.HomeScreen.open();
    }
    if (p.ring) setTimeout(function () { Timers.noSave = true; Timers.add(0.2, "Pasta"); }, 900);
  } });
})();
