/* HomeMode Web: what a Home Modular / Plus tile draws (GridTiles.swift). Every number is the native one, in canvas points;
   a tile lays out from its real width and height, the span only picks the layout tier. */
(function () {
  "use strict";
  var RW = window.RW, Home = RW.Home, TT = RW.TileText, G = RW.Grid, px = RW.px, icon = RW.icon;
  var CELL = 315, CORNER = 57;

  /* ---------- untrusted strings into the page (security review H1) ----------
     Names, states and pictures come from Home Assistant (and its integrations) or from the user: text goes in with textContent or
     RW.esc, pictures only through RW.cssURL / RW.coverEl, which accept http(s), data:image, blob: and same-origin paths, quote
     them and refuse anything else (javascript:, a url(") breakout, markup). */
  RW.safeURL = function (u) {
    var s = String(u == null ? "" : u).replace(/^\s+|\s+$/g, "");
    if (!s) return "";
    var ok = /^https?:\/\//i.test(s) || /^data:image\/(png|jpe?g|gif|webp|svg\+xml)[;,]/i.test(s) || /^blob:/i.test(s) || (/^\/(?!\/)/.test(s)) || (!/^[a-z][a-z0-9+.\-]*:/i.test(s) && !/^\/\//.test(s));
    if (!ok) return "";
    // characters that could end the url(...) or the attribute are percent-encoded, never passed through
    return s.replace(/["'()\\<>\s`]/g, function (ch) { return "%" + ("0" + ch.charCodeAt(0).toString(16)).slice(-2).toUpperCase(); });
  };
  RW.cssURL = function (u) { var s = RW.safeURL(u); return s ? 'url("' + s + '")' : "none"; };
  /** A Home Assistant picture (entity_picture, media artwork, a camera) as a CSS url, through pages.js RW.safeImage (the shared
      allowlist: its /… path through the add-on, http(s), data:image) when it is there; "none" for anything else. */
  RW.haCSS = function (raw) { if (RW.safeImage) return RW.safeImage(raw) || "none"; return RW.cssURL(RW.haImage ? RW.haImage(raw) : raw); };
  /** A picture filling its box, cropped like cover, set through element.style (never through markup). */
  RW.coverEl = function (u, extra, ha) {
    var e = RW.el("div", "cover"), st = e.style;
    st.position = "absolute"; st.left = st.top = "0"; st.width = st.height = "100%";
    st.backgroundImage = ha ? RW.haCSS(u) : RW.cssURL(u); st.backgroundSize = "cover"; st.backgroundPosition = "50% 50%"; st.backgroundRepeat = "no-repeat";
    if (extra) for (var k in extra) st[k] = extra[k];
    return e;
  };
  /** A colour only if it is one (hex, rgb/rgba/hsl, a plain name), else the fallback. */
  RW.safeColor = function (c, fallback) { var s = String(c == null ? "" : c); return /^(#[0-9a-f]{3,8}|(rgb|rgba|hsl|hsla)\([0-9.,%\s]+\)|[a-z]{3,20})$/i.test(s) ? s : (fallback || "currentColor"); };

  /* glyph box per font size: the native glyphs are SF Symbols at a font size; these boxes match their drawn height */
  // the real SF Symbols (sf-symbols.js) are drawn at their own font size: no per-glyph correction (the factors suited the old drawings)
  var GLYPH_SCALE = {};
  function glyph(name, font, cx, cy, extraCls) {
    var box = font * (GLYPH_SCALE[name] || 1.28);
    var e = RW.el("div", "gl" + (extraCls ? " " + extraCls : ""), icon(name, RW.n(box)));
    RW.box(e, cx - box / 2, cy - box / 2, box, box);
    return e;
  }
  RW.glyph = glyph;

  function tier(sw, sh) { return sw >= 3 && sh >= 3 ? "large" : sw >= 2 && sh >= 2 ? "medium" : sw >= 2 ? "wide" : sh >= 2 ? "tall" : "small"; }
  function Box(c) {
    var sw = c.p.w, sh = c.p.h, w = c.w, h = c.h;
    var u = Math.max(1, Math.min(w / sw, h / sh)), corner = TT.inset(u, c.k);
    return { w: w, h: h, u: u, corner: corner, pad: corner * 0.6, iw: Math.max(1, w - 1.2 * corner), ih: Math.max(1, h - 1.2 * corner), tier: tier(sw, sh), f: function (x) { return Math.max(TT.secondary, x * u); } };
  }

  /* ---------- TileText (GridTiles.swift), the quality bar's fitting rules ----------
     Ported to the letter (homeview-ipad/docs/TILES-SPEC.md §4); they replace util.js's shorter versions for every caller. */
  var NBSP = " ";
  TT.fit = function (s, size, bold, avail, wrap, floor) {
    if (wrap == null) wrap = true;
    var w = RW.tw(s, size, bold ? 600 : 400);
    // the break is placed explicitly (twoLines), so a two-line decision always draws two lines: no shrink zone, one size per row
    if (w <= avail) return { size: size, lines: 1 };
    var lo = Math.min(1, Math.max(0.8, (floor || 0) / Math.max(1, size))), f = avail / w;
    if (f >= lo) return { size: size * f, lines: 1 };
    if (wrap && s.indexOf(" ") >= 0) {
      var longest = 0;
      s.split(" ").forEach(function (x) { longest = Math.max(longest, RW.tw(x, size * lo, bold ? 600 : 400)); });
      if (longest <= avail) return { size: size * lo, lines: 2 };
    }
    return { size: size * lo, lines: 1 };   // truncated at a word by the caller
  };
  /** Two lines at most, broken between words; a third line's worth is cut at a word with "…" (never mid-word). */
  TT.twoLines = function (s, size, bold, width) {
    var words = s.split(" "), lines = [], cur = "";
    words.forEach(function (w) { var next = cur ? cur + " " + w : w; if (!cur || RW.tw(next, size, bold ? 600 : 400) <= width * 1.02) cur = next; else { lines.push(cur); cur = w; } });
    if (cur) lines.push(cur);
    if (lines.length <= 2) return lines.join("\n");
    var second = lines[1].split(" ");
    while (second.length > 1 && RW.tw(second.join(" ") + "…", size, bold ? 600 : 400) > width) second.pop();
    return lines[0] + "\n" + second.join(" ") + "…";
  };
  /** One line cut after a whole word with "…"; a single word longer than the line is left to shrink. */
  TT.cutWords = function (s, size, bold, width) {
    if (RW.tw(s, size, bold ? 600 : 400) <= width) return s;
    var w = s.split(" ");
    if (w.length < 2) return s;
    while (w.length > 1) { w.pop(); var t = w.join(" ") + "…"; if (RW.tw(t, size, bold ? 600 : 400) <= width) return t; }
    return w[0];
  };
  /** A one-line label shortened at a word boundary: the reading after the last bullet kept ("Living Room • 70°"), then the
      first part of a compound name ("Kitchen/Dining" → "Kitchen"), then trailing words dropped, then the last word; "" if nothing fits. */
  TT.oneLine = function (s, size, bold, width) {
    var wt = bold ? 600 : 400, fits = function (t) { return RW.tw(t, size, wt) <= width; };
    if (fits(s)) return s;
    var seps = [NBSP + "•" + NBSP, " • ", NBSP + "·" + NBSP, " · "];
    for (var i = 0; i < seps.length; i++) {
      var at = s.lastIndexOf(seps[i]);
      if (at > 0) {
        var head = s.slice(0, at), tail = s.slice(at), sh = TT.oneLine(head, size, bold, Math.max(1, width - RW.tw(tail, size, wt))); if (sh) return sh + tail;
        // no room for any of the room: the state alone ("Bedroom · 30% Open" → "30% Open"), never the room without its state
        var alone = tail.slice(seps[i].length).replace(/^\s+|\s+$/g, ""); if (alone && fits(alone)) return alone;
      }
    }
    var cands = [], seg = (s.split(/[\/&·•,(]/)[0] || "").replace(/^\s+|\s+$/g, "");
    if (seg && seg !== s) cands.push(seg);
    [seg, s].forEach(function (base) { var w = base.split(" "); while (w.length > 1) { w.pop(); cands.push(w.join(" ").replace(/^[\s\/&·•,\-–]+|[\s\/&·•,\-–]+$/g, "")); } });
    var lw = seg.split(" "); if (lw.length > 1) cands.push(lw[lw.length - 1]);
    for (var j = 0; j < cands.length; j++) if (cands[j] && fits(cands[j])) return cands[j];
    return "";
  };
  /** Lines a title really takes: fit's two lines only when the explicit break makes two (twoLines allows 2% over the width, so a
      title fit just missed stays one line instead of rising with nothing under it). */
  TT.titleLines = function (s, size, avail) {
    if (TT.fit(s, size, true, avail, true, size).lines !== 2) return 1;
    return TT.twoLines(s, size, true, avail).indexOf("\n") >= 0 ? 2 : 1;
  };
  /** "AQI 42 · Good" never breaks before its separator. */
  TT.glue = function (s) { return String(s == null ? "" : s).split(" · ").join(NBSP + "·" + NBSP).split(" • ").join(NBSP + "•" + NBSP); };
  /** The name without its room, also a part of a compound room ("Kitchen Island Pendant" in "Kitchen/Dining" → "Island Pendant");
      null when the name is the room or the room and a number (the caller shows the state instead). */
  TT.shortName = function (name, room) {
    var n = String(name || "").replace(/^\s+|\s+$/g, ""), r = String(room || "").replace(/^\s+|\s+$/g, "");
    if (!n) return null;
    if (!r) return n;
    var parts = [r];
    r.split(/[\/&·,+]/).forEach(function (x) { x.split(" and ").forEach(function (y) { y = y.replace(/^\s+|\s+$/g, ""); if (y) parts.push(y); }); });
    parts.sort(function (a, b) { return b.length - a.length; });
    var fold = function (x) { return x.toLowerCase().replace(/[̀-ͯ]/g, ""); };
    var nf = fold(n.normalize ? n.normalize("NFD") : n);
    for (var i = 0; i < parts.length; i++) {
      var pf = fold(parts[i].normalize ? parts[i].normalize("NFD") : parts[i]);
      if (nf.indexOf(pf) !== 0) continue;
      var after = n.slice(parts[i].length);
      if (/^[\s0-9]*$/.test(after)) return parts[i] === r ? null : n;
      if (after.charAt(0) !== " " && after.charAt(0) !== NBSP) continue;
      var rest = after.replace(/^[\s \-–—·:_,]+|[\s \-–—·:_,]+$/g, "");
      if (rest) return rest;
    }
    return n;
  };
  /** The side inset's share of the corner radius for a small tile's words: Plus 0.55; a Plus cell shorter than 0.8 of its width 0.4. */
  TT.sideFactor = function (dense, w, h) { return dense ? (h < w * 0.8 ? 0.4 : 0.55) : 1; };

  /* ---------- TileLabels / HMLabel (§3) ---------- */
  /** Title over subtitle, the stack anchored at the subtitle's last line (`top` = a one-line title's ink top), so a row shares its
      baseline and extra lines grow upward. lines = [title lines, subtitle lines] from layout(). */
  function labels(root, o) {
    var tS = o.tSize, sS = o.sSize, lines = o.lines || [1, 1], pT = tS * 1.193, pS = sS * 1.193;
    var title = TT.glue(o.title), sub = TT.glue(o.subtitle);
    var subFloor = Math.min(1, Math.max(0.85, (o.dense ? TT.denseSecondary : TT.secondary) / sS)), titleMin = Math.min(1, Math.max(0.8, TT.body / tS));
    var shownT = lines[0] === 2 ? TT.twoLines(title, tS, true, o.avail) : TT.cutWords(title, tS * titleMin, true, o.avail);
    var tSize = lines[0] === 1 ? Math.max(tS * titleMin, Math.min(tS, tS * o.avail / Math.max(1, RW.tw(shownT, tS, 600)))) : tS;
    var shownS = o.shorten !== false && lines[1] === 1 ? TT.oneLine(sub, sS * subFloor, false, o.avail) : sub;
    var sSize = lines[1] === 1 ? Math.max(sS * subFloor, Math.min(sS, sS * o.avail / Math.max(1, RW.tw(shownS, sS, 400)))) : sS;
    if (lines[1] === 2) {   // two lines: each word fits its line ("Available" on a narrow upright Plus cell), down to the floor
      var longest = 0; sub.split(/[\s ]+/).forEach(function (x) { longest = Math.max(longest, RW.tw(x, sS, 400)); });
      if (longest > o.avail) sSize = Math.max(sS * subFloor * 0.85, sS * o.avail / longest);
    }
    var subTop = o.top + tS * 0.705 + o.gap - (lines[1] - 1) * pS, titleTop = o.top - (lines[0] - 1) * pT - (lines[1] - 1) * pS;
    // the label band starts at the top of the title's line box: a tap from there down opens the page (face.js inBand)
    root.bandTop = titleTop - (0.952 - 0.7046) * tS;
    root.titleTop = titleTop; root._hvFullTitle = String(o.title);   // the whole name, for the accessible label (never the cut form)
    var te = RW.textBox(shownT, { x: o.x, top: titleTop, w: o.avail, size: tSize, weight: 600, lines: lines[0], opacity: o.titleOpacity });
    if (lines[0] === 2) te.style.whiteSpace = "pre-line";
    te.setAttribute("data-role", "title"); root.appendChild(te);
    var se = RW.textBox(shownS, { x: o.x, top: subTop, w: o.avail, size: sSize, weight: 400, lines: lines[1], opacity: o.subOpacity == null ? 0.6 : o.subOpacity });
    if (lines[1] === 2 && sub.indexOf("\n") >= 0) se.style.whiteSpace = "pre-line";   // an explicit break ("5 Lights On\n1 Unlocked")
    else if (lines[1] !== 2 && shownS.indexOf("\n") >= 0) se.textContent = shownS.split("\n")[0];
    se.setAttribute("data-role", "subtitle"); root.appendChild(se);
  }
  /** HMLabel.layout: the glyph's place and scale and the line counts. A two-line title, or a row with one (rowWraps), takes the
      raised place: the glyph keeps Apple's gap if there is room, then the gap closes to 20 pt, then the glyph shrinks (to 0.5).
      keepGlyph (values and art): the glyph never shrinks for a title; a two-line subtitle may shrink it to 0.75. */
  function layout(o) {
    var wantT = o.oneLine ? 1 : TT.titleLines(TT.glue(o.title), o.tSize, o.avail);
    var wantS = TT.fit(TT.glue(o.subtitle), o.sSize, false, o.avail, true, o.sSize).lines;
    var pT = o.tSize * 1.193, pS = o.sSize * 1.193, top = o.top, c0 = o.c0, gH = o.glyphH, ceiling = o.ceiling;
    var natural = top - (c0 + gH / 2), gapMin = Math.min(20, natural);
    function place(extra, shrink, floor) {
      floor = floor || 0.5;
      var roomy = top - extra - natural - gH >= ceiling - 0.5;
      var bottom = top - extra - (roomy ? natural : Math.max(gapMin, Math.min(natural, top - extra - gH - ceiling)));
      var scale = shrink ? Math.min(1, (bottom - ceiling) / gH) : 1;
      if (scale < (shrink ? floor : 1) - 0.001 || bottom - gH * scale < ceiling - 0.5) return null;
      return [Math.min(c0, bottom - gH * scale / 2), scale];
    }
    var pl;
    if (o.keepGlyph) {
      if (wantT === 2 && (pl = place(pT, false))) return { centre: pl[0], scale: 1, lines: [2, 1] };
      if (wantS === 2 && o.wrapSub !== false && (pl = place(pS, true, 0.75))) return { centre: pl[0], scale: pl[1], lines: [1, 2] };
      return { centre: c0, scale: 1, lines: [1, 1] };
    }
    // an empty-state line ("Not Available", "No Accessories") never loses words: it takes two lines, the glyph rising or shrinking
    if (o.wrapSub && wantT !== 2 && (pl = place(pS, true))) return { centre: pl[0], scale: pl[1], lines: [1, 2] };
    if (o.wrapSub && wantT === 2 && (pl = place(pT + pS, true))) return { centre: pl[0], scale: pl[1], lines: [2, 2] };   // "Desk / Lamp / No / Response"
    if ((wantT === 2 || o.rowWraps) && (pl = place(pT, true))) return { centre: pl[0], scale: pl[1], lines: [wantT, 1] };
    return { centre: c0, scale: 1, lines: [1, 1] };
  }
  /** A small tile's glyph, title and subtitle (HMLabel). drawGlyph(cx, cy, scale, s, sy) appends the glyph.
      o: { oneLine, keepGlyph, glyphSize (Apple px of a 315 tile, art), shorten } */
  var EMPTY_LINE = /^(No|Not|Add)\s|Unavailable$|No Response$/;
  function hmLabel(root, c, title, subtitle, on, drawGlyph, o) {
    if (o === true || o === false) o = { oneLine: o };
    o = o || {};
    var w = c.w, h = c.h, sy = h / CELL, s = Math.min(w, h) / CELL, t = Math.sqrt(s);
    var inset = TT.inset(w, c.k) * TT.sideFactor(c.k < 0.8, w, h), insetV = TT.inset(h, c.k);
    var top = Math.min(191 * sy, h - insetV - (33.5 * 0.705 + 19.5 + 34 * 0.705) * t);
    var avail = Math.max(20, w - 2 * inset), tS = 33.5 * t, sS = 34 * t;
    var gH = (o.glyphSize || 84) * (o.glyphSize ? sy : s);
    // an empty state that one line would cut to its first word ("Scene / Not") wraps instead
    var subFloor = Math.min(1, Math.max(0.85, (c.k < 0.8 ? TT.denseSecondary : TT.secondary) / sS)), gs = TT.glue(subtitle);
    var wrapSub = o.wrapSub != null ? o.wrapSub : (EMPTY_LINE.test(String(subtitle || "")) && TT.oneLine(gs, sS * subFloor, false, avail) !== gs);
    var st = layout({ title: title, subtitle: subtitle, oneLine: o.oneLine, keepGlyph: o.keepGlyph, wrapSub: wrapSub, rowWraps: !!c.rowWraps, top: top, avail: avail, tSize: tS, sSize: sS,
      // the glyph never rises closer to the top than the tile's own margin (it shrinks instead): a row with a two-line name had
      // every glyph pressed to the top edge on a 5-row Plus (the owner: "the light icons and stuff is too high")
      c0: Math.min(104 * sy, top * 0.545), glyphH: gH, ceiling: insetV * 0.85 });
    drawGlyph(w / 2, st.centre, st.scale, s, sy);
    labels(root, { title: title, subtitle: subtitle, x: w / 2, top: top, avail: avail, tSize: tS, sSize: sS, gap: 19.5 * t, subOpacity: on ? 0.5 : 0.6, lines: st.lines, dense: c.k < 0.8, shorten: o.shorten });
  }
  /** The words a small tile's label stack draws (for the row check), or null for kinds without one. */
  function labelTitle(it) {
    switch (it.kind) {
      case "accessory": var a = accOf(it); if (!a) return window.RW.tr("Accessory"); var lt = RW.labels(a).title; return a.kind === "garage" && /^(door|gate)$/i.test(lt) && a.name ? a.name : lt;
      case "scene": var sc = sceneOf(it); return sc ? sc.name : window.RW.tr("Scene");
      case "group": case "room": return groupName(it);
      case "homeApp": return window.RW.tr("Home");
      default: return null;
    }
  }
  /** tileRowWraps: does another one-row tile in this tile's row need a two-line title? Then this tile takes the same raised glyph
      place, so a row's glyphs and titles line up (and rows without a long name keep Apple's glyph). */
  RW.tileRowWraps = function (face, p, items, placed) {
    if (p.h !== 1) return false;
    for (var i = 0; i < placed.length; i++) {
      var q = placed[i]; if (q.row !== p.row || q.h !== 1 || q.id === p.id) continue;
      var title = labelTitle(items[q.index]); if (title == null) continue;
      var r = G.rect(face.geo, q.col, q.row, q.w, q.h), tt = Math.sqrt(Math.min(r.w, r.h) / CELL);
      var avail = Math.max(20, r.w - 2 * TT.inset(r.w, face.k) * TT.sideFactor(face.k < 0.8, r.w, r.h));
      if (TT.titleLines(TT.glue(title), 33.5 * tt, avail) === 2) return true;
    }
    return false;
  };
  RW.hmLabel = hmLabel; RW.tileLabels = labels;

  /* ---------- an accessory's own glyph (owner: "the light icons and stuff look bad") ----------
     Native picks from the entity: its own Home Assistant icon first (mdi names mapped to the nearest SF Symbol), then its device
     class, then words in its name, and the plain bulb only last. Media players: a TV, an Apple-TV-style box, a HomePod or a
     speaker, from the device class, the icon, the model or the name. RW.symbol (data.js) is wrapped, so every page shows the same. */
  // plus.circle.fill for the photo tile's "Add Photo Here" (the plus is wound against the disc, so it is a hole)
  RW.addIcons({ "rw.mediabox": "M5.6 8.2h12.8c1.5 0 2.6 1.2 2.6 2.6v3.6c0 1.4-1.1 2.6-2.6 2.6H5.6C4.2 17 3 15.8 3 14.4v-3.6c0-1.4 1.2-2.6 2.6-2.6zm.9 3.3a1.1 1.1 0 1 0 0 2.2a1.1 1.1 0 1 0 0-2.2z" });
  /* A-IC-03: an explicit mdi -> symbol table for the common Home Assistant device icons, plus a logged
     miss (iconAttr) instead of silently approximating an unmapped name. Everything maps to the hand-drawn
     family (icons.js and sf-symbols.js); semantically near misses were preferred over look-alikes. */
  var MDI = { "lamp": "lamp.table.fill", "lamp-outline": "lamp.table.fill", "floor-lamp": "lamp.floor.fill", "floor-lamp-outline": "lamp.floor.fill", "floor-lamp-torchiere": "lamp.floor.fill",
    "floor-lamp-dual": "lamp.floor.fill", "floor-lamp-variant": "lamp.floor.fill", "desk-lamp": "lamp.desk.fill", "table-lamp": "lamp.table.fill", "wall-lamp": "lamp.table.fill", "outdoor-lamp": "lamp.table.fill",
    "ceiling-light": "lamp.ceiling.fill", "ceiling-light-outline": "lamp.ceiling.fill", "ceiling-light-multiple": "lamp.ceiling.fill", "led-strip": "light.strip.2.fill", "led-strip-variant": "light.strip.2.fill",
    "string-lights": "light.strip.2.fill", "light-recessed": "light.recessed.fill", "chandelier": "chandelier.fill", "lightbulb-group": "lightbulb.2.fill", "lightbulb-group-outline": "lightbulb.2.fill",
    "lightbulb-multiple": "lightbulb.2.fill", "lightbulb": "lightbulb.fill", "lightbulb-outline": "lightbulb.fill", "light-pack": "lightbulb.2.fill",
    "pendant-light": "light.cylindrical.ceiling.fill", "track-light": "light.recessed.fill", "wall-sconce": "light.cylindrical.ceiling.fill", "television": "tv.fill", "television-classic": "tv.fill",
    "monitor": "tv.fill", "led-variant-on": "lightbulb.led.fill", "speaker": "hifispeaker.fill", "speaker-wireless": "hifispeaker.fill", "speaker-multiple": "hifispeaker.2.fill",
    "soundbar": "hifispeaker.fill", "audio-video": "hifispeaker.fill", "receiver": "hifispeaker.fill", "cast-audio": "hifispeaker.fill", "apple": "rw.mediabox",
    "ceiling-fan": "fan.ceiling.fill", "ceiling-fan-light": "fan.ceiling.fill", "fan": "fan.fill", "fan-box": "fan.fill", "fan-oscillating": "fan.fill",
    "thermostat": "thermometer.medium", "home-thermometer": "thermometer.medium", "thermometer": "thermometer.medium", "thermometer-lines": "thermometer.medium",
    "thermostat-cooling": "thermometer.snowflake", "thermostat-heating": "thermometer.high", "air-conditioner": "thermometer.snowflake",
    "air-purifier": "air.purifier.fill", "air-filter": "air.purifier.fill", "humidifier": "humidifier.and.droplets.fill", "humidifier-off": "humidifier.and.droplets.fill", "dehumidifier": "water.waves",
    "blinds": "blinds.horizontal.closed", "blinds-open": "blinds.horizontal.open", "blinds-horizontal": "blinds.horizontal.closed", "blinds-vertical": "blinds.horizontal.closed",
    "curtains": "blinds.horizontal.closed", "curtains-open": "blinds.horizontal.open", "shade": "blinds.horizontal.closed", "shade-closed": "blinds.horizontal.closed", "awning": "blinds.horizontal.closed",
    "lock": "lock.fill", "lock-open": "lock.open.fill", "door-lock": "lock.fill", "door-lock-open": "lock.open.fill",
    "garage": "door.garage.closed", "garage-variant": "door.garage.closed", "door": "door.left.hand.closed", "door-open": "door.left.hand.open",
    "doorbell": "video.doorbell.fill", "doorbell-video": "video.doorbell.fill", "camera": "video.fill", "cctv": "video.fill", "video-camera": "video.fill", "video": "video.fill",
    "motion-sensor": "figure.walk.motion", "occupancy-sensor": "figure.stand", "smoke-detector": "smoke.fill", "smoke-sensor": "smoke.fill",
    "carbon-monoxide": "carbon.dioxide.cloud.fill", "carbon-dioxide": "carbon.dioxide.cloud.fill",
    "battery": "battery.75percent", "battery-charging": "battery.100percent",
    "washing-machine": "washer.fill", "tumble-dryer": "dryer.fill", "dryer": "dryer.fill", "dishwasher": "dishwasher.fill",
    "robot-vacuum": "robotic.vacuum.fill", "vacuum": "robotic.vacuum.fill", "vacuum-robot": "robotic.vacuum.fill",
    "power": "powerplug.fill", "power-plug": "powerplug.fill", "power-plug-off": "powerplug.fill", "power-socket": "powerplug.fill", "power-socket-us": "powerplug.fill",
    "light-switch": "powerplug.fill", "switch": "powerplug.fill", "electric-switch": "powerplug.fill",
    "alarm-bell": "bell.fill", "alarm-bell-outline": "bell.fill", "siren": "bell.fill", "bell": "bell.fill", "bell-ring": "bell.fill",
    "car": "car.fill", "car-electric": "car.fill", "car-estate": "car.fill",
    "coffee": "cup.and.saucer.fill", "coffee-maker": "cup.and.saucer.fill" };
  var NAMEGLYPH = [[/\bdesk lamp\b|\bdesk\b/i, "lamp.desk.fill"], [/\bfloor lamp\b|\bfloor\b/i, "lamp.floor.fill"], [/\blamp\b/i, "lamp.table.fill"],
    [/light ?strip|\bstrip\b|\bled\b|backlight/i, "light.strip.2.fill"], [/\btv\b|television/i, "tv.fill"], [/chandelier/i, "chandelier.fill"], [/pendant/i, "light.cylindrical.ceiling.fill"],
    [/ceiling/i, "lamp.ceiling.fill"], [/recessed|downlight|spot/i, "light.recessed.fill"], [/\bbulb\b/i, "lightbulb.fill"]];
  function attrOf(id) { var s = Home.states && Home.states[id]; return (s && s.attributes) || {}; }
  var MDI_SEEN = {};
  function iconAttr(a) {
    var ic = String(attrOf(a.id).icon || "");
    if (!/^mdi:/.test(ic)) return null;
    var name = ic.slice(4), sym = MDI[name];
    if (!sym && !MDI_SEEN[name]) {
      MDI_SEEN[name] = 1;
      if (window.console && console.warn) console.warn("HomeMode: no symbol mapped for mdi:" + name + "; add it to the MDI table in js/tiles.js");
    }
    return sym || null;
  }
  /** A media player's kind of device: "tv", "box" (Apple TV and its like), "homepod" or "speaker". */
  function mediaType(a) {
    var at = attrOf(a.id), dc = at.device_class, txt = (a.name + " " + (at.model || "") + " " + (at.app_name || "")).toLowerCase(), ic = String(at.icon || "");
    if (/apple ?tv|chromecast|fire ?tv|roku|shield|tv box|streamer/.test(txt) || ic === "mdi:apple") return "box";
    if (dc === "tv" || /\btv\b|television|bravia|lg webos|samsung/.test(txt) || /television|monitor/.test(ic)) return "tv";
    if (/homepod/.test(txt)) return "homepod";
    return "speaker";
  }
  function smartGlyph(a) {
    if (!a) return null;
    if (a.kind === "light") { var m = iconAttr(a); if (m) return m; for (var i = 0; i < NAMEGLYPH.length; i++) if (NAMEGLYPH[i][0].test(a.name)) return NAMEGLYPH[i][1]; return "lightbulb.fill"; }
    if (a.kind === "media") return ({ tv: "tv.fill", box: "rw.mediabox", homepod: "homepod.fill", speaker: "hifispeaker.fill" })[mediaType(a)];
    if (a.kind === "fan" || a.kind === "outlet") return iconAttr(a);
    return null;
  }
  var baseSymbol = RW.symbol;
  RW.symbol = function (a) { return smartGlyph(a) || baseSymbol(a); };
  RW.accGlyph = smartGlyph;

  /** A media player's name (owner's real home: "Living Room (2) · Idle"): Home Assistant's duplicate suffix " (2)" dropped, the
      room (its own, or any of the home's rooms it starts with) never repeated; a name that was only the room becomes the device's
      model or what it is (TV, Apple TV, HomePod, Speaker). Subtitle: what's playing, else the state. Two that still read alike
      get their model, else their room, else a number. */
  RW.mediaLabels = function (a, siblings) {
    var at = attrOf(a.id), raw = String(a.name || "").replace(/\s*\(\d+\)\s*$/, ""), n = raw, rooms = [a.room].concat(Home.rooms || []);
    for (var i = 0; i < rooms.length; i++) { if (!rooms[i] || rooms[i] === "Other") continue; var sh = TT.shortName(n, rooms[i]); if (sh === null) { n = ""; break; } if (sh !== n) { n = sh; break; } }
    var model = String(at.model || "").replace(/^\s+|\s+$/g, ""), type = mediaType(a);
    if (!n) n = model || ({ tv: window.RW.tr("TV"), box: "Apple TV", homepod: "HomePod", speaker: window.RW.tr("Speaker") })[type];
    var st = attrOf(a.id), state = (Home.states[a.id] || {}).state, playing = state === "playing" || state === "paused";
    var sub = !a.reachable ? window.RW.tr("No Response") : playing && a.mediaTitle ? a.mediaTitle : ({ idle: window.RW.tr("Idle"), off: window.RW.tr("Off"), standby: window.RW.tr("Standby"), on: window.RW.tr("On"), paused: window.RW.tr("Paused"), playing: window.RW.tr("Playing"), buffering: window.RW.tr("Loading…") })[state] || window.RW.tr("Idle");
    if (siblings) {
      var same = siblings.filter(function (b) { return b.id !== a.id && RW.mediaLabels(b).title === n; });
      if (same.length) {
        if (model && n.toLowerCase().indexOf(model.toLowerCase()) < 0) n = n + " " + model;
        else if (a.room && a.room !== "Other" && same.some(function (b) { return b.room !== a.room; })) n = n + " · " + a.room;
        else { var all = [a].concat(same).sort(function (x, y) { return x.id < y.id ? -1 : 1; }); n = n + " " + (all.indexOf(a) + 1); }
      }
    }
    void st;
    return { title: n, subtitle: sub };
  };

  /* ---------- the kinds ---------- */
  var T = {};

  /* ---------- the temperature hero (HeroTile) ----------
     Source order (TILES-SPEC §6): the tile's pick (a thermostat or a temperature sensor), the home's main thermostat, the best
     live temperature sensor (an indoor one in a main room, any indoor one, an outdoor one only if it is the only one), the
     weather ("Outside"), else "--" over "Temperature / No Sensor". Never another kind of tile. */
  var MAIN_ROOMS = ["living", "family", "main", window.RW.tr("great room"), "lounge"], OUTDOOR = ["outdoor", "outside", "exterior", "garden", "yard", "patio", "porch", "balcony"];
  function tempSensors() { return Home.accessories.filter(function (a) { return a.kind === "sensor" && a.sensorType === "temperature"; }); }
  function isOutdoor(a) { var n = (a.name + " " + a.room).toLowerCase(); return OUTDOOR.some(function (w) { return n.indexOf(w) >= 0; }); }
  function humidityFor(a) {
    if (a.humidity != null) return a.humidity;
    var h = Home.accessories.filter(function (x) { return x.kind === "sensor" && x.sensorType === "humidity" && x.room === a.room && x.humidity != null; })[0];
    return h ? h.humidity : null;
  }
  function heroSource(param) {
    var ths = Home.thermostats, sens = tempSensors(), i;
    if (param) {
      for (i = 0; i < ths.length; i++) if (ths[i].id === param) return { kind: "thermostat", t: ths[i] };
      for (i = 0; i < sens.length; i++) if (sens[i].id === param) return { kind: "sensor", a: sens[i] };
    }
    if (Home.thermostat) return { kind: "thermostat", t: Home.thermostat };
    var live = sens.filter(function (a) { return a.temperature != null; }), indoor = live.filter(function (a) { return !isOutdoor(a); });
    var best = indoor.filter(function (a) { var r = a.room.toLowerCase(); return MAIN_ROOMS.some(function (m) { return r.indexOf(m) >= 0; }); })[0] || indoor[0] || (live.length === 1 ? live[0] : null);
    if (best) return { kind: "sensor", a: best };
    if (Home.weather && Home.weather.temp != null) return { kind: "outdoor", w: Home.weather };
    return { kind: "none" };
  }
  RW.heroSource = heroSource;
  /** The Change… list for the hero: Automatic, the thermostats, then the temperature sensors ("Room · short name"). */
  RW.heroChoices = function () {
    return [{ param: null, title: window.RW.tr("Automatic") }].concat(Home.thermostats.map(function (t) { return { param: t.id, title: t.name, detail: t.room }; }),
      tempSensors().map(function (s) { return { param: s.id, title: s.room ? s.room + " · " + (TT.shortName(s.name, s.room) || s.name) : s.name, detail: s.temperature != null ? Math.round(s.temperature) + "°" : window.RW.tr("No Response") }; }));
  };
  /** The kind's title in catalogues: "Thermostat" with a climate entity, else "Temperature". */
  RW.heroTitle = function () { return Home.thermostats.length ? window.RW.tr("Thermostat") : window.RW.tr("Temperature"); };
  function heroReading(src) {
    var deg = function (v) { return Math.round(v) + "°"; };
    if (src.kind === "sensor") {
      var a = src.a, sh = TT.shortName(a.name, a.room), title = sh && !/temp/i.test(sh) && sh.length <= 18 ? sh : window.RW.tr("Temperature"), hum = humidityFor(a);
      return { value: a.reachable && a.temperature != null ? deg(a.temperature) : "--", title: title, subtitle: (a.room || window.RW.tr("Indoor")) + (hum != null ? " • " + Math.round(hum) + "%" : "") + (a.reachable ? "" : window.RW.tr(" • No Response")) };
    }
    if (src.kind === "outdoor") {
      var w = src.w, d0 = w.days && w.days[0], hi = w.high != null ? w.high : d0 ? d0.high : null, lo = w.low != null ? w.low : d0 ? d0.low : null;
      return { value: deg(w.temp), title: window.RW.tr("Outside"), subtitle: (w.place || window.RW.tr("Weather")) + (hi != null ? " • H:" + deg(hi) + " L:" + deg(lo) : "") };
    }
    return { value: "--", title: window.RW.tr("Temperature"), subtitle: window.RW.tr("No Sensor") };
  }
  T.thermostat = function (c, root) {
    var src = heroSource(c.it.param);
    var w = c.w, h = c.h, big = 2 * CELL + 18.4, s = Math.min(w, h) / big, sy = h / big, inset = TT.inset(w, c.k), ts = s < 1 ? Math.sqrt(s) : s;
    var labelTop = Math.min(545 * sy - 22 * ts, h - TT.inset(h, c.k) - (44 + 34.5 * 0.705) * ts);
    if (src.kind !== "thermostat") {
      // a reading, not a control: the hero's value and labels in the same places, no steppers; a tap opens the sensor or Weather
      var rd = heroReading(src);
      root.style.color = c.dark ? "rgba(0,0,0,.78)" : "#fff";
      var rv = heroValue(rd.value, w, inset, s, sy, null);
      rv.setAttribute("data-role", "value"); root.appendChild(rv);
      labels(root, { title: rd.title, subtitle: rd.subtitle, x: w / 2, top: labelTop, avail: Math.max(20, w - 2 * inset), tSize: 34 * ts, sSize: 34.5 * ts, gap: 44 * ts - 34 * ts * 0.705, lines: [1, 1] });
      return { on: false, hero: src };
    }
    var t = src.t, on = t.reachable && (t.hvacMode ? t.hvacMode !== "off" : t.isOn);
    var ink = on ? "#000" : (c.dark ? "rgba(0,0,0,.78)" : "#fff");
    root.style.color = ink;
    var value = Math.round(t.target != null ? t.target : (t.temperature != null ? t.temperature : 70));
    var v = heroValue(String(value), w, inset, s, sy, on ? 0.85 : 1);
    v.setAttribute("data-role", "value");
    root.appendChild(v);
    var stepper = function (dir, x) {
      var b = RW.el("div", "stepper", icon(dir < 0 ? "chevron.down" : "chevron.up", RW.n(64 * s * 1.05)));
      RW.box(b, x - 55 * s, h * 0.861 - 55 * s, 110 * s, 110 * s);
      b.style.opacity = on ? 0.8 : 1;
      b.setAttribute("data-step", dir); b.setAttribute("role", "button"); b.setAttribute("aria-label", dir < 0 ? "Lower temperature" : "Raise temperature");
      root.appendChild(b);
    };
    stepper(-1, w * 0.138); stepper(1, w * 0.862);
    var names = heroLabels(t, on);
    if (RW.Alias) { var alias = RW.Alias.title(c); if (alias != null) names = { title: alias, subtitle: names.subtitle }; }
    labels(root, { title: names.title, subtitle: names.subtitle, x: w / 2, top: labelTop, avail: Math.max(20, Math.min(w * 0.62, w - 2 * inset)), tSize: 34 * ts, sSize: 34.5 * ts, gap: 44 * ts - 34 * ts * 0.705, titleOpacity: on ? 0.75 : 1, subOpacity: on ? 0.45 : 0.6, lines: [1, 1] });
    return { on: on, hero: src };
  };
  /** The hero's big number, "68°" included, scaled down to fit the tile's width (the Small sensor tile cut "68°" to "6…").
      Native: minimumScaleFactor on the value. The ink top stays where it was, so a smaller number sits a little higher. */
  function heroValue(text, w, inset, s, sy, opacity) {
    var avail = Math.max(10, w - 2 * inset), size = 282 * s, letter = -10 * s, tw = RW.tw(text, size, 500) + letter * Math.max(0, text.length - 1);
    if (tw > avail - 2) { var f = (avail - 2) / tw; size *= f; letter *= f; }
    return RW.textBox(text, { x: w / 2, top: 175 * sy, w: avail, size: size, weight: 500, ascent: 0.717, letter: letter, opacity: opacity, cls: "num" });
  }
  function heroLabels(t, on) {
    var temp = t.temperature != null ? Math.round(t.temperature) + "°" : null;
    var short = TT.shortName(t.name, t.room);
    // no area ("Other" is Home Assistant's no-room): what it's doing instead, never "Other • 70°"
    if (short && t.room && t.room !== "Other") return { title: short, subtitle: on && temp ? t.room + " • " + temp : t.room };
    var mode = { off: window.RW.tr("Off"), heat: window.RW.tr("Heating"), cool: window.RW.tr("Cooling"), heat_cool: window.RW.tr("Auto"), auto: window.RW.tr("Auto"), dry: window.RW.tr("Dry"), fan_only: window.RW.tr("Fan") }[t.hvacMode] || (t.isOn ? window.RW.tr("On") : window.RW.tr("Off"));
    return { title: t.name, subtitle: temp ? mode + " • " + temp : mode };
  }

  /** A pick that is gone (removed from the home, or not loaded yet): says so in the tile's own look (MissingTile), never another item. */
  function missing(c, root, title, sym) {
    root.style.color = c.dark ? "rgba(0,0,0,.78)" : "#fff"; root.style.opacity = 0.85;
    hmLabel(root, c, title, Home.connected && Home.accessories.length ? window.RW.tr("Not Available") : window.RW.tr("Loading"), false, function (cx, cy, k, s) { var g = glyph(sym, 77 * s * k, cx, cy); g.style.opacity = 0.6; root.appendChild(g); });
    return { on: false, missing: true };
  }
  RW.missingTile = missing;

  /** Apple's Home Modular clock disc (ClockTile): faint disc, lit rim, twelve batons, hands. */
  function clockDisc(d, ink) {
    var D = RW.n(d), batons = "";
    for (var i = 0; i < 12; i++) batons += '<rect x="' + (-0.0175) + '" y="' + (-0.413 - 0.0625) + '" width="0.035" height="0.125" rx="0.0175" transform="rotate(' + (i * 30) + ')"/>';
    function taper(wd, l, cls) {
      return '<g class="' + cls + '"><path d="' + RW.clockHandPath(wd,l) + '"' + '/></g>';
    }
    var sec = '<g class="hs"><rect x="-0.005" y="' + (-(0.55 - 0.07)) + '" width="0.01" height="0.55" rx="0.005"/></g>';
    return '<svg class="clk" width="' + D.toFixed(2) + '" height="' + D.toFixed(2) + '" viewBox="-0.5 -0.5 1 1">' +
      '<circle r="0.4965" fill="rgba(255,255,255,.07)" stroke="url(#rimg)" stroke-width="' + Math.max(1 / D, 0.007) + '"/>' +
      '<defs><linearGradient id="rimg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(255,255,255,.69)"/><stop offset=".09" stop-color="rgba(255,255,255,.05)"/><stop offset=".91" stop-color="rgba(255,255,255,.05)"/><stop offset="1" stop-color="rgba(255,255,255,.78)"/></linearGradient></defs>' +
      '<g fill="' + ink + '">' + batons + taper(0.043, 0.27, "hh") + taper(0.043, 0.463, "hm") + sec + '<circle r="' + (Math.max(0.03, 0.043 * 0.9) / 2) + '"/></g></svg>';
  }
  function setHands(svg, d) {
    d = d || new Date();
    var s = d.getSeconds(), m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60;
    var q = svg.querySelectorAll("g.hh, g.hm, g.hs");
    if (q.length < 3) return;
    q[0].setAttribute("transform", "rotate(" + (h * 30).toFixed(2) + ")");
    q[1].setAttribute("transform", "rotate(" + (m * 6).toFixed(2) + ")");
    q[2].setAttribute("transform", "rotate(" + (s * 6) + ")");
  }
  RW.setHands = setHands;
  T.clock = function (c, root) {
    var w = c.w, h = c.h, sw = c.p.w, sh = c.p.h, ink = c.dark ? "rgba(0,0,0,.78)" : "#fff";
    if (c.it.param === "digital") {
      var b = Box(c), date = sw > 1 || sh > 1, tstr = RW.clock(RW.faceTime(c.thumbOnly?{thumb:true}:c.face));
      // fitted to the width inside the side insets at the widest time the clock shows ("12:49": five tabular slots, measured as
      // "00:00", a tabular digit being a 0's width), so the size never jumps with the minute and never reaches the rounded corner
      var one = RW.tw("00:00", 100, 600) / 100, ds = date ? b.f(0.085) : 0, size = Math.min(b.iw * 0.97 / one, (b.ih - ds * 1.5) / 0.9);
      var col = RW.el("div", "vstack"); RW.box(col, (w - b.iw) / 2, (h - b.ih) / 2, b.iw, b.ih);
      col.innerHTML = '<div class="num" data-role="digital" style="font-size:' + px(size) + ';font-weight:600;line-height:1.05;white-space:nowrap;text-align:center;max-width:100%">' + tstr + '</div>' + (date ? '<div class="ell" style="font-size:' + px(ds) + ';font-weight:600;opacity:.75;max-width:100%">' + RW.DAYS[new Date().getDay()] + ", " + RW.MONTHS[new Date().getMonth()].slice(0, 3) + " " + new Date().getDate() + '</div>' : "");
      root.appendChild(col); root.style.color = ink;
      return { on: false, tick: function () { var e = root.querySelector('[data-role="digital"]'); if (e) e.textContent = RW.clock(RW.faceTime(c.thumbOnly?{thumb:true}:c.face)); } };
    }
    // medium and large: the whole face of the style (Embossed, Numeral Ring, Big Numerals, Flow: faces-extra.js); small and wide keep the disc
    if (sw >= 2 && sh >= 2 && RW.FaceDraw && RW.FaceDraw.isClockStyle(c.it.param)) return RW.FaceDraw.clockTile(c, root);
    if (sw === 1 && sh === 1 || (sw >= 2 && sh >= 2)) {
      var d = Math.min(w, h) * 0.987, e = RW.el("div", "disc", clockDisc(d, ink));
      RW.box(e, (w - d) / 2, (h - d) / 2, d, d); root.appendChild(e);
      var svg = e.firstChild; setHands(svg,RW.faceTime(c.thumbOnly?{thumb:true}:c.face));
      return { glass: false, on: false, tick: function () { setHands(svg,RW.faceTime(c.thumbOnly?{thumb:true}:c.face)); } };
    }
    // wide (or tall): the disc beside the weekday and date
    var bx = Box(c), across = w >= h, dd = Math.max(10, Math.min(w, h) - 2 * bx.pad);
    var now = new Date(), dateText = RW.MONTHS[now.getMonth()].slice(0, 3) + " " + now.getDate();
    var restW = across ? bx.iw - dd - bx.pad : bx.iw, oneW = RW.tw(dateText, 100, 600) / 100;
    var bigF = Math.min(restW / oneW, (across ? dd : bx.ih - dd - bx.pad) * 0.45);
    var de = RW.el("div", "disc", clockDisc(dd, ink)), x0 = (w - bx.iw) / 2;
    if (across) RW.box(de, x0, (h - dd) / 2, dd, dd); else RW.box(de, (w - dd) / 2, (h - bx.ih) / 2, dd, dd);
    root.appendChild(de); setHands(de.firstChild,RW.faceTime(c.thumbOnly?{thumb:true}:c.face));
    var lab = RW.el("div", "vstack" + (across ? " left" : ""));
    lab.innerHTML = '<div style="font-size:' + px(bigF * 0.42) + ';font-weight:600;opacity:.75">' + RW.DAYS[now.getDay()] + '</div><div style="font-size:' + px(bigF) + ';font-weight:600;line-height:1.1">' + dateText + '</div>';
    if (across) RW.box(lab, x0 + dd + bx.pad, 0, restW, h); else RW.box(lab, 0, (h - bx.ih) / 2 + dd + bx.pad, w, bx.ih - dd - bx.pad);
    root.appendChild(lab); root.style.color = ink;
    return { on: false, tick: function () { setHands(de.firstChild,RW.faceTime(c.thumbOnly?{thumb:true}:c.face)); } };
  };

  T.scene = function (c, root) {
    var sc = sceneOf(c.it);
    root.style.color = c.dark ? "rgba(0,0,0,.78)" : "#fff";
    if (!sc) return missing(c, root, window.RW.tr("Scene"), c.it.icon || "sparkles");
    hmLabel(root, c, sc.name, window.RW.tr("Scene"), false, function (cx, cy, k, s) { root.appendChild(glyph(c.it.icon || (/morning/i.test(sc.name) ? "sun.max.fill" : sc.symbol), 77 * s * k, cx, cy)); });
    return { on: false };
  };
  /** The tile's scene; with no pick, the home's first. A pick that no longer exists is null (an honest "Not Available"). */
  function sceneOf(it) { var l = Home.scenes; if (!it.param) return l[0] || null; for (var i = 0; i < l.length; i++) if (l[i].id === it.param) return l[i]; return null; }
  function accOf(it) { return Home.byId(it.param); }
  RW.sceneOf = sceneOf; RW.accOf = accOf;

  /** Wide (2 x 1) and bigger: the glyph at the left, the name and state beside it (Apple's wide accessory tile). */
  function wideRow(c, root, sym, title, subtitle, on) {
    var b = Box(c), s = Math.min(c.w, c.h) / CELL, gx = b.corner + 50 * s;
    root.appendChild(glyph(sym, 77 * Math.sqrt(s) * Math.min(1.25, c.h / CELL + 0.25), gx, c.h / 2));
    var avail = c.w - gx - 50 * s - b.corner, t = Math.sqrt(s) * (b.tier === "wide" ? 1 : 1.12);
    var fit = TT.fit(title, 33.5 * t, true, avail, true, TT.body);
    var col = RW.el("div", "vstack left");
    col.innerHTML = '<div class="ttl" style="font-size:' + px(fit.size) + ';font-weight:600;line-height:1.15;' + (fit.lines === 2 ? "" : "white-space:nowrap;") + '">' + RW.esc(title) + '</div><div style="font-size:' + px(Math.max(TT.secondary, 34 * t * 0.92)) + ';opacity:' + (on ? 0.5 : 0.6) + ';white-space:nowrap">' + RW.esc(subtitle) + '</div>';
    RW.box(col, gx + 50 * s, 0, avail, c.h);
    root.appendChild(col);
    return { on: on };
  }

  // Colour communicates state; labels remain independently legible.
  RW.accessoryInk = function(a,on,lightSurface) {
    if(!a || !a.reachable || !on) return lightSurface ? "#666c74" : "#aab0b9";
    var warm=a.kind==="light"||a.kind==="heater",cool=["fan","blinds","garage","thermostat","climate"].indexOf(a.kind)>=0;
    return warm?(lightSurface?"#895316":"#f3b75f"):cool?(lightSurface?"#176c80":"#76c9de"):(lightSurface?"#236b4e":"#80d2a9");
  };
  T.accessory = function (c, root) {
    var a = accOf(c.it);
    if (!a) return missing(c, root, window.RW.tr("Accessory"), c.it.icon || "questionmark.square.dashed");
    if (RW.Appliances && RW.Appliances.handles(a)) { RW.Appliances.widget(root, a, RW.Alias ? RW.Alias.title(c) : null); return; }
    var held = c.settled && Date.now() < c.settled.until;
    if (held) { a = Object.create ? Object.create(a) : a; a.isOn = c.settled.level > 0; a.level = c.settled.level; }
    var on = a.isOn && a.reachable && a.kind !== "lock";
    var fg = on ? "rgba(0,0,0,.8)" : (c.dark ? "rgba(0,0,0,.78)" : "#fff");
    root.style.color = fg; if (!a.reachable) root.style.opacity = 1;
    var names = RW.labels(a);
    if (a.kind === "media") {
      // the other media players on this face, so two that still read alike get told apart
      var sib = c.face && c.face.layout ? c.face.layout().filter(function (x) { return x.kind === "accessory" && x.param !== a.id; }).map(function (x) { return accOf(x); }).filter(function (b) { return b && b.kind === "media"; }) : [];
      names = RW.mediaLabels(a, sib);
    }
    // an entity in no area: Home Assistant's "Other" is no room to show; its state instead
    if (names.subtitle === "Other" || !names.subtitle) names = { title: names.title, subtitle: RW.stateText(a) };
    // a toggle says its state in words, not only by colour (accessibility): "Bedroom · On", as the iPad Home app does. A line too
    // long for the tile shortens the room first (TT.oneLine keeps what follows the last separator)
    if (!held && a.reachable && TOGGLE_WORDS[a.kind] && names.subtitle === a.room) names = { title: names.title, subtitle: a.room + " · " + (a.isOn ? window.RW.tr("On") : window.RW.tr("Off")) };
    // locks, doors, shades and contact sensors say theirs too ("Entry · Locked", "Bedroom · Closed")
    else if (!held && a.reachable && a.statusText && (STATE_WORDS[a.kind] || a.sensorType === "door" || a.sensorType === "window") && names.subtitle === a.room) names = { title: names.title, subtitle: a.room + " · " + a.statusText };
    // two tiles on one face that would read alike ("Shades" and "Shades" in two rooms): each says its room in the title, and its
    // state below ("Bedroom Shades / Closed")
    if (!held && a.kind !== "media" && a.room && a.room !== "Other" && c.face && c.face.layout && names.title.indexOf(a.room) < 0) {
      var mine = names.title, twin = c.face.layout().some(function (x) {
        if (x.kind !== "accessory" || x.param === a.id || x.id === c.it.id) return false;
        var b = accOf(x); return !!b && b.room !== a.room && RW.labels(b).title === mine;
      });
      // the room is what tells them apart, so it stays: "Bedroom · Closed" when that fits, else the room alone
      if (twin) { var both = a.room + " · " + (a.reachable ? RW.stateText(a) : window.RW.tr("No Response")); names = { title: mine, subtitle: subFits(c, both) ? both : a.room }; }
    }
    // a garage door named for its room ("Garage Door" in Garage) keeps its whole name, not a bare "Door"; the room isn't said twice
    if (!held && a.kind === "garage" && /^(door|gate)$/i.test(names.title) && a.name) names = { title: a.name, subtitle: a.reachable ? (a.statusText || RW.stateText(a)) : window.RW.tr("No Response") };
    if (held) names = { title: names.title, subtitle: c.settled.level > 0 ? Math.round(c.settled.level) + "%" : window.RW.tr("Off") };
    if (RW.Alias) { var alias = RW.Alias.title(c); if (alias != null) names = { title: alias, subtitle: names.subtitle }; }   // this tile's own name (homeview-tile-alias.js)
    var sym = c.it.icon || smartGlyph(a) || RW.symbol(a), bulb = sym === "lightbulb.fill";
    var res;
    {
      hmLabel(root, c, names.title, names.subtitle, on, function (cx, cy, k, s, sy) {
        if (!c.it.icon && a.kind === "thermostat" && a.target != null) { root.appendChild(RW.textBox(String(Math.round(a.target)), { x: cx, top: cy - 66 * s * k * 0.36, w: c.w, size: 66 * s * k, weight: 500, cls: "num" })); return; }
        // the film's bulb is 70 px and sits 13 px high; lamps and strips are drawn as the other glyphs, 77 px on centre
        var f = (a.kind === "lock" ? 86 : bulb ? 70 : 77) * s * k;
        var g=glyph(sym, f, cx, cy + (bulb && !c.it.icon ? -13 * sy : 0));g.style.color=RW.accessoryInk(a,on,on||c.dark);root.appendChild(g);
      });
      res = { on: on };
    }
    if (!a.reachable) { var kids = root.children; for (var i = 0; i < kids.length; i++) kids[i].style.opacity = String((parseFloat(kids[i].style.opacity || "1")) * 0.5); }
    res.level = RW.supportsLevel(a) ? { targets: [a], lead: a, symbol: sym } : null;
    return res;
  };

  /** Does a small tile's subtitle fit on one line at its floor size (as hmLabel/labels will draw it)? */
  function subFits(c, text) {
    var ws = Math.min(c.w, c.h) / CELL, sS = 34 * Math.sqrt(ws), fl = Math.min(1, Math.max(0.85, (c.k < 0.8 ? TT.denseSecondary : TT.secondary) / sS));
    return RW.tw(TT.glue(text), sS * fl, 400) <= Math.max(20, c.w - 2 * TT.inset(c.w, c.k) * TT.sideFactor(c.k < 0.8, c.w, c.h));
  }
  var TOGGLE_WORDS = { light: 1, outlet: 1, fan: 1 }, STATE_WORDS = { lock: 1, blinds: 1, garage: 1 };
  function members(it) {
    var p = it.param || "";
    if (it.kind === "room") return Home.accessories.filter(function (a) { return a.room === p && a.kind === "light"; });
    var ids = (p.split("|").pop() || "").split(",");
    return ids.map(function (id) { return Home.byId(id); }).filter(Boolean);
  }
  function groupName(it) { return it.kind === "room" ? (it.param || window.RW.tr("Room")) : ((it.param || "").split("|")[0] || window.RW.tr("Group")); }
  RW.members = members; RW.groupName = groupName;
  RW.toggleAll = function (list) { var anyOn = list.some(function (a) { return a.isOn; }); list.forEach(function (a) { if (a.isOn === anyOn && a.reachable) Home.toggle(a); }); };
  T.group = T.room = function (c, root) {
    var list = members(c.it), on = list.filter(function (a) { return a.isOn; }).length, lit = on > 0, name = groupName(c.it);
    var held = c.settled && Date.now() < c.settled.until;
    if (held) { lit = c.settled.level > 0; on = lit ? list.length : 0; }
    root.style.color = lit ? "rgba(0,0,0,.8)" : (c.dark ? "rgba(0,0,0,.78)" : "#fff");
    var sym = c.it.icon || (c.it.kind === "room" ? "lightbulb.2.fill" : (list[0] ? RW.symbol(list[0]) : "square.grid.2x2.fill"));
    var sub = held ? (c.settled.level > 0 ? Math.round(c.settled.level) + "%" : window.RW.tr("Off")) : list.length ? on + " of " + list.length + window.RW.tr(" On") : window.RW.tr("No Accessories");
    hmLabel(root, c, name, sub, lit, function (cx, cy, k, s) { root.appendChild(glyph(sym, 70 * s * k, cx, cy)); });
    var dim = list.filter(RW.supportsLevel);
    return { on: lit, level: dim.length ? { targets: dim, lead: dim[0], symbol: sym } : null };
  };

  T.homeApp = function (c, root) {
    var n = Home.lightsOn, open = Home.accessories.filter(function (a) { return a.kind === "lock" && a.reachable && !a.isOn; }).length;
    var lights = n === 0 ? window.RW.tr("All Off") : n === 1 ? "1 Light On" : n + window.RW.tr(" Lights On"), summary = lights + (open > 0 ? " · " + open + window.RW.tr(" Unlocked") : "");
    root.style.color = c.dark ? "rgba(0,0,0,.78)" : "#fff";
    var b = Box(c);
    if (b.tier === "small" || b.tier === "tall") {
      // the line keeps its nouns ("5 · 1 Unlocked" lost "Lights On"): the full line if it fits, then shorter ones that still say it
      var ws = Math.min(c.w, c.h) / CELL, sS = 34 * Math.sqrt(ws), fl = Math.min(1, Math.max(0.85, (c.k < 0.8 ? TT.denseSecondary : TT.secondary) / sS));
      var av = Math.max(20, c.w - 2 * TT.inset(c.w, c.k) * TT.sideFactor(c.k < 0.8, c.w, c.h));
      var two = false;
      if (RW.tw(TT.glue(summary), sS * fl, 400) > av) {
        // too long for one line: the lights over the locks on two lines ("5 Lights On / 1 Unlocked"), never a bare number
        if (open > 0) { summary = lights + "\n" + open + window.RW.tr(" Unlocked"); two = true; } else summary = lights;
      }
      hmLabel(root, c, window.RW.tr("Home"), summary, false, function (cx, cy, k, s) { root.appendChild(glyph(c.it.icon || "house.fill", 77 * s * k, cx, cy)); }, two ? { wrapSub: true } : null);
      return { on: false };
    }
    var U = b.u * (b.tier === "large" ? 1.3 : b.tier === "medium" ? 1.12 : 1), rooms = [];
    Home.accessories.forEach(function (a) { if (a.kind === "light" && a.isOn && a.room && a.room !== "Other" && rooms.indexOf(a.room) < 0) rooms.push(a.room); });   // no "Other" chip
    var col = RW.el("div", "vstack left top"); RW.box(col, (c.w - b.iw) / 2, (c.h - b.ih) / 2, b.iw, b.ih);
    var cs = Math.max(17, U * 0.075), maxRows = b.tier === "wide" ? 1 : b.tier === "medium" ? 3 : 5;
    var chips = "", x = 0, row = 1, shown = 0;
    for (var i = 0; i < rooms.length; i++) {
      var cw = RW.tw(rooms[i], cs, 600) + 1.4 * cs + cs * 0.5;
      if (x + cw > b.iw && x > 0) { if (row === maxRows) break; row++; x = 0; chips += "<br>"; }
      chips += '<span class="chip" style="font-size:' + px(cs) + ';height:' + px(cs * 1.9) + ';line-height:' + px(cs * 1.9) + ';padding:0 ' + px(cs * 0.7) + ';margin:0 ' + px(cs * 0.5) + ' ' + px(cs * 0.5) + ' 0">' + RW.esc(rooms[i]) + '</span>';
      x += cw; shown++;
    }
    if (rooms.length > shown) chips += '<span style="font-size:' + px(cs) + ';font-weight:600;opacity:.7">+' + (rooms.length - shown) + '</span>';
    col.innerHTML = '<div style="display:-webkit-box;-webkit-box-align:center;display:flex;align-items:center;font-size:' + px(Math.max(20, U * 0.1)) + ';font-weight:600">' + icon(c.it.icon || "house.fill", RW.n(Math.max(20, U * 0.11) * 1.2)) + '<span style="margin-left:' + px(U * 0.04) + window.RW.tr('">Home</span></div>') +
      '<div style="font-size:' + px(Math.max(20, U * 0.13)) + ';font-weight:600;line-height:1.15;margin-top:' + px(U * 0.04) + '">' + summary + '</div><div style="-webkit-box-flex:1;width:0;flex:1"></div><div class="chips">' + chips + '</div>';
    root.appendChild(col);
    return { on: false };
  };

  /** No weather to show once the home has loaded: no weather entity, or one with no temperature (U2). */
  RW.weatherGone = function () { var w = Home.weather; return !!Home.connected && !(w && w.temp != null); };
  T.weather = function (c, root) {
    var b = Box(c), w = Home.weather;
    root.style.color = c.dark ? "rgba(0,0,0,.78)" : "#fff";
    var col = RW.el("div", "vstack"); RW.box(col, (c.w - b.iw) / 2, (c.h - b.ih) / 2, b.iw, b.ih);
    root.appendChild(col);
    if (!w || w.temp == null) {
      // connected with no weather to show: say so (never a bare glyph that looks like a forecast); still connecting: the glyph
      var gone = RW.weatherGone();
      col.innerHTML = '<div style="opacity:' + (gone ? 0.55 : 1) + '">' + RW.weatherIcon("partlycloudy", true, RW.n(b.u * (gone ? 0.2 : 0.26))) + '</div>' +
        '<div style="font-size:' + px(b.f(0.08)) + ';font-weight:600;text-align:center;line-height:1.15;max-width:100%">' + (gone ? window.RW.tr("Weather Unavailable") : window.RW.tr("Weather")) + '</div>';
      return { on: false, empty: gone };
    }
    var deg = function (v) { return Math.round(v) + "°"; };
    if (b.tier === "small" || b.tier === "tall") {
      var hl = w.high != null ? '<div style="font-size:' + px(b.f(0.068)) + ';font-weight:500;opacity:.75;white-space:nowrap">H:' + deg(w.high) + " L:" + deg(w.low) + "</div>" : "";
      col.innerHTML = '<div style="height:' + px(b.u * 0.19) + ';display:-webkit-box;-webkit-box-align:center;display:flex;align-items:center">' + RW.weatherIcon(w.cond, w.isDay, RW.n(b.u * 0.2)) + '</div>' +
        '<div style="font-size:' + px(Math.min(b.u * 0.3, b.iw / 1.6)) + ';line-height:1.1">' + deg(w.temp) + '</div>' +
        '<div style="font-size:' + px(b.f(0.08)) + ';font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%">' + RW.esc(w.place) + '</div>' + (b.ih > b.u * 0.78 ? hl : "");
      return { on: false };
    }
    var U = b.u * (b.tier === "large" ? 1.35 : b.tier === "medium" ? 1.1 : 1);
    var head = U * 0.42, hoursH = U * 0.3, rule = U * 0.08, rest = b.ih - head - hoursH - rule;
    var nDays = b.tier === "wide" ? 0 : Math.min(w.days.length, Math.max(0, Math.floor(rest / Math.max(U * 0.15, 34))));
    var nh = Math.max(3, Math.min(6, Math.floor(b.iw / Math.max(U * 0.24, 64))));
    // the next hours fit their band: label, glyph and temperature share its height (on Plus the band is short)
    var hf = Math.min(Math.max(17, U * 0.062), hoursH * 0.27), hg = Math.min(U * 0.1, hoursH * 0.3);
    var hours = w.hours.slice(0, nh).map(function (h, i) {
      return '<div class="hcol"><div style="font-size:' + px(hf) + ';font-weight:600;opacity:.75;line-height:1.1">' + (i === 0 ? window.RW.tr("Now") : RW.hourLabel(h.time)) + '</div>' + RW.weatherIcon(h.cond, h.day, RW.n(hg)) + '<div style="font-size:' + px(hf * 1.1) + ';font-weight:500;line-height:1.1">' + deg(h.temp) + '</div></div>';
    }).join("");
    var lo = 1e9, hi = -1e9; w.days.slice(0, nDays).forEach(function (d) { lo = Math.min(lo, d.low); hi = Math.max(hi, d.high); });
    var days = w.days.slice(0, nDays).map(function (d, i) {
      var r = Math.max(0.1, hi - lo), x0 = (d.low - lo) / r * 100, x1 = (d.high - lo) / r * 100;
      return '<div class="drow" style="font-size:' + px(Math.max(17, U * 0.068)) + '"><span style="width:' + px(U * 0.34) + '">' + (i === 0 ? window.RW.tr("Today") : RW.DAYS[d.date.getDay()].slice(0, 3)) + '</span><span style="width:' + px(U * 0.12) + ';display:flex;justify-content:center">' + RW.weatherIcon(d.cond, true, RW.n(U * 0.08)) +
        '</span><span style="width:' + px(U * 0.17) + ';text-align:right;opacity:.6">' + deg(d.low) + '</span><span class="tbar" style="height:' + px(Math.max(4, U * 0.025)) + '"><i style="left:' + x0 + '%;width:' + Math.max(4, x1 - x0) + '%"></i></span><span style="width:' + px(U * 0.17) + ';text-align:right">' + deg(d.high) + '</span></div>';
    }).join("");
    col.className = "vstack top left";
    col.innerHTML = '<div class="whead" style="height:' + px(head) + '"><div><div style="font-size:' + px(Math.max(20, U * 0.075)) + ';font-weight:600;white-space:nowrap">' + RW.esc(w.place) + " " + icon("location.fill", RW.n(Math.max(12, U * 0.05))) + '</div><div style="font-size:' + px(U * 0.26) + ';line-height:1.05">' + deg(w.temp) + '</div></div>' +
      '<div style="text-align:right">' + RW.weatherIcon(w.cond, w.isDay, RW.n(U * 0.11)) + '<div style="font-size:' + px(Math.max(17, U * 0.065)) + ';font-weight:600">' + condName(w.cond) + '</div><div style="font-size:' + px(Math.max(17, U * 0.065)) + ';font-weight:500">H:' + deg(w.high) + " L:" + deg(w.low) + '</div></div></div>' +
      '<div style="-webkit-box-flex:1;width:0;flex:1"></div><div class="hours" style="height:' + px(hoursH) + '">' + hours + '</div>' + (nDays ? '<div class="rule" style="height:' + px(rule) + '"></div><div class="days" style="height:' + px(rest) + '">' + days + '</div>' : "");
    return { on: false };
  };
  function condName(c) { return ({ "clear-night": window.RW.tr("Clear sky"), cloudy: window.RW.tr("Cloudy"), fog: window.RW.tr("Fog"), hail: window.RW.tr("Hail"), lightning: window.RW.tr("Thunderstorms"), "lightning-rainy": window.RW.tr("Thunderstorms"), partlycloudy: window.RW.tr("Partly Cloudy"), pouring: window.RW.tr("Heavy Rain"), rainy: window.RW.tr("Rain"), snowy: window.RW.tr("Snow"), "snowy-rainy": window.RW.tr("Sleet"), sunny: window.RW.tr("Sunny"), windy: window.RW.tr("Windy"), "windy-variant": window.RW.tr("Windy"), exceptional: window.RW.tr("Alert") })[c] || window.RW.tr("Weather"); }
  RW.condName = condName;

  T.upNext = function (c, root) {
    var b = Box(c), now = new Date(), list = Home.upcoming();
    root.style.color = c.dark ? "rgba(0,0,0,.78)" : "#fff";
    var red = c.dark ? "#B80F0F" : "#FF453A";
    var col = RW.el("div", "vstack"); RW.box(col, (c.w - b.iw) / 2, (c.h - b.ih) / 2, b.iw, b.ih); root.appendChild(col);
    var wk = function (U) { return '<div style="color:' + red + ';font-size:' + px(Math.max(17, U * 0.07)) + ';font-weight:700;letter-spacing:.02em;white-space:nowrap">' + RW.DAYS[now.getDay()].toUpperCase() + '</div>'; };
    var day = function (size) { return '<div style="font-size:' + px(size) + ';line-height:1.05">' + now.getDate() + '</div>'; };
    // the small tile's one line: the range if it fits, else the start alone ("4:00 PM – 5:00" was cut with no "…")
    function fitTime(e, size, wd) { var t = time(e); if (RW.tw(t, size, 400) <= wd) return t; var st0 = e.allDay ? t : (e.start.toDateString() === now.toDateString() ? "" : RW.DAYS[e.start.getDay()].slice(0, 3) + " ") + RW.shortTime(e.start); return RW.tw(st0, size, 400) <= wd ? st0 : RW.shortTime(e.start); }
    function time(e) { var pre = e.start.toDateString() === now.toDateString() ? "" : RW.DAYS[e.start.getDay()].slice(0, 3) + " "; return pre + (e.allDay ? window.RW.tr("All Day") : RW.shortTime(e.start) + " – " + RW.shortTime(e.end)); }
    // no calendar at all is not a free day: "No Calendar / Add one in Home Assistant" (RW.noCalendar, as modular.js says it)
    var noCal = Home.hasCalendar && !Home.hasCalendar() && RW.noCalendar;
    var none = noCal ? '<div style="font-size:' + px(b.f(0.068)) + ';font-weight:600;opacity:.75;text-align:center">' + RW.esc(RW.noCalendar.title) + '</div><div style="font-size:' + px(b.f(0.056)) + ';opacity:.6;text-align:center">' + RW.esc(RW.noCalendar.tiny) + '</div>'
      : '<div style="font-size:' + px(b.f(0.068)) + window.RW.tr(';font-weight:600;opacity:.75">No More Events Today</div>');
    if (b.tier === "small" || b.tier === "tall") {
      var n = list[0];
      col.innerHTML = wk(b.u) + day(Math.min(b.u * 0.3, b.iw / 1.3)) + (n ? '<div class="clamp2" style="font-size:' + px(b.f(0.072)) + ';font-weight:600;text-align:center">' + RW.esc(n.title) + '</div><div style="font-size:' + px(b.f(0.062)) + ';opacity:.7;white-space:nowrap">' + RW.esc(fitTime(n, b.f(0.062), b.iw)) + '</div>' : none);
      return { on: false };
    }
    function agenda(U, height) {
      var row = Math.max(U * 0.2, 46), l = list.slice(0, Math.max(1, Math.floor(height / row)));
      if (!l.length) return none;
      return l.map(function (e) {
        return '<div class="arow" style="height:' + px(row) + '"><i style="background:' + RW.safeColor(e.color, "#FF453A") + ';width:' + px(Math.max(3, U * 0.014)) + ';height:' + px(row * 0.72) + ';margin-right:' + px(U * 0.035) + '"></i><div style="min-width:0"><div style="font-size:' + px(Math.max(17, U * 0.068)) + ';font-weight:600" class="ell">' + RW.esc(e.title) + '</div><div style="font-size:' + px(Math.max(17, U * 0.058)) + ';opacity:.7" class="ell">' + time(e) + '</div></div></div>';
      }).join("");
    }
    if (b.tier === "wide") {
      col.className = "hstack top";
      col.innerHTML = '<div style="width:' + px(b.iw * 0.3) + ';-webkit-box-flex:0;flex:none;margin-right:' + px(b.pad) + '">' + wk(b.u) + day(b.u * 0.34) + '</div><div style="-webkit-box-flex:1;width:0;flex:1;min-width:0">' + agenda(b.u, b.ih) + '</div>';
      return { on: false };
    }
    var U = b.u * (b.tier === "large" ? 1.6 : 1.3), head = U * 0.46;
    col.className = "vstack top left";
    col.innerHTML = '<div style="height:' + px(head) + '">' + wk(U) + day(U * 0.3) + '</div><div style="width:100%">' + agenda(U, b.ih - head) + '</div>';
    return { on: false };
  };

  /** The native app's generated-art fallback (PhotoService.generated): a gradient sky, a pale sun and three rolling hills. */
  function art(i) {
    var P = [["rgb(250,158,92)", "rgb(199,69,102)", "rgb(43,33,84)"], ["rgb(143,209,237)", "rgb(61,135,173)", "rgb(20,54,69)"], ["rgb(252,222,158)", "rgb(112,168,120)", "rgb(28,66,54)"]][Math.abs(i) % 3];
    var W = 1366, H = 1024, hills = "";
    for (var L = 0; L < 3; L++) {
      var base = H * (0.58 + L * 0.13), d = "M0 " + H;
      for (var x = 0; x <= W + 40; x += 20) d += " L" + x + " " + (base + Math.sin(x / (150 + L * 55) + (i + L * 2)) * (60 - L * 10) + Math.sin(x / 47 + L) * 12).toFixed(1);
      hills += '<path d="' + d + ' L' + (W + 40) + " " + H + 'Z" fill="' + P[2] + '" fill-opacity="' + (0.55 + L * 0.2) + '"/>';
    }
    return '<svg viewBox="0 0 1366 1024" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" style="position:absolute;left:0;top:0"><defs><linearGradient id="sky' + i + '" x1="0" y1="0" x2="0" y2="' + (H * 0.72) + '" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="' + P[0] + '"/><stop offset="1" stop-color="' + P[1] + '"/></linearGradient></defs><rect width="1366" height="1024" fill="url(#sky' + i + ')"/><circle cx="' + (880 - (i % 3) * 240 + 85) + '" cy="255" r="85" fill="rgba(255,255,255,.7)"/>' + hills + '</svg>';
  }
  RW.art = art;
  /** The photo tile: the sample home's family photos (demo-photos.js); a real home's own photos (RW.Photos, Settings → Photos),
      one per tap; a real home with no photos of its own and no Home Assistant album chosen (RW.Photos.wantsPrompt()): a
      plus.circle.fill and "Add Photo Here" centred on the tile's normal plate, and a tap calls RW.Photos.prompt() (Settings →
      Photos). Otherwise (an album still loading) the generated art. */
  var photosHooked = false;
  function hookPhotos() {
    if (photosHooked || !RW.Photos || !RW.Photos.on) return;
    photosHooked = true;
    RW.Photos.on(function () {
      var fo = (RW.App && RW.App.faceObjs) || {};
      Object.keys(fo).forEach(function (k) { var o = fo[k]; if (o && o.tiles && !o.modular && o.refreshKinds) o.refreshKinds(["photo", "rotate"]); });
    });
  }
  RW.ownPhotos = function () {
    var P = RW.Photos, l = P && P.now ? P.now() : null;
    return (l || []).filter(function (x) { return x && !x.sample && (x.url || x.thumb); });
  };
  /** A real home's photo tile asks for photos (the photos helper's RW.Photos.wantsPrompt; before it lands: no photos at all). */
  RW.photoPrompt = function () {
    // RW.Photos.wantsPrompt decides (false in the sample home unless ?photoreal=1); before it lands: a real home with no photos
    var P = RW.Photos;
    if (P && P.wantsPrompt) { try { return !!P.wantsPrompt(); } catch (e) { return false; } }
    if (Home.ha && Home.ha.fake) return false;
    return !RW.ownPhotos().length;
  };
  T.photo = function (c, root) {
    var i = RW.photoIndex || 0, fake = Home.ha && Home.ha.fake, prompt = RW.photoPrompt();
    if (fake && RW.demoPhoto && !prompt) { root.insertAdjacentHTML("beforeend", art(i)); root.appendChild(RW.coverEl(RW.demoPhoto(i))); return { on: false, glass: false }; }
    hookPhotos();
    if (prompt) {
      var w = c.w, h = c.h, s = Math.min(w, h) / CELL, t = Math.sqrt(s), avail = Math.max(20, w - 2 * TT.inset(w, c.k) * TT.sideFactor(c.k < 0.8, w, h));
      var gs = 84 * s, tS = 33.5 * t, f = TT.fit(window.RW.tr("Add Photo Here"), tS, true, avail, true, TT.body), lines = f.lines === 2 ? 2 : 1;
      var textH = f.size * 1.193 * lines, gap = 16 * t, stack = gs + gap + textH, y0 = (h - stack) / 2;
      root.style.color = c.dark ? "rgba(0,0,0,.78)" : "#fff";
      root.appendChild(glyph("plus.circle.fill", gs, w / 2, y0 + gs / 2));
      var te = RW.textBox(lines === 2 ? TT.twoLines(window.RW.tr("Add Photo Here"), f.size, true, avail) : window.RW.tr("Add Photo Here"), { x: w / 2, top: y0 + gs + gap + (0.952 - 0.7046) * f.size, w: avail, size: f.size, weight: 600, lines: lines });
      if (lines === 2) te.style.whiteSpace = "pre-line";
      te.setAttribute("data-role", "title"); root.appendChild(te);
      return { on: false, addPhotos: true };
    }
    root.insertAdjacentHTML("beforeend", art(i));
    var own = RW.ownPhotos();
    if (own.length) {
      var ph = own[((i % own.length) + own.length) % own.length], big = c.it.size !== "small";
      root.appendChild(RW.coverEl((big ? ph.url : ph.thumb) || ph.url || ph.thumb));
    }
    return { on: false, glass: false };
  };

  T.rotate = function (c, root) {
    var r = RW.Grid.rotateParse(c.it.param, RW.Grid.homeKinds);
    // a rotating tile never shows what is already its own tile on this face (two identical Up Next tiles on a real home)
    if (c.face && c.face.layout) {
      var own = {}; c.face.layout().forEach(function (x) { if (x.id !== c.it.id) own[x.kind + "|" + (x.param || "")] = 1; });
      var rest = r.items.filter(function (e) { return !own[e[0] + "|" + (e[1] || "")]; });
      if (rest.length >= 2) r.items = rest; else if (rest.length === 1 && r.items.length > 1) r.items = rest.concat(rest);
      else if (!rest.length) r.items = [];   // everything it would show is already here: it says so instead of a twin
    }
    if (r.items.length < 2) { root.style.color = "#fff"; hmLabel(root, c, window.RW.tr("Rotating"), window.RW.tr("Add one more"), false, function (cx, cy, k, s) { root.appendChild(glyph("square.stack.3d.up.fill", 77 * s * k, cx, cy)); }); return { on: false }; }
    var i = (Math.floor(Date.now() / 1000 / r.interval)) % r.items.length;
    var sub = { it: { id: c.it.id + "." + i, kind: r.items[i][0], param: r.items[i][1], size: c.it.size }, p: c.p, w: c.w, h: c.h, k: c.k, dark: c.dark, face: c.face };
    var res = (T[sub.it.kind] || T.photo)(sub, root) || {};
    var dots = RW.el("div", "dots");
    for (var j = 0; j < r.items.length; j++) dots.appendChild(RW.el("i", j === i ? "on" : ""));
    root.appendChild(dots);
    res.on = false; res.glass = true;
    res.rotate = { interval: r.interval, index: i };
    return res;
  };

  /* ---------- the drag-to-dim fill (LevelFill) ---------- */
  RW.levelFill = function (w, h, kind, symbol) {
    var m = Math.min(w, h), fill = kind === "light" ? "#FFD60A" : "#B8B8B8";
    var marks = function (cls) {
      return '<div class="lf-marks ' + cls + '">' + '<div class="gl" style="position:absolute;left:' + px(w / 2 - m * 0.085) + ';top:' + px(h * 0.2 - m * 0.085) + '">' + icon(symbol, RW.n(m * 0.17)) + '</div>' +
        '<div class="lf-num" style="top:' + px(h * 0.56 - m * 0.25) + ';height:' + px(m * 0.5) + '"><span class="num" style="font-size:' + px(m * 0.42) + ';font-weight:600"></span><span style="font-size:' + px(m * 0.13) + ';opacity:.5">%</span></div></div>';
    };
    var e = RW.el("div", "levelfill", '<div class="lf-plate"></div><div class="lf-fill" style="background:' + fill + '"></div>' + marks("dark") + '<div class="lf-clip">' + '<div class="lf-in" style="height:' + px(h) + '">' + marks("light") + '</div></div>');
    e.set = function (v) {
      var f = e.querySelector(".lf-fill"), c = e.querySelector(".lf-clip");
      f.style.height = v + "%"; c.style.height = v + "%";
      var nums = e.querySelectorAll(".lf-num .num"); for (var i = 0; i < nums.length; i++) nums[i].textContent = Math.round(v);
    };
    return e;
  };

  /** A camera's picture filling the tile, its name in a pill clear of the rounded corner (DashCameraTile). The sample home shows
      its camera frame (demo-photos.js); a real one its snapshot, again every 10 s while the face is the live one. */
  T.haCamera = function (c, root) {
    // a gone pick shows "Camera Unavailable", never another camera
    var cams = Home.cameras || [], cam = c.it.param ? cams.filter(function (x) { return x.id === c.it.param; })[0] : cams[0], fake = Home.ha && Home.ha.fake, gone = !!c.it.param && !cam && cams.length > 0;
    var u = Math.max(0.4, Math.min(c.w / c.p.w, c.h / c.p.h) / CELL), t = Math.sqrt(u), corner = CORNER * c.k, inset = Math.max(12, corner * 0.42);
    var bg = RW.el("div", "camtile"); bg.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;background:#000;border-radius:" + px(corner) + ";overflow:hidden";
    root.appendChild(bg);
    if (!cam) { bg.innerHTML = '<div style="position:absolute;left:0;top:' + px(c.h / 2 - 40 * t) + ';width:100%;text-align:center;color:rgba(255,255,255,.6)">' + icon(gone ? "video.slash.fill" : "video.fill", RW.n(44 * t)) + '<div style="font-size:' + px(Math.max(TT.secondary, 24 * t)) + ';font-weight:600">' + (gone ? window.RW.tr("Camera Unavailable") : window.RW.tr("No Cameras")) + '</div></div>'; return { glass: false, on: false }; }
    if (fake && RW.demoCamera) bg.appendChild(RW.coverEl(RW.demoCamera(cam.id)));
    else if (cam.picture) bg.appendChild(RW.coverEl(cam.picture, null, true));
    var fs = 24 * t, pill = RW.el("div", "campill ell"); pill.textContent = cam.name || "";
    pill.style.cssText = "position:absolute;left:" + px(inset) + ";bottom:" + px(inset) + ";max-width:" + px(c.w - 2 * inset) + ";font-size:" + px(fs) + ";font-weight:600;color:#fff;padding:" + px(6 * t) + " " + px(12 * t) + ";border-radius:" + px(fs) + ";background:rgba(0,0,0,.45);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-sizing:border-box";
    root.appendChild(pill);
    var cover = bg.firstChild;
    return { glass: false, on: false, tick: function (now) {
      if (fake || !cam.picture || !cover || now.getSeconds() % 10) return;
      var src = RW.haImage(cam.picture) + (cam.picture.indexOf("?") >= 0 ? "&" : "?") + "_=" + now.getTime(), img = new Image();
      var raw = cam.picture + (cam.picture.indexOf("?") >= 0 ? "&" : "?") + "_=" + now.getTime();
      img.onload = function () { cover.style.backgroundImage = RW.haCSS(raw); }; img.src = src;
    } };
  };
  /* ================= Home Assistant tiles (DashboardTiles.swift; TILES-SPEC §11) =================
     Every kind draws at 1 x 1 (Home Modular's glyph and labels), wide (2 x 1), medium (2 x 2) and large (3 x 3), and from its real
     size at any other span. Data comes straight from Home Assistant's states (DashboardSources.swift); a pick that is gone shows the
     kind's empty state, never another entity. Laid out with absolute boxes only (no flexbox), so iOS 5 draws them the same. */
  var DASH = ["haSensor", "haClimate", "haEnergy", "haOpenings", "haSecurity", "haMedia", "haPeople", "haForecast", "haTodo", "haBatteries", "haSunAir"];
  RW.dashKinds = DASH.concat(["haCamera"]);
  function lift(size) { return size * Math.max(1, Math.min(1.25, 1.25 - (size - 30) / 56)); }
  function Dash(c) {
    var cols = Math.max(1, c.p.w), rows = Math.max(1, c.p.h), w = c.w, h = c.h;
    var uw = w / (cols * 315 + (cols - 1) * 18.4), uh = h / (rows * 315 + (rows - 1) * 18.4), u = Math.max(0.2, Math.min(uw, uh));
    var tier = cols >= 3 && rows >= 3 ? 1.4 : cols >= 2 && rows >= 2 ? 1.12 : 1, t = (u < 1 ? Math.sqrt(u) : u) * tier;
    var corner = TT.inset(Math.min(w / cols, h / rows), c.k), pad = corner * 0.6, floor = u < 0.8 ? TT.denseSecondary : TT.secondary;
    var d = { c: c, w: w, h: h, cols: cols, rows: rows, u: u, t: t, corner: corner, pad: pad, iw: w - 2 * pad, ih: h - 2 * pad, gs: h / 315, floor: floor,
      small: cols === 1 && rows === 1, wide: rows === 1 && cols >= 2, large: cols >= 3 && rows >= 3, dark: !!c.dark };
    d.pt = function (size) { return Math.max(floor, lift(size) * t); };
    d.ink = function (on) { return on ? "rgba(0,0,0,.8)" : d.dark ? "rgba(0,0,0,.78)" : "#fff"; };
    d.dim = function (on) { return on ? "rgba(0,0,0,.4)" : d.dark ? "rgba(0,0,0,.53)" : "rgba(255,255,255,.68)"; };
    return d;
  }
  /** A one-line text box (canvas pts): its line box from y, x..x+w, aligned left / right / center, cut with "…" if it runs over. */
  function dtext(root, text, x, y, w, size, o) {
    o = o || {};
    var e = RW.el("div", "tx dt-t" + (o.cls ? " " + o.cls : ""));
    e.textContent = text == null ? "" : String(text);
    var lines = o.lines || 1, st = e.style;
    st.left = px(x); st.top = px(y); st.width = px(Math.max(1, w)); st.height = px(size * 1.193 * lines); st.fontSize = px(size); st.lineHeight = px(size * 1.193);
    st.fontWeight = o.weight || 400; st.textAlign = o.align || "left";
    if (lines === 2) { e.className += " tx2"; st.whiteSpace = "pre-line"; }
    if (o.color) st.color = o.color;
    if (o.opacity != null) st.opacity = o.opacity;
    if (o.num) e.className += " num";
    root.appendChild(e); return e;
  }
  function dglyph(root, name, size, x, y, color) {
    var e = RW.el("div", "gl", icon(name, RW.n(size))); RW.box(e, x, y, size, size);
    if (color) e.style.color = color;
    root.appendChild(e); return e;
  }
  /** Fits a word-wrapped label: its size and lines (TileText.fit, the 17 / 15 floor) and the text with its break placed. */
  function dfit(d, text, size, width, wrap) {
    var f = TT.fit(text, Math.max(d.floor, size), true, Math.max(20, width), !!wrap, d.floor), sz = Math.max(d.floor, f.size);
    return { size: sz, lines: f.lines, text: f.lines === 2 ? TT.twoLines(text, sz, true, width) : TT.cutWords(text, sz, true, width) };
  }
  /** The tile's header: the symbol, the title (fit to the room left) and a trailing note that gives way to the title: its short
      form if it has one (else nothing), with no short form shortened at a word, then left out. Returns the header's bottom. */
  function dheader(root, d, title, sym, trailing, short, on) {
    var gS = d.pt(24), tP = d.pt(27), nP = d.pt(25), glyphW = sym ? gS * 1.2 + 8 * d.t : 0, pull = d.corner * 0.35;
    var titleNeed = Math.min(RW.tw(title, Math.max(TT.secondary, 27 * d.t), 600) + 4, d.iw * 0.7);
    var left = d.iw - glyphW - titleNeed - 12 - pull, note = null;
    if (trailing) {
      if (RW.tw(trailing, nP, 600) <= left) note = trailing;
      else if (short) note = RW.tw(short, nP, 600) <= left ? short : null;
      else { note = TT.oneLine(trailing, nP, true, left) || null; }
    }
    var y = d.pad, lineH = tP * 1.193, x = d.pad;
    if (sym) dglyph(root, sym, gS * 1.15, x, y + (lineH - gS * 1.15) / 2, on ? d.ink(true) : null);
    var room = d.iw - glyphW - (note ? RW.tw(note, nP, 600) + 12 + pull : 0), f = dfit(d, title, 27 * d.t, room, false);
    dtext(root, f.text, x + glyphW, y + (lineH - f.size * 1.193) / 2, room, f.size, { weight: 600 });
    if (note) dtext(root, note, d.pad, y + (lineH - nP * 1.193) / 2, d.iw - pull, nP, { weight: 500, align: "right", color: d.dim(on) });
    return y + lineH;
  }
  /** A 1 x 1: Home Modular's glyph, title and subtitle (HMLabel); draw(cx, cy, scale, s, sy) puts the glyph or value. */
  function dglance(d, root, title, subtitle, on, draw, o) { hmLabel(root, d.c, title, subtitle, on, draw, o); }
  function dempty(d, root, header, sym, line) {
    if (d.small) { dglance(d, root, header, line, false, function (cx, cy, k, s) { var g = glyph(sym, 70 * d.gs * k, cx, cy); g.style.opacity = 0.7; root.appendChild(g); }); return { on: false, empty: true }; }
    var y = dheader(root, d, header, sym), f = dfit(d, line, 30 * d.t, d.iw, true);
    dtext(root, f.text, d.pad, y + (d.h - d.pad - y) / 2 - f.size * 1.193 * f.lines / 2, d.iw, f.size, { weight: 600, color: d.dim(false), lines: f.lines });
    return { on: false, empty: true };
  }
  function st(id) { return (Home.states && Home.states[id]) || null; }
  function attr(id) { var s = st(id); return (s && s.attributes) || {}; }
  function fname(id) { var a = attr(id); return a.friendly_name || id.split(".")[1].replace(/_/g, " "); }
  function roomOf(id) { return (Home.areas && Home.areas.byEntity && Home.areas.byEntity[id]) || null; }
  function unavailable(id) { var s = st(id); return !s || s.state === "unavailable" || s.state === "unknown"; }
  function ids(prefix, test) { var out = []; for (var k in Home.states) if (k.indexOf(prefix) === 0 && !(Home.areas && Home.areas.hidden && Home.areas.hidden[k]) && (!test || test(k, Home.states[k]))) out.push(k); return out.sort(); }
  function num(v) { var n = parseFloat(v); return isNaN(n) ? null : n; }
  function fmtNum(v) { return Math.abs(v) >= 100 ? String(Math.round(v)) : String(Math.round(v * 10) / 10); }
  function deg(v) { return v == null ? "--" : Math.round(v) + "°"; }
  function power(w) { return Math.abs(w) >= 1000 ? [String(Math.round(w / 100) / 10), "kW"] : [String(Math.round(w)), "W"]; }
  function timeOf(iso) { var dd = new Date(iso); return isNaN(dd.getTime()) ? "" : String(RW.shortTime ? RW.shortTime(dd) : dd.getHours() + ":" + RW.pad2(dd.getMinutes())).replace(/ (AM|PM)$/i, NBSP + "$1"); }
  /** A big value with its unit at 0.42 of the size (the sensor and energy readings). */
  function dvalue(root, v, unit, x, y, w, size, o) {
    o = o || {};
    var e = RW.el("div", "tx dt-t num");
    e.innerHTML = RW.esc(v) + (unit ? '<span style="font-size:' + px(size * 0.42) + ';font-weight:600">' + (unit === "%" ? "%" : " " + RW.esc(unit)) + "</span>" : "");
    var stl = e.style; stl.left = px(x); stl.top = px(y); stl.width = px(w); stl.height = px(size * 1.193); stl.fontSize = px(size); stl.lineHeight = px(size * 1.193); stl.fontWeight = o.weight || 400; stl.textAlign = o.align || "left";
    var need = RW.tw(v, size, o.weight || 400) + (unit ? RW.tw(" " + unit, size * 0.42, 600) : 0);
    if (need > w) stl.fontSize = px(Math.max(size * 0.4, size * w / need));
    root.appendChild(e); return e;
  }
  /** A row: a glyph, a label and a right-aligned value, in one line of height h. */
  function drow(root, d, y, hh, sym, label, value, o) {
    o = o || {};
    var size = o.size || d.pt(25), x = d.pad, gW = sym ? size * 1.4 : 0;
    if (sym) dglyph(root, sym, size * 1.15, x, y + (hh - size * 1.15) / 2, o.tint);
    var vw = value ? RW.tw(value, size, o.vweight || 400) + 4 : 0;
    dtext(root, label, x + gW, y + (hh - size * 1.193) / 2, d.iw - gW - vw - 8, size, { weight: o.weight || 600, opacity: o.opacity });
    if (value) dtext(root, value, x, y + (hh - size * 1.193) / 2, d.iw, size, { align: "right", color: o.vcolor || d.dim(false), weight: o.vweight || 400, opacity: o.opacity });
  }
  function drule(root, d, y) { var r = RW.el("div", "dt-rule"); RW.box(r, d.pad, y, d.iw, 1 / RW.S); root.appendChild(r); }
  /** A round glass button (± and transport): data-dash on it names the action for the face's tap. */
  var ROUND_SAY = { "backward.fill": window.RW.tr("Previous track"), "forward.fill": window.RW.tr("Next track"), "pause.fill": window.RW.tr("Pause"), "play.fill": window.RW.tr("Play"), "plus": window.RW.tr("Add"), "minus": window.RW.tr("Remove") };
  function dround(root, d, sym, x, y, size, act, on) {
    var b = RW.el("div", "dt-btn" + (on ? " on" : ""), icon(sym, RW.n(size * 0.42)));
    RW.box(b, x, y, size, size); b.style.borderRadius = px(size / 2); b.setAttribute("data-dash", act);
    b.setAttribute("role", "button"); b.setAttribute("aria-label", ROUND_SAY[sym] || (/^lock/.test(act) ? (sym === "lock.fill" ? "Unlock" : "Lock") : sym.replace(/\.fill$/, "").replace(/\./g, " ")));
    root.appendChild(b); return b;
  }
  function dpill(root, d, label, x, y, hh, act, sel, gl) {
    var sz = d.pt(24), w = gl ? hh : RW.tw(label, sz, 600) + 36 * d.t;
    var b = RW.el("div", "dt-pill" + (sel ? " sel" : ""), gl ? icon(gl, RW.n(d.pt(22))) : RW.esc(label));
    RW.box(b, x, y, w, hh); b.style.borderRadius = px(hh / 2); b.style.fontSize = px(sz); b.style.lineHeight = px(hh); b.setAttribute("data-dash", act); b.setAttribute("aria-label", label);
    root.appendChild(b); return w;
  }

  /* ---------- 1. Sensor ---------- */
  var SENSOR_SYM = { temperature: "thermometer.medium", humidity: "humidity.fill", moisture: "humidity.fill", power: "bolt.fill", energy: "bolt.fill", current: "bolt.fill", voltage: "bolt.fill",
    battery: "battery.75percent", illuminance: "sun.max.fill", pressure: "gauge.with.dots.needle.50percent", atmospheric_pressure: "gauge.with.dots.needle.50percent", carbon_dioxide: "carbon.dioxide.cloud.fill",
    co2: "carbon.dioxide.cloud.fill", aqi: "aqi.medium", pm25: "aqi.medium", pm10: "aqi.medium", signal_strength: "wifi", wind_speed: "wind", precipitation: "cloud.rain.fill", precipitation_intensity: "cloud.rain.fill" };
  function sensorPick(param) {
    if (param) return st(param) ? param : null;
    var l = ids("sensor.", function (k, s) { return num(s.state) != null; });
    return l.filter(function (k) { return attr(k).device_class === "temperature"; })[0] || l[0] || null;
  }
  T.haSensor = function (c, root) {
    var d = Dash(c), id = sensorPick(c.it.param);
    if (!id) return dempty(d, root, window.RW.tr("Sensor"), "gauge.with.dots.needle.50percent", c.it.param ? window.RW.tr("Not Available") : window.RW.tr("No Sensors"));
    var a = attr(id), dc = a.device_class, room = roomOf(id), name = fname(id), off = unavailable(id), v = /^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(st(id).state) ? num(st(id).state) : null, unit = a.unit_of_measurement || "";
    var temp = dc === "temperature", shown = off ? "—" : v == null ? st(id).state : temp ? (Math.round(v * 10) / 10) + "°" : fmtNum(v), u = off || temp || v == null ? "" : unit;
    var sub = off ? window.RW.tr("No Response") : room || (dc === "aqi" ? window.RW.tr("Air Quality") : dc === "pm25" ? window.RW.tr("PM2.5") : dc ? dc.replace(/_/g, " ").replace(/\b\w/g, function (m) { return m.toUpperCase(); }) : window.RW.tr("Sensor"));
    var short = TT.shortName(name, room || "") || name, sym = c.it.icon || SENSOR_SYM[dc] || "gauge.with.dots.needle.50percent";
    root.style.color = d.ink(false);
    if (d.small) {
      dglance(d, root, short, sub, false, function (cx, cy, k) {
        var size = 66 * d.gs; dvalue(root, shown, u, cx - (c.w - 30 * d.gs) / 2, cy - size * 1.193 / 2, c.w - 30 * d.gs, size, { weight: 500, align: "center" });
      }, { oneLine: true, keepGlyph: true });
      return { on: false, dash: { open: id } };
    }
    if (d.wide) {
      var col = d.iw * 0.48, f = dfit(d, short, 27 * d.t, col, true), y = d.pad;
      dtext(root, f.text, d.pad, y, col, f.size, { weight: 600, lines: f.lines }); y += f.size * 1.193 * f.lines + 4 * d.t;
      dtext(root, sub, d.pad, y, col, d.pt(25), { color: d.dim(false) });
      var vs = Math.min(92 * d.t, (d.h - d.pad - (y + d.pt(25) * 1.193)) / 1.193);
      dvalue(root, shown, u, d.pad, d.h - d.pad - vs * 1.193, col, vs);
      dglyph(root, sym, d.pt(30) * 1.2, d.w - d.pad - d.pt(30) * 1.2, d.pad);
      return { on: false, dash: { open: id } };
    }
    var y2 = dheader(root, d, room ? short : name, sym, d.large ? room : null);
    if (!d.large) { dtext(root, sub, d.pad, y2 + 4 * d.t, d.iw, d.pt(25), { color: d.dim(false) }); y2 += d.pt(25) * 1.193 + 4 * d.t; }
    var vs2 = Math.min((d.large ? 170 : 128) * d.t, (d.h - d.pad - y2) / 1.35);
    dvalue(root, shown, u, d.pad, y2 + 6 * d.t, d.iw, vs2);
    return { on: false, dash: { open: id } };
  };

  /* ---------- 2. Climate ---------- */
  function climatePick(param) {
    var l = Home.thermostats; if (!param || param === "all") return Home.thermostat || l[0] || null;
    return l.filter(function (t) { return t.id === param; })[0] || null;
  }
  function climateDoing(t) {
    if (!t.reachable) return window.RW.tr("No Response");
    if (t.hvacMode === "off") return window.RW.tr("Off");
    var a = attr(t.id).hvac_action;
    return ({ heating: window.RW.tr("Heating"), cooling: window.RW.tr("Cooling"), drying: window.RW.tr("Drying"), fan: window.RW.tr("Fan"), idle: window.RW.tr("Idle") })[a] || ({ heat: window.RW.tr("Heat"), cool: window.RW.tr("Cool"), heat_cool: "Heat/Cool", auto: window.RW.tr("Auto"), dry: window.RW.tr("Dry"), fan_only: window.RW.tr("Fan") })[t.hvacMode] || window.RW.tr("On");
  }
  /** Never the room twice: "Bedroom AC" in Bedroom is "AC" over "Bedroom • 71°"; a thermostat named for its room keeps the name. */
  function climateTitle(t, room) { return room && t.room ? (TT.shortName(t.name, t.room) || t.name) : t.name; }
  function climateSub(t, room) {
    if (!t.reachable) return window.RW.tr("No Response");
    var now = t.temperature != null ? " • " + deg(t.temperature) : "", r = t.room && TT.shortName(t.name, t.room) != null ? t.room : null;
    return (room && r ? r : climateDoing(t)) + now;
  }
  function climateTarget(t) {
    var a = attr(t.id);
    if ((t.hvacMode === "heat_cool" || t.hvacMode === "auto") && a.target_temp_low != null && a.target_temp_high != null) return Math.round(a.target_temp_low) + "–" + deg(a.target_temp_high);
    return deg(t.target != null ? t.target : t.temperature);
  }
  function modePill(root, d, t, x, y, on) {
    var hh = 52 * d.t, label = ({ heat: window.RW.tr("Heat"), cool: window.RW.tr("Cool"), heat_cool: window.RW.tr("Auto"), auto: window.RW.tr("Auto"), off: window.RW.tr("Off"), dry: window.RW.tr("Dry"), fan_only: window.RW.tr("Fan") })[t.hvacMode] || window.RW.tr("Mode");
    var w = RW.tw(label, d.pt(24), 600) + 36 * d.t;
    dpill(root, d, label, x - w, y, hh, "mode:" + t.id, false);
  }
  T.haClimate = function (c, root) {
    var d = Dash(c), all = c.it.param === "all" && !d.small && !d.wide, t = climatePick(c.it.param);
    if (!t && !all) return dempty(d, root, window.RW.tr("Climate"), "thermometer.medium", c.it.param ? window.RW.tr("Not Available") : window.RW.tr("No Thermostats"));
    if (all) {
      var list = Home.thermostats;
      if (!list.length) return dempty(d, root, window.RW.tr("Climate"), "thermometer.medium", window.RW.tr("No Thermostats"));
      root.style.color = d.ink(false);
      var act = list.filter(function (x) { return x.isOn; }).length, y = dheader(root, d, window.RW.tr("Climate"), "thermometer.medium", act ? act + window.RW.tr(" On") : null) + 8 * d.t;
      var fitH = (d.h - d.pad - y) / list.length, rowH = Math.max(112 * d.t, Math.min(fitH, 230 * d.t)), z = rowH / (112 * d.t), n = Math.max(1, Math.floor((d.h - d.pad - y) / rowH));
      list.slice(0, n).forEach(function (th, i) {
        var ry = y + i * rowH, bd = 60 * Math.min(z, 1.4) * d.t, ts = d.pt(27 * Math.min(z, 1.4));
        if (i) drule(root, d, ry);
        dtext(root, climateTitle(th, z > 1.3), d.pad, ry + rowH / 2 - ts * 1.193, d.iw * 0.45, ts, { weight: 600 });
        dtext(root, climateSub(th, z > 1.3), d.pad, ry + rowH / 2, d.iw * 0.45, d.pt(23 * Math.min(z, 1.4)), { color: d.dim(false) });
        dround(root, d, "plus", d.w - d.pad - bd, ry + (rowH - bd) / 2, bd, "step:" + th.id + ":1");
        dround(root, d, "minus", d.w - d.pad - 2 * bd - 14 * d.t, ry + (rowH - bd) / 2, bd, "step:" + th.id + ":-1");
        var vs = d.pt(50 * Math.min(z, 2));
        dtext(root, climateTarget(th), d.pad, ry + (rowH - vs * 1.193) / 2, d.iw - 2 * bd - 28 * d.t, vs, { align: "right", weight: 500, num: true });
      });
      return { on: false, dash: { open: list[0].id } };
    }
    var on = t.isOn && t.reachable;
    root.style.color = d.ink(on);
    if (d.small) {
      dglance(d, root, t.name, climateSub(t, false), on, function (cx, cy, k) { var size = 66 * d.gs; dvalue(root, climateTarget(t), "", cx - c.w / 2, cy - size * 1.193 / 2, c.w, size, { weight: 500, align: "center" }); });
      return { on: on, dash: { open: t.id } };
    }
    if (d.wide) {
      var col = d.iw * 0.5, y1 = d.pad, ft = dfit(d, climateTitle(t, true), 27 * d.t, col, false);
      dtext(root, ft.text, d.pad, y1, col, ft.size, { weight: 600 }); y1 += ft.size * 1.193 + 4 * d.t;
      dtext(root, climateSub(t, true), d.pad, y1, col, d.pt(25), { color: d.dim(on) });
      var vs = Math.min(110 * d.t, (d.h - d.pad - y1 - d.pt(25) * 1.193) / 1.193);
      dtext(root, climateTarget(t), d.pad, d.h - d.pad - vs * 1.193, col, vs, { weight: 500, num: true });
      modePill(root, d, t, d.w - d.pad, d.pad, on);
      var bd2 = Math.min(70 * d.t, d.ih * 0.4);
      dround(root, d, "plus", d.w - d.pad - bd2, d.h - d.pad - bd2, bd2, "step:" + t.id + ":1", on);
      dround(root, d, "minus", d.w - d.pad - 2 * bd2 - 12 * d.t, d.h - d.pad - bd2, bd2, "step:" + t.id + ":-1", on);
      return { on: on, dash: { open: t.id } };
    }
    // medium and large: the hero's layout (value 282·s, chevrons at 0.138 / 0.862 W and 0.861 H), the mode pill on top
    var w = d.w, h = d.h, s = Math.min(w, h) / 648, oy = (h - 648 * s) / 2, ts2 = s < 1 ? Math.sqrt(s) : s;
    modePill(root, d, t, w / 2 + (RW.tw(window.RW.tr("Cool"), d.pt(24), 600) + 36 * d.t) / 2, oy + 70 * s - 26 * d.t, on);
    var v = RW.textBox(climateTarget(t), { x: w / 2, top: oy + 175 * s, w: w * 0.86, size: (t.hvacMode === "heat_cool" ? 190 : 282) * s, weight: 500, ascent: 0.717, letter: -8 * s, opacity: on ? 0.85 : 1, cls: "num" });
    root.appendChild(v);
    [[-1, 0.138, "chevron.down"], [1, 0.862, "chevron.up"]].forEach(function (q) { var b = RW.el("div", "stepper", icon(q[2], RW.n(64 * s * 1.05))); RW.box(b, w * q[1] - 55 * s, oy + 648 * s * 0.861 - 55 * s, 110 * s, 110 * s); b.setAttribute("data-dash", "step:" + t.id + ":" + q[0]); root.appendChild(b); });
    labels(root, { title: climateTitle(t, true), subtitle: climateSub(t, true) + (d.large && t.humidity != null ? " • " + Math.round(t.humidity) + "%" : ""), x: w / 2, top: oy + 545 * s - 22 * ts2, avail: w * 0.62,
      tSize: 34 * ts2, sSize: 34.5 * ts2, gap: 44 * ts2 - 34 * ts2 * 0.705, titleOpacity: on ? 0.75 : 1, subOpacity: on ? 0.45 : 0.6, lines: [1, 1] });
    return { on: on, dash: { open: t.id } };
  };

  /* ---------- 3. Energy ---------- */
  function energy() {
    var pw = ids("sensor.", function (k) { return attr(k).device_class === "power"; }), en = ids("sensor.", function (k) { return attr(k).device_class === "energy"; });
    var find = function (l, re) { return l.filter(function (k) { return re.test(k + " " + fname(k)); })[0] || null; };
    var home = find(pw, /home|house|consumption|load/i) || pw.filter(function (k) { return !/solar|grid|pv/i.test(k); })[0] || null, solar = find(pw, /solar|pv/i), grid = find(pw, /grid/i);
    var today = find(en, /today|daily/i) || en[0] || null;
    var val = function (k) { return k && !unavailable(k) ? num(st(k).state) : null; };
    return { power: val(home), solar: val(solar), grid: val(grid), today: val(today), any: !!(home || solar || grid || today), id: home || today };
  }
  T.haEnergy = function (c, root) {
    var d = Dash(c), e = energy();
    if (!e.any) return dempty(d, root, window.RW.tr("Energy"), "bolt.fill", window.RW.tr("No Energy Data"));
    root.style.color = d.ink(false);
    var now = e.power != null ? power(e.power) : null, todayText = e.today != null ? fmtNum(e.today) + " kWh Today" : null;
    if (d.small) {
      dglance(d, root, window.RW.tr("Energy"), (now ? todayText : null) || window.RW.tr("Using Now"), false, function (cx, cy) {
        var size = 66 * d.gs; dvalue(root, now ? now[0] : e.today != null ? fmtNum(e.today) : "—", now ? now[1] : "kWh", cx - c.w / 2 + 10, cy - size * 1.193 / 2, c.w - 20, size, { weight: 500, align: "center" });
      }, { keepGlyph: true, wrapSub: false });   // glyph-and-two-lines like native: "8.4 kWh Today" drops "Today" before it wraps
      return { on: false, dash: { open: e.id } };
    }
    var y = dheader(root, d, window.RW.tr("Energy"), "bolt.fill");
    if (d.wide) {
      var vs = Math.min(72 * d.t, (d.h - y - d.pad - d.pt(23) * 1.193 * (e.solar != null ? 2 : 1)) / 1.3), cw = (d.iw - 30 * d.u) / 2;
      var top = d.h - d.pad - vs * 1.193 - (e.solar != null ? d.pt(23) * 1.193 + 8 * d.t : 0) - d.pt(23) * 1.193;
      dtext(root, window.RW.tr("Now"), d.pad, top, cw, d.pt(23), { weight: 500, color: d.dim(false) });
      dvalue(root, now ? now[0] : "—", now ? now[1] : "", d.pad, top + d.pt(23) * 1.193, cw, vs, { weight: 500 });
      if (e.today != null) { dtext(root, window.RW.tr("Today"), d.pad + cw + 30 * d.u, top, cw, d.pt(23), { weight: 500, color: d.dim(false) }); dvalue(root, fmtNum(e.today), "kWh", d.pad + cw + 30 * d.u, top + d.pt(23) * 1.193, cw, vs, { weight: 500 }); }
      if (e.solar != null) { var sp = power(e.solar), gp = e.grid != null ? power(Math.abs(e.grid)) : null; drow(root, d, d.h - d.pad - d.pt(23) * 1.3, d.pt(23) * 1.3, "sun.max.fill", sp[0] + " " + sp[1] + (gp ? (e.grid < 0 ? window.RW.tr("  ·  Sending ") : window.RW.tr("  ·  From Grid ")) + gp[0] + " " + gp[1] : ""), null, { size: d.pt(23), weight: 500, tint: "#FFD60A" }); }
      return { on: false, dash: { open: e.id } };
    }
    dtext(root, window.RW.tr("Using Now"), d.pad, y + 8 * d.t, d.iw, d.pt(25), { weight: 500, color: d.dim(false) }); y += d.pt(25) * 1.193 + 8 * d.t;
    var rowsN = (e.solar != null ? 1 : 0) + (e.grid != null ? 1 : 0) + (d.large && e.power != null ? 1 : 0), rowH = d.pt(25) * 1.45, foot = rowsN * rowH + (e.power != null && (e.solar != null || e.grid != null) ? 14 * d.t + 20 * d.t : 0);
    var big = Math.min((d.large ? 150 : 110) * d.t, (d.h - d.pad - y - foot - (todayText ? d.pt(27) * 1.3 : 0)) / 1.2);
    dvalue(root, now ? now[0] : "—", now ? now[1] : "", d.pad, y, d.iw, big, { weight: 500 }); y += big * 1.193;
    if (todayText) dtext(root, todayText, d.pad, y, d.iw, d.pt(27), { weight: 600 });
    var ry = d.h - d.pad - rowsN * rowH;
    if (e.power != null && (e.solar != null || e.grid != null)) {
      var used = Math.max(e.power, 1), fromSolar = Math.min(1, Math.max(0, ((e.solar || 0) - Math.max(0, -(e.grid || 0))) / used)), bar = RW.el("div", "dt-bar"), bh = 14 * d.t;
      RW.box(bar, d.pad, ry - bh - 12 * d.t, d.iw, bh); bar.style.borderRadius = px(bh / 2);
      bar.innerHTML = '<i style="width:' + (fromSolar * 100).toFixed(1) + '%;background:#FFD60A"></i>'; root.appendChild(bar);
    }
    var row = function (sym, label, shortL, w, tint) {
      var p = power(w), v = p[0] + " " + p[1], room = d.iw - d.pt(25) * 1.4 - RW.tw(v, d.pt(25), 400) - 12, shown = RW.tw(label, d.pt(25), 600) <= room ? label : shortL && RW.tw(shortL, d.pt(25), 600) <= room ? shortL : TT.oneLine(shortL || label, d.pt(25), true, room);
      drow(root, d, ry, rowH, sym, shown, v, { tint: tint }); ry += rowH;
    };
    if (e.solar != null) row("sun.max.fill", window.RW.tr("Solar"), null, e.solar, "#FFD60A");
    if (e.grid != null) row(e.grid < 0 ? "arrow.up.forward" : "powerplug.fill", e.grid < 0 ? window.RW.tr("Sending to Grid") : window.RW.tr("From Grid"), e.grid < 0 ? window.RW.tr("To Grid") : window.RW.tr("Grid"), Math.abs(e.grid));
    if (d.large && e.power != null) row("house.fill", window.RW.tr("Home"), null, e.power);
    return { on: false, dash: { open: e.id } };
  };

  /* ---------- 4. Doors & Windows ---------- */
  function openings() {
    return Home.accessories.filter(function (a) { return a.kind === "sensor" && ["door", "window", "garage_door", "opening"].indexOf(a.sensorType) >= 0 && !/mop/i.test(a.name); })
      .map(function (a) { var n = a.name.replace(/ (Contact|Sensor)$/i, ""); return { id: a.id, name: n, short: TT.shortName(n, a.room) || n, room: a.room, open: a.isOn, sym: a.sensorType === "window" ? (a.isOn ? "window.vertical.open" : "window.vertical.closed") : (a.isOn ? "door.left.hand.open" : "door.left.hand.closed") }; });
  }
  T.haOpenings = function (c, root) {
    var d = Dash(c), all = openings(), open = all.filter(function (o) { return o.open; });
    if (!all.length) return dempty(d, root, window.RW.tr("Doors & Windows"), "door.left.hand.closed", window.RW.tr("No Sensors"));
    root.style.color = d.ink(false);
    var title = !open.length ? window.RW.tr("All Closed") : open.length === 1 ? (open[0].room ? open[0].short : open[0].name) : open.length + window.RW.tr(" Open");
    var sub = open.length === 1 ? window.RW.tr("Open") + (open[0].room ? " • " + open[0].room : "") : !open.length ? all.length + window.RW.tr(" Doors and Windows") : open.map(function (o) { return o.name; }).join(", ");
    var gl = open[0] ? open[0].sym : all.every(function (o) { return /window/.test(o.sym); }) ? "window.vertical.closed" : "door.left.hand.closed";
    if (d.small) { dglance(d, root, title, open.length === 1 ? (open[0].room || window.RW.tr("Open")) : window.RW.tr("Doors & Windows"), false, function (cx, cy, k) { root.appendChild(glyph(c.it.icon || gl, 77 * d.gs * k, cx, cy)); }); return { on: false }; }
    var z = d.large ? Math.min(1.7, Math.max(1, d.ih / ((250 + 56 * (all.length + 1)) * d.t))) : 1, y = dheader(root, d, window.RW.tr("Doors & Windows"), "door.left.hand.closed", d.wide ? null : open.length + " of " + all.length + window.RW.tr(" Open"));
    var gS = d.pt(66 * z), blockH = Math.max(gS * 1.2, d.pt(44 * z) * 1.193 + d.pt(25 * z) * 1.193), by = d.wide ? y + (d.h - d.pad - y - blockH) / 2 : y + 30 * z * d.t;
    dglyph(root, gl, gS * 1.15, d.pad, by + (blockH - gS * 1.15) / 2);
    var tx = d.pad + 80 * z * d.t + 18 * d.t, f = dfit(d, title, 44 * z * d.t, d.w - d.pad - tx, true);
    dtext(root, f.text, tx, by, d.w - d.pad - tx, f.size, { weight: 600, lines: f.lines });
    dtext(root, sub, tx, by + f.size * 1.193 * f.lines, d.w - d.pad - tx, d.pt(25 * z), { color: d.dim(false) });
    if (!d.wide) {
      var ry = by + blockH + 22 * d.t, rowH = 56 * z * d.t, n = Math.floor((d.h - d.pad - ry - 6 * d.t) / rowH);
      if (n > 0) {
        drule(root, d, ry); ry += 6 * d.t;
        var shown = all.slice(0, all.length > n ? Math.max(0, n - 1) : n);
        shown.forEach(function (o) { drow(root, d, ry, rowH, o.sym, o.name, o.open ? window.RW.tr("Open") : window.RW.tr("Closed"), { size: d.pt(26 * z), weight: o.open ? 600 : 400, vcolor: o.open ? d.ink(false) : d.dim(false), opacity: o.open ? 1 : 0.75 }); ry += rowH; });
        if (all.length > shown.length) dtext(root, (all.length - shown.length) + window.RW.tr(" More"), d.pad, ry + (rowH - d.pt(23) * 1.193) / 2, d.iw, d.pt(23), { weight: 500, color: d.dim(false) });
      }
    }
    return { on: false };
  };

  /* ---------- 5. Security ---------- */
  function alarm() { var l = ids("alarm_control_panel."); return l[0] || null; }
  function alarmWords(s) { return ({ disarmed: window.RW.tr("Disarmed"), armed_home: window.RW.tr("Armed Home"), armed_away: window.RW.tr("Armed Away"), armed_night: window.RW.tr("Armed Night"), armed_vacation: window.RW.tr("Armed Vacation"), armed_custom_bypass: window.RW.tr("Armed"), arming: window.RW.tr("Arming…"), pending: window.RW.tr("Pending…"), disarming: window.RW.tr("Disarming…"), triggered: window.RW.tr("Triggered") })[s] || window.RW.tr("Unavailable"); }
  var MODE_GLYPH = { armed_home: "house.fill", armed_away: "figure.walk.departure", armed_night: "moon.fill", disarmed: "shield.slash" };
  T.haSecurity = function (c, root) {
    var d = Dash(c), al = alarm(), locks = Home.accessories.filter(function (a) { return a.kind === "lock"; }), open = locks.filter(function (a) { return !a.isOn; });
    if (!al && !locks.length) return dempty(d, root, window.RW.tr("Security"), "lock.shield.fill", window.RW.tr("No Locks or Alarm"));
    root.style.color = d.ink(false);
    var as = al ? st(al).state : null, armed = as && as.indexOf("armed") === 0, words = al ? alarmWords(as) : null;
    var lockLine = !locks.length ? null : !open.length ? window.RW.tr("All Locked") : open.length === 1 ? (TT.shortName(open[0].name, "") || open[0].name) + window.RW.tr(" Unlocked") : open.length + window.RW.tr(" Unlocked");
    if (d.small) {
      // two short lines like native's small tiles (a title that wrapped made three): "Back Door / Unlocked", "All Locked / Disarmed"
      var one = open.length === 1 ? (TT.shortName(open[0].name, open[0].room) || open[0].name) : null;
      var title = armed ? words : one ? one : open.length > 1 ? open.length + window.RW.tr(" Unlocked") : locks.length ? window.RW.tr("All Locked") : words || window.RW.tr("Security");
      var sub = armed ? (open.length ? open.length + window.RW.tr(" Unlocked") : locks.length ? window.RW.tr("All Locked") : window.RW.tr("Security")) : one ? window.RW.tr("Unlocked") : al ? words : window.RW.tr("Security");
      dglance(d, root, title, sub, false, function (cx, cy, k) { root.appendChild(glyph(c.it.icon || (armed ? "lock.shield.fill" : open.length ? "lock.open.fill" : "lock.fill"), 82 * d.gs * k, cx, cy)); });
      return { on: false };
    }
    var y = dheader(root, d, al ? fname(al) : window.RW.tr("Security"), "lock.shield.fill", d.wide || !locks.length ? null : !open.length ? locks.length + window.RW.tr(" Locked") : open.length + " of " + locks.length + window.RW.tr(" Unlocked"), open.length ? open.length + window.RW.tr(" Unlocked") : null);
    if (al) {
      var ws = d.pt(d.wide ? 44 : 56), wf = dfit(d, words, (d.wide ? 44 : 56) * d.t, d.iw, false);
      if (d.wide) {   // the block (state, chips, lock line) sits in the middle of the space under the header (a 25% band was left below)
        var blockH = wf.size * 1.193 + 12 * d.t + 52 * d.t + 10 * d.t + (lockLine ? d.pt(25) * 1.3 : 0), spare = d.h - d.pad - y - blockH;
        if (spare > 0) y += spare / 2;
      }
      dtext(root, wf.text, d.pad, y + 6 * d.t, d.iw, wf.size, { weight: 600, color: as === "triggered" ? "#FF453A" : null }); y += wf.size * 1.193 + 12 * d.t;
      // chips: every mode as words when they fit; else the current one keeps its word and the rest are glyphs; else all glyphs
      var feats = +(attr(al).supported_features || 0), modes = [[window.RW.tr("Home"), "armed_home", 1], [window.RW.tr("Away"), "armed_away", 2], [window.RW.tr("Night"), "armed_night", 4]].filter(function (m) { return !feats || (feats & m[2]); });
      var all = modes.map(function (m) { return [m[0], m[1]]; }).concat([[window.RW.tr("Off"), "disarmed"]]), hh = 52 * d.t, gap = 10 * d.t, padX = 36 * d.t, sz = d.pt(24);
      var wordW = function (m) { return RW.tw(m[0], sz, 600) + padX; };
      var words2 = all.reduce(function (s2, m) { return s2 + wordW(m); }, 0) + gap * (all.length - 1), cur = all.filter(function (m) { return m[1] === as; })[0];
      var mixed = (cur ? wordW(cur) : 0) + hh * (all.length - (cur ? 1 : 0)) + gap * (all.length - 1), style = words2 <= d.iw ? 0 : mixed <= d.iw ? 1 : 2;
      var cy = y, room = d.h - d.pad - y, lineH = d.pt(25) * 1.3;
      // a one-row tile: the lock line only where it fits under the chips, else the chips alone
      var x = d.pad;
      all.forEach(function (m) { var sel = m[1] === as, g = style === 2 || (style === 1 && !sel) ? MODE_GLYPH[m[1]] : null; x += dpill(root, d, m[0], x, cy, hh, (m[1] === "disarmed" ? "disarm:" : "arm:" + m[1].replace("armed_", "") + ":") + al, sel, g) + gap; });
      y += hh + 10 * d.t;
      if (d.wide) { if (lockLine && room >= hh + 10 * d.t + lineH) dtext(root, lockLine, d.pad, y, d.iw, d.pt(25), { weight: 600 }); return { on: false }; }
      drule(root, d, y + 4 * d.t); y += 12 * d.t;
    }
    if (!d.wide || !al) {
      var z = d.large ? Math.min(1.6, Math.max(1, (d.h - d.pad - y) / (74 * d.t * Math.max(2, locks.length)))) : 1, rowH = 74 * z * d.t, n = Math.max(0, Math.floor((d.h - d.pad - y) / rowH));
      locks.slice(0, n).forEach(function (l) {
        var bd = 52 * z * d.t;
        dtext(root, TT.shortName(l.name, "") || l.name, d.pad, y + rowH / 2 - d.pt(26 * z) * 1.193, d.iw - bd - 10, d.pt(26 * z), { weight: 600 });
        dtext(root, l.reachable ? (l.isOn ? window.RW.tr("Locked") : window.RW.tr("Unlocked")) : window.RW.tr("No Response"), d.pad, y + rowH / 2, d.iw - bd - 10, d.pt(22 * z), { color: d.dim(false) });
        dround(root, d, l.isOn ? "lock.fill" : "lock.open.fill", d.w - d.pad - bd, y + (rowH - bd) / 2, bd, "lock:" + l.id, !l.isOn);
        y += rowH;
      });
    }
    return { on: false };
  };

  /* ---------- 6. Media ---------- */
  function mediaPick(param) {
    var l = Home.accessories.filter(function (a) { return a.kind === "media"; });
    if (param) return l.filter(function (a) { return a.id === param; })[0] || null;
    return l.filter(function (a) { return a.isOn; })[0] || l.filter(function (a) { return a.mediaTitle; })[0] || l[0] || null;
  }
  /** The generated cover for something playing with no artwork (the sample home, or a player that sends none): one of the art
      pieces, the same one for the same title and artist. */
  RW.tileArt = function (title, artist) { var h = 0, key = (title || "") + "|" + (artist || ""); for (var i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0; return art(h % 3); };
  function mediaArt(root, m, x, y, size, radius) {
    var pic = attr(m.id).entity_picture, e = RW.el("div", "dt-art"), fake = Home.ha && Home.ha.fake;
    RW.box(e, x, y, size, size); e.style.borderRadius = px(radius);
    var h = 0, key = (m.mediaTitle || "") + "|" + (m.mediaArtist || ""); for (var i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
    if (fake && m.mediaTitle) e.innerHTML = art(h % 3);
    else if (pic && m.mediaTitle && RW.haCSS(pic) !== "none") e.appendChild(RW.coverEl(pic, null, true));
    else e.innerHTML = '<div class="gl" style="position:absolute;left:0;top:0;width:100%;height:100%">' + icon("music.note", RW.n(size * 0.4)) + "</div>";
    root.appendChild(e); return e;
  }
  T.haMedia = function (c, root) {
    var d = Dash(c), m = mediaPick(c.it.param);
    if (!m) return dempty(d, root, window.RW.tr("Media"), "play.circle.fill", c.it.param ? window.RW.tr("Not Available") : window.RW.tr("No Speakers or TVs"));
    var a = st(m.id), playing = a && a.state === "playing", active = a && (a.state === "playing" || a.state === "paused") && !!m.mediaTitle, on = playing;
    var nm = RW.mediaLabels(m).title;
    var title = active ? m.mediaTitle : window.RW.tr("Not Playing"), sub = active ? (m.mediaArtist || nm) : (m.reachable ? nm : window.RW.tr("No Response"));
    root.style.color = d.ink(on);
    var transport = function (cx, cy, dd) {
      var gap = 18 * d.t, w3 = dd * 0.85 * 2 + dd + gap * 2, x0 = cx - w3 / 2;
      dround(root, d, "backward.fill", x0, cy - dd * 0.85 / 2, dd * 0.85, "media:media_previous_track:" + m.id, on);
      dround(root, d, playing ? "pause.fill" : "play.fill", x0 + dd * 0.85 + gap, cy - dd / 2, dd, "media:media_play_pause:" + m.id, on);
      dround(root, d, "forward.fill", x0 + dd * 0.85 + dd + 2 * gap, cy - dd * 0.85 / 2, dd * 0.85, "media:media_next_track:" + m.id, on);
    };
    if (d.small) {
      // the artist stays on one line, and the art carries a play/pause badge (a tap on it plays or pauses; elsewhere opens)
      dglance(d, root, title, sub, on, function (cx, cy, k) {
        var sz = 128 * d.gs * k, bd = Math.max(30, sz * 0.36);
        mediaArt(root, m, cx - sz / 2, cy - sz / 2, sz, 14 * d.gs);
        dround(root, d, playing ? "pause.fill" : "play.fill", cx + sz / 2 - bd * 0.7, cy + sz / 2 - bd * 0.7, bd, "media:media_play_pause:" + m.id, on);
      }, { keepGlyph: true, glyphSize: 128, wrapSub: false });
      return { on: on, dash: { open: m.id } };
    }
    if (d.wide) {
      var gap = d.pad * 0.8, colW = Math.max(40, d.iw - d.ih - gap), dd = Math.min(70 * d.t, colW / 3.4);
      mediaArt(root, m, d.pad, d.pad, d.ih, d.corner * 0.55);
      var x = d.pad + d.ih + gap, f = dfit(d, title, 29 * d.t, colW, true);
      dtext(root, f.text, x, d.pad, colW, f.size, { weight: 600, lines: f.lines });
      dtext(root, TT.oneLine(sub, d.pt(25), false, colW), x, d.pad + f.size * 1.193 * f.lines + 3 * d.t, colW, d.pt(25), { color: d.dim(on) });
      transport(x + (dd * 0.85 * 2 + dd + 36 * d.t) / 2, d.h - d.pad - dd / 2, dd);
      return { on: on, dash: { open: m.id } };
    }
    var artS = Math.max(40, Math.min(d.iw, d.ih - (d.large ? 250 : 220) * d.t)), ax = d.large ? (d.w - artS) / 2 : d.pad;
    mediaArt(root, m, ax, d.pad, artS, 22 * d.u);
    var y = d.pad + artS + 10 * d.t, ff = dfit(d, title, (d.large ? 34 : 29) * d.t, d.iw, false);
    dtext(root, ff.text, d.pad, y, d.iw, ff.size, { weight: 600 }); y += ff.size * 1.193;
    dtext(root, TT.oneLine(sub + (active && m.mediaArtist ? " — " + m.name : ""), d.pt(25), false, d.iw), d.pad, y, d.iw, d.pt(25), { color: d.dim(on) });
    var dd2 = (d.large ? 90 : 76) * d.t; transport(d.w / 2, d.h - d.pad - dd2 / 2, dd2);
    return { on: on, dash: { open: m.id } };
  };

  /* ---------- 7. People ---------- */
  var PEOPLE_FACE = { "person.alex": "dad", "person.sam": "mom", "person.grandma": "grandma", "person.jordan": "friend" };
  function people() {
    return ids("person.").map(function (k) {
      var s = st(k), a = s.attributes || {}, home = s.state === "home", fake = Home.ha && Home.ha.fake, who = PEOPLE_FACE[k];
      var pic = fake && RW.demoPerson ? (who ? RW.demoPerson(who) : null) : a.entity_picture || null, picHA = !fake;
      return { id: k, ha: picHA, name: a.friendly_name || k.split(".")[1], home: home, place: home ? window.RW.tr("Home") : s.state === "not_home" ? window.RW.tr("Away") : (s.state || window.RW.tr("Away")).replace(/_/g, " ").replace(/\b\w/g, function (m) { return m.toUpperCase(); }), pic: pic };
    });
  }
  function personFace(root, p, x, y, dd) {
    var e = RW.el("div", "dt-face"); RW.box(e, x, y, dd, dd); e.style.borderRadius = px(dd / 2);
    if (p.pic && (p.ha ? RW.haCSS(p.pic) : RW.cssURL(p.pic)) !== "none") e.appendChild(RW.coverEl(p.pic, null, p.ha));
    else { var g = RW.el("div", "gl"); g.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;font-weight:600"; g.style.fontSize = px(dd * 0.42); g.textContent = (p.name || "?").charAt(0).toUpperCase(); e.appendChild(g); }
    if (!p.home) e.style.opacity = 0.55;
    root.appendChild(e);
  }
  T.haPeople = function (c, root) {
    var d = Dash(c), all = people(), home = all.filter(function (p) { return p.home; });
    if (!all.length) return dempty(d, root, window.RW.tr("People"), "person.2.fill", window.RW.tr("No People"));
    root.style.color = d.ink(false);
    var first = function (n) { return String(n).split(" ")[0]; };
    if (d.small) {
      var title = !home.length ? window.RW.tr("No One Home") : home.length === 1 ? first(home[0].name) + window.RW.tr(" Is Home") : home.length + window.RW.tr(" People Home"), away = all.length - home.length;
      dglance(d, root, title, away ? away + window.RW.tr(" Away") : window.RW.tr("Everyone Home"), false, function (cx, cy, k) {
        var dd = 84 * d.gs * k, n = Math.min(3, all.length), step = dd * 0.7, x0 = cx - (dd + step * (n - 1)) / 2;
        for (var i = 0; i < n; i++) personFace(root, all[i], x0 + i * step, cy - dd / 2, dd);
      });
      return { on: false };
    }
    var y = dheader(root, d, window.RW.tr("People"), "person.2.fill", home.length + window.RW.tr(" Home")), n = all.length;
    var cols = d.wide ? Math.min(n, Math.max(1, Math.floor(d.iw / (150 * d.t)))) : Math.min(n, Math.max(1, Math.ceil(Math.sqrt(n * d.iw / Math.max(1, d.ih - 50 * d.t)))));
    var rowsN = d.wide ? 1 : Math.ceil(n / cols), cellH = (d.h - d.pad - y) / rowsN, txt = d.pt(25) * 1.193 + d.pt(22) * 1.193 + 12 * d.t;
    var dd = Math.max(36 * d.t, Math.min((d.wide ? 110 : d.large ? 230 : 170) * d.t, d.iw / cols - 30 * d.t, cellH - txt - 8 * d.t)), cellW = Math.min(d.iw / cols, dd + 120 * d.t);
    var x0 = d.pad + (d.iw - cellW * cols) / 2;
    all.slice(0, cols * rowsN).forEach(function (p, i) {
      var cx = x0 + (i % cols) * cellW + cellW / 2, cy = y + Math.floor(i / cols) * cellH + (cellH - dd - txt) / 2;
      personFace(root, p, cx - dd / 2, cy, dd);
      var nm = first(p.name), ns = Math.max(d.floor, Math.min(d.pt(25), d.pt(25) * (cellW - 6) / Math.max(1, RW.tw(nm, d.pt(25), 600))));
      dtext(root, nm, cx - cellW / 2, cy + dd + 6 * d.t + (d.pt(25) - ns) * 1.193, cellW, ns, { weight: 600, align: "center" });
      dtext(root, p.place, cx - cellW / 2, cy + dd + 6 * d.t + d.pt(25) * 1.193, cellW, d.pt(22), { weight: 500, align: "center" });
    });
    return { on: false };
  };

  /* ---------- 8. Forecast ---------- */
  T.haForecast = function (c, root) {
    var d = Dash(c), w = Home.weather;
    if (!w || w.temp == null) return dempty(d, root, window.RW.tr("Forecast"), "cloud.sun.fill", window.RW.tr("No Forecast"));
    root.style.color = d.ink(false);
    var d0 = w.days && w.days[0], hi = w.high != null ? w.high : d0 ? d0.high : null, lo = w.low != null ? w.low : d0 ? d0.low : null;
    var hl = hi != null ? "H:" + deg(hi) + " L:" + deg(lo) : "", cond = RW.condName ? RW.condName(w.cond) : w.cond, place = w.place || window.RW.tr("Weather"), day = w.isDay !== false;
    var lastWord = function (s, size, width) { return RW.tw(s, size, 600) <= width ? s : String(s).split(" ").pop(); };
    if (d.small) {
      dglance(d, root, place, hl || cond, false, function (cx, cy, k) {
        var e = RW.el("div", "gl", RW.weatherIcon(w.cond, day, RW.n(60 * d.gs * k))); RW.box(e, cx - 40 * d.gs, cy - 50 * d.gs * k, 80 * d.gs, 50 * d.gs); root.appendChild(e);
        dtext(root, deg(w.temp), cx - c.w / 2, cy - 10 * d.gs, c.w, 52 * d.gs * k, { align: "center", num: true });
      }, { keepGlyph: true });
      return { on: false };
    }
    var hours = (w.hours || []).slice(0, 8), hourCols = function (y, hh, n, x, width) {
      var cw = width / n;
      hours.slice(0, n).forEach(function (h, i) {
        var cx = x + i * cw, ls = d.pt(23);
        dtext(root, i === 0 ? window.RW.tr("Now") : RW.hourLabel(h.time), cx, y, cw, ls, { weight: 600, align: "center", color: d.dim(false) });
        var e = RW.el("div", "gl", RW.weatherIcon(h.cond, h.day, RW.n(d.pt(32)))); RW.box(e, cx, y + ls * 1.193 + 6 * d.t, cw, d.pt(32) * 1.2); root.appendChild(e);
        dtext(root, deg(h.temp), cx, y + hh - d.pt(27) * 1.193, cw, d.pt(27), { weight: 500, align: "center" });
      });
    };
    if (d.wide) {
      var cw0 = Math.min(d.iw * 0.4, 300 * d.t), y = d.pad;
      dtext(root, TT.oneLine(place, d.pt(28), true, cw0), d.pad, y, cw0, d.pt(28), { weight: 600 }); y += d.pt(28) * 1.193;
      var ts = Math.min(d.pt(96), (d.ih - d.pt(28) * 1.193 * 2 - d.pt(26) * 1.193) / 1.2);
      dtext(root, deg(w.temp), d.pad, y, cw0, ts, { num: true });
      // the condition with its glyph, as native's wide forecast ("☁ Partly Cloudy"; the word alone read as a bare "Cloudy")
      var cy0 = d.h - d.pad - d.pt(26) * 1.193 - d.pt(28) * 1.193, gs0 = d.pt(28) * 1.15, gw0 = gs0 + 8 * d.t;
      var cg = RW.el("div", "gl", RW.weatherIcon(w.cond, day, RW.n(gs0))); RW.box(cg, d.pad, cy0 + (d.pt(28) * 1.193 - gs0) / 2, gs0, gs0); root.appendChild(cg);
      var cfit = RW.tw(cond, d.pt(28), 600) <= cw0 - gw0 ? cond : RW.tw(cond, d.pt(24), 600) <= cw0 - gw0 ? cond : lastWord(cond, d.pt(28), cw0 - gw0);
      dtext(root, cfit, d.pad + gw0, cy0, cw0 - gw0, RW.tw(cfit, d.pt(28), 600) <= cw0 - gw0 ? d.pt(28) : d.pt(24), { weight: 600 });
      if (hl) dtext(root, hl, d.pad, d.h - d.pad - d.pt(26) * 1.193, cw0, d.pt(26), { opacity: 0.85 });
      var n = Math.max(2, Math.min(6, Math.floor((d.iw * 0.6) / Math.max(78 * d.t, 66))));
      hourCols(d.pad + (d.ih - d.pt(23) * 1.193 - d.pt(32) * 1.2 - d.pt(27) * 1.193 - 12 * d.t) / 2, d.pt(23) * 1.193 + d.pt(32) * 1.2 + d.pt(27) * 1.193 + 12 * d.t, n, d.pad + cw0 + 18 * d.u, d.iw - cw0 - 18 * d.u);
      return { on: false };
    }
    // medium and large: the place on its own full-width line (shortened at a word), the temperature left, condition and H/L right
    var y2 = d.pad;
    dtext(root, TT.oneLine(place, d.pt(28), true, d.iw), d.pad, y2, d.iw, d.pt(28), { weight: 600 }); y2 += d.pt(28) * 1.193;
    var big = d.pt(d.large ? 120 : 96);
    dtext(root, deg(w.temp), d.pad, y2, d.iw * 0.5, big, { num: true });
    var e2 = RW.el("div", "gl", RW.weatherIcon(w.cond, day, RW.n(d.pt(40)))); RW.box(e2, d.w - d.pad - d.pt(40) * 1.2, y2 + 4 * d.t, d.pt(40) * 1.2, d.pt(40) * 1.2); root.appendChild(e2);
    dtext(root, lastWord(cond, d.pt(26), d.iw * 0.55), d.pad, y2 + d.pt(40) * 1.25, d.iw, d.pt(26), { weight: 600, align: "right" });
    if (hl) dtext(root, hl, d.pad, y2 + d.pt(40) * 1.25 + d.pt(26) * 1.193, d.iw, d.pt(24), { align: "right", opacity: 0.85 });
    y2 += Math.max(big * 1.193, d.pt(40) * 1.25 + d.pt(26) * 1.193 + d.pt(24) * 1.193) + 12 * d.t;
    var hh = 140 * d.t;
    if (hours.length && y2 + hh < d.h - d.pad) { hourCols(y2, hh, Math.max(3, Math.min(d.large ? 8 : 6, Math.floor(d.iw / (82 * d.t)))), d.pad, d.iw); y2 += hh + 8 * d.t; drule(root, d, y2); y2 += 4 * d.t; }
    var rowH = 54 * d.t, nd = Math.min((w.days || []).length, Math.max(0, Math.floor((d.h - d.pad - y2) / rowH))), days = (w.days || []).slice(0, nd);
    var lo2 = 1e9, hi2 = -1e9; days.forEach(function (x) { lo2 = Math.min(lo2, x.low); hi2 = Math.max(hi2, x.high); });
    days.forEach(function (x, i) {
      var fs = d.pt(26), ry = y2 + i * rowH, ty = ry + (rowH - fs * 1.193) / 2, dW = Math.max(90 * d.t, RW.tw(window.RW.tr("Today"), fs, 600) + 4), tW = Math.max(60 * d.t, RW.tw("100°", fs, 500) + 4);
      dtext(root, i === 0 ? window.RW.tr("Today") : RW.DAYS[x.date.getDay()].slice(0, 3), d.pad, ty, dW, fs, { weight: 500 });
      var g = RW.el("div", "gl", RW.weatherIcon(x.cond, true, RW.n(fs * 1.1))); RW.box(g, d.pad + dW, ry, 44 * d.t, rowH); root.appendChild(g);
      dtext(root, deg(x.low), d.pad + dW + 44 * d.t, ty, tW, fs, { weight: 500, align: "right", color: d.dim(false) });
      dtext(root, deg(x.high), d.pad, ty, d.iw, fs, { weight: 500, align: "right" });
      var bx = d.pad + dW + 44 * d.t + tW + 12 * d.t, bw = d.iw - (bx - d.pad) - tW - 12 * d.t, r = Math.max(1, hi2 - lo2), bar = RW.el("div", "dt-bar"), bh = 8 * d.t;
      RW.box(bar, bx, ry + (rowH - bh) / 2, Math.max(8, bw), bh); bar.style.borderRadius = px(bh / 2);
      bar.innerHTML = '<i style="left:' + ((x.low - lo2) / r * 100).toFixed(1) + '%;width:' + Math.max(6, (x.high - x.low) / r * 100).toFixed(1) + '%;background:-webkit-linear-gradient(left,#8CD9F2,#FFCC4D);background:linear-gradient(to right,#8CD9F2,#FFCC4D)"></i>';
      root.appendChild(bar);
    });
    return { on: false };
  };

  /* ---------- 9. To-Do ---------- */
  T.haTodo = function (c, root) {
    var d = Dash(c), R = RW.Reminders, lists = R ? R.lists() : ids("todo.").map(function (k) { return { id: k, name: fname(k) }; });
    var list = c.it.param ? lists.filter(function (l) { return l.id === c.it.param; })[0] : lists[0];
    if (!list) return dempty(d, root, window.RW.tr("To-Do"), "checklist", c.it.param ? window.RW.tr("Not Available") : window.RW.tr("No Lists"));
    if (R) { R.ensure(); if (!todoHooked) { todoHooked = true; R.on(function () { refreshKind("haTodo"); }); } }
    var items = R && R.items[list.id] ? R.items[list.id] : null, count = items ? items.length : num(st(list.id) && st(list.id).state);
    root.style.color = d.ink(false);
    if (d.small) {
      dglance(d, root, list.name, count === 0 ? window.RW.tr("All Done") : count != null ? (count === 1 ? window.RW.tr("1 Item") : count + window.RW.tr(" Items")) : window.RW.tr("To-Do"), false, function (cx, cy, k) {
        if (count) dtext(root, String(count), cx - c.w / 2, cy - 80 * d.gs * k * 0.6, c.w, 80 * d.gs * k, { weight: 600, align: "center", num: true });
        else root.appendChild(glyph(c.it.icon || "checklist.checked", 74 * d.gs * k, cx, cy));
      });
      return { on: false, dash: { open: "reminders" } };
    }
    var y;
    if (d.wide) y = dheader(root, d, list.name, "checklist", count != null ? String(count) : null) + 6 * d.t;
    else {
      var hs = d.pt((30) * (d.large ? 1.3 : 1)), cs = d.pt(56 * (d.large ? 1.6 : 1));
      dglyph(root, "checklist", hs * 1.15, d.pad, d.pad + (cs * 1.193 - hs * 1.15) / 2);
      dtext(root, list.name, d.pad + hs * 1.4, d.pad + (cs * 1.193 - hs * 1.193) / 2, d.iw - hs * 1.4 - cs * 2, hs, { weight: 600 });
      if (count != null) dtext(root, String(count), d.pad, d.pad, d.iw, cs, { weight: 600, align: "right", num: true });
      y = d.pad + cs * 1.193 + 10 * d.t;
    }
    if (items && !items.length) { dtext(root, window.RW.tr("All Done"), d.pad, y + (d.h - d.pad - y) / 2 - d.pt(36) * 0.6, d.iw, d.pt(36), { weight: 600, color: d.dim(false) }); return { on: false, dash: { open: "reminders" } }; }
    // the rows share the tile's height (a 2 x 2 with two items left a third of it empty); one item sits in the middle
    var shownN = Math.max(2, (items || []).length), z = d.wide ? 1 : Math.min(d.large ? 2.2 : 2, Math.max(1, (d.ih - 100 * d.t) / (62 * d.t * shownN)));
    var rowH = Math.max((d.wide ? 50 : 62) * z * d.t, d.wide ? 0 : (d.h - d.pad - y) / shownN), n = Math.max(1, Math.floor((d.h - d.pad - y) / rowH));
    if (!d.wide && items && items.length === 1) y += ((d.h - d.pad - y) - rowH) / 2;
    var tw0 = d.iw - 70 * z * d.t - 14 * d.t, longest = (items || []).reduce(function (m, it) { return Math.max(m, RW.tw(it.title, d.pt(30), 400)); }, 1), ts = Math.max(d.pt(30), Math.min(d.pt(30 * z), d.pt(30) * tw0 / longest));
    (items || []).slice(0, (items || []).length > n ? n - 1 : n).forEach(function (it, i) {
      var ry = y + i * rowH, cd = 38 * z * d.t, ring = RW.el("div", "dt-check");
      RW.box(ring, d.pad + 9 * z * d.t, ry + (rowH - cd) / 2, cd, cd); ring.style.borderRadius = px(cd / 2); ring.style.borderWidth = px(2.5 * z * d.t); ring.setAttribute("data-dash", "todo:" + i + ":" + list.id);
      root.appendChild(ring);
      dtext(root, TT.cutWords(it.title, ts, false, tw0), d.pad + 56 * z * d.t + 14 * d.t, ry + (rowH - ts * 1.193) / 2, tw0, ts, {});
    });
    if (items && items.length > n) dtext(root, (items.length - n + 1) + window.RW.tr(" More"), d.pad, y + (n - 1) * rowH + (rowH - d.pt(23) * 1.193) / 2, d.iw, d.pt(23), { weight: 500, color: d.dim(false) });
    return { on: false, dash: { open: "reminders" } };
  };
  var todoHooked = false;
  function refreshKind(kind) { var App = RW.App; if (!App || !App.faceObjs) return; for (var k in App.faceObjs) { var f = App.faceObjs[k]; if (f.refreshKinds) f.refreshKinds([kind]); } }

  /* ---------- 10. Batteries ---------- */
  function batteries() {
    return ids("sensor.", function (k) { return attr(k).device_class === "battery"; }).map(function (k) {
      var v = num(st(k).state), nm = fname(k).replace(/ Battery( Level)?$/i, "");
      return { id: k, name: nm, level: v, low: v != null && v < 20, sym: v == null ? "battery.0percent" : v < 10 ? "battery.0percent" : v < 35 ? "battery.25percent" : v < 60 ? "battery.50percent" : v < 85 ? "battery.75percent" : "battery.100percent" };
    }).sort(function (a, b) { return (a.level == null ? 101 : a.level) - (b.level == null ? 101 : b.level); });
  }
  T.haBatteries = function (c, root) {
    var d = Dash(c), all = batteries(), low = all.filter(function (b) { return b.low; }), pct = function (v) { return Math.round(v) + "%"; };
    if (!all.length) return dempty(d, root, window.RW.tr("Batteries"), "battery.100percent", window.RW.tr("No Batteries"));
    root.style.color = d.ink(false);
    var worst = low.some(function (b) { return (b.level || 0) < 10; }), red = "#FF453A";
    if (d.small) {
      dglance(d, root, !low.length ? window.RW.tr("No Low Batteries") : low.length === 1 ? low[0].name : low.length + window.RW.tr(" Low"), low.length === 1 ? (low[0].level != null ? pct(low[0].level) : window.RW.tr("Low")) : window.RW.tr("Batteries"), false, function (cx, cy, k) {
        var g = glyph(c.it.icon || (low[0] ? low[0].sym : "battery.100percent"), 80 * d.gs * k, cx, cy); if (worst) g.style.color = red; root.appendChild(g);
      });
      return { on: false };
    }
    var z = d.large ? Math.min(2, Math.max(1, d.ih / ((250 + 56 * (all.length + 1)) * d.t))) : 1, y = dheader(root, d, window.RW.tr("Batteries"), "battery.25percent");
    var gS = d.pt(60 * z), blockH = Math.max(gS * 1.2, d.pt(44 * z) * 1.193 + d.pt(25 * z) * 1.193), by = d.wide ? y + (d.h - d.pad - y - blockH) / 2 : y + 30 * d.t;
    dglyph(root, low[0] ? low[0].sym : "battery.100percent", gS * 1.15, d.pad, by + (blockH - gS * 1.15) / 2, worst ? red : null);
    var tx = d.pad + 96 * z * d.t + 18 * d.t, f = dfit(d, !low.length ? window.RW.tr("No Low Batteries") : low.length === 1 ? low[0].name + window.RW.tr(" Is Low") : low.length + window.RW.tr(" Low"), 44 * z * d.t, d.w - d.pad - tx, true);
    dtext(root, f.text, tx, by, d.w - d.pad - tx, f.size, { weight: 600, lines: f.lines });
    var lw = d.w - d.pad - tx, lsz = d.pt(25 * z), list = low.map(function (b) { return b.name + (b.level != null ? " " + pct(b.level) : ""); }), line = !low.length ? all.length + window.RW.tr(" Devices") : list.join(", ");
    for (var k2 = list.length - 1; low.length && k2 > 0 && RW.tw(line, lsz, 400) > lw; k2--) line = list.slice(0, k2).join(", ") + " & " + (list.length - k2) + window.RW.tr(" More");
    dtext(root, low.length && RW.tw(line, lsz, 400) > lw ? low.length + window.RW.tr(" Low") : line, tx, by + f.size * 1.193 * f.lines, lw, lsz, { color: d.dim(false) });
    if (!d.wide) {
      var ry = by + blockH + 22 * d.t, rowH = Math.max(56 * z * d.t, d.large ? (d.h - d.pad - ry) / Math.max(3, all.length) : 0), n = Math.floor((d.h - d.pad - ry - 6 * d.t) / rowH);
      if (n > 0) {
        drule(root, d, ry); ry += 6 * d.t;
        var shown = all.slice(0, all.length > n ? Math.max(0, n - 1) : n);
        shown.forEach(function (b) { drow(root, d, ry, rowH, b.sym, b.name, b.level != null ? pct(b.level) : window.RW.tr("Low"), { size: d.pt(26 * z), weight: b.low ? 600 : 400, tint: (b.level || 0) < 10 ? red : null, vcolor: b.low ? d.ink(false) : d.dim(false), opacity: b.low ? 1 : 0.75 }); ry += rowH; });
        if (all.length > shown.length) dtext(root, (all.length - shown.length) + window.RW.tr(" More"), d.pad, ry + (rowH - d.pt(23) * 1.193) / 2, d.iw, d.pt(23), { weight: 500, color: d.dim(false) });
      }
    }
    return { on: false };
  };

  /* ---------- 11. Sun & Air ---------- */
  function aqiWords(v) { return v <= 50 ? window.RW.tr("Good") : v <= 100 ? window.RW.tr("Moderate") : v <= 150 ? window.RW.tr("Unhealthy for Some") : v <= 200 ? window.RW.tr("Unhealthy") : v <= 300 ? window.RW.tr("Very Unhealthy") : window.RW.tr("Hazardous"); }
  function aqiColor(v) { return v <= 50 ? "#34C759" : v <= 100 ? "#FFD60A" : v <= 150 ? "#FF9F0A" : v <= 200 ? "#FF453A" : "#BF5AF2"; }
  function sunAir() {
    var s = st("sun.sun"), a = (s && s.attributes) || {}, aq = ids("sensor.", function (k) { return attr(k).device_class === "aqi"; })[0];
    var pm = ids("sensor.", function (k) { return attr(k).device_class === "pm25"; })[0], pol = ids("sensor.", function (k) { return /pollen/i.test(k + fname(k)); });
    return { up: !!s && s.state === "above_horizon", rising: a.next_rising || null, setting: a.next_setting || null, any: !!s, aqi: aq && !unavailable(aq) ? num(st(aq).state) : null,
      pm25: pm && !unavailable(pm) ? num(st(pm).state) : null, pollen: pol.map(function (k) { return { name: fname(k).replace(/ Pollen$/i, ""), value: st(k).state }; }) };
  }
  T.haSunAir = function (c, root) {
    var d = Dash(c), s = sunAir();
    if (!s.any && s.aqi == null && !s.pollen.length) return dempty(d, root, window.RW.tr("Sun & Air"), "sunrise.fill", window.RW.tr("Not Available"));
    root.style.color = d.ink(false);
    var setNext = s.up, first = setNext ? s.setting : s.rising, second = setNext ? s.rising : s.setting, aqiText = s.aqi != null ? "AQI " + Math.round(s.aqi) + " • " + aqiWords(s.aqi) : null;
    if (d.small) {
      // the time as the title and the event under it ("5:02 PM / Sunset"): "Sunset 5:02 PM" wrapped to two lines over the subtitle
      dglance(d, root, first ? timeOf(first) : (aqiText || window.RW.tr("Air Quality")), first ? (setNext ? window.RW.tr("Sunset") : "Sunrise") + (s.aqi != null ? window.RW.tr(" • AQI ") + Math.round(s.aqi) : "") : (second ? (setNext ? "Sunrise " : window.RW.tr("Sunset ")) + timeOf(second) : ""), false, function (cx, cy, k) {
        root.appendChild(glyph(c.it.icon || (s.any ? (setNext ? "sunset.fill" : "sunrise.fill") : "aqi.medium"), 78 * d.gs * k, cx, cy));
      });
      return { on: false, dash: { open: "weather" } };
    }
    var y = dheader(root, d, window.RW.tr("Sun & Air"), "sun.horizon.fill");
    if (d.wide) {
      var three = d.iw >= 3 * RW.tw(window.RW.tr("12:00 PM"), d.pt(40), 400) + 40 * d.t, cols = [];
      if (s.rising) cols.push(["sunrise.fill", "Sunrise", timeOf(s.rising), null]);
      if (s.setting) cols.push(["sunset.fill", window.RW.tr("Sunset"), timeOf(s.setting), null]);
      if (three && s.aqi != null) cols.push(["aqi.medium", window.RW.tr("Air Quality"), String(Math.round(s.aqi)), aqiWords(s.aqi), aqiColor(s.aqi)]);
      else if (three && s.pollen[0]) cols.push(["leaf.fill", s.pollen[0].name, s.pollen[0].value, window.RW.tr("Pollen")]);
      var cw = (d.iw - 12 * d.t * (cols.length - 1)) / Math.max(1, cols.length), vS = d.pt(40), blockH = d.pt(32) * 1.2 + d.pt(22) * 1.193 + vS * 1.193 + (cols.some(function (x) { return x[3]; }) ? d.pt(21) * 1.193 : 0);
      var by = Math.max(y + 4 * d.t, d.h - d.pad - blockH);
      cols.forEach(function (col, i) {
        var x = d.pad + i * (cw + 12 * d.t), yy = by;
        dglyph(root, col[0], d.pt(32) * 1.2, x, yy); yy += d.pt(32) * 1.2;
        dtext(root, col[1], x, yy, cw, d.pt(22), { weight: 500, color: d.dim(false) }); yy += d.pt(22) * 1.193;
        var dot = col[4] ? 14 * d.t + 8 * d.t : 0;
        if (col[4]) { var dt = RW.el("div", "dt-dot"); RW.box(dt, x, yy + vS * 0.6 - 7 * d.t, 14 * d.t, 14 * d.t); dt.style.background = col[4]; root.appendChild(dt); }
        dvalue(root, col[2], "", x + dot, yy, cw - dot, vS, { weight: 500 }); yy += vS * 1.193;
        if (col[3]) dtext(root, col[3], x, yy, cw, d.pt(21), { color: d.dim(false) });
      });
      return { on: false, dash: { open: "weather" } };
    }
    var arcH = (d.h - d.pad - y) * (d.large ? 0.5 : 0.4);
    if (s.any) {
      var svgW = d.iw, base = arcH * 0.86, now = Date.now(), rise = s.rising ? new Date(s.rising).getTime() : null, set = s.setting ? new Date(s.setting).getTime() : null, f = s.up ? 0.5 : -0.2;
      if (rise && set) { var r0 = s.up ? rise - 86400000 : rise, s0 = s.up ? set : set - 86400000; if (s.up && rise > now) r0 = rise - 86400000; if (s0 > r0) f = (now - r0) / (s0 - r0); }
      var p = Math.min(1.15, Math.max(-0.15, f)), path = "";
      for (var i = 0; i <= 60; i++) { var q = i / 60; path += (i ? " L" : "M") + (svgW * 0.06 + svgW * 0.88 * q).toFixed(1) + " " + (base - (base - 12 * d.t) * Math.sin(Math.PI * q)).toFixed(1); }
      var sx = svgW * 0.06 + svgW * 0.88 * p, sy = base - (base - 12 * d.t) * Math.sin(Math.PI * Math.max(0, Math.min(1, p))) + (p < 0 || p > 1 ? 18 * d.t : 0), S = RW.S;
      var e = RW.el("div", "dt-arc");
      RW.box(e, d.pad, y + 12 * d.t, svgW, arcH);
      e.innerHTML = '<svg width="' + (svgW * S).toFixed(1) + '" height="' + (arcH * S).toFixed(1) + '" viewBox="0 0 ' + svgW.toFixed(1) + " " + arcH.toFixed(1) + '"><path d="M0 ' + base.toFixed(1) + " L" + svgW.toFixed(1) + " " + base.toFixed(1) + '" stroke="currentColor" stroke-opacity=".3" stroke-width="' + (1.5 * d.t).toFixed(2) + '"/>' +
        '<path d="' + path + '" fill="none" stroke="currentColor" stroke-opacity=".45" stroke-linecap="round" stroke-width="' + (2.5 * d.t).toFixed(2) + '" stroke-dasharray="' + (2 * d.t).toFixed(1) + " " + (9 * d.t).toFixed(1) + '"/>' +
        '<circle cx="' + sx.toFixed(1) + '" cy="' + sy.toFixed(1) + '" r="' + (15 * d.t).toFixed(1) + '" fill="' + (s.up ? "#FFD60A" : "rgba(255,255,255,.5)") + '"/></svg>';
      root.appendChild(e);
      y += 12 * d.t + arcH + 12 * d.t;
      // both times whole on one line: the type gives way to the floor, then the glyphs go
      var times = [s.rising, s.setting].filter(Boolean).map(timeOf), pt0 = d.pt(26), each = (d.iw - 16 * d.t) / Math.max(1, times.length);
      var need = Math.max.apply(null, times.map(function (x) { return RW.tw(x, pt0, 600); }).concat([0])), gl = pt0 * 1.25 + 8 * d.t;
      var size = Math.max(d.floor, Math.min(pt0, pt0 * each / Math.max(1, need + gl))), glyphs = (need + gl) * size / pt0 <= each;
      [[s.rising, "sunrise.fill", "left"], [s.setting, "sunset.fill", "right"]].forEach(function (q2) {
        if (!q2[0]) return;
        var txt = timeOf(q2[0]), tw = RW.tw(txt, size, 600), gw = glyphs ? size * 1.25 + 8 * d.t : 0, x = q2[2] === "left" ? d.pad : d.w - d.pad - tw - gw;
        if (glyphs) dglyph(root, q2[1], size * 1.15, x, y + (size * 1.193 - size * 1.15) / 2);
        dtext(root, txt, x + gw, y, tw + 4, size, { weight: 600 });
      });
      y += size * 1.193 + 12 * d.t;
    }
    var rowH = d.pt(25) * 1.45, rows = [];
    if (s.aqi != null) rows.push([window.RW.tr("Air Quality"), Math.round(s.aqi) + " • " + aqiWords(s.aqi), aqiColor(s.aqi)]);
    if (s.pm25 != null && d.large) rows.push([window.RW.tr("PM2.5"), Math.round(s.pm25) + " µg/m³"]);
    s.pollen.slice(0, d.large ? 4 : 2).forEach(function (pp) { rows.push([pp.name + window.RW.tr(" Pollen"), pp.value]); });
    var ry = Math.max(y, d.h - d.pad - rows.length * rowH);
    rows.forEach(function (rw) {
      if (ry + rowH > d.h - d.pad + 1) return;
      if (rw[2]) { var dt = RW.el("div", "dt-dot"); RW.box(dt, d.pad, ry + rowH / 2 - 8 * d.t, 16 * d.t, 16 * d.t); dt.style.background = rw[2]; root.appendChild(dt); }
      var lx = rw[2] ? 26 * d.t : 0, vw = RW.tw(rw[1], d.pt(25), 400) + 4, lw = d.iw - lx - vw - 8;
      dtext(root, rw[0], d.pad + lx, ry + (rowH - d.pt(25) * 1.193) / 2, lw, d.pt(25), { weight: 600 });
      dtext(root, rw[1], d.pad, ry + (rowH - d.pt(25) * 1.193) / 2, d.iw, d.pt(25), { align: "right", color: d.dim(false) });
      ry += rowH;
    });
    return { on: false, dash: { open: "weather" } };
  };

  /** A tap on a Home Assistant tile: its button (data-dash) acts; anywhere else opens its page (the entity, or its app). */
  RW.dashTap = function (it, res, target, rect, face) {
    var b = target && target.closest ? target.closest("[data-dash]") : null, act = b ? b.getAttribute("data-dash").split(":") : null, ha = Home.ha;
    if (act) {
      switch (act[0]) {
        case "step": var th = Home.byId(act[1]); if (th) Home.setTarget(th, (th.target || 70) + (+act[2]) * (th.step || 1)); return true;
        case "mode": var tm = Home.byId(act[1]), modes = tm && tm.hvacModes && tm.hvacModes.length ? tm.hvacModes : ["off", "heat", "cool", "auto"]; if (tm) ha.call("climate", "set_hvac_mode", tm.id, { hvac_mode: modes[(modes.indexOf(tm.hvacMode) + 1) % modes.length] }); return true;
        case "media": ha.call("media_player", act[1], act.slice(2).join(":")); return true;
        case "lock": var lk = Home.byId(act.slice(1).join(":")); if (lk) Home.toggle(lk); return true;
        case "arm": ha.call("alarm_control_panel", "alarm_arm_" + act[1], act.slice(2).join(":")); return true;
        case "disarm": ha.call("alarm_control_panel", "alarm_disarm", act.slice(1).join(":")); return true;
        case "todo": var R = RW.Reminders, lid = act.slice(2).join(":"), item = R && R.items[lid] ? R.items[lid][+act[1]] : null; if (item) R.complete(item); return true;
      }
    }
    var open = res && res.dash && res.dash.open;
    if (it.kind === "haHousehold") { RW.App.openScreen("household", rect); return true; }
    if (it.kind === "haSunAir" || open === "weather") { RW.App.openScreen("weather", rect); return true; }
    if (open === "reminders" || it.kind === "haTodo") { if (RW.App.screens.reminders) RW.App.openScreen("reminders", rect); else if (RW.openApp) RW.openApp("reminders", rect); return true; }
    if (it.kind === "haSecurity" || it.kind === "haOpenings" || it.kind === "haPeople" || it.kind === "haBatteries") { RW.App.openScreen("homeApp", rect); return true; }
    if (open && Home.byId(open)) { RW.App.openDetail(open, rect, face && face.tiles && face.tiles[it.id] && face.tileRef ? face.tileRef(face.tiles[it.id]) : face); return true; }
    if (open && RW.App.openDetail) { RW.App.openScreen("homeApp", rect); return true; }
    return false;
  };
  /** Which entity changes redraw a Home Assistant tile. */
  RW.dashShows = function (it, id) {
    var dom = id.split(".")[0];
    switch (it.kind) {
      case "haSensor": return it.param ? id === it.param : dom === "sensor";
      case "haClimate": return dom === "climate";
      case "haEnergy": return dom === "sensor";
      case "haOpenings": return dom === "binary_sensor";
      case "haSecurity": return dom === "alarm_control_panel" || dom === "lock";
      case "haMedia": return dom === "media_player";
      case "haPeople": return dom === "person";
      case "haTodo": return dom === "todo";
      case "haBatteries": return dom === "sensor";
      case "haSunAir": return dom === "sun" || dom === "sensor";
      case "haForecast": return dom === "weather";
      default: return false;
    }
  };

  /* Screenshots: ?tilegrid=kind[:size[:param]],… shows those tiles on the face on screen (a draft, never saved); sizes s / w / m / l. */
  RW.harnessHooks = RW.harnessHooks || [];
  RW.harnessHooks.push({ when: function (p) { return !!p.tilegrid; }, run: function (p) {
    var SZ = { s: "small", w: "wide", m: "medium", l: "large" };
    var items = String(p.tilegrid).split(",").map(function (e, i) { var q = e.split(":"); return { id: "tg" + i, kind: q[0], size: SZ[q[1]] || q[1] || "small", param: q.length > 2 ? q.slice(2).join(":") : null, col: null, row: null }; });
    var go = function () { var f = RW.App && RW.App.face && RW.App.face(); if (!f || !f.geo) { setTimeout(go, 300); return; } f.draft = items; f.render(); };
    setTimeout(go, 600);
  } });
  RW.Tiles = T;
  RW.tileTier = tier;
})();
