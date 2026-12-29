/* HomeMode Web: Home Assistant. One websocket client (the add-on's /ws, which Home Assistant ingress carries and the add-on
   authenticates upstream, so the page never holds a token), and the mapping from entities to tiles. */
(function () {
  "use strict";
  var RW = window.RW;

  function HA() {
    this.nextId = 1; this.pending = {}; this.subs = {}; this.ws = null; this.fake = null; this.status = window.RW.tr("Connecting…");
    this.retry = 1000; this.onReady = null; this.onStatus = null; this.failedOpens = 0; this.outbox = [];
  }
  HA.prototype.start = function (mode) {
    this.mode = mode;
    var self = this;
    if (!this.resumeBound) {
      this.resumeBound = true;
      document.addEventListener("visibilitychange", function () {
        if (document.hidden) self.wasHidden = true;
        else if (self.wasHidden) { self.wasHidden = false; self.resume(); }
      });
      window.addEventListener("pageshow", function (e) { if (e.persisted) self.resume(); });
      window.addEventListener("online", function () { self.resume(); });
    }
    // The private HomeMode runtime uses only real HA states.

    this.open();
  };

  /* ---- plain HTTP (the oldest iPads, and a fallback when a websocket never opens) ---- */
  function xhr(method, url, body, timeout, done) {
    var x = new XMLHttpRequest(), finished = false, timer = null;
    function end(code, obj) { if (finished) return; finished = true; clearTimeout(timer); done(code, obj); }
    x.open(method, url, true);
    // every POST is JSON (the add-on refuses others: another site can't send JSON without asking first)
    if (method === "POST" && body == null) body = {};
    if (body != null) x.setRequestHeader("Content-Type", "application/json");
    x.onreadystatechange = function () {
      if (x.readyState !== 4) return;
      var o = null; try { o = JSON.parse(x.responseText); } catch (e) {}
      end(x.status, o);
    };
    timer = setTimeout(function () { try { x.abort(); } catch (e) {} end(0, null); }, timeout);
    x.send(body != null ? JSON.stringify(body) : null);
  }
  RW.xhr = xhr;
  HA.prototype.base = function () { return location.href.replace(/[?#].*$/, "").replace(/[^\/]*$/, ""); };
  HA.prototype.openBridge = function () {
    var self = this;
    this.viaBridge = true; this.bridge = null; this.setStatus(window.RW.tr("Connecting…"));
    xhr("POST", this.base() + "bridge/open", {}, 15000, function (code, o) {
      if (code === 200 && o && o.session) {
        self.bridge = o.session; self.retry = 1000; self.haVersion = o.ha_version; self.outbox = [];
        self.ready(); self.pollLoop(o.session);
      } else { self.setStatus(code === 404 ? window.RW.tr("No Home Assistant behind the add-on") : window.RW.tr("Reconnecting…")); self.laterBridge(); }
    });
  };
  HA.prototype.laterBridge = function () {
    var self = this; clearTimeout(this.retryTimer);
    for (var k in this.pending) this.pending[k].reject(new Error("closed"));
    this.pending = {}; this.subs = {}; this.bridge = null;
    this.retryTimer = setTimeout(function () { self.openBridge(); }, this.retry);
    this.retry = Math.min(30000, this.retry * 1.8);
  };
  HA.prototype.pollLoop = function (sid) {
    var self = this;
    if (this.bridge !== sid) return;
    xhr("GET", this.base() + "bridge/poll?session=" + encodeURIComponent(sid) + "&t=" + Date.now(), null, 30000, function (code, o) {
      if (self.bridge !== sid) return;
      if (code === 200 && o) {
        var list = o.messages || [];
        for (var i = 0; i < list.length; i++) self.handle(list[i]);
        if (o.closed) { self.setStatus(window.RW.tr("Reconnecting…")); self.laterBridge(); return; }
        self.pollLoop(sid);
      } else if (code === 410) { self.setStatus(window.RW.tr("Reconnecting…")); self.laterBridge(); }
      else setTimeout(function () { self.pollLoop(sid); }, 2000);
    });
  };
  HA.prototype.flush = function () {
    var self = this; this.flushT = null;
    if (!this.bridge || !this.outbox.length) return;
    var msgs = this.outbox; this.outbox = [];
    xhr("POST", this.base() + "bridge/send", { session: this.bridge, messages: msgs }, 15000, function (code) {
      if (code === 410) { self.laterBridge(); return; }
      if (code !== 200) msgs.forEach(function (m) { var p = self.pending[m.id]; if (p) { delete self.pending[m.id]; p.reject(new Error(window.RW.tr("send failed"))); } });
    });
  };
  HA.prototype.url = function () {
    // ?ws= (a test-only websocket override) is gone: the page only ever talks to its own add-on (security review H1)
    var base = location.href.replace(/[?#].*$/, "").replace(/[^\/]*$/, "");
    return base.replace(/^http/, "ws") + "ws?nonce=" + encodeURIComponent(this.gatewayNonce || "");
  };
  HA.prototype.open = function () {
    var self = this;
    if (this.opening) return; this.opening = true;
    this.setStatus(window.RW.tr("Connecting…"));
    xhr("GET", this.base() + "config.json?ts=" + Date.now(), null, 8000, function (code, cfg) {
      self.opening = false;
      if (code !== 200 || !cfg || !cfg.gateway_nonce || !cfg.ha_configured) {
        self.setStatus("Home Assistant not connected"); self.later(); return;
      }
      self.gatewayNonce = cfg.gateway_nonce;
      RW.version = cfg.version || RW.version;
      self.openSocket();
    });
  };
  HA.prototype.openSocket = function () {
    var self = this, ws;
    try { ws = new WebSocket(this.url()); } catch (e) { this.later(); return; }
    this.ws = ws;
    this.setStatus(window.RW.tr("Connecting…"));
    ws.onopen = function () { self.everOpened = true; };
    ws.onmessage = function (m) {
      if (self.ws !== ws) return;
      var o; try { o = JSON.parse(m.data); } catch (e) { return; }
      var list = Array.isArray(o) ? o : [o];
      for (var i = 0; i < list.length; i++) self.handle(list[i]);
    };
    ws.onclose = function () {
      if (self.ws !== ws) return;
      self.ws = null; self.setStatus(window.RW.tr("Reconnecting…"));
      for (var k in self.pending) { self.pending[k].reject(new Error("closed")); }
      self.pending = {}; self.subs = {};
      // a websocket that never opened twice running (a too-old Safari, or a proxy that refuses it): plain HTTP from now on
      // Reconnect via ingress websocket; never silently switch to simulated data.
      self.later();
    };
    ws.onerror = function () {};
  };
  // Safari can retain an OPEN socket after the Home Screen app was suspended.
  // Retire it explicitly; old callbacks must not modify the replacement session.
  HA.prototype.resume = function () {
    if (this.fake || document.hidden) return;
    if (this.lastResume && Date.now() - this.lastResume < 1000) return;
    this.lastResume = Date.now();
    clearTimeout(this.retryTimer); clearInterval(this.pinger);
    if (this.viaBridge) { this.retry = 1000; this.laterBridge(); return; }
    var old = this.ws; this.ws = null;
    if (old) { old.onopen = old.onmessage = old.onclose = old.onerror = null; try { old.close(); } catch (e) {} }
    for (var k in this.pending) this.pending[k].reject(new Error("reconnecting"));
    this.pending = {}; this.subs = {}; this.retry = 1000;
    this.open();
  };
  HA.prototype.later = function () {
    var self = this; clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(function () { self.open(); }, this.retry);
    this.retry = Math.min(30000, this.retry * 1.8);
  };
  HA.prototype.setStatus = function (s) { this.status = s; if (this.onStatus) this.onStatus(s); };
  HA.prototype.handle = function (o) {
    if (o.type === "auth_required") { this.setStatus(window.RW.tr("The add-on could not sign in to Home Assistant")); return; }
    if (o.type === "auth_invalid") { this.setStatus(window.RW.tr("Home Assistant refused the add-on's sign-in")); return; }
    if (o.type === "auth_ok") { this.retry = 1000; this.haVersion = o.ha_version; this.ready(); return; }
    if (o.type === "result") {
      var p = this.pending[o.id]; if (!p) return; delete this.pending[o.id];
      if (o.success) p.resolve(o.result); else p.reject(o.error || {});
      return;
    }
    if (o.type === "event") { var f = this.subs[o.id]; if (f) f(o.event); return; }
    if (o.type === "pong" && o.id === this.pingId) { this.pingId = null; this.lastPong = Date.now(); }
  };
  HA.prototype.send = function (msg) {
    var self = this;
    return new Promise(function (resolve, reject) {
      var id = self.nextId++; msg.id = id;
      self.pending[id] = { resolve: resolve, reject: reject };
      if (self.viaBridge) {
        if (!self.bridge) { delete self.pending[id]; reject(new Error("offline")); return; }
        self.outbox.push(msg); if (!self.flushT) self.flushT = setTimeout(function () { self.flush(); }, 0);
        return;
      }
      if (!self.ws || self.ws.readyState !== 1) { delete self.pending[id]; reject(new Error("offline")); return; }
      self.ws.send(JSON.stringify(msg));
    });
  };
  HA.prototype.subscribe = function (eventType, fn) {
    var self = this, id = this.nextId;
    this.subs[id] = fn;
    return this.send({ type: "subscribe_events", event_type: eventType });
  };
  HA.prototype.call = function (domain, service, entity, data, returnResponse) {
    if (RW.Home && !RW.Home.connected && !returnResponse) return Promise.resolve(null);
    var m = { type: "call_service", domain: domain, service: service, service_data: data || {} };
    if (entity) m.target = { entity_id: entity };
    if (returnResponse) m.return_response = true;
    return this.send(m).catch(function (e) { console.warn("service failed", domain, service, e); if (RW.Home && RW.Home.emit) RW.Home.emit("all"); return null; });
  };
  HA.prototype.ready = function () {
    var self = this;
    this.setStatus("Connected");
    if (this.onReady) this.onReady();
    clearInterval(this.pinger);
    this.pingId = null;
    if (!this.fake && !this.viaBridge) this.pinger = setInterval(function () {
      if (document.hidden) return;
      if (self.pingId != null || !self.ws || self.ws.readyState !== 1) { self.resume(); return; }
      self.pingId = self.nextId++;
      try { self.ws.send(JSON.stringify({ type: "ping", id: self.pingId })); } catch (e) { self.resume(); }
    }, 15000);
  };
  RW.HA = HA;

  /* ================= the home (HomeService.swift) ================= */
  var Home = {
    accessories: [], rooms: [], scenes: [], cameras: [], name: window.RW.tr("Home"), unitF: true, states: {}, areas: { byEntity: {}, hidden: {}, device: {} },
    weather: null, events: [], listeners: [], connected: false, holdUntil: {}, held: {}, holdMax: {}, want: {},
    on: function (f) { this.listeners.push(f); },
    /** Every entity change, mapped or not: onEntity(function (entityId, newState, oldState) {...}). */
    entityListeners: [], onEntity: function (f) { this.entityListeners.push(f); },
    emit: function (what) { for (var i = 0; i < this.listeners.length; i++) this.listeners[i](what); },
    ha: null,
    start: function (mode) {
      var self = this;
      this.ha = new HA();
      this.ha.onStatus = function (s) { self.status = s; if (s !== "Connected") self.connected = false; self.emit("status"); };
      this.ha.onReady = function () { self.load(); };
      this.ha.start(mode);
    },
    load: function () {
      var self = this, ha = this.ha;
      return Promise.all([
        ha.send({ type: "get_config" }),
        ha.send({ type: "config/area_registry/list" }).catch(function () { return []; }),
        ha.send({ type: "config/device_registry/list" }).catch(function () { return []; }),
        ha.send({ type: "config/entity_registry/list_for_display" }).catch(function () { return null; })
      ]).then(function (r) {
        var cfg = r[0] || {};
        self.config = cfg;
        self.deviceCount = (r[2] || []).length;
        self.name = cfg.location_name || window.RW.tr("Home");
        self.unitF = !!(cfg.unit_system && /F/.test(cfg.unit_system.temperature || ""));
        var names = {}, deviceArea = {}, out = { byEntity: {}, hidden: {}, device: {}, platform: {} };
        (r[1] || []).forEach(function (a) { names[a.area_id] = a.name; });
        // Home Assistant names a second area with the same name "Living Room (2)" (an integration added its own): that is the
        // same room to the person at the wall, so it joins "Living Room" (the owner's Home app showed both)
        var have = {}; Object.keys(names).forEach(function (k) { have[String(names[k]).toLowerCase()] = names[k]; });
        Object.keys(names).forEach(function (k) {
          var m = /^(.*\S)\s*\(\d+\)$/.exec(String(names[k] || "")), base = m && have[m[1].toLowerCase()];
          if (base && base !== names[k]) names[k] = base;   // "Bedroom 2" stays its own room: only HA's "(2)" joins
        });
        (r[2] || []).forEach(function (d) { if (d.area_id) deviceArea[d.id] = d.area_id; });
        var ents = r[3] && r[3].entities;
        if (ents) ents.forEach(function (e) {
          var area = e.ai || (e.di && deviceArea[e.di]);
          if (area && names[area]) out.byEntity[e.ei] = names[area];
          if (e.ec != null || e.hb === true) out.hidden[e.ei] = true;
          if (e.di) out.device[e.ei] = e.di;
          if (e.pl) out.platform[e.ei] = e.pl;
        });
        out.names = names; self.areas = out;
        return ha.send({ type: "get_states" });
      }).then(function (states) {
        self.states = {};
        (states || []).forEach(function (s) { self.states[s.entity_id] = s; });
        self.climateOrder = (states || []).filter(function (s) { return s.entity_id.indexOf("climate.") === 0; }).map(function (s) { return s.entity_id; });
        self.rebuild();
        self.connected = true;
        self.emit("all");
        ha.subscribe("state_changed", function (ev) { self.changed(ev.data); });
        self.loadWeather(); self.loadEvents();
        clearInterval(self.wTimer); self.wTimer = setInterval(function () { self.loadWeather(); self.loadEvents(); }, 15 * 60000);
      }).catch(function (e) { console.warn("load failed", e); });
    },
    changed: function (d) {
      var id = d.entity_id, s = d.new_state;
      if (this.holding(id)) {
        this.held[id] = s; if (s) this.states[id] = s;
        // what was asked for has arrived: show it now. A step on the way (a fading bulb, an earlier drag's echo): keep holding.
        // (a match is shown after 300 ms of quiet, so a nearby step of an earlier fade can't end the hold early)
        if (this.want[id]) { var now = Date.now(); this.holdUntil[id] = s && settled(s, this.want[id]) ? now + 300 : Math.min(Math.max(this.holdUntil[id], now + 800), this.holdMax[id] || 0); this.armHold(id); }
        return;
      }
      if (s) this.states[id] = s; else delete this.states[id];
      var dom = id.split(".")[0];
      var old = this.byId(id);
      var a = s ? this.map(s) : null;
      if (old && a && old.room === a.room && old.name === a.name) {
        var i = this.accessories.indexOf(old); this.accessories[i] = a; this.index[id] = a;
        this.emit({ id: id });
      } else if (old || a || dom === "scene" || dom === "script" || dom === "camera") { this.rebuild(); this.emit("all"); }
      else if (dom === "sensor") {
        // Power, battery and other raw sensors are used by dashboard tiles even
        // though map() only makes temperature/humidity accessories. Redraw the
        // tiles that show this entity, including when it becomes unavailable or
        // is removed; mapped accessories above already sent their notification.
        this.emit({ id: id });
      }
      // Raw subscribers still receive every entity change, whether or not a face uses it.
      for (var li = 0; li < this.entityListeners.length; li++) this.entityListeners[li](id, s, d.old_state);
      if (dom === "weather") this.loadWeather();
    },
    /** Held echoes (HomeService.hold): after a local change, Home Assistant's events for earlier sends are kept back 1.2 s.
        With want (what was asked for: {level}, {hs} or {ct}), real bulbs that report each step of a fade (LIFX) or the echoes of a
        drag's earlier sends don't make the page walk back through old values: the hold lasts while events keep coming that
        don't match (800 ms after each, 5 s at most), and ends 300 ms after one that does (the owner's iPad, 2026-11-07:
        "it keeps changing on its own"). A state update never sends anything to Home Assistant. */
    hold: function (id, want) {
      var now = Date.now();
      this.holdUntil[id] = Math.max(this.holdUntil[id] || 0, now + 1200);
      this.holdMax[id] = now + 5000;
      if (want) this.want[id] = want; else delete this.want[id];
      this.armHold(id);
    },
    armHold: function (id) {
      var self = this; clearTimeout(this["ht" + id]);
      this["ht" + id] = setTimeout(function () { self.release(id); }, Math.max(0, this.holdUntil[id] - Date.now()) + 50);
    },
    release: function (id) {
      clearTimeout(this["ht" + id]);
      delete this.holdUntil[id]; delete this.want[id]; delete this.holdMax[id];
      var s = this.held[id]; delete this.held[id];
      if (s) this.changed({ entity_id: id, new_state: s });
    },
    holding: function (id) { return !!(this.holdUntil[id] && Date.now() < this.holdUntil[id]); },
    rebuild: function () {
      var list = [], self = this;
      for (var k in this.states) { var a = this.map(this.states[k]); if (a) list.push(a); }
      var rooms = {}; list.forEach(function (a) { rooms[a.room] = 1; });
      var order = Object.keys(rooms).sort(function (a, b) { if ((a === "Other") !== (b === "Other")) return a === "Other" ? 1 : -1; return a.localeCompare(b, undefined, { numeric: true }); });
      list.sort(function (a, b) { var r = order.indexOf(a.room) - order.indexOf(b.room); return r || a.name.localeCompare(b.name, undefined, { numeric: true }); });
      this.accessories = list; this.rooms = order;
      this.index = {}; list.forEach(function (a) { self.index[a.id] = a; });
      var sc = [], cams = [];
      for (k in this.states) {
        var s = this.states[k], dom = k.split(".")[0];
        if (this.areas.hidden[k]) continue;
        if (dom === "scene" || dom === "script") sc.push({ id: k, name: name(s), symbol: sceneSymbol(name(s)) });
        if (dom === "camera" && !this.isMapCamera(s)) cams.push({ id: k, name: name(s), canStream: ((s.attributes.supported_features || 0) & 2) !== 0, picture: s.attributes.entity_picture });
      }
      sc.sort(function (a, b) { return a.name.localeCompare(b.name, undefined, { numeric: true }); });
      cams.sort(function (a, b) { return a.name.localeCompare(b.name); });
      this.scenes = sc; this.cameras = cams;
    },
    byId: function (id) { return this.index ? this.index[id] : null; },
    isMapCamera: function (s) {
      var d = this.areas.device[s.entity_id];
      if (d && this.vacuumDevice(d)) return true;
      return /(^|[^a-z])maps?([^a-z]|$)/.test((s.entity_id + " " + name(s)).toLowerCase());
    },
    vacuumDevice: function (d) { for (var k in this.states) if (k.indexOf("vacuum.") === 0 && this.areas.device[k] === d) return k; return null; },
    get favorites() {
      var priority = RW.load("favoriteOrder", []); if (!Array.isArray(priority)) priority=[];
      return this.accessories.filter(function (a) { return controllable(a) && a.reachable !== false && a.id.indexOf("linus_dashboard_") < 0; }).sort(function(a,b) {
        var x=priority.indexOf(a.id), y=priority.indexOf(b.id);
        return (x < 0 ? 999 : x) - (y < 0 ? 999 : y);
      }).slice(0, 12);
    },
    get lightsOn() { return this.accessories.filter(function (a) { return a.kind === "light" && a.isOn; }).length; },
    get unlocked() { return this.accessories.filter(function (a) { return a.kind === "lock" && !a.isOn; }).length; },
    get thermostats() { return this.accessories.filter(function (a) { return a.kind === "thermostat"; }); },
    get thermostat() {
      var all = this.thermostats, pick = RW.load("primaryThermostat", null), order = this.climateOrder || [];
      for (var i = 0; i < all.length; i++) if (all[i].id === pick) return all[i];
      var ranked = all.slice().sort(function (a, b) { var x = order.indexOf(a.id), y = order.indexOf(b.id); return (x < 0 ? 1e9 : x) - (y < 0 ? 1e9 : y) || (a.id < b.id ? -1 : 1); });
      var main = ["living", "family", "main", window.RW.tr("great room"), "lounge"];
      for (i = 0; i < ranked.length; i++) { var r = ranked[i].room.toLowerCase(); if (main.some(function (m) { return r.indexOf(m) >= 0; })) return ranked[i]; }
      return ranked[0] || null;
    },
    inRoom: function (r) { return this.accessories.filter(function (a) { return a.room === r; }); },

    /** One entity as a tile, or null for things not shown (HomeService.mapHA). Temperatures stay in the house's unit. */
    map: function (s) {
      var id = s.entity_id, dom = id.split(".")[0], at = s.attributes || {};
      if (this.areas.hidden[id] || /\.linus_dashboard_/.test(id) || (this.areas.platform && this.areas.platform[id] === "linus_dashboard")) return null;
      var dev = this.areas.device[id];
      if (dom !== "vacuum" && dev && this.vacuumDevice(dev)) return null;
      var room = this.areas.byEntity[id] || "Other";
      var on = s.state === "on", unavailable = s.state === "unavailable" || s.state === "unknown";
      var a = { id: id, name: name(s), room: room, kind: "other", reachable: !unavailable, isOn: false, level: null, statusText: null };
      switch (dom) {
        case "light":
          a.kind = "light"; a.isOn = on;
          a.level = on ? (at.brightness != null ? Math.max(1, Math.round(at.brightness / 255 * 100)) : 100) : 0;
          a.modes = at.supported_color_modes || [];
          a.supportsColor = a.modes.some(function (m) { return ["hs", "rgb", "rgbw", "rgbww", "xy"].indexOf(m) >= 0; });
          if (a.modes.indexOf("color_temp") >= 0 || at.min_color_temp_kelvin != null) { a.ctRange = [at.min_color_temp_kelvin || 2000, at.max_color_temp_kelvin || 6500]; a.colorTemp = at.color_temp_kelvin; }
          if (at.hs_color) a.hs = at.hs_color;
          break;
        case "switch": case "input_boolean": a.kind = "outlet"; a.isOn = on; break;
        case "fan": a.kind = "fan"; a.isOn = on; a.level = on ? (at.percentage != null ? at.percentage : 100) : 0; break;
        case "lock":
          a.kind = "lock"; a.isOn = s.state === "locked" || s.state === "locking";
          a.statusText = { locked: window.RW.tr("Locked"), unlocked: window.RW.tr("Unlocked"), locking: window.RW.tr("Locking…"), unlocking: window.RW.tr("Unlocking…"), jammed: window.RW.tr("Jammed"), open: window.RW.tr("Open"), opening: window.RW.tr("Opening…") }[s.state] || cap(s.state);
          break;
        case "climate":
          a.kind = "thermostat"; a.temperature = at.current_temperature;
          var action = at.hvac_action, lo = at.target_temp_low, hi = at.target_temp_high;
          a.target = at.temperature != null ? at.temperature : (action === "cooling" || s.state === "cool" ? (hi != null ? hi : lo) : (lo != null ? lo : hi));
          a.step = at.target_temp_step || (this.unitF ? 1 : 0.5); a.min = at.min_temp; a.max = at.max_temp;
          a.hvacMode = s.state; a.hvacModes = at.hvac_modes || []; a.humidity = at.current_humidity;
          a.isOn = s.state !== "off" && !unavailable;
          a.statusText = ({ heating: window.RW.tr("Heating"), cooling: window.RW.tr("Cooling"), idle: window.RW.tr("Idle"), drying: window.RW.tr("Drying"), fan: window.RW.tr("Fan"), off: window.RW.tr("Off") })[action] || ({ off: window.RW.tr("Off"), heat: window.RW.tr("Heat"), cool: window.RW.tr("Cool"), heat_cool: "Heat/Cool", auto: window.RW.tr("Auto"), dry: window.RW.tr("Dry"), fan_only: window.RW.tr("Fan") })[s.state] || cap(s.state);
          break;
        case "cover":
          var garage = ["garage", "gate", "door"].indexOf(at.device_class || "") >= 0;
          a.kind = garage ? "garage" : "blinds";
          a.level = at.current_position != null ? at.current_position : (s.state === "open" ? 100 : 0);
          a.isOn = s.state === "open" || s.state === "opening" || a.level > 0;
          a.statusText = s.state === "opening" ? window.RW.tr("Opening…") : s.state === "closing" ? window.RW.tr("Closing…") : garage ? (a.isOn ? window.RW.tr("Open") : window.RW.tr("Closed")) : (a.isOn ? (a.level >= 100 ? window.RW.tr("Open") : a.level + window.RW.tr("% Open")) : window.RW.tr("Closed"));
          break;
        case "media_player":
          a.kind = "media"; a.isOn = s.state === "playing";
          a.level = at.volume_level != null ? Math.round(at.volume_level * 100) : null;
          a.mediaTitle = at.media_title; a.mediaArtist = at.media_artist;
          var st = { playing: window.RW.tr("Playing"), paused: window.RW.tr("Paused"), idle: window.RW.tr("Idle"), off: window.RW.tr("Off"), on: window.RW.tr("On"), standby: window.RW.tr("Standby"), buffering: window.RW.tr("Loading…") }[s.state] || cap(s.state);
          a.statusText = (s.state === "playing" || s.state === "paused") ? (a.mediaTitle || st) : st;
          break;
        case "vacuum":
          a.kind = "vacuum"; a.isOn = s.state === "cleaning" || s.state === "returning";
          a.statusText = ({ cleaning: window.RW.tr("Cleaning"), docked: window.RW.tr("Docked"), returning: window.RW.tr("Returning to Dock"), idle: window.RW.tr("Idle"), paused: window.RW.tr("Paused"), error: "Error" })[s.state] || cap(s.state);
          var batt = at.battery_level; if (batt == null && dev) for (var k in this.states) { var x = this.states[k]; if (this.areas.device[k] === dev && k.indexOf("sensor.") === 0 && x.attributes.device_class === "battery") batt = parseFloat(x.state); }
          if (batt != null && !isNaN(batt)) a.statusText += " · " + Math.round(batt) + "%";
          break;
        case "camera":
          if (this.isMapCamera(s)) return null;
          var bell = id.indexOf("doorbell") >= 0 || name(s).toLowerCase().indexOf("doorbell") >= 0;
          a.kind = bell ? "doorbell" : "camera"; a.isOn = s.state === "streaming" || s.state === "recording"; a.statusText = cap(s.state);
          break;
        case "binary_sensor":
          var dc = at.device_class || "", words = { door: [window.RW.tr("Open"), window.RW.tr("Closed")], window: [window.RW.tr("Open"), window.RW.tr("Closed")], garage_door: [window.RW.tr("Open"), window.RW.tr("Closed")], opening: [window.RW.tr("Open"), window.RW.tr("Closed")], motion: [window.RW.tr("Motion"), window.RW.tr("No Motion")], occupancy: [window.RW.tr("Occupied"), window.RW.tr("Clear")], presence: [window.RW.tr("Home"), window.RW.tr("Away")], moisture: [window.RW.tr("Wet"), window.RW.tr("Dry")], smoke: [window.RW.tr("Smoke"), window.RW.tr("Clear")] }[dc];
          if (!words) return null;
          a.kind = "sensor"; a.sensorType = dc; a.isOn = on; a.statusText = on ? words[0] : words[1];
          break;
        case "sensor":
          var d2 = at.device_class, v = parseFloat(s.state);
          if (d2 === "temperature" && !isNaN(v)) { a.kind = "sensor"; a.sensorType = "temperature"; a.temperature = v; a.statusText = Math.round(v) + "°"; }
          else if (d2 === "humidity" && !isNaN(v)) { a.kind = "sensor"; a.sensorType = "humidity"; a.humidity = Math.round(v); a.statusText = Math.round(v) + "%"; }
          else if ((d2 === "temperature" || d2 === "humidity") && unavailable) { a.kind = "sensor"; a.sensorType = d2; }
          else if ((/^sensor\./.test(id)&&/washer|washing[_ ]?machine|laundry|lavadora|waschmaschine|lavatrice/i.test(id+" "+(at.friendly_name||""))&&/_(machine_state|job_state|operation_state|run_state|status|progress|progress_percent|completion_time|remaining_time)$/.test(id))) {
            a.kind = "sensor"; a.sensorType = "washer"; a.statusText = String(s.state) + (/progress_percent$/.test(id) ? "%" : "");
          }
          else return null;
          break;
        default: return null;
      }
      if (unavailable) { a.statusText = window.RW.tr("No Response"); a.isOn = false; }
      return a;
    },

    /* ---------- control ---------- */
    local: function (id, edit, want) {
      var a = this.byId(id); if (!a) return;
      var b = JSON.parse(JSON.stringify(a)); edit(b);
      var i = this.accessories.indexOf(a); this.accessories[i] = b; this.index[id] = b;
      this.hold(id, want); this.emit({ id: id });
    },
    toggle: function (a) {
      if (!a || !a.reachable || !controllable(a)) return;
      this.setPower(a, !a.isOn);
    },
    setPower: function (a, on) {
      var ha = this.ha, dom = a.id.split(".")[0];
      this.local(a.id, function (b) {
        b.isOn = on;
        if (b.kind === "light" || b.kind === "fan") b.level = on ? (a.level || 100) : 0;
        if (b.kind === "lock") b.statusText = on ? window.RW.tr("Locked") : window.RW.tr("Unlocked");
        if (b.kind === "garage") b.statusText = on ? window.RW.tr("Open") : window.RW.tr("Closed");
        if (b.kind === "blinds") { b.level = on ? 100 : 0; b.statusText = on ? window.RW.tr("Open") : window.RW.tr("Closed"); }
      });
      switch (a.kind) {
        case "lock": ha.call("lock", on ? "lock" : "unlock", a.id); break;
        case "garage": case "blinds": ha.call("cover", on ? "open_cover" : "close_cover", a.id); break;
        case "thermostat":
          var modes = a.hvacModes, back = RW.load("lastMode." + a.id, null);
          if (modes.indexOf(back) < 0) back = ["heat_cool", "auto", "heat", "cool"].filter(function (m) { return modes.indexOf(m) >= 0; })[0] || "auto";
          if (!on && a.hvacMode !== "off") RW.save("lastMode." + a.id, a.hvacMode);
          ha.call("climate", "set_hvac_mode", a.id, { hvac_mode: on ? back : "off" }); break;
        case "vacuum": ha.call("vacuum", on ? "start" : "return_to_base", a.id); break;
        case "media": ha.call("media_player", on ? "media_play" : "media_pause", a.id); break;
        default: ha.call(dom, on ? "turn_on" : "turn_off", a.id);
      }
    },
    /** A level 0…100. commit false: the Home Assistant call only (drag previews), no model write. */
    setLevel: function (a, v, commit) {
      var ha = this.ha; v = Math.round(v);
      if (commit !== false) this.local(a.id, function (b) {
        b.level = v; b.isOn = v > 0;
        if (b.kind === "blinds") b.statusText = v <= 0 ? window.RW.tr("Closed") : v >= 100 ? window.RW.tr("Open") : v + window.RW.tr("% Open");
      }, { level: v }); else this.hold(a.id, { level: v });
      if (a.kind === "light") { if (v <= 0) ha.call("light", "turn_off", a.id); else ha.call("light", "turn_on", a.id, { brightness_pct: v }); }
      else if (a.kind === "fan") { ha.call("fan", "set_percentage", a.id, { percentage: v }); }
      else if (a.kind === "blinds") { ha.call("cover", "set_cover_position", a.id, { position: v }); }
      else if (a.kind === "media") { ha.call("media_player", "volume_set", a.id, { volume_level: v / 100 }); }
    },
    setTarget: function (a, t) {
      if (a.min != null) t = Math.max(a.min, t); if (a.max != null) t = Math.min(a.max, t);
      this.local(a.id, function (b) { b.target = t; });
      this.ha.call("climate", "set_temperature", a.id, { temperature: t });
    },
    /** commit false: a drag's preview (the call, and a hold on the echoes); else also the model, so the page shows it at once. */
    setColorTemp: function (a, k, commit) {
      k = Math.round(k);
      if (commit !== false) this.local(a.id, function (b) { b.colorTemp = k; }, { ct: k }); else this.hold(a.id, { ct: k });
      this.ha.call("light", "turn_on", a.id, { color_temp_kelvin: k });
    },
    setHS: function (a, h, s, commit) {
      h = Math.round(h); s = Math.round(s);
      if (commit !== false) this.local(a.id, function (b) { b.hs = [h, s]; }, { hs: [h, s] }); else this.hold(a.id, { hs: [h, s] });
      this.ha.call("light", "turn_on", a.id, { hs_color: [h, s] });
    },
    run: function (sc) { var dom = sc.id.split(".")[0]; this.ha.call(dom, "turn_on", sc.id); },

    /* ---------- weather & calendar from Home Assistant ---------- */
    weatherEntity: function () { var ids=Object.keys(this.states).filter(function(k){return k.indexOf("weather.")===0;}).sort(),pick=RW.load("weatherEntity","");return ids.indexOf(pick)>=0?pick:ids.filter(function(k){return !/^(unknown|unavailable)$/.test(Home.states[k].state);})[0]||ids[0]; },
    loadWeather: function () {
      var self = this, w = this.weatherEntity();
      if (!w) { this.weather = null; return; }
      var s = this.states[w], at = s.attributes||{};
      var rep = { entity:w, place: this.name, temp: at.temperature, cond: s.state, humidity: at.humidity, hours: [], days: [] };
      var sun = this.states["sun.sun"]; rep.isDay = !sun || sun.state !== "below_horizon";
      Promise.all([this.ha.call("weather", "get_forecasts", w, { type: "hourly" }, true), this.ha.call("weather", "get_forecasts", w, { type: "daily" }, true)]).then(function (r) {
        function list(x) { return x && x.response && x.response[w] ? x.response[w].forecast || [] : []; }
        rep.hours = list(r[0]).map(function (h) { var d = RW.date(h.datetime); return { time: d, temp: h.temperature, cond: h.condition, precipitation_probability:h.precipitation_probability, wind_speed:h.wind_speed, day: d.getHours() >= 7 && d.getHours() < 18 }; });
        rep.days = list(r[1]).map(function (d) { return { date: RW.date(d.datetime), high: d.temperature, low: d.templow != null ? d.templow : null, cond: d.condition, rain:d.precipitation_probability }; });
        if (rep.days.length) { rep.high = rep.days[0].high; rep.low = rep.days[0].low; }
        if(self.weatherEntity()===w){self.weather = rep; self.emit("weather");}
      });
      if (!this.weather||this.weather.entity!==w) { this.weather = rep; this.emit("weather"); }
    },
    loadEvents: function () {
      var self = this, cals = Object.keys(this.states).filter(function (k) { return k.indexOf("calendar.") === 0 && !self.areas.hidden[k]; });
      var start = new Date(); start.setHours(0,0,0,0); var end = new Date(start); end.setDate(end.getDate()+35); start.setDate(1); var monthEnd=new Date(start.getFullYear(),start.getMonth()+1,1); var all = [];
      var colors = ["#FF453A", "#0A84FF", "#30D158", "#FF9F0A", "#BF5AF2"];
      Promise.all(cals.map(function (c, i) {
        var rangeEnd = RW.Household && RW.Household.calendarIDs().indexOf(c)>=0 ? end : new Date(Math.max(+monthEnd,Date.now()+36*3600e3));
        return self.ha.call("calendar", "get_events", c, { start_date_time: start.toISOString(), end_date_time: rangeEnd.toISOString() }, true).then(function (r) {
          var ev = r && r.response && r.response[c] ? r.response[c].events || [] : [];
          ev.forEach(function (e) {
            var allDay = !/T/.test(e.start);
            all.push({ calendarID: c, title: e.summary || window.RW.tr("Event"), start: RW.date(e.start), end: RW.date(e.end), allDay: allDay, location: e.location, color: colors[i % colors.length] });
          });
        });
      })).then(function () { all.sort(function (a, b) { return a.start - b.start; }); self.events = all; self.emit("events"); });
    },
    upcoming: function () { var now = Date.now(); return this.events.filter(function (e) { return e.end.getTime() > now; }); },
    /** Whether Home Assistant has a calendar at all: without one the calendar surfaces say "No Calendar", not "no events". */
    hasCalendar: function () { var self = this; return Object.keys(this.states).some(function (k) { return k.indexOf("calendar.") === 0 && !self.areas.hidden[k]; }); }
  };
  /** What a calendar surface says in a home with no calendar (sparse-homes U4); one line on how to add one. */
  RW.noCalendar = { title: window.RW.tr("No Calendar"), hint: window.RW.tr("Add one in Home Assistant: Settings → Devices & Services, for example Local Calendar."),
    short: window.RW.tr("Add one in Home Assistant: Settings → Devices & Services"), tiny: window.RW.tr("Add one in Home Assistant") };
  function name(s) { return (s.attributes && s.attributes.friendly_name) || s.entity_id.split(".")[1].replace(/_/g, " "); }
  function cap(s) { s = String(s || ""); return s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " "); }
  /** Does Home Assistant's state show what was asked for (Home.hold's want)? Level within 2 %, hue within 4°, saturation
      within 4, colour temperature within 60 K. */
  function settled(s, w) {
    var at = s.attributes || {}, dom = String(s.entity_id).split(".")[0];
    if (w.level != null) {
      var lv = dom === "light" ? (s.state === "on" ? (at.brightness != null ? Math.round(at.brightness / 255 * 100) : 100) : 0)
        : dom === "fan" ? (s.state === "on" ? (at.percentage != null ? at.percentage : 100) : 0)
        : dom === "cover" ? at.current_position : null;
      if (lv == null || Math.abs(lv - w.level) > 2) return false;
    }
    if (w.hs) {
      var h = at.hs_color; if (!h || h.length < 2) return false;
      var dh = Math.abs(h[0] - w.hs[0]) % 360;
      if (Math.min(dh, 360 - dh) > 4 || Math.abs(h[1] - w.hs[1]) > 4) return false;
    }
    if (w.ct != null && (at.color_temp_kelvin == null || Math.abs(at.color_temp_kelvin - w.ct) > 60)) return false;
    return true;
  }
  function controllable(a) { return ["sensor", "camera", "doorbell", "other"].indexOf(a.kind) < 0; }
  function sceneSymbol(n) {
    var l = n.toLowerCase();
    if (l.indexOf("movie") >= 0 || l.indexOf("tv") >= 0) return "film.fill";
    if (l.indexOf("night") >= 0 || l.indexOf("bed") >= 0) return "moon.fill";
    if (l.indexOf("morning") >= 0 || l.indexOf("wake") >= 0) return "sun.horizon.fill";
    if (l.indexOf("leave") >= 0 || l.indexOf("away") >= 0) return "figure.walk.departure";
    if (l.indexOf("arrive") >= 0 || l.indexOf("home") >= 0) return "house.fill";
    return "sparkles";
  }
  RW.controllable = controllable;
  RW.Home = Home;

  /** Accessory glyph (Models.swift Accessory.symbol). */
  RW.symbol = function (a) {
    switch (a.kind) {
      case "lock": return a.isOn ? "lock.fill" : "lock.open.fill";
      case "garage": return a.isOn ? "door.garage.open" : "door.garage.closed";
      case "blinds": return a.isOn ? "blinds.horizontal.open" : "blinds.horizontal.closed";
      case "light": return a.isOn ? "lightbulb.fill" : "lightbulb";
      case "fan": return "fan.fill"; case "outlet": return "powerplug.fill"; case "thermostat": return "thermometer.medium";
      case "camera": return "video.fill"; case "doorbell": return "video.doorbell.fill"; case "media": return "hifispeaker.fill"; case "vacuum": return "robotic.vacuum.fill";
      case "sensor":
        switch (a.sensorType) {
          case "door": case "opening": return a.isOn ? "door.left.hand.open" : "door.left.hand.closed";
          case "garage_door": return a.isOn ? "door.garage.open" : "door.garage.closed";
          case "window": return a.isOn ? "window.vertical.open" : "window.vertical.closed";
          case "motion": case "occupancy": case "presence": return a.isOn ? "figure.walk.motion" : "figure.stand";
          case "moisture": return "drop.fill"; case "humidity": return "humidity.fill"; case "temperature": return "thermometer.medium";
          default: return "sensor.fill";
        }
      default: return "house.fill";
    }
  };
  RW.kindTint = { light: "#FFD60A", fan: "#64D2FF", blinds: "#64D2FF", thermostat: "#64D2FF", lock: "#40C8E0", garage: "#40C8E0", outlet: "#30D158", media: "#FF375F", vacuum: "#66D4CF" };
  /** "On · 60%", "Off", "Locked" (TileText.state). */
  RW.stateText = function (a) {
    if (!a.reachable) return window.RW.tr("No Response");
    if (a.statusText) return a.statusText;
    var pct = a.level != null ? " · " + Math.round(a.level) + "%" : "";
    if (a.kind === "light" || a.kind === "fan") return a.isOn ? window.RW.tr("On") + pct : window.RW.tr("Off");
    return a.isOn ? window.RW.tr("On") : window.RW.tr("Off");
  };
  /** Title over subtitle without saying the room twice (TileText.labels). */
  RW.labels = function (a) {
    var short = RW.TileText.shortName(a.name, a.room);
    // an entity in no area: Home Assistant's "Other" is no room to show, so its state line instead (sparse-homes C1)
    if (short && (!a.room || a.room === "Other")) return { title: short, subtitle: RW.stateText(a) };
    if (short) return { title: short, subtitle: a.reachable ? a.room : window.RW.tr("No Response") };
    var n = (a.name || "").trim();
    return { title: n || a.room || a.kind, subtitle: RW.stateText(a) };
  };
  RW.supportsLevel = function (a) {
    if (!a || !a.reachable) return false;
    var raw=Home.states && Home.states[a.id], at=raw && raw.attributes || {}, flags=at.supported_features||0;
    if (a.kind === "light") return !!((a.modes||at.supported_color_modes||[]).some(function(m){return ["onoff","on_off","unknown"].indexOf(m)<0;}) || at.brightness!=null);
    if (a.kind === "fan") return !!(flags&1) || at.percentage!=null;
    if (a.kind === "blinds") return !!(flags&4) && at.current_position!=null;
    return false;
  };
})();
