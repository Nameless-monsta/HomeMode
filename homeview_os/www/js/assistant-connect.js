/* HomeMode Web: the assistant's brain (the native AIProvider.swift + Assistant.aiReply), over the add-on.
   Claude or ChatGPT answer through the add-on (assistant/config, assistant/test, assistant/ask): the API key lives only there, in
   the add-on's data folder. The page never stores it, never gets it back, and sees only key_set and at most its last four characters.
   The add-on returns `actions`: Home Assistant service calls, run here through RW.Home.ha.call (the same websocket a tap uses), and
   page tools ({tool, args}) run by handlers in RW.Brain.tools. With Built in, or when the model gives nothing, the request goes to
   Home Assistant's own Assist (conversation/process), with the conversation agent picked in Settings (which may itself be Claude,
   through Home Assistant's Anthropic integration).
   RW.Brain: config, save, test, ask, reply, haAgents, haAgent, setHaAgent, haProcess, tools, register, addContext. */
(function () {
  "use strict";
  var RW = window.RW;

  var cfg = null;                 // the last assistant/config answer (never holds a key)
  var history = [], historyAt = 0, historyProvider = null;
  var haConv = { id: null, at: 0, agent: null };
  var extras = [];                // functions returning context additions (timers, alarms, notes) from other screens

  function base() { return location.href.replace(/[?#].*$/, "").replace(/[^\/]*$/, ""); }
  /** One request to the add-on: resolves with the JSON answer, rejects with an Error whose message can be shown. */
  function req(method, path, body, timeout) {
    return new Promise(function (resolve, reject) {
      RW.xhr(method, base() + path, body, timeout, function (code, o) {
        if (code === 200 && o) { resolve(o); return; }
        var e = new Error(code === 0 ? window.RW.tr("The HomeMode add-on didn't answer.") : code === 404 || code === 405 ? window.RW.tr("This needs the HomeMode add-on.") : (o && (o.error || o.answer)) || window.RW.tr("The HomeMode add-on returned an error."));
        e.code = code; e.body = o; reject(e);
      });
    });
  }

  /* ---------- what the model sees: the home on this screen ---------- */
  function fmtDeg(v) { return v == null || isNaN(v) ? "" : Math.round(v) + "°"; }
  function nowText(d) {
    return RW.DAYS[d.getDay()] + ", " + d.getDate() + " " + RW.MONTHS[d.getMonth()] + " " + d.getFullYear() + " at " + RW.shortTime(d);
  }
  function dayName(d) {
    var t = new Date(); t.setHours(0, 0, 0, 0);
    var x = new Date(d.getTime()); x.setHours(0, 0, 0, 0);
    var diff = Math.round((x - t) / 864e5);
    return diff === 0 ? window.RW.tr("Today") : diff === 1 ? window.RW.tr("Tomorrow") : RW.DAYS[d.getDay()];
  }
  function weatherText(w) {
    if (!w) return "";
    var s = (w.place ? w.place + ": " : "") + fmtDeg(w.temp) + (w.cond ? " and " + String(w.cond).replace(/[-_]/g, " ") : "");
    if (w.high != null) s += window.RW.tr(", high ") + fmtDeg(w.high) + ", low " + fmtDeg(w.low);
    s += ".";
    var days = w.days || [];
    for (var i = 1; i < Math.min(days.length, 6); i++) {
      var d = days[i]; if (!d || !d.date) continue;
      s += " " + dayName(d.date) + ": " + String(d.cond || "").replace(/[-_]/g, " ") + window.RW.tr(", high ") + fmtDeg(d.high) + ", low " + fmtDeg(d.low) + ".";
    }
    return s;
  }
  function context() {
    var H = RW.Home, c = { now: nowText(new Date()), unitF: H.unitF !== false, accessories: [], scenes: [], tools: toolNames() };
    (H.accessories || []).forEach(function (a) {
      c.accessories.push({ id: a.id, name: a.name, room: a.room, kind: a.kind, on: !!a.isOn, level: a.level, reachable: a.reachable !== false,
        temp: a.temperature, target: a.target, status: a.statusText });
    });
    (H.scenes || []).forEach(function (s) { c.scenes.push({ id: s.id, name: s.name }); });
    var th = H.thermostat; if (th) c.thermostat = th.id;
    c.weather = weatherText(H.weather);
    try {
      c.agenda = (H.upcoming ? H.upcoming() : []).slice(0, 12).map(function (e) { return dayName(e.start) + " " + (e.allDay ? window.RW.tr("all day") : RW.shortTime(e.start)) + " " + e.title; });
    } catch (e1) { c.agenda = []; }
    try {
      if (RW.Timers && RW.Timers.list) c.timers = RW.Timers.list().map(function (t) { return t.label + " " + RW.Timers.text(RW.Timers.left(t)) + (t.ringing ? " ringing" : t.endsAt == null ? window.RW.tr(" left, paused") : " left"); });
      if (RW.Alarms && RW.Alarms.list) c.alarms = RW.Alarms.list().filter(function (a) { return a.on; }).map(function (a) { return a.label + " " + RW.pad2(a.hour) + ":" + RW.pad2(a.minute); });
    } catch (e4) {}
    try { var n = RW.Music && RW.Music.now(); if (n && n.title) c.playing = n.title + (n.artist ? " by " + n.artist : "") + (n.isPlaying ? "" : window.RW.tr(" (paused)")); } catch (e2) {}
    extras.forEach(function (f) {
      try { var x = f() || {}; for (var k in x) { if (x[k] == null) continue; c[k] = Array.isArray(c[k]) && Array.isArray(x[k]) ? c[k].concat(x[k]) : x[k]; } } catch (e3) {}
    });
    return c;
  }

  /* ---------- running what the model asked for ---------- */
  function runActions(actions) {
    var H = RW.Home, done = [];
    (actions || []).forEach(function (a) {
      if (a && a.domain && a.service) {
        if (H.ha) done.push(H.ha.call(a.domain, a.service, a.entity_id || null, a.data || {}));
      } else if (a && a.tool && api.tools[a.tool]) {
        try { done.push(Promise.resolve(api.tools[a.tool](a.args || {}))); } catch (e) { if (window.console) console.warn("assistant tool failed", a.tool, e); }
      }
    });
    return Promise.all(done);
  }

  /** The screens the model may open (open_app), as Home Screen app ids. */
  var SCREENS = { home: "homeApp", "home app": "homeApp", cameras: "homeApp", camera: "homeApp", thermostat: "thermostat", music: "music",
    podcasts: "podcasts", news: "news", audiobooks: "audiobooks", books: "audiobooks", tv: "tv", "apple tv": "tv", safari: "safari", recipes: "safari", browser: "safari",
    calendar: "calendar", reminders: "reminders", timers: "timers", timer: "timers", alarms: "alarms", alarm: "alarms", clock: "worldClock", "world clock": "worldClock",
    "find my": "findMy", weather: "weather", photos: "photos", mirror: "mirror", settings: "settings" };
  /** What a page tool needs on this page; a tool whose screen isn't here is not offered to the model. */
  var NEEDS = { start_timer: window.RW.tr("Timers"), cancel_timer: window.RW.tr("Timers"), set_alarm: window.RW.tr("Alarms"), cancel_alarm: window.RW.tr("Alarms"), add_reminder: window.RW.tr("Reminders"),
    play_music: "Music", pause_music: "Music", next_track: "Music", previous_track: "Music", open_app: "openApp" };
  function toolNames() {
    var out = [];
    for (var k in api.tools) {
      var need = NEEDS[k], o = need && RW[need];
      if (!need || (o && (k !== "cancel_alarm" || o.remove) && (k !== "add_reminder" || o.add))) out.push(k);
    }
    return out;
  }
  function centre() { return { x: RW.W / 2 - 60, y: RW.H / 2 - 60, w: 120, h: 120 }; }

  var api = {
    /** Page tools the model may call, by name; other screens add theirs with RW.Brain.register (timers, alarms, reminders). */
    tools: {
      pause_music: function () { var n = RW.Music && RW.Music.now(); if (n && n.isPlaying) RW.Music.playPause(); },
      next_track: function () { if (RW.Music) RW.Music.next(); },
      previous_track: function () { if (RW.Music) RW.Music.previous(); },
      play_music: function (args) {
        var M = RW.Music; if (!M) return;
        var q = String(args.query || "").replace(/^\s+|\s+$/g, "");
        if (!q) { if (!M.now().isPlaying) M.playPause(); return; }
        return M.search(q).then(function (list) { if (list && list.length) M.play(list[0]); else if (!M.now().isPlaying) M.playPause(); });
      },
      start_timer: function (args) { RW.Timers.add(Math.max(1, +args.seconds || 0), args.label || "Timer"); },
      cancel_timer: function (args) {
        var T = RW.Timers, list = T.list(), label = String(args.label || "").toLowerCase(), hit = null;
        if (!label) { if (list.length === 1) T.remove(list[0].id); else T.removeAll(); return; }
        list.forEach(function (t) { if (!hit && String(t.label).toLowerCase() === label) hit = t; });
        list.forEach(function (t) { if (!hit && String(t.label).toLowerCase().indexOf(label) >= 0) hit = t; });
        if (hit) T.remove(hit.id);
      },
      set_alarm: function (args) {
        var m = /^(\d{1,2}):(\d{2})$/.exec(String(args.time || "").replace(/\s/g, ""));
        if (m) RW.Alarms.add(+m[1], +m[2], args.label || "Alarm");
      },
      cancel_alarm: function (args) { RW.Alarms.remove(args); },
      add_reminder: function (args) { RW.Reminders.add(String(args.title || ""), args.when || null); },
      open_app: function (args) {
        var id = SCREENS[String(args.name || "").toLowerCase().replace(/^\s+|\s+$/g, "")];
        if (id && RW.openApp) RW.openApp(id, centre());
      }
    },
    register: function (name, fn) { if (fn) api.tools[name] = fn; else delete api.tools[name]; },
    /** fn() returns more context, e.g. { timers: ["Pasta 4:12 left"], alarms: ["Wake 07:00"], notes: ["Cooking: Risotto, step 2 of 6."] }. */
    addContext: function (fn) { extras.push(fn); },
    context: context,

    /* ---------- the add-on's settings: provider, model, key (key write-only) ---------- */
    /** Resolves with { provider, name, model, default_model, key_set, key_hint, note, footer, providers, order, available }.
        Without the add-on (a plain file server) it resolves with Built in and available: false. */
    config: function () {
      return req("GET", "assistant/config", null, 15000).then(function (o) { o.available = true; cfg = o; return o; }, function (e) {
        cfg = { provider: "builtIn", name: window.RW.tr("Built in"), model: "", default_model: "", key_set: false, key_hint: "", available: false, error: e.message, order: ["builtIn"], providers: {} };
        return cfg;
      });
    },
    /** { provider, model, key, clear }: an empty key keeps the saved one. Resolves with the new config. */
    save: function (o) {
      var body = {}; o = o || {};
      if (o.provider) body.provider = o.provider;
      if (o.model != null) body.model = String(o.model);
      if (o.key) body.key = String(o.key);
      if (o.clear) body.clear = true;
      return req("POST", "assistant/config", body, 15000).then(function (r) { r.available = true; cfg = r; history = []; return r; });
    },
    /** Resolves with { ok, message }: "Connected · model · 640 ms", or a short reason. Never rejects. */
    test: function () {
      return req("POST", "assistant/test", {}, 60000).then(null, function (e) { return { ok: false, message: e.message }; });
    },
    /** The provider last seen ("builtIn" until config() has answered). */
    provider: function () { return cfg ? cfg.provider : "builtIn"; },
    /** For assist.js: { provider, agentId } (agentId: the Home Assistant conversation agent picked, or null). */
    state: function () { return { provider: api.provider(), agentId: api.haAgent(), keySet: !!(cfg && cfg.key_set), model: cfg ? cfg.model : "" }; },
    cached: function () { return cfg; },

    /** Claude or ChatGPT through the add-on. Resolves with { answer, actions, fallback, error }; actions have already been started.
        fallback true: the model gave nothing (no key, Built in, or an error), so Home Assistant's Assist should have a turn. */
    ask: function (text) {
      var p = api.provider();
      if (p !== historyProvider || Date.now() - historyAt > 600000) history = [];
      historyProvider = p;
      return req("POST", "assistant/ask", { text: String(text || ""), context: context(), history: history.slice(-12) }, 60000).then(function (r) {
        runActions(r.actions);
        if (!r.fallback && r.answer) {
          history.push({ role: "user", text: String(text) }, { role: "assistant", text: r.answer });
          if (history.length > 12) history = history.slice(history.length - 12);
          historyAt = Date.now();
        }
        return r;
      }, function (e) {
        return { answer: e.code === 503 && e.body && e.body.answer ? e.body.answer : e.message, actions: [], fallback: true, error: "addon" };
      });
    },

    /* ---------- Home Assistant's own conversation agents ---------- */
    /** Resolves with [{ id, name }]: Home Assistant's agents (conversation/agent/list), else its conversation.* entities. */
    haAgents: function () {
      var H = RW.Home;
      if (!H.ha) return Promise.resolve([]);
      return H.ha.send({ type: "conversation/agent/list" }).then(function (r) {
        return ((r && r.agents) || []).map(function (a) { return { id: a.id, name: a.name || a.id }; });
      }, function () {
        var out = [];
        for (var k in H.states || {}) if (k.indexOf("conversation.") === 0) out.push({ id: k, name: (H.states[k].attributes || {}).friendly_name || k });
        return out;
      });
    },
    /** The picked agent id, or null for Home Assistant's default. Stored with RW.save (not a secret). */
    haAgent: function () { return RW.load("assistant.haAgent", null); },
    setHaAgent: function (id) { RW.save("assistant.haAgent", id || null); haConv.id = null; },
    /** Assist: conversation/process with the picked agent, keeping the conversation for five minutes.
        Resolves with { answer, ok }; never rejects. */
    haProcess: function (text) {
      var H = RW.Home, agent = api.haAgent();
      if (!H.ha) return Promise.resolve({ answer: window.RW.tr("Not connected to Home Assistant."), ok: false });
      if (haConv.agent !== agent || Date.now() - haConv.at > 300000) haConv.id = null;
      var msg = { type: "conversation/process", text: String(text || "") };
      if (agent) msg.agent_id = agent;
      if (haConv.id) msg.conversation_id = haConv.id;
      return H.ha.send(msg).then(function (r) {
        haConv.id = (r && r.conversation_id) || null; haConv.at = Date.now(); haConv.agent = agent;
        var sp = r && r.response && r.response.speech && r.response.speech.plain && r.response.speech.plain.speech;
        var failed = r && r.response && r.response.response_type === "error";
        return { answer: sp || window.RW.tr("Done."), ok: !failed };
      }, function (e) { return { answer: window.RW.tr("Assist is not available") + (e && e.message ? ": " + e.message : "."), ok: false }; });
    },

    /** The whole native Assistant.handle for the web: the chosen model first, then Assist; resolves with
        { answer, source: "claude" | "openai" | "assist", actions }. Never rejects. */
    reply: function (text) {
      var t = String(text || "").replace(/^\s+|\s+$/g, "");
      if (!t) return Promise.resolve({ answer: "", source: "none", actions: [] });
      var ready = cfg && cfg.available ? Promise.resolve(cfg) : api.config();
      return ready.then(function (c) {
        if (!c || c.provider === "builtIn") return api.haProcess(t).then(function (h) { return { answer: h.answer, source: "assist", actions: [] }; });
        return api.ask(t).then(function (r) {
          if (!r.fallback) return { answer: r.answer, source: c.provider, actions: r.actions || [] };
          // the model gave nothing: Assist gets a turn (the native local rules), and the model's reason only if Assist fails too
          return api.haProcess(t).then(function (h) { return { answer: h.ok ? h.answer : (r.answer || h.answer), source: h.ok ? "assist" : c.provider, actions: [] }; });
        });
      });
    }
  };
  RW.Brain = api;
  // the provider, early, so a synchronous RW.Brain.provider() is right by the time anyone asks (no key ever comes back)
  setTimeout(function () { if (!cfg) api.config(); }, 1200);

  /* ---------- test flag: ?brain=<text> asks once the home has loaded, and puts the result in RW.brainResult ---------- */
  RW.harnessHooks = RW.harnessHooks || [];
  RW.harnessHooks.push({ when: function (p) { return !!p.brain; }, run: function (p) {
    RW.brainResult = null;
    setTimeout(function () { api.reply(p.brain).then(function (r) { RW.brainResult = r; }); }, 600);
  } });
})();
