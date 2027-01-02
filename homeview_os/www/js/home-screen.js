/* HomeMode Web: the Home Screen (HomeScreenGrid.swift, HomeScreen.swift and RootView's HomeSheet). Swipe up from the bottom of a
   face, or pull down anywhere on it, and a glass sheet rises with the apps and 2x2 widgets; swipe it down to put it away. Hold
   to edit: icons jiggle, a minus removes one, Add puts one back, and dragging an icon moves it.

   It is also the app registry. Every app the Home Screen can show is registered here with its icon colours; an app that has a
   screen opens it, one that doesn't yet opens a short "not here yet" page:
     RW.registerApp(id, { title, open: function (fromRect) {...} })    or   { screen: "<App.screens name>" }
     RW.registerWidget(kind, { title, symbol, draw: function (el) {...}, open: "<app id>" })   (drawn on a 400-pt square)
   Plain ES5 for old Safari. */
(function () {
  "use strict";
  var RW = window.RW, App = RW.App, Home = RW.Home, px = RW.px, esc = RW.esc, icon = RW.icon;

  /** "#RRGGBB" with an alpha, and a mix of two such colours (event pills). */
  function rgb(hex) { var h = String(hex).replace("#", ""); if (h.length === 3) h = h.replace(/(.)/g, "$1$1"); var n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  RW.alpha = RW.alpha || function (hex, a) { var c = rgb(hex); return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")"; };
  RW.mix = RW.mix || function (a, b, t) { var x = rgb(a), y = rgb(b); return "rgb(" + [0, 1, 2].map(function (i) { return Math.round(x[i] + (y[i] - x[i]) * t); }).join(",") + ")"; };

  /* ================= the registry ================= */
  // Apple's tile gradients, sampled at 3, 30, 50, 70 and 97 % of the height (AppIcon.tile); the glyphs are our own drawings
  var WHITE = ["#FEFEFE", "#FAFAFA", "#F5F5F5", "#F0F0F0", "#EBEBEB"];
  var APPS = {
    homeApp: { title: window.RW.tr("Home"), tile: WHITE, glyph: "house.fill", ink: "#FF9500", screen: "homeApp" },
    thermostat: { title: window.RW.tr("Thermostat"), tile: WHITE, glyph: "thermometer.medium", ink: "#FF6B1A", needs: function () { return !!Home.thermostat; }, open: function (r) { if (Home.thermostat) App.openDetail(Home.thermostat.id, r); } },
    music: { title: RW.tr("Music"), tile: ["#FE4C70", "#FE3960", "#FF264F", "#FE133F", "#FE002F"], glyph: "music.note" },
    podcasts: { title: window.RW.tr("Podcasts"), tile: ["#A453CF", "#994BC6", "#8D42BE", "#8139B6", "#7631AD"], glyph: "dot.radiowaves.left.and.right" },
    news: { title: window.RW.tr("News"), tile: WHITE, glyph: "newspaper.fill", ink: "#FA243C" },
    audiobooks: { title: window.RW.tr("Books"), tile: ["#FE9508", "#FD8A0D", "#FB7E13", "#FA7218", "#F9671D"], glyph: "book.fill" },
    tv: { title: window.RW.tr("TV"), tile: ["#313130", "#292929", "#222222", "#1B1B1B", "#131413"], glyph: "tv.fill" },
    safari: { title: "Safari", tile: WHITE, glyph: "safari.fill", ink: "#1A8CFF" },
    calendar: { title: window.RW.tr("Calendar"), tile: WHITE, calendar: true, screen: "calendar" },
    reminders: { title: window.RW.tr("Reminders"), tile: WHITE, glyph: "checklist", ink: "#FF9500" },
    // one app, named Timers by the owner (World Clock, Alarms, Timers as tabs); the three old ids stay only so links and widgets open their tab
    clock: { title: window.RW.tr("Timers"), tile: ["#000", "#000", "#000", "#000", "#000"], glyph: "clock.fill", ink: "#FF9F0A", screen: "clock" },
    timers: { hidden: true, title: window.RW.tr("Timers"), tile: ["#000", "#000", "#000", "#000", "#000"], glyph: "timer", ink: "#FF9F0A" },
    alarms: { hidden: true, title: window.RW.tr("Alarms"), tile: ["#000", "#000", "#000", "#000", "#000"], glyph: "alarm.fill", ink: "#FF9F0A" },
    worldClock: { hidden: true, title: window.RW.tr("World Clock"), tile: ["#000", "#000", "#000", "#000", "#000"], glyph: "globe.americas.fill", ink: "#FF9F0A", screen: "worldClock" },
    findMy: { title: window.RW.tr("Find My"), tile: ["#DFDFDE", "#D7D7D5", "#CECECC", "#C5C5C2", "#BCBCB9"], glyph: "location.north.fill", ink: "#34C759" },
    weather: { title: window.RW.tr("Weather"), tile: ["#2F97E4", "#2685D5", "#1C72C6", "#1360B8", "#094EA9"], glyph: "cloud.sun.fill", screen: "weather" },
    photos: { title: window.RW.tr("Photos"), tile: WHITE, glyph: "photo.fill.on.rectangle.fill", ink: "#FF9500" },
    mirror: { title: window.RW.tr("Mirror"), tile: ["#C4CBD5", "#B0B8C3", "#A0A8B4", "#909AA6", "#808A97"], glyph: "person.crop.square.fill" },
    settings: { title: window.RW.tr("Settings"), tile: ["#A7A7AE", "#96969B", "#838389", "#717276", "#5F6064"], glyph: "gearshape.fill", open: function (r) { RW.Settings.open(null, r); } }
  };
  for (var aid in APPS) APPS[aid].id = aid;
  var ORDER = ["homeApp", "thermostat", "music", "podcasts", "news", "audiobooks", "tv", "safari", "calendar", "reminders", "clock", "findMy", "weather", "photos", "mirror", "settings"];
  var WIDGETS = {};
  var DRAWER_APPS = ["app.tv", "app.soundscapes", "app.findMy"];
  var DEFAULTS = ["app.music", "widget.calendar", "widget.photos", "app.homeApp", "app.weather", "app.safari", "app.clock", "app.reminders", "app.settings"].concat(DRAWER_APPS, ["app.news"]);

  RW.registerApp = function (id, o) { var a = APPS[id] || (APPS[id] = { id: id, title: o.title || id, tile: WHITE, glyph: "square" }); for (var k in o) a[k] = o[k]; if (!a.hidden && ORDER.indexOf(id) < 0) ORDER.push(id); if (HS.el) HS.draw(); };
  // battery glyphs (a horizontal body with the tip; the fill bar is an even-odd hole showing the level)
  (function () {
    function bat(fill) {
      var w = Math.max(0.01, 13.2 * Math.min(1, Math.max(0, fill)));
      return "M4 8.6c0-1.2 1-2.2 2.2-2.2h13.6c1.2 0 2.2 1 2.2 2.2v6.8c0 1.2-1 2.2-2.2 2.2H6.2C5 17.6 4 16.6 4 15.4zM21.4 10.6c.9.3 1.6 1 1.6 2s-.7 1.7-1.6 2zM5.6 10.4h" + w.toFixed(2) + "v3.2H5.6z";
    }
    RW.addIcons({ "battery.0percent": bat(0.02), "battery.25percent": bat(0.25), "battery.50percent": bat(0.5), "battery.75percent": bat(0.75), "battery.100percent": bat(1) });
  })();
  RW.HomeScreenWidgets = function () { return WIDGETS; };
  RW.registerWidget = function (kind, o) { WIDGETS[kind] = o; if (HS.el) HS.draw(); };
  RW.apps = function () { return APPS; };

  /** Opens an app from a rectangle (the icon it grows out of). */
  function openApp(id, from) {
    var a = APPS[id]; if (!a) return;
    if (RW.Access && !RW.Access.app(id)) { RW.Access.deny(id); return; }   // Guest Mode (1.2.0)
    if (a.open) { a.open(from); return; }
    if (a.screen && App.screens[a.screen]) { App.openScreen(a.screen, from); return; }
    var l = App.morph(from, "#1c1c1e", false, function (inner, ly) { ly.name = "app:" + id; notYet(inner, ly, a); });
    l.open();
  }
  RW.openApp = openApp;
  function notYet(inner, layer, a) {
    inner.classList.add("cz");
    inner.appendChild(RW.el("div", "cz-bg"));
    var m = Math.min(RW.W, RW.H), body = RW.el("div", "hs-soon");
    body.innerHTML = '<div>' + iconHTML(a, 150) + '</div><div style="font-size:' + px(40) + ';font-weight:700;margin-top:' + px(30) + '">' + esc(a.title) + '</div><div style="font-size:' + px(26) + ';opacity:.6;margin-top:' + px(10) + window.RW.tr('">Coming to HomeMode for the web.</div>');
    body.style.paddingTop = px(m * 0.3); inner.appendChild(body);
    inner.appendChild(RW.topBar(null, false, function () { layer.close(); }));
  }

  /** An app icon: Apple's tile gradient in a continuous-corner (squircle) square, a white rim fading down, and our glyph. */
  var iconSeq = 0;
  function iconHTML(a, size) {
    // the native app's own icon drawings, ported (js/app-icons.js): RW.appIconArt(id, size) returns an SVG, or nothing
    var art = RW.appIconArt && a.id ? RW.appIconArt(a.id, size) : null;
    if (art) return '<div class="hs-icon art" style="width:' + px(size) + ';height:' + px(size) + '">' + art + '</div>';
    var g;
    if (a.calendar) {
      var now = new Date();
      g = '<div style="position:absolute;left:0;top:' + px(size * 0.13) + ';width:100%;text-align:center;color:#FF3B30;font-weight:600;font-size:' + px(size * 0.15) + '">' + RW.DAYS[now.getDay()].slice(0, 3).toUpperCase() + '</div><div style="position:absolute;left:0;top:' + px(size * 0.27) + ';width:100%;text-align:center;color:#000;font-weight:300;font-size:' + px(size * 0.56) + ';line-height:1.05">' + now.getDate() + '</div>';
    } else g = '<span style="color:' + (a.ink || "#fff") + '">' + icon(a.glyph || "square", RW.n(size * 0.56)) + '</span>';
    // A-IC-04: the CSS-gradient frame is drawn in SVG with the same continuous-corner curve as the ported
    // app icons (RW.rrD), so no two surfaces on one Home Screen mix circular and squircle corners.
    var d = RW.rrD ? RW.rrD(0, 0, size, size, size * 0.25) : null,
        stops = a.tile.map(function (c, i) { return '<stop offset="' + [3, 30, 50, 70, 97][i] + '%" stop-color="' + c + '"/>'; }).join("");
    if (d) {
      var gid = "hs-ig" + (++iconSeq);
      var frame = '<svg viewBox="0 0 ' + size + ' ' + size + '" style="position:absolute;left:0;top:0;width:100%;height:100%;display:block" aria-hidden="true"><defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">' + stops + '</linearGradient></defs>' +
        '<path fill="url(#' + gid + ')" d="' + d + '"/><path fill="none" stroke="rgba(255,255,255,.32)" stroke-width="' + Math.max(1, size * 0.008) + '" d="' + d + '"/></svg>';
      return '<div class="hs-icon" style="width:' + px(size) + ';height:' + px(size) + ';box-shadow:0 1px 3px rgba(0,0,0,.12)">' + frame + g + '</div>';
    }
    // very old browsers: the circular-corner approximation
    var bg = "linear-gradient(to bottom," + a.tile.map(function (c, i) { return c + " " + [3, 30, 50, 70, 97][i] + "%"; }).join(",") + ")";
    return '<div class="hs-icon" style="width:' + px(size) + ';height:' + px(size) + ';border-radius:' + px(size * 0.25) + ';background:' + bg + '">' + g + '</div>';
  }
  RW.appIconHTML = function (id, size) { return APPS[id] ? iconHTML(APPS[id], size) : ""; };

  /* ================= the sheet ================= */
  // Apple's Home Screen in its px (sts-tour_t11), times k = our points per Apple px (HS in HomeScreenGrid.swift)
  var G = { icon: 140, pitchX: 208, pitchY: 226, widget: 366, widgetR: 50, top: 212, minMargin: 36, label: 36.3, labelGap: 11, date: 28, time: 32.6, profile: 96 };
  var HS = RW.HomeScreen = { el: null, editing: false };
  // a Home Screen saved before the one Clock app: its Timers, Alarms or World Clock icon becomes the Clock icon (once)
  var OLD_CLOCK = { "app.timers": 1, "app.alarms": 1, "app.worldClock": 1 };
  // apps HomeMode no longer has (owner, 2026-11-06: Intercom and Messages removed): a saved Home Screen drops them quietly
  var RETIRED = { "app.intercom": 1, "app.messages": 1 };
  function items() {
    var s = RW.load("homeItems", null); if (!(s && s.length)) return DEFAULTS.filter(valid);
    var out = [], clock = false;
    s.forEach(function (id) { if (RETIRED[id]) return; if (OLD_CLOCK[id] || id === "app.clock") { if (!clock) out.push("app.clock"); clock = true; } else out.push(id); });
    if (out.indexOf("app.settings") < 0) out.push("app.settings");
    // Overlay defaults on earlier layouts until the next edit commits this layout.
    if (!RW.load("drawerDefaults090", false)) {
      DRAWER_APPS.forEach(function (id) { if (out.indexOf(id) < 0) out.push(id); });
    }
    if (!RW.load("drawerNews091", false) && out.indexOf("app.news") < 0) out.push("app.news");
    return out.filter(valid);
  }
  // item kinds on the sheet: app.<id>  widget.<kind>  widget.<kind>@L (the expanded 4x2)  stack.<sid>
  function kindOf(id) { var k = id.split(".")[0]; return k === "widget" || k === "stack" ? "widget" : k; }
  function widgetKind(id) { return kindOf(id) !== "widget" ? null : id.split(".")[1].split("@")[0]; }
  function isLarge(id) { return kindOf(id) === "widget" && id.indexOf("@L") >= 0; }
  function stacks() { var all = RW.load("stacks", null) || {};
    Object.keys(all).forEach(function(k) {
      var st = all[k]; if (!st || !Array.isArray(st.items)) return;
      var old = st.items[st.page || 0];
      st.items = st.items.filter(function(w){return w.split("@")[0] !== "tesla";});
      st.page = Math.max(0, st.items.indexOf(old));
    });
    return all; }
  function saveStacks(s) { RW.save("stacks", s); }
  function stackOf(id) { var sid = id.split(".")[1]; return stacks()[sid] || null; }
  // a stack's size class: every page in one stack is the same size (equal-sized widgets, Apple's rule)
  function stackLarge(id) { var st = stackOf(id); return !!(st && st.items && st.items.some(function (k) { return k.indexOf("@L") >= 0; })); }
  function widgetId(id) {   // the widget kind+size a cell draws (a stack draws its current page)
    if (kindOf(id) !== "widget") return null;
    var st = stackOf(id);
    if (st) { var k = st.items[Math.max(0, Math.min(st.items.length - 1, st.page || 0))]; return k == null ? null : k; }
    return id.split(".")[1];
  }
  function valid(id) {
    var p = id.split(".");
    if (p[0] === "stack") { var st = stackOf(id); return !!(st && st.items.length); }
    if (p[0] === "widget") { var k = p[1].split("@")[0]; if (!WIDGETS[k]) return false; if (RW.Access && RW.Access.restricted() && !RW.Access.widget(k)) return false; if (id.indexOf("@L") >= 0 && !(WIDGETS[k].sizes && WIDGETS[k].sizes.indexOf("L") >= 0)) return false; return true; }
    if (RW.Access && RW.Access.restricted() && !RW.Access.app(p[1])) return false;
    return p[0] === "app" ? !!APPS[p[1]] && !(APPS[p[1]].needs && !APPS[p[1]].needs()) : false;
  }
  function saveItems(list) { RW.save("homeItems", list); RW.save("drawerDefaults090", true); RW.save("drawerNews091", true); }

  /** Lays apps and widgets onto the grid row by row; a widget takes the first free block of its size:
      compact 2x2, expanded (@L) 4x2, a stack the size its pages are. */
  function grid(list, cols) {
    var used = {}, out = [], maxRow = -1;
    function free(c, r, w, h) { if (c + w > cols) return false; for (var dc = 0; dc < w; dc++) for (var dr = 0; dr < h; dr++) if (used[(c + dc) + "," + (r + dr)]) return false; return true; }
    list.forEach(function (id) {
      var k = kindOf(id), w, h;
      if (k === "widget") { h = 2; w = (isLarge(id) || stackLarge(id)) ? 4 : 2; }
      else { w = 1; h = 1; }
      var r = 0, done = false;
      while (!done) {
        for (var c = 0; c < cols && !done; c++) if (free(c, r, w, h)) {
          for (var dc = 0; dc < w; dc++) for (var dr = 0; dr < h; dr++) { used[(c + dc) + "," + (r + dr)] = 1; maxRow = Math.max(maxRow, r + dr); }
          out.push({ id: id, col: c, row: r, span: h, w: w }); done = true;
        }
        r++;
      }
    });
    return { slots: out, rows: maxRow + 1 };
  }

  HS.build = function () {
    if (HS.el) return;
    var el = HS.el = RW.el("div", "hs"), back = RW.el("div", "hs-dim"), sheet = RW.el("div", "hs-sheet"), body = RW.el("div", "hs-body");
    el.appendChild(back); el.appendChild(sheet); sheet.appendChild(body);
    HS.back = back; HS.sheet = sheet; HS.body = body;
    HS.layer = { el: el, name: "homeScreen", passThrough: false, close: function () { if(HS.styleEl||HS.addEl||HS.menuEl){var a=HS.styleEl||HS.addEl||HS.menuEl;if(a.parentNode)a.parentNode.removeChild(a);HS.styleEl=HS.addEl=HS.menuEl=null;}else if(HS.editing)HS.setEditing(false);else HS.close(); }, update: function (w) { if (!w || w === "all" || w === "events" || w === "weather" || (w.id && (w.id.indexOf("media_player.") === 0 || HS.watch[w.id]))) HS.refreshWidgets(); }, minute: function () { HS.drawHeader(); HS.refreshWidgets(); } };
    HS.layer.down = down;
    HS.layer.relayout = function () { if (HS.open_) { HS.draw(); place(HS.y == null ? 0 : Math.min(HS.y, RW.H)); } };
    el.style.display = "none";
    // under every app card: an app opened from the sheet grows over it, and closing it comes back to the sheet
    App.overlay.insertBefore(el, App.overlay.firstChild);
    body.addEventListener("click", click);
  };
  HS.watch = {};
  function geometry(W, H, portrait, list) {
    // Use the live drawer bounds, not a previously measured HA iframe width.
    var inset = Math.min(W, H) * 0.022, sw = W - inset * 2, sh = H - inset * 2;
    var k0 = Math.min(sw / 934, sh / 934);
    var cols = Math.max(2, Math.floor((sw - 2 * G.minMargin * k0 - G.icon * k0) / (G.pitchX * k0)) + 1);
    var gr = grid(list, cols), need = (G.top + (gr.rows - 1) * G.pitchY + G.icon + 60) * k0, k = need > sh ? k0 * sh / need : k0;
    var span = (G.icon + (cols - 1) * G.pitchX) * k;
    return { W: W, H: H, x: (W - sw) / 2, y: (H - sh) / 2, sw: sw, sh: sh, k: k, cols: cols, grid: gr, mx: (sw - span) / 2, span: span, radius: Math.min(W,H) * 0.095 };
  }
  HS.geometry = geometry;
  HS.refreshWallpaper=function(){if(!HS.sheet||!RW.Wallpapers)return;HS.sheet.style.backgroundImage="none";if(HS.sheet.style.setProperty)HS.sheet.style.setProperty("--hv-launch-wall",RW.cssURL(RW.Wallpapers.src(RW.Wallpapers.global())));HS.sheet.style.backgroundSize="cover";HS.sheet.style.backgroundPosition="center";};
  HS.draw = function () {
    HS.refreshWallpaper();
    if (!HS.el) return;
    var W = HS.el.clientWidth / RW.S || RW.W, H = HS.el.clientHeight / RW.S || RW.H;
    var g = HS.geo = geometry(W,H,H>W,items()), k = g.k, sheet = HS.sheet, body = HS.body;
    // Keep centering anchored to the actual parent even during an iframe/sidebar resize.
    RW.box(sheet, g.x, g.y, g.sw, g.sh);
    sheet.style.left = "50%"; sheet.style.marginLeft = px(-g.sw / 2); sheet.style.borderRadius = px(g.radius);
    var h = '<div class="hs-head" style="left:' + px(g.mx + 4 * k) + ';top:' + px(77 * k) + ';width:' + px(g.span + k) + ';height:' + px(G.profile * k) + '"></div>';
    g.grid.slots.forEach(function (s) {
      var x = g.mx + s.col * G.pitchX * k, y = G.top * k + s.row * G.pitchY * k, kind = s.id.split(".")[0], key = s.id.split(".")[1];
      if (kind === "app") {
        var a = APPS[key];
        h += '<div class="hs-cell" data-item="' + s.id + '" style="left:' + px(x) + ';top:' + px(y) + ';width:' + px(G.icon * k) + ';height:' + px(G.icon * k) + '">' + iconHTML(a, G.icon * k) +
          '<div class="hs-label ell" style="left:' + px(-(G.pitchX - 8 - G.icon) * k / 2) + ';width:' + px((G.pitchX - 8) * k) + ';top:' + px((G.icon + G.labelGap) * k) + ';font-size:' + px(Math.min(G.label, (G.pitchX-12)/Math.max(5.6,a.title.length*.58)) * k) + '">' + esc(a.title) + '</div>' + (s.id === "app.settings" ? "" : minus(k)) + '</div>';
      } else {
        var wid = widgetId(s.id) || "", big = isLarge(s.id) || stackLarge(s.id);
        var side = G.widget * k, wide = big ? side * 2 : side, ox = -(side - (G.icon + G.pitchX) * k) / 2;
        var st = s.id.indexOf("stack.") === 0 ? stackOf(s.id) : null;
        var dots = "";
        if (st && st.items.length > 1) {
          dots = '<div class="hs-dots" data-dots="' + s.id + '" style="position:absolute;left:0;right:0;bottom:' + px(-26 * k) + ';text-align:center">' +
            st.items.map(function (n, j) { return '<i data-page="' + j + '" style="display:inline-block;width:' + px(8 * k) + ';height:' + px(8 * k) + ';border-radius:' + px(4 * k) + ';margin:0 ' + px(4 * k) + ';background:' + (j === (st.page || 0) ? "rgba(255,255,255,.9)" : "rgba(255,255,255,.35)") + '"></i>'; }).join("") + '</div>';
        }
        h += '<div class="hs-cell hs-wcell" data-item="' + s.id + '"' + (st ? ' data-stack="' + s.id + '" data-pages="' + st.items.length + '" aria-label="' + esc(RW.tr("Widget stack")) + '"' : "") + ' style="left:' + px(x + ox) + ';top:' + px(y) + ';width:' + px(wide) + ';height:' + px(side) + '"><div class="hs-widget" data-widget="' + wid.split("@")[0] + '" data-size="' + (big ? "L" : "S") + '" style="width:' + px(big ? 800 : 400) + ';height:' + px(400) + ';border-radius:' + px(G.widgetR / G.widget * 400) + ';-webkit-transform:scale(' + (side / 400).toFixed(4) + ');transform:scale(' + (side / 400).toFixed(4) + ')"></div>' + dots + minus(k) + '</div>';
      }
    });
    body.innerHTML = h;
    RW.toggleClass(sheet, "editing", HS.editing);
    HS.drawHeader(); HS.refreshWidgets();
  };
  function minus(k) { var d = G.icon * k * 0.34; return RW.tr('<button type="button" aria-label="Remove item" class="hs-minus" data-minus="1" style="width:') + px(d) + ';height:' + px(d) + ';left:' + px(-G.icon * k * 0.12) + ';top:' + px(-G.icon * k * 0.12) + '"><i style="width:' + px(d * 0.5) + ';height:' + px(d * 0.1) + '"></i></button>'; }
  /** The greeting (the date and time; there are no recognised people on the web) and the person button, or Add and Done. */
  HS.drawHeader = function () {
    var head = HS.body && HS.body.querySelector(".hs-head"); if (!head) return;
    var k = HS.geo.k, now = new Date(), d = G.profile * k;
    if (HS.editing) {
      head.innerHTML = pill(RW.tr("Edit"), "square.grid.2x2.fill", false, k, "menu") + '<span class="hs-gap"></span>' + pill(window.RW.tr("Done"), "checkmark", true, k, "done");
    } else {
      head.innerHTML = '<div class="hs-greet"><div style="font-size:' + px(G.date * k) + ';font-weight:500;opacity:.8">' + (RW.DAYS[now.getDay()] + ", " + RW.MONTHS[now.getMonth()].slice(0, 3) + " " + now.getDate()).toUpperCase() + '</div><div class="num" style="font-size:' + px(G.time * k) + ';font-weight:600;margin-top:' + px(3 * k) + '">' + RW.clock(now) + '</div></div><span class="hs-gap"></span>' +
        '<button type="button" class="hs-person" data-person="1" aria-label="Display profile: ' + esc(RW.Profile.get().name) + '" style="width:' + px(d) + ';height:' + px(d) + '">' + RW.Profile.avatar(d * .44) + '</button>';
    }
  };
  function pill(t, sym, blue, k, act) { return '<button type="button" class="hs-pill' + (blue ? " blue" : "") + '" data-hs="' + act + '" style="height:' + px(70 * k) + ';padding:0 ' + px(30 * k) + ';border-radius:' + px(35 * k) + ';font-size:' + px(30 * k) + '">' + icon(sym, RW.n(26 * k)) + '<span style="margin-left:' + px(10 * k) + '">' + t + '</span></button>'; }

  /* ---------- widgets ---------- */
  HS.refreshWidgets = function () {
    if (!HS.body || !HS.open_) return;
    var ws = HS.body.querySelectorAll("[data-widget]"); HS.watch = {};
    for (var i = 0; i < ws.length; i++) {
      var kind = ws[i].getAttribute("data-widget"), w = WIDGETS[kind];
      if (w) { try { w.draw(ws[i], HS); } catch (e) { ws[i].innerHTML = '<div class="hs-w hs-wempty">' + icon(w.symbol || "square", RW.n(48)) + '<div style="font-size:' + px(28) + ';padding:' + px(16) + ';text-align:center">' + esc(w.title || kind) + '<div style="opacity:.75">' + esc(RW.tr("Unavailable")) + '</div></div></div>'; } }
      else ws[i].innerHTML = '<div class="hs-wempty">' + icon("square", RW.n(60)) + '<div>' + esc(kind) + '</div></div>';
    }
  };
  function wline(t, size, extra) { return '<div class="ell" style="font-size:' + px(size) + ';' + (extra || "") + '">' + t + '</div>'; }
  function isW(el) { return el && el.getAttribute && el.getAttribute("data-size") === "L"; }
  RW.registerWidget("calendar", { title: window.RW.tr("Calendar"), symbol: "calendar", open: "calendar", sizes: ["S", "L"], draw: function (el) {
    var now = new Date(), evs = (Home.events || []).filter(function (e) { return e.end > now; }).slice(0, isW(el) ? 4 : 2), h = '<div class="hs-w white" style="padding:' + px(34) + ' ' + px(36) + '">';
    h += wline(RW.DAYS[now.getDay()].toUpperCase(), 44, "font-weight:600;color:#FF3B30") + '<div style="font-size:' + px(120) + ';font-weight:400;line-height:1;margin-top:' + px(-4) + '">' + now.getDate() + '</div>';
    if (!Home.hasCalendar()) h += wline(RW.noCalendar.title, 30, "font-weight:600;margin-top:" + px(10)) + '<div style="font-size:' + px(22) + ';line-height:1.25;color:#8C8C8C;margin-top:' + px(4) + '">' + esc(RW.noCalendar.hint) + '</div>';
    else if (!evs.length) h += wline(window.RW.tr("No events today"), 30, "font-weight:500;color:#8C8C8C;margin-top:" + px(10));
    evs.forEach(function (e) {
      h += '<div class="hs-ev" style="margin-top:' + px(8) + ';padding:' + px(10) + ' ' + px(12) + ';border-radius:' + px(14) + ';background:' + RW.alpha(e.color, 0.16) + ';color:' + RW.mix(e.color, "#000", 0.5) + '"><i style="width:' + px(6) + ';background:' + e.color + ';border-radius:' + px(3) + '"></i><div style="margin-left:' + px(12) + ';min-width:0">' +
        wline(esc(e.title), 28, "font-weight:600") + wline(e.allDay ? window.RW.tr("All Day") : RW.shortTime(e.start), 24) + '</div></div>';
    });
    el.innerHTML = h + '</div>';
  } });
  RW.registerWidget("weather", { title: window.RW.tr("Weather"), symbol: "cloud.sun.fill", open: "weather", sizes: ["S", "L"], draw: function (el) {
    var w = Home.weather, big = isW(el), h = '<div class="hs-w" style="padding:' + px(36) + ';color:#fff;background:linear-gradient(to bottom,#1A6BDB,#338CF2)' + (big ? ";display:flex" : "") + '">';
    if (w) {
      var d = (w.days || [])[0];
      h += '<div style="' + (big ? "width:" + px(360) + ";flex:none" : "") + '"><div class="ell" style="font-size:' + px(32) + ';font-weight:600">' + esc(w.place || window.RW.tr("Home")) + ' ' + icon("location.fill", RW.n(20)) + '</div><div style="font-size:' + px(120) + ';font-weight:300;line-height:1.05">' + Math.round(w.temp) + '°</div>' +
        '<div class="hs-wbottom" style="' + (big ? "position:relative;left:0;bottom:0;right:0;margin-top:" + px(10) + ";padding:0" : "left:" + px(36) + ";bottom:" + px(30) + ";right:" + px(36)) + '">' + RW.weatherIcon(w.cond, true, RW.n(44)) + wline(esc(RW.condName ? RW.condName(w.cond) : w.cond), 30, "font-weight:600;margin-top:" + px(4)) + (d ? wline("H:" + Math.round(d.high) + "°  L:" + Math.round(d.low) + "°", 28, "font-weight:500;opacity:.9") : "") + '</div></div>';
      if (big) {   // the expanded side: the hourly strip with rain chance (Apple's medium Weather widget)
        var hours = (w.hours || []).slice(0, 6);
        h += '<div style="flex:1;min-width:0;padding-left:' + px(30) + ';display:flex;flex-direction:column;justify-content:center">';
        if (hours.length) {
          h += hours.map(function (hh) { return '<div style="display:flex;align-items:center;gap:' + px(14) + ';padding:' + px(8) + ' 0">' + wline(RW.shortTime(hh.time), 26, "width:" + px(110) + ";font-weight:500;opacity:.9") + RW.weatherIcon(hh.cond, hh.day !== false, RW.n(30)) + wline(Math.round(hh.temp) + "°", 30, "font-weight:600") + (hh.precipitation_probability != null ? wline(Math.round(hh.precipitation_probability) + "%", 22, "opacity:.75") : "") + '</div>'; }).join("");
        } else h += wline(window.RW.tr("No hourly forecast"), 26, "opacity:.8");
        h += '</div>';
      }
    } else h += '<div>' + icon("cloud.sun.fill", RW.n(64)) + '</div><div class="hs-wbottom" style="left:' + px(36) + ';bottom:' + px(36) + ';right:' + px(36) + '">' + wline(window.RW.tr("Weather"), 30, "font-weight:600") + wline(window.RW.tr("Weather Unavailable"), 26, "font-weight:500;opacity:.85;margin-top:" + px(4)) + '</div>';
    el.innerHTML = h + '</div>';
  } });
  RW.registerWidget("music", { title: RW.tr("Music"), symbol: "music.note", open: "music", sizes: ["S", "L"], draw: function (el, hs) {
    var n = RW.Music.now(), has = !!n.title, fake = Home.ha && Home.ha.fake, big = isW(el);
    var art = has && fake ? RW.art(2) : n.artwork ? '<img src="' + esc(n.artwork) + '" style="width:100%;height:100%;object-fit:cover;display:block">' : "";
    var artSize = big ? 212 : 212;
    var controls = big && has ? '<div style="display:flex;gap:' + px(18) + ';align-items:center;margin-top:' + px(18) + '">' +
      (n.can && n.can.previous ? '<button type="button" data-mw="prev" aria-label="' + RW.tr("Previous") + '" style="background:none;border:0;color:#fff;padding:0">' + icon("backward.end.fill", RW.n(44)) + '</button>' : "") +
      (n.can && n.can.playPause ? '<button type="button" data-mw="pp" aria-label="' + RW.tr("Play or pause") + '" style="background:none;border:0;color:#fff;padding:0">' + icon(n.playing !== false ? "pause.fill" : "play.fill", RW.n(56)) + '</button>' : "") +
      (n.can && n.can.next ? '<button type="button" data-mw="next" aria-label="' + RW.tr("Next") + '" style="background:none;border:0;color:#fff;padding:0">' + icon("forward.end.fill", RW.n(44)) + '</button>' : "") + '</div>' : "";
    el.innerHTML = '<div class="hs-w" style="background:#2A2A2A;color:#fff' + (big ? ";display:flex" : "") + '"><div class="hs-art" style="' + (big ? "flex:none;margin:" + px(36) + " " + px(36) + " " + px(36) + " " + px(36) + ";position:relative;left:0;top:0" : "left:" + px(36) + ";top:" + px(36)) + ';width:' + px(artSize) + ';height:' + px(artSize) + ';border-radius:' + px(12) + '">' + art + '</div>' +
      '<div style="position:absolute;right:' + px(32) + ';top:' + px(34) + '">' + icon("music.note", RW.n(56)) + '</div>' + (big ? '<div style="flex:1;min-width:0;display:flex;flex-direction:column;justify-content:center;padding-right:' + px(40) + '">' : "") +
      (big ? '<div class="hs-wbottom" style="position:relative;left:0;right:0;bottom:0;padding:0">' : '<div class="hs-wbottom" style="left:' + px(36) + ';right:' + px(36) + ';bottom:' + px(24) + '">') +
      wline(esc(has ? n.title : window.RW.tr("No Recently Played Music")), big ? 32 : 26, "font-weight:600") + (has ? wline(esc(n.artist || ""), big ? 26 : 22, "opacity:.65") : "") + '</div>' + controls + (big ? '</div>' : '') + '</div>';
    if (big && !el.ckBound) { el.ckBound = true; el.addEventListener("click", function (e) { var b = e.target.closest ? e.target.closest("[data-mw]") : null; if (!b) return; e.stopPropagation(); if (b.getAttribute("data-mw") === "pp") RW.Music.playPause(); if (b.getAttribute("data-mw") === "next") RW.Music.next(); if (b.getAttribute("data-mw") === "prev") RW.Music.previous(); }); }
  } });
  RW.registerWidget("home", { title: window.RW.tr("Home"), symbol: "house.fill", open: "homeApp", sizes: ["S", "L"], draw: function (el) {
    var big = isW(el), list = Home.favorites.filter(function (a) { return a.kind !== "thermostat"; }).slice(0, big ? 8 : 4);
    if (!list.length) { el.innerHTML = '<div class="hs-w hs-wempty" style="background:#1F1F1F">' + icon("house.fill", RW.n(54)) + '<div style="font-size:' + px(22) + window.RW.tr('">No home connected</div></div>'); return; }
    list.forEach(function (a) { HS.watch[a.id] = 1; });
    el.innerHTML = '<div class="hs-w" style="background:#1F1F1F;padding:' + px(14) + '">' + list.map(function (a, i) {
      return '<div class="hs-acc' + (a.isOn ? " on" : "") + '" data-acc="' + esc(a.id) + '" style="left:' + px(14 + (i % 2) * 192) + ';top:' + px(14 + Math.floor(i / 2) * 192) + ';width:' + px(180) + ';height:' + px(180) + ';border-radius:' + px(22) + ';padding:' + px(14) + '"><div>' + icon(RW.symbol(a), RW.n(30)) + '</div><div class="hs-accname" style="font-size:' + px(20) + '">' + esc(a.name) + '</div></div>';
    }).join("") + '</div>';
  } });
  RW.registerWidget("clock", { title: window.RW.tr("Clock"), symbol: "clock.fill", open: "worldClock", sizes: ["S", "L"], draw: function (el) {
    var d = new Date(), m = d.getMinutes() + d.getSeconds() / 60, hr = (d.getHours() % 12) + m / 60, ticks = "", big = isW(el);
    for (var i = 0; i < 12; i++) ticks += '<line x1="0" y1="-150" x2="0" y2="' + (i % 3 ? -138 : -128) + '" stroke="#fff" stroke-width="' + (i % 3 ? 4 : 8) + '" stroke-linecap="round" transform="rotate(' + i * 30 + ')"/>';
    var clockSVG = '<svg viewBox="-200 -200 400 400" width="100%" height="100%">' + ticks +
      '<line x1="0" y1="18" x2="0" y2="-82" stroke="#fff" stroke-width="12" stroke-linecap="round" transform="rotate(' + (hr * 30).toFixed(1) + ')"/><line x1="0" y1="22" x2="0" y2="-124" stroke="#fff" stroke-width="8" stroke-linecap="round" transform="rotate(' + (m * 6).toFixed(1) + ')"/><circle r="9" fill="#FF9F0A"/></svg>';
    if (big) {   // the expanded: the clock with the date and a city strip (World Clock)
      var cities = (RW.WorldClock && RW.WorldClock.list ? RW.WorldClock.list() : []).slice(0, 3);
      el.innerHTML = '<div class="hs-w" style="background:rgba(255,255,255,.14);display:flex;align-items:center;color:#fff"><div style="width:' + px(360) + ';flex:none;height:100%">' + clockSVG + '</div><div style="flex:1;min-width:0;padding:' + px(20) + ' ' + px(30) + ' 0 0">' +
        '<div class="num" style="font-size:' + px(56) + ';font-weight:600">' + RW.clock(d) + '</div><div style="font-size:' + px(26) + ';opacity:.8;margin-top:' + px(4) + '">' + RW.DAYS[d.getDay()] + " " + d.getDate() + " " + RW.MONTHS[d.getMonth()].slice(0, 3) + '</div>' +
        (cities.length ? cities.map(function (c) { return '<div style="display:flex;justify-content:space-between;font-size:' + px(24) + ';margin-top:' + px(10) + '"><span class="ell" style="max-width:' + px(240) + ';opacity:.85">' + esc(c.city || c.name) + '</span><span class="num">' + RW.clock(c.date || d) + '</span></div>'; }).join("") : "") + '</div></div>';
    } else el.innerHTML = '<div class="hs-w" style="background:rgba(255,255,255,.14)">' + clockSVG + '</div>';
  } });
  /* Batteries (1.2.0): every HA battery sensor. Compact = the lowest charge ring; Large = the device list. */
  RW.registerWidget("batteries", { title: window.RW.tr("Batteries"), symbol: "battery.75percent", open: "homeApp", sizes: ["S", "L"], draw: function (el) {
    var all = [];
    for (var k in Home.states) { if (k.indexOf("sensor.") !== 0) continue; var s = Home.states[k], at = s.attributes || {}; if (at.device_class !== "battery") continue; var v = parseFloat(s.state); all.push({ id: k, name: (at.friendly_name || k).replace(/ Battery( Level)?$/i, ""), level: isNaN(v) ? null : v }); }
    all.sort(function (a, b) { return (a.level == null ? 101 : a.level) - (b.level == null ? 101 : b.level); });
    all.forEach(function (b) { HS.watch[b.id] = 1; });
    var big = isW(el);
    if (!all.length) { el.innerHTML = '<div class="hs-w white" style="padding:' + px(36) + ';color:#1c1c1e">' + icon("battery.100percent", RW.n(64)) + wline(RW.tr("Batteries"), 30, "font-weight:700;margin-top:" + px(8)) + wline(RW.tr("No battery devices"), 22, "opacity:.6") + '</div>'; return; }
    var low = all[0], pct = low.level != null ? Math.round(low.level) : null;
    if (!big) {   // the charge ring of the lowest device
      var R = 118, sw = 22, c = 2 * Math.PI * (R - sw / 2), col = pct == null ? "#8E8E93" : pct < 20 ? "#FF453A" : pct < 50 ? "#FF9F0A" : "#30D158";
      el.innerHTML = '<div class="hs-w white" style="padding:' + px(30) + ';color:#1c1c1e"><svg viewBox="0 0 260 260" style="width:' + px(200) + ';height:' + px(200) + ';display:block;margin:' + px(6) + ' auto 0">' +
        '<circle cx="130" cy="130" r="' + (R - sw / 2) + '" fill="none" stroke="rgba(0,0,0,.09)" stroke-width="' + sw + '"/>' +
        '<circle cx="130" cy="130" r="' + (R - sw / 2) + '" fill="none" stroke="' + col + '" stroke-width="' + sw + '" stroke-linecap="round" stroke-dasharray="' + (c * (pct == null ? 0 : pct) / 100) + " " + c + '" transform="rotate(-90 130 130)"/>' +
        '<text x="130" y="130" text-anchor="middle" dominant-baseline="central" font-size="64" font-weight="700" font-family="inherit" fill="#1c1c1e">' + (pct == null ? "--" : pct) + '</text></svg>' +
        wline(esc(low.name), 26, "font-weight:600;text-align:center;margin-top:" + px(6)) + wline(all.length + " " + RW.tr("devices"), 20, "opacity:.6;text-align:center") + '</div>';
      return;
    }
    var rows = all.slice(0, 5).map(function (b) {
      var p = b.level != null ? Math.max(0, Math.min(100, b.level)) : null, col = p == null ? "#8E8E93" : p < 20 ? "#FF453A" : p < 50 ? "#FF9F0A" : "#30D158";
      return '<div style="display:flex;align-items:center;gap:' + px(14) + ';padding:' + px(9) + ' 0"><span class="ell" style="flex:1;min-width:0;font-size:' + px(26) + ';font-weight:500">' + esc(b.name) + '</span><span style="flex:none;width:' + px(200) + ';height:' + px(18) + ';border-radius:' + px(9) + ';background:rgba(0,0,0,.09);position:relative;overflow:hidden"><i style="position:absolute;left:0;top:0;bottom:0;width:' + (p == null ? 0 : p) + '%;background:' + col + ';border-radius:' + px(9) + '"></i></span><span class="num" style="flex:none;width:' + px(90) + ';text-align:right;font-size:' + px(28) + ';font-weight:600">' + (p == null ? "--" : Math.round(p) + "%") + '</span></div>';
    }).join("");
    var extra = all.length > 5 ? wline((all.length - 5) + " " + RW.tr("more"), 20, "opacity:.6") : "";
    el.innerHTML = '<div class="hs-w white" style="padding:' + px(30) + " " + px(36) + ';color:#1c1c1e">' + wline(RW.tr("Batteries"), 28, "font-weight:700;color:#FF3B30") + rows + extra + '</div>';
  } });
  RW.registerWidget("photos", { title: window.RW.tr("Photos"), symbol: "photo.on.rectangle", open: "photos", draw: function (el) {
    var cam = (Home.cameras || [])[0], fake = Home.ha && Home.ha.fake, st = cam && Home.states[cam.id], pic = st && st.attributes && st.attributes.entity_picture;
    el.innerHTML = '<div class="hs-w" style="background:#333">' + (fake ? RW.coverHTML(RW.demoPhotoNow()) : !pic ? RW.art(1) : '<img src="' + RW.safeURL(RW.haImage(pic)) + '" style="width:100%;height:100%;object-fit:cover;display:block">') + '</div>';
  } });

  /* ---------- showing and hiding ---------- */
  function place(y) {
    // y: 0 open, H parked below; the dim over the face follows
    var H = RW.H, q = Math.max(0, Math.min(1, 1 - y / H));
    HS.sheet.style.webkitTransform = HS.sheet.style.transform = "translate3d(0," + px(y) + ",0)";
    HS.back.style.opacity = (0.12 * q).toFixed(3);
    HS.y = y;
  }
  function show() {
    HS.build();
    if (!HS.open_) {
      HS.open_ = true; HS.el.style.display = "block"; HS.draw(); RW.Profile.refresh().catch(function(){});
      if (App.layers.indexOf(HS.layer) < 0) { App.layers.push(HS.layer); document.documentElement.classList.add("covered", "hsopen"); }
    }
  }
  function settle(to, velocity, done) {
    if (HS.spring) { HS.spring._stop(); HS.spring = null; }
    HS.sheet.classList.remove("hs-anim"); HS.back.classList.remove("hs-anim");
    if (RW.classic || document.documentElement.classList.contains("reduce")) {
      HS.sheet.offsetWidth; HS.sheet.classList.add("hs-anim"); HS.back.classList.add("hs-anim"); place(to);
      setTimeout(function () { HS.sheet.classList.remove("hs-anim"); HS.back.classList.remove("hs-anim"); if (done) done(); }, to > 0 ? 240 : 420);
      return;
    }
    RW.perf.begin(to > 0 ? "sheet down" : "sheet up");
    var from = HS.y == null ? RW.H : HS.y;
    if (to > 0) { RW.tween(0.22, "in", function (q) { place(from + (to - from) * q); }, function () { RW.perf.end(); if (done) done(); }); return; }
    HS.spring = RW.animate(RW.Motion.homeRise, function (q) { place(from + (to - from) * q); }, function () { HS.spring = null; RW.perf.end(); if (done) done(); });
  }
  /** Raises the sheet (from the pull-down shortcut, Control Center or the harness). */
  HS.open = function () { show(); if (HS.y == null) place(RW.H); settle(0); };
  HS.close = function () {
    if (!HS.open_) return;
    [HS.addEl,HS.styleEl,HS.menuEl].forEach(function(el){if(el&&el.parentNode)el.parentNode.removeChild(el);});HS.addEl=HS.styleEl=HS.menuEl=null;
    HS.setEditing(false);
    settle(RW.H, 0, function () {
      HS.open_ = false; HS.el.style.display = "none"; HS.y = null;
      var i = App.layers.indexOf(HS.layer); if (i >= 0) App.layers.splice(i, 1);
      document.documentElement.classList.remove("hsopen"); if (!App.layers.length) document.documentElement.classList.remove("covered");
    });
  };
  RW.Profile.subscribe(function(){if(HS.open_)HS.drawHeader();});
  HS.isOpen = function () { return !!HS.open_; };
  /** The face's swipe up from its bottom quarter: the sheet appears under the finger and follows it (RootView edgeSwipes). */
  HS.raise = function (start) {
    show(); place(RW.H);
    var samples = [start];
    return { claimed: true, move: function (p) { samples.push(p); while (samples.length > 2 && p.t - samples[0].t > 80) samples.shift(); place(Math.max(0, RW.H + (p.y - start.y))); },
      up: function (p) { var v = velocity(samples, p); if (HS.y < RW.H * 0.82 || v < -RW.H * 0.9) settle(0); else HS.close(); }, cancel: function () { HS.close(); } };
  };
  function velocity(samples, p) { var a = samples[0]; return p.t - a.t > 12 ? (p.y - a.y) / ((p.t - a.t) / 1000) : 0; }
  HS.setEditing = function (on) {
    if (HS.editing === on) return;
    HS.editing = on; if (HS.sheet) { RW.toggleClass(HS.sheet, "editing", on); HS.drawHeader(); }
    if (on && navigator.vibrate) try { navigator.vibrate(10); } catch (e) {}
  };

  /* ---------- touches on the sheet ---------- */
  function down(p, target) {
    if (HS.addEl || HS.styleEl || HS.menuEl || (target && target.closest && target.closest("[data-hs],[data-minus],[data-stk],button,input"))) return null;   // allow editor controls their own clicks
    var cell = target && target.closest ? target.closest(".hs-cell") : null, st = p, held = false, samples = [p];
    var stackCell = target && target.closest ? target.closest("[data-stack]") : null;
    var holdT = setTimeout(function () { held = true; lastHold = Date.now() + 60000; if (!HS.editing) { HS.setEditing(true); } if(!cell&&p.x<RW.W*.28&&p.y<RW.H*.25)editMenu(); }, 550);
    var tr = { claimed: false, mode: null,
      move: function (q) {
        samples.push(q); while (samples.length > 2 && q.t - samples[0].t > 80) samples.shift();
        var dx = q.x - st.x, dy = q.y - st.y;
        if (!tr.mode && Math.abs(dx) + Math.abs(dy) > 10) clearTimeout(holdT);
        if (!tr.mode && HS.editing && cell && Math.abs(dx) + Math.abs(dy) > 8) { tr.mode = "drag"; tr.claimed = true; dragBegin(cell,st); }
        // a stack page swipe (not editing): horizontal over a stack cell claims the gesture
        if (!tr.mode && !HS.editing && stackCell && Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy)) { tr.mode = "stack"; tr.claimed = true; stackFollow(stackCell, dx); }
        if (!tr.mode && !HS.editing && dy > 10 && Math.abs(dy) > Math.abs(dx)) { tr.mode = "down"; tr.claimed = true; if (HS.spring) { HS.spring._stop(); HS.spring = null; } }
        if (tr.mode === "down") place(Math.max(0, dy));
        if (tr.mode === "drag") dragMove(q);
        if (tr.mode === "stack") stackFollow(stackCell, dx);
      },
      up: function (q) {
        clearTimeout(holdT);
        if (tr.mode === "down") { var v = velocity(samples, q); if (HS.y > RW.H * 0.25 || v > RW.H * 0.9) HS.close(); else settle(0); }
        if (tr.mode === "drag") dragEnd(true);
        if (tr.mode === "stack") stackRelease(stackCell, q.x - st.x, velocity(samples, q));
        if (held) lastHold = Date.now();   // the click that follows a hold is not a tap
      },
      cancel: function () { clearTimeout(holdT); if(held)lastHold=Date.now(); if (tr.mode === "down") settle(0); if (tr.mode === "drag") dragEnd(false); if (tr.mode === "stack") stackRelease(stackCell, 0, 0); }
    };
    return tr;
  }
  var lastHold = 0;
  function click(e) {
    var t = e.target, c = function (s) { return t.closest ? t.closest(s) : null; };
    e.stopPropagation();
    if (Date.now() - lastHold < 150) return;   // only the click that comes straight after a hold
    var hs = c("[data-hs]");
    if (hs) { var a = hs.getAttribute("data-hs"); if (a === "done") HS.setEditing(false); if (a === "menu") editMenu(); if (a === "add") addSheet(); return; }
    var mi = c("[data-minus]");
    if (mi && HS.editing) { var id = c(".hs-cell").getAttribute("data-item"), list = items().filter(function (x) { return x !== id; }); saveItems(list); HS.draw(); return; }
    if (HS.editing) {   // in edit mode a stack cell opens its editor (order, rotation, unstack)
      var sc = c("[data-stack]");
      if (sc) { stackPopover(sc.getAttribute("data-item"), sc); return; }
      return;
    }
    if (c("[data-person]")) { RW.Settings.open("profile", rectOf(c("[data-person]"))); return; }
    var acc = c("[data-acc]"); if (acc) { var aa = Home.byId(acc.getAttribute("data-acc")); if (aa) Home.toggle(aa); return; }
    var cell = c(".hs-cell"); if (!cell) return;
    var id = cell.getAttribute("data-item"), item = id.split(".");
    if (item[0] === "app") openApp(item[1], rectOf(cell.querySelector(".hs-icon") || cell));
    else {
      var wid = widgetId(id); if (!wid) return;
      var k = wid.split("@")[0], w = WIDGETS[k];
      if (w && w.tap && w.tap(cell)) return;
      if (w && w.open) openApp(w.open, rectOf(cell));
    }
  }
  /** An element's rectangle in canvas points, for the card that grows out of it. */
  function rectOf(el) { var r = el.getBoundingClientRect(), s = App.stage.getBoundingClientRect(); return { x: (r.left - s.left) / RW.S, y: (r.top - s.top) / RW.S, w: r.width / RW.S, h: r.height / RW.S }; }
  RW.rectOf = rectOf;

  /* ---------- widget stacks (1.2.0): swipe the pages, dots, optional rotation ---------- */
  function stackDom(id) { return HS.body && HS.body.querySelector('.hs-wcell[data-item="' + id + '"]'); }
  function stackPage(id, n, noDraw) {
    var sid = id.split(".")[1], all = stacks(), st = all[sid];
    if (!st || !st.items.length) return;
    st.page = Math.max(0, Math.min(st.items.length - 1, n));
    saveStacks(all);
    if (!noDraw) HS.draw();
  }
  function stackFollow(id, dx) {   // the live page drag (not saved until release)
    var dom = typeof id === "string" ? stackDom(id) : id;
    var w = dom && dom.querySelector(".hs-widget");
    if (w) { var base = w.getAttribute("data-base") || w.style.transform; w.setAttribute("data-base", base); w.style.webkitTransform = w.style.transform = base + " translateX(" + px(Math.max(-140, Math.min(140, dx * 0.5))) + ")"; }
  }
  function stackRelease(id, dx, v) {
    var dom = typeof id === "string" ? stackDom(id) : id, sid = dom ? dom.getAttribute("data-item").split(".")[1] : null, st = sid ? stacks()[sid] : null;
    if (dom) { var w = dom.querySelector(".hs-widget"); if (w) { var base = w.getAttribute("data-base") || ""; w.style.webkitTransform = w.style.transform = base; } }
    if (!st) return;
    if (Math.abs(dx) > 40 || Math.abs(v) > 400) stackPage(dom.getAttribute("data-item"), (st.page || 0) + (dx < 0 ? 1 : -1));
  }
  // optional auto-rotation: off by default, runs only while the sheet is on screen
  var rotT = null;
  function stackTick() {
    if (!HS.open_ || HS.editing) return;
    var all = stacks();
    for (var sid in all) { var st = all[sid]; if (st.rotate && st.items.length > 1 && items().indexOf("stack." + sid) >= 0) stackPage("stack." + sid, (st.page || 0) + 1); }
  }
  setInterval(stackTick, 30000);
  HS.stackTick = stackTick;
  /** Creates (or extends) a stack from two same-size widget/stack cells; returns the stack id, or null. */
  function mergeStack(a, b) {
    var list = items(), ia = list.indexOf(a), ib = list.indexOf(b);
    if (ia < 0 || ib < 0 || ia === ib) return null;
    function parts(id) {   // [kind@size, ...] the cell holds
      if (id.indexOf("stack.") === 0) { var st = stackOf(id); return st ? st.items.slice() : null; }
      if (kindOf(id) === "widget") return [id.split(".")[1]];
      return null;
    }
    var pa = parts(a), pb = parts(b);
    if (!pa || !pb) return null;
    var big = (pa.some(function (k) { return k.indexOf("@L") >= 0; }) || pb.some(function (k) { return k.indexOf("@L") >= 0; }));
    if (pa.some(function (k) { return k.indexOf("@L") >= 0; }) !== pb.some(function (k) { return k.indexOf("@L") >= 0; })) return null;   // equal sizes only
    var all = stacks(), sid = "s" + Date.now().toString(36) + Math.floor(Math.random() * 1e4);
    var items2 = pa.concat(pb);
    // a stack inside a stack flattens into its pages
    all[sid] = { items: items2, page: 0, rotate: false };
    saveStacks(all);
    var out = list.filter(function (x) { return x !== a && x !== b; });
    out.splice(Math.min(ia, ib), 0, sid === null ? null : "stack." + sid);
    saveItems(out);
    return "stack." + sid;
  }
  HS.mergeStack = mergeStack;
  /** The stack editor: reorder pages, rotate on/off, unstack. */
  function stackPopover(id, cell) {
    if (HS.menuEl) { var old = HS.menuEl; if (old.parentNode) old.parentNode.removeChild(old); HS.menuEl = null; }
    var sid = id.split(".")[1], all = stacks(), st = all[sid];
    if (!st) return;
    var back = RW.el("div", "hs-add-back"), box = RW.el("div", "hs-edit-menu");
    var h = '<div class="hs-stack-head" style="font-weight:700">' + RW.tr("Stack") + '</div>';
    st.items.forEach(function (k, i) {
      var kk = k.split("@")[0], w = WIDGETS[kk];
      h += '<div class="hs-stack-row" style="display:flex;align-items:center;gap:8px">' +
        '<span style="flex:1">' + esc(w ? w.title : kk) + '</span>' +
        '<button type="button" data-stk="up" data-i="' + i + '" aria-label="' + RW.tr("Move up") + '"' + (i ? "" : " disabled") + '>↑</button>' +
        '<button type="button" data-stk="down" data-i="' + i + '" aria-label="' + RW.tr("Move down") + '"' + (i < st.items.length - 1 ? "" : " disabled") + '>↓</button>' +
        '<button type="button" data-stk="rm" data-i="' + i + '" aria-label="' + RW.tr("Remove") + '">✕</button></div>';
    });
    h += '<button type="button" data-stk="rotate" class="hs-stack-rot">' + RW.tr("Rotate pages automatically") + (st.rotate ? " ✓" : "") + '</button>';
    h += '<button type="button" data-stk="unstack">' + RW.tr("Unstack") + '</button>';
    box.innerHTML = h;
    back.appendChild(box); HS.el.appendChild(back); HS.menuEl = back;
    var r = rectOf(cell), host = HS.el.getBoundingClientRect();
    box.style.left = px(Math.max(10, Math.min(RW.W - 260, r.x))); box.style.top = px(Math.max(10, r.y + 20));
    back.addEventListener("click", function (e) {
      e.stopPropagation();
      var b = e.target.closest ? e.target.closest("[data-stk]") : null;
      if (!b || b.disabled) { if (e.target === back) { back.parentNode.removeChild(back); HS.menuEl = null; } return; }
      var all = stacks(), st2 = all[sid], act = b.getAttribute("data-stk"), i = +b.getAttribute("data-i");
      if (!st2) return;
      if (act === "up" && i > 0) { var t = st2.items[i - 1]; st2.items[i - 1] = st2.items[i]; st2.items[i] = t; st2.page = 0; saveStacks(all); HS.draw(); stackPopover(id, stackDom(id)); }
      if (act === "down" && i < st2.items.length - 1) { var t2 = st2.items[i + 1]; st2.items[i + 1] = st2.items[i]; st2.items[i] = t2; st2.page = 0; saveStacks(all); HS.draw(); stackPopover(id, stackDom(id)); }
      if (act === "rm") { st2.items.splice(i, 1); saveStacks(all); if (!st2.items.length) unstack("stack." + sid); else { HS.draw(); stackPopover(id, stackDom(id)); } }
      if (act === "rotate") { st2.rotate = !st2.rotate; saveStacks(all); stackPopover(id, stackDom(id)); }
      if (act === "unstack") unstack(id);
    });
  }
  function unstack(id) {
    var sid = id.split(".")[1], all = stacks(), st = all[sid];
    if (!st) return;
    var list = items(), i = list.indexOf(id);
    if (i >= 0) { var ins = st.items.map(function (k) { return "widget." + k; }); Array.prototype.splice.apply(list, [i, 1].concat(ins)); saveItems(list); }
    delete all[sid]; saveStacks(all);
    HS.draw();
  }

  /* ---------- rearranging: drag an icon onto another's place ---------- */
  var drag = null;
  function reorder(list,id,to){var out=list.slice(),from=out.indexOf(id);if(from<0||to<0||to>=out.length)return out;out.splice(from,1);out.splice(to,0,id);return out;}
  HS.reorder=reorder;
  function slotPosition(g,s){var k=g.k,side=G.widget*k,ox=s.span===2?-(side-(G.icon+G.pitchX)*k)/2:0;return {x:g.mx+s.col*G.pitchX*k+ox,y:G.top*k+s.row*G.pitchY*k};}
  function dragBegin(cell,start) {
    var g=HS.geo,list=items(),id=cell.getAttribute("data-item"),slot=g.grid.slots.find(function(s){return s.id===id;}),pos=slotPosition(g,slot);
    drag={cell:cell,id:id,start:start,list:list,draft:list.slice(),g:g,pos:pos,last: list.indexOf(id),cells:{}};
    Array.prototype.forEach.call(HS.body.querySelectorAll(".hs-cell"),function(c){drag.cells[c.getAttribute("data-item")]=c;});
    HS.sheet.classList.add("hs-reordering");cell.classList.add("hs-lift");
  }
  function dragMove(q){
    if(!drag)return;var d=drag,g=d.g,k=g.k,dx=q.x-d.start.x,dy=q.y-d.start.y;
    d.cell.style.transform="translate3d("+px(dx)+","+px(dy)+",0) scale(1.06)";
    // Use the original, immutable slot centres. Reflowed icons never change the hit targets.
    var sr=rectOf(HS.sheet),cx=q.x-sr.x,cy=q.y-sr.y,best=d.last,dist=Infinity;
    g.grid.slots.forEach(function(slot,i){var pp=slotPosition(g,slot),size=(slot.span===2?G.widget:G.icon)*k,dd=Math.hypot(cx-pp.x-size/2,cy-pp.y-size/2);if(dd<dist){dist=dd;best=i;}});
    if(best===d.last||dist>Math.max(G.pitchX,G.pitchY)*k*.76)return;
    d.last=best;d.draft=reorder(d.list,d.id,best);
    var next=grid(d.draft,g.cols);
    next.slots.forEach(function(slot){if(slot.id===d.id)return;var pp=slotPosition(g,slot),c=d.cells[slot.id];if(c){c.style.left=px(pp.x);c.style.top=px(pp.y);}});
    var dest=next.slots.find(function(s){return s.id===d.id;}),dp=slotPosition(g,dest);
    if(!d.marker){d.marker=RW.el("div","hs-drop-slot");HS.body.appendChild(d.marker);}
    d.marker.style.cssText="left:"+px(dp.x)+";top:"+px(dp.y)+";width:"+d.cell.style.width+";height:"+d.cell.style.height;
  }
  function dragEnd(commit){
    if(!drag)return;var d=drag;drag=null;lastHold=Date.now();
    if(commit){
      // dropped onto another same-size widget/stack cell: they merge into a stack (Apple's behaviour)
      var g=d.g,list=d.list,dest=list[d.last];
      if(kindOf(d.id)==="widget"&&dest&&dest!==d.id&&kindOf(dest)==="widget"){
        var merged=mergeStack(d.id,dest);
        if(merged){HS.sheet.classList.remove("hs-reordering");HS.draw();return;}
      }
      saveItems(d.draft);
    }
    HS.sheet.classList.remove("hs-reordering");HS.draw();
  }

  function editMenu(){
    if(HS.menuEl)return;
    var box=RW.el("div","hs-edit-menu"),back=RW.el("div","hs-edit-back");
    box.innerHTML='<button type="button" data-edit-choice="add">'+icon("plus",20)+RW.tr('<span>Add Widget</span></button><button type="button" data-edit-choice="style">')+icon("paintbrush.fill",20)+RW.tr('<span>Customize</span></button><button type="button" data-edit-choice="wallpaper">')+icon("photo",20)+RW.tr('<span>Customize Background</span></button>');
    back.appendChild(box);HS.el.appendChild(back);HS.menuEl=back;
    var anchor=HS.body&&HS.body.querySelector('[data-hs="menu"]'),host=back.getBoundingClientRect();
    if(anchor){var r=anchor.getBoundingClientRect(),w=box.offsetWidth,h=box.offsetHeight;
      box.style.left=Math.max(10,Math.min(host.width-w-10,r.left-host.left))+"px";
      box.style.top=Math.max(10,Math.min(host.height-h-10,r.bottom-host.top+8))+"px";}
    if(anchor)anchor.setAttribute("aria-expanded","true");
    back.addEventListener("click",function(e){e.stopPropagation();var b=e.target.closest&&e.target.closest("[data-edit-choice]");if(back.parentNode)back.parentNode.removeChild(back);HS.menuEl=null;if(anchor)anchor.setAttribute("aria-expanded","false");if(b){if(b.getAttribute("data-edit-choice")==="add")addSheet();else if(b.getAttribute("data-edit-choice")==="wallpaper"){HS.setEditing(false);RW.Wallpapers.open(null);}else styleSheet();}});
  }
  function styleSheet(){
    if(HS.styleEl)return;
    var back=RW.el("div","hs-add-back hm-customize"),box=RW.el("div","hs-style-box st-scroll");
    box.innerHTML=RW.tr('<div class="hs-style-head"><strong>Appearance</strong><button type="button" data-style-done>Done</button></div>')+RW.SurfaceStyle.html();
    back.appendChild(box);HS.el.appendChild(back);HS.styleEl=back;
    function close(){if(back.parentNode)back.parentNode.removeChild(back);HS.styleEl=null;}
    back.addEventListener("click",function(e){e.stopPropagation();if(e.target===back||e.target.closest("[data-style-done]"))close();else RW.SurfaceStyle.handle(e,box);});
    ["input","change"].forEach(function(ev){box.addEventListener(ev,function(e){RW.SurfaceStyle.handle(e,box);});});
  }
  /* ---------- Add to Home Screen ---------- */
  function addSheet() {
    if (HS.addEl) return;
    var have = items(), back = RW.el("div", "hs-add-back"), box = RW.el("div", "hs-add st-scroll");
    var ws = Object.keys(WIDGETS).filter(function (k) { return (have.indexOf("widget." + k) < 0 || have.indexOf("widget." + k + "@L") < 0) && (!RW.Access || !RW.Access.restricted() || RW.Access.widget(k)); });
    // an app this home can't use (needs) or has no source for (addable: Podcasts and Books in a real home) isn't offered
    var as = ORDER.filter(function (id) { var a = APPS[id]; return id !== "lyrics" && id !== "thermostat" && have.indexOf("app." + id) < 0 && valid("app." + id) && !(a.addable && !a.addable()); });
    var h = '<div class="hs-add-nav" style="height:' + px(70) + ';font-size:' + px(22) + '"><span data-add-cancel="1" style="color:#0A84FF;padding:0 ' + px(26) + window.RW.tr('">Cancel</span><b>Add to Home Screen</b><span style="width:') + px(100) + '"></span></div><div style="padding:' + px(10) + ' ' + px(40) + ' ' + px(40) + '">';
    if (ws.length) h += '<div class="hs-add-h" style="font-size:' + px(30) + window.RW.tr('">Widgets</div><div class="hs-add-grid">') + ws.map(function (k) {
      var canL = WIDGETS[k].sizes && WIDGETS[k].sizes.indexOf("L") >= 0;
      var hasS = have.indexOf("widget." + k) >= 0, hasL = have.indexOf("widget." + k + "@L") >= 0;
      return '<div class="hs-add-w" style="width:' + px(200) + ';margin:0 ' + px(20) + ' ' + px(24) + ' 0"><div class="hs-add-wbox" style="width:' + px(200) + ';height:' + px(200) + ';border-radius:' + px(28) + '"><div class="hs-widget" data-widget="' + k + '" data-size="S" style="width:' + px(400) + ';height:' + px(400) + ';-webkit-transform:scale(.5);transform:scale(.5)"></div></div><div style="font-size:' + px(22) + ';font-weight:500;margin-top:' + px(10) + '">' + esc(WIDGETS[k].title) + '</div>' +
        '<div style="display:flex;gap:' + px(6) + ';margin-top:' + px(6) + '"><button type="button" data-add="widget.' + k + '" class="hs-addsz"' + (hasS ? " disabled" : "") + '>' + RW.tr("Small") + '</button>' + (canL ? '<button type="button" data-add="widget.' + k + '@L" class="hs-addsz"' + (hasL ? " disabled" : "") + '>' + RW.tr("Large") + '</button>' : "") + '</div></div>';
    }).join("") + '</div>';
    if (as.length) h += '<div class="hs-add-h" style="font-size:' + px(30) + ';margin-top:' + px(20) + window.RW.tr('">Apps</div><div class="hs-add-grid">') + as.map(function (id) { return '<div class="hs-add-a" data-add="app.' + id + '" style="width:' + px(130) + ';margin:0 ' + px(18) + ' ' + px(26) + ' 0">' + iconHTML(APPS[id], 110) + '<div class="ell" style="font-size:' + px(20) + ';font-weight:500;margin-top:' + px(10) + '">' + esc(APPS[id].title) + '</div></div>'; }).join("") + '</div>';
    if (!ws.length && !as.length) h += '<div style="font-size:' + px(24) + window.RW.tr(';opacity:.6">Everything is on your Home Screen.</div>');
    box.innerHTML = h + '</div>';
    var W = Math.min(RW.W - 80, 860), H = RW.H - 140;
    RW.box(box, (RW.W - W) / 2, 70, W, H); box.style.borderRadius = px(30);
    back.appendChild(box); HS.el.appendChild(back); HS.addEl = back;
    var ww = box.querySelectorAll("[data-widget]"); for (var i = 0; i < ww.length; i++) { try { WIDGETS[ww[i].getAttribute("data-widget")].draw(ww[i], HS); } catch (e) {} }
    back.addEventListener("click", function (e) {
      e.stopPropagation();
      var t = e.target, c = function (s) { return t.closest ? t.closest(s) : null; }, add = c("[data-add]");
      if (add) { var list = items(); list.push(add.getAttribute("data-add")); saveItems(list); }
      if (add || c("[data-add-cancel]") || t === back) { back.parentNode.removeChild(back); HS.addEl = null; HS.draw(); }
    });
  }

  RW.HomeScreen.items = items;
  RW.HomeScreen.openApp = openApp;
})();
