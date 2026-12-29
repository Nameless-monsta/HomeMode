/* HomeMode Web: suggested layouts (port of AppModel.suggestedLayouts, homeview-ipad/docs/SUGGESTIONS-SPEC.md).
   Themed compositions led by one or two big visual anchors, then the Home tile and a short band of the home's own controls.
   Curated spacious layouts leave deliberate room; all show only what the home has (never a placeholder).

   RW.Suggestions.layouts(face, cols, rows, home, faceId) -> [{ id, name, symbol, layout: [item, ...] }]
     face  "homeModular" | "homeModularPlus" | "modular"
     cols, rows  the face's current grid (RW.Grid.geometry(face, RW.W, RW.H).cols / .rows)
     home  optional, defaults to RW.Home (tests pass a made-up home)
   The original full-grid layouts come first; additional spacious layouts follow. The default has id "apple". Items are RW.Grid items:
   { id, kind, size, param, col, row } plus w/h when the span isn't one of small 1x1, wide 2x1, medium 2x2, large 3x3. */
(function () {
  "use strict";
  var RW = window.RW, G = RW.Grid;
  var SPAN = G.SPAN;

  /* ---------- what the home has (SPEC §4) ---------- */
  function facts(home) {
    var accs = (home.accessories || []).filter(function (a) { return RW.controllable(a) && a.reachable !== false && a.kind !== "thermostat"; });
    var lights = accs.filter(function (a) { return a.kind === "light"; }).sort(function (a, b) {
      var da = a.level == null ? 1 : 0, db = b.level == null ? 1 : 0;
      if (da !== db) return da - db;
      if (a.room !== b.room) return a.room < b.room ? -1 : 1;
      return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
    });
    var up = typeof home.upcoming === "function" ? home.upcoming() : [];
    var w = home.weather;
    var ha = home.ha;
    // RW.Photos.list() is a promise: the list loaded so far (RW.ownPhotos, without the sample home's) is what counts here
    var own = RW.ownPhotos ? RW.ownPhotos() : (RW.Photos && RW.Photos.now ? RW.Photos.now() : null);
    return {
      home: home, accs: accs, lights: lights, scenes: home.scenes || [],
      // the photo tile has something real to show: the user's own photos, or the sample home's family photos
      photoOK: !!((own && own.length) || (ha && ha.fake && RW.demoPhoto)),
      weatherOK: !!(w && w.temp != null),
      agendaOK: !!(up && up.length),
      // the web thermostat tile needs a climate entity (it says "No Thermostat" otherwise)
      thermoOK: !!home.thermostat,
      musicOK: !!(RW.Music && typeof RW.Music.now === "function" && (RW.Music.now() || {}).title)
    };
  }
  function has(words, s) { s = String(s || "").toLowerCase(); for (var i = 0; i < words.length; i++) if (s.indexOf(words[i]) >= 0) return true; return false; }
  function ids(list) { return list.map(function (a) { return ["accessory", a.id]; }); }

  /* Reuse the customer's choices locally. An explicitly saved face is the source
     of intent, not an automatic/sample layout or the first alphabetic device. */
  function configuredItems(face, faceId, home) {
    if (home !== RW.Home) return [];
    var kinds = face === "modular" ? G.modularKinds : G.homeKinds;
    var accs = home.accessories || [], scenes = home.scenes || [], cameras = home.cameras || [];
    var states = home.states || {}, hidden = home.areas && home.areas.hidden || {}, F = facts(home);
    function entity(id) { return typeof id === "string" && !hidden[id] && (states[id] || accs.some(function (a) { return a.id === id; })); }
    function valid(it) {
      if (!it || kinds.indexOf(it.kind) < 0 || it.kind === "none") return false;
      var p = it.param;
      if (it.kind === "accessory") return !!entity(p) && accs.some(function (a) { return a.id === p; });
      if (it.kind === "scene") return scenes.some(function (a) { return a.id === p && !hidden[p]; });
      if (it.kind === "haCamera") return cameras.some(function (a) { return a.id === p && !hidden[p]; });
      if (it.kind === "room") return accs.some(function (a) { return a.room === p && !hidden[a.id]; });
      if (it.kind === "group") return typeof p === "string" && p.split("|").pop().split(",").every(function (id) { return !!entity(id); });
      if (it.kind === "rotate") return G.rotateParse(p, kinds).items.length >= 2 && G.rotateParse(p, kinds).items.every(function (x) { return valid({kind:x[0],param:x[1]}); });
      if (it.kind === "thermostat") return !!home.thermostat;
      if (it.kind === "photo") return F.photoOK;
      if (it.kind === "weather") return F.weatherOK;
      // A configured calendar/music widget is still intentional when nothing is
      // scheduled or playing right now. Do not replace it with another device.
      if (/^ha[A-Z]/.test(it.kind) && typeof p === "string" && p.indexOf(".") >= 0) return !!entity(p);
      return true;
    }
    var source = RW.load("layout." + faceId, null), faces = RW.load("faces", ["homeModular", "homeModularPlus", "modular"]);
    // A new face can borrow the setup from another saved Modular face. Once a
    // face has its own choices, never mix in another room/face's configuration.
    if (!Array.isArray(source) || !source.length) {
      source = [];
      for (var i = 0; i < faces.length; i++) {
        if (["modular", "homeModular", "homeModularPlus"].indexOf(String(faces[i]).split("~")[0]) < 0) continue;
        var saved = RW.load("layout." + faces[i], null);
        if (Array.isArray(saved) && saved.some(valid)) { source = saved; break; }
      }
    }
    var seen = {};
    return source.filter(valid).filter(function (it) { var k = choiceKey(it); if (seen[k]) return false; seen[k] = true; return true; }).slice(0, 64);
  }
  function choiceKey(it) { return it.kind + "|" + JSON.stringify(it.param == null ? null : it.param); }
  function reuseConfigured(list, face, faceId, home) {
    var source = configuredItems(face, faceId, home);
    if (!source.length) return list;
    var controls = ["accessory", "scene", "group", "room"], visuals = ["photo", "clock", "thermostat", "weather", "upNext", "rotate", "haCamera", "haClimate", "haMedia"];
    var sizesFor = face === "modular" ? G.modularSizes : G.homeSizes;
    function fits(item, slot) {
      var span = G.span(slot), size = G.sizeFor(span[0], span[1]);
      if (sizesFor(item.kind).indexOf(size) < 0) return false;
      if (controls.indexOf(item.kind) >= 0 && span[0] * span[1] > 2) return false;
      if (item.kind === "haCamera" && span[0] * span[1] < 2) return false;
      return true;
    }
    function compatible(item, slot) {
      if (!fits(item, slot)) return false;
      if (item.kind === slot.kind) return true;
      if (controls.indexOf(item.kind) >= 0) return controls.indexOf(slot.kind) >= 0;
      return /^ha[A-Z]/.test(item.kind) && item.kind !== "haHousehold" && visuals.indexOf(slot.kind) >= 0;
    }
    function inSlot(item, slot) {
      var out = G.clone([item])[0];
      ["id", "col", "row", "size", "w", "h"].forEach(function (k) { if (slot[k] == null) delete out[k]; else out[k] = slot[k]; });
      return out;
    }
    return list.map(function (sg) {
      var result = {}, slots = G.clone(sg.layout), chosen = {}, used = {}, reused = 0;
      Object.keys(sg).forEach(function (k) { result[k] = sg[k]; });
      function assign(item, exact) {
        if (used[choiceKey(item)]) return;
        var best = -1, score = -Infinity;
        slots.forEach(function (slot, i) {
          if (chosen[i] || !compatible(item, slot) || (exact && item.kind !== slot.kind)) return;
          var span = G.span(slot), wanted = G.span(item);
          var n = (choiceKey(item) === choiceKey(slot) ? 100 : 0) + (item.kind === slot.kind ? 30 : 0) - Math.abs(span[0] * span[1] - wanted[0] * wanted[1]);
          if (n > score) { score = n; best = i; }
        });
        if (best >= 0) { chosen[best] = inSlot(item, slots[best]); used[choiceKey(item)] = true; reused++; }
      }
      source.forEach(function (item) { assign(item, true); });
      source.forEach(function (item) { assign(item, false); });
      // Keep the remaining original choices, without duplicating a device that
      // was moved to a preferred slot. Only fill a vacancy with real home data.
      var fallback = slots.concat((home.accessories || []).filter(function (a) { return RW.controllable(a) && !((home.areas || {}).hidden || {})[a.id]; }).map(function (a) { return {kind:"accessory",param:a.id}; }), (home.scenes || []).map(function (a) { return {kind:"scene",param:a.id}; }));
      result.layout = slots.map(function (slot, i) {
        if (chosen[i]) return chosen[i];
        var item = !used[choiceKey(slot)] ? slot : fallback.filter(function (x) { return x.kind === slot.kind && !used[choiceKey(x)] && fits(x, slot); })[0];
        if (!item) return null;
        used[choiceKey(item)] = true; return inSlot(item, slot);
      }).filter(Boolean);
      if (result.layout.length < slots.length) result.spacious = true;
      result.reused = reused; result.configured = source.length;
      return result;
    });
  }

  /* ---------- the placement engine (SPEC §3) ---------- */
  // a feature: { kind, param, w, h, col, row, alt: [[w,h],...] }; pinned when col and row are set
  function engine(face, cols, rows) {
    var modular = face === "modular", homeFace = !modular;
    var sizesFor = modular ? G.modularSizes : G.homeSizes;
    var hero = ["thermostat", "clock", "weather", "upNext", "photo", "homeApp", "rotate"];
    return function build(feats, pool) {
      var taken = [], items = [], used = {}, r, c;
      for (r = 0; r < rows; r++) { taken.push([]); for (c = 0; c < cols; c++) taken[r].push(false); }
      function free(c, r, w, h) {
        if (c < 0 || r < 0 || c + w > cols || r + h > rows) return false;
        for (var y = r; y < r + h; y++) for (var x = c; x < c + w; x++) if (taken[y][x]) return false;
        return true;
      }
      function put(k, p, c, r, w, h) {
        for (var y = r; y < r + h; y++) for (var x = c; x < c + w; x++) taken[y][x] = true;
        var size = G.sizeFor(w, h), id = k + "." + (p != null ? p : items.length);
        var it = { id: used[id] ? id + "." + items.length : id, kind: k, size: size, param: p == null ? null : p, col: c, row: r };
        if (SPAN[size][0] !== w || SPAN[size][1] !== h) { it.w = w; it.h = h; }
        used[it.id] = 1; used[k + "." + p] = 1; items.push(it);
      }
      function firstFree(w, h) {
        for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) if (free(c, r, w, h)) return [c, r];
        return null;
      }
      feats.forEach(function (f0) {
        if (!f0) return;
        var w = f0.w, h = f0.h;
        if (["scene", "accessory", "room", "group"].indexOf(f0.kind) >= 0 && f0.param == null) return;   // nothing to show
        if (homeFace && hero.indexOf(f0.kind) < 0 && w * h > 2) { w = Math.min(2, w); h = 1; }            // single things stay small
        w = Math.min(w, cols); h = Math.min(h, rows);
        if (f0.col != null && f0.row != null) {
          var cc = f0.col < 0 ? cols + f0.col - w + 1 : f0.col, rr = f0.row < 0 ? rows + f0.row - h + 1 : f0.row;
          if (free(cc, rr, w, h)) { put(f0.kind, f0.param, cc, rr, w, h); return; }
        }
        // the asked size or an alternate, whichever finds a cell first in reading order (a one-column rail takes the small one)
        var cands = [[w, h]].concat((f0.alt || []).map(function (a) { return [Math.min(a[0], cols), Math.min(a[1], rows)]; })), best = null;
        cands.forEach(function (sz) {
          var at = firstFree(sz[0], sz[1]);
          if (at && (!best || at[1] < best[1] || (at[1] === best[1] && at[0] < best[0]))) best = [at[0], at[1], sz[0], sz[1]];
        });
        if (best) put(f0.kind, f0.param, best[0], best[1], best[2], best[3]);
      });
      // the recipe's own pool fills the rest: scenes and rooms as wides where a wide fits, everything else small
      var placedKinds = {}; items.forEach(function (it) { placedKinds[it.kind] = 1; });
      function unused(e) { return (e[1] == null || e[0] === "clock" || e[0] === "rotate") ? !placedKinds[e[0]] : !used[e[0] + "." + e[1]]; }
      var wideOK = ["scene", "room"];
      for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) {
        if (taken[r][c]) continue;
        var pk = null;
        for (var i = 0; i < pool.length; i++) if (unused(pool[i]) && pool[i][0] !== "homeApp" && sizesFor(pool[i][0]).indexOf("small") >= 0) { pk = pool[i]; break; }
        if (!pk) continue;
        var ww = wideOK.indexOf(pk[0]) >= 0 && sizesFor(pk[0]).indexOf("wide") >= 0 && free(c, r, 2, 1) ? 2 : 1;
        put(pk[0], pk[1], c, r, ww, 1); placedKinds[pk[0]] = 1;
      }
      var full = true;
      for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) if (!taken[r][c]) full = false;
      return { items: items, full: full };
    };
  }
  function at(k, p, w, h, c, r) { return { kind: k, param: p == null ? null : p, w: w, h: h, col: c, row: r }; }
  function then(k, p, w, h, alt) { return { kind: k, param: p == null ? null : p, w: w, h: h, alt: alt || [[1, 1]] }; }

  /* ---------- Home Modular / Plus (SPEC §5) ---------- */
  function homeRecipes(face, C, R, F) {
    var plus = face === "homeModularPlus";
    var H = (Math.min(3, C, R) === C && C === R) ? Math.max(1, C - 1) : Math.min(3, C, R);
    var S = plus ? H : Math.min(2, H);
    var narrow = C <= 3, tall = plus && R >= C + 2, tallH = R >= 9 ? 5 : 4;
    var rowK = G.homeRows(face) / (plus ? 5 : 3);
    function hh(a) { return Math.min(Math.max(a, Math.round(a * rowK)), R > a ? R - 1 : R); }
    var roomy = C * R >= 16, deep = C * R >= 30;
    var scenes = F.scenes, lights = F.lights, accs = F.accs;
    function lightsFirst(words) {
      var m = lights.filter(function (a) { return has(words, a.room) || has(words, a.name); });
      return m.concat(lights.filter(function (a) { return m.indexOf(a) < 0; }));
    }
    function sceneID(words) { for (var i = 0; i < scenes.length; i++) if (has(words, scenes[i].name)) return scenes[i].id; return null; }
    function scenesBy(words) {
      var m = scenes.filter(function (s) { return has(words, s.name); });
      return m.concat(scenes.filter(function (s) { return m.indexOf(s) < 0; })).map(function (s) { return ["scene", s.id]; });
    }
    var comfort = accs.filter(function (a) { return a.kind === "fan" || a.kind === "blinds"; }).sort(function (a, b) { return (a.kind === "fan" ? 0 : 1) - (b.kind === "fan" ? 0 : 1); });
    var roomCount = {}; lights.forEach(function (a) { if (a.room) roomCount[a.room] = (roomCount[a.room] || 0) + 1; });
    var lightRooms = Object.keys(roomCount).filter(function (r) { return roomCount[r] >= 2; }).sort().map(function (r) { return ["room", r]; });
    var homeRest = ids(accs).concat(scenes.map(function (s) { return ["scene", s.id]; }), lightRooms);
    function extra(k, p, ok) {
      if (!roomy || ok === false) return [];
      var picture = ["photo", "clock", "rotate"].indexOf(k) >= 0;
      if (plus) return [then(k, p, 3, tall ? hh(2) : hh(3), tall ? [[3, 2]].concat(picture ? [[2, 2]] : []) : [[3, 3], [3, 2]])];
      return [then(k, p, 2, 2, ["upNext", "weather"].indexOf(k) >= 0 ? [[2, 1]] : [])];
    }
    function extra2(k, p, ok) { return C * R >= 36 ? extra(k, p, ok) : []; }
    function lead(k, p, right, side) {
      if (tall) return at(k, p, C, tallH, 0, 0);
      var a = narrow ? H : (side || H);
      return at(k, p, a, hh(a), right && C > a ? C - a : 0, 0);
    }
    var home2 = then("homeApp", null, 2, 1);
    var skyAndDay = G.rotateParam(30, [["weather"], ["upNext"]]), photoAndDay = G.rotateParam(60, [["photo"], ["upNext"]]);
    var out = [], f, s;

    // 1. Photo Frame: the photo as big as the grid allows, the clock and the sky beside it, then Home
    if (F.photoOK) {
      f = [lead("photo", null, true), R <= 2 ? then("clock", null, 1, 1) : then("clock", null, S, S)]   // two rows: a small disc leaves room for Home
        .concat(F.weatherOK ? [then("weather", null, 2, 1)] : F.agendaOK ? [then("upNext", null, 2, 1)] : [], [home2], extra("upNext", null, F.agendaOK && F.weatherOK));
      out.push(["photo", "Photo Frame", "photo.fill", f, scenesBy(["arrive", "morning", "relax"]).concat(ids(lightsFirst(["living"])), homeRest)]);
    }
    // 2. Morning: Big Numerals, the morning sky and the day's first events, the morning scene and the kitchen
    f = [lead("clock", "numerals", false, S)];
    if (narrow && F.weatherOK && F.agendaOK) f.push(then("rotate", skyAndDay, 2, 1));
    else {
      if (F.weatherOK) f.push(then("weather", null, plus ? 3 : 2, plus ? 2 : 1, [[2, 2], [2, 1], [1, 1]]));
      if (F.agendaOK) f.push(then("upNext", null, plus ? 3 : 2, 1, plus ? [[2, 1]] : [[2, 1], [1, 1]]));
    }
    f = f.concat(extra("photo", null, F.photoOK), [home2]);
    s = sceneID(["morning", "wake", "arrive"]); if (s) f.push(then("scene", s, plus ? 2 : 1, 1));
    out.push(["morning", window.RW.tr("Morning"), "sunrise.fill", f, ids(lightsFirst(["kitchen", "dining"])).concat(scenesBy(["morning"]), homeRest)]);
    // 3. Weather Wall: the sky across the top (Plus: with a rail of the time and Home beside it), then Home
    if (F.weatherOK) {
      if (!narrow && !tall && R >= 3) f = [at("weather", null, plus ? C - 2 : C, plus && R >= 5 ? 3 : 2, 0, 0), then("clock", "digital", 2, 1)];
      else f = [lead("weather"), then("clock", "digital", 2, 1)];
      if (!plus) f.splice(1, 0, home2); else f.push(home2);
      f = f.concat(extra("photo", null, F.photoOK), extra("upNext", null, F.agendaOK));
      out.push(["weather", window.RW.tr("Weather Wall"), "cloud.sun.fill", f, ids(comfort).concat(ids(lightsFirst(["living"])), homeRest)]);
    }
    // 7. Climate: the thermostat dial, the weather, a clock face, the fans and shades
    if (F.thermoOK) {
      f = [narrow || tall ? lead("thermostat") : at("thermostat", null, S, hh(S), C - S, 0)];
      if (F.weatherOK) f.push(roomy ? then("weather", null, plus ? 3 : 2, 2, [[2, 2], [2, 1]]) : then("weather", null, 2, 1));
      f = f.concat(extra("clock", "ring"), extra2("rotate", photoAndDay, F.photoOK && F.agendaOK), [home2]);
      out.push(["climate", window.RW.tr("Climate"), "thermometer.medium", f, ids(comfort).concat(ids(lightsFirst(["living", "bed"])), homeRest)]);
    }
    // 8. Bedside: a soft Embossed clock (centred on small grids), the bedroom lamps and the night scene either side
    var sb = narrow ? H : S, c0 = !narrow && !roomy && (C - sb) % 2 === 0 ? (C - sb) / 2 : 0;
    f = [tall ? lead("clock", "embossed") : at("clock", "embossed", sb, hh(sb), c0, 0)];
    var homeUnder = !tall && c0 > 0 && R > hh(sb);
    if (homeUnder) f.push(at("homeApp", null, 2, 1, c0 + (sb - 2) / 2, hh(sb)));
    f = f.concat(extra("weather", null, F.weatherOK));
    s = sceneID([window.RW.tr("good night"), "goodnight", "bedtime", "sleep"]); if (s) f.push(then("scene", s, 1, 1));
    var pic = F.agendaOK ? ["rotate", photoAndDay] : ["photo", null];
    f = f.concat(plus ? extra(pic[0], pic[1], F.photoOK) : extra2(pic[0], pic[1], F.photoOK));
    if (F.weatherOK && !roomy) f.push(then("weather", null, 1, 1));
    if (!homeUnder) f.push(home2);
    out.push(["bedside", window.RW.tr("Bedside"), "bed.double.fill", f, ids(lightsFirst(["bed", "night"])).concat(deep ? lightRooms : [], scenesBy([window.RW.tr("good night"), "goodnight", "bedtime", "sleep", "morning"]), ids(comfort), homeRest)]);
    // 9. Kitchen: the time and the sky as a band, the day's events, a photo, the kitchen lights
    if (F.agendaOK) {
      if (tall) {
        f = [at("clock", "digital", C, 2, 0, 0), then("upNext", null, 3, 3, [[3, 2]])].concat(F.photoOK ? [then("photo", null, 2, 2, [])] : [], [home2],
          F.weatherOK ? [then("weather", null, 3, 2, [[2, 2], [2, 1]])] : []);
      } else {
        f = [at("clock", "digital", narrow ? 2 : (plus ? 3 : 2), 1, 0, 0)];
        if (F.weatherOK) f.push(then("weather", null, plus ? 3 : 2, 1, [[2, 1], [1, 1]]));
        f.push(then("upNext", null, plus ? 3 : 2, plus ? 3 : 2, [[2, 2], [2, 1]]));
        if (F.photoOK && (plus || (C >= 4 && R >= 4))) f.push(then("photo", null, plus ? 3 : 2, plus ? 3 : 2, [[2, 2]]));
        f.push(home2);
      }
      out.push(["kitchen", window.RW.tr("Kitchen"), "fork.knife", f, ids(lightsFirst(["kitchen", "dining", "pendant", "counter"])).concat(scenesBy(["morning", "dinner", "cook"]), homeRest)]);
    }
    // the Home tile comes right after the first secondary widget (Plus: the second), so the extras never squeeze it out
    out.forEach(function (rc) {
      var feats = rc[3], first = -1, hIdx = -1, slot = plus ? 2 : 1;
      for (var i = 0; i < feats.length; i++) {
        if (first < 0 && feats[i].col == null) first = i;
        if (hIdx < 0 && feats[i].kind === "homeApp" && feats[i].col == null) hIdx = i;
      }
      if (first >= 0 && hIdx > first + slot) feats.splice(first + slot, 0, feats.splice(hIdx, 1)[0]);
    });
    return out;
  }

  /* ---------- Modular (SPEC §6; the web Modular face has no photo or dashboard widgets) ---------- */
  function modularRecipes(cols, rows, F) {
    var roomBig = cols >= 3 || rows >= 3;
    function big(k) { return roomBig ? at(k, null, 2, 2, 0, 0) : at(k, null, 2, 1, 0, -1); }
    var date = then("date", null, 1, 1), dial = then("dial", null, 1, 1);
    var spare = (F.weatherOK ? [["weather", null]] : []).concat(F.agendaOK ? [["upNext", null]] : [], [["sun", null]]);
    var out = [];
    if (roomBig) out.push(["clock", window.RW.tr("Big Clock"), "clock", [at("dial", null, 2, 2, 0, 0), date], spare]);
    if (F.weatherOK) out.push(["weather", window.RW.tr("Weather"), "cloud.sun.fill", [big("weather"), date, dial], [["sun", null]].concat(spare)]);
    if (roomBig) out.push(["calendar", window.RW.tr("Calendar"), "calendar", [at("month", null, 2, 2, -1, 0), at("date", null, 1, 1, 0, 0)], spare]);
    if (F.agendaOK) out.push(["day", window.RW.tr("My Day"), "list.bullet.rectangle", [at("date", null, 1, 1, 0, 0), at("dial", null, 1, 1, -1, 0), then("agenda", null, 2, 1)], spare.filter(function (x) { return x[0] !== "upNext"; })]);   // the agenda already lists the next event
    if (F.musicOK) out.push(["music", "Music", "music.note", [at("date", null, 1, 1, 0, 0), at("dial", null, 1, 1, -1, 0), then("music", null, 2, 1)], spare]);
    return out;
  }

  function layouts(face, cols, rows, home, faceId) {
    home = home || RW.Home;
    var F = facts(home), build = engine(face, cols, rows);
    var recipes = face === "modular" ? modularRecipes(cols, rows, F) : homeRecipes(face, cols, rows, F);
    var apple = G.suggestions(face, cols, rows)[0];
    // the face's own default is filtered like the others: nothing the home can't fill (G.canFill: the hero with no thermostat,
    // sensor or weather; weather with no weather entity; Up Next with no calendar; a photo with no photos; music with nothing playing)
    var okApple = function (it) {
      if (it.kind === "music") return F.musicOK;
      if (it.kind === "agenda") return G.canFill ? G.canFill("upNext") : F.agendaOK;
      return G.canFill ? G.canFill(it.kind) : true;
    };
    var list = [{ id: "apple", name: face === "modular" ? "Apple" : window.RW.tr("Apple Home"), symbol: "applelogo", layout: apple.layout.filter(okApple) }], seen = {};
    recipes.forEach(function (rc) {
      var g = build(rc[3], rc[4]);
      if (!g.full) return;   // every suggestion fills every cell of this grid, or it isn't offered here
      var sk = g.items.map(function (x) { var s = G.span(x); return x.kind + "," + x.col + "," + x.row + "," + s[0] + "x" + s[1]; }).sort().join(";");
      if (seen[sk]) return; seen[sk] = 1;
      list.push({ id: rc[0], name: rc[1], symbol: rc[2], layout: g.items });
    });
    // a home too small for every themed suggestion (?strip=basic on Plus offered only its own default): "Essentials", when it
    // covers every cell of this grid and isn't the default again
    if (face !== "modular" && list.length < 2 && G.essentials && home === RW.Home) {   // (built from the live home only)
      var ess = G.essentials(face), area = 0, placed = G.place(ess, cols, rows);
      placed.forEach(function (p) { area += p.w * p.h; });
      var key = function (l) { return G.place(l, cols, rows).map(function (p) { var x = l[p.index]; return x.kind + "," + (x.param || "") + "," + p.col + "," + p.row + "," + p.w + "x" + p.h; }).sort().join(";"); };
      if (placed.length === ess.length && area === cols * rows && key(ess) !== key(list[0].layout)) list.push({ id: "essentials", name: window.RW.tr("Essentials"), symbol: "square.grid.2x2.fill", layout: ess });
    }
    // Calm recommendations can leave breathing room; still validate every occupied cell.
    var calm=[];
    function f(kind,param,w,h,col,row){return {kind:kind,param:param,w:w,h:h,col:col,row:row,alt:[[2,1],[1,1]]};}
    function add(id,name,symbol,features){var g=build(features,[]);if(g.items.length)calm.push({id:id,name:name,symbol:symbol,layout:g.items,spacious:true});}
    if(face==='modular'){
      add('essentials','Daily essentials','sun.max',[f('date',null,1,1),f('dial',null,1,1),f('month',null,1,1),f('sun',null,1,1)]);
      add('daylight','Daylight','sunrise',[f('date',null,1,1),f('dial',null,1,1),f('sun',null,1,1)]);
      if(F.agendaOK)add('planner','Weekly planner','calendar',[f('month',null,cols>=3?2:1,cols>=3?2:1,0,0),f('dial',null,1,1),f('agenda',null,2,1)]);
    }else{
      var band=Math.min(2,Math.max(1,Math.floor(rows/3))),clock=f('clock','digital',cols,band,0,0),homeTile=f('homeApp',null,2,1),glance=[clock,homeTile];
      if(F.weatherOK)glance.push(f('weather',null,2,2));if(F.agendaOK)glance.push(f('upNext',null,2,2));
      add('glance','At a glance','rectangle.topthird.inset.filled',glance);
      var quiet=[f('clock','ring',Math.min(3,cols-1),Math.min(3,Math.max(2,rows-1)),0,0),homeTile];
      var night=F.scenes.filter(function(s){return has(['night','relax'],s.name);})[0];if(night)quiet.push(f('scene',night.id,2,1));
      F.lights.slice(0,2).forEach(function(a){quiet.push(f('accessory',a.id,1,1));});add('quiet','Quiet evening','moon.stars',quiet);
      if(F.photoOK){var memory=[clock,homeTile,f('photo',null,Math.min(3,cols),Math.max(1,rows-band-1))];if(F.weatherOK)memory.push(f('weather',null,2,1));add('memories','Photos & time','photo',memory);}
      if(F.agendaOK){var family=[clock,homeTile,f('upNext',null,Math.min(3,cols),Math.min(3,Math.max(1,rows-band-1)))];if(F.weatherOK)family.push(f('weather',null,2,1));add('family','Family rhythm','calendar',family);}
      var favorites=[f('clock','numerals',Math.min(2,cols),Math.min(2,rows),0,0),homeTile];F.scenes.slice(0,2).forEach(function(s){favorites.push(f('scene',s.id,2,1));});F.lights.slice(0,4).forEach(function(a){favorites.push(f('accessory',a.id,1,1));});add('favorites','Favorite controls','star',favorites);
    }
    return reuseConfigured(list.concat(calm), face, faceId || face, home);
  }

  // Lightweight layout silhouettes. Use the same placement engine as the face so
  // saved custom spans, empty space and each device's grid are represented exactly.
  function diagram(items, cols, rows) {
    var rects = G.place(items, cols, rows).map(function (p) {
      return '<rect x="' + (p.col + 0.08) + '" y="' + (p.row + 0.08) + '" width="' + (p.w - 0.16) + '" height="' + (p.h - 0.16) + '" rx="0.15"/>';
    }).join('');
    return '<svg class="fg-layout-diagram" viewBox="0 0 ' + cols + ' ' + rows + '" aria-hidden="true" focusable="false">' + rects + '</svg>';
  }
  RW.Suggestions = { layouts: layouts, facts: facts, diagram: diagram };

  /* ---------- screenshot sheet: ?suggestsheet=homeModular|homeModularPlus|modular[&sheetrows=N] ----------
     Every suggestion for the face's current grid as real thumbnails (RW.Face.thumbnail) over the page, with its name. */
  RW.harnessHooks = RW.harnessHooks || [];
  RW.harnessHooks.push({ when: function (p) { return !!p.suggestsheet; }, run: function (p) {
    var face = p.suggestsheet, tries = 0, rowsKey = "rows." + face, before = RW.load(rowsKey, null);
    (function go() {
      var H0 = RW.Home;
      if (!(H0.weather && H0.events && H0.events.length) && tries++ < 40) { setTimeout(go, 150); return; }
      if (p.sheetrows) RW.save(rowsKey, parseInt(p.sheetrows, 10));
      var g = G.geometry(face, RW.W, RW.H), list = layouts(face, g.cols, g.rows);
      if (p.sheetrows) RW.save(rowsKey, before);
      var n = list.length, per = n > 6 ? 4 : 3, gap = 16, top = 44, tw = (RW.W - gap * (per + 1)) / per, sc = tw / RW.W, th = RW.H * sc;
      var sheet = RW.el("div", "sg-sheet");
      sheet.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;background:#111;z-index:9999;overflow:hidden";
      var title = RW.el("div", "", RW.esc(face + " " + g.cols + "x" + g.rows));
      title.style.cssText = "position:absolute;left:" + RW.px(gap) + ";top:" + RW.px(8) + ";color:#fff;font-size:" + RW.px(22) + ";font-weight:600";
      sheet.appendChild(title);
      list.forEach(function (sg, i) {
        var x = gap + (i % per) * (tw + gap), y = top + Math.floor(i / per) * (th + 40);
        var box = RW.el("div", "");
        box.style.cssText = "position:absolute;overflow:hidden;left:" + RW.px(x) + ";top:" + RW.px(y) + ";width:" + RW.px(tw) + ";height:" + RW.px(th) + ";border-radius:" + RW.px(12);
        box.appendChild(RW.Face.thumbnail(face, sg.layout, sc));
        var lab = RW.el("div", "", RW.esc(sg.name));
        lab.style.cssText = "position:absolute;left:" + RW.px(x) + ";top:" + RW.px(y + th + 6) + ";color:#fff;font-size:" + RW.px(20) + ";font-weight:600";
        sheet.appendChild(box); sheet.appendChild(lab);
      });
      document.body.appendChild(sheet);
    })();
  } });
})();
