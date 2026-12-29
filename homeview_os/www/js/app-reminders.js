/* HomeMode Web: Reminders (RemindersScreen.swift RemindersView + ReminderEditor, and HomeScreenGrid.swift RemindersWidget), on Home
   Assistant's to-do lists: every todo.* entity is a list. Items are read with todo.get_items (return_response), added with
   todo.add_item, completed with todo.update_item (status "completed") and deleted with todo.remove_item. The sample home gets
   three made-up lists through RW.fakeExtras / RW.fakeServices.

   For other scripts: RW.Reminders.lists()  .all()  .scheduled()  .ensure()  .fetch(listId)  .add(listId, title, dueDate|null)
   .complete(item)  .remove(item)  .on(fn) -> off.   Sizes in canvas points; plain ES5 for old Safari. */
(function () {
  "use strict";
  var RW = window.RW, App = RW.App, Home = RW.Home, px = RW.px, esc = RW.esc, T = RW.ckText;
  var BLUE = "rgb(0,122,255)", ORANGE = "#FF9500";
  function boxCSS(x, y, w, h) { return "left:" + px(x) + ";top:" + px(y) + ";width:" + px(w) + ";height:" + px(h); }

  RW.addIcons({
    "rw.list": "M4.5 3 3.93 3.11 3.51 3.37 3.15 3.84 3 4.4 3 19.5 3.08 19.98 3.37 20.4"
     +"9 3.93 20.89 4.5 21 19.5 21 20.07 20.89 20.56 20.56 20.89 20.07 21 19."
     +"5 21 4.4 20.85 3.84 20.49 3.37 19.98 3.08 19.5 3ZM6.75 8.25 5.9 8.24 5"
     +".47 8.03 5.25 7.5 5.47 6.97 6 6.75 6.85 6.76 7.28 6.97 7.47 7.31 7.44 "
     +"7.79 7.21 8.1 6.85 8.24ZM18.1 8.24 9.65 8.24 9.15 7.96 9.01 7.4 9.22 6"
     +".97 9.65 6.76 18.1 6.76 18.53 6.97 18.74 7.4 18.6 7.96 18.19 8.22ZM6.8"
     +"5 12.74 5.9 12.74 5.47 12.53 5.25 12 5.47 11.47 6 11.25 6.85 11.26 7.2"
     +"1 11.4 7.44 11.71 7.49 12.1 7.35 12.46 6.94 12.72ZM18 12.75 9.65 12.74"
     +" 9.15 12.46 9.01 11.9 9.22 11.47 9.65 11.26 18.1 11.26 18.53 11.47 18."
     +"75 12 18.6 12.46 18.1 12.74ZM6.85 17.24 5.9 17.24 5.47 17.03 5.25 16.5"
     +" 5.47 15.97 6 15.75 6.85 15.76 7.21 15.9 7.44 16.21 7.49 16.6 7.35 16."
     +"96 6.94 17.22ZM18.1 17.24 9.65 17.24 9.15 16.96 9.01 16.4 9.22 15.97 9"
     +".65 15.76 18.1 15.76 18.53 15.97 18.74 16.4 18.6 16.96 18.19 17.22Z",
    "rw.cart": "M22.49 6.89 22.35 6.3 21.81 6 5.36 6 4.46 2.76 4.17 2.38 3.79 2.25 1.4"
     +" 2.26 0.97 2.47 0.76 2.9 0.85 3.38 1.21 3.69 3.18 3.75 6.55 15.83 7.18"
     +" 16.71 7.69 17.04 8.28 17.22 18.03 17.25 18.74 17.09 19.26 16.79 19.69"
     +" 16.36 20.03 15.72 22.47 6.95ZM7.19 19.19 6.86 19.68 6.75 20.25 6.86 2"
     +"0.82 7.19 21.31 7.68 21.64 8.25 21.75 9.08 21.5 9.5 21.08 9.72 20.54 9"
     +".72 19.96 9.5 19.42 9.08 19 8.54 18.78 7.96 18.78 7.42 19ZM16.94 19.19"
     +" 16.61 19.68 16.5 20.25 16.61 20.82 16.94 21.31 17.43 21.64 18 21.75 1"
     +"8.83 21.5 19.25 21.08 19.47 20.54 19.47 19.96 19.25 19.42 18.83 19 18."
     +"29 18.78 17.71 18.78 17.17 19Z",
    "rw.hammer": "M17.24 4.13 15.87 3.01 14.32 2.18 13.2 1.81 12.05 1.58 10.29 1.52 9.12"
     +" 1.67 7.98 1.98 6.38 2.7 4.94 3.73 3.21 5.47 3.01 6.01 3.17 6.45 3.57 "
     +"6.71 4.05 6.68 6.05 4.76 7.33 3.89 11.69 8.25 2.56 17.4 2.33 17.83 2.2"
     +"5 18.41 2.4 18.97 2.69 19.37 4.94 21.55 5.69 21.75 6.44 21.55 15.75 12"
     +".31 18.9 15.44 19.61 15.74 20.38 15.64 20.87 15.31 23.8 12.31 23.97 11"
     +".85 23.99 11.37 23.85 10.9 23.56 10.5ZM15.22 10.72 13.12 12.81 11.19 1"
     +"0.88 13.35 8.71 13.49 8.4 13.46 8.01 13.28 7.72 8.84 3.28 10.14 3.04 1"
     +"1.46 3.02 12.77 3.24 14.31 3.83 15.94 4.97 20.32 9.37 17.62 12.06 16.1"
     +"3 10.6 15.65 10.5 15.22 10.72ZM19.81 14.25 18.69 13.12 21.38 10.43 22."
     +"5 11.55Z",
    "rw.car": "M21.49 9.75 18.85 3.83 18.55 3.42 18.07 3.11 17.51 3 6.49 3 5.79 3.17 "
     +"5.45 3.42 5.15 3.83 2.51 9.75 1.31 9.78 0.97 9.97 0.78 10.31 0.81 10.7"
     +"9 1.13 11.15 2.25 11.25 2.25 18.75 2.4 19.41 2.84 19.94 3.46 20.22 6.2"
     +" 20.24 6.83 20 7.3 19.5 7.49 18.95 7.5 18 16.5 18 16.61 19.32 16.94 19"
     +".81 17.34 20.1 17.9 20.25 20.25 20.25 20.91 20.1 21.5 19.58 21.75 18.8"
     +"5 21.75 11.25 22.79 11.19 23.1 10.96 23.24 10.6 23.1 10.04 22.87 9.85 "
     +"22.5 9.75ZM4.15 9.75 6.49 4.5 17.51 4.5 19.85 9.75ZM7.5 14.25 5.06 14."
     +"22 4.6 13.88 4.53 13.31 4.79 12.9 5.15 12.76 7.69 12.78 8.1 13.04 8.24"
     +" 13.6 8.03 14.03 7.6 14.24ZM18.75 14.25 16.31 14.22 15.85 13.88 15.78 "
     +"13.31 16.04 12.9 16.4 12.76 18.94 12.78 19.35 13.04 19.5 13.5 19.35 13"
     +".96 18.85 14.24Z",
    "rw.briefcase": "M14.24 10.4 14.06 10.01 13.65 9.76 10.5 9.75 9.97 9.97 9.75 10.5 9.9 1"
     +"0.96 10.31 11.22 13.5 11.25 14.06 10.99 14.25 10.45ZM21.72 6.46 21.31 "
     +"5.69 20.54 5.28 16.5 5.25 16.46 4.06 16.12 3.25 15.38 2.55 14.4 2.25 9"
     +".17 2.33 8.38 2.71 7.8 3.38 7.52 4.21 7.5 5.25 3.65 5.25 2.92 5.5 2.45"
     +" 6 2.25 6.75 2.25 18.75 2.5 19.58 3 20.05 3.75 20.25 20.25 20.25 21.08"
     +" 20 21.55 19.5 21.75 18.85 21.74 6.55ZM9 4.45 9.22 3.97 9.65 3.76 14.3"
     +"5 3.76 14.71 3.9 14.94 4.21 15 5.25 9 5.25 9 4.5ZM19.61 10.98 18.3 11."
     +"56 16.6 12.13 13.79 12.66 12.36 12.75 10.57 12.69 9.15 12.51 7.4 12.13"
     +" 5.37 11.42 3.75 10.65 3.75 6.75 20.25 6.75 20.25 10.65 19.93 10.82Z",
    "rw.heart": "M22.5 9.56 22.39 8.43 22.06 7.34 21.52 6.33 20.8 5.45 19.92 4.73 18.91"
     +" 4.19 17.82 3.86 16.69 3.75 15.29 3.9 14.01 4.34 12.91 5.05 12 5.99 10"
     +".83 4.85 9.99 4.34 9.04 3.99 7.31 3.75 6.18 3.86 5.44 4.06 4.41 4.53 3"
     +".78 4.95 2.7 6.03 2.28 6.66 1.81 7.69 1.51 9.18 1.61 10.78 1.92 11.96 "
     +"2.4 13.1 3.77 15.23 5.49 17.14 7.35 18.77 9.88 20.6 11.94 21.74 12.3 2"
     +"1.68 12.91 21.34 15.75 19.46 17.58 17.99 19.4 16.22 20.97 14.19 21.6 1"
     +"3.1 22.08 11.96 22.39 10.78Z",
    "rw.check": "M10.1 2.44 8.27 2.99 6.58 3.89 5.11 5.11 3.89 6.58 2.99 8.27 2.44 10.1"
     +" 2.25 12 2.44 13.9 2.99 15.73 3.89 17.42 5.11 18.89 6.58 20.11 8.27 21"
     +".01 10.1 21.56 12 21.75 13.9 21.56 15.73 21.01 17.42 20.11 18.89 18.89"
     +" 20.11 17.42 21.01 15.73 21.56 13.9 21.75 12 21.56 10.1 21.01 8.27 20."
     +"1 6.59 18.89 5.11 17.41 3.9 15.73 2.99 13.9 2.44 12 2.25ZM11.03 15.53 "
     +"10.5 15.75 9.97 15.53 7.65 13.21 7.51 12.65 7.72 12.22 8.15 12.01 8.63"
     +" 12.1 10.5 13.94 15.37 9.1 15.94 9.03 16.35 9.29 16.49 9.85 16.28 10.2"
     +"8Z"
  });
  /** A glyph that fits the list's name (RemindersView.glyph). */
  function glyph(name) {
    var n = (name || "").toLowerCase();
    if (n.indexOf("grocer") >= 0 || n.indexOf("shop") >= 0) return "rw.cart";
    if (n.indexOf("home") >= 0 || n.indexOf("house") >= 0 || n.indexOf("chore") >= 0) return "rw.hammer";
    if (n.indexOf("errand") >= 0) return "rw.car";
    if (n.indexOf("work") >= 0) return "rw.briefcase";
    if (n.indexOf("well") >= 0 || n.indexOf("health") >= 0) return "rw.heart";
    return "rw.list";
  }

  /* ================= the data ================= */
  var R = RW.Reminders = { items: {}, loaded: false, listeners: [] };
  function emit() { var l = R.listeners.slice(); for (var i = 0; i < l.length; i++) { try { l[i](); } catch (e) { console.log("[reminders] " + e); } } }
  R.on = function (fn) { R.listeners.push(fn); return function () { var i = R.listeners.indexOf(fn); if (i >= 0) R.listeners.splice(i, 1); }; };
  R.lists = function () {
    var out = [], hidden = (Home.areas && Home.areas.hidden) || {};
    for (var k in Home.states) if (k.indexOf("todo.") === 0 && !hidden[k]) {
      var a = Home.states[k].attributes || {};
      out.push({ id: k, name: a.friendly_name || k.slice(5).replace(/_/g, " "), features: +a.supported_features || 0 });
    }
    out.sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : a.name.toLowerCase() > b.name.toLowerCase() ? 1 : 0; });
    return out;
  };
  function listById(id) { var l = R.lists(); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
  /** "2026-11-07" (a day) or an ISO date-time with or without an offset, parsed by hand (Safari 5 parses few of them). */
  function parseDue(s) {
    if (!s) return null;
    var m = String(s).match(/^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d))?(?:\.\d+)?(Z|[+-]\d\d:?\d\d)?)?$/);
    if (!m) return null;
    if (m[4] == null) return { date: new Date(+m[1], +m[2] - 1, +m[3]), allDay: true };
    if (!m[7]) return { date: new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)), allDay: false };
    var off = 0; if (m[7] !== "Z") { var z = m[7].replace(":", ""); off = (z.charAt(0) === "-" ? -1 : 1) * (+z.slice(1, 3) * 60 + +z.slice(3, 5)); }
    return { date: new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) - off * 60000), allDay: false };
  }
  R.parseDue = parseDue;
  function norm(x, list) { var d = parseDue(x.due); return { uid: x.uid, title: x.summary || "", due: d ? d.date : null, allDay: d ? d.allDay : false, list: list, status: x.status }; }
  R.fetch = function (id) {
    if (!Home.ha) return null;
    return Home.ha.send({ type: "call_service", domain: "todo", service: "get_items", target: { entity_id: id }, service_data: { status: ["needs_action"] }, return_response: true }).then(function (r) {
      var it = (r && r.response && r.response[id] && r.response[id].items) || [];
      R.items[id] = it.filter(function (x) { return x.status !== "completed"; }).map(function (x) { return norm(x, id); });
      emit();
    }).catch(function (e) { console.warn("todo.get_items failed", id, e); });
  };
  /** Loads every list once Home Assistant is connected (the page and the widget call it). */
  R.ensure = function () { if (R.loaded || !Home.connected) return; R.loaded = true; R.lists().forEach(function (l) { R.fetch(l.id); }); };
  R.all = function () { var out = []; R.lists().forEach(function (l) { out = out.concat(R.items[l.id] || []); }); return out; };
  R.scheduled = function () { return R.all().filter(function (r) { return !!r.due; }); };
  function ymd(d) { return d.getFullYear() + "-" + RW.pad2(d.getMonth() + 1) + "-" + RW.pad2(d.getDate()); }
  R.add = function (listId, title, due) {
    title = String(title || "").trim(); if (!title || !listId) return null;
    var l = listById(listId), f = l ? l.features : 0, data = { item: title };
    // a list that takes a time gets one, a list that takes only days gets the day (TodoListEntityFeature 32 / 16)
    if (due) { if (f & 32) data.due_datetime = ymd(due) + " " + RW.pad2(due.getHours()) + ":" + RW.pad2(due.getMinutes()) + ":00"; else if (f & 16) data.due_date = ymd(due); }
    return Home.ha.call("todo", "add_item", listId, data).then(function () { return R.fetch(listId); });
  };
  function drop(item) { var l = R.items[item.list]; if (l) R.items[item.list] = l.filter(function (x) { return x.uid !== item.uid; }); emit(); }
  R.complete = function (item) { drop(item); return Home.ha.call("todo", "update_item", item.list, { item: item.uid || item.title, status: "completed" }).then(function () { return R.fetch(item.list); }); };
  R.remove = function (item) { drop(item); return Home.ha.call("todo", "remove_item", item.list, { item: [item.uid || item.title] }).then(function () { return R.fetch(item.list); }); };
  /** Renames a reminder and moves its due date, in one update_item (HA applies what the list supports). */
  R.update = function (item, title, due) {
    var l = listById(item.list), f = l ? l.features : 0, data = { item: item.uid || item.title };
    if (title != null) data.rename = String(title);
    if (due) { if (f & 32) data.due_datetime = ymd(due) + " " + RW.pad2(due.getHours()) + ":" + RW.pad2(due.getMinutes()) + ":00"; else if (f & 16) data.due_date = ymd(due); }
    return Home.ha.call("todo", "update_item", item.list, data).then(function () { return R.fetch(item.list); });
  };
  // A to-do entity's state is its count of open items, so a change made anywhere (the phone, Home Assistant) shows up as a
  // state_changed for it. Home doesn't pass on events for domains it doesn't map, so its handler is wrapped here.
  var refetchT = {};
  (function () {
    var orig = Home.changed;
    Home.changed = function (d) {
      orig.call(this, d);
      var id = d && d.entity_id;
      if (R.loaded && id && id.indexOf("todo.") === 0) { clearTimeout(refetchT[id]); refetchT[id] = setTimeout(function () { R.fetch(id); }, 250); }
    };
  })();
  Home.on(function (what) { if (what === "all" && R.loaded) R.lists().forEach(function (l) { if (!R.items[l.id]) R.fetch(l.id); }); });

  /* ================= the page ================= */
  var HUES = ["rgb(51,179,102)", "rgb(153,89,230)", "rgb(51,128,255)", "rgb(255,153,26)", "rgb(242,77,128)"];
  /** A list's colour, the same one the home page gave it (its circle and its completed checks wear it). */
  function listColor(id) {
    if (id === "scheduled") return "rgb(235,97,97)";
    if (id === "all") return "rgb(41,168,250)";
    var ls = R.lists();
    for (var i = 0; i < ls.length; i++) if (ls[i].id === id) return i === 0 ? "rgb(92,219,163)" : i === 1 ? "rgb(173,140,240)" : HUES[(i + 2) % HUES.length];
    return ORANGE;
  }
  function circleColor(r, opened) {
    if (opened === "scheduled" || opened === "all") return listColor(r.list);
    return listColor(opened && opened.indexOf("list:") === 0 ? opened.slice(5) : "");
  }
  /** Apple's due line: "Today, 5:00 PM", "Tomorrow, …", "Yesterday!" (overdue, in red). */
  function dueText(r) {
    if (!r.due) return "";
    var d = r.due, t0 = new Date(); t0.setHours(0, 0, 0, 0);
    var dd = new Date(d); dd.setHours(0, 0, 0, 0);
    var days = Math.round((dd - t0) / 864e5), s;
    if (days === 0) s = window.RW.tr("Today");
    else if (days === 1) s = window.RW.tr("Tomorrow");
    else if (days === -1) s = window.RW.tr("Yesterday!");
    else s = RW.DAYS[d.getDay()].slice(0, 3) + ", " + RW.MONTHS[d.getMonth()].slice(0, 3) + " " + d.getDate();
    return r.allDay ? s : s + ", " + RW.shortTime(d);
  }
  function dueOverdue(r) {
    if (!r.due) return false;
    var dd = new Date(r.due); dd.setHours(0, 0, 0, 0);
    var t0 = new Date(); t0.setHours(0, 0, 0, 0);
    return dd < t0;
  }
  function grad(c) { return "background-color:" + c + ";background-image:-webkit-linear-gradient(top left,rgba(255,255,255,.16),rgba(255,255,255,0));background-image:linear-gradient(to bottom right,rgba(255,255,255,.16),rgba(255,255,255,0))"; }

  function remindersPage(inner, layer) {
    inner.classList.add("rm-page");
    var W = RW.W, H = RW.H, S = Math.min(W, H), m = Math.min(W, H, 1024);
    var b = { inset: m * 0.06, button: m * 0.09, trailing: m * 0.09, time: m * 0.03 / 0.705 }, ts = m * 0.06 / 0.705;
    var root = null, opened = null, view = null, editor = null;
    R.ensure();
    function render() {
      var nr = RW.el("div", "ck-root");
      if (root) inner.replaceChild(nr, root); else inner.appendChild(nr);
      root = nr;
      view = opened ? listPage(root) : home(root);
    }
    function clockHTML() { return T(RW.clock(new Date()), W - b.trailing, b.inset + b.button / 2 + 0.352 * b.time, b.time, { a: "r", w: 600, cls: "num", clock: true, c: "#000" }); }

    /* ---------- the list of lists: four coloured tiles, the other lists as rows, Add List ---------- */
    function home(el) {
      var sc = RW.el("div", "wp-body ck-scroll"), c = RW.el("div", "ck-content"); sc.appendChild(c); el.appendChild(sc);
      function build() {
        var lists = R.lists(), all = R.all(), sch = R.scheduled();
        var tiles = [[window.RW.tr("Scheduled"), "calendar", sch.length, "rgb(235,97,97)", "scheduled"]];
        lists.slice(0, 2).forEach(function (l, i) { tiles.push([l.name, glyph(l.name), (R.items[l.id] || []).length, i === 0 ? "rgb(92,219,163)" : "rgb(173,140,240)", "list:" + l.id]); });
        tiles.push([window.RW.tr("My Tasks"), "house.fill", all.length, "rgb(41,168,250)", "all"]);
        var head = Math.max(b.inset + b.button, S * 0.166), top = head + S * 0.034, tw = (W - 2 * S * 0.048 - S * 0.017) / 2, th = S * 0.185;
        var h = T(window.RW.tr("Reminders"), b.inset + b.button * 1.22, m * 0.15, ts, { w: 700, c: "#000" }) + clockHTML();
        tiles.slice(0, 4).forEach(function (t, i) {
          var x = S * 0.048 + (i % 2) * (tw + S * 0.017), y = top + Math.floor(i / 2) * (th + S * 0.015), cs = S * 0.058, ns = S * 0.042;
          h += '<div class="rm-tile" data-act="open" data-open="' + esc(t[4]) + '" style="' + boxCSS(x, y, tw, th) + ';border-radius:' + px(S * 0.03) + ';' + grad(t[3]) + '">' +
            '<div class="rm-tic" style="left:' + px(S * 0.042) + ';top:' + px(S * 0.03) + '">' + RW.icon(t[1], RW.n(S * 0.05)) + '</div>' +
            T(String(t[2]), tw - S * 0.042, S * 0.026 + 0.952 * cs, cs, { a: "r", w: 700, c: "#fff" }) +
            T(esc(t[0]), S * 0.042, th - S * 0.03 - 0.241 * ns, ns, { w: 600, c: "#fff", cls: "ell rm-tname", attrs: ' data-w="1"' }) + '</div>';
        });
        var rowsTop = top + Math.ceil(Math.min(4, tiles.length) / 2) * (th + S * 0.015) - S * 0.015 + S * 0.0375, y = rowsTop, dd = S * 0.067;
        lists.slice(2).forEach(function (l, i) {
          var rh = S * 0.145, cy = y + rh / 2, hue = HUES[(i + 2) % HUES.length];
          h += '<div class="rm-lrow" data-act="open" data-open="list:' + esc(l.id) + '" style="' + boxCSS(0, y, W, rh) + '">' +
            '<div class="rm-disc" style="' + boxCSS(S * 0.075, rh / 2 - dd / 2, dd, dd) + ';background:' + hue + '">' + RW.icon(glyph(l.name), RW.n(S * 0.036)) + '</div>' +
            T(esc(l.name), S * 0.075 + dd + S * 0.024, rh / 2 + 0.352 * S * 0.04, S * 0.04, { c: "#000" }) +
            T(String((R.items[l.id] || []).length), W - S * 0.09, rh / 2 + 0.352 * S * 0.036, S * 0.036, { a: "r", c: "rgb(179,179,179)" }) + '</div>';
          y += rh;
        });
        var ah = S * 0.147;
        h += '<div class="rm-lrow" data-act="addlist" style="' + boxCSS(S * 0.068, y, S * 0.067 + S * 0.024 + RW.tw(window.RW.tr("Add List"), S * 0.038, 400) + 10, ah) + '">' +
          '<div class="rm-disc" style="' + boxCSS(0, ah / 2 - dd / 2, dd, dd) + ';background:' + BLUE + '">' + RW.icon("plus", RW.n(S * 0.036)) + '</div>' +
          T(window.RW.tr("Add List"), dd + S * 0.024, ah / 2 + 0.352 * S * 0.038, S * 0.038, { c: BLUE }) + '</div>';
        if (!lists.length) h += T(window.RW.tr("No to-do lists in Home Assistant yet."), S * 0.068, y + ah + 40, 26, { c: "rgb(140,140,140)" });
        c.style.height = px(y + ah + 80);
        c.innerHTML = h;
        var nm = c.querySelectorAll(".rm-tname"); for (var i = 0; i < nm.length; i++) nm[i].style.width = px(tw - S * 0.084);
        var x = RW.glassCircle("xmark", b.button, "white", function () { layer.close(); }, "close"); x.classList.add("ck-x"); RW.box(x, b.inset, b.inset); c.appendChild(x);
      }
      build();
      el.addEventListener("click", function (e) {
        var a = act(e); if (!a || RW.ckSuppressed()) return;
        var k = a.getAttribute("data-act");
        if (k === "open") { var o = a.getAttribute("data-open"); opened = o; render(); }
        if (k === "addlist") note();
      });
      return { refresh: build };
    }

    /* ---------- one list: the round chevron, its name, a plus, then the reminders ---------- */
    function listPage(el) {
      var name, ids, cw = RW.tw(RW.clock(new Date()), b.time, 600), plusX = W - b.trailing - cw - 14 - b.button;
      var sc = RW.el("div", "wp-body ck-scroll rm-lscroll"); sc.style.top = px(b.inset + b.button); sc.style.height = px(H - b.inset - b.button); el.appendChild(sc);
      var list = RW.el("div", "rm-list"); list.style.padding = px(20) + " " + px(W * 0.06) + " " + px(60); sc.appendChild(list);
      var hd = RW.el("div", "ck-head"); el.appendChild(hd);
      var back = RW.glassCircle("chevron.left", b.button, "white", function () { opened = null; render(); }, "close"); back.classList.add("ck-x"); RW.box(back, b.inset, b.inset); el.appendChild(back);
      var plus = RW.glassCircle("plus", b.button, "white", function () { openEditor(defaultList()); }, "rm-plus"); plus.classList.add("ck-x"); RW.box(plus, plusX, b.inset); el.appendChild(plus);
      function items() {
        if (opened === "scheduled") { name = window.RW.tr("Scheduled"); return R.scheduled(); }
        if (opened === "all") { name = window.RW.tr("My Tasks"); return R.all(); }
        var l = listById(opened.slice(5)); name = l ? l.name : window.RW.tr("List"); return R.items[opened.slice(5)] || [];
      }
      function build() {
        var its = items(), tx = b.inset + b.button * 1.22;
        hd.innerHTML = '<div class="ck-t ell" style="left:' + px(tx) + ';top:' + px(m * 0.15 - 0.952 * ts) + ';width:' + px(Math.max(100, plusX - tx - 20)) + ';font-size:' + px(ts) + ';font-weight:700;color:#000">' + esc(name) + '</div>' + clockHTML();
        ids = its;
        list.innerHTML = its.length ? its.map(function (r, i) {
          return '<div class="rm-row" data-i="' + i + '" style="height:' + px(124) + '"><div class="rm-cc" style="width:' + px(68) + '"><span class="rm-circ" data-act="done" data-i="' + i + '" style="color:' + circleColor(r, opened) + '">' + RW.icon("circle", RW.n(46)) + '</span></div>' +
            '<div class="rm-tc"><div class="ell" style="font-size:' + px(40) + ';color:#000;line-height:1.2">' + esc(r.title) + '</div>' + (r.due ? '<div style="font-size:' + px(26) + ';color:' + (dueOverdue(r) ? "rgb(235,97,97)" : "rgb(89,89,89)") + ';font-weight:' + (dueOverdue(r) ? 600 : 400) + ';margin-top:' + px(4) + '">' + esc(dueText(r)) + '</div>' : "") + '</div></div>';
        }).join("") : '<div class="rm-done"><div class="rm-doneg">' + RW.icon("rw.check", RW.n(120)) + '</div><div style="font-size:' + px(38) + ';font-weight:600;color:rgb(115,115,115)">' + window.RW.tr("All done") + '</div></div>';
        // Apple's row at the foot of every list, empty or not: a plus in the list's colour and "New Reminder"
        var pc = opened === "scheduled" || opened === "all" ? listColor(opened) : listColor(opened.slice(5));
        list.innerHTML += '<div class="rm-newrow" data-act="new" style="height:' + px(110) + '"><div class="rm-cc" style="width:' + px(68) + '"><span class="rm-circ" style="color:' + pc + '">' + RW.icon("plus", RW.n(40)) + '</span></div>' +
          '<div class="rm-tc"><div style="font-size:' + px(38) + ';color:' + BLUE + ';line-height:110px">' + window.RW.tr("New Reminder") + '</div></div></div>';
      }
      build();
      el.addEventListener("click", function (e) {
        var a = act(e); if (!a || RW.ckSuppressed()) return;
        if (a.getAttribute("data-act") === "new") { openEditor(defaultList()); return; }
        if (a.getAttribute("data-act") === "done") {
          var r = ids[+a.getAttribute("data-i")]; if (!r || a.ckDone) return;
          a.ckDone = true;
          // the circle fills with its list's colour and the check draws, then the row goes
          var c = circleColor(r, opened);
          a.innerHTML = '<span class="rm-fill" style="background:' + c + '">' + RW.icon("rw.check", RW.n(30)) + '</span>';
          var row = a.closest(".rm-row");
          if (row) row.className += " rm-out";
          setTimeout(function () { R.complete(r); }, 420);
        }
      });
      return {
        refresh: build,
        down: function (p, target) {
          var row = target && target.closest ? target.closest(".rm-row") : null; if (!row) return null;
          var r = ids[+row.getAttribute("data-i")]; if (!r) return null;
          return RW.ckHold(p, function () { var rc = RW.rectOf(row); RW.ckMenu(root, rc.x + rc.w * 0.25, rc.y + rc.h * 0.6, [
            { label: window.RW.tr("Edit"), fn: function () { openEditor(r.list, r.title, !!r.due, r); } },
            { label: window.RW.tr("Delete"), red: true, fn: function () { R.remove(r); } }
          ], true); });
        }
      };
    }
    function defaultList() { var l = R.lists(); if (opened && opened.indexOf("list:") === 0) return opened.slice(5); return l.length ? l[0].id : null; }
    function act(e) { var t = e.target; return t && t.closest ? t.closest("[data-act]") : null; }

    /* ---------- "New lists come from Home Assistant" ---------- */
    function note() {
      var wrap = RW.el("div", "ck-modal"), dim = RW.el("div", "ck-dim"), card = RW.el("div", "rm-note"), cw = Math.min(W - 80, 600);
      card.style.cssText = boxCSS((W - cw) / 2, H * 0.3, cw, 280) + ";border-radius:" + px(34);
      // Home Assistant makes new to-do lists itself (Local To-do), not over the websocket: the button opens its own setup in a new tab
      // only an http(s) Home Assistant address becomes a link (its base can come from Home Assistant's own config)
      var base = RW.Music && RW.Music.haBase ? String(RW.Music.haBase()) : "", setup = /^https?:\/\/[^\s"'<>]+$/i.test(base) ? base + "/_my_redirect/config_flow_start?domain=local_todo" : "";
      card.innerHTML = '<div style="font-size:' + px(32) + ';font-weight:600;padding:' + px(40) + ' ' + px(40) + window.RW.tr(' 0">New List</div><div style="font-size:') + px(26) + ';color:rgb(90,90,90);padding:' + px(14) + ' ' + px(40) + window.RW.tr(';line-height:1.35">Home Assistant makes the list. Name it there, and it shows here.</div>') +
        '<div style="position:absolute;left:0;right:0;bottom:0;height:' + px(84) + ';border-top:1px solid rgba(0,0,0,.1);white-space:nowrap">' +
        '<div data-act="ok" style="display:inline-block;width:40%;height:100%;line-height:' + px(84) + ';text-align:center;font-size:' + px(30) + ';color:' + BLUE + window.RW.tr(';border-right:1px solid rgba(0,0,0,.1);box-sizing:border-box">Not Now</div>') +
        (setup ? '<a data-act="ok" id="rm-addlist-ha" href="' + RW.esc(setup) + '" target="_blank" rel="noopener noreferrer" style="' : '<a data-act="ok" style="') + 'display:inline-block;width:60%;height:100%;line-height:' + px(84) + ';text-align:center;font-size:' + px(30) + ';font-weight:600;color:' + BLUE + window.RW.tr(';text-decoration:none">Open Home Assistant</a></div>');
      wrap.appendChild(dim); wrap.appendChild(card); inner.appendChild(wrap);
      void wrap.offsetWidth; wrap.classList.add("in");   // the dim fades and the card rises, like the other sheets
      layer.ckModal = { down: function () { return null; } };
      wrap.addEventListener("click", function (e) {
        e.stopPropagation(); if (e.target === dim || act(e)) {
          wrap.classList.remove("in"); layer.ckModal = null;
          setTimeout(function () { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); }, 280);
        }
      });
    }

    /* ---------- ReminderEditor: Cancel / New Reminder / Add, Title, Remind me, List, and the date wheel; also edits ---------- */
    function openEditor(listId, title, hasDue, item) {
      var d0 = new Date(Date.now() + 3600e3);
      var draft = { title: title || "", hasDue: !!hasDue, list: listId, day: 0, hour: d0.getHours(), minute: d0.getMinutes() };
      if (item && item.due) {
        draft.hasDue = true; draft.day = 0; draft.hour = item.due.getHours(); draft.minute = item.due.getMinutes();
        var t0 = new Date(); t0.setHours(0, 0, 0, 0);
        var dd = new Date(item.due); dd.setHours(0, 0, 0, 0);
        draft.day = Math.max(0, Math.round((dd - t0) / 864e5));
      } else if (d0.getDate() !== new Date().getDate()) draft.day = 1;
      var ed = RW.el("div", "rm-editor"); ed.style.cssText = boxCSS(0, 0, W, RW.H); inner.appendChild(ed);
      // the editor is sized from the height (H * 0.04 …); upright that height is 1194 on a narrow page, and the header ran into itself
      var H = Math.min(RW.H, 1024);
      editor = { el: ed, draft: draft, wheels: [] };
      var hdY = H * 0.06, top = hdY + H * 0.045 * 1.193 + H * 0.025, x0 = H * 0.06, lw = RW.portrait ? W - 2 * H * 0.06 : W * 0.4;
      var twelve = !RW.use24Hour();
      function due() { var t = new Date(); t.setHours(0, 0, 0, 0); return new Date(t.getTime() + draft.day * 864e5 + (draft.hour * 60 + draft.minute) * 60000); }
      editor.due = due;
      function draw() {
        var inp = ed.querySelector("input"); if (inp) draft.title = inp.value;
        var ok = !!draft.title.trim() && !!draft.list, lists = R.lists().slice(0, 4), h = "", y = top;
        h += '<div class="rm-hbtn" data-act="cancel" style="left:' + px(x0) + ';top:' + px(hdY) + ';font-size:' + px(H * 0.04) + ';color:' + BLUE + window.RW.tr('">Cancel</div>');
        h += T(item ? window.RW.tr("Edit Reminder") : window.RW.tr("New Reminder"), W / 2, hdY + 0.952 * H * 0.045, H * 0.045, { a: "c", w: 600, c: "#000" });
        h += '<div class="rm-hbtn rm-add" data-act="add" style="right:' + px(x0) + ';top:' + px(hdY) + ';font-size:' + px(H * 0.04) + ';font-weight:600;color:' + (ok ? BLUE : "rgb(179,179,179)") + '">' + (item ? window.RW.tr("Save") : window.RW.tr("Add")) + '</div>';
        h += window.RW.tr('<input class="rm-in" type="text" placeholder="Title" autocomplete="off" style="') + boxCSS(x0, y, lw, H * 0.1) + ';border-radius:' + px(H * 0.03) + ';font-size:' + px(H * 0.045) + ';padding:0 ' + px(H * 0.03) + '">';
        y += H * 0.1 + H * 0.03;
        h += '<div class="rm-field" data-act="due" style="' + boxCSS(x0, y, lw, H * 0.09) + ';border-radius:' + px(H * 0.03) + '">' + T(window.RW.tr("Remind me"), H * 0.03, H * 0.045 + 0.352 * H * 0.04, H * 0.04, { c: "#000" }) +
          '<div class="ck-sw' + (draft.hasDue ? " on" : "") + '" style="' + boxCSS(lw - H * 0.03 - 51, H * 0.045 - 15.5, 51, 31) + ';border-radius:' + px(15.5) + '"><i style="' + boxCSS(draft.hasDue ? 22 : 2, 2, 27, 27) + ';border-radius:' + px(13.5) + '"></i></div></div>';
        y += H * 0.09 + H * 0.03;
        h += T(window.RW.tr("List"), x0, y + 0.952 * H * 0.03, H * 0.03, { w: 500, c: "rgb(128,128,128)" });
        y += H * 0.03 * 1.193 + H * 0.012;
        var cx = x0;
        lists.forEach(function (l) {
          var on = l.id === draft.list, fs = H * 0.032, w = Math.min(RW.tw(l.name, fs, 500) + 2 * H * 0.025 + 4, lw / 2);
          h += '<div class="rm-chip ell' + (on ? " on" : "") + '" data-act="list" data-id="' + esc(l.id) + '" style="' + boxCSS(cx, y, w, H * 0.07) + ';border-radius:' + px(H * 0.035) + ';font-size:' + px(fs) + ';line-height:' + px(H * 0.07) + ';padding:0 ' + px(H * 0.025) + '">' + esc(l.name) + '</div>';
          cx += w + H * 0.015;
        });
        if (!lists.length) h += T(window.RW.tr("No to-do lists in Home Assistant"), x0, y + 0.952 * 26, 26, { c: "rgb(140,140,140)" });
        y += H * 0.07;
        ed.innerHTML = h;
        var ni = ed.querySelector("input"); ni.value = draft.title;
        ni.addEventListener("input", function () { draft.title = ni.value; var a = ed.querySelector(".rm-add"); if (a) a.style.color = draft.title.trim() && draft.list ? BLUE : "rgb(179,179,179)"; });
        editor.wheels = [];
        if (draft.hasDue) {
          var wx = RW.portrait ? x0 : x0 + lw + H * 0.05, wy = RW.portrait ? y + H * 0.03 : top, ww = Math.min((RW.portrait ? W : W * 0.5) - H * 0.12, H * 0.95), wh = 324, cy = wy + wh / 2;
          var band = RW.el("div", "rm-band"); band.style.cssText = boxCSS(wx, cy - 24, ww, 48) + ";border-radius:" + px(12); ed.appendChild(band);
          var days = [], hours = [], mins = [], i, t0 = new Date(); t0.setHours(0, 0, 0, 0);
          for (i = 0; i < 60; i++) { var dd = new Date(t0.getTime() + i * 864e5 + 3600e3 * 12); days.push(i === 0 ? window.RW.tr("Today") : RW.DAYS[dd.getDay()].slice(0, 3) + " " + RW.MONTHS[dd.getMonth()].slice(0, 3) + " " + dd.getDate()); }
          for (i = 0; i < (twelve ? 12 : 24); i++) hours.push(twelve ? String(i === 0 ? 12 : i) : RW.pad2(i));
          for (i = 0; i < 60; i++) mins.push(RW.pad2(i));
          var W8 = RW.ckWheel, cfg = function (items, index, x, w, wraps, fn) { return { items: items, index: index, x: wx + x, cy: cy, pitch: 46, big: 30, small: 27, rows: 3, wraps: wraps, light: true, w: w, h: wh, onChange: fn }; };
          editor.wheels.push(new W8(ed, cfg(days, draft.day, ww * 0.27, ww * 0.44, false, function (v) { draft.day = v; })));
          editor.wheels.push(new W8(ed, cfg(hours, twelve ? draft.hour % 12 : draft.hour, ww * (twelve ? 0.58 : 0.64), ww * 0.14, true, function (v) { draft.hour = twelve ? Math.floor(draft.hour / 12) * 12 + v : v; })));
          editor.wheels.push(new W8(ed, cfg(mins, draft.minute, ww * (twelve ? 0.73 : 0.82), ww * 0.14, true, function (v) { draft.minute = v; })));
          if (twelve) editor.wheels.push(new W8(ed, cfg(["AM", "PM"], Math.floor(draft.hour / 12), ww * 0.88, ww * 0.14, false, function (v) { draft.hour = draft.hour % 12 + 12 * v; })));
        }
      }
      draw();
      ed.addEventListener("click", function (e) {
        e.stopPropagation();
        var a = act(e); if (!a) return;
        var k = a.getAttribute("data-act");
        if (k === "cancel") closeEditor();
        if (k === "due") { draft.hasDue = !draft.hasDue; draw(); }
        if (k === "list") { draft.list = a.getAttribute("data-id"); draw(); }
        if (k === "add") {
          draft.title = ed.querySelector("input").value; if (!draft.title.trim() || !draft.list) return;
          if (item) R.update(item, draft.title, draft.hasDue ? due() : null);
          else R.add(draft.list, draft.title, draft.hasDue ? due() : null);
          closeEditor();
        }
      });
      editor.redraw = draw;
      layer.ckModal = { down: function (p, target) { var w = RW.ckWheelAt(target); return w ? w.track(p) : null; } };
      // rises from the foot like a sheet, with its dim
      var dim = RW.el("div", "ck-dim"); dim.style.opacity = 0; ed.parentNode.insertBefore(dim, ed);
      ed.style.opacity = 0; ed.style.webkitTransform = ed.style.transform = "translate3d(0," + px(RW.H) + ",0)";
      void ed.offsetWidth; ed.classList.add("anim");
      ed.style.opacity = 1; ed.style.webkitTransform = ed.style.transform = "translate3d(0,0,0)";
      dim.style.opacity = "";
      editor.dim = dim;
    }
    function closeEditor() {
      if (!editor) return; var ed = editor.el, inp = ed.querySelector("input"); if (inp) inp.blur();
      var dim = editor.dim;
      editor = null; layer.ckModal = null; ed.style.opacity = 0;
      ed.style.webkitTransform = ed.style.transform = "translate3d(0," + px(RW.H) + ",0)";
      if (dim) dim.style.opacity = 0;
      setTimeout(function () { if (ed.parentNode) ed.parentNode.removeChild(ed); if (dim && dim.parentNode) dim.parentNode.removeChild(dim); }, 360);
    }

    render();
    var off = R.on(function () { if (view && view.refresh) view.refresh(); });
    layer.down = function (p, target) {
      if (layer.ckModal) return layer.ckModal.down ? layer.ckModal.down(p, target) : null;
      var e = RW.ckEdge(layer, p); if (e) return e;
      return view && view.down ? view.down(p, target) : null;
    };
    layer.update = function (what) { if (what === "all" && view && view.refresh) view.refresh(); };
    layer.didClose = function () { off(); };
    layer.rm = { open: function (o) { opened = o; render(); }, newReminder: function (t, due) { openEditor(defaultList(), t, due); }, editor: function () { return editor; } };
  }
  App.screens.reminders = [remindersPage, "#fff", false];
  RW.registerApp("reminders", { screen: "reminders" });

  /* ================= the Home Screen widget (RemindersWidget) ================= */
  var widget = { title: window.RW.tr("Reminders"), symbol: "checklist", open: "reminders", draw: function (el) {
    R.ensure();
    // no to-do lists at all: "No Lists", not "0 / All done", which reads as every task finished (sparse-homes U4b)
    var noLists = !R.lists().length;
    var all = R.all(), h = '<div class="hs-w white" style="padding:' + px(24) + '"><div class="rm-wh" style="height:' + px(34) + ';font-size:' + px(24) + '"><span style="color:' + ORANGE + '">' + RW.icon("checklist", RW.n(26)) + '</span><b style="margin-left:' + px(10) + window.RW.tr('">Reminders</b><b class="rm-wc">') + (noLists ? "" : all.length) + '</b></div>';
    all.slice(0, 4).forEach(function (r, i) {
      h += '<div class="rm-wrow" style="margin-top:' + px(12) + ';height:' + px(34) + ';font-size:' + px(24) + '"><span class="rm-wcirc" data-rw="' + i + '" style="color:' + ORANGE + '">' + RW.icon("circle", RW.n(28)) + '</span><span class="rm-wt ell" style="left:' + px(40) + '">' + esc(r.title) + '</span></div>';
    });
    if (noLists) h += '<div style="margin-top:' + px(12) + ';font-size:' + px(26) + window.RW.tr(';font-weight:600">No Lists</div><div style="margin-top:') + px(6) + ';font-size:' + px(22) + window.RW.tr(';line-height:1.25;color:#8e8e93">Add a to-do list in Home Assistant, for example Local To-do.</div>');
    else if (!all.length) h += '<div style="margin-top:' + px(12) + ';font-size:' + px(24) + window.RW.tr(';color:#8e8e93">All done</div>');
    el.innerHTML = h + '</div>';
    el.ckItems = all.slice(0, 4);
    if (!el.ckBound && !(el.closest && el.closest(".hs-add-w"))) {
      el.ckBound = true;
      el.addEventListener("click", function (e) {
        var c = e.target.closest ? e.target.closest("[data-rw]") : null;
        if (!c || (RW.HomeScreen && RW.HomeScreen.editing)) return;
        e.stopPropagation();
        var r = el.ckItems[+c.getAttribute("data-rw")]; if (!r) return;
        c.innerHTML = RW.icon("rw.check", RW.n(28)); setTimeout(function () { R.complete(r); }, 300);
      });
    }
  } };
  RW.registerWidget("reminders", widget);
  R.on(function () { var ws = document.querySelectorAll('.hs-body [data-widget="reminders"]'); for (var i = 0; i < ws.length; i++) { try { widget.draw(ws[i]); } catch (e) {} } });

  /* ================= flags: ?reminders=1 | scheduled | all | <todo entity>   &newreminder=1 ================= */
  RW.harnessHooks = RW.harnessHooks || [];
  RW.harnessHooks.push({ when: function (p) { return !!p.reminders; }, run: function (p) {
    App.openScreen("reminders", null);
    var l = App.layers[App.layers.length - 1];
    if (!l || !l.rm) return;
    if (p.reminders !== "1") l.rm.open(p.reminders === "scheduled" || p.reminders === "all" ? p.reminders : "list:" + p.reminders);
    if (p.newreminder) setTimeout(function () { l.rm.newReminder(window.RW.tr("Pick up dry cleaning"), true); }, 600);
  } });
})();
