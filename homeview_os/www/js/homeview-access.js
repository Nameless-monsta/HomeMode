/* Guest Mode on the display (HomeMode 1.2.0).
   The gateway holds the owner PIN and every display's policy and enforces it for data, subscriptions and commands
   (server.py, access_store.py). This module identifies the display to the gateway (a UUID in this browser's storage, sent with
   every request and websocket), mirrors the state the gateway reports, and removes from the interface what a guest may not reach.
   It never decides on its own: the policy here is only what the gateway sent, cached across reloads so a guest sees a reduced
   interface before the first answer arrives. Nothing here is a security boundary; the gateway is. */
(function () {
  "use strict";
  var RW = window.RW;   // RW.App is read through RW: this file loads before shell.js
  var RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  function uuid() {
    if (window.crypto && crypto.randomUUID) { try { return crypto.randomUUID(); } catch (e) {} }
    var b = new Array(32), k;
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(new Uint8Array(b)); else for (k = 0; k < 32; k++) b[k] = Math.random() * 256;
    var h = ""; for (k = 0; k < 32; k++) h += (b[k] & 255).toString(16).padStart(2, "0");
    return h.slice(0, 8) + "-" + h.slice(8, 12) + "-4" + h.slice(13, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20, 32);
  }
  var id = RW.load("display", null);
  if (!RE.test(id || "")) { id = uuid(); RW.save("display", id); }
  var S = RW.Access = { display: id, pinSet: false, mode: null, policy: null, name: null, ready: false, savedPolicy: null, listeners: [], lastDenied: null };
  var BOOLS = ["media", "photos", "news", "automations", "search", "assistant", "notifications", "cameras", "intercom", "calendar", "reminders"];
  var LISTS = ["faces", "apps", "widgets", "rooms", "devices", "actions"];
  var DEFAULT_POLICY = { faces: ["clock"], apps: ["clock", "timers", "weather", "worldClock"], widgets: ["clock", "weather", "timers"], rooms: [], devices: [], actions: [],
    media: false, photos: false, news: false, automations: false, search: false, assistant: false, notifications: false, cameras: false, intercom: false, calendar: false, reminders: false };
  S.DEFAULT_POLICY = DEFAULT_POLICY;
  S.BOOLS = BOOLS;
  S.LISTS = LISTS;

  function policy(p) {
    var out = {}, k;
    for (k = 0; k < LISTS.length; k++) out[LISTS[k]] = p && p[LISTS[k]] ? p[LISTS[k]].slice(0, 200) : [];
    for (k = 0; k < BOOLS.length; k++) out[BOOLS[k]] = !!(p && p[BOOLS[k]]);
    return out;
  }
  S.normalise = policy;

  /* ---------- every request carries the display id ---------- */
  function ours(u) {
    if (typeof u !== "string") return false;
    if (!/^([a-z][a-z0-9+.-]*:)?\/\//i.test(u) || /^\/\//.test(u) === false && /^\//.test(u)) return true;
    try { return new URL(u, location.href).origin === location.origin; } catch (e) { return false; }
  }
  (function () {
    var xo = XMLHttpRequest.prototype.open, xs = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (m, u) { this.__hv = ours(String(u)); return xo.apply(this, arguments); };
    XMLHttpRequest.prototype.send = function () {
      if (this.__hv) { try { this.setRequestHeader("X-HomeView-Display", id); } catch (e) {} }
      return xs.apply(this, arguments);
    };
    if (window.fetch) {
      var of = window.fetch;
      window.fetch = function (u, o) {
        try { var url = typeof u === "string" ? u : (u && u.url) || ""; if (ours(url)) { o = o || {}; o.headers = Object.assign({}, o.headers || {}, { "X-HomeView-Display": id }); } } catch (e) {}
        return of.call(this, u, o);
      };
    }
  })();

  /* ---------- the gateway ---------- */
  function nonce() { return (RW.Home && RW.Home.ha && RW.Home.ha.gatewayNonce) || ""; }
  /** POST to the gateway's access endpoints (the nonce is the page's own, never a Home Assistant credential). */
  S.api = function (path, body, cb) {
    var x = new XMLHttpRequest();
    x.open("POST", "access/" + path, true);
    x.setRequestHeader("Content-Type", "application/json");
    x.setRequestHeader("X-HomeView-Nonce", nonce());   // the display id is added by the shared XHR wrapper
    x.onreadystatechange = function () {
      if (x.readyState !== 4) return;
      var o = null; try { o = JSON.parse(x.responseText); } catch (e) {}
      cb(x.status, o && typeof o === "object" ? o : null);
    };
    x.send(JSON.stringify(body || {}));
  };
  S.refresh = function (cb) {
    var x = new XMLHttpRequest();
    x.open("GET", "access/state?ts=" + Date.now(), true);
    x.onreadystatechange = function () {
      if (x.readyState !== 4) return;
      var o = null; try { o = JSON.parse(x.responseText); } catch (e) {}
      if (x.status === 200 && o) S.apply(o); else if (x.status === 403) { S.mode = null; }
      if (cb) cb(x.status, o);
    };
    x.send(null);
  };

  /* ---------- state ---------- */
  S.restricted = function () { return S.mode === "guest" || S.mode === "untrusted"; };
  S.isGuest = function () { return S.mode === "guest"; };
  S.can = function (key) { return !S.restricted() || (!!S.policy && !!S.policy[key]); };
  /** Every registered Home Screen widget (for the policy editor). */
  S.widgetCatalog = function () { var out = [], W = RW.HomeScreenWidgets ? RW.HomeScreenWidgets() : null; if (W) for (var k in W) out.push({ id: k, title: (W[k].title || k) }); return out; };
  S.list = function (key) { return !S.restricted() ? null : ((S.policy && S.policy[key]) || []); };
  S.has = function (key, item) { var l = S.list(key); return !l ? true : l.indexOf(item) >= 0; };
  /** An app (Home Screen id or screen name): the allowlist, with the Home app when devices or rooms are allowed. Settings is never a guest's. */
  S.app = function (name) {
    if (!S.restricted()) return true;
    if (name === "settings" || name === "about" || name === "tutorial" || name === "homeNotif") return false;
    var p = S.policy || DEFAULT_POLICY, a = p.apps || [];
    if (a.indexOf(name) >= 0) return true;
    if (name === "homeApp") return p.devices.length > 0 || p.rooms.length > 0;
    if (name === "music" || name === "podcasts" || name === "audiobooks" || name === "tv" || name === "lyrics") return p.media;
    if (name === "photos" || name === "mirror") return p.photos;
    if (name === "news") return p.news;
    if (name === "calendar") return p.calendar;
    if (name === "reminders") return p.reminders;
    if (name === "safari") return p.search;
    if (name === "intercom") return p.intercom;
    return false;
  };
  /** A face kind: the allowlist (the display shows only faces the owner allows). */
  S.face = function (kind) { return !S.restricted() || S.has("faces", RW.faceKind ? RW.faceKind(kind) : String(kind).split("~")[0]); };
  S.widget = function (kind) { return !S.restricted() || S.has("widgets", kind); };
  /** An entity's state may be shown (the gateway already filters what arrives; this keeps the interface from drawing what is not there). */
  S.entity = function (eid) {
    if (!S.restricted() || !eid) return true;
    var p = S.policy || DEFAULT_POLICY;
    if (p.devices.indexOf(eid) >= 0 || eid === "sun.sun" || eid === "sensor.date" || eid === "sensor.time" || eid.indexOf("weather.") === 0) return true;
    if (p.media && eid.indexOf("media_player.") === 0) return true;
    if (p.cameras && eid.indexOf("camera.") === 0) return true;
    if (p.calendar && eid.indexOf("calendar.") === 0) return true;
    if (p.reminders && eid.indexOf("todo.") === 0) return true;
    return false;
  };
  S.service = function (domain, service, entity) {
    if (!S.restricted()) return true;
    var p = S.policy || DEFAULT_POLICY;
    if (p.devices.indexOf(entity) >= 0 && p.actions.indexOf(domain + "." + service) >= 0) return true;
    if (p.media && domain === "media_player") return true;
    if (p.reminders && domain === "todo") return true;
    if (p.calendar && domain === "calendar" && service === "get_events") return true;
    if (domain === "weather") return true;
    return false;
  };
  S.on = function (fn) { S.listeners.push(fn); };
  function emit(what) { S.listeners.slice().forEach(function (fn) { try { fn(what, S); } catch (e) { console.log("[access] " + e); } }); }
  S.deny = function (what) { S.lastDenied = { what: what, at: Date.now() }; if (RW.haptic) RW.haptic(); emit("denied"); };

  /* ---------- applying the gateway's answer ---------- */
  var savedFaces = null;
  S.savedFaces = function () { return savedFaces; };
  function allowedFaces() {
    var base = RW.App.faces.slice(), out = base.filter(S.face);
    return out.length ? out : ["clock"];
  }
  /** Restricts the display's faces to the allowlist (the saved list is kept and restored when the owner returns). */
  function reface(force) {
    if (!RW.App.buildPages) return;
    if (S.restricted()) {
      if (savedFaces === null) savedFaces = RW.App.faces.slice();
      var allowed = (RW.FaceKinds ? RW.FaceKinds.all : ["clock"]).filter(S.face);   // a guest sees the allowed kinds: the clock and weather whatever the owner saved
      if (!RW.App.faces.length || RW.App.faces.some(function (f) { return !S.face(f); }) || force) {
        RW.App.faces = allowed.length ? allowed : ["clock"];
        RW.App.index = Math.max(0, Math.min(RW.App.faces.indexOf(RW.App.faceKind ? RW.App.faceKind(RW.App.faces[RW.App.index] || "") : "") >= 0 ? RW.App.faces[RW.App.index] : RW.App.faces[0], RW.App.faces.length - 1));
        RW.App.index = Math.max(0, Math.min(RW.App.faces.length - 1, allowed.indexOf(RW.App.faceKind ? RW.App.faceKind(RW.App.faces[RW.App.index] || "") : "")));
        RW.App.buildPages(); if (RW.App.goTo) RW.App.goTo(RW.App.index, 0);
      }
    } else if (savedFaces !== null || force) {
      var back = savedFaces || (RW.load("faces", null) || []).filter(function (f) { return RW.FaceKinds && RW.FaceKinds.all.indexOf(String(f).split("~")[0]) >= 0; });
      savedFaces = null;
      if (back.length) { RW.App.faces = back; RW.App.index = Math.max(0, Math.min(back.length - 1, RW.load("faceIndex", 0))); RW.App.buildPages(); if (RW.App.goTo) RW.App.goTo(RW.App.index, 0); }
    }
  }
  S.reface = reface;
  S.savedFaces = function () { return savedFaces; };
  function allowedFaces() {
    var base = RW.App.faces.slice(), out = base.filter(S.face);
    return out.length ? out : ["clock"];
  }
  /** Restricts the display's faces to the allowlist (the saved list is kept and restored when the owner returns). */
  function reface(force) {
    if (!RW.App.buildPages) return;
    if (S.restricted()) {
      if (savedFaces === null) savedFaces = RW.App.faces.slice();
      var allowed = (RW.FaceKinds ? RW.FaceKinds.all : ["clock"]).filter(S.face);   // a guest sees the allowed kinds: the clock and weather whatever the owner saved
      if (!RW.App.faces.length || RW.App.faces.some(function (f) { return !S.face(f); }) || force) {
        RW.App.faces = allowed.length ? allowed : ["clock"];
        RW.App.index = Math.max(0, Math.min(RW.App.faces.indexOf(RW.App.faceKind ? RW.App.faceKind(RW.App.faces[RW.App.index] || "") : "") >= 0 ? RW.App.faces[RW.App.index] : RW.App.faces[0], RW.App.faces.length - 1));
        RW.App.index = Math.max(0, Math.min(RW.App.faces.length - 1, allowed.indexOf(RW.App.faceKind ? RW.App.faceKind(RW.App.faces[RW.App.index] || "") : "")));
        RW.App.buildPages(); if (RW.App.goTo) RW.App.goTo(RW.App.index, 0);
      }
    } else if (savedFaces !== null || force) {
      var back = savedFaces || (RW.load("faces", null) || []).filter(function (f) { return RW.FaceKinds && RW.FaceKinds.all.indexOf(String(f).split("~")[0]) >= 0; });
      savedFaces = null;
      if (back.length) { RW.App.faces = back; RW.App.index = Math.max(0, Math.min(back.length - 1, RW.load("faceIndex", 0))); RW.App.buildPages(); if (RW.App.goTo) RW.App.goTo(RW.App.index, 0); }
    }
  }
  S.reface = reface;
  /** The websocket is opened once per connection with the policy the gateway saw then: after a switch it is reopened, so the gateway
      filters from the first packet, and what the page already holds outside the allowlists is dropped at once. */
  S.resync = function () {
    var H = RW.Home, dropped = false;
    if (!H) return;
    if (S.restricted() && H.states) { for (var k in H.states) if (!S.entity(k)) { delete H.states[k]; dropped = true; } }
    if (H.ha && H.ha.ws && H.ha.resume) { try { H.ha.resume(); } catch (e) {} }   // data.js: retires the socket and opens a new one (the gateway re-reads the policy)
    if (dropped && H.emit) H.emit("all");
  };
  /** Closes everything private that is open and drops cached private pages: run at once when the display switches to Guest Mode. */
  S.clearPrivate = function () {
    function safe(fn) { try { fn(); } catch (e) { console.log("[access] clear: " + e); } }
    // every open page is closed at once and taken off the stack (a layer already animating closed is simply removed)
    safe(function () {
      for (var guard = 0; RW.App.layers && RW.App.layers.length && guard < 24; guard++) {
        var l = RW.App.layers[RW.App.layers.length - 1];
        try { if (l.close && !l.closing) l.close(); } catch (e) {}
        if (RW.App.layers.indexOf(l) >= 0) RW.App.pop(l);
      }
    });
    safe(function () { if (RW.HomeScreen && RW.HomeScreen.isOpen && RW.HomeScreen.isOpen()) RW.HomeScreen.close(true); });
    safe(function () { if (RW.App.editingNow) { var f = RW.App.face(); if (f && f.finish) f.finish(); } });
    safe(function () { if(RW.Display&&RW.Display.banner)RW.Display.banner.resetQueue();if (RW.CC && RW.CC.close) RW.CC.close(true); });
    safe(function () { if (RW.Safari && RW.Safari.reset) RW.Safari.reset(); });
    safe(function () { if (RW.Music && RW.Music.forget) RW.Music.forget(); });
    safe(function () { if (RW.News && RW.News.forget) RW.News.forget(); });
    safe(function () { if (RW.Display && RW.Display.banner && RW.Display.banner.clear) RW.Display.banner.clear(); });
  };
  S.apply = function (a) {
    if (!a || typeof a !== "object") return;
    var before = S.mode, beforePolicy = S.policy ? JSON.stringify(S.policy) : null;
    S.pinSet = !!a.pinSet; S.mode = a.mode || null; S.name = a.name || null;
    S.policy = S.restricted() ? policy(a.policy) : null;
    S.savedPolicy = !S.restricted() && a.policy && typeof a.policy === "object" ? policy(a.policy) : (S.restricted() ? S.policy : null);
    S.ready = true;
    try { RW.save("accessCache", { mode: S.mode, policy: S.policy || (a.policy && a.policy.faces ? a.policy : null), pinSet: S.pinSet }); } catch (e) {}
    var switched = before !== S.mode || beforePolicy !== (S.policy ? JSON.stringify(S.policy) : null);
    if (switched) {
      if (S.restricted()) S.clearPrivate();
      reface(true);
      S.resync();
      if (RW.HomeScreen && RW.HomeScreen.el) RW.HomeScreen.draw();
      if (RW.Island) RW.Island.refresh();
      if (RW.CC && RW.CC.isOpen && RW.CC.isOpen()) RW.CC.refresh && RW.CC.refresh();
      if (!S.restricted()) { S.verifyPrompt(false); }
    }
    emit(switched ? "switch" : "state");
    if (S.mode === "untrusted" && S.pinSet) S.verifyPrompt(true);
    return switched;
  };
  /** What was last known, before the gateway answers (so a reload in Guest Mode never shows the full interface first). */
  S.bootstrap = function () {
    var c = RW.load("accessCache", null);
    if (c && (c.mode === "guest" || c.mode === "untrusted")) { S.mode = c.mode; S.policy = policy(c.policy); S.pinSet = !!c.pinSet; }
  };
  S.bootstrap();

  /* ---------- commands ---------- */
  /** Applies the gateway's answer; when the mode or policy changed mid-session the page reloads (everything open was built for the
      other mode). A failure to redraw never stops the reload: the gateway has already switched. */
  /** Applies the gateway's answer and reloads only when restriction actually changed: entering or leaving a restricted mode
      rebuilds what is on screen from the gateway's policy, while setting a PIN on a fresh display (nothing enforced either way)
      keeps the session as it is. */
  function applied(code, o, cb) {
    var was = S.restricted(), sw = false;
    if (code === 200 && o) { try { sw = S.apply(o); } catch (e) { console.log("[access] apply: " + e); sw = true; } }
    if (cb) cb(code, o);
    if (sw && S.ready && was !== S.restricted()) { try { RW.save("accessCache", { mode: S.mode, policy: S.policy, pinSet: S.pinSet }); location.reload(); } catch (e) {} }
  }
  S.enter = function (p, cb) { S.api("enter", { display: id, policy: policy(p || S.savedPolicy || DEFAULT_POLICY) }, function (c, o) { applied(c, o, cb); }); };
  S.exit = function (pin, cb) { S.api("exit", { display: id, pin: pin || "" }, function (c, o) { applied(c, o, cb); }); };
  S.trust = function (pin, name, cb) { S.api("trust", { display: id, pin: pin || "", name: name || null }, function (c, o) { applied(c, o, cb); }); };
  S.setPolicy = function (p, pin, cb) { S.api("policy", { display: id, policy: policy(p), pin: pin || "" }, function (c, o) { applied(c, o, cb); }); };
  S.setup = function (pin, current, cb) { S.api("setup", { pin: pin || "", current: current || "" }, function (c, o) { applied(c, o, cb); }); };
  S.summary = function (cb) { RW.xhrGet("access/summary?ts=" + Date.now(), cb); };

  /* ---------- PIN entry (a layer with a number pad and a keyboard field) ---------- */
  var pinLayer = null;
  S.askPin = function (opts) {
    if (pinLayer) return;
    var o = opts || {}, entered = "", digits = o.digits || 0, tries = 0;
    var layer = RW.App.morph(null, "#1c1c1e", true, function (inner, l) {
      var W = RW.W, H = RW.H, m = Math.min(W, H), tsz = m * 0.028;
      inner.appendChild(RW.topBar(o.title || RW.tr("Owner PIN"), false, function () { l.close(); }));
      var body = RW.el("div", "hv-pin"); body.setAttribute("dir", "ltr"); inner.style.background = "#1c1c1e"; inner.style.color = "white";
      body.style.cssText = "position:absolute;left:50%;top:46%;transform:translate(-50%,-50%);text-align:center;width:" + RW.px(m * 0.5);
      var note = RW.el("div", "hv-pin-note"); note.style.cssText = "font-size:" + RW.px(tsz) + ";color:#b48e8e;min-height:" + RW.px(tsz * 2.4) + ";margin-bottom:" + RW.px(m * 0.02);
      var dots = RW.el("div", "hv-pin-dots"); dots.style.cssText = "font-size:" + RW.px(tsz * 2) + ";letter-spacing:" + RW.px(tsz * 0.6) + ";min-height:" + RW.px(tsz * 2.4) + ";direction:ltr";
      var input = RW.el("input", "hv-pin-input"); input.type = "password"; input.inputMode = "none"; input.autocomplete = "one-time-code"; input.maxLength = 8;   // none: the keypad below is the input, so no on-screen keyboard doubles it
      input.setAttribute("aria-label", o.title || RW.tr("Owner PIN"));
      input.style.cssText = "position:absolute;opacity:0;pointer-events:none;left:-9999px";
      function draw() { dots.textContent = entered.replace(/./g, "●"); }
      function submit() {
        if (entered.length < 4 || o.busy) return;
        o.busy = true; note.textContent = RW.tr("Checking…");
        o.check(entered, function (ok, message) {
          o.busy = false; tries++;
          if (ok) { layer.close(); return; }
          entered = ""; draw(); input.value = ""; note.textContent = message || RW.tr("Wrong PIN. Try again.");
        });
      }
      var pad = RW.el("div", "hv-pin-pad"); pad.style.cssText = "display:grid;grid-template-columns:repeat(3,1fr);gap:" + RW.px(m * 0.012) + ";width:" + RW.px(m * 0.5);
      var keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "OK", "0", "del"];
      keys.forEach(function (k) {
        var b = RW.el("button", "hv-pin-key" + (k === "del" ? " del" : ""));
        b.type = "button"; b.textContent = k === "del" ? "⌫" : k;
        b.style.cssText = "background:#414146;color:white;border:0;height:" + RW.px(m * 0.11) + ";border-radius:50%;font-size:" + RW.px(m * 0.038) + ";font-weight:500";
        if (k === "del") b.setAttribute("aria-label", RW.tr("Delete"));
        if (k === "OK") { b.setAttribute("aria-label", RW.tr("OK")); }
        b.addEventListener("click", function (e) { e.stopPropagation(); if (k === "OK") { submit(); return; } if (k === "del") entered = entered.slice(0, -1); else if (entered.length < 8) entered += k; draw(); input.focus(); });
        pad.appendChild(b);
      });
      body.appendChild(note); body.appendChild(dots); body.appendChild(pad); body.appendChild(input);
      inner.appendChild(body);
      input.addEventListener("keydown", function (e) {
        var k = e.key;
        if (k === "Enter") { e.preventDefault(); submit(); }
        else if (k === "Backspace") { e.preventDefault(); entered = entered.slice(0, -1); draw(); }
        else if (/^[0-9]$/.test(k)) { e.preventDefault(); if (entered.length < 8) entered += k; draw(); }
      });
      setTimeout(function () { try { input.focus(); } catch (e) {} }, 300);
      l.name = "accessPin";
      l.down = function () { return null; };
      l.didClose = function () { pinLayer = null; if (o.didClose) o.didClose(); };
    });
    pinLayer = layer;
    layer.open();
  };
  /** Exit Guest Mode with the PIN; without a configured PIN nothing is enforced, so nothing is asked. */
  S.askExit = function (cb) {
    if (!S.pinSet) { S.exit("", cb); return; }
    S.askPin({ title: RW.tr("Owner PIN"), check: function (pin, done) {
      S.exit(pin, function (code, o) { done(code === 200, code === 429 ? RW.tr("Too many attempts. Wait a minute.") : null); if (cb) cb(code, o); });
    } });
  };
  S.askTrust = function (cb) {
    S.askPin({ title: RW.tr("Verify this display"), check: function (pin, done) {
      S.trust(pin, S.name, function (code, o) { done(code === 200, code === 429 ? RW.tr("Too many attempts. Wait a minute.") : null); if (cb) cb(code, o); });
    } });
  };
  /** An untrusted display (a PIN exists and this display was never verified) is asked for the PIN once the gateway confirms it. */
  var prompted = false;
  S.verifyPrompt = function (on) {
    if (!on) { prompted = false; return; }
    if (prompted || pinLayer) return;
    prompted = true;
    setTimeout(function () { if (S.mode === "untrusted" && !pinLayer) { S.lastDenied = null; S.askTrust(); } }, 800);
  };

  /* ---------- what else opens a view: Settings, the Control Centre's catalog, the face gallery ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    if (RW.Settings && RW.Settings.open) {
      var so = RW.Settings.open;
      RW.Settings.open = function () { if (S.restricted()) { if (S.mode === "untrusted") S.askTrust(); else S.askExit(); return; } return so.apply(this, arguments); };
    }
    if (RW.CC && RW.CC.catalog) {
      var cat = RW.CC.catalog;
      RW.CC.catalog = function () {
        var list = cat.apply(this, arguments), p = S.policy || DEFAULT_POLICY;
        if (!S.restricted()) return list;
        var sys = { connection: false, settings: false, assistant: p.assistant, guest: false, motion: false, dim: true, night: true, silent: true, timers: S.app("clock") || S.app("timers"), intercom: p.intercom, wallpaper: false };
        return list.filter(function (x) {
          var k = x && x.id;
          if (!k) return true;
          if (Object.prototype.hasOwnProperty.call(sys, k)) return sys[k];
          if (x.kind === "scene" || x.kind === "automation") return p.automations && S.entity(k);
          return S.entity(k);
        });
      };
    }
    if (RW.App.customize) {
      var cu = RW.App.customize;
      RW.App.customize = function () { if (S.restricted()) { S.deny("customize"); return; } return cu.apply(this, arguments); };
    }
  });

  /* ---------- automatic return to Guest Mode after owner inactivity ---------- */
  S.autoReturn = function () { return +RW.load("guestAuto", 0) || 0; };
  S.setAutoReturn = function (minutes) { RW.save("guestAuto", +minutes || 0); };
  S.lastGuestAt = function () { return +RW.load("guestLast", 0) || 0; };
  setInterval(function () {
    var mins = S.autoReturn();
    if (!mins || S.restricted() || !S.ready || !S.pinSet) return;
    var idle = Date.now() - Math.max(RW.App.touchAt || 0, RW.App.lastInput || 0);
    if (idle < mins * 60000) return;
    if (!S.savedPolicy && !S.lastGuestAt()) return;   // only after Guest Mode was used on this display
    S.enter(S.savedPolicy || null);
  }, 30000);
  ["keydown", "pointerdown", "touchstart"].forEach(function (ev) { window.addEventListener(ev, function () { RW.App.lastInput = Date.now(); }, { passive: true, capture: true }); });
})();
