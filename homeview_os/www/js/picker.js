/* HomeMode Web: Change… (HomeModularFace.swift pickerPanel, AppModel catalog): beside the tile, search, Recent, the categories,
   inside one sections by room; group / rotating / clock / scene / room second steps; Suggested layouts as thumbnails. */
(function () {
  "use strict";
  var RW = window.RW, Home = RW.Home, G = RW.Grid, px = RW.px;

  var CATS = [
    ["suggested", window.RW.tr("Suggested"), "sparkles"], ["home", window.RW.tr("Home"), "house.fill"], ["lights", window.RW.tr("Lights"), "lightbulb.2.fill"], ["climate", window.RW.tr("Climate"), "thermometer.medium"], ["scenes", window.RW.tr("Scenes"), "house.fill"],
    ["rooms", window.RW.tr("Rooms & Groups"), "square.split.bottomrightquarter"], ["security", window.RW.tr("Security"), "lock.shield.fill"], ["media", window.RW.tr("Media"), "play.rectangle.fill"],
    ["clock", window.RW.tr("Clock"), "clock.fill"], ["info", window.RW.tr("Weather & Calendar"), "cloud.sun.fill"], ["ha", "Home Assistant", "square.grid.3x3.topleft.filled"], ["other", window.RW.tr("Photos & Other"), "photo.on.rectangle.angled"]
  ];
  var KIND_CAT = { haHousehold: "info", thermostat: "climate", music: "media", clock: "clock", dial: "clock", date: "clock", weather: "info", upNext: "info", sun: "info", month: "info", agenda: "info",
    photo: "other", rotate: "other", haCamera: "security", homeApp: "rooms", scene: "scenes", group: "rooms", room: "rooms",
    haSensor: "ha", haClimate: "ha", haEnergy: "ha", haOpenings: "ha", haSecurity: "ha", haMedia: "ha", haPeople: "ha", haForecast: "ha", haTodo: "ha", haBatteries: "ha", haSunAir: "ha" };
  var TITLE = { haHousehold: "Household", thermostat: window.RW.tr("Thermostat"), clock: window.RW.tr("Clock"), homeApp: window.RW.tr("Home"), scene: window.RW.tr("Scene"), accessory: window.RW.tr("Accessory"), group: window.RW.tr("Group"), room: window.RW.tr("Room"), photo: window.RW.tr("Photo"), weather: window.RW.tr("Weather"),
    upNext: window.RW.tr("Up Next"), rotate: window.RW.tr("Rotating"), haCamera: window.RW.tr("Camera"), haSensor: window.RW.tr("Sensor"), haClimate: window.RW.tr("Climate"), haEnergy: window.RW.tr("Energy"), haOpenings: window.RW.tr("Doors & Windows"), haSecurity: window.RW.tr("Security"),
    haMedia: window.RW.tr("Media"), haPeople: window.RW.tr("People"), haForecast: window.RW.tr("Forecast"), haTodo: window.RW.tr("To-Do"), haBatteries: window.RW.tr("Batteries"), haSunAir: window.RW.tr("Sun & Air"), date: window.RW.tr("Date"), dial: window.RW.tr("Clock"), month: window.RW.tr("Month"), agenda: window.RW.tr("Agenda"), music: "Music", sun: window.RW.tr("Sunrise & Sunset") };
  var GLYPH = { haHousehold: "calendar", date: "calendar", dial: "clock", month: "calendar", agenda: "calendar", upNext: "calendar.badge.clock", weather: "cloud.sun.fill", music: "hifispeaker.fill", scene: "house.fill",
    accessory: "lightbulb.fill", sun: "sun.horizon.fill", photo: "photo.fill", thermostat: "thermometer.medium", clock: "clock.fill", group: "lightbulb.2.fill",
    room: "square.split.bottomrightquarter", homeApp: "house.fill", rotate: "square.stack.3d.up.fill", haCamera: "video.fill",
    haSensor: "gauge.with.dots.needle.50percent", haClimate: "thermometer.medium", haEnergy: "bolt.fill", haOpenings: "door.left.hand.closed", haSecurity: "lock.shield.fill",
    haMedia: "play.circle.fill", haPeople: "person.2.fill", haForecast: "cloud.sun.fill", haTodo: "checklist", haBatteries: "battery.25percent", haSunAir: "sun.horizon.fill" };
  /** AppModel.clockStyles: nil = Apple's Home Modular disc; medium and large tiles draw the whole face of the style. */
  var CLOCK_STYLES = [[null, window.RW.tr("Home"), "clock"], ["embossed", window.RW.tr("Embossed"), "circle.circle"], ["ring", window.RW.tr("Numeral Ring"), "clock.circle"], ["numerals", window.RW.tr("Big Numerals"), "textformat.123"], ["flow", window.RW.tr("Flow"), "wind"], ["digital", window.RW.tr("Digital"), "clock.badge"]];
  function clockStyleName(p) { for (var i = 0; i < CLOCK_STYLES.length; i++) if (CLOCK_STYLES[i][0] === (p || null)) return CLOCK_STYLES[i][1]; return window.RW.tr("Home"); }
  function accCat(a) {
    switch (a.kind) { case "light": return "lights"; case "thermostat": case "fan": return "climate"; case "lock": case "garage": case "camera": case "doorbell": return "security"; case "media": return "media"; default: return "other"; }
  }
  function kindEntry(k) { return { kind: k, param: k === "rotate" ? G.rotateParam(30, [["weather"], ["upNext"]]) : null, title: TITLE[k] || k, glyph: GLYPH[k] || "square" }; }
  function byRoom(list) {
    var rooms = {}; list.forEach(function (a) { (rooms[a.room] = rooms[a.room] || []).push(a); });
    return Object.keys(rooms).sort().map(function (r) {
      return { title: r.toUpperCase(), entries: rooms[r].sort(function (a, b) { return a.name < b.name ? -1 : 1; }).map(function (a) { return { kind: "accessory", param: a.id, title: RW.TileText.shortName(a.name, a.room) || a.name, glyph: RW.symbol(a), detail: a.statusText || (a.isOn ? window.RW.tr("On") : window.RW.tr("Off")) }; }) };
    });
  }
  function catalog(cat, kinds) {
    var accs = kinds.indexOf("accessory") >= 0 ? Home.accessories.filter(function (a) { return RW.controllable(a) && (cat === "home" || accCat(a) === cat); }) : [];
    var plain = kinds.filter(function (k) { return KIND_CAT[k] === cat && ["scene", "group", "room", "haCamera"].indexOf(k) < 0; });
    var out = [];
    if (cat === "info" && kinds.indexOf("haHousehold") >= 0 && RW.Household) out.push({title:"HOUSEHOLD", entries:RW.Household.cards().map(function(c){return {kind:"haHousehold",param:c.id,title:c.title,glyph:"calendar"};})});
    if (cat === "clock" && kinds.indexOf("clock") >= 0) {
      out.push({ title: window.RW.tr("CLOCK STYLES"), entries: CLOCK_STYLES.map(function (x) { return { kind: "clock", param: x[0], title: x[1], glyph: x[2] }; }) });
      var rest = plain.filter(function (k) { return k !== "clock"; }).map(kindEntry); if (rest.length) out.push({ title: null, entries: rest });
    } else if (cat === "scenes" && kinds.indexOf("scene") >= 0) {
      out.push({ title: null, entries: Home.scenes.map(function (s) { return { kind: "scene", param: s.id, title: s.name, glyph: s.symbol }; }) });
    } else if (cat === "rooms") {
      var top = [];
      if (kinds.indexOf("homeApp") >= 0) top.push({ kind: "homeApp", param: null, title: window.RW.tr("Home"), glyph: "house.fill", detail: "Lights on, rooms; opens Home" });
      if (kinds.indexOf("group") >= 0) top.push({ kind: "group", param: null, title: window.RW.tr("New Group…"), glyph: "lightbulb.2.fill", detail: window.RW.tr("Pick accessories"), more: true });
      if (top.length) out.push({ title: null, entries: top });
      if (kinds.indexOf("room") >= 0) out.push({ title: "ROOMS", entries: rooms().map(function (r) { return { kind: "room", param: r.room, title: r.room, glyph: "square.split.bottomrightquarter", detail: r.items.length + " accessories" }; }) });
    } else if (cat === "climate" && kinds.indexOf("thermostat") >= 0 && RW.heroChoices) {
      out.push({ title: "TEMPERATURE", entries: RW.heroChoices().map(function (x) { return { kind: "thermostat", param: x.param, title: x.param ? x.title : (RW.heroTitle ? RW.heroTitle() : window.RW.tr("Thermostat")), glyph: "thermometer.medium", detail: x.param ? x.detail : window.RW.tr("Automatic") }; }) });
      var restC = plain.filter(function (k) { return k !== "thermostat"; }).map(kindEntry); if (restC.length) out.push({ title: null, entries: restC });
    } else if (plain.length) out.push({ title: null, entries: plain.map(kindEntry) });
    // Home Assistant tiles: each kind (its automatic pick), then the entities a kind can show, by kind
    if (cat === "ha") {
      var haK = kinds.filter(function (k) { return KIND_CAT[k] === "ha"; }), ent = function (kind, prefix, test, detail) {
        var l = []; for (var k in Home.states) if (k.indexOf(prefix) === 0 && (!test || test(Home.states[k]))) l.push(k);
        return l.sort().map(function (k) { var a = Home.states[k].attributes || {}; return { kind: kind, param: k, title: a.friendly_name || k, glyph: GLYPH[kind], detail: detail ? detail(Home.states[k]) : null }; });
      };
      out = [{ title: null, entries: haK.map(kindEntry) }];
      if (haK.indexOf("haSensor") >= 0) out.push({ title: "SENSORS", entries: ent("haSensor", "", function (x) { return /^(sensor|input_text|input_datetime|text|date)\./.test(x.entity_id); }, function (x) { return x.state + (x.attributes.unit_of_measurement ? " " + x.attributes.unit_of_measurement : ""); }) });
      if (haK.indexOf("haClimate") >= 0) out.push({ title: "CLIMATE", entries: [{ kind: "haClimate", param: "all", title: window.RW.tr("All Thermostats"), glyph: GLYPH.haClimate }].concat(ent("haClimate", "climate.")) });
      if (haK.indexOf("haMedia") >= 0) out.push({ title: "MEDIA", entries: ent("haMedia", "media_player.") });
      if (haK.indexOf("haTodo") >= 0) out.push({ title: "LISTS", entries: ent("haTodo", "todo.") });
      return out.filter(function (s2) { return s2.entries.length; });
    }
    // a camera tile per camera (DashSources haCamera: the picture, wide by default)
    if (cat === "security" && kinds.indexOf("haCamera") >= 0 && (Home.cameras || []).length) out.unshift({ title: RW.tr("CAMERAS"), entries: Home.cameras.map(function (cm) { return { kind: "haCamera", param: cm.id, title: cm.name, glyph: "video.fill" }; }) });
    out = out.concat(byRoom(accs));
    return out.filter(function (s) { return s.entries.length; });
  }
  function rooms() {
    var m = {}; Home.accessories.filter(RW.controllable).forEach(function (a) { (m[a.room] = m[a.room] || []).push(a); });
    return Home.rooms.filter(function (r) { return m[r]; }).map(function (r) { return { room: r, items: m[r] }; });
  }
  function search(q, kinds) {
    var words = q.toLowerCase().split(" ").filter(Boolean), seen = {}, out = [];
    CATS.forEach(function (c) {
      if (c[0] === "suggested") return;
      catalog(c[0], kinds).forEach(function (sec) {
        sec.entries.forEach(function (e) {
          var id = e.kind + "|" + (e.param || ""); if (seen[id]) return;
          var hay = [e.title, e.detail || "", sec.title || "", c[1], TITLE[e.kind] || ""].join(" ").toLowerCase();
          if (words.every(function (w) { return hay.indexOf(w) >= 0; })) { seen[id] = 1; out.push(e); }
        });
      });
    });
    return out;
  }
  function recents(kinds) {
    var all = []; CATS.forEach(function (c) { if (c[0] !== "suggested") catalog(c[0], kinds).forEach(function (s) { all = all.concat(s.entries); }); });
    return RW.load("recents", []).map(function (r) { return all.filter(function (e) { return e.kind + "|" + (e.param || "") === r; })[0]; }).filter(Boolean).slice(0, 6);
  }
  function noteRecent(e) { var id = e.kind + "|" + (e.param || ""), l = RW.load("recents", []).filter(function (x) { return x !== id; }); l.unshift(id); RW.save("recents", l.slice(0, 8)); }

  /** Where Change… goes (owner: "sometimes it covers up the icon itself, and then I can't get out of it"): a panel that never
      covers the selected tile, the size bar (with its Change… button) or the bottom bar (Done), as tall as the room allows (up to
      760 pt) and never squeezed (WEB2: landscape had left it 29% H, 2 of 9 categories): any free spot on the face, covering
      neighbouring tiles if need be, the tallest first, then the widest, then the nearest to the tile. */
  function frame(face, r, b) {
    var W = RW.W, H = RW.H, m = 14, edge = 16, bb = face.bottomBarRect ? face.bottomBarRect() : { x: 0, y: H - 46, w: W, h: 46 };
    var no = [{ x: r.x, y: r.y, w: r.w, h: r.h }, bb]; if (b) no.push(b);
    function clear(x, y, w, h) {
      for (var i = 0; i < no.length; i++) { var k = no[i]; if (x < k.x + k.w + m && k.x - m < x + w && y < k.y + k.h + m && k.y - m < y + h) return false; }
      return true;
    }
    var cx = r.x + r.w / 2, cy = r.y + r.h / 2, best = null, ws = [460, 420, 380, 340, 300, 260, 240], hs = [], h, x, y, i, j;
    for (h = Math.min(760, H - 2 * edge); h >= 240; h -= 40) hs.push(h);
    for (i = 0; i < hs.length && !best; i++) {          // the tallest height that fits anywhere wins
      for (j = 0; j < ws.length; j++) {
        var w = ws[j];
        for (y = edge; y + hs[i] <= H - edge; y += 24) for (x = edge; x + w <= W - edge; x += 24) {
          if (!clear(x, y, w, hs[i])) continue;
          var d = Math.abs(x + w / 2 - cx) + Math.abs(y + hs[i] / 2 - cy) * 0.5, sc = w * 2 - d;
          if (!best || sc > best.sc) best = { x: x, y: y, w: w, h: hs[i], sc: sc };
        }
        if (best) break;                                // the widest width at that height
      }
    }
    return best ? { x: best.x, y: best.y, w: best.w, h: best.h } : { x: edge, y: edge, w: 340, h: 240 };
  }

  function panel(face, it, r, bar) {
    var f = frame(face, r, bar), kinds = face.kinds();
    var el = RW.el("div", "picker" + (f.w < 340 ? " narrow" : ""));   // narrow (beside a tile upright): one category per row
    RW.box(el, f.x, f.y, f.w, f.h);
    el.style.borderRadius = px(34);
    var sc = RW.el("div", "pk-scroll"); sc.style.padding = px(12); sc.style.paddingBottom = px(44); el.appendChild(sc);   // (the last row scrolls clear of the fade)
    var q = face.pickSearch || "";
    function row(title, glyph, on, o, fn) {
      o = o || {};
      var e = RW.el("div", "pk-row" + (on ? " on" : ""));
      e.setAttribute("role", "button"); e.setAttribute("aria-label", title + (o.detail ? ", " + o.detail : "") + (on ? ", selected" : ""));
      e.style.height = px(64); e.style.borderRadius = px(22); e.style.padding = "0 " + px(16); e.style.marginBottom = px(4);
      e.innerHTML = '<span class="pk-g" style="width:' + px(34) + ';margin-right:' + px(14) + '">' + RW.icon(glyph, RW.n(28)) + '</span><span class="pk-t"><span style="font-size:' + px(24) + ';font-weight:500" class="ell">' + RW.esc(title) + '</span>' +
        (o.detail ? '<span style="font-size:' + px(17) + ';font-weight:500;opacity:.6" class="ell">' + RW.esc(o.detail) + '</span>' : "") + '</span>' +
        (o.check != null ? '<span class="pk-g" style="opacity:' + (o.check ? 1 : 0.5) + '">' + RW.icon(o.check ? "checkmark.circle.fill" : "circle", RW.n(26)) + '</span>' : "") +
        (o.more ? '<span class="pk-g" style="opacity:.6;margin-left:' + px(8) + '">' + RW.icon("chevron.right", RW.n(18)) + '</span>' : "");
      e.onclick = function (ev) { ev.stopPropagation(); fn(); };
      sc.appendChild(e);
    }
    function header(t) { var h = RW.el("div", "pk-h", RW.esc(t)); h.style.fontSize = px(17); h.style.padding = px(8) + " 0 " + px(4) + " " + px(10); sc.appendChild(h); }
    function go(b) { face.browse = b; face.pickSearch = ""; face.renderChrome(); }
    function pick(e) {
      noteRecent(e);
      if (e.kind === "group" || e.kind === "rotate") {
        if (it.kind !== e.kind) face.replace(it, e.kind, e.param || (e.kind === "group" ? "Group|" : null));
        var id = it.id === "__add__" ? face.selected : it.id; face.picking = id; face.browse = e.kind; face.renderChrome();
      } else face.replace(it, e.kind, e.param);
    }
    function entry(e) { pick.call(null, e); }
    var b = face.browse;
    if (b) row(b.indexOf("cat:") === 0 ? (CATS.filter(function (c) { return "cat:" + c[0] === b; })[0] || [0, window.RW.tr("Widgets")])[1] : b === "suggested" ? window.RW.tr("Suggested") : window.RW.tr("Widgets"), "chevron.left", false, null, function () { go(null); });
    if (!b || b.indexOf("cat:") === 0) {
      var s = RW.el("div", "pk-search");
      s.style.height = px(52); s.style.borderRadius = px(26); s.style.padding = "0 " + px(16); s.style.marginBottom = px(6); s.style.marginRight = px(52);   // room for the X
      s.innerHTML = '<span style="opacity:.6">' + RW.icon("magnifyingglass", RW.n(22)) + window.RW.tr('</span><input type="search" placeholder="Search" autocomplete="off" autocorrect="off" autocapitalize="none" style="font-size:') + px(22) + ';margin-left:' + px(10) + '">';
      sc.appendChild(s);
      var inp = s.querySelector("input"); inp.value = q;
      inp.oninput = function () { face.pickSearch = inp.value; var keep = inp.selectionStart; face.renderChrome(); var ni = document.querySelector(".picker input"); if (ni) { ni.focus(); try { ni.setSelectionRange(keep, keep); } catch (e2) {} } };
      inp.onclick = function (e) { e.stopPropagation(); };
    }
    if (q) {
      var hits = search(q, kinds); hits.forEach(function (e) { row(e.title, e.glyph, false, { detail: e.detail }, function () { entry(e); }); });
      if (!hits.length) header(window.RW.tr("No matches"));
    } else if (b && b.indexOf("cat:") === 0) {
      var cid = b.slice(4);
      if (cid === "suggested") { suggested(); } else catalog(cid, kinds).forEach(function (secn) { if (secn.title) header(secn.title); secn.entries.forEach(function (e) { row(e.title, e.glyph, it.kind === e.kind && (e.param == null || it.param === e.param), { detail: e.detail, more: e.more }, function () { entry(e); }); }); });
    } else if (b) {
      second(b);
    } else {
      var rec = recents(kinds); if (rec.length) { header("RECENT"); rec.forEach(function (e) { row(e.title, e.glyph, false, { detail: e.detail }, function () { entry(e); }); }); }
      // the hero's own pick (native HeroTile.choices): Automatic, a thermostat, or a temperature sensor, stored as the tile's param
      if (it.kind === "thermostat" && RW.heroChoices && RW.heroChoices().length > 2) {
        var cur = RW.heroChoices().filter(function (x) { return x.param === (it.param || null); })[0];
        row(Home.thermostats.length ? window.RW.tr("Which Thermostat") : window.RW.tr("Which Sensor"), "thermometer.medium", false, { more: true, detail: cur ? cur.title : window.RW.tr("Automatic") }, function () { go("heroPick"); });
      }
      if (it.kind === "clock") row(window.RW.tr("Clock Style"), "clock", false, { more: true, detail: clockStyleName(it.param) }, function () { go("clock"); });
      // the Home app as a tile (HomeAppTile: the house, "Home", what's on), first in the list so it is easy to find; a tap opens Home
      if (kinds.indexOf("homeApp") >= 0 && it.kind !== "homeApp") row(window.RW.tr("Home"), "house.fill", false, { detail: window.RW.tr("Lights on and rooms · opens Home") }, function () { entry({ kind: "homeApp", param: null, title: window.RW.tr("Home"), glyph: "house.fill" }); });
      header("WIDGETS");
      // classic mode (old Safari, the 2009 flexbox): a -webkit-box can't wrap, so every category sat in one row off the panel;
      // there they flow as inline boxes, two to a row (as html.oldflex does)
      var grid = RW.el("div", "pk-cats" + (RW.classic ? " pk-cats-old" : ""));
      CATS.forEach(function (c) {
        if (c[0] !== "suggested" && !catalog(c[0], kinds).length) return;
        // labels at the 20 pt floor, on one line (the cell is wide enough for "Photos & Other")
        var e = RW.el("div", "pk-cat", RW.icon(c[2], RW.n(30)) + '<span style="font-size:' + px(20) + ';line-height:1.2;margin-top:' + px(6) + ';white-space:nowrap">' + RW.esc(c[1]) + '</span>');
        e.style.height = px(100); e.style.borderRadius = px(22); e.style.margin = px(4); e.setAttribute("role", "button"); e.setAttribute("aria-label", c[1]);
        e.onclick = function (ev) { ev.stopPropagation(); go("cat:" + c[0]); };
        grid.appendChild(e);
      });
      sc.appendChild(grid);
      // the last row clears the panel's rounded foot (a scroller's bottom padding is dropped by Safari: "Photos & Other" was cut)
      var foot = RW.el("div"); foot.style.height = px(20); sc.appendChild(foot);
    }
    function second(bb) {
      var param = it.kind === bb ? it.param : null;
      if (bb === "clock") { CLOCK_STYLES.forEach(function (s2) { row(s2[1], s2[2], it.kind === "clock" && it.param === s2[0], null, function () { face.replace(it, "clock", s2[0]); }); }); return; }
      if (bb === "heroPick") { RW.heroChoices().forEach(function (x) { row(x.title, x.param ? (/^climate\./.test(x.param) ? "thermometer.medium" : "thermometer") : "sparkles", (it.param || null) === x.param, { detail: x.detail }, function () { face.replace(it, "thermostat", x.param); face.browse = null; face.renderChrome(); }); }); return; }
      if (bb === "thermostatPick") { Home.thermostats.forEach(function (t) { row(t.name, "thermometer.medium", Home.thermostat && Home.thermostat.id === t.id, { detail: t.room }, function () { RW.save("primaryThermostat", t.id); face.refresh(); face.renderChrome(); }); }); return; }
      if (bb === "rotate") {
        var cur = it.kind === "rotate" ? G.rotateParse(it.param, kinds) : { interval: 30, items: [] };
        var ivs = RW.el("div", "pk-ivs");
        [10, 30, 60, 300].forEach(function (iv) {
          var e = RW.el("div", "pk-iv" + (cur.interval === iv ? " on" : ""), iv < 60 ? iv + " s" : (iv / 60) + " min");
          e.style.height = px(44); e.style.fontSize = px(20); e.style.margin = px(3); e.style.borderRadius = px(22);
          e.onclick = function (ev) { ev.stopPropagation(); face.replace(it, "rotate", G.rotateParam(iv, cur.items)); };
          ivs.appendChild(e);
        });
        sc.appendChild(ivs);
        kinds.filter(function (k) { return ["rotate", "none", "scene", "accessory", "group", "room"].indexOf(k) < 0; }).forEach(function (k) {
          var on = cur.items.some(function (x) { return x[0] === k; });
          row(TITLE[k] || k, GLYPH[k] || "square", false, { check: on }, function () {
            var l = cur.items.slice(); if (on) l = l.filter(function (x) { return x[0] !== k; }); else if (l.length < 6) l.push([k]);
            face.replace(it, "rotate", G.rotateParam(cur.interval, l));
          });
        });
        return;
      }
      if (bb === "scene") { Home.scenes.forEach(function (s2) { row(s2.name, s2.symbol, param === s2.id, null, function () { face.replace(it, "scene", s2.id); }); }); return; }
      if (bb === "room") { rooms().forEach(function (rm) { row(rm.room, "square.split.bottomrightquarter", param === rm.room, { detail: rm.items.length + " accessories" }, function () { face.replace(it, "room", rm.room); }); }); return; }
      // accessory (one) or group (several, checkmarks)
      var p0 = (param || ""), nm = p0.split("|")[0] || window.RW.tr("Group"), chosen = (p0.split("|").pop() || "").split(",").filter(Boolean);
      rooms().forEach(function (rm) {
        header(rm.room.toUpperCase());
        rm.items.forEach(function (a) {
          row(RW.TileText.shortName(a.name, a.room) || a.name, RW.symbol(a), bb === "accessory" && chosen.indexOf(a.id) >= 0, { detail: a.statusText || (a.isOn ? window.RW.tr("On") : window.RW.tr("Off")), check: bb === "group" ? chosen.indexOf(a.id) >= 0 : null }, function () {
            if (bb === "accessory") { face.replace(it, "accessory", a.id); return; }
            var ids = chosen.slice(), i = ids.indexOf(a.id);
            if (i >= 0) { if (ids.length > 1) ids.splice(i, 1); } else ids.push(a.id);
            face.replace(it, "group", nm + "|" + ids.join(","));
          });
        });
      });
    }
    function suggested() {
      var list = RW.Suggestions ? RW.Suggestions.layouts(face.kind, face.geo.cols, face.geo.rows, null, face.id || face.kind) : G.suggestions(face.kind, face.geo.cols, face.geo.rows);
      list.forEach(function (sg) {
        var w = f.w - 36, s = w / RW.W;
        var card = RW.el("div", "pk-sug");
        card.style.padding = px(6); card.style.marginBottom = px(8);
        var thumb = RW.el("div", "pk-thumb"); thumb.style.width = px(w); thumb.style.height = px(RW.H * s); thumb.style.borderRadius = px(14);
        var inner = RW.Face.thumbnail(face.kind, sg.layout, s, face.id || face.kind); thumb.appendChild(inner);
        card.appendChild(thumb);
        var lab = RW.el("div", "pk-sl", RW.esc(sg.name)); lab.style.fontSize = px(22); lab.style.marginTop = px(6); card.appendChild(lab);
        card.onclick = function (ev) { ev.stopPropagation(); face.applySuggestion(sg); };
        sc.appendChild(card);
      });
    }
    // the list's foot fades out instead of cutting a row in half (it scrolls)
    var fade = RW.el("div", "pk-fade"); fade.style.height = px(40); el.appendChild(fade);
    // always a way out: this X, Escape, a tap outside, or a second tap on the tile (face.js editTracker)
    var x = RW.el("div", "pk-x", RW.icon("xmark", RW.n(20)));
    x.style.width = x.style.height = px(44); x.style.borderRadius = px(22); x.style.top = px(16); x.style.right = px(16);
    x.setAttribute("role", "button"); x.setAttribute("aria-label", RW.tr("Close"));
    x.onclick = function (e) { e.stopPropagation(); close(face); };
    el.appendChild(x);
    el.addEventListener("touchmove", function (e) { e.stopPropagation(); }, { passive: true });
    return el;
  }
  /** Closes Change… (or the + list), leaving the tile selected and rearranging on. */
  function close(face) { face.picking = null; face.browse = null; face.adding = false; face.pickSearch = ""; face.renderChrome(); }
  document.addEventListener("keydown", function (e) {
    if (e.keyCode !== 27 && e.key !== "Escape") return;
    var f = RW.App && RW.App.face && RW.App.face();
    if (!f || !f.editing || RW.App.layers.length) return;
    if (f.picking || f.adding) close(f);
    else if (f.selected) { f.selected = null; f.renderChrome(); }
    else f.finish();
    if (e.preventDefault) e.preventDefault();
    if (e.stopPropagation) e.stopPropagation();
  }, true);

  /** A suggestion's thumbnail: the face drawn with that layout, not live, scaled down. */
  RW.Face.thumbnail = function (kind, layout, scale, id) {
    var f = new RW.Face(kind, id);
    f.draft = layout; f.thumb = true;
    f.build();
    f.el.className += " thumb";
    var st = f.el.style; st.webkitTransformOrigin = st.transformOrigin = "0 0"; st.webkitTransform = st.transform = "scale(" + scale.toFixed(4) + ")";
    return f.el;
  };

  RW.Picker = { panel: panel, catalog: catalog, close: close, frame: frame };
})();
