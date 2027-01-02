/* HomeMode Web: the Modular face's widgets (ModularFace.swift), measured on Apple's 1024-px square; k = canvas k × the box scale. */
(function () {
  "use strict";
  var RW = window.RW, Home = RW.Home, px = RW.px;
  var YELLOW0 = "rgb(252,219,107)", YELLOW = YELLOW0, INK = "#fff", INKA = "255,255,255";
  /** The face's colour (editor COLOR, FaceTint): Apple's black with yellow by default (5); any other swatch fills the face with
      its colour, the ink its companion and the accent white (ModularFace.grid). */
  function colors() {
    var T = RW.FaceTint, ti = RW.FacePrefs ? RW.FacePrefs.tint("modular") : null;
    if ((ti == null || !T || !T[ti] || ti === 5)&&RW.FaceAppearance&&RW.FaceAppearance.get(RW.FacePrefs.inst)==="light")return {field:"#edf2f3",ink:"#22313b",inkA:"34,49,59",accent:"#176781",dark:false};
    if (ti == null || !T || !T[ti] || ti === 5) return { field: "#000", ink: "#fff", inkA: "255,255,255", accent: YELLOW0, dark: true };
    var a = T[ti][0], b = T[ti][1];
    if(RW.FaceAppearance){var v=RW.FaceAppearance.get(RW.FacePrefs.inst),dark=RW.FaceAppearance.dark(RW.FacePrefs.inst);if(v!=="auto"||dark){a=a.map(function(n){return Math.round(n*.5+(dark?12:248)*.5);});b=b.map(function(n){return Math.round(n*.3+(dark?248:20)*.7);});}}
    return { field: "rgb(" + a.join(",") + ")", ink: "rgb(" + b.join(",") + ")", inkA: b.join(","), accent: ti >= 7 ? "rgb(" + b.join(",") + ")" : "#fff", dark: false };
  }

  /** The size at which one line of text fits the width (never above `size`). */
  // 8% spare: old Safari's digits run wider than the measuring probe ("5:06 PM" ran into the next widget's "54°" on the iOS 5 rig)
  function fitSize(text, size, weight, width) { var tw = RW.tw(text, size, weight), room = width * 0.92; return tw > room ? size * room / tw : size; }
  function line(root, text, size, top, x, width, o) {
    o = o || {};
    var e = RW.textBox(text, { x: x + width / 2, top: top, w: width, size: size, weight: o.weight || 400, align: o.align || "left", color: o.color, opacity: o.opacity, ascent: o.ascent, letter: o.letter, cls: (o.cls || "") + " ell" });
    if (o.html) e.innerHTML = o.html;
    root.appendChild(e); return e;
  }
  function dial(d, still) {
    var D = RW.n(d).toFixed(2), h = "", i, style=RW.FacePrefs?RW.FacePrefs.get("modularDial","numbers"):"numbers";
    var roman=["XII","I","II","III","IV","V","VI","VII","VIII","IX","X","XI"];
    for (i = 1; i <= 12 && style!=="ticks" && style!=="minimal"; i++) {
      if(style==="quadrant" && i%3) continue;
      var a = (i * 30 - 90) * Math.PI / 180;
      h += '<text x="' + (Math.cos(a) * 0.378).toFixed(4) + '" y="' + (Math.sin(a) * 0.378).toFixed(4) + '" font-size="0.128" font-weight="600" text-anchor="middle" dominant-baseline="central" fill="' + INK + '">' + (style==='roman'?roman[i%12]:i) + '</text>';
    }
    for (i = 0; i < 60; i++) {
      if(style==="minimal" && i%5) continue;
      var major = i % 5 === 0, w = major ? 0.0126 : 0.0075, l = major ? 0.040 : 0.035, r = major ? 0.474 : 0.480;
      h += '<rect x="' + (-w / 2) + '" y="' + (-r - l / 2) + '" width="' + w + '" height="' + l + '" rx="' + w / 2 + '" fill="rgba(' + INKA + ',' + (major ? 1 : 0.5) + ')" transform="rotate(' + i * 6 + ')"/>';
    }
    function taper(wd, l, cls) { return '<g class="' + cls + '"><path d="' + RW.clockHandPath(wd,l) + '"' + ' fill="' + INK + '"' + '/></g>'; }
    var svg = '<svg width="' + D + '" height="' + D + '" viewBox="-0.5 -0.5 1 1" style="position:absolute;left:0;top:0;font-family:' + RW.FONT.replace(/"/g, "'") + '">' + h + taper(0.035, 0.284, "hh") + taper(0.035, 0.481, "hm") + '</svg>';
    // the second hand sweeps by itself (a CSS animation on its own layer: no script per frame), the hub sits above it
    var now = new Date(), s = now.getSeconds() + now.getMilliseconds() / 1000;
    var sec = '<div class="sweep'+(still?" hv-still-sweep":"")+'" style="width:' + D + 'px;height:' + D + 'px;-webkit-animation-delay:-' + s.toFixed(2) + 's;animation-delay:-' + s.toFixed(2) + 's"><svg width="' + D + '" height="' + D + '" viewBox="-0.5 -0.5 1 1"><rect x="-0.00375" y="' + (-(0.568 - 0.078)) + '" width="0.0075" height="0.568" rx="0.00375" fill="' + YELLOW + '"/></svg></div>';
    var hub = '<svg width="' + D + '" height="' + D + '" viewBox="-0.5 -0.5 1 1" style="position:absolute;left:0;top:0"><circle r="0.0235" fill="' + YELLOW + '"/><circle r="0.009" fill="#000"/></svg>';
    return svg + sec + hub;
  }

  function draw(face, t, r) {
    var c = t.c, it = t.it, k = face.geo.k * (r.s || 1), w = r.w, h = r.h, now = new Date(), col = colors();
    YELLOW = col.accent; INK = col.ink; INKA = col.inkA;
    c.style.color = INK;
    t.el.className = "tile mod"; t.glass = false; t.res = {};
    switch (it.kind) {
      case "date": {
        var head = RW.el("div", "mdate");
        head.style.left = px(32 * k); head.style.top = px(-1.17 * k); head.style.fontSize = px(94 * k);
        head.innerHTML = '<span style="color:' + YELLOW + '">' + RW.DAYS[now.getDay()].slice(0, 3) + '</span> <span style="opacity:.8">' + RW.MONTHS[now.getMonth()].slice(0, 3) + '</span>' +
          '<div class="mday" style="font-size:' + px(370 * k) + ';top:' + px(40.07 * k) + '">' + now.getDate() + '</div>';
        c.appendChild(head); break;
      }
      case "dial": {
        var d = Math.min(w, h), x0 = it.size === "medium" ? (w - d) / 2 : (r.trailing ? w - d : 0), y0 = (h - d) / 2;
        var e = RW.el("div", "mdial", dial(d,face.preview||face.thumb||r.thumbOnly)); RW.box(e, x0, y0, d, d); c.appendChild(e);
        var svg = e.querySelector("svg"); RW.setHandsDial(svg,RW.faceTime(face));
        t.res.tick = function () { RW.setHandsDial(svg,RW.faceTime(face)); };
        break;
      }
      case "month": {
        var s = Math.min(w / 413.7, h / 440.3), first = new Date(now.getFullYear(), now.getMonth(), 1);
        var pad = (first.getDay()-(RW.firstWeekday?RW.firstWeekday():0)+7)%7, n = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(), today = now.getDate();
        var weeks = Math.ceil((pad + n) / 7), pitch = weeks > 5 ? 54 : 64;
        line(c, RW.MONTHS[now.getMonth()].toUpperCase(), 26 * s, 18 * s, 10 * s, 300 * s, { weight: 700, color: YELLOW });
        var html = "";
        (RW.weekdayLetters?RW.weekdayLetters():"SMTWTFS".split("")).forEach(function (L, i) { html += '<div class="mc" style="left:' + px((22.4 + 59.6 * i) * s - 30 * s) + ';top:' + px(87.4 * s - 15 * s) + ';width:' + px(60 * s) + ';height:' + px(30 * s) + ';font-size:' + px(24 * s) + ';font-weight:600;opacity:.55">' + L + '</div>'; });
        for (var dd = 1; dd <= n; dd++) {
          var i2 = pad + dd - 1, wd = i2 % 7, row = Math.floor(i2 / 7), x = (22.4 + 59.6 * wd) * s, y = (152.4 + pitch * row) * s;
          html += (dd === today ? '<div class="mc disc" style="left:' + px(x - 28 * s) + ';top:' + px(y - 28 * s) + ';width:' + px(56 * s) + ';height:' + px(56 * s) + ';background:' + YELLOW + '"></div>' : "") +
            '<div class="mc num" style="left:' + px(x - 30 * s) + ';top:' + px(y - 20 * s) + ';width:' + px(60 * s) + ';height:' + px(40 * s) + ';font-size:' + px(27 * s) + ';font-weight:' + (dd === today ? 700 : 500) + ';color:' + (dd === today ? (col.dark ? "#000" : col.field) : "rgba(" + INKA + "," + (dd < today ? 0.5 : 1) + ")") + '">' + dd + '</div>';
        }
        c.insertAdjacentHTML("beforeend", html); break;
      }
      case "weather": weather(c, k, w, h, it.size !== "small", it.size === "medium"); break;
      case "upNext": upNext(c, k, w, h); break;
      case "agenda": agenda(c, k, w, h, it.size === "small" ? 1 : 2, 0); break;
      case "scene": { var sc = RW.sceneOf(it); header(c, window.RW.tr("Scene"), k, w); control(c, it.icon || (sc ? sc.symbol : "sparkles"), INK, sc ? sc.name : window.RW.tr("No Scenes"), null, k, w); break; }
      case "accessory": {
        var a = RW.accOf(it), short = a ? RW.TileText.shortName(a.name, a.room) : null;
        if (RW.Appliances && RW.Appliances.handles(a)) { RW.Appliances.widget(c, a, RW.Alias ? RW.Alias.title({ face: face, it: it }) : null); break; }
        header(c, a ? (short ? a.room : (KIND_T[a.kind] || window.RW.tr("Accessory"))) : window.RW.tr("Home"), k, w);
        var alias = a && RW.Alias ? RW.Alias.title({ face: face, it: it }) : null;   // this tile's own name (homeview-tile-alias.js)
        control(c, it.icon || (a ? RW.symbol(a) : "house.fill"), a && a.isOn ? YELLOW : INK, a ? (alias != null ? alias : (short || a.name)) : window.RW.tr("No Accessories"), a ? RW.stateText(a) : "", k, w);
        if (a && RW.supportsLevel(a)) t.res.level = { targets: [a], lead: a, symbol: a.kind === "light" ? "lightbulb.fill" : RW.symbol(a) };
        break;
      }
      case "group": case "room": {
        var list = RW.members(it), on = list.filter(function (x) { return x.isOn; }).length;
        header(c, it.kind === "room" ? window.RW.tr("Room") : window.RW.tr("Group"), k, w);
        control(c, it.icon || (it.kind === "room" ? "lightbulb.2.fill" : "square.grid.2x2.fill"), on ? YELLOW : INK, RW.groupName(it), list.length ? on + " of " + list.length + window.RW.tr(" On") : window.RW.tr("No Accessories"), k, w);
        var dim = list.filter(RW.supportsLevel); if (dim.length) t.res.level = { targets: dim, lead: dim[0], symbol: "lightbulb.2.fill" };
        break;
      }
      case "sun": {
        var sun = Home.states["sun.sun"], rise = sun && sun.attributes.next_rising ? RW.date(sun.attributes.next_rising) : null, set = sun && sun.attributes.next_setting ? RW.date(sun.attributes.next_setting) : null;
        var next = rise && set ? (rise < set ? ["Sunrise", rise] : [window.RW.tr("Sunset"), set]) : ["Sunrise", null];
        header(c, next[0], k, w, next[0] === "Sunrise" ? "sun.horizon.fill" : "sun.horizon.fill");
        // the next event's time as big as fits ("5:02 PM" at 150 pt was cut to "5:0…"), the other one below in full
        var big = next[1] ? RW.shortTime(next[1]) : "--", bs = fitSize(big, 150 * k, 400, w);
        line(c, big, bs, 90 * k + (150 * k - bs) * 0.717, 0, w, { ascent: 0.717, cls: "num" });
        if (rise && set) { var other = next[0] === "Sunrise" ? window.RW.tr("Sunset ") + RW.shortTime(set) : "Sunrise " + RW.shortTime(rise); line(c, other, fitSize(other, 40 * k, 500, w), 353 * k, 0, w, { weight: 500 }); }
        break;
      }
      case "music": music(c, k, w, h, it.size !== "small"); break;
      case "rotate": {
        var rp = RW.Grid.rotateParse(it.param, RW.Grid.modularKinds);
        if (rp.items.length < 2) { header(c, window.RW.tr("Rotating"), k, w); break; }
        var idx = Math.floor(Date.now() / 1000 / rp.interval) % rp.items.length, sub = { c: c, it: { id: it.id + "." + idx, kind: rp.items[idx][0], param: rp.items[idx][1], size: it.size }, el: t.el, res: {} };
        draw(face, sub, r); t.res = sub.res || {}; t.res.rotate = { interval: rp.interval, index: idx }; t.el.className = "tile mod";
        break;
      }
      default: header(c, window.RW.tr("Widget"), k, w);
    }
  }
  var KIND_T = { light: window.RW.tr("Light"), fan: window.RW.tr("Fan"), outlet: window.RW.tr("Outlet"), lock: window.RW.tr("Lock"), thermostat: window.RW.tr("Thermostat"), blinds: window.RW.tr("Shades"), garage: window.RW.tr("Garage Door"), sensor: window.RW.tr("Sensor"), media: window.RW.tr("Speaker"), vacuum: window.RW.tr("Vacuum") };
  function header(c, title, k, w, sym) {
    var e = line(c, title, 48 * k, 10.4 * k, 0, w, { weight: 600, color: YELLOW });
    if (sym) e.innerHTML = RW.icon(sym, RW.n(48 * k)) + " " + RW.esc(title);
  }
  function control(c, sym, tint, title, status, k, w) {
    var fit = RW.TileText.fit(title, 64 * k, true, w), two = fit.lines === 2, pitch = fit.size * 1.193;
    var g = RW.el("div", "gl", RW.icon(sym, RW.n((two ? 96 : 120) * k * 1.15)));
    g.style.color = tint; RW.box(g, 0, 90 * k + ((two ? 110 : 150) * k - (two ? 96 : 120) * k * 1.15) / 2, (two ? 96 : 120) * k * 1.15, (two ? 96 : 120) * k * 1.15); c.appendChild(g);
    var tb = RW.textBox(title, { x: w / 2, top: 280 * k - (two ? pitch : 0), w: w, size: fit.size, weight: 600, align: "left", lines: fit.lines }); tb.setAttribute("data-role", "title"); c.appendChild(tb);
    if (status != null) line(c, status, 41 * k, 353 * k, 0, w, { weight: 500, opacity: 0.7 });
  }
  function weather(c, k, w, h, wide, tall) {
    var rep = Home.weather;
    if (!rep || rep.temp == null) {
      // loaded with no weather (no weather entity): "Weather / Unavailable" with a dimmed glyph, never "Loading" for ever
      var gone = RW.weatherGone ? RW.weatherGone() : false;
      header(c, window.RW.tr("Weather"), k, w);
      if (gone) { var eg = RW.el("div", "gl", RW.weatherIcon("partlycloudy", true, RW.n(110 * k))); eg.style.opacity = 0.45; RW.box(eg, 0, 110 * k, 110 * k, 110 * k); c.appendChild(eg); }
      line(c, gone ? window.RW.tr("Unavailable") : window.RW.tr("Loading"), 41 * k, gone ? 353.4 * k : 80 * k, 0, w, { weight: 500, opacity: 0.7 });
      return;
    }
    var p = line(c, "", 46 * k, 10.4 * k, 0, 403 * k, { weight: 600, color: YELLOW });
    p.innerHTML = RW.esc(rep.place) + " " + RW.icon("location.fill", RW.n(27 * k));
    line(c, Math.round(rep.temp) + "°", 225 * k, 73.4 * k, -4 * k, 403 * k, { ascent: 0.717, letter: -9 * k });
    var g = RW.el("div", "gl", RW.weatherIcon(rep.cond, rep.isDay, RW.n(50 * k))); RW.box(g, 0, 293 * k, 50 * k, 50 * k); c.appendChild(g);
    line(c, RW.condName(rep.cond), 41 * k, 353.4 * k, 0, 403 * k, { weight: 500 });
    if (rep.high != null) line(c, "H:" + Math.round(rep.high) + "° L:" + Math.round(rep.low) + "°", 40 * k, 404.4 * k, 0, 403 * k, { weight: 500 });
    if (wide) {
      var hw = Math.max(0, w - 440 * k), n = Math.max(2, Math.min(6, Math.floor(hw / (110 * k)))), row = RW.el("div", "hours mrow");
      RW.box(row, 440 * k, 120 * k, hw, 200 * k);
      row.innerHTML = rep.hours.slice(0, n).map(function (x) { return '<div class="hcol"><div style="font-size:' + px(34 * k) + ';font-weight:600;opacity:.7">' + RW.hourLabel(x.time) + '</div><div style="margin:' + px(14 * k) + ' 0">' + RW.weatherIcon(x.cond, x.day, RW.n(52 * k)) + '</div><div style="font-size:' + px(41 * k) + ';font-weight:500">' + Math.round(x.temp) + '°</div></div>'; }).join("");
      c.appendChild(row);
    }
    if (tall) {
      var nd = Math.max(0, Math.floor((h - 520 * k) / (82 * k))), list = RW.el("div", "mdays"); RW.box(list, 0, 520 * k, w, h - 520 * k);
      list.innerHTML = rep.days.slice(0, nd).map(function (d) { return '<div class="drow" style="font-size:' + px(41 * k) + ';font-weight:500;height:' + px(82 * k) + '"><span style="width:' + px(140 * k) + '">' + RW.DAYS[d.date.getDay()].slice(0, 3) + '</span>' + RW.weatherIcon(d.cond, true, RW.n(46 * k)) + '<span style="-webkit-box-flex:1;width:0;flex:1"></span><span class="num">' + Math.round(d.low) + "°  " + Math.round(d.high) + '°</span></div>'; }).join("");
      c.appendChild(list);
    }
  }
  function timeRange(e) { return e.allDay ? window.RW.tr("All Day") : RW.shortTime(e.start) + "–" + RW.shortTime(e.end); }
  function agenda(c, k, w, h, columns, skip) {
    var pitch = 122.9 * k, perCol = Math.max(1, Math.floor((h - 28 * k - 92 * k) / pitch) + 1);
    var list = Home.upcoming().slice(skip, skip + perCol * columns), colW = (w - (columns - 1) * 40 * k) / columns;
    if (!list.length && !skip && !Home.hasCalendar()) { line(c, RW.noCalendar.title, 41 * k, 40 * k, 0, w, { weight: 600 }); line(c, RW.noCalendar.tiny, 39 * k, 92 * k, 0, w, { weight: 500, opacity: 0.7 }); }
    else if (!list.length && !skip) line(c, window.RW.tr("No more events"), 41 * k, 40 * k, 0, w, { weight: 500, opacity: 0.7 });
    list.forEach(function (e, i) {
      var x = Math.floor(i / perCol) * (colW + 40 * k), y = 28 * k + (i % perCol) * pitch;
      var bar = RW.el("div", "abar"); RW.box(bar, x, y, 5 * k, 92 * k); bar.style.background = YELLOW; bar.style.borderRadius = px(2.5 * k); c.appendChild(bar);
      line(c, timeRange(e), 39 * k, y + 12 * k, x + 16 * k, colW - 16 * k, { weight: 600, color: YELLOW });
      line(c, e.title, 41 * k, y + 56 * k, x + 16 * k, colW - 16 * k, {});
    });
  }
  function upNext(c, k, w, h) {
    var n = Home.upcoming()[0];
    if (!n && !Home.hasCalendar()) { line(c, window.RW.tr("Up Next"), 48 * k, 10 * k, 0, w, { weight: 600, color: YELLOW }); line(c, RW.noCalendar.title, 41 * k, 80 * k, 0, w, { weight: 600 }); line(c, RW.noCalendar.tiny, 39 * k, 132 * k, 0, w, { weight: 500, opacity: 0.7 }); return; }
    if (!n) { line(c, window.RW.tr("Up Next"), 48 * k, 10 * k, 0, w, { weight: 600, color: YELLOW }); line(c, window.RW.tr("No more events"), 41 * k, 80 * k, 0, w, { weight: 500, opacity: 0.7 }); return; }
    line(c, n.allDay ? window.RW.tr("Today") : RW.shortTime(n.start), 48 * k, 10 * k, 0, w, { weight: 600, color: YELLOW });
    var t = RW.el("div", "clamp3"); RW.box(t, 0, 80 * k, Math.min(w, 413.7 * k), 260 * k); t.style.fontSize = px(64 * k); t.style.fontWeight = 600; t.style.lineHeight = 1.15; t.textContent = n.title; c.appendChild(t);
    if (n.location) line(c, n.location, 41 * k, 353 * k, 0, w, { weight: 500, opacity: 0.7 });
    if (w > 700 * k) { var sub = RW.el("div", "sub"); RW.box(sub, 413.7 * k + 40 * k, 0, w - 453.7 * k, h); c.appendChild(sub); agenda(sub, k, w - 453.7 * k, h, 1, 1); }
  }
  function music(c, k, w, h, wide) {
    // the unified NowPlaying (music.js, MUSIC-ACCOUNTS.md §4): the player HomeMode would control, Music Assistant first
    var n = RW.Music.now(), has = !!n.title, art = 222 * k;
    var tx = wide ? art + 40 * k : 0, ty = wide ? -249 * k : 0;
    // the artwork; something playing without one (and the sample home) gets the generated cover, not a grey square; nothing playing: the speaker
    var real = n.artwork && RW.safeURL(n.artwork) && !(Home.ha && Home.ha.fake);
    var pic = real ? '<img src="' + RW.esc(RW.safeURL(n.artwork)) + '" style="width:100%;height:100%;object-fit:cover;display:block">'
      : has && RW.tileArt ? RW.tileArt(n.title, n.artist) : RW.icon("hifispeaker.fill", RW.n(art * 0.3));
    var a = RW.el("div", "mart", pic); RW.box(a, 1.4 * k, 12.4 * k, art, art); a.style.borderRadius = px(15 * k); a.style.overflow = "hidden"; c.appendChild(a);
    line(c, (has ? n.title : "Music").toUpperCase(), 37 * k, 261.4 * k + ty, tx, w - tx - (wide ? 0 : 60 * k), { weight: 700 });
    line(c, has ? (n.artist || (n.speaker ? n.speaker.name : "")) : window.RW.tr("Nothing Playing"), 37 * k, 303.4 * k + ty, tx, w - tx, { opacity: 0.62 });
    var b = RW.el("div", "mplay", RW.icon(n.isPlaying ? "pause.fill" : "play.fill", RW.n(36 * k)) + '<span style="margin-left:' + px(18 * k) + '">' + (n.isPlaying ? window.RW.tr("Pause") : window.RW.tr("Play")) + '</span>');
    RW.box(b, tx, 351.4 * k + ty, 218 * k, 85 * k); b.style.fontSize = px(45 * k); b.style.paddingLeft = px(34 * k); b.style.borderRadius = px(42.5 * k); b.setAttribute("data-play", "1");
    if (!n.can.playPause) b.style.opacity = 0.4;
    c.appendChild(b);
    var note = RW.el("div", "gl", RW.icon("hifispeaker.fill", RW.n(62 * k))); note.style.color = YELLOW; RW.box(note, w - 62 * k, 11.4 * k, 62 * k, 62 * k); c.appendChild(note);
  }
  RW.setHandsDial = function (svg,d) {
    d=d||new Date(); var m = d.getMinutes() + d.getSeconds() / 60, h = (d.getHours() % 12) + m / 60;
    var g = svg.querySelectorAll("g.hh, g.hm"); if (g.length < 2) return;
    g[0].setAttribute("transform", "rotate(" + (h * 30).toFixed(2) + ")"); g[1].setAttribute("transform", "rotate(" + (m * 6).toFixed(2) + ")");
  };

  function tap(face, t, u) {
    var it = t.it, rect = { x: t.x, y: t.y, w: t.w, h: t.h }, map = { dial: "worldClock", month: "calendar", agenda: "calendar", upNext: "calendar", date: "calendar", weather: "weather", sun: "weather" };
    if (it.kind === "scene") { var sc = RW.sceneOf(it); if (sc) { Home.run(sc); face.flash(t); } return; }
    if (it.kind === "accessory") { var a = RW.accOf(it); if (a) { if (RW.AccessoryControls) RW.AccessoryControls.quick(a,rect); else Home.toggle(a); } return; }
    if (it.kind === "group" || it.kind === "room") { RW.toggleAll(RW.members(it)); return; }
    if (it.kind === "music") { RW.Music.playPause(); return; }
    if (map[it.kind]) RW.App.openScreen(map[it.kind], rect);
  }
  RW.Modular = { draw: draw, tap: tap, YELLOW: YELLOW0, colors: colors };
})();
