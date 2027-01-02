/* HomeMode Web: the Home Screen's app icons, ported from the native app's own drawings (AppIcon and IconPen in
   homeview-ipad/HomeMode/Screens/HomeScreen.swift). Every coordinate is in % of the tile (0...100), exactly the numbers the
   Swift uses. RW.appIconArt(id, size) returns a complete SVG (tile gradient, glyph, rim) sized RW.n(size) px, or null.

   SVG has no path booleans, so the native unions and subtractions are emulated:
   - round(p, r) (grow by r with round joins) is the path filled and stroked 2r wide with round joins in the same paint;
   - a union is its parts drawn together; when the paint is see-through they go into a mask first, so overlaps don't darken;
   - subtracting is a mask (white parts, then black holes);
   - glass() is the native glass(): soft shadow (a blurred copy in a group), the fill, and a thin inner rim. The rim is the
     shape minus the shape shrunk by the rim width (a mask), or for a single plain path, its stroke clipped to itself.
   Each icon string is built once per (app, size, minute for the clock, day for the calendar) and cached; ids inside are
   made unique per use, so the same icon can appear twice on a page. */
(function () {
  "use strict";
  var RW = window.RW = window.RW || {};
  var FONT = "-apple-system, 'SF Pro Text', system-ui, BlinkMacSystemFont, 'Helvetica Neue', Helvetica, Arial, sans-serif";
  var SD = 0.5;   // SVG stdDeviation per native blur radius
  var cache = {}, uses = 0;

  function N(v) { return Math.round(v * 100) / 100; }
  function P(x, y) { return N(x) + "," + N(y); }
  function hex(h) { var s = h.toString(16); while (s.length < 6) s = "0" + s; return "#" + s; }
  var RAD = Math.PI / 180;

  /* ---------- paints ---------- */
  function C(h, a) { return { c: hex(h), a: a == null ? 1 : a }; }
  function Wh(a) { return { c: "#ffffff", a: a == null ? 1 : a }; }
  function Bk(a) { return { c: "#000000", a: a == null ? 1 : a }; }
  /** IconPen.v: colours spread evenly from y0 to y1. */
  function V(cols, y0, y1) { return L(cols, 0, y0, 0, y1); }
  /** IconPen.vs: [[location, colour]...] from y0 to y1. */
  function VS(stops, y0, y1) { return { g: "l", st: stops, x1: 0, y1: y0, x2: 0, y2: y1 }; }
  function L(cols, x1, y1, x2, y2) {
    var st = [], i;
    for (i = 0; i < cols.length; i++) st.push([cols.length > 1 ? i / (cols.length - 1) : 0, cols[i]]);
    return { g: "l", st: st, x1: x1, y1: y1, x2: x2, y2: y2 };
  }
  function Rg(stops, cx, cy, r) { return { g: "r", st: stops, cx: cx, cy: cy, r: r }; }
  function opaque(p) {
    if (p.c) return p.a >= 1;
    for (var i = 0; i < p.st.length; i++) if (p.st[i][1].a < 1) return false;
    return true;
  }

  /* ---------- shapes ----------
     A part is { d: path data, s: stroke width that grows it (round joins), e: function (w) -> the part shrunk by w }. */
  function part(d, s, e) { return { d: d, s: s || 0, e: e || null }; }
  function erode(p, w) {
    if (p.e) return p.e(w);
    if (p.s > 0) return part(p.d, Math.max(0, p.s - 2 * w));
    return null;
  }
  function circD(cx, cy, r) {
    return "M" + P(cx - r, cy) + "A" + N(r) + "," + N(r) + " 0 1 0 " + P(cx + r, cy) + "A" + N(r) + "," + N(r) + " 0 1 0 " + P(cx - r, cy) + "Z";
  }
  function circle(cx, cy, r) { return part(circD(cx, cy, r), 0, function (w) { return circle(cx, cy, Math.max(0, r - w)); }); }
  function ellipse(cx, cy, rx, ry, deg) {
    var a = (deg || 0) * RAD, dx = rx * Math.cos(a), dy = rx * Math.sin(a), arc = "A" + N(rx) + "," + N(ry) + " " + N(deg || 0) + " 1 0 ";
    return part("M" + P(cx + dx, cy + dy) + arc + P(cx - dx, cy - dy) + arc + P(cx + dx, cy + dy) + "Z", 0,
      function (w) { return ellipse(cx, cy, Math.max(0, rx - w), Math.max(0, ry - w), deg); });
  }
  function polyD(pts) {
    var d = "M" + P(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) d += "L" + P(pts[i][0], pts[i][1]);
    return d + "Z";
  }
  function poly(pts) { return part(polyD(pts)); }
  function path(d) { return part(d); }
  // Apple's continuous ("squircle") corner, as the standard bezier fit of UIBezierPath's continuous corners.
  var K = [1.52866483, 1.08849323, 0.86840689, 0.63149399, 0.07491100, 0.37282392, 0.19581583];
  /** A rounded rectangle; continuous corners when they fit (SwiftUI's .continuous), circular ones otherwise. */
  function rrD(x0, y0, x1, y1, r, circular) {
    var w = x1 - x0, h = y1 - y0, m = Math.min(w, h) / 2;
    r = Math.max(0, Math.min(r, m));
    if (r <= 0.001) return polyD([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
    if (circular || r * K[0] > m) {
      var a = "A" + N(r) + "," + N(r) + " 0 0 1 ";
      return "M" + P(x0 + r, y0) + "L" + P(x1 - r, y0) + a + P(x1, y0 + r) + "L" + P(x1, y1 - r) + a + P(x1 - r, y1) +
        "L" + P(x0 + r, y1) + a + P(x0, y1 - r) + "L" + P(x0, y0 + r) + a + P(x0 + r, y0) + "Z";
    }
    // corners in order: top right, bottom right, bottom left, top left; (ex, ey) = direction along the edge coming in
    var cs = [[x1, y0, 1, 0, 0, 1], [x1, y1, 0, 1, -1, 0], [x0, y1, -1, 0, 0, -1], [x0, y0, 0, -1, 1, 0]];
    var d = "", i, c;
    function q(h, v) { return P(c[0] - h * r * c[2] + v * r * c[4], c[1] - h * r * c[3] + v * r * c[5]); }
    for (i = 0; i < 4; i++) {
      c = cs[i];
      d += (i ? "L" : "M") + q(K[0], 0) + "C" + q(K[1], 0) + " " + q(K[2], 0) + " " + q(K[3], K[4]) +
        "C" + q(K[5], K[6]) + " " + q(K[6], K[5]) + " " + q(K[4], K[3]) + "C" + q(0, K[2]) + " " + q(0, K[1]) + " " + q(0, K[0]);
    }
    return d + "Z";
  }
  function rrect(x0, y0, x1, y1, r) {
    return part(rrD(x0, y0, x1, y1, r), 0, function (w) { return rrect(x0 + w, y0 + w, x1 - w, y1 - w, Math.max(0, r - w)); });
  }
  function rect(x0, y0, x1, y1) { return rrect(x0, y0, x1, y1, 0); }
  function capsule(x0, y0, x1, y1) {
    return part(rrD(x0, y0, x1, y1, Math.min(x1 - x0, y1 - y0) / 2, true), 0, function (w) { return capsule(x0 + w, y0 + w, x1 - w, y1 - w); });
  }
  /** IconPen.round: grows a part by r with round joins (rounds every outside corner). */
  function round(p, r) {
    return part(p.d, p.s + 2 * r, function (w) {
      if (w <= r) return part(p.d, p.s + 2 * (r - w));
      return erode(p, w - r) || part(p.d, 0);
    });
  }

  /* ---------- the pen: defs and body of one icon ---------- */
  function Pen() { this.defs = []; this.body = []; this.n = 0; this.blurs = {}; }
  Pen.prototype.id = function () { return "@" + (this.n++); };
  Pen.prototype.paint = function (p, what) {
    if (p.c) return " " + what + '="' + p.c + '"' + (p.a < 1 ? " " + what + '-opacity="' + N(p.a) + '"' : "");
    if (p.pen !== this) {
      var id = this.id(), s, i;
      s = p.g === "r" ? '<radialGradient id="' + id + '" gradientUnits="userSpaceOnUse" cx="' + N(p.cx) + '" cy="' + N(p.cy) + '" r="' + N(p.r) + '">'
        : '<linearGradient id="' + id + '" gradientUnits="userSpaceOnUse" x1="' + N(p.x1) + '" y1="' + N(p.y1) + '" x2="' + N(p.x2) + '" y2="' + N(p.y2) + '">';
      for (i = 0; i < p.st.length; i++) {
        var col = p.st[i][1];
        s += '<stop offset="' + N(p.st[i][0]) + '" stop-color="' + col.c + '"' + (col.a < 1 ? ' stop-opacity="' + N(col.a) + '"' : "") + "/>";
      }
      this.defs.push(s + (p.g === "r" ? "</radialGradient>" : "</linearGradient>"));
      p.pen = this; p.ref = id;
    }
    return " " + what + '="url(#' + p.ref + ')"';
  };
  /** One part as an element: filled, and stroked by its growth with round joins. */
  function el(p, fill, stroke) {
    return '<path d="' + p.d + '"' + fill + (p.s > 0 ? stroke + ' stroke-width="' + N(p.s) + '" stroke-linejoin="round"' : "") + "/>";
  }
  function solid(parts, col) {
    var s = "", i;
    for (i = 0; i < parts.length; i++) s += el(parts[i], ' fill="' + col + '"', ' stroke="' + col + '"');
    return s;
  }
  Pen.prototype.add = function (s) { this.body.push(s); };
  /** A mask from layers of [colour, parts], painted in order. */
  Pen.prototype.mask = function (layers) {
    var id = this.id(), s = '<mask id="' + id + '" maskUnits="userSpaceOnUse" x="-10" y="-10" width="120" height="120">', i;
    for (i = 0; i < layers.length; i++) s += solid(layers[i][1], layers[i][0]);
    this.defs.push(s + "</mask>");
    return id;
  };
  Pen.prototype.clip = function (parts) {
    var id = this.id(), s = '<clipPath id="' + id + '">', i;
    for (i = 0; i < parts.length; i++) s += '<path d="' + parts[i].d + '"/>';
    this.defs.push(s + "</clipPath>");
    return id;
  };
  Pen.prototype.blur = function (r) {
    var k = N(r * SD);
    if (!this.blurs[k]) {
      this.blurs[k] = this.id();
      this.defs.push('<filter id="' + this.blurs[k] + '" filterUnits="userSpaceOnUse" x="-10" y="-10" width="120" height="120"><feGaussianBlur stdDeviation="' + k + '"/></filter>');
    }
    return this.blurs[k];
  };
  /** A paint over the whole tile seen through a mask. */
  Pen.prototype.through = function (paint, maskId) {
    return '<rect x="-10" y="-10" width="120" height="120"' + this.paint(paint, "fill") + ' mask="url(#' + maskId + ')"/>';
  };
  /** Fills a union of parts. */
  Pen.prototype.fill = function (parts, paint) {
    var i, s = "";
    if (parts.length === 1 && !parts[0].s) { this.add(el(parts[0], this.paint(paint, "fill"), "")); return; }
    if (opaque(paint)) {
      for (i = 0; i < parts.length; i++) s += el(parts[i], this.paint(paint, "fill"), this.paint(paint, "stroke"));
      this.add("<g>" + s + "</g>"); return;
    }
    this.add(this.through(paint, this.mask([["#fff", parts]])));
  };
  /** IconPen.shadow: the shape in one colour, blurred, moved down. */
  Pen.prototype.shadow = function (parts, col, blur, dy) {
    this.add('<g opacity="' + N(col.a) + '" filter="url(#' + this.blur(blur == null ? 1.6 : blur) + ')" transform="translate(0,' + N(dy == null ? 1.2 : dy) + ')">' + solid(parts, col.c) + "</g>");
  };
  /** The thin inner rim of a union of parts. */
  Pen.prototype.rim = function (parts, paint, w) {
    var i, inner = [];
    if (parts.length === 1 && !parts[0].s && !parts[0].e) {
      this.add('<path d="' + parts[0].d + '" fill="none"' + this.paint(paint, "stroke") + ' stroke-width="' + N(2 * w) + '" clip-path="url(#' + this.clip(parts) + ')"/>');
      return;
    }
    for (i = 0; i < parts.length; i++) inner.push(erode(parts[i], w) || parts[i]);
    this.add(this.through(paint, this.mask([["#fff", parts], ["#000", inner]])));
  };
  /** IconPen.glass: a soft contact shadow, the fill, and a thin bright inner rim. */
  Pen.prototype.glass = function (parts, fill, rim, rimW, shadow) {
    if (!parts.length) parts = [parts];
    if (rim === undefined) rim = Wh(0.75);
    if (rimW == null) rimW = 0.9;
    if (shadow) this.shadow(parts, shadow);
    this.fill(parts, fill);
    if (rim && rimW > 0) this.rim(parts, rim, rimW);
  };
  /** Text centred on (x, y), like GraphicsContext.draw(Text, at:): the baseline sits 0.355 em below the centre (SF metrics). */
  function text(s, x, y, size, weight, fill, extra) {
    return '<text x="' + N(x) + '" y="' + N(y + 0.3555 * size) + '" text-anchor="middle" font-family="' + FONT + '" font-size="' + N(size) +
      '" font-weight="' + weight + '"' + fill + (extra || "") + ">" + s + "</text>";
  }

  /* ---------- tiles: Apple's colour sampled at 3, 30, 50, 70 and 97 % of the height ---------- */
  var WHITE = [0xFEFEFE, 0xFAFAFA, 0xF5F5F5, 0xF0F0F0, 0xEBEBEB];
  var TILE = {
    homeApp: WHITE, calendar: WHITE, reminders: WHITE, photos: WHITE, thermostat: WHITE, news: WHITE, safari: WHITE,
    music: [0xFE4C70, 0xFE3960, 0xFF264F, 0xFE133F, 0xFE002F], lyrics: [0xFE4C70, 0xFE3960, 0xFF264F, 0xFE133F, 0xFE002F],
    podcasts: [0xA453CF, 0x994BC6, 0x8D42BE, 0x8139B6, 0x7631AD],
    audiobooks: [0xFE9508, 0xFD8A0D, 0xFB7E13, 0xFA7218, 0xF9671D],
    tv: [0x313130, 0x292929, 0x222222, 0x1B1B1B, 0x131413],
    soundscapes: [0x3A5570, 0x2C4159, 0x20303F, 0x182433, 0x121B26],
    clock: [0, 0, 0, 0, 0], timers: [0, 0, 0, 0, 0], alarms: [0, 0, 0, 0, 0], worldClock: [0, 0, 0, 0, 0],
    findMy: [0xDFDFDE, 0xD7D7D5, 0xCECECC, 0xC5C5C2, 0xBCBCB9],
    weather: [0x2F97E4, 0x2685D5, 0x1C72C6, 0x1360B8, 0x094EA9],
    mirror: [0xC4CBD5, 0xB0B8C3, 0xA0A8B4, 0x909AA6, 0x808A97],
    settings: [0xA7A7AE, 0x96969B, 0x838389, 0x717276, 0x5F6064]
  };
  var AT = [0.03, 0.3, 0.5, 0.7, 0.97];

  /* ---------- glyphs: one function per native `case` of AppIcon.glyph ---------- */
  function music(p) {
    var note = [poly([[37.4, 23.6], [73.3, 16.3], [73.3, 30.6], [39.3, 37.2]]), rect(37.4, 23.6, 39.3, 76), rect(71.4, 16.3, 73.3, 68),
      ellipse(30.9, 74.2, 9.0, 7.4, -20), ellipse(64.7, 67.2, 9.0, 7.4, -20)], i;
    for (i = 0; i < note.length; i++) note[i] = round(note[i], 1.0);
    p.glass(note, VS([[0, Wh(0.90)], [0.45, Wh(0.80)], [1, Wh(0.58)]], 15, 83), Wh(0.85), 0.9, C(0x9A0020, 0.35));
  }
  function safari(p) {
    var disc = [circle(50, 50, 40)], ticks = "", i, a, r0;
    p.shadow(disc, C(0x1A50C0, 0.30), 2.4, 1.4);
    p.glass(disc, V([C(0x64C8FC), C(0x3F9CF6), C(0x1C6FF9)], 10, 90), C(0x9AD8FF, 0.8), 0.7);
    for (i = 0; i < 48; i++) {
      a = i * 7.5 * RAD; r0 = i % 2 === 0 ? 30.4 : 32.4;
      ticks += "M" + P(50 + r0 * Math.sin(a), 50 - r0 * Math.cos(a)) + "L" + P(50 + 36 * Math.sin(a), 50 - 36 * Math.cos(a));
    }
    p.add('<path d="' + ticks + '" fill="none" stroke="#fff" stroke-opacity="0.78" stroke-width="1.25" stroke-linecap="round"/>');
    // Needle: tip to tip 72 % at 45 deg, 11 % wide, each half two facets.
    var n = [75.6, 24.2], s = [24.4, 75.8], l = [46.0, 46.2], r = [54.2, 54.0], m = [50.0, 50.0];
    p.shadow([poly([n, r, s, l])], C(0x0A3A9A, 0.35), 1.2, 1.0);
    p.fill([poly([n, l, m])], C(0xFF2A3C));
    p.fill([poly([n, m, r])], C(0xD8102A));
    p.fill([poly([s, l, m])], C(0xFAFCFF));
    p.fill([poly([s, m, r])], C(0xD4E2F4));
  }
  function weather(p) {
    p.glass([circle(68.7, 39, 19.3)], V([C(0xFFE36E), C(0xF5C232), C(0xEBA600)], 20, 58), C(0xFFF2A8, 0.9), 0.8, C(0x003C90, 0.25));
    var cloud = [rrect(12.2, 48, 80.2, 76.2, 13.5), circle(26.5, 59.5, 14), circle(40.5, 46.5, 17), circle(62.4, 59.6, 18.2)];
    p.shadow(cloud, C(0x003070, 0.3), 2, 1.4);
    p.fill(cloud, V([Wh(0.97), Wh(0.70), Wh(0.30)], 30, 76));
    p.add('<g clip-path="url(#' + p.clip(cloud) + ')"><path d="' + circD(68.7, 42, 16) + '" fill="#FFD54A" fill-opacity="0.55" filter="url(#' + p.blur(5) + ')"/></g>');
    p.rim(cloud, V([Wh(0.95), Wh(0.55)], 30, 76), 0.8);
  }
  function reminders(p) {
    var rows = [[24.8, 0x2F6DEF, 0x5A93FF, 0x8CC8FA], [50.0, 0xE25348, 0xF57C70, 0xF2A39C], [75.0, 0xE98D44, 0xF7AB62, 0xEBC092]], i, y, r;
    for (i = 0; i < rows.length; i++) {
      r = rows[i]; y = r[0];
      // the halo: SwiftUI's radial gradient from r 4 to 8.6, as offsets of 8.6
      p.add('<path d="' + circD(19.3, y, 8.4) + '"' + p.paint(Rg([[4 / 8.6, C(r[3], 0.75)], [6.3 / 8.6, C(r[3], 0.55)], [1, C(r[3], 0)]], 19.3, y, 8.6), "fill") + "/>");
      p.glass([circle(19.3, y, 5.3)], V([C(r[2]), C(r[1])], y - 5, y + 5), Bk(0.18), 0.5, C(r[1], 0.35));
      p.fill([capsule(37.2, y - 1.0, 87.8, y + 1.0)], C(0xC1C1C1));
    }
  }
  function podcasts(p) {
    p.glass([circle(50, 46, 36)], V([Wh(0.30), Wh(0.20)], 10, 82), V([Wh(0.55), Wh(0.15)], 10, 82), 0.8);
    p.glass([circle(50, 46, 22.5)], V([Wh(0.40), Wh(0.30)], 23, 69), V([Wh(0.65), Wh(0.2)], 23, 69), 0.8);
    p.glass([circle(50, 44.6, 8.7)], Wh(0.97), C(0xE6D2F2), 0.6, C(0x4A1080, 0.3));
    var stem = path("M40.8,65A9.2,9.2 0 0 1 59.2,65L54.6,86A4.6,4.6 0 0 1 45.4,86Z");
    p.glass([stem], V([Wh(0.96), Wh(0.80), Wh(0.48)], 56, 90.5), Wh(0.85), 0.7, C(0x4A1080, 0.3));
  }

  /** Settings' two gears (AppIcon.settingsGear): 36-tooth outer gear on a 29.9...34 ring with three filleted spokes at
      90/210/330 deg, 24-tooth translucent inner gear. Built once as parts; the holes are subtracted with masks. */
  var gears = null;
  function teeth(n, r0, r1, w0, w1, rr) {
    var d = "", i, a;
    function q(r, h) { return [50 + r * Math.sin(a) + h * Math.cos(a), 50 - r * Math.cos(a) + h * Math.sin(a)]; }
    for (i = 0; i < n; i++) {
      a = i / n * 2 * Math.PI;
      d += polyD([q(r0 - 1, -w0 / 2 + rr), q(r1 - rr, -w1 / 2 + rr), q(r1 - rr, w1 / 2 - rr), q(r0 - 1, w0 / 2 - rr)]);
    }
    return round(part(d), rr);
  }
  function gearParts() {
    if (gears) return gears;
    // The spoke windows: the annulus 5.2...29.9 less three 4.8-wide spokes, with every inside corner rounded by 4.5
    // (native: a morphological opening). Shrunk by 4.5 it is bounded by r 9.7, r 25.4 and lines 6.9 off each spoke;
    // grown back by 4.5 (a 9-wide round stroke) that is the window exactly.
    var win = "", k, ro = 25.4, ri = 9.7, off = 6.9;
    function pt(r, deg) { return P(50 + r * Math.sin(deg * RAD), 50 - r * Math.cos(deg * RAD)); }
    for (k = 0; k < 3; k++) {
      var a1 = 90 + k * 120, a2 = a1 + 120, so = Math.asin(off / ro) / RAD, si = Math.asin(off / ri) / RAD;
      win += "M" + pt(ro, a1 + so) + "A" + ro + "," + ro + " 0 0 1 " + pt(ro, a2 - so) + "L" + pt(ri, a2 - si) + "A" + ri + "," + ri + " 0 0 0 " + pt(ri, a1 + si) + "Z";
    }
    gears = {
      inner: { solid: [teeth(24, 22.0, 26.0, 3.6, 2.4, 1.1), circle(50, 50, 22.0)], holes: [circle(50, 50, 17.8)] },
      outer: { solid: [teeth(36, 34.0, 40.0, 4.2, 3.0, 1.3), circle(50, 50, 34.0)], holes: [part(win, 9), circle(50, 50, 2.7)] }
    };
    return gears;
  }
  /** glass() for a shape with holes: solid parts less hole parts. */
  function holed(p, g, fill, rim, rimW, shadow) {
    var shape = p.mask([["#fff", g.solid], ["#000", g.holes]]), i, si = [], ho = [];
    p.add('<g opacity="' + N(shadow.a) + '" filter="url(#' + p.blur(1.6) + ')" transform="translate(0,1.2)">' + p.through({ c: shadow.c, a: 1 }, shape) + "</g>");
    p.add(p.through(fill, shape));
    for (i = 0; i < g.solid.length; i++) si.push(erode(g.solid[i], rimW));
    for (i = 0; i < g.holes.length; i++) ho.push(g.holes[i].e ? g.holes[i].e(-rimW) : part(g.holes[i].d, g.holes[i].s + 2 * rimW));
    p.add(p.through(rim, p.mask([["#fff", g.solid], ["#000", si], ["#fff", ho], ["#000", g.holes]])));
  }
  function settings(p) {
    var g = gearParts();
    holed(p, g.inner, V([C(0xD6D6DA, 0.8), C(0xB0B0B4, 0.8)], 24, 76), Wh(0.45), 0.6, C(0x303034, 0.3));
    holed(p, g.outer, V([C(0xFDFDFD), C(0xEDEDEF), C(0xC6C6C9)], 10, 90), C(0x9C9CA2, 0.5), 0.35, C(0x202024, 0.45));
  }
  function house(apex, x0, x1, bottom, eave, eaveY, r) {
    return round(poly([[50, apex], [x1 + eave, eaveY], [x1, eaveY], [x1, bottom], [x0, bottom], [x0, eaveY], [x0 - eave, eaveY]]), r);
  }
  function homeApp(p) {
    p.glass([house(16.5, 21.4, 78.6, 80.2, 6.8, 43.0, 1.3), rrect(71.6, 22.6, 78.8, 40, 1.4)], V([C(0xFF9500), C(0xFF9A00), C(0xFFA514)], 16, 81), C(0xFFC860, 0.9), 0.7, C(0xB05A00, 0.25));
    p.glass([house(26.5, 29.5, 70.5, 72.8, 0, 42.5, 1.6)], V([C(0xFFB730), C(0xFFA80C), C(0xFF9F00)], 25, 73), C(0xFFD27A, 0.9), 0.6, C(0xC06000, 0.2));
    p.glass([house(35.8, 37.0, 63.0, 64.6, 0, 46.0, 1.6)], V([C(0xFFD055), C(0xFFBA28), C(0xFFAD08)], 34, 65), C(0xFFE7A0, 0.9), 0.6, C(0xC06000, 0.2));
    p.glass([house(45.2, 44.6, 55.4, 56.9, 0, 50.0, 1.2)], V([C(0xFFFFE0), C(0xFFF2B0), C(0xFFE07A)], 44, 57.5), Wh(0.8), 0.5, C(0xC06000, 0.2));
  }
  var WEEKDAY = [window.RW.tr("Sun"), window.RW.tr("Mon"), window.RW.tr("Tue"), window.RW.tr("Wed"), window.RW.tr("Thu"), window.RW.tr("Fri"), window.RW.tr("Sat")];
  function calendar(p, now) {
    // SpringBoard's live Calendar icon: weekday medium red, 20.5 % at (49.8, 22.0); day 61.5 % between light and regular at (49.5, 61.0)
    p.add(text(WEEKDAY[now.getDay()], 49.8, 22.0, 20.5, 500, ' fill="#FF383C"', ' letter-spacing="0.5"'));
    p.add(text(String(now.getDate()), 49.5, 61.0, 61.5, 350, ' fill="#1C1C1E"'));
  }
  function photos(p) {
    // Eight 22 x 34 petals on r 6...40, multiplied; each runs from its inner colour (r 14) to its outer colour (r 36).
    // Every petal is the top one turned about the centre, so its gradient is vertical in the turned frame.
    var cols = [[0xFF8400, 0xFF8400], [0xFDC100, 0xFFC300], [0x6FC000, 0x71C200], [0x28A76C, 0x3DAE79],
      [0x3E89EA, 0x5294EA], [0x9974DE, 0xA180E0], [0xF155C2, 0xF357C3], [0xFF5560, 0xFF545E]];
    var petal = capsule(39, 10, 61, 44), cl = p.clip([petal]), s = '<g style="isolation:isolate">', i;
    for (i = 0; i < 8; i++) {
      s += '<g transform="rotate(' + i * 45 + ' 50 50)"><path d="' + petal.d + '"' + p.paint(L([C(cols[i][0]), C(cols[i][1])], 50, 36, 50, 14), "fill") + ' style="mix-blend-mode:multiply"/>' +
        '<path d="' + petal.d + '" fill="none" stroke="#fff" stroke-opacity="0.28" stroke-width="1.4" clip-path="url(#' + cl + ')"/></g>';
    }
    p.add(s + "</g>");
  }
  // The live Clock icon, from SpringBoard's own metrics (native: face r 43.46, numerals 11.67 semibold, hands 3.32 wide).
  var NUM_AT = [[68.48, 19.89], [80.85, 32.75], [86.38, 50.06], [80.90, 67.37], [67.94, 80.32], [50.10, 85.02], [32.50, 80.32], [19.00, 67.46], [13.48, 50.01], [20.32, 32.85], [32.54, 19.89], [49.90, 14.46]];
  function clock(p, now) {
    var h = now.getHours() % 12, m = now.getMinutes(), sec = now.getSeconds(), i, s = "";
    p.add('<path d="' + circD(50, 50, 43.46) + '" fill="#fff"/>');
    for (i = 0; i < 12; i++) s += text(String(i + 1), NUM_AT[i][0], NUM_AT[i][1], 11.67, 600, "");
    p.add('<g fill="#1C1C1D">' + s + "</g>");
    function q(a, r) { return P(50 + r * Math.sin(a), 50 - r * Math.cos(a)); }
    function hand(deg, len) {
      var a = deg * RAD;
      return '<path d="M' + q(a, 5.86 + 1.66) + "L" + q(a, len - 1.66) + '" stroke-width="3.32" stroke-linecap="round"/>' +
        '<path d="M' + q(a, 2.0) + "L" + q(a, 6.3) + '" stroke-width="1.56"/>';
    }
    var hands = hand((h + m / 60) * 30, 23.44) + hand((m + sec / 60) * 6, 39.84) + '<path d="' + circD(50, 50, 2.54) + '" stroke="none"/>';
    p.add('<g opacity="0.28" filter="url(#' + p.blur(0.68) + ')" transform="translate(0,0.2)" fill="#000" stroke="#000">' + hands + "</g>");
    p.add('<g fill="#000" stroke="#000">' + hands + "</g>");
    var a = sec * 6 * RAD;
    p.add('<path d="M' + P(50 - 4.3 * Math.sin(a), 50 + 4.3 * Math.cos(a)) + "L" + q(a, 39.26) + '" stroke="#FF8000" stroke-width="0.264"/>');
    p.add('<path d="' + circD(50, 50, 1.56) + '" fill="#FF8000"/><path d="' + circD(50, 50, 0.68) + '" fill="#fff"/>');
  }
  function news(p) {
    // The band is the 20.7...79.3 square cut to |x - y| <= 16.3; the shards are bounded by Apple's concave curve.
    var band = round(poly([[23.7, 23.7], [35.76, 23.7], [76.3, 64.24], [76.3, 76.3], [64.24, 76.3], [23.7, 35.76]]), 3.0);
    var ne = path("M54.2,20.8L74.8,20.7Q79.3,20.7 79.3,25.2L79.2,45.8Q70,30.5 54.2,20.8Z");
    var sw = path("M20.8,54.2L20.7,74.8Q20.7,79.3 25.2,79.3L45.8,79.2Q30.5,70 20.8,54.2Z");
    var f = L([C(0xFF5A6C), C(0xFD445F), C(0xFD355A)], 22, 22, 78, 78), all = [band, ne, sw], i;
    for (i = 0; i < all.length; i++) p.glass([all[i]], f, C(0xFF8090, 0.6), 0.5, C(0xD02040, 0.18));
  }
  function audiobooks(p) {
    p.glass([rrect(13.5, 27.8, 86.5, 76.5, 4.5)], V([Wh(0.48), Wh(0.36)], 28, 76), Wh(0.5), 0.7);
    function page(s) {
      function x(v) { return N(50 + s * (v - 50)); }
      return path("M" + x(50) + ",29.5C" + x(42) + ",23.2 " + x(31) + ",22 " + x(22) + ",23.5Q" + x(18.5) + ",24.2 " + x(18.5) + ",28L" + x(18.5) + ",69Q" +
        x(18.5) + ",72.3 " + x(22) + ",72C" + x(32) + ",70.2 " + x(43) + ",71.5 " + x(50) + ",76Z");
    }
    var f = V([C(0xFFF8EE), C(0xFAEDE2), C(0xF5CDB0)], 23, 76);
    p.glass([page(1)], f, Wh(0.85), 0.8, C(0xB04000, 0.25));
    p.glass([page(-1)], f, Wh(0.85), 0.8, C(0xB04000, 0.25));
  }
  function tv(p) {
    // Path lettering avoids dependence on the host font and baseline.
    var ink=VS([[0,C(0xffffff)],[.48,C(0xf1f1f6)],[1,C(0xffdd96)]],30,70);
    p.fill([path("M15 30H46V38H35V70H26V38H15Z")],ink);
    p.fill([path("M47 30H57L66 59L75 30H85L71 70H61Z")],VS([[0,C(0xffffff)],[.46,C(0xf1f1f6)],[1,C(0xf3a4c2)]],30,70));
  }
  function findMy(p) {
    p.glass([circle(50, 50, 40)], V([C(0x00DE3C), C(0x0AD040), C(0x2AB65A)], 10, 90), C(0x7DF5A0, 0.7), 0.7, C(0x405040, 0.3));
    p.glass([circle(50, 50, 25.8)], V([C(0x00E844), C(0x00D840)], 24, 76), Wh(0.55), 0.9);
    var a0 = (-90 - 27) * RAD, a1 = (-90 + 27) * RAD;
    p.fill([path("M50,50L" + P(50 + 40 * Math.cos(a0), 50 + 40 * Math.sin(a0)) + "A40,40 0 0 1 " + P(50 + 40 * Math.cos(a1), 50 + 40 * Math.sin(a1)) + "Z")],
      V([C(0x00E8B0, 0.95), C(0x00CDEA, 0.95), C(0x0090C8, 0.9)], 12, 40));
    p.glass([circle(50, 50, 12)], C(0xC8F5D8, 0.85), Wh(0.8), 0.8);
    p.glass([circle(50, 50, 8.4)], V([C(0x2A9CFF), C(0x0070E0)], 41.6, 58.4), C(0x0050B0, 0.5), 0.5, C(0x004080, 0.3));
  }
  function thermostat(p) {
    // Native draws a system symbol here; this is an original thermometer measured to the same place: a 4.3-wide outline
    // tube (outer 41.8...58.4) on a bulb (r 13.3 at 50.1, 64.1), the mercury, and four ticks on the right.
    var g = V([C(0xFFB340), C(0xFF8A00)], 22.5, 77.4);
    p.add('<path d="M43.9,54.77L43.9,30.8A6.2,6.2 0 0 1 56.3,30.8L56.3,54.77A11.2,11.2 0 1 1 43.9,54.77Z" fill="none"' + p.paint(g, "stroke") + ' stroke-width="4.3" stroke-linejoin="round"/>');
    var parts = [circle(50.1, 64.1, 5.8), capsule(48.4, 42.2, 51.8, 64)], i, y;
    for (i = 0; i < 4; i++) { y = 30.45 + i * 6.85; parts.push(capsule(61.5, y - 1.55, 69.7, y + 1.55)); }
    p.fill(parts, g);
  }
  function mirror(p) {
    // Native draws a system symbol (a person in a rounded square); this is an original drawing measured to the same place.
    p.add('<path fill="#fff" fill-rule="evenodd" d="' + rrD(29.1, 29.1, 70.9, 70.9, 6.5) + circD(50, 45.7, 8.0) +
      "M34.7,67A16,14.4 0 0 1 65.3,67Z" + '"/>');
  }
  function soundscapes(p) {
    var id=p.id();
    p.defs.push('<linearGradient id="'+id+'" x2="0" y2="1"><stop class="hm-sky" stop-color="#494985"/><stop offset="1" class="hm-dusk" stop-color="#d45059"/></linearGradient>');
    p.add('<rect width="100" height="100" fill="url(#'+id+')"/>');
    p.fill([circle(50,50,32)],L([C(0xffffff),C(0xead8ec),C(0xb78fa7)],23,32,78,72));
    p.add('<path d="M0 83C39 74 57 28 100 17V100H0Z" fill="#671e3d" fill-opacity=".76" stroke="#ffcedc" stroke-opacity=".28"/>');
    p.fill([path("M35 79C31 73 45 57 58 46C75 31 82 30 82 53L35 79Z")],V([C(0xbd9eb9),C(0xf5ebf5)],37,79));
    p.add('<path d="M0 91C40 84 62 55 100 49V100H0Z" fill="#ad3741" fill-opacity=".68" stroke="#ffb7b6" stroke-opacity=".5"/>');
    p.fill([path("M44 81C43 76 72 55 79 60C82 65 64 85 44 81Z")],V([C(0xaa788c),C(0xefd1dd)],60,82));
  }
  var GLYPH = {
    homeApp: homeApp, thermostat: thermostat, music: music, lyrics: music, podcasts: podcasts, news: news, audiobooks: audiobooks,
    tv: tv, safari: safari, calendar: calendar, reminders: reminders, clock: clock, timers: clock, alarms: clock, worldClock: clock,
    findMy: findMy, weather: weather, photos: photos, mirror: mirror, settings: settings, soundscapes: soundscapes
  };

  function build(id, size, now) {
    var p = new Pen(), tileD = rrD(0, 0, 100, 100, 25), clip = p.id(), st = [], i;
    p.defs.push('<clipPath id="' + clip + '"><path d="' + tileD + '"/></clipPath>');
    for (i = 0; i < 5; i++) st.push([AT[i], C(TILE[id][i])]);
    p.add('<path class="hm-base" d="' + tileD + '"' + p.paint(VS(st, 0, 100), "fill") + "/>");
    p.add('<g class="hm-'+(GLYPH[id]===music?'note':id)+'">');
    GLYPH[id](p, now);p.add('</g>');
    // the rim: strokeBorder max(0.5 pt, 0.8 %) wide, white 32 % at the top fading to 6 % and back to 14 %
    var lw = Math.max(0.5 / size * 100, 0.8), rim = p.paint(V([Wh(0.32), Wh(0.06), Wh(0.14)], 0, 100), "stroke");
    var px = N(RW.n ? RW.n(size) : size);
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + px + '" height="' + px + '" viewBox="0 0 100 100" style="display:block">' +
      "<defs>" + p.defs.join("") + '</defs><g clip-path="url(#' + clip + ')">' + p.body.join("") + "</g>" +
      '<path d="' + tileD + '" fill="none"' + rim + ' stroke-width="' + N(2 * lw) + '" clip-path="url(#' + clip + ')"/></svg>';
  }

  /** Screenshot harness: a frozen time for the Clock and Calendar icons, from RW.appIconArt.at (a Date) or the URL flag
      icontime=10:09:30 (optionally with a date, icontime=2026-11-05T10:09:30), like the native accuracy sheet's fixedDate. */
  function fixedTime() {
    if (RW.appIconArt.at) return RW.appIconArt.at;
    var q = RW.params && RW.params.icontime, m, d;
    if (!q) return null;
    m = /^(?:(\d{4})-(\d\d)-(\d\d)T)?(\d\d?):(\d\d)(?::(\d\d))?$/.exec(q);
    if (!m) return null;
    d = new Date();
    if (m[1]) d = new Date(+m[1], +m[2] - 1, +m[3]);
    d.setHours(+m[4], +m[5], +(m[6] || 0), 0);
    return d;
  }
  /** The native app's icon for an app id at a size in canvas points, as an SVG string; null for an unknown id. */
  RW.appIconArt = function (id, size) {
    // Apple App Store artwork, centre square of the locally stored 1200×630 card.
    if(id==="siriAI")return '<span aria-hidden="true" style="display:block;width:100%;height:100%;border-radius:23%;background:#fff url(img/siri-store.png) center/283% auto no-repeat"></span>';
    if (!GLYPH.hasOwnProperty(id)) return null;
    var now = fixedTime() || new Date(), live = GLYPH[id] === clock, key = id + "|" + N(RW.n ? RW.n(size) : size) + "|" +
      (live ? now.getHours() + ":" + now.getMinutes() + (fixedTime() ? ":" + now.getSeconds() : "") : id === "calendar" ? now.toDateString() : "");
    var tpl = cache[key];
    if (!tpl) {
      if (live || id === "calendar") for (var k in cache) if (k.indexOf(id + "|") === 0) delete cache[k];   // drop stale times
      tpl = cache[key] = build(id, size, now);
    }
    uses++;
    return tpl.replace(/@(\d+)/g, "ri" + uses + "_$1");
  };
  // The continuous-corner path builder, shared: home-screen.js draws CSS-fallback app icon frames
  // with the same curve instead of a plain border-radius (HIG audit A-IC-04).
  RW.rrD = rrD;
  // ?iconsheet=1 (screenshot harness): every icon at once over the page, at 140 pt (the Home Screen size) and 60 pt.
  RW.harnessHooks = RW.harnessHooks || [];
  RW.harnessHooks.push({
    when: function (p) { return !!p.iconsheet; },
    run: function () {
      var ids = RW.appIconIds(), h = "", i, sz;
      for (sz = 0; sz < 2; sz++) for (i = 0; i < ids.length; i++) {
        var z = sz ? 60 : 140;
        h += '<div style="float:left;margin:' + N(RW.n(12)) + "px;width:" + N(RW.n(z)) + "px;height:" + N(RW.n(z)) + "px;overflow:hidden;border-radius:" + N(RW.n(z * 0.25)) + 'px">' + RW.appIconArt(ids[i], z) + "</div>";
      }
      var d = document.createElement("div");
      d.id = "rw-iconsheet";
      d.style.cssText = "position:absolute;left:0;top:0;right:0;bottom:0;z-index:99999;background:#7f7f7f;overflow:hidden;padding:" + N(RW.n(20)) + "px";
      d.innerHTML = h;
      document.body.appendChild(d);
    }
  });
  RW.appIconIds = function () { var out = [], k; for (k in GLYPH) if (GLYPH.hasOwnProperty(k)) out.push(k); return out; };
})();
