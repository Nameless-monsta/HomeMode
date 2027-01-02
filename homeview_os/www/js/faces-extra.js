/* HomeMode Web: the faces beyond the grid ones and the face gallery and editor.
   Faces (homeview-ipad/HomeMode/Faces): AnalogFace (Embossed, Numeral Ring and Big Numerals, one face with three styles),
   ClockFace, CalendarFace, WeatherFace, FlowFace, PhotosFace + PhotosWidgets, HomeCameraFace; the clock tile styles of
   FaceView/GridTiles ClockWidget (Embossed, Ring, Numerals, Flow at medium and large).
   Gallery and editor: Screens/FaceGallery.swift (FaceGallery, FaceEditor, AddFaceSheet), entered as FacePager does it: hold the
   face (not a tile) 1.5 s. Every number is native's, in canvas points; most are fractions of the face's W and H. */
(function () {
  "use strict";
  var RW = window.RW, Home = RW.Home, App = RW.App, px = RW.px, icon = RW.icon;

  // circle.dotted has no Phosphor equivalent: project's own drawing (24-unit, even-odd)
  RW.addIcons({ "circle.dotted": "M12 2.5a1 1 0 1 1 0 2a1 1 0 1 1 0-2zm0 17a1 1 0 1 1 0 2a1 1 0 1 1 0-2zm9.5-8.5a1 1 0 1 1 0 2a1 1 0 1 1 0-2zm-17 0a1 1 0 1 1 0 2a1 1 0 1 1 0-2zm13.7-5.7a1 1 0 1 1 1.4 1.4a1 1 0 1 1-1.4-1.4zm-12.4 12a1 1 0 1 1 1.4 1.4a1 1 0 1 1-1.4-1.4zm12.4 0a1 1 0 1 1 1.4 1.4a1 1 0 1 1-1.4-1.4zm-12.4-12a1 1 0 1 1 1.4 1.4a1 1 0 1 1-1.4-1.4z" });

  /* ================= colours and settings ================= */
  var WHITE = [255, 255, 255], BLACK = [0, 0, 0];
  function rgb(c, a) {
    var r = Math.round(c[0]), g = Math.round(c[1]), b = Math.round(c[2]);
    return a == null || a >= 1 ? "rgb(" + r + "," + g + "," + b + ")" : "rgba(" + r + "," + g + "," + b + "," + (+a).toFixed(3) + ")";
  }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function parse(s) {
    var m;
    if (s && s.charAt(0) === "#") { var h = s.slice(1); if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
    if (s && (m = /rgba?\(([^)]+)\)/.exec(s))) { var p = m[1].split(","); return [+p[0], +p[1], +p[2]]; }
    return [10, 132, 255];
  }
  /** FaceTint.all: (main, companion). Each face keeps its own pick. */
  var TINTS = RW.FaceTint = [[[61, 148, 92], BLACK], [[204, 176, 173], [92, 23, 36]], [[145, 171, 176], BLACK], [[84, 115, 217], WHITE],
    [[235, 133, 148], WHITE], [[41, 41, 46], WHITE], [[242, 230, 209], BLACK]];
  var TINT_NAMES = ["Fern", "Rose", "Mist", "Cornflower", "Blush", "Charcoal", "Ivory"];
  var EXTRA_SOLIDS = [
    ["Cloud","#F0F4F8","#232C39"],["Slate","#40536B","#FFFFFF"],["Midnight","#161F36","#EAF3FF"],
    ["Denim","#234D79","#FFFFFF"],["Ocean","#126274","#FFFFFF"],["Lagoon","#AFE4E0","#163F43"],
    ["Pine","#214D3B","#F2F9E7"],["Sage","#C8D8B8","#263E2D"],["Olive","#424F27","#F7F4D2"],
    ["Citron","#CEDA72","#2D3914"],["Marigold","#F6D15A","#3B2A09"],["Clay","#A34028","#FFF6EC"],
    ["Papaya","#F6B07A","#40271C"],["Crimson","#8F263D","#FFF1F0"],["Plum","#542E55","#FDEFFF"],
    ["Lilac","#DCCEF4","#3F295A"],["Amethyst","#5B438A","#FFFFFF"],["Espresso","#48352F","#FFF0DB"],
    ["Sand","#D8BF98","#342B25"],["Graphite","#111827","#F9FAFB"],["Pearl","#FFFFFF","#1C222D"]
  ];
  EXTRA_SOLIDS.forEach(function(c){TINT_NAMES.push(c[0]); TINTS.push([parse(c[1]),parse(c[2])]);});
  var TWO_TONE_START = TINTS.length;
  var PAIRS = [
    ["Dusk & apricot","#292942","#FFD0A0"],["Ink & icy blue","#142B49","#A8E0F2"],
    ["Pine & mint","#163F38","#BAF4CE"],["Berry & shell","#57213A","#FFD9DC"],
    ["Ocean & gold","#124B58","#FFE189"],["Cocoa & cream","#46332F","#FBE3B7"],
    ["Sky & navy","#C2E8F6","#183455"],["Mauve & violet","#F1D8E5","#553567"],
    ["Sage & aubergine","#C9DBC3","#492B48"],["Sand & rust","#F0DBB4","#803D24"],
    ["Ice & teal","#D4F1ED","#14595B"],["Lemon & blue","#F6E596","#283F79"]
  ];
  PAIRS.forEach(function(c){TINT_NAMES.push(c[0]);TINTS.push([parse(c[1]),parse(c[2])]);});
  RW.FacePalette = {names:TINT_NAMES, twoToneStart:TWO_TONE_START};
  var ANALOG_STYLES = ["Relief","Radial","Oversized","Precision","Cardinal","Roman","Minimal","Bold dial","Sector"];
  /** Settings the faces read. URL flags show a state without saving it (?analogstyle=0..2 ?photoclock=small ?photowidgets=a,b). */
  /* Every pick is per face instance (owner: "change the colour of one of the Modular pages and not all of them"). App.faces holds
     instance ids: the first of a kind keeps the kind as its id ("modular"), new instances use unique scoped ids ("modular~…") The first
     instance reads and writes the keys every pick always had, so nothing saved before moves; a copy has its own keys
     ("<key>@modular~2"), starting from the defaults. P.inst is the instance being drawn or edited (set by its build / render /
     refresh / tick and by the editor): drawing is synchronous, so a pick read while a face draws is that face's. */
  RW.faceKind = function (id) { var k=String(id == null ? "" : id).split("~")[0];return k==="bb8"||k==="sandbot"?"clock":k; };
  function scoped(name) { var i = P.inst; return i && String(i).indexOf("~") > 0 ? name + "@" + i : name; }
  var catalogDrafts = Object.create(null);
  function catalogPref(id,name){var d=catalogDrafts[id];return d&&d.prefs&&Object.prototype.hasOwnProperty.call(d.prefs,name)?d.prefs[name]:undefined;}
  var P = RW.FacePrefs = {
    inst: null,
    get: function (name, def) { var v=catalogPref(P.inst,name);return v!==undefined?v:RW.load(scoped(name), def); },
    set: function (name, v) { RW.save(scoped(name), v); },
    tintKey: function (k) { var i = P.inst; return i && String(i).indexOf("~") > 0 && TINT_KEY[RW.faceKind(i)] === k ? i : k; },
    tint: function (k) { var d=catalogDrafts[P.inst];if(d&&d.tint&&Object.prototype.hasOwnProperty.call(d.tint,k))return d.tint[k];var t = RW.load("faceTint", null) || {}, kk = P.tintKey(k); return t[kk] == null ? null : t[kk]; },
    setTint: function (k, i) { var t = RW.load("faceTint", null) || {}; t[P.tintKey(k)] = i; RW.save("faceTint", t); },
    analogStyle: function () { var v = RW.params.analogstyle != null ? +RW.params.analogstyle : P.get("analogStyle", 2); return Math.max(0, Math.min(ANALOG_STYLES.length - 1, v | 0)); },
    clockLarge: function () { return RW.params.photoclock ? RW.params.photoclock !== "small" : P.get("photoClockLarge", true) !== false; },
    photoWidgets: function () { var l = RW.params.photowidgets != null ? RW.params.photowidgets.split(",") : P.get("photoWidgets", []) || []; return PHOTO_W.filter(function (w) { return l.indexOf(w[0]) >= 0; }).map(function (w) { return w[0]; }); },
    album: function () { return P.get("photoAlbum", "all"); },
    auto: function () { return !!RW.load("autoCycle", false); }
  };
  function dateKey(id){return "dateComplication."+RW.faceKind(id);}
  RW.dateComplication=function(id){P.inst=id;var v=P.get(dateKey(id),null);return v==null?(RW.faceKind(id)==="analog"&&P.analogStyle()===2):v===true;};
  RW.renderDateComplication=function(f,now){
    var id=f.id,show=RW.dateComplication(id),el=f.el,n=el.querySelector(".hv-date-complication");
    if(!show){if(n&&n.parentNode)n.parentNode.removeChild(n);return;}
    if(!n){n=RW.el("div","hv-date-complication");el.appendChild(n);}
    var d=now||new Date(),lang=document.documentElement.lang||undefined,label;
    try{label=d.toLocaleDateString(lang,{weekday:"short",day:"numeric"});}catch(e){label=dayName3(d)+" "+d.getDate();}
    n.textContent=label;n.style.fontSize=px(Math.max(16,Math.min(40,Math.min(RW.W,RW.H)*.043)));
  };
  RW.selectAnalogStyle = function(id,style) {
    if(RW.faceKind(id)!=="analog" || (typeof style!=="number" || style!==Math.floor(style)) || style<0 || style>=ANALOG_STYLES.length)return false;
    P.inst=id;delete RW.params.analogstyle;P.set("analogStyle",style);return true;
  };
  var PHOTO_W = [["temperature", window.RW.tr("Temperature"), "thermometer.medium"], ["date", window.RW.tr("Date"), "calendar"], ["upNext", window.RW.tr("Up Next"), "calendar.badge.clock"], ["home", window.RW.tr("Home"), "house.fill"]];

  /* ================= the kinds ================= */
  var KINDS = ["photos", "homeModular", "modular", "homeModularPlus", "weather", "calendar", "flow", "analog", "fade", "clock", "homeCamera", "tesla"];
  var TITLE = { photos: window.RW.tr("Photos"), homeModular: window.RW.tr("Home Modular"), modular: window.RW.tr("Modular"), homeModularPlus: window.RW.tr("Home Modular Plus"), weather: window.RW.tr("Weather"), calendar: window.RW.tr("Calendar"), flow: window.RW.tr("Flow"), analog: window.RW.tr("Analog"), fade: "Fade", clock: window.RW.tr("Digital"), homeCamera: window.RW.tr("Home Camera"), tesla: window.RW.tr("Tesla Studio"), bb8: "Sandbot" };
  var GRIDK = { homeModular: 1, homeModularPlus: 1, modular: 1 };
  RW.FaceKinds = { all: KINDS, title: function (k) { return TITLE[RW.faceKind(k)] || k; }, grid: function (k) { return !!GRIDK[k]; }, alias: { numerals: "analog", embossed: "analog" } };
  // native's display (AppModel: photos, home modular, modular, weather, calendar, flow, analog, clock, home camera), with the web's
  // Home Modular first and its Plus beside it, as the web has always opened
  App.faces = ["homeModular", "homeModularPlus", "modular", "photos", "weather", "calendar", "flow", "analog", "clock", "homeCamera"];
  RW.makeFace = function (id) { var kind = RW.faceKind(id), f = GRIDK[kind] ? new RW.Face(kind, id) : new XFace(kind, id); f.id = id || kind; return f; };
  /** New faces always get an independent instance key. Never reuse an old deleted face's customization. */
  RW.newFaceId = function (kind) { var id; do { id = kind + "~" + RW.uuid(); } while (App.faces.indexOf(id) >= 0); return id; };
  RW.faceHoldMs = 800;
  RW.openFaceGallery = function (face) {
    if (!face || App.layers.length || face.editing || App.moving || App.galleryOpen || App.face() !== face) return false;
    RW.haptic(); Gal.open({ kind: face.id }); return true;
  };

  /** A stationary hold on a face opens the gallery. Returns the touch's tracker;
      up() says whether it was a plain tap. */
  RW.faceHold = function (face, pt) {
    var tr = { claimed: false, moved: false, t0: Date.now() };
    tr.timer = setTimeout(function () {
      if (tr.moved || !RW.openFaceGallery(face)) return;
      tr.claimed = true; tr.fired = true;
    }, RW.faceHoldMs);
    tr.move = function (q) { if (Math.abs(q.x - pt.x) + Math.abs(q.y - pt.y) > 12) { tr.moved = true; clearTimeout(tr.timer); } };
    tr.up = function () { clearTimeout(tr.timer); return !tr.moved && !tr.fired && Date.now() - tr.t0 < 600; };
    tr.cancel = function () { clearTimeout(tr.timer); };
    return tr;
  };
  /** CSS second hands (.sweep) keep their place after a pause: each restarts at the second it is. */
  RW.resyncSweeps = function (root) {
    var sw = root.querySelectorAll(".sweep"), now = new Date(), s = now.getSeconds() + now.getMilliseconds() / 1000;
    for (var i = 0; i < sw.length; i++) sw[i].style.webkitAnimationDelay = sw[i].style.animationDelay = "-" + s.toFixed(2) + "s";
  };

  /* ================= a face that isn't a grid ================= */
  var IMPL = RW.FaceImpl = {};   // faces kept in their own files (js/face-bb8.js) add themselves here
  function XFace(kind, id) {
    this.kind = kind; this.id = id || kind; this.el = RW.el("div", "face xf " + kind + " xf-idle");
    this.tiles = {}; this.editing = false; this._live = false; this.thumb = false; this.res = 0; this.st = {};
    this.impl = IMPL[kind] || {};
  }
  Object.defineProperty(XFace.prototype, "live", {
    get: function () { return this._live; },
    set: function (v) { v = !!v; if (v === this._live) return; this._live = v; this.setLive(v); }, configurable: true
  });
  XFace.prototype.build = function () {
    P.inst = this.id;
    if (this.impl.stop) this.impl.stop(this);
    this.W = RW.W; this.H = RW.H; this.builtKey = RW.vw + "x" + RW.vh; this.st = {};
    var el = this.el; RW.toggleClass(el,"hv-face-preview",!!(this.preview||this.thumb)); el.innerHTML = ""; el.style.width = px(this.W); el.style.height = px(this.H);
    if (this.impl.build) this.impl.build(this, el, this.W, this.H);
    RW.renderDateComplication(this,new Date());
    if (this._live && this.impl.live) this.impl.live(this, true);
  };
  XFace.prototype.render = function () {};
  XFace.prototype.refresh = function (id) { P.inst = this.id; if (this.impl.data && this.builtKey && (!id || (this.impl.watches && this.impl.watches(id)))) this.impl.data(this, id); };
  XFace.prototype.tick = function (now) { P.inst = this.id; if (this._live && this.impl.tick && !(this.preview&&Date.now()<(this._previewSweepUntil||0))) this.impl.tick(this, RW.faceTime(this,now)); };
  XFace.prototype.minute = function () { P.inst = this.id; if (this.builtKey && this.impl.minute) this.impl.minute(this, new Date()); if(this.builtKey)RW.renderDateComplication(this,new Date()); };
  XFace.prototype.setLive = function (on) {
    RW.toggleClass(this.el, "xf-idle", !on);
    if (on) RW.resyncSweeps(this.el);
    if (this.builtKey && this.impl.live) this.impl.live(this, on);
  };
  XFace.prototype.finish = function () {};
  XFace.prototype.down = function (pt, target) {
    var self = this, tr = RW.faceHold(this, pt), up = tr.up;
    tr.up = function (q, t2) { if (up() && self.impl.tap) self.impl.tap(self, q, t2 || target); };
    return tr;
  };
  RW.XFace = XFace;

  /* ---------- text helpers (canvas points) ---------- */
  var LH = 1.193, ASC = 0.952, CAP = 0.7046;
  /** A one-line text box whose cap top is at `top`, centred on cx (align "left": starting at cx). */
  function capText(text, cx, top, fs, o) {
    o = o || {};
    var w = o.w || fs * 6, left = o.align === "left" ? cx : o.align === "right" ? cx - w : cx - w / 2;
    var st = "left:" + px(left) + ";top:" + px(top - ((o.asc || ASC) - CAP) * fs) + ";width:" + px(w) + ";height:" + px(fs * LH) + ";line-height:" + px(fs * LH) + ";font-size:" + px(fs) +
      ";font-weight:" + (o.weight || 400) + ";text-align:" + (o.align || "center") + (o.color ? ";color:" + o.color : "") + (o.letter ? ";letter-spacing:" + px(o.letter) : "") + (o.css || "");
    return '<div class="xf-t' + (o.cls ? " " + o.cls : "") + '" style="' + st + '">' + text + '</div>';
  }
  /** A one-line box centred on (cx, cy): the line box's centre, which for SF digits is their cap centre. */
  function midText(text, cx, cy, fs, o) { return capText(text, cx, cy - CAP * fs / 2, fs, o); }
  /** SF Pro Compressed for the big digits (BigDigits). Where the system font has its width axis (Safari and Chrome on current
      iPadOS and macOS), the real compressed face: font-stretch 48% matches native's measurements at 100 pt ("8" 37.88, ":" 17.36,
      "8:88" 131.00, "88:88" 168.88). Elsewhere (older iPads) the regular face narrowed with scaleX(0.64), as before. The owner
      found the narrowed face "too tall, stretched out": its strokes thin with the squeeze, the compressed face's don't. */
  var COMP = 0.64, STRETCH = "48%", compressed = null, cprobe = null, CW = {}, CASC = 0.952;
  // the system face by its generic names only: a named "SF Pro Text" (which Chrome on a Mac picks from RW.FONT) has no width axis
  var CFONT = "-apple-system, system-ui, BlinkMacSystemFont, 'Helvetica Neue', Helvetica, Arial, sans-serif";
  function hasCompressed() {
    if (compressed != null) return compressed;
    try {
      var sp = document.createElement("span");
      sp.style.cssText = "position:absolute;left:-9999px;top:-9999px;white-space:pre;visibility:hidden;font-size:100px;font-weight:500;font-family:" + CFONT;
      sp.textContent = "8888"; document.body.appendChild(sp);
      var a = sp.getBoundingClientRect().width; sp.style.fontStretch = STRETCH; var b = sp.getBoundingClientRect().width;
      compressed = a > 0 && b / a < 0.8; cprobe = sp;
      // engines map the width axis a little differently (Chrome 48% → "8" 37.9 at 100 px, Safari 26 → 37.0): calibrate to native's
      // compressed "8" = 0.3788 em from two probes, so the digits are exactly as narrow as native's everywhere
      if (compressed) {
        sp.style.fontVariantNumeric = "tabular-nums"; sp.textContent = "8";
        sp.style.fontStretch = "48%"; var w48 = sp.getBoundingClientRect().width; sp.style.fontStretch = "58%"; var w58 = sp.getBoundingClientRect().width;
        var slope = (w58 - w48) / 10;
        if (slope > 0.05) STRETCH = Math.max(35, Math.min(62, 48 + (37.88 - w48) / slope)).toFixed(1) + "%";
        sp.style.fontStretch = STRETCH; sp.textContent = "8888";
        // where the compressed face's baseline sits in a 1.193 em line box (its vertical metrics are not the regular face's):
        // a zero-height inline block sits on the baseline. Native places the digits by their cap top (0.04 H on the Photos face).
        var box = document.createElement("div"), mk = document.createElement("span");
        box.style.cssText = "position:absolute;left:-9999px;top:0;visibility:hidden;white-space:nowrap;font-size:100px;line-height:119.3px;font-weight:500;font-family:" + CFONT + ";font-stretch:" + STRETCH;
        mk.style.cssText = "display:inline-block;width:1px;height:0;vertical-align:baseline";
        box.appendChild(document.createTextNode("8")); box.appendChild(mk); document.body.appendChild(box);
        var bl = mk.offsetTop; document.body.removeChild(box);
        if (bl > 60 && bl < 115) CASC = bl / 100;
      }
    } catch (e) { compressed = false; }
    return compressed;
  }
  /** The scale the digits' box is drawn at (1 with the real compressed face) and the CSS that makes them compressed. */
  function CS() { return hasCompressed() ? 1 : COMP; }
  // native's colon sits where SF draws it by default (no contextual alternate that centres it between digits)
  var NOCALT = ";font-variant-ligatures:no-contextual;-webkit-font-feature-settings:'tnum' 1,'calt' 0;font-feature-settings:'tnum' 1,'calt' 0";
  function compCSS() { return hasCompressed() ? ";font-family:" + CFONT + ";font-stretch:" + STRETCH + NOCALT : ";-webkit-transform:scaleX(" + COMP + ");transform:scaleX(" + COMP + ")"; }
  RW.compressedCSS = compCSS; RW.compressedScale = CS;
  function compW(s, weight) {
    if (!hasCompressed()) return RW.tw(s, 100, weight || 500) * COMP / 100;
    var key = (weight || 500) + "|" + s; if (CW[key] != null) return CW[key];
    cprobe.style.fontWeight = weight || 500; cprobe.style.fontVariantNumeric = "tabular-nums"; cprobe.textContent = s;
    return (CW[key] = cprobe.getBoundingClientRect().width / 100);
  }
  RW.compressedWidth = compW;
  function clockParts(d) { return RW.clock(d).split(":"); }
  function dayName3(d) { return RW.DAYS[d.getDay()].slice(0, 3); }
  /** BigDigits: one row (h:mm) as large as wf × width and hf × height allow, centred; stacked: hour over minute, rows 44% H, 1.5% H apart. */
  function bigDigitsHTML(d, w, h, o) {
    o = o || {};
    var p = clockParts(d), wf = o.wf || 0.93, hf = o.hf || 0.8, out = "", css = (o.css || "") + compCSS();
    var x0 = o.x || 0, y0 = o.y || 0;
    if (o.stacked) {
      var rowH = h * 0.44 * 1.05, gap = h * 0.015, cy = [h / 2 - (rowH + gap) / 2, h / 2 + (rowH + gap) / 2];
      [p[0], p[1]].forEach(function (t, i) {
        var fs = Math.min(w * wf / compW(t.length === 1 ? "8" : "88"), h * 0.44 / CAP);
        out += midText(t, x0 + w / 2, y0 + cy[i], fs, { weight: 500, color: o.color, cls: "num xf-big" + (o.cls ? " " + o.cls : ""), css: css, w: w / CS(), asc: CS() === 1 ? CASC : null });
      });
      return out;
    }
    var s = p[0] + ":" + p[1], fs2 = Math.min(w * wf / compW(p[0].length === 1 ? "8:88" : "88:88"), h * hf / CAP);
    return midText(s, x0 + w / 2, y0 + (o.top ? fs2 * CAP / 2 + o.top : h / 2), fs2, { weight: 500, color: o.color, cls: "num xf-big", css: css, w: w / CS(), asc: CS() === 1 ? CASC : null });
  }

  /* ================= drawing shared with the clock tiles ================= */
  var FD = RW.FaceDraw = {};

  /* ---------- Analog (AnalogFace.swift) ---------- */
  var ANALOG_CHANNELS = {BACKGROUND:"background",NUMERALS:"numerals",HANDS:"hands",SECONDS:"seconds"};
  function validAnalogColor(c){return Array.isArray(c)&&c.length===3&&c.every(function(v){return typeof v==="number"&&v>=0&&v<=255&&v===Math.floor(v);});}
  function analogChannels(){var saved=P.get("analogChannels",{})||{},out={};Object.keys(ANALOG_CHANNELS).forEach(function(k){var ch=ANALOG_CHANNELS[k];if(validAnalogColor(saved[ch]))out[ch]=saved[ch];});return out;}
  function analogSector(hour,mode){
    var groups=[[12,1,2,3,4],[4,5,6,7,8],[8,9,10,11,12]],i=["first","second","third"].indexOf(mode);
    return groups[i<0?Math.floor(((hour%12+12)%12)/4):i];
  }
  RW.analogSector=analogSector;
  RW.analogChannels=analogChannels;
  function analogColors(style, tint, channels) {
    var field = tint != null && TINTS[tint] ? TINTS[tint][0] : ([TINTS[1][0], [64, 156, 183], [61, 148, 92]][style] || [27,38,56]);
    var ink = tint != null && TINTS[tint] ? TINTS[tint][1] : ([TINTS[1][1], BLACK, BLACK][style] || [238,245,252]);
    if(RW.FaceAppearance&&!(style===2&&(tint==null||tint===0)&&RW.FaceAppearance.get(P.inst)==="auto")&&(RW.FaceAppearance.get(P.inst)!=="auto"||RW.FaceAppearance.dark(P.inst))){var dark=RW.FaceAppearance.dark(P.inst);field=mix(field,dark?[5,12,21]:[250,250,250],.43);ink=mix(ink,dark?[250,250,250]:[15,20,25],.64);}
    return { field: channels&&channels.background||field, ink: channels&&channels.numerals||ink };
  }
  var HANDS = [
    { hand: null, second: [245, 46, 128], hourW: 0.027, minW: 0.021, hourLen: 0.25, minLen: 0.44, secW: 0.004 },   // long thin maroon, hot-pink seconds
    { hand: [18, 48, 77], second: WHITE, hourW: 0.03, minW: 0.03, hourLen: 0.23, minLen: 0.41, secW: 0.004 },      // thick navy, thin white seconds
    { hand: WHITE, second: WHITE, hourW: 0.036, minW: 0.033, hourLen: 0.25, minLen: 0.43, secW: 0.005 }            // white
  ];
  function taper(wd, l, cls) {
    return '<g class="' + cls + '"><path d="' + RW.clockHandPath(wd,l) + '"' + '/></g>';
  }
  /** AnalogHands: tapered hour and minute, a capsule second hand (4% tail, 52% long) and the hub. The second hand sweeps on its own
      (CSS) unless the face is a still, where it is set once. */
  function handsHTML(D, sp, ink, still) {
    var hand = rgb(sp.hand || ink), sec = rgb(sp.second), n = RW.n(D).toFixed(2);
    var svg = function (body, cls) { return '<svg class="' + (cls || "") + '" width="' + n + '" height="' + n + '" viewBox="-0.5 -0.5 1 1" style="position:absolute;left:0;top:0">' + body + '</svg>'; };
    var secRect = '<rect x="' + (-sp.secW / 2) + '" y="' + (-(0.52 - 0.04)) + '" width="' + sp.secW + '" height="0.52" rx="' + sp.secW / 2 + '" fill="' + sec + '"/>';
    var out = svg('<g fill="' + hand + '"' + (sp.edge ? ' stroke="'+rgb(sp.edge)+'" stroke-width="0.006" paint-order="stroke fill"' : '') + '>' + taper(sp.hourW, sp.hourLen, "hh") + taper(sp.minW, sp.minLen, "hm") + '</g>' + (still ? '<g class="hs">' + secRect + '</g>' : ""), "xf-hands");
    if (!still) {
      var now = new Date(), s = now.getSeconds() + now.getMilliseconds() / 1000;
      out += '<div class="sweep" style="width:' + n + 'px;height:' + n + 'px;-webkit-animation-delay:-' + s.toFixed(2) + 's;animation-delay:-' + s.toFixed(2) + 's">' + svg(secRect) + '</div>';
    }
    return '<div class="hm-hand-cast" style="--cast-y:'+Math.max(2,n*.012)+'px;--cast-blur:'+Math.max(1,n*.0065)+'px">'+out+'</div>' + svg('<circle r="0.012" fill="' + hand + '" stroke="' + sec + '" stroke-width="0.0038"/>', "xf-hub");
  }
  RW.analogHandsHTML=handsHTML;
  function setAnalog(root, d) {
    var g = root.querySelectorAll(".xf-hands g.hh, .xf-hands g.hm, .xf-hands g.hs");
    var s = d.getSeconds() + (d.getMilliseconds() || 0) / 1000, m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60;
    if (g[0]) g[0].setAttribute("transform", "rotate(" + (h * 30).toFixed(2) + ")");
    if (g[1]) g[1].setAttribute("transform", "rotate(" + (m * 6).toFixed(2) + ")");
    if (g[2]) g[2].setAttribute("transform", "rotate(" + (s * 6).toFixed(1) + ")");
  }
  /** The dial: a square construction at the short side, centred; the field fills the rest. o: { tint, still (a Date) }. */
  FD.analog = function (root, w, h, style, o) {
    o = o || {};
    var ch=o.channels||{}, baseCol=analogColors(style,o.tint), col = analogColors(style, o.tint, ch), d = Math.min(w, h), x0 = (w - d) / 2, y0 = (h - d) / 2, html = "", n;
    root.style.setProperty("--analog-date",rgb(col.ink));
    var bg = RW.el("div", "xf-fill"); bg.style.background = rgb(col.field); root.appendChild(bg);
    var dial = RW.el("div", "xf-dial"); RW.box(dial, x0, y0, d, d); root.appendChild(dial);
    var ring = function (k, inset) { var a = (k * 30 - 90) * Math.PI / 180; return [d / 2 + Math.cos(a) * (d / 2 - inset), d / 2 + Math.sin(a) * (d / 2 - inset)]; };
    if (style === 0) {
      // embossed: the field's own colour, light from the top right, numerals further from it fading into the wall
      var fs = d * 0.106, base = rgb(ch.numerals || (o.tint >= TWO_TONE_START ? col.ink : mix(baseCol.field, WHITE, 0.05))), u = RW.S;
      for (n = 1; n <= 12; n++) {
        var lit = (Math.cos((n * 30 - 30) * Math.PI / 180) + 1) / 2, p = ring(n, d * 0.09);
        html += midText(String(n), p[0], p[1], fs, { color: base, w: fs * 2, css: ";opacity:" + (0.62 + 0.38 * lit).toFixed(3) + ";text-shadow:" + (-1.2 * u).toFixed(1) + "px " + (-1.5 * u).toFixed(1) + "px " + (1.5 * u).toFixed(1) + "px rgba(0,0,0,.2)," + (1.4 * u).toFixed(1) + "px " + (1.8 * u).toFixed(1) + "px " + (1.5 * u).toFixed(1) + "px rgba(255,255,255,.55)" });
      }
    } else if (style === 1) {
      // the numeral ring: each turned to the radius, debossed (a lighter top edge, a darker bottom edge, the face's tone between)
      var fs1 = d * 0.106, tone = rgb(ch.numerals || (o.tint >= TWO_TONE_START ? col.ink : mix(baseCol.field, WHITE, 0.16)));
      for (n = 1; n <= 12; n++) {
        var q = ring(n, d * 0.09), rot = ";-webkit-transform:rotate(" + n * 30 + "deg);transform:rotate(" + n * 30 + "deg)";
        html += midText(String(n), q[0], q[1] - fs1 * 0.018, fs1, { color: "rgba(255,255,255,.22)", w: fs1 * 2, css: rot }) +
          midText(String(n), q[0], q[1] + fs1 * 0.022, fs1, { color: "rgba(0,0,0,.16)", w: fs1 * 2, css: rot }) +
          midText(String(n), q[0], q[1], fs1, { color: tone, w: fs1 * 2, css: rot });
      }
    } else if (style === 2) {
      // big numerals: cap 40.8% of the dial, hairline weight, 12 / 6 / 9 / 3 at the measured margins
      var cap = d * 0.408, fs2 = cap / CAP, m = d * 0.05, ink = rgb(col.ink), bo = { weight: 300, color: ink, w: fs2 * 2 };
      html += capText("12", d / 2 - d * 0.052, m + d * 0.008, fs2, { weight: 300, color: ink, w: fs2 * 2, letter: -fs2 * 0.12 }) +
        capText("6", d / 2 - d * 0.023, d - m - cap - d * 0.005, fs2, bo) +
        capText("9", m + d * 0.137, d / 2 - cap / 2 - d * 0.006, fs2, bo) +
        capText("3", d - m - d * 0.14, d / 2 - cap / 2 - d * 0.004, fs2, bo);
    }
    if (style===8) {
      // An open, selective dial: five numerals per four-hour sector, with the
      // overlapping boundary numbers retained. All hands remain continuous.
      for(n=1;n<=12;n++){
        var pos8=ring(n,d*.105),fs8=d*.10;
        html+='<div data-sector-numeral="'+n+'" class="hv-sector-numeral">'+midText(String(n),pos8[0],pos8[1],fs8,{color:rgb(col.ink),weight:450,w:fs8*2.1})+'</div>';
      }
    }
    if (style >= 3 && style!==8) {
      // Independent styles with a real vector dial, not just alternative preview images.
      var roman = ["XII","I","II","III","IV","V","VI","VII","VIII","IX","X","XI"];
      var ink3 = rgb(col.ink), mk = "";
      if (style === 3 || style === 6 || style === 7) {
        for (var j=0; j<60; j++) {
          var major=j%5===0, quarter=j%15===0;
          if (style===6 && !major) continue;
          var len = style===7 ? (major?.067:.022) : style===6 ? (quarter?.045:.018) : (major?.045:.018);
          var thick = style===7&&major?.016:major?.009:.0035;
          mk += '<rect x="'+(-thick/2)+'" y="-.46" width="'+thick+'" height="'+len+'" rx="'+thick/2+'" fill="'+ink3+'" opacity="'+(major?1:.46)+'" transform="rotate('+j*6+')"/>';
        }
        html += '<svg width="'+RW.n(d)+'" height="'+RW.n(d)+'" viewBox="-.5 -.5 1 1" style="position:absolute;left:0;top:0">'+mk+'</svg>';
      }
      if (style!==6) {
        for (n=1;n<=12;n++) {
          if (style===4 && n%3) continue;
          var fs3 = d*(style===4?.20:style===7?.105:style===5?.07:.075), pos=ring(n,d*(style===4?.17:.125));
          html += midText(style===5?roman[n%12]:String(n),pos[0],pos[1],fs3,{color:ink3,w:fs3*2.8,weight:style===7?750:style===4?500:550});
        }
      }
    }
    var handSpec = HANDS[style] || {hand:baseCol.ink,second:mix(baseCol.ink,baseCol.field,.22),hourW:style===7?.042:.022,minW:style===7?.032:.015,hourLen:.24,minLen:.37,secW:.004};
    if (o.tint >= 7) {
      handSpec = {hand:baseCol.ink,edge:style===2?baseCol.field:null,second:baseCol.ink,hourW:handSpec.hourW,minW:handSpec.minW,hourLen:handSpec.hourLen,minLen:handSpec.minLen,secW:handSpec.secW};
    }
    if(ch.hands||ch.seconds){
      var spec={};Object.keys(handSpec).forEach(function(k){spec[k]=handSpec[k];});handSpec=spec;
      if(ch.hands){handSpec.hand=ch.hands;handSpec.edge=null;}
      if(ch.seconds)handSpec.second=ch.seconds;
    }
    dial.innerHTML = html + '<div class="xf-hand-layer">' + handsHTML(d, handSpec, baseCol.ink, !!o.still) + '</div>';
    // Date is drawn by the shared per-face complication above the dial.
    var previousSector="";
    function updateSector(now){
      if(style!==8)return;
      var group=analogSector(now.getHours(),o.sector),key=group.join(",");
      if(key===previousSector)return;previousSector=key;
      var nodes=dial.querySelectorAll("[data-sector-numeral]");
      for(var i=0;i<nodes.length;i++)nodes[i].style.opacity=group.indexOf(+nodes[i].getAttribute("data-sector-numeral"))>=0?"1":"0";
    }
    setAnalog(dial, o.still || new Date());updateSector(o.still||new Date());
    return { update: function (now) { setAnalog(dial, o.still || now);updateSector(o.still||now); }, date: function () {} };
  };
  /** The STYLE tab's still thumbnail (AnalogStyleThumb): frozen at 10:09:30. */
  FD.analogThumb = function (root, w, h, style, tint) { FD.analog(root, w, h, style, { still: stillTime(), tint: tint,channels:analogChannels(),sector:P.get("analogSector","auto") }); };
  function stillTime() { var d = new Date(); d.setHours(10, 9, 30, 0); return d; }

  /* ---------- Flow: user-supplied vector numerals and local glass lighting ---------- */
  function flowTint() { var custom=P.get("flowHue",null);if(/^#[0-9a-f]{6}$/i.test(custom||""))return parse(custom);var i = P.tint("flow"); return RW.FlowArt.themeKey(i) ? i : i == null || !TINTS[i] ? null : i >= TWO_TONE_START ? TINTS[i] : TINTS[i][0]; }
  function flowOptions() { return RW.FlowArt.options({
    font:P.get("flowFont","sculpted"),material:P.get("flowMaterial","glass"), rim:P.get("flowRim",1.5),
    background:RW.FaceAppearance&&RW.FaceAppearance.get(P.inst)!=="auto"?(RW.FaceAppearance.dark(P.inst)?"dark":"ambient"):(RW.FaceAppearance&&RW.FaceAppearance.dark(P.inst)?"dark":P.get("flowBackground","ambient")),
    motion:P.get("flowMotion",true),illumination:P.get("flowIllumination",65)/100
  }); }
  var flowInstance=0;
  FD.flow = function (root, w, h, o) {
    o=o||{};
    var host=RW.el("div","hv-flow-art"), tint=flowTint(), opts=flowOptions(), id="instance-"+(++flowInstance), last="";
    if(o.tile || (o.still&&!o.preview) || RW.classic || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) opts.motion=false;
    host.style.width=px(w); host.style.height=px(h); root.appendChild(host);
    function draw(t,now) {
      var p=clockParts(o.still||now||new Date()), key=p[0]+":"+p[1];
      if(key!==last){last=key;host.innerHTML=RW.FlowArt.render(w,h,p[0],p[1],t,tint,id,opts);}
      
    }
    draw(o.still?0:Date.now()/1000,o.still);
    return {draw:draw,element:host,motion:opts.motion && opts.material==="glass",setLive:function(on){if(host.setAttribute)host.setAttribute("data-flow-live",on&&opts.motion?"1":"0");}};
  };

  /** Clock tiles at medium and large draw the whole face of their style (GridTiles ClockWidget). */
  var CLOCK_STYLE = { embossed: 0, ring: 1, numerals: 2, flow: "flow" };
  FD.isClockStyle = function (p) { return CLOCK_STYLE[p] != null; };
  FD.clockTile = function (c, root) {
    var st = CLOCK_STYLE[c.it.param], live = !c.thumbOnly, still = c.thumbOnly||(c.face&&(c.face.preview||c.face.thumb))?stillTime():null;
    if (st === "flow") { var fl = FD.flow(root, c.w, c.h, { tile:true, res: Math.min(2, window.devicePixelRatio || 1) * RW.S, still:still }); return { glass: false, on: false, tick: function (now) { if (live) fl.draw(Date.now() / 1000, now); } }; }
    var a = FD.analog(root, c.w, c.h, st, { tint: P.tint("numerals"), still:still });
    return { glass: false, on: false, tick: function (now) { if (live) a.update(now); if (now.getSeconds() === 0) a.date(now); } };
  };

  /* ================= the faces ================= */
  IMPL.analog = {
    build: function (f, el, W, H) { f.st.a = FD.analog(el, W, H, P.analogStyle(), { tint: P.tint("numerals"), channels:analogChannels(),sector:P.get("analogSector","auto"), still: (f.thumb||f.preview) ? stillTime() : null }); },
    tick: function (f, now) { f.st.a.update(now); },
    minute: function (f, now) { f.st.a.date(now); },
    live: function (f, on) { if (on) f.st.a.update(new Date()); }
  };

  function faceTone(c){
    if(!RW.FaceAppearance)return c;var mode=RW.FaceAppearance.get(P.inst),dark=RW.FaceAppearance.dark(P.inst);
    if(mode==="auto"&&!dark)return c;
    return [mix(c[0],dark?[10,16,24]:[248,248,248],.50),mix(c[1],dark?[250,250,250]:[14,20,26],.68)];
  }
  function validOption(value,choices,def){return choices.indexOf(value)>=0?value:def;}
  function clockLayout(){return validOption(P.get("digitalLayout","classic"),["classic","stacked","editorial"],"classic");}
  function digitalInfo(){return validOption(P.get("digitalInfo","none"),["none","date","weather","dateWeather","next"],"none");}
  function localizedDate(d,opts,fallback){try{return d.toLocaleDateString(document.documentElement.lang||undefined,opts);}catch(e){return fallback;}}
  function digitalInfoHTML(f,now){
    var mode=digitalInfo(),w=Home.weather,parts=[];
    if(mode==="date"||mode==="dateWeather")parts.push(RW.esc(localizedDate(now,{weekday:"short",month:"short",day:"numeric"},dayName3(now)+" "+now.getDate())));
    if(mode==="weather"||mode==="dateWeather")parts.push(w&&w.temp!=null?RW.weatherIcon(w.cond,w.isDay!==false,RW.n(Math.min(f.W,f.H)*.046))+" "+RW.esc(Math.round(w.temp)+"°"):RW.esc(RW.tr("Weather Unavailable")));
    if(mode==="next"){
      var ev=(Home.events||[]).filter(function(e){return +e.end>+now;}).sort(function(a,b){return +a.start-+b.start;})[0];
      parts.push(ev?RW.esc((ev.summary||ev.title||RW.tr("Next event"))+" · "+RW.shortTime(ev.start)):RW.esc(RW.tr("No upcoming events")));
    }
    return parts.map(function(p){return '<span>'+p+'</span>';}).join("");
  }
  IMPL.clock = {
    build: function (f, el, W, H) {
      var ti = P.tint("clock"); if (ti == null || !TINTS[ti]) ti = 5;
      var cc=faceTone(TINTS[ti]);el.style.background = rgb(cc[0]); f.st.ink = rgb(cc[1]);
      f.st.mode=clockLayout();f.st.box=RW.el("div","xf-abs hf-digital-face "+f.st.mode);el.appendChild(f.st.box);
      f.st.box.style.color=f.st.ink;f.st.box.style.setProperty("--hf-digital-unit",px(Math.min(W,H)/100));
      IMPL.clock.minute(f,new Date());
    },
    minute: function(f,now){
      var actual=now||new Date();now=RW.faceTime(f,actual);var box=f.st.box,p=clockParts(now),m=f.st.mode,info=digitalInfoHTML(f,actual);
      if(m==="classic")box.innerHTML=bigDigitsHTML(now,f.W,info?f.H*.80:f.H,{stacked:f.H>f.W,color:f.st.ink,y:info?f.H*.15:0,wf:.93,hf:.8})+(info?'<div class="hf-digital-info">'+info+'</div>':"");
      else box.innerHTML='<div class="hf-digital-info">'+info+'</div><div class="hf-digital-time num" aria-label="'+RW.esc(RW.clock(now))+'">'+(m==="stacked"?'<span>'+RW.esc(p[0])+'</span><span class="hf-digital-min"><i>:</i>'+RW.esc(p[1])+'</span>':'<span>'+RW.esc(p[0]+":"+p[1])+'</span>')+'</div>';
    },
    data:function(f){IMPL.clock.minute(f,new Date());},
    watches:function(id){return id.indexOf("weather.")===0||id.indexOf("calendar.")===0;}
  };

  IMPL.flow = {
    build: function (f, el, W, H) { f.st.fl = FD.flow(el, W, H, { res: f.res || null, still: (f.thumb||f.preview) ? stillTime() : null, preview:f.preview&&!f.thumb }); },
    // Background and refraction are static textures animated by CSS. No per-frame
    // JS timers, SVG path edits or blur; hidden faces pause automatically.
    live: function (f, on) {
      if(f.st.fl){f.st.fl.setLive(on&&!f.thumb);if(on)f.st.fl.draw(Date.now()/1000);}
    },
    minute: function (f) { if (!f.thumb) f.st.fl.draw(Date.now() / 1000); },
    stop: function (f) { if(f.st.fl)f.st.fl.setLive(false); }
  };

  /* ---------- Calendar (CalendarFace.swift) ---------- */
  var CAL_RED = [227, 51, 61];
  function calSuffix(d) { return RW.use24Hour() ? "" : d.getHours() < 12 ? "AM" : "PM"; }
  function calShort(d) { var h = d.getHours() % 12 || 12; return RW.use24Hour() ? RW.clock(d) : d.getMinutes() === 0 ? String(h) : h + ":" + RW.pad2(d.getMinutes()); }
  function calRange(a, b) { return calShort(a) + (calSuffix(a) !== calSuffix(b) ? calSuffix(a) : "") + "–" + calShort(b); }
  function eventsOn(day) {
    var a = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime(), b = new Date(day.getFullYear(),day.getMonth(),day.getDate()+1).getTime();
    return (Home.events || []).filter(function (e) { return e.start.getTime() < b && e.end.getTime() > a; });
  }
  // The month face uses real calendar dates and actual HA events, independently of preview clock time.
  RW.calendarMonth = function(day) {
    var y=day.getFullYear(),m=day.getMonth(),first=(new Date(y,m,1).getDay()-(RW.firstWeekday?RW.firstWeekday():0)+7)%7,n=new Date(y,m+1,0).getDate(),cells=[];
    for(var i=0;i<42;i++){var d=i-first+1;cells.push(d>0&&d<=n?d:null);}
    return cells;
  };
  RW.calendarGridDates = function(day) {
    var y=day.getFullYear(),m=day.getMonth(),first=(new Date(y,m,1).getDay()-(RW.firstWeekday?RW.firstWeekday():0)+7)%7,cells=[];
    for(var i=0;i<42;i++)cells.push(new Date(y,m,i-first+1));
    return cells;
  };
  IMPL.calendar = {
    build: function(f,el,W,H) {
      f.st.box=RW.el("div","hv-calendar-face"+(H>W?" portrait":"")); el.appendChild(f.st.box); IMPL.calendar.data(f);
      f.st.box.addEventListener("click",function(e){if(e.detail===0&&!f.preview&&!f.thumb)IMPL.calendar.tap(f,null,e.target);});
    },
    data: function(f) {
      var now=new Date(),ti=P.tint("calendar"),c=ti!=null&&TINTS[ti]?TINTS[ti]:[[233,240,234],[32,62,50]];
      c=faceTone(c);
      var box=f.st.box,clock=RW.clock(RW.faceTime(f,now)),today=now.getDate(),font=P.get("calendarWeight","regular"),weight=font==="bold"?760:460;
      var mode=validOption(P.get("calendarLayout","month"),["month","date"],"month"),head=validOption(P.get("calendarHeader","month"),["month","weekday","weekdayTime"],"month");
      RW.toggleClass(box,"hf-cal-date-only",mode==="date");RW.toggleClass(box,"hf-cal-serif",font==="serif");
      box.style.background=rgb(c[0]);box.style.color=rgb(c[1]);box.style.setProperty("--hv-cal-unit",px(Math.min(f.W,f.H)/100));box.style.setProperty("--hv-cal-weight",weight);
      box.style.setProperty("--hv-cal-paper",rgb(c[0]));box.style.setProperty("--hv-cal-ink",rgb(c[1]));
      f.st.day=now.toDateString();
      if(mode==="date"){
        var label=head==="month"?localizedDate(now,{month:"long"},RW.MONTHS[now.getMonth()]):localizedDate(now,{weekday:"long"},dayName3(now));
        box.innerHTML='<header><button type="button" data-cal-open="1">'+RW.esc(label)+'</button>'+(head==="weekdayTime"?'<span data-clock="1" class="num">'+RW.esc(clock)+'</span>':"")+'</header><button type="button" class="hf-cal-date-number num" data-cal-date="'+now.getTime()+'" aria-label="'+RW.esc(now.toDateString())+'">'+today+'</button>';
        return;
      }
      var cells=RW.calendarGridDates(now).map(function(d){
        var current=d.toDateString()===now.toDateString(),other=d.getMonth()!==now.getMonth(),marked=eventsOn(d).length;
        return '<button type="button" class="hv-cal-day'+(other?' adjacent':'')+(current?' today':'')+'" data-cal-date="'+d.getTime()+'" aria-label="'+RW.esc(d.toDateString())+(marked?', '+marked+' events':'')+'"'+(current?' aria-current="date"':'')+'><span>'+d.getDate()+'</span>'+(marked?'<i></i>':'')+'</button>';
      }).join("");
      box.innerHTML='<header><button type="button" data-cal-open="1">'+RW.esc(RW.MONTHS[now.getMonth()]+" "+now.getFullYear())+'</button><span data-clock="1" class="num">'+RW.esc(clock)+'</span></header><section class="hv-cal-month"><div class="hv-cal-big num" aria-hidden="true">'+today+'</div><div class="hv-cal-week">'+(RW.weekdayLetters?RW.weekdayLetters():["S","M","T","W","T","F","S"]).map(function(x){return '<span>'+x+'</span>';}).join("")+'</div><div class="hv-cal-grid">'+cells+'</div></section>';
    },
    minute: function(f,now){if(f.st.day!==now.toDateString())IMPL.calendar.data(f);},
    watches: function(id){return id.indexOf("calendar.")===0;},
    tap: function(f,q,target){
      var cell=target&&target.closest&&target.closest("[data-cal-date]");
      App.openScreen("calendar",null,{date:cell?+cell.getAttribute("data-cal-date"):Date.now()});
    }
  };

  /* ---------- Weather ---------- */
  function deg(v){return v==null?"--":Math.round(v)+"°";}
  // A glanceable weather face uses Home.weather's existing forecast cache.
  // The former scrolling surface remains selectable as Detailed forecast.
  function weatherMode(){return validOption(P.get("weatherLayout","station"),["station","hourly","daily","temperature","dashboard"],"station");}
  function weatherDegree(v){return v==null||!isFinite(+v)?"—":Math.round(+v)+"°";}
  function weatherPreviewData(now){
    return {temp:24,cond:"partlycloudy",isDay:true,high:27,low:19,humidity:48,place:RW.tr("Weather"),hours:[1,2,3,4].map(function(i){return {time:new Date(+now+i*3600000),temp:24+i%3,cond:i===4?"cloudy":"partlycloudy",day:true};}),days:[1,2,3,4].map(function(i){return {date:new Date(+now+i*86400000),high:27-i%3,low:19+i%2,cond:i===3?"cloudy":"sunny"};})};
  }
  function weatherSummary(f,el){
    var now=new Date(),w=Home.weather,mode=weatherMode(),sample=!!(f.thumb&&(!w||w.temp==null)),at={},id=Home.weatherEntity&&Home.weatherEntity(),sun=Home.states&&Home.states["sun.sun"],unit=Math.min(f.W,f.H);
    if(sample)w=weatherPreviewData(now);
    if(id&&Home.states&&Home.states[id])at=Home.states[id].attributes||{};
    var day=!w||w.isDay!==false,body=f.st.box;
    body.style.setProperty("--hf-wx-unit",px(unit/100));RW.toggleClass(body,"hf-wx-night",!day);RW.toggleClass(body,"hf-wx-temp-only",mode==="temperature");
    var time='<span class="hf-wx-time num" data-clock="1">'+RW.esc(RW.clock(RW.faceTime(f,now)))+'</span>';
    if(!w||w.temp==null){body.innerHTML='<header>'+RW.esc(RW.tr("Weather"))+time+'</header><div class="hf-wx-unavailable">'+RW.esc(RW.tr("Weather Unavailable"))+'</div>';return;}
    function cell(iconHtml,value,label,sub){return '<div class="hf-wx-reading"><span class="hf-wx-reading-icon">'+iconHtml+'</span><strong>'+RW.esc(value)+'</strong><small>'+RW.esc(label)+'</small>'+(sub?'<small>'+RW.esc(sub)+'</small>':"")+'</div>';}
    function sym(key){return icon(key,RW.n(unit*.062));}
    var stats="",sunAt=sun&&sun.attributes||{},wind=at.wind_speed,aqi=at.air_quality_index;
    if(aqi==null)Object.keys(Home.states||{}).some(function(k){var x=Home.states[k];if(k.indexOf("sensor.")===0&&x.attributes&&x.attributes.device_class==="aqi"&&isFinite(+x.state)){aqi=+x.state;return true;}return false;});
    if(mode==="station"){
      var sunset=sunAt[day?"next_setting":"next_rising"];
      stats=cell(sym(day?"sunset.fill":"sunrise.fill"),sunset?RW.shortTime(RW.date(sunset)):sample?"18:20":"—",RW.tr(day?"Sunset":"Sunrise"))+cell(sym("wind"),wind!=null&&isFinite(+wind)?Math.round(wind)+" "+(at.wind_speed_unit||""):sample?"12 km/h":"—",RW.tr("Wind"))+cell(sym("humidity.fill"),w.humidity!=null?Math.round(w.humidity)+"%":"—",RW.tr("Humidity"))+cell(sym("aqi.medium"),aqi!=null&&isFinite(+aqi)?String(Math.round(aqi)):sample?"42":"—",RW.tr("Air Quality"));
    }else if(mode==="hourly"||mode==="daily"){
      var list=(mode==="hourly"?(w.hours||[]).filter(function(x){return x.time&&+x.time>=+now;}):w.days||[]).slice(0,4);
      stats=list.map(function(x){var d=mode==="hourly"?x.time:x.date;if(!(d instanceof Date))d=RW.date(d);return cell(RW.weatherIcon(x.cond,mode==="daily"||x.day!==false,RW.n(unit*.063)),weatherDegree(mode==="hourly"?x.temp:x.high),mode==="hourly"?RW.hourLabel(d):localizedDate(d,{weekday:"short"},RW.DAYS[d.getDay()].slice(0,3)),mode==="daily"?weatherDegree(x.low):"");}).join("");
      if(!stats)stats='<div class="hf-wx-no-forecast">'+RW.esc(RW.tr("Forecast unavailable"))+'</div>';
    }
    body.innerHTML='<header><span>'+RW.weatherIcon(w.cond,day,RW.n(unit*.059))+' '+RW.esc(RW.condName(w.cond))+'<small>'+RW.esc(sample?RW.tr("Preview"):w.place||"")+'</small></span>'+time+'</header><div class="hf-wx-temperature num">'+weatherDegree(w.temp)+'</div><div class="hf-wx-range">'+(w.high!=null?RW.esc(RW.tr("High")+" "+weatherDegree(w.high)+" · "+RW.tr("Low")+" "+weatherDegree(w.low)):"")+'</div>'+(stats?'<div class="hf-wx-readings">'+stats+'</div>':"");
  }
  IMPL.weather={
    build:function(f,el){
      f.st.mode=weatherMode();
      if(f.st.mode==="dashboard"&&RW.mountWeatherFace){var layer=f.st.mount={};RW.mountWeatherFace(el,layer,!!(f.thumb||f.preview));return;}
      f.st.box=RW.el("div","hf-weather-face");el.appendChild(f.st.box);weatherSummary(f,el);
    },
    data:function(f){if(f.st.mount)f.st.mount.update("weather");else if(f.st.box)weatherSummary(f,f.el);},
    watches:function(id){return id.indexOf("weather.")===0||id==="sun.sun";},
    minute:function(f){IMPL.weather.data(f);},
    stop:function(f){if(f.st.mount)f.st.mount.closing=true;},
    tap:function(f){if(f.st.mode!=="dashboard")App.openScreen("weather",null);}
  };
  var uid = 0;

  /* ---------- Photos (PhotosFace.swift, PhotosWidgets.swift) ---------- */
  /** What the face shows: the sample home's art, or Home Assistant's image entities and cameras (through the add-on's picture proxy). */
  function photoSources(album, folder) {
    var own=RW.Photos, out=[];
    function entry(x,i){return {url:x.url,thumb:x.thumb||x.url,name:x.name||x.title||x.id,id:x.id||"own"+i,cover:true};}
    if(album==="all"||album==="local"){
      var photos=own?(album==="local"&&own.localNow?own.localNow():own.now?own.now():[]):[];
      out=photos.map(entry);if(album==="all"&&own&&own.localNow)out=out.concat(own.localNow().map(entry));
    }
    if(album==="artwork"&&RW.Wallpapers) ["gradient-3","environment-3","illustrative-4","gradient-1"].forEach(function(id){var v="pack:"+id+":light";out.push({id:id,name:RW.tr(RW.Wallpapers.name(v)),url:RW.Wallpapers.src(v,false),thumb:RW.Wallpapers.src(v,true),cover:true});});
    if(album==="ha"&&folder&&own&&own.faceFolderNow)out=own.faceFolderNow(folder.id).map(entry);
    if(album==="all"||album==="images")Object.keys(Home.states||{}).sort().forEach(function(k){
      var a=Home.states[k].attributes||{};if(k.indexOf("image.")===0&&a.entity_picture)out.push({url:RW.haImage(a.entity_picture),id:k,name:a.friendly_name||k,cover:true});
    });
    if(album==="all"||album==="cameras")(Home.cameras||[]).forEach(function(c){if(c.picture)out.push({url:RW.haImage(c.picture),id:c.id,name:c.name||c.id,cover:true,live:true});});   // a live picture: never segmented
    return out.filter(function(x,i){return x.url&&out.findIndex(function(y){return y.id===x.id;})===i;});
  }
  function photoList() {
    if(RW.params.photoart!=null)return [{art:+RW.params.photoart||0}];
    var album=P.album()||"all",out=photoSources(album,P.get("photoFolder",null)),pick=P.get("photoPick",null);
    if(pick)out=out.filter(function(x){return x.id===pick;});
    return out.length?out:[{prompt:true,id:"prompt"}];
  }
  RW.facePhotoSources=photoSources;
  function photoAlbums() {
    return [["all",RW.tr("All Pictures")],["local",RW.tr("Imported photos")],["images",RW.tr("Images")],["cameras",RW.tr("Cameras")],["ha",RW.tr("Media albums")],["artwork",RW.tr("Artwork")]];
  }
  function artURL(i) {
    var svg = RW.art(i).replace('width="100%" height="100%"', 'width="1366" height="1024"').replace(/ style="[^"]*"/, "");
    if (svg.indexOf("xmlns=") < 0) svg = svg.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ');
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }
  function photoHTML(ph) { return ph.prompt ? '<div class="phx-prompt"></div>' : ph.art != null ? RW.art(ph.art) : ""; }
  /** "Add Photo Here": a calm Deep Slate ground (the photo layer), and over the clock a large dark glass capsule with a plus (at least 88 pt tall, a wider hit area round
      it), under the clock; a tap opens Settings → Photos at its add choices (RW.Photos.prompt). Canvas points throughout. */
  function promptButton() {
    var W = RW.W, H = RW.H, up = H > W, bh = 96, fs = 32, cy = up ? H * 0.84 : H * 0.79;
    return '<div class="phx-phit" data-phprompt="1" style="left:0;width:100%;top:' + px(cy - bh / 2 - 40) + ';height:' + px(bh + 80 + 50) + '">' +
      '<span class="phx-pbtn" style="height:' + px(bh) + ';border-radius:' + px(bh / 2) + ';padding:0 ' + px(46) + ' 0 ' + px(22) + ';font-size:' + px(fs) + ';margin-top:' + px(40) + '">' +
      '<span class="phx-pplus" style="width:' + px(60) + ';height:' + px(60) + ';margin-right:' + px(18) + '">' + icon("plus", RW.n(34)) + window.RW.tr('</span><span class="phx-plab">Add Photo Here</span></span>') +
      '<span class="phx-psub" style="font-size:' + px(21) + ';margin-top:' + px(16) + window.RW.tr('">From this iPad, your phone or Home Assistant</span></div>');
  }
  /** The photo into its layer: the generated art (our own markup), then the picture through element.style (never markup). */
  function putPhoto(el, ph) {
    el.innerHTML = photoHTML(ph); el.style.backgroundImage = ph.url && !ph.cover ? RW.cssURL(ph.url) : "";
    if (ph.cover && ph.url) el.appendChild(RW.coverEl(ph.url));
  }
  /** The digits' frosted glass (PhotosFace: BlurredFill radius 28, brightness +0.12, saturation 1.15, then white at 30%, a pale rim):
      the photo itself seen through them. Baked once per photo and face size on a small canvas (an eighth of the size, box-blurred:
      ≈ 28 pt once drawn back up), cached like the wallpaper's glass, and shown inside the glyphs (background-clip: text) lined up
      with the photo behind. Classic and flat iPads, and the generated art, get translucent white digits with the same rim. */
  var FROST = {};
  function bakeFrost(url, W, H, cb) {
    var key = url + "|" + Math.round(W) + "x" + Math.round(H);
    if (FROST[key] != null) { cb(FROST[key]); return; }
    var img = new Image();
    img.onload = function () {
      var out = "";
      try {
        var cw = Math.max(16, Math.round(W / 8)), ch = Math.max(12, Math.round(H / 8)), c = document.createElement("canvas"); c.width = cw; c.height = ch;
        var x = c.getContext("2d"), k = Math.max(cw / img.width, ch / img.height), dw = img.width * k, dh = img.height * k;
        x.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
        var d = x.getImageData(0, 0, cw, ch), px0 = d.data, tmp = new Array(px0.length), i, j, n, ch2;
        // five box-blur passes (radius 2 cells, a cell 8 pt): a Gaussian of about native's blur 28 (measured against the simulator)
        for (var pass = 0; pass < 5; pass++) {
          for (j = 0; j < ch; j++) for (i = 0; i < cw; i++) for (ch2 = 0; ch2 < 3; ch2++) { var sx = 0; n = 0; for (var dx = -2; dx <= 2; dx++) { var ii = Math.max(0, Math.min(cw - 1, i + dx)); sx += px0[(j * cw + ii) * 4 + ch2] * (Math.abs(dx) === 2 ? 0.5 : 1); n += Math.abs(dx) === 2 ? 0.5 : 1; } tmp[(j * cw + i) * 4 + ch2] = sx / n; }
          for (j = 0; j < ch; j++) for (i = 0; i < cw; i++) for (ch2 = 0; ch2 < 3; ch2++) { var sy = 0; n = 0; for (var dy = -2; dy <= 2; dy++) { var jj = Math.max(0, Math.min(ch - 1, j + dy)); sy += tmp[(jj * cw + i) * 4 + ch2] * (Math.abs(dy) === 2 ? 0.5 : 1); n += Math.abs(dy) === 2 ? 0.5 : 1; } px0[(j * cw + i) * 4 + ch2] = sy / n; }
        }
        for (i = 0; i < px0.length; i += 4) {
          var r = px0[i] + 31, g = px0[i + 1] + 31, b = px0[i + 2] + 31, gr = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          r = gr + (r - gr) * 1.15; g = gr + (g - gr) * 1.15; b = gr + (b - gr) * 1.15;
          // 30% white over it; then 0.97 overall, fitted to native's simulator render of the same picture (mean error under 1%)
          px0[i] = Math.min(255, r * 0.7 + 76.5) * 0.97; px0[i + 1] = Math.min(255, g * 0.7 + 76.5) * 0.97; px0[i + 2] = Math.min(255, b * 0.7 + 76.5) * 0.97; px0[i + 3] = 255;
        }
        x.putImageData(d, 0, 0);
        out = c.toDataURL("image/jpeg", 0.9);
      } catch (e) { out = ""; }
      FROST[key] = out; cb(out);
    };
    img.onerror = function () { FROST[key] = ""; cb(""); };
    img.src = url;
  }
  /** The glyphs' fill. comp: the box is the narrowed digits' (full width before the scaleX), so the picture is that much wider. */
  function frostCSS(f, comp) {
    // the pale rim: a stroke on the regular face; the compressed one is a variable font whose glyphs overlap their own contours,
    // so a stroke draws seams inside them (a star in the "2"): a soft edge and native's shadow (black 16%, radius 1.5) instead
    // (a text-shadow would draw over the clipped picture inside the glyph and darken it 16%: a drop-shadow filter stays outside)
    var rim = comp && CS() === 1 ? ";-webkit-filter:drop-shadow(0 0 " + px(1.5) + " rgba(0,0,0,.16));filter:drop-shadow(0 0 " + px(1.5) + " rgba(0,0,0,.16))" : ";-webkit-text-stroke:" + px(1.2) + " rgba(255,255,255,.45)";
    var html = document.documentElement, plain = RW.classic || html.classList.contains("flat") || !f.st.frost;
    // where the glass isn't drawn (classic and flat iPads, a photo that can't be sampled): solid white with a soft shadow, which
    // reads on a light photo too (white at 55% all but vanished on the ios5 rig); no filter, which old iPads pay for every frame
    if (plain) return ";color:rgba(255,255,255,.94);text-shadow:0 " + px(2) + " " + px(16) + " rgba(0,0,0,.42),0 0 " + px(2) + " rgba(0,0,0,.18)";
    return ";background-image:" + RW.cssURL(f.st.frost).replace(/"/g, "'") + ";background-size:" + px(comp ? f.W / CS() : f.W) + " " + px(f.H) + ";background-repeat:no-repeat" +
      ";-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent" + rim;
  }
  /** DigitRim (FaceView.swift): the digits in white 50% minus the same digits moved (+2, +2.5) pt, a thin bright edge along each
      glyph's upper left, drawn as an SVG copy of the text masked by its own offset copy, laid exactly over the frosted digits
      (same face, stretch, size, tabular figures, baseline). Modern glass only; classic and flat iPads keep the stroke. */
  var RIMN = 0;
  function addRims(root) {
    if (RW.classic || document.documentElement.classList.contains("flat") || CS() !== 1) return;
    var els = root.querySelectorAll(".xf-frost[data-comp]");
    for (var i = 0; i < els.length; i++) {
      var e = els[i], stl = e.style, fs = parseFloat(stl.fontSize), w = parseFloat(stl.width), h = parseFloat(stl.height), t = e.textContent, id = "xfrim" + (++RIMN);
      if (!fs || !w) continue;
      var font = "font-family:" + CFONT + ";font-weight:500;font-stretch:" + STRETCH + ";font-size:" + fs.toFixed(2) + "px;font-variant-numeric:tabular-nums;-webkit-font-feature-settings:'tnum' 1,'calt' 0;font-feature-settings:'tnum' 1,'calt' 0;font-variant-ligatures:no-contextual";
      var y = (CASC * fs).toFixed(2), x = (w / 2).toFixed(2), dx = RW.n(2).toFixed(2), dy = RW.n(2.5).toFixed(2);
      var svg = '<svg class="xf-rim" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '" style="position:absolute;left:' + stl.left + ";top:" + stl.top + ';overflow:visible;pointer-events:none">' +
        '<defs><mask id="' + id + '" maskUnits="userSpaceOnUse" x="-50" y="-50" width="' + (w + 100).toFixed(0) + '" height="' + (h + 100).toFixed(0) + '"><rect x="-50" y="-50" width="' + (w + 100).toFixed(0) + '" height="' + (h + 100).toFixed(0) + '" fill="#fff"/>' +
        '<text x="' + x + '" y="' + y + '" text-anchor="middle" fill="#000" transform="translate(' + dx + "," + dy + ')" style="' + font + '">' + RW.esc(t) + "</text></mask></defs>" +
        '<text x="' + x + '" y="' + y + '" text-anchor="middle" fill="rgba(255,255,255,.5)" mask="url(#' + id + ')" style="' + font + '">' + RW.esc(t) + "</text></svg>";
      e.insertAdjacentHTML("afterend", svg);
    }
  }
  /** Each frosted element's picture starts where the face's does: offset by the element's own place on the face. */
  function alignFrost(f, root) {
    if (!f.st.frost) return;
    var els = root.querySelectorAll(".xf-frost");
    for (var i = 0; i < els.length; i++) {
      var e = els[i], x = 0, y = 0, n = e;
      while (n && n !== f.el) { x += n.offsetLeft || 0; y += n.offsetTop || 0; n = n.offsetParent; }
      e.style.backgroundPosition = (e.getAttribute("data-comp") && CS() !== 1 ? "0px " : (-x).toFixed(1) + "px ") + (-y).toFixed(1) + "px";
    }
  }
  function condGlyph(cond, day) { return ({ sunny: "sun.max.fill", "clear-night": "moon.fill", partlycloudy: day ? "cloud.sun.fill" : "moon.stars.fill", rainy: "drop.fill", pouring: "drop.fill", snowy: "snowflake", "snowy-rainy": "snowflake", windy: "wind", "windy-variant": "wind", fog: "wind" })[cond] || "cloud.sun.fill"; }
  /* ---------- where the clock goes beside a person (Apple's Lock Screen depth rule) ----------
     The person's mask is sampled once per photo and face size on a grid an eighth of the canvas (cover-cropped as the photo is),
     then each candidate place for the clock is scored by how much of its digit boxes the person covers. Depth (the person in
     front of the digits) is used whenever there is a person, as native does; the clock takes the place near native's (a little up,
     then sideways within the face) where the person hides least of it, and only a clock hidden over 75% goes in front. */
  var MGRID = {}, MGRID_MAX = 10, DEPTH_HIDDEN = 0.75;   // bounded (RC1 audit "rotation memory": 90 distinct URLs kept 90 grids / 1.4M cells): oldest evicted, revoked URLs dropped
  function maskGrid(url, img, W, H) {
    var key = url + "|" + Math.round(W) + "x" + Math.round(H);
    if (MGRID[key] !== undefined) { var hit = MGRID[key]; delete MGRID[key]; MGRID[key] = hit; return hit; }   // touch: LRU
    var g = null;
    try {
      var gw = Math.max(8, Math.round(W / 8)), gh = Math.max(8, Math.round(H / 8)), c = document.createElement("canvas"); c.width = gw; c.height = gh;
      var x = c.getContext("2d"), k = Math.max(gw / img.width, gh / img.height), dw = img.width * k, dh = img.height * k;
      x.drawImage(img, (gw - dw) / 2, (gh - dh) / 2, dw, dh);
      var d = x.getImageData(0, 0, gw, gh).data, a = [];
      for (var i = 3; i < d.length; i += 4) a.push(d[i] > 127 ? 1 : 0);
      g = { w: gw, h: gh, sx: gw / W, sy: gh / H, a: a };
    } catch (e) { g = null; }
    MGRID[key] = g;
    var ks = Object.keys(MGRID);   // insertion order: the oldest grids go first when the cap is reached
    while (ks.length > MGRID_MAX) { delete MGRID[ks.shift()]; ks = Object.keys(MGRID); }
    return g;
  }
  function maskGridForget(url) { var pre = String(url) + "|"; for (var k2 in MGRID) if (k2.indexOf(pre) === 0) delete MGRID[k2]; }   // a revoked mask URL takes its grids with it
  try { RW.maskGridForget = maskGridForget; } catch (e) {}   // homeview-depth.js revokes a mask: its grids are dropped with it (absent when this slice runs standalone)
  /** Covered fraction of a box (canvas pts) and its area in grid cells. */
  function covered(g, b) {
    var x0 = Math.max(0, Math.floor(b.x * g.sx)), x1 = Math.min(g.w - 1, Math.ceil((b.x + b.w) * g.sx) - 1), y0 = Math.max(0, Math.floor(b.y * g.sy)), y1 = Math.min(g.h - 1, Math.ceil((b.y + b.h) * g.sy) - 1);
    var n = 0, on = 0;
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) { n++; on += g.a[y * g.w + x]; }
    return { f: n ? on / n : 0, n: n, on: on };
  }
  function score(g, boxes) {
    var n = 0, on = 0, worst = 0;
    boxes.forEach(function (b) { var c = covered(g, b); n += c.n; on += c.on; worst = Math.max(worst, c.f); });
    return { total: n ? on / n : 0, worst: worst };
  }
  /** One row of slots (digit, digit, colon…) from x, each its glyph's cap box. */
  function slotBoxes(text, x, top, fs, digitW, colonW) {
    var out = [];
    for (var i = 0; i < text.length; i++) { var w = text.charAt(i) === ":" ? colonW : digitW; out.push({ x: x, y: top, w: w, h: CAP * fs }); x += w; }
    return out;
  }
  /** The clock's place for this photo: { cx, top, fs } sideways, { dx } upright / small, and depth (person in front or not). */
  function clockPlace(f, p) {
    var W = f.W, H = f.H, g = f.st.mgrid, large = P.clockLarge(), text = p[0] + ":" + p[1], pat = p[0].length === 1 ? "8:88" : "88:88";
    var free = { cx: W * 0.5, top: H * 0.04, dx: 0, depth: false };
    if (large && H <= W) free.fs = Math.min(H * 0.56 / CAP, W * 0.94 / compW(pat));
    if (!g || f.thumb) return free;
    var tries = [];
    if (large && H <= W) {
      var fs = Math.min(H * 0.56 / CAP, W * 0.81 / compW(pat)), w = compW(pat) * fs, dW = compW("8") * fs, cW = compW(":") * fs;
      [0.46, 0.5, 0.42, 0.54, 0.38, 0.58, 0.34, 0.62, 0.3, 0.66].forEach(function (cxf) {
        [0.04, 0.025].forEach(function (tf) {
          var cx = Math.max(w / 2 + W * 0.02, Math.min(W - w / 2 - W * 0.02, W * cxf));
          tries.push({ cx: cx, top: H * tf, fs: fs, dx: 0, boxes: slotBoxes(text, cx - w / 2, H * tf, fs, dW, cW) });
        });
      });
    } else if (large) {
      // upright: hour over minute (BigDigits stacked), the pair moved sideways together
      var rowH = H * 0.44 * 1.05, gap = H * 0.015, cys = [H / 2 - (rowH + gap) / 2, H / 2 + (rowH + gap) / 2];
      [0, -0.06, 0.06, -0.12, 0.12, -0.18, 0.18].forEach(function (dxf) {
        var dx = W * dxf, boxes = [], fit = true;
        [p[0], p[1]].forEach(function (t, i) {
          var fs2 = Math.min(W * 0.9 / compW(t.length === 1 ? "8" : "88"), H * 0.44 / CAP), dW2 = compW("8") * fs2, rw = dW2 * t.length, x0 = W / 2 + dx - rw / 2;
          if (x0 < W * 0.02 || x0 + rw > W * 0.98) fit = false;
          boxes = boxes.concat(slotBoxes(t, x0, cys[i] - CAP * fs2 / 2, fs2, dW2, dW2));
        });
        if (fit || dxf === 0) tries.push({ dx: dx, boxes: boxes });
      });
    } else {
      // the small clock, rounded bold at the top: moved sideways
      var m = RW.tw(pat, 100, 700) / 100, fs3 = Math.min(H * 0.245 / CAP, W * 0.62 / m), ws = RW.tw(text, fs3, 700);
      [0, -0.08, 0.08, -0.16, 0.16, -0.24, 0.24].forEach(function (dxf) {
        var dx = W * dxf, x = W / 2 + dx - ws / 2, boxes = [];
        if (x < W * 0.03 || x + ws > W * 0.97) return;
        for (var i = 0; i < text.length; i++) { var cw = RW.tw(text.charAt(i), fs3, 700); boxes.push({ x: x, y: H * 0.05, w: cw, h: CAP * fs3 }); x += cw; }
        tries.push({ dx: dx, boxes: boxes });
      });
    }
    // native (PhotosFace): with a subject the digits always sit behind it, at 0.46 W (0.81 W wide) sideways. The search keeps the
    // place where the person hides least of them (native's own place first, kept unless another hides clearly less); the one
    // safety valve: hidden over 75% even there, the digits go in front.
    var best = null, bi = -1, i, sc;
    if (f.st.depthPolicy) {
      // Depth Effect (a subject this device found in the photo): the clock goes behind the subject where it overlaps the
      // digits a little (the effect shows, the time stays readable), never a whole digit, and native's own place first among
      // equals. A subject that reaches none of the clock's places gives no effect: the photo shows normally.
      var LEAST = 0.04, NICE = 0.08, MOST = 0.6, WORST = 0.85, pick = null, pickD = 1e9, reaches = false;
      for (i = 0; i < tries.length; i++) {
        sc = score(g, tries[i].boxes); tries[i].cover = sc;
        if (sc.total >= LEAST) reaches = true;
        if (sc.worst > WORST || sc.total > MOST) continue;   // a whole digit, or most of the time: not readable there
        // the smallest overlap that still shows the effect (under NICE it counts double), native's own place first among equals
        var d = (sc.total < NICE ? (NICE - sc.total) * 2 : sc.total) + i * 0.01;
        if (d < pickD) { pickD = d; pick = tries[i]; }
      }
      if (pick && pick.cover.total >= LEAST) { pick.depth = true; return pick; }
      free.best = tries.length ? tries[0].cover : null; free.why = reaches ? "cover" : "far";
      return free;
    }
    for (i = 0; i < tries.length; i++) {
      sc = score(g, tries[i].boxes);
      if (!best || sc.total < best.total - 0.03) { best = sc; bi = i; }
    }
    if (bi >= 0 && best.total <= DEPTH_HIDDEN) { var t = tries[bi]; t.depth = true; t.cover = best; return t; }
    free.best = best;
    return free;
  }
  RW.photoClockPlace = clockPlace;
  /** Screenshots against native: ?clocktime=12:04 holds the Photos clock at that time; ?photoart=N shows the generated art N
      (native's own fallback picture), so both draw the same frame. */
  function clockNow() { var t = /^(\d\d?):(\d\d)$/.exec(RW.params.clocktime || ""), d = new Date(); if (t) d.setHours(+t[1], +t[2], 0, 0); return d; }
  /* Screenshots: ?photo=N shows the N-th photo of the list on the Photos face (not saved). */
  RW.harnessHooks = RW.harnessHooks || [];
  RW.harnessHooks.push({ when: function (q) { return q.photo != null; }, run: function (q) {
    RW.photoFaceIndex = +q.photo || 0;
    var go = function () { var f = App.faceObjs && App.faceObjs.photos; if (!f || !f.st || !f.st.list) { setTimeout(go, 300); return; } f.st.i = RW.photoFaceIndex % f.st.list.length; IMPL.photos.show(f, false); };
    setTimeout(go, 400);
  } });
  var depthHooks = {};   // face id -> the open customiser's redraw (f.st is rebuilt with the face, so it lives here)
  /** What the customiser says about Depth Effect for the photo it shows. */
  function depthStatusText(st, on, rotation) {
    var D = RW.Depth, scope = rotation ? RW.tr("Applies to every photo in the rotation") + " " : "";
    if (D && D.supported()) return RW.tr("This device can't run Depth Effect");
    if (!st) return on ? scope.trim() : RW.tr("Off");
    if (st.state === "processing") return scope + RW.tr("Looking for the subject…");
    if (st.state === "ready") return scope + RW.tr("Depth Effect on: the subject stands in front of the clock");
    var why = { nosubject: "No clear subject found in this photo", lowconfidence: "No clear subject found in this photo", far: "The subject isn't near the clock, so the photo shows normally", cover: "The subject would cover the whole time, so the clock stays in front",
      runtime: "This device can't run Depth Effect", model: "This device can't run Depth Effect", nowasm: "This device can't run Depth Effect", noworker: "This device can't run Depth Effect" };
    return scope + RW.tr(why[st.reason] || "The photo couldn't be processed");
  }
  IMPL.photos = {
    build: function (f, el, W, H) {
      f.st.list = photoList(); f.st.i = (RW.photoFaceIndex || 0) % f.st.list.length; f.st.mins = 0;
      if (RW.Photos && RW.Photos.on && !f.thumb) f.st.off = RW.Photos.on(function () { P.inst=f.id; IMPL.photos.data(f); });
      var folder=P.get("photoFolder",null),state=f.st;
      if(!f.thumb&&P.album()==="ha"&&folder&&RW.Photos&&RW.Photos.faceFolder){
        RW.Photos.faceFolder(folder.id,folder.title).then(function(){if(f.st===state){P.inst=f.id;IMPL.photos.data(f);}});
      }
      f.st.a = RW.el("div", "xf-photo"); f.st.b = RW.el("div", "xf-photo"); el.appendChild(f.st.a); el.appendChild(f.st.b); f.st.b.style.opacity = 0;
      f.st.b.style.pointerEvents = "none";   // the layer that fades in on top never takes a touch (the prompt's press shows on a)
      // photo, then the frosted digits, then the person cut out of the same photo (the clock sits behind them), then the widgets
      f.st.dg = RW.el("div", "xf-abs"); f.st.cut = RW.el("div", "xf-abs xf-cutl"); f.st.wg = RW.el("div", "xf-abs xf-pw");
      el.appendChild(f.st.dg); el.appendChild(f.st.cut); el.appendChild(f.st.wg);
      // "Add Photo Here" sits over the clock, so the digits never cover it (upright they reach the bottom)
      f.st.pr = RW.el("div", "xf-abs phx-play"); el.appendChild(f.st.pr);
      IMPL.photos.show(f, false);
    },
    show: function (f, fade) {
      var ph = f.st.list[f.st.i], top = fade ? f.st.b : f.st.a;
      IMPL.photos.cutout(f, ph, fade);
      putPhoto(top, f.thumb && ph.thumb ? {url:ph.thumb,cover:ph.cover,art:ph.art,prompt:ph.prompt}:ph);
      if (f.st.pr) f.st.pr.innerHTML = ph && ph.prompt ? promptButton() : "";
      f.st.frost = null;
      // the frost is baked from the picture itself; the generated art (native's fallback picture) too, from its SVG
      var src = ph.url || (ph.art != null && !RW.classic ? artURL(ph.art) : null);
      var state=f.st;
      if (src&&!f.thumb) bakeFrost(src, f.W, f.H, function (u) { if (f.st===state&&f.st.list[f.st.i] === ph) { var prev=P.inst;P.inst=f.id;f.st.frost = u || null; IMPL.photos.digits(f); IMPL.photos.widgets(f);P.inst=prev; } });
      if (fade) {
        RW.tween(1.2, "inout", function (q) { f.st.b.style.opacity = q; }, function () { putPhoto(f.st.a, ph); f.st.b.style.opacity = 0; });
      }
      IMPL.photos.digits(f); IMPL.photos.widgets(f);
    },
    /** The subject in front of the clock (PhotosFace SubjectCutout): the same photo, cover-cropped exactly as the one behind,
        masked by a mask of the photo's own shape, with native's soft white glow (45% white, sigma 14.4 pt) where filters
        are cheap. Two sources: the shipped sample set (img/demo/family-N-mask.png: alpha = the person) and, when Depth
        Effect is on for the photo, a subject this device found (js/homeview-depth.js, U²-Netp on WebAssembly). The mask is
        loaded before the layer is shown, so a photo is never drawn unmasked over the clock; the old cutout fades out with
        its photo (0.6 s) and the new one in once ready (0.6 s). A mask that arrives after the face moved on is dropped
        (it stays cached). */
    cutout: function (f, ph, fade) {
      P.inst = f.id;
      var cut = f.st.cut, m = ph && ph.url && !ph.noMask ? /^(.*\/family-\d+)\.jpg$/.exec(ph.url) : null, mask = m ? m[1] + "-mask.png" : null;
      f.st.subject = false; f.st.mgrid = null; f.st.depth = false; f.st.depthPolicy = false; f.st.depthStatus = null;
      var old = cut.firstChild;
      if (old) { if (fade && !RW.classic) RW.tween(0.6, "inout", function (q) { old.style.opacity = 1 - q; }, function () { if (old.parentNode) old.parentNode.removeChild(old); }); else cut.removeChild(old); }
      f.st.cutToken = null;   // a mask still loading for the photo before is dropped (it would land over the next one)
      if (f.thumb) return;
      var token = f.st.cutToken = {};
      if (mask) {
        var img = new Image();
        img.onload = function () { if (f.st.cutToken !== token || !cut.parentNode) return; IMPL.photos.mountCut(f, ph, mask, img, null, token); };
        img.src = mask;
        return;
      }
      // Depth Effect: the photo shows normally at once; the subject comes in front of the clock once it is found
      var D = RW.Depth;
      if (!D || !ph || !ph.url || ph.live || ph.art != null || !IMPL.photos.depthWanted(ph)) return;
      f.st.depthPolicy = true; f.st.depthStatus = { state: "processing" }; IMPL.photos.status(f);
      D.request(ph, function (r) {
        if (f.st.cutToken !== token || !cut.parentNode) return;
        if (!r || !r.ok) { f.st.depthStatus = { state: "none", reason: (r && r.reason) || "error" }; IMPL.photos.digits(f); IMPL.photos.status(f); return; }
        var mi = new Image();
        mi.onload = function () { if (f.st.cutToken !== token || !cut.parentNode) return; IMPL.photos.mountCut(f, ph, r.url, mi, r.stats, token); };
        mi.onerror = function () { if (f.st.cutToken !== token) return; f.st.depthStatus = { state: "none", reason: "encode" }; IMPL.photos.status(f); };
        mi.src = r.url;
      });
    },
    /** Whether Depth Effect is on for this photo: its own choice, else the rotation's (off until chosen). */
    depthWanted: function (ph) {
      if (!ph || !ph.id) return false;
      var own = P.get("photoDepth." + ph.id, null);
      return own == null ? !!P.get("photoDepth", false) : !!own;
    },
    /** The cut layer over the clock for a mask: measured for the clock's place (digits), then faded in. */
    mountCut: function (f, ph, mask, img, stats, token) {
      if (token && f.st.cutToken !== token) return;
      // the subject's mask, measured once per photo and face size: where the clock may go behind them (digits() decides)
      f.st.mgrid = maskGrid(mask, img, f.W, f.H); f.st.subject = !!f.st.mgrid;
      var glow = !RW.classic && !document.documentElement.classList.contains("flat"), ms = RW.cssURL(mask);
      var layer = RW.el("div", "xf-cut" + (glow ? " glow" : "")), ci = RW.el("div", "xf-cutimg");
      ci.style.backgroundImage = RW.cssURL(ph.url); ci.style.webkitMaskImage = ms; ci.style.maskImage = ms; layer.appendChild(ci);
      layer.style.opacity = 0; f.st.cut.appendChild(layer);
      IMPL.photos.digits(f);   // places the clock behind the subject where it covers little of it, or in front (f.st.depth)
      if (stats) { f.st.depthStatus = { state: f.st.depth ? "ready" : "none", reason: f.st.depth ? null : ((f.st.place && f.st.place.why) || "cover"), stats: stats }; IMPL.photos.status(f); }
      if (RW.classic) { layer.style.opacity = 1; return; }
      RW.tween(0.6, "inout", function (q) { layer.style.opacity = q; });
    },
    /** Tells the customiser (when open) that the Depth Effect's state for this photo changed. */
    status: function (f) { var fn = f && depthHooks[f.id]; if (fn) { try { fn(); } catch (e) {} } },
    /** The customiser (when open for this face) redraws its status line when the Depth Effect's state changes. */
    watchDepth: function (f, fn) { if (f) depthHooks[f.id] = fn || null; },
    /** Large: one row, cap 56% H, top 4%; centred on a free photo, at 0.46 W (max 0.81 W) beside a photo's subject, as native;
        upright hour over minute. Small: rounded bold, cap 24.5% H at the top. */
    digits: function (f) { P.inst=f.id;
      var W = f.W, H = f.H, now = (f.thumb||f.preview) ? stillTime() : clockNow(), p = clockParts(now), css = frostCSS(f, true);
      var pl = clockPlace(f, p);
      if (P.clockLarge()) {
        if (H > W) f.st.dg.innerHTML = bigDigitsHTML(now, W, H, { stacked: true, wf: 0.9, css: css, cls: "xf-frost", x: pl.dx });
        else {
          var s = p[0] + ":" + p[1];
          f.st.dg.innerHTML = capText(s, pl.cx, pl.top, pl.fs, { weight: 500, cls: "num xf-big xf-frost", w: W / CS(), css: css + compCSS(), asc: CS() === 1 ? CASC : null });
        }
        var de = f.st.dg.querySelectorAll(".xf-frost"); for (var i = 0; i < de.length; i++) de[i].setAttribute("data-comp", "1");
      } else {
        var t = p[0] + ":" + p[1], m = RW.tw(p[0].length === 1 ? "8:88" : "88:88", 100, 700) / 100, fs2 = Math.min(H * 0.245 / CAP, W * 0.62 / m);
        f.st.dg.innerHTML = capText(t, W / 2 + pl.dx, H * 0.05, fs2, { weight: 700, cls: "num xf-round xf-frost", w: W, css: frostCSS(f, false) });
      }
      alignFrost(f, f.st.dg);
      if (f.st.frost && P.clockLarge()) addRims(f.st.dg);
      // the person in front of the clock only where they cover little of it (Apple's Lock Screen); else the digits in front
      f.st.depth = pl.depth; f.st.place = pl;
      if (f.st.cut) f.st.cut.style.display = pl.depth ? "" : "none";
    },
    /** The widgets chosen in the editor, in the corner opposite the clock (bottom left), or upright under a large clock one row between
        the hour and the minute. The temperature in the digits' glass, the captions plain white with the clock's soft shadow. */
    widgets: function (f) { P.inst=f.id;
      var W = f.W, H = f.H, list = P.photoWidgets(), now = new Date(), cap = H * 0.026 / 0.705, html = [], w = Home.weather;
      // upright the photo is narrow and its people fill the middle: two widgets at most, in the bottom-left corner (left of the
      // stacked clock), never a row across the picture
      if (H > W) list = list.slice(0, 2);
      if (!list.length) { f.st.wg.innerHTML = ""; return; }
      var lights = Home.accessories.filter(function (a) { return a.kind === "light" && a.isOn; }).length, nx = Home.upcoming()[0];
      var inline = false;
      list.forEach(function (k) {
        if (k === "temperature") { if (w && w.temp != null) html.push(inline ? '<span>' + icon(condGlyph(w.cond, w.isDay !== false), RW.n(cap)) + " " + deg(w.temp) + '</span>' : '<div style="font-size:' + px(H * 0.07 / 0.705) + ';font-weight:600;line-height:1.1"><span class="xf-ic" style="font-size:' + px(H * 0.046) + '">' + icon(condGlyph(w.cond, w.isDay !== false), RW.n(H * 0.05)) + '</span> <span class="num xf-frost" style="' + frostCSS(f, false).slice(1) + '">' + deg(w.temp) + '</span></div>'); }
        if (k === "date") html.push('<div>' + RW.DAYS[now.getDay()] + " " + now.getDate() + '</div>');
        if (k === "upNext") html.push('<div class="ell">' + (nx ? (nx.allDay ? window.RW.tr("Today") : RW.shortTime(nx.start)) + '&nbsp; <span style="font-weight:500;opacity:.85">' + (inline ? "" : RW.esc(nx.title)) + '</span>' : window.RW.tr("No More Events")) + '</div>');
        if (k === "home") html.push('<div>' + icon(lights ? "lightbulb.fill" : "lightbulb", RW.n(cap)) + " " + (lights === 0 ? window.RW.tr("Lights Off") : lights === 1 ? "1 Light On" : lights + window.RW.tr(" Lights On")) + '</div>');
      });
      if (inline) {
        f.st.wg.innerHTML = '<div class="xf-t xf-cap" style="left:0;width:' + px(W) + ';top:' + px(H / 2 - cap * LH / 2) + ';font-size:' + px(cap) + ';line-height:' + px(cap * LH) + '">' + html.map(function (x) { return x.replace(/^<div[^>]*>|<\/div>$/g, ""); }).join('<span style="display:inline-block;width:' + px(H * 0.022) + '"></span>') + '</div>';
        return;
      }
      f.st.wg.innerHTML = '<div class="xf-col xf-cap" style="left:' + px(W * 0.055) + ';bottom:' + px(H * 0.06) + ';max-width:' + px(Math.min(W * 0.36, H * 0.42)) + ';font-size:' + px(cap) + '">' + html.join('<div style="height:' + px(H * 0.012) + '"></div>') + '</div>';
      alignFrost(f, f.st.wg);
    },
    minute: function (f) {
      if (f.thumb) return;
      P.inst=f.id;IMPL.photos.digits(f); IMPL.photos.widgets(f);
      if(f.live&&P.album()==="ha"&&RW.Photos&&RW.Photos.faceFolder){var folder=P.get("photoFolder",null),state=f.st;if(folder&&Date.now()-(state.mediaRefresh||0)>600000){state.mediaRefresh=Date.now();RW.Photos.faceFolder(folder.id,folder.title).then(function(){if(f.st===state){P.inst=f.id;IMPL.photos.data(f);}});}}
      if (f.live && !f.preview && ++f.st.mins >= 5 && f.st.list.length > 1) { f.st.mins = 0; f.st.i = (f.st.i + 1) % f.st.list.length; RW.photoFaceIndex = f.st.i; IMPL.photos.show(f, true); }
    },
    data: function (f, id) {
      if (!id) { P.inst=f.id; var l = photoList(); if (JSON.stringify(l) !== JSON.stringify(f.st.list)) { f.st.list = l; f.st.i = 0; IMPL.photos.show(f, false); } }
      IMPL.photos.widgets(f);
    },
    watches: function (id) { return id.indexOf("light.") === 0 || id.indexOf("weather.") === 0; },
    /** "Add Photo Here" (a real home without photos): Settings → Photos at its add choices. By where the finger landed (q, in
        canvas points from the window's corner, as App.pt makes it), with 30 pt of slack round the button: the photo layer that
        fades in on top could take the touch, so the touch's target can't be trusted to be the button. */
    tap: function (f, q) {
      var ph = f.st.list && f.st.list[f.st.i];
      if (f.thumb || !ph || !ph.prompt || !RW.Photos || !RW.Photos.prompt || !q) return;
      var s = RW.S || 1, b = f.el.querySelector("[data-phprompt] .phx-pbtn"), r = b ? b.getBoundingClientRect() : null, m = 30 * s;
      if (!r || q.x * s < r.left - m || q.x * s > r.right + m || q.y * s < r.top - m || q.y * s > r.bottom + m) return;
      // the card grows out of the button: its rectangle in canvas points, from the stage's corner
      var stg = document.getElementById("stage"), o = stg ? stg.getBoundingClientRect() : { left: 0, top: 0 };
      RW.Photos.prompt({ x: (r.left - o.left) / s, y: (r.top - o.top) / s, w: r.width / s, h: r.height / s });
    },
    stop: function (f) { if (f.st.off) { f.st.off(); f.st.off = null; } }
  };

  /* ---------- Home Camera (HomeCameraFace.swift): the feeds full-bleed, hairline gutters, no labels ---------- */
  IMPL.homeCamera = {
    build: function (f, el, W, H) { el.style.background = "#000"; f.st.box = RW.el("div", "xf-abs"); el.appendChild(f.st.box); IMPL.homeCamera.data(f); },
    data: function (f) {
      P.inst = f.id;
      var hidden = P.get("hiddenCameras", []);
      var selected=P.get("cameraLimit",9),limit=[1,4,9].indexOf(selected)>=0?selected:9;
      var cams = (Home.cameras || []).filter(function (c) { return hidden.indexOf(c.id) < 0; }).slice(0, Math.min(limit,RW.load("household.liveGrid", false) ? 4 : 9)), n = cams.length, W = f.W, H = f.H, portrait = H > W, key = cams.map(function (c) { return c.id; }).join(",");
      if (f.st.key === key && f.st.drawn) return;
      f.st.key = key; f.st.drawn = true; f.st.tiles = []; f.st.rects = [];
      if (!n) {
        f.st.box.innerHTML = '<div class="xf-empty" style="top:' + px(H / 2 - 110) + ';width:' + px(W) + '"><div style="display:inline-block;vertical-align:top">' + icon("video.slash.fill", RW.n(70 * 1.28)) + '</div><div style="font-size:' + px(40) + ';font-weight:700;margin-top:' + px(14) + window.RW.tr('">No Cameras</div><div style="font-size:') + px(24) + ';opacity:.7;margin-top:' + px(14) + ';padding:0 ' + px(48) + window.RW.tr('">Cameras in your home appear here.</div></div>');
        return;
      }
      // sideways 2 x 2 (then 3 x 3), upright one column for two feeds and two after that; a short last row's feeds widen
      var cols = portrait ? (n <= 2 ? 1 : 2) : (n <= 1 ? 1 : n <= 4 ? 2 : 3), rows = Math.ceil(n / cols), gut = Math.max(2, (portrait ? W : H) * 0.007), th = (H - (rows - 1) * gut) / rows, html = "";
      f.st.rects = [];
      for (var r = 0; r < rows; r++) {
        var lo = r * cols, hi = Math.min(n, lo + cols), k = hi - lo, tw = (W - (k - 1) * gut) / k;
        for (var i = lo; i < hi; i++) f.st.rects.push([cams[i].id, (i - lo) * (tw + gut), r * (th + gut), tw, th]);
        for (i = lo; i < hi; i++) html += '<div class="xf-cam" data-cam="' + RW.esc(cams[i].id) + '" style="left:' + px((i - lo) * (tw + gut)) + ';top:' + px(r * (th + gut)) + ';width:' + px(tw) + ';height:' + px(th) + '"></div>';
      }
      f.st.box.innerHTML = html;
      var els = f.st.box.querySelectorAll(".xf-cam"), fake = !Home.ha || Home.ha.fake;
      for (var j = 0; j < els.length; j++) { if (fake) { if (RW.demoCamera) els[j].appendChild(RW.coverEl(RW.demoCamera(cams[j].id))); else els[j].innerHTML = RW.art(j + 1); } else if (cams[j].picture) els[j].style.backgroundImage = RW.haCSS(cams[j].picture); f.st.tiles.push([els[j], cams[j]]); }
    },
    /** Pictures refresh only while the face is the live one, from 600 ms after it lands (the paging spring has settled), every 10 s. */
    live: function (f, on) {
      clearTimeout(f.st.settle); clearInterval(f.st.timer); f.st.timer = null;
      (f.st.streams || []).forEach(function(s){s.stop();}); f.st.streams=[];
      if (!on || f.thumb || !Home.ha || Home.ha.fake) return;
      f.st.settle = setTimeout(function () {
        if (RW.load("household.liveGrid", false) && RW.Household) {
          (f.st.tiles || []).slice(0,4).forEach(function(t){t[0].innerHTML="";f.st.streams.push(RW.Household.camera(t[0],t[1],true));}); return;
        }
        IMPL.homeCamera.snap(f); f.st.timer = setInterval(function () { IMPL.homeCamera.snap(f); }, 10000); }, 600);
    },
    snap: function (f) {
      (f.st.tiles || []).forEach(function (t) {
        if (!t[1].picture) return;
        var raw = t[1].picture + (t[1].picture.indexOf("?") >= 0 ? "&" : "?") + "_=" + Date.now(), img = new Image();
        img.onload = function () { t[0].style.backgroundImage = RW.haCSS(raw); }; img.src = RW.haImage(raw);
      });
    },
    stop: function (f) { clearTimeout(f.st.settle); clearInterval(f.st.timer); f.st.timer = null; (f.st.streams||[]).forEach(function(s){s.stop();}); f.st.streams=[]; },
    tap: function (f, q, target) {
      // by where the finger landed: the feeds sit in a box that takes no touches (.xf-abs), so the touch's target is the face itself
      // (the tap never found a feed, owner: "the camera page is not working")
      var hit = (f.st.rects || []).filter(function (r) { return q.x >= r[1] && q.x < r[1] + r[3] && q.y >= r[2] && q.y < r[2] + r[4]; })[0];
      var c = !hit && target && target.closest ? target.closest("[data-cam]") : null, id = hit ? hit[0] : c ? c.getAttribute("data-cam") : null;
      if (!id) return;
      if (RW.LiveCamera) RW.LiveCamera.open(id); else if (RW.openCamera) RW.openCamera(id, null); else if (App.screens.camera) App.openScreen("camera", null); else App.openDetail(id, null);
    }
  };

  /* Curated catalog. Every card is a real renderable HomeMode preset, not
     a screenshot. Preview settings are explicitly scoped and never persisted. */
  function preset(kind,key,label,prefs,tint,wall){return {kind:kind,key:key,label:label,prefs:prefs||{},tint:tint||{},wall:wall||null};}
  function catalogGroups(){
    // Photo cards show human, friendly names — never stored file names or
    // generated hashes. The underlying photo ids are unchanged.
    var real=photoSources("all",null).filter(function(x){return String(x.id).indexOf("camera.")!==0;}).slice(0,3);
    function photoLabel(x,i){var n=String(x&&x.name||"").replace(/\.(jpe?g|png|heic|webp|gif|tiff?)$/i,"").replace(/[_\-]/g," ").replace(/\s+/g," ").replace(/^\s+|\s+$/g,"");return /^[a-zà-ÿ']+( [a-zà-ÿ']+){1,4}$/i.test(n)?n:RW.tr("Photo")+" "+(i+1);}
    var photo=real.map(function(x,i){return preset("photos","photo-"+i,photoLabel(x,i),{photoAlbum:"all",photoPick:x.id,photoClockLarge:i!==1,photoWidgets:i===1?["date"]:[]});});
    if(photo.length<3)photoSources("artwork",null).slice(0,3-photo.length).forEach(function(x,i){photo.push(preset("photos","art-"+i,photoLabel(x,photo.length+i),{photoAlbum:"artwork",photoPick:x.id,photoClockLarge:i!==1,photoWidgets:i===1?["date"]:[]}));});
    photo.push(preset("photos","collection","Photo rotation",{photoAlbum:"all",photoClockLarge:true,photoWidgets:["date"]}));
    var flows=[preset("flow","flow-indigo","Indigo",{}, {flow:"kit:indigo"}),preset("flow","flow-coral","Coral",{}, {flow:"kit:coral"}),preset("flow","flow-mint","Mint",{}, {flow:"kit:emerald"}),preset("flow","flow-lavender","Lavender",{}, {flow:"kit:lavender"}),preset("flow","flow-flat","Flat finish",{flowMaterial:"flat"},{flow:2}),preset("flow","flow-linear","Linear",{flowFont:"linear"},{flow:"kit:coral"}),preset("flow","flow-rounded","Rounded",{flowFont:"rounded"},{flow:"kit:emerald"})];
    ["smoke","blush","eucalyptus","celadon","sienna","linen"].forEach(function(k){flows.push(preset("flow","flow-"+k,RW.FlowArt.themes[k].name,{}, {flow:"kit:"+k}));});
    var home=[preset("homeModular","home-glacier","Glacier",{},{},"pack:gradient-1:auto"),preset("homeModular","home-copper","Copper",{ "homeTileMaterial.homeModular":"soft"},{},"pack:environment-1:auto"),preset("homeModular","home-lagoon","Lagoon",{"homeTileMaterial.homeModular":"glass"},{},"pack:environment-3:auto")];
    var plus=[preset("homeModularPlus","plus-indigo","Indigo",{},{},"pack:gradient-5:auto"),preset("homeModularPlus","plus-moss","Moss",{},{},"pack:gradient-2:auto"),preset("homeModularPlus","plus-outline","Outline",{"homeTileMaterial.homeModularPlus":"outline"},{},"pack:material-2:auto")];
    var modular=[preset("modular","mod-sage","Sage",{modularDial:"numbers"},{modular:14}),preset("modular","mod-sand","Sand",{modularDial:"ticks"},{modular:25}),preset("modular","mod-rose","Rose",{modularDial:"roman"},{modular:35})];
    var fade=[preset("fade","fade-blush","Blush",{fadeDial:"numbers",fadeStyle:"sweep",fadePalette:32}),preset("fade","fade-eucalyptus","Eucalyptus",{fadeDial:"numbers",fadeStyle:"sweep",fadePalette:33}),preset("fade","fade-petal","Petal",{fadeDial:"ticks",fadeStyle:"full",fadePalette:1}),preset("fade","fade-ember","Ember",{fadeDial:"numbers",fadeStyle:"sweep",fadePalette:26}),preset("fade","fade-jade","Jade",{fadeDial:"ticks",fadeStyle:"wide",fadePalette:25}),preset("fade","fade-silver","Silver",{fadeDial:"numbers",fadeStyle:"narrow",fadePalette:13}),preset("fade","fade-ocean","Ocean",{fadeDial:"numbers",fadeStyle:"sweep",fadePalette:10})];
    var weather=[preset("weather","wx-station","Conditions",{weatherLayout:"station"}),preset("weather","wx-hour","Hourly forecast",{weatherLayout:"hourly"}),preset("weather","wx-day","Daily forecast",{weatherLayout:"daily"}),preset("weather","wx-temp","Temperature only",{weatherLayout:"temperature"}),preset("weather","wx-detail","Detailed forecast",{weatherLayout:"dashboard"})];
    var camera=[preset("homeCamera","cam-one","Single camera",{cameraLimit:1}),preset("homeCamera","cam-four","Four cameras",{cameraLimit:4}),preset("homeCamera","cam-nine","Up to nine cameras",{cameraLimit:9})];
    var cal=[preset("calendar","cal-month","Month view",{calendarLayout:"month"},{calendar:34}),preset("calendar","cal-day","Date only",{calendarLayout:"date",calendarHeader:"weekday",calendarWeight:"regular"},{calendar:17}),preset("calendar","cal-serif","Serif",{calendarLayout:"date",calendarHeader:"month",calendarWeight:"serif"},{calendar:14}),preset("calendar","cal-time","Weekday & time",{calendarLayout:"date",calendarHeader:"weekdayTime",calendarWeight:"bold"},{calendar:22})];
    var digital=[preset("clock","dig-stack","Stacked",{digitalLayout:"stacked",digitalInfo:"dateWeather"},{clock:17}),preset("clock","dig-edit","Editorial",{digitalLayout:"editorial",digitalInfo:"date"},{clock:34}),preset("clock","dig-classic","Classic",{digitalLayout:"classic",digitalInfo:"none"},{clock:5})];
    var analog=[preset("analog","ana-green","Green",{analogStyle:2,"dateComplication.analog":true},{numerals:0}),preset("analog","ana-cardinal","Cardinal",{analogStyle:4,"dateComplication.analog":true},{numerals:22}),preset("analog","ana-radial","Radial",{analogStyle:1},{numerals:3}),preset("analog","ana-sector","Sector",{analogStyle:8},{numerals:14})];
    // Alternate grid presets use the existing layout recipes and the actual
    // Home Assistant inventory. A preset never changes an installed face.
    function vary(items,choices){
      if(!RW.Grid||!RW.Grid.suggestions)return;
      try{
        var kind=items[0].kind,g=RW.Grid.geometry(kind+"~catalog-layout",RW.W,RW.H),list=RW.Grid.suggestions(kind,g.cols,g.rows),used={};
        items.slice(1).forEach(function(p,i){
          var match=list.filter(function(l){return l.id===choices[i]&&!used[l.id];})[0]||list.filter(function(l){return l.id!=="apple"&&!used[l.id];})[0];
          if(match&&RW.Grid.place(match.layout,g.cols,g.rows).length===match.layout.length){used[match.id]=true;p.layout=RW.Grid.clone(match.layout);p.label+=" · "+RW.tr(match.name);}
        });
      }catch(e){/* sparse/unconnected homes still get the palette preset */}
    }
    vary(home,["climate","morning"]);vary(plus,["morning","minimal"]);vary(modular,["day","weather"]);
    function group(kind,desc,items){return {kind:kind,title:TITLE[kind],description:desc,items:items};}
    return [{kind:"featured",title:"Featured",description:"",items:[camera[0],home[0],photo[0],flows[0],analog[0],digital[1]].filter(Boolean)}].concat([
      group("photos","Turn your display into a personal photo frame with a clock and useful details.",photo),
      group("flow","Explore moving fields of color and sculpted glass numerals. Choose a palette and finish.",flows),
      group("homeModular","Place your favorite home controls and scenes on a personal wallpaper.",home),
      group("homeModularPlus","Build a denser dashboard for more of your home, with flexible tile sizes.",plus),
      group("modular","Combine clocks, weather, calendars and other glanceable widgets in your own layout.",modular),
      group("fade","A softly carved dial reveals marks through a traveling light. Choose the dial, sweep and colors.",fade),
      group("weather","Pick current conditions, hourly or daily forecasts, or a minimal temperature display.",weather),
      group("homeCamera","View your connected cameras in a single feed or a flexible grid.",camera),
      group("calendar","See the month at a glance, or make the current date the center of the display.",cal),
      group("clock","Choose a classic, stacked or serif clock with optional glanceable information.",digital),
      group("analog","Customize the dial, numerals, hands and accent colors independently.",analog)
    ]);
  }
  var catalogSequence=0;
  function catalogPreview(p,scale,host){
    var id=p.kind+"~catalog-"+(++catalogSequence),prev=P.inst,el,f;
    catalogDrafts[id]=p;
    try{
      if(GRIDK[p.kind]){
        var lay=p.layout?RW.Grid.clone(p.layout):p.kind==="homeModular"?RW.Grid.autoHome():p.kind==="homeModularPlus"?RW.Grid.autoPlus():RW.Grid.store.raw(id);
        el=RW.Face.thumbnail(p.kind,lay,scale,id);
      }else{
        f=new XFace(p.kind,id);f.thumb=true;f.res=scale*Math.min(2,window.devicePixelRatio||1)*RW.S;f.build();el=f.el;el.className+=" thumb";
        el.style.webkitTransformOrigin=el.style.transformOrigin="0 0";el.style.webkitTransform=el.style.transform="scale("+scale.toFixed(4)+")";
      }
      el.setAttribute("aria-hidden","true");el.setAttribute("inert","");Array.prototype.forEach.call(el.querySelectorAll("button,input,select,a,[tabindex]"),function(n){n.tabIndex=-1;});host.appendChild(el);
    }catch(e){delete catalogDrafts[id];throw e;}finally{P.inst=prev;}
    return function(){if(f&&f.impl.stop)f.impl.stop(f);delete catalogDrafts[id];if(el&&el.parentNode)el.parentNode.removeChild(el);};
  }
  function applyPreset(id,p){
    if(!p||RW.faceKind(id)!==p.kind)return;
    var prev=P.inst;P.inst=id;
    try{Object.keys(p.prefs||{}).forEach(function(k){P.set(k,p.prefs[k]);});Object.keys(p.tint||{}).forEach(function(k){P.setTint(k,p.tint[k]);});
      if(p.wall&&RW.Wallpapers&&RW.Wallpapers.valid(p.wall))RW.save("wallpaperFace."+id,p.wall);
      if(p.layout&&GRIDK[p.kind])RW.Grid.store.set(id,RW.Grid.clone(p.layout));
    }finally{P.inst=prev;}
  }
  function clearPreset(id,p){
    if(!p)return;var prev=P.inst;P.inst=id;
    try{var keys=Object.keys(p.prefs||{}).concat(["analogStyle","analogChannels","analogSector","photoAlbum","photoPick","photoFolder","photoClockLarge","photoDepth","photoWidgets","flowHue","flowMaterial","flowRim","flowBackground","flowMotion","flowIllumination","flowFont","fadeStyle","fadeDial","fadePalette","fadeCustom","fadeIllumination","digitalLayout","digitalInfo","calendarLayout","calendarHeader","calendarWeight","weatherLayout","hiddenCameras","cameraLimit","modularDial","homeTileMaterial."+RW.faceKind(id),dateKey(id)]);keys.forEach(function(k){P.set(k,null);});var t=RW.load("faceTint",null)||{};delete t[id];RW.save("faceTint",t);
      ["wallpaperFace.","rows.","layout.","suggestion.","faceAppearance."].forEach(function(k){RW.save(k+id,null);});
    }finally{P.inst=prev;}
  }
  RW.FaceCatalog={groups:catalogGroups,apply:applyPreset,clear:clearPreset,wall:function(id){return catalogDrafts[id]&&catalogDrafts[id].wall;},active:function(id){return !!catalogDrafts[id];},preview:catalogPreview};

  /* ================= the gallery (FaceGallery) =================
     The faces as cards on black, the current one centred at 64.3% of the width with its name above and Customize and + below.
     Tap the card to use it, a neighbour to bring it to the middle; swipe to page. Hold the centred card 0.35 s and drag to reorder;
     swipe it up for the red trash button. The cards are the faces themselves (their elements move from the pager into the cards
     and back), so the gallery and the editor show the real face and every edit is the face's own. */
  var Gal = RW.Gallery = { layer: null };
  var NOOP = function () {}, IDLE_TR = { claimed: true, move: NOOP, up: NOOP, cancel: NOOP };
  function cardRadius(kind, W, H) { return Math.min(W, H) * .132; }
  function faceFor(kind) {
    var f = App.faceObjs[kind];
    if (!f) f = App.faceObjs[kind] = RW.makeFace(kind);
    if (f.builtKey !== RW.vw + "x" + RW.vh) f.build();
    return f;
  }
  function velocity(samples) {
    if (samples.length < 2) return [0, 0];
    var a = samples[0], b = samples[samples.length - 1], dt = (b.t - a.t) / 1000;
    return dt > 0.012 ? [(b.x - a.x) / dt, (b.y - a.y) / dt] : [0, 0];
  }
  function glassBtn(cls, html, size) { var b = RW.el("div", "fg-btn fg-glass " + cls, html); if (size) { b.style.width = b.style.height = px(size); b.style.borderRadius = px(size / 2); } return b; }

  Gal.open = function (o) {
    o = o || {};
    if (Gal.layer || !App.faces.length) return;
    var W = RW.W, H = RW.H, m = Math.min(W, H), S = RW.S, G = RW.Grid;
    var cardW = W * (H*S < 600 ? .61 : .66), gapG = m * 0.026, pitch = cardW + gapG, rest = cardW / W;
    var L = Gal.layer = { el: RW.el("div", "fg"), name: "gallery", passThrough: false };
    var st = L.st = { index: Math.max(0, Math.min(App.faces.length - 1, App.index)), q: 0, e: 0, offset: 0, rq: 0, upDrag: 0, lift: 0, dropX: 0, dragX: 0, sp: {}, tw: {} };
    if (o.kind && App.faces.indexOf(o.kind) >= 0) st.index = App.faces.indexOf(o.kind);
    var bg = RW.el("div", "fg-bg"), strip = RW.el("div", "fg-strip"), ui = RW.el("div", "fg-ui"), cards = {};
    L.el.appendChild(bg); L.el.appendChild(strip); L.el.appendChild(ui);
    App.galleryOpen = true; App.layoutPages(0);

    /* ---- the cards ---- */
    var ADD="__add_face__";
    function list() { return (st.draft || App.faces).concat([ADD]); }
    function card(kind, i) {
      var c = cards[kind];
      if (c) return c;
      if(kind===ADD){
        c=cards[kind]={kind:kind,el:RW.el("div","fg-card hv-add-face-card"),slot:i,f:{}};
        c.el.style.width=px(W);c.el.style.height=px(H);
        c.el.innerHTML='<div class="hv-add-face-content" style="font-size:'+px(m*.045)+RW.tr('"><span class="hv-add-glyph">+</span><span>Add a face</span></div>');
        c.el.setAttribute("role","button");c.el.setAttribute("aria-label",RW.tr("Add new face"));c.el.tabIndex=0;
        c.el.onclick=function(e){if(e.detail===0){if(st.index===App.faces.length)openAdd();else goIndex(App.faces.length);}};
        c.el.addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();if(st.index===App.faces.length)openAdd();else goIndex(App.faces.length);}});
        strip.appendChild(c.el);return c;
      }
      var f = faceFor(kind);
      f.live=false; f.preview=true; f.build();f._previewSwept=false;
      c = cards[kind] = { kind: kind, el: RW.el("div", "fg-card"), slot: i, f: f };
      c.el.style.width = px(W); c.el.style.height = px(H); c.el.setAttribute("data-face", kind);
      c.el.appendChild(f.el); strip.appendChild(c.el);
      if(i===st.index&&!o.editor){f._previewSwept=true;f._previewSweepUntil=Date.now()+700;f._stopPreviewSweep=RW.sweepPreviewHands(f.el,new Date());}
      return c;
    }
    function prepare(range) { var l = list(); for (var i = Math.max(0, st.index - range); i <= Math.min(l.length - 1, st.index + range); i++) card(l[i], i); place(); }
    function prepareSoon() { clearTimeout(st.prepT); st.prepT = setTimeout(function () { if (!st.done) prepare(2); }, 250); }
    function place() {
      var sc = 1 + (rest - 1) * st.q, spacing = (W + gapG / rest) * sc, l = list(), centre = st.lifted ? st.camera : st.index, curK = list()[st.index];
      for (var k in cards) {
        var c = cards[k], i = l.indexOf(k), e = c.el.style;
        if (i < 0) { e.display = "none"; continue; }
        if(k===ADD)c.slot=l.length-1;
        var d = c.slot - centre, isCur = k === curK || k === st.lifted, lifted = k === st.lifted;
        if (!isCur && Math.abs(d) > 2.6) { e.visibility = "hidden"; continue; }
        e.visibility = ""; e.display = "";
        var out = !isCur ? (d < 0 ? -W * 0.5 : W * 0.5) * st.e : 0;
        var x = lifted ? st.dragX : d * spacing + st.offset + out + (k === st.dropK ? st.dropX : 0);
        x -= layoutShift();
        var y = -H * .035 * st.q + (isCur ? -H * 0.1 * st.rq + st.upDrag * 0.6 : 0);
        var up = lifted || k === st.dropK ? st.lift : 0, s2 = sc * (1 + 0.06 * up);
        e.webkitTransform = e.transform = "translate3d(" + (x * S).toFixed(1) + "px," + (y * S).toFixed(1) + "px,0) scale(" + s2.toFixed(4) + ")";
        e.opacity = isCur ? 1 : Math.max(0, Math.min(1, st.q * (1 - st.e) * (recommends() ? .22 : 1))).toFixed(3);
        var rad = (cardRadius(k, W, H) * Math.max(0, Math.min(1, st.q)) * S).toFixed(1) + "px";
        if (c.rad !== rad) { c.rad = rad; e.borderRadius = rad; if(c.f.setPageRadius)c.f.setPageRadius(parseFloat(rad)/S); }
        e.zIndex = lifted ? 3 : isCur ? 2 : 1;
        e.boxShadow = up > 0.01 ? "0 " + px(18) + " " + px(40) + " rgba(0,0,0," + (0.7 * up).toFixed(2) + ")" : "none";
      }
      bg.style.opacity = st.leaving ? 1 : Math.max(0, Math.min(1, st.q)).toFixed(3);
      var uo = Math.max(0, Math.min(1, st.q * (1 - st.e)));
      ui.style.opacity = uo.toFixed(3); ui.style.visibility = uo < 0.01 ? "hidden" : "";
      var ro = 1 - Math.max(0, Math.min(1, st.rq + (st.upDrag < -8 ? 1 : 0)));
      title.style.opacity = pill.style.opacity = ro.toFixed(3);
    }
    /** A value to its target: a spring in modern mode; classic iPads set it at once and a CSS transition carries the cards there. */
    function anim(key, to, motion, v0, done) {
      if (RW.classic) {
        st[key] = to; L.el.classList.add("fg-anim"); place();
        clearTimeout(st.animT); st.animT = setTimeout(function () { L.el.classList.remove("fg-anim"); }, 460);
        if (done) setTimeout(done, 440);
        return;
      }
      var sp = st.sp[key] || (st.sp[key] = new RW.Spring(st[key], function (v) { st[key] = v; place(); }));
      sp.value = st[key];
      sp.to(to, motion, v0, function (ok) { if (ok && done) done(); });
    }
    function tween(key, to, dur, done) {
      if (RW.classic) { anim(key, to, null, 0, done); return; }
      var from = st[key]; if (st.tw[key]) st.tw[key].stop = true;
      st.tw[key] = RW.tween(dur, "out", function (q) { st[key] = from + (to - from) * q; place(); }, done);
    }
    function animateSlots() {
      var l = list();
      for (var k in cards) (function (c) {
        var to = l.indexOf(c.kind); if (to < 0 || to === c.slot) return;
        if (RW.classic) { c.slot = to; L.el.classList.add("fg-anim"); clearTimeout(st.animT); st.animT = setTimeout(function () { L.el.classList.remove("fg-anim"); }, 460); return; }
        if (!c.sp) c.sp = new RW.Spring(c.slot, function (v) { c.slot = v; place(); });
        c.sp.value = c.slot; c.sp.to(to, RW.Motion.paging);
      })(cards[k]);
      place();
    }

    /* ---- the name, Customize, + and the trash ---- */
    var tf = m * 0.025 / CAP, pf = m * 0.026 / CAP, ph = Math.max(44/S, Math.min(H*.085, pf * 2.15)), rowY = H * 0.94;
    var title = RW.el("div", "fg-title");
    title.style.cssText = "top:" + px(H * 0.124 - m * 0.025 - (ASC - CAP) * tf) + ";font-size:" + px(tf) + ";line-height:" + px(tf * LH) + ";letter-spacing:" + px(tf * 0.04);
    ui.appendChild(title);
    function setTitle() { var add=st.index===App.faces.length; title.textContent = (add?RW.tr("ADD NEW"):TITLE[RW.faceKind(App.faces[st.index])] || window.RW.tr("Modular")).toUpperCase(); if(pill)pill.style.display=add?"none":""; if(recUI)resetRecommendations(); }
    var pw = Math.max(m * 0.335, RW.tw(window.RW.tr("Customize"), pf, 600) + 68);
    var pill = glassBtn("fg-pill", window.RW.tr("Customize")); RW.box(pill, W / 2 - pw / 2, rowY - ph / 2, pw, ph);
    pill.style.fontSize = px(pf); pill.style.lineHeight = px(ph); pill.style.borderRadius = px(ph / 2); pill.setAttribute("data-act", "customize"); pill.setAttribute("role","button"); pill.tabIndex = 0; pill.setAttribute("aria-label",RW.tr("Customize face"));
    pill.addEventListener("keydown", function(ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); ev.stopPropagation(); if (!st.removeShown) customize(); } });
    pill.addEventListener("click", function (ev) { ev.stopPropagation(); if (!st.removeShown) customize(); });
    ui.appendChild(pill);
    var cs = Math.max(44/S,m * 0.09), plus = glassBtn("fg-round", icon("plus", RW.n(cs * 0.42)), cs); RW.box(plus, W - W * 0.054 - cs, rowY - cs / 2);
    plus.setAttribute("data-act", "add"); plus.setAttribute("role", "button"); plus.setAttribute("aria-label", RW.tr("Add Face")); plus.title = RW.tr("Add Face"); plus.tabIndex = 0;
    plus.addEventListener("keydown", function(ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); ev.stopPropagation(); openAdd(); } });
    plus.addEventListener("click", function (ev) { ev.stopPropagation(); openAdd(); });
    ui.appendChild(plus);
    var trash = glassBtn("fg-round fg-trash", icon("trash.fill", RW.n(cs * 0.42)), cs); RW.box(trash, W / 2 - cs / 2, rowY - cs / 2);
    trash.setAttribute("data-act", "remove"); trash.style.display = "none"; trash.addEventListener("click", function (ev) { ev.stopPropagation(); removeCurrent(); });
    ui.appendChild(trash);
    var recIndex = 0, recList = [], recPreview = null, recUI = RW.el("div", "fg-recommendations"), recName = RW.el("div", "fg-recommendation-name");
    recName.setAttribute("aria-live", "polite");
    recName.style.cssText = "position:absolute;left:10%;width:80%;text-align:center;top:" + px(H * .125) + ";font-size:" + px(Math.max(14 / S, tf * .8)) + ";color:white";
    recUI.appendChild(recName); ui.appendChild(recUI);
    function recButton(label, act, x, y, width) {
      var b = RW.el("button", "fg-btn fg-glass", RW.esc(RW.tr(label)));
      b.setAttribute("data-act", act); b.setAttribute("aria-label", RW.tr(label));
      RW.box(b, x, y, Math.max(width, 44 / S), Math.max(m * .10, 44 / S));
      b.style.cssText += ";border-radius:" + px(m * .05) + ";font-size:" + px(Math.max(14 / S, pf * .8)) + ";color:white;border:1px solid #ffffff40";
      recUI.appendChild(b); return b;
    }
    var recSide = Math.max(m * .065, 44 / S), recGap = Math.max(8 / S, m * .014);
    var railW=Math.min(W*.20,Math.max(64/S,W*.115)),railH=H*.60;
    var railItemW=Math.max(44/S,railW-16/S),railItemH=Math.max(44/S,railItemW*.84);
    var recRail = RW.el("div", "fg-layout-rail rw-scroll");
    recRail.setAttribute("role", "group"); recRail.setAttribute("aria-label", RW.tr("Recommended layouts"));
    RW.box(recRail, W-railW-Math.max(10/S,W*.025), H*.19, railW, railH);
    recRail.style.padding = px(6 / S);
    recRail.addEventListener("touchmove", function (e) { e.stopPropagation(); }, { passive: true });
    recRail.addEventListener("wheel",function(e){e.stopPropagation();},{passive:true});
    recUI.appendChild(recRail);
    var useRec = recButton("Use current layout", "use-layout", W - W * .06 - recSide, rowY - recSide / 2, recSide);
    useRec.className += " fg-round fx-done"; useRec.innerHTML = icon("checkmark", RW.n(recSide * .38)); useRec.style.height = px(recSide);
    var cancelRec = recButton("Cancel layout preview", "cancel-preview", W * .06, rowY - recSide / 2, recSide);
    cancelRec.className += " fg-round"; cancelRec.innerHTML = icon("xmark", RW.n(recSide * .36)); cancelRec.style.height = px(recSide);
    var removeRec = recButton("Remove", "remove-options", W * .045, H * .05, Math.max(m * .17, 70 / S));
    function recommends() { return ["modular", "homeModular", "homeModularPlus"].indexOf(RW.faceKind(App.faces[st.index])) >= 0; }
    function clearPreview() { if (recPreview && recPreview.parentNode) recPreview.parentNode.removeChild(recPreview); recPreview = null; }
    function drawLayoutRail() {
      recRail.innerHTML = "";
      if (!recommends()) return;
      var id = App.faces[st.index], g = G.geometry(id, W, H);
      var choices = [{ name: RW.tr("Current layout"), layout: faceFor(id).layout() }].concat(recList);
      choices.forEach(function (sg, i) {
        var b = RW.el("button", "fg-layout-choice");
        b.type = "button"; b.setAttribute("data-layout-index", i);
        b.setAttribute("aria-label", RW.tr(sg.name)); b.title = RW.tr(sg.name);
        b.style.height = b.style.minHeight = px(railItemH); b.style.width=px(railItemW);b.style.marginBottom = i < choices.length - 1 ? px(recGap) : "0";
        b.innerHTML = RW.Suggestions.diagram(sg.layout, g.cols, g.rows);
        b.addEventListener("click", function (e) { e.stopPropagation(); pickRecommendation(i); });
        b.addEventListener("keydown", function (e) {
          var next = e.key === "ArrowDown" || e.key === "ArrowRight" ? i + 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? choices.length - 1 : null;
          if (next == null) return;
          e.preventDefault(); e.stopPropagation(); next = (next + choices.length) % choices.length;
          pickRecommendation(next); recRail.children[next].focus();
        });
        recRail.appendChild(b);
      });
    }
    function resetRecommendations() {
      clearPreview(); recIndex = 0; recList = []; recUI.style.display = recommends() ? "" : "none";
      [recName, recRail, useRec, cancelRec].forEach(function (el) { el.style.visibility = st.removeShown ? "hidden" : ""; });
      if (recommends()) {
        var kind = RW.faceKind(App.faces[st.index]), g = G.geometry(App.faces[st.index], W, H);
        recList = RW.Suggestions ? RW.Suggestions.layouts(kind, g.cols, g.rows, null, App.faces[st.index]) : G.suggestions(kind, g.cols, g.rows);
        RW.box(pill, W / 2 - pw / 2, rowY - ph / 2, pw, ph);
        pill.style.lineHeight = px(ph); pill.style.fontSize = px(pf);
        RW.box(plus, W - W * .054 - recSide, H * .05, recSide, recSide);
        title.style.top = px(H * .06); title.style.fontSize = px(Math.max(tf, 14 / S));
      } else {
        RW.box(pill, W / 2 - pw / 2, rowY - ph / 2, pw, ph); pill.style.lineHeight = px(ph); pill.style.fontSize = px(pf);
        RW.box(plus, W - W * .054 - cs, rowY - cs / 2, cs, cs);
        title.style.top = px(H * .124 - m * .025 - (ASC - CAP) * tf); title.style.fontSize = px(tf);
      }
      drawLayoutRail(); updateRecommendation();
    }
    function updateRecommendation() {
      clearPreview(); var sg = recList[recIndex - 1];
      recName.innerHTML = '<span>' + RW.esc(RW.tr(sg ? sg.name : "Current layout")) + '</span><small>' + (recIndex + 1) + ' / ' + (recList.length + 1) + (sg && sg.configured ? ' · ' + RW.esc(RW.tr('Uses your setup')) + ' (' + sg.reused + '/' + sg.configured + ')' : '') + '</small>';
      useRec.setAttribute("aria-label", RW.tr("Use layout") + ": " + RW.tr(sg ? sg.name : "Current layout"));
      for (var i = 0; i < recRail.children.length; i++) {
        var b = recRail.children[i]; b.setAttribute("aria-pressed", i === recIndex ? "true" : "false"); b.tabIndex = i === recIndex ? 0 : -1;
      }
      var active = recRail.children[recIndex];
      if (active) {
        if (active.offsetTop < recRail.scrollTop) recRail.scrollTop = active.offsetTop - 6;
        else if (active.offsetTop + active.offsetHeight > recRail.scrollTop + recRail.clientHeight) recRail.scrollTop = active.offsetTop + active.offsetHeight - recRail.clientHeight + 6;
      }
      if (sg) {
        var c = card(App.faces[st.index], st.index);
        recPreview = RW.Face.thumbnail(RW.faceKind(c.kind), sg.layout, 1, c.kind);
        recPreview.style.position = "absolute"; recPreview.style.left = recPreview.style.top = "0"; recPreview.style.pointerEvents = "none";
        c.el.appendChild(recPreview);
      }
    }
    function pickRecommendation(i) {
      if (!recommends() || st.editing || st.leaving) return;
      recIndex = i; updateRecommendation(); RW.haptic();
    }
    function stepRecommendation(delta) { pickRecommendation((recIndex + delta + recList.length + 1) % (recList.length + 1)); }
    useRec.onclick = function (e) { e.stopPropagation(); enterFace(true); };
    cancelRec.onclick = function (e) { e.stopPropagation(); clearPreview(); recIndex = 0; st.index = App.index; finish(); };
    removeRec.onclick = function (e) { e.stopPropagation(); recIndex = 0; clearPreview(); setRemove(!st.removeShown); };
    setTitle();

    /* ---- paging, reordering, removing ---- */
    function goIndex(i) {
      i = Math.max(0, Math.min(App.faces.length, i)); if (i === st.index) { anim("offset", 0, RW.Motion.paging); return; }
      if (st.removeShown) setRemove(false);
      st.offset += (i - st.index) * pitch; st.index = i; setTitle(); prepare(2);
      anim("offset", 0, RW.Motion.paging, null, prepareSoon); prepareSoon();
    }
    function settlePage(dx, v) {
      var pred = dx + v * 0.25, next = st.index;
      if (pred < -pitch * 0.3 && next < App.faces.length) next++;
      if (pred > pitch * 0.3 && next > 0) next--;
      if (next !== st.index && st.removeShown) setRemove(false);
      var changed = next !== st.index; st.offset += (next - st.index) * pitch; st.index = next; if(changed){setTitle(); prepare(2);}
      anim("offset", 0, RW.Motion.paging, v); prepareSoon();
    }
    function setRemove(show) {
      st.removeShown = show && st.index<App.faces.length && App.faces.length > 1;
      if(st.removeShown){recIndex=0;updateRecommendation();}
      [recName,recRail,useRec,cancelRec].forEach(function(el){el.style.visibility=st.removeShown?'hidden':'';});
      trash.style.display = st.removeShown ? "" : "none";plus.style.visibility=st.removeShown?"hidden":"";
      anim("rq", st.removeShown ? 1 : 0, [0.32, 0.85]); anim("upDrag", 0, [0.32, 0.85]);
    }
    function removeCurrent() {
      if (App.faces.length < 2||st.index>=App.faces.length) return;
      RW.haptic();
      var k = App.faces[st.index], c = cards[k];
      App.faces.splice(st.index, 1); RW.save("faces", App.faces);
      if (c) { if (c.el.parentNode) c.el.parentNode.removeChild(c.el); delete cards[k]; }
      st.index = Math.min(st.index, App.faces.length - 1);
      st.removeShown = false; st.rq = 0; st.upDrag = 0; trash.style.display = "none";plus.style.visibility="";
      setTitle(); prepare(1); animateSlots(); prepareSoon();
    }
    function lift() {
      RW.haptic();
      if (st.sp.offset) st.sp.offset._stop();
      st.lifted = App.faces[st.index]; st.draft = App.faces.slice(); st.camera = st.index; st.dragX = st.offset; st.offset = 0;
      anim("lift", 1, [0.25, 0.8]); place();
    }
    function spacingNow() { return (W + gapG / rest) * (1 + (rest - 1) * st.q); }
    function retarget() {
      var l = st.draft, from = l.indexOf(st.lifted), raw = st.camera + st.dragX / spacingNow();
      if (Math.abs(raw - from) <= 0.55) return;
      var to = Math.max(0, Math.min(l.length - 1, Math.round(raw))); if (to === from) return;
      l.splice(from, 1); l.splice(to, 0, st.lifted);
      prepare(2); animateSlots();
    }
    function drop() {
      var l = st.draft || App.faces, k = st.lifted, to = l.indexOf(k), sp = spacingNow(), c = cards[k];
      if (l.join() !== App.faces.join()) { App.faces = l.slice(); RW.save("faces", App.faces); }
      // one move: the strip re-centres on the face's new slot and the card lands there from where it is drawn now
      st.offset = (to - st.camera) * sp; st.dropK = k; st.dropX = st.dragX - st.offset;
      if (c) { if (c.sp) c.sp._stop(); c.slot = to; }
      st.index = to; st.lifted = null; st.draft = null; st.dragX = 0; setTitle();
      anim("offset", 0, RW.Motion.paging); anim("dropX", 0, RW.Motion.paging); anim("lift", 0, [0.25, 0.8], 0, function () { st.dropK = null; });
      prepareSoon();
    }
    function layoutShift() { return recommends()?W*.035*st.q*(1-st.e):0; }
    function track(p) {
      var onCur = Math.abs(p.x - W / 2 + layoutShift()) < cardW / 2 && Math.abs(p.y - H / 2 + H*.035*st.q + H * 0.1 * st.rq) < H * rest / 2;
      var tr = { claimed: true, mode: null, samples: [p] };
      var hold = st.index<App.faces.length && onCur && Math.abs(st.offset) < 2 && !st.removeShown ? setTimeout(function () { if (!tr.mode) { tr.mode = "lift"; tr.x0 = p.x; lift(); } }, 350) : null;
      if (st.sp.offset && st.sp.offset.running) { st.sp.offset._stop(); }
      tr.move = function (q) {
        tr.samples.push(q); while (tr.samples.length > 2 && q.t - tr.samples[0].t > 80) tr.samples.shift();
        var dx = q.x - p.x, dy = q.y - p.y;
        if (tr.mode === "lift") { st.dragX = dx; retarget(); place(); return; }
        if (!tr.mode && Math.abs(dx) + Math.abs(dy) > 12) {
          clearTimeout(hold);
          if (onCur && Math.abs(dy) > Math.abs(dx) * 1.3 && Math.abs(st.offset) < 1) tr.mode = "vert";
          else if (Math.abs(dx) > Math.abs(dy)) { tr.mode = "page"; tr.off0 = st.offset; }
          else tr.mode = "none";
        }
        if (tr.mode === "page") { st.offset = tr.off0 + dx; place(); }
        if (tr.mode === "vert" && !(recommends() && !st.removeShown)) { st.upDrag = st.removeShown ? Math.max(0, dy) : Math.min(0, dy); place(); }
      };
      tr.up = function (q) {
        clearTimeout(hold);
        var v = velocity(tr.samples);
        if (tr.mode === "lift") { drop(); return; }
        if (tr.mode === "page") { settlePage(q.x - p.x, v[0]); return; }
        if (tr.mode === "vert" && recommends() && !st.removeShown) { if(Math.abs(q.y-p.y)>m*.06)stepRecommendation(q.y<p.y?1:-1);return; }
        if (tr.mode === "vert") { var pred = (q.y - p.y) + v[1] * 0.25; setRemove(st.removeShown ? pred < H * 0.06 : pred < -H * 0.08); return; }
        if (tr.mode) { if (Math.abs(st.offset)>0.1) anim("offset",0,RW.Motion.paging); return; }
        if (Math.abs(st.offset)>2) { anim("offset",0,RW.Motion.paging); return; }
        if (st.removeShown) { setRemove(false); return; }
        if (onCur) { if(st.index===App.faces.length)openAdd();else enterFace(); return; }
        var dd = Math.round((q.x - W / 2 + layoutShift()) / pitch); if (dd) goIndex(st.index + dd);
      };
      tr.cancel = function () { clearTimeout(hold); if (tr.mode === "lift") drop(); else if (tr.mode === "page") settlePage(0, 0); else if (tr.mode === "vert") setRemove(st.removeShown); else if (Math.abs(st.offset)>0.1) anim("offset",0,RW.Motion.paging); };
      return tr;
    }

    /* ---- in and out ---- */
    function enterFace(applyPreview) {
      if (st.leaving) return;
      if(st.index===App.faces.length){st.index=Math.max(0,Math.min(App.index,App.faces.length-1));prepare(1);}
      if(applyPreview === true && recommends() && recList[recIndex-1])faceFor(App.faces[st.index]).applySuggestion(recList[recIndex-1]);
      clearPreview();recIndex=0;
      if (st.ed) closeEditor(true);
      st.leaving = true; App.pagerEl.style.visibility = "";
      if (st.sp.offset) st.sp.offset._stop(); st.offset = 0;
      var fc=cards[App.faces[st.index]],analog=fc&&["analog","fade"].indexOf(RW.faceKind(fc.kind))>=0;
      var scaleDone=false,handDone=!analog;
      function ready(){if(scaleDone&&handDone)finish();}
      if(analog){
        if(fc.f._stopPreviewSweep)fc.f._stopPreviewSweep();
        fc.f._stopReturnSweep=RW.sweepLiveHands(fc.f.el,420,function(){handDone=true;ready();});
      }
      anim("q", 0, [0.43, 0.9], 0, function(){scaleDone=true;ready();});
    }
    function finish() {
      if (st.done) return; st.done = true;
      clearPreview();
      clearTimeout(st.prepT); for (var k in st.sp) st.sp[k]._stop();
      if (st.ed) closeEditor(true);
      if (st.add) { st.add.close(); st.add = null; }
      Object.keys(cards).forEach(function(k){if(k===ADD)return;var f=cards[k].f;if(f._stopReturnSweep)f._stopReturnSweep();f._stopReturnSweep=null;if(f._stopPreviewSweep)f._stopPreviewSweep();f._stopPreviewSweep=null;f._previewSwept=false;f.preview=false; if(f.setPageRadius)f.setPageRadius(0); if(App.faces.indexOf(k)>=0)f.build();});
      App.pop(L); Gal.layer = null; App.galleryOpen = false;
      App.index = Math.max(0, Math.min(App.faces.length - 1, st.index)); RW.save("faceIndex", App.index);
      App.pagerEl.style.visibility = "";
      App.buildPages();
    }
    function customize() {
      if (st.editing || st.leaving) return;
      if(st.index===App.faces.length){openAdd();return;}
      clearPreview();recIndex=0;recUI.style.display='none';
      st.editing = true;
      tween("e", 1, 0.26);
      setTimeout(function () { if (st.editing && !st.ed && !st.done) openEditor(null); }, 400);
    }
    function openEditor(tab) {
      var kind = App.faces[st.index]; card(kind, st.index);
      strip.style.display = "none"; ui.style.visibility = "hidden";
      st.ed = makeEditor(L, kind, tab, function (cancelled) { if(cancelled&&st.newFaceId===kind){discardNew();return;}if(["analog","fade"].indexOf(RW.faceKind(kind))>=0)enterFace();else closeEditor(false); });
    }
    function discardNew(){
      var id=st.newFaceId,p=st.newPreset;if(!id)return;
      st.newFaceId=null;st.newPreset=null;
      if(st.ed)closeEditor(true);
      var idx=App.faces.indexOf(id);if(idx>=0)App.faces.splice(idx,1);
      var c=cards[id];if(c){c.f.live=false;if(c.f.impl&&c.f.impl.stop)c.f.impl.stop(c.f);if(c.el.parentNode)c.el.parentNode.removeChild(c.el);delete cards[id];}
      if(App.faceObjs)delete App.faceObjs[id];
      RW.FaceCatalog.clear(id,p||{prefs:{}});st.index=Math.max(0,Math.min(st.newOriginalIndex||0,App.faces.length-1));st.e=0;st.editing=false;setTitle();prepare(1);resetRecommendations();
    }
    function closeEditor(now) {
      var ed = st.ed; if (!ed) return; st.ed = null;
      ed.destroy();
      if(st.newFaceId===ed.kind){RW.save("faces",App.faces);st.newFaceId=null;st.newPreset=null;}
      var c = card(ed.kind, App.faces.indexOf(ed.kind)); c.el.appendChild(c.f.el); c.f.live = false;
      strip.style.display = ""; st.editing = false; resetRecommendations();
      if (now) { st.e = 0; place(); } else tween("e", 0, 0.26);
    }

    /* ---- Add Face: featured presets and independent, horizontally scrollable families. ---- */
    function openAdd() {
      if(st.add)return;
      var sheet=RW.el("div","fg-add hf-face-catalog"),inset=Math.max(14/RW.S,m*.045),btn=Math.max(44/RW.S,m*.075),M=Math.max(18/RW.S,m*.055);
      // Compact balanced title area: the title is centred independently and the
      // close is its own small translucent circle, overlaying scroll content.
      var header=RW.el("header","hf-catalog-header"),x=RW.el("button","hf-catalog-close",icon("xmark",RW.n(btn*.42))),title=RW.el("h2","hf-catalog-title",RW.tr("Add a New Face"));
      x.type="button";x.setAttribute("aria-label",RW.tr("Close"));x.style.width=x.style.height=px(btn);x.addEventListener("click",function(ev){ev.stopPropagation();closeAdd();});
      header.appendChild(x);header.appendChild(title);sheet.appendChild(header);
      var headH=btn+inset;
      var sc=RW.el("div","fg-scroll hf-catalog-scroll");sc.style.top="0";sc.style.padding=px(headH+inset*.4)+" "+px(M)+" "+px(M);
      sc.addEventListener("touchmove",function(ev){ev.stopPropagation();},{passive:true});sheet.appendChild(sc);
      var cols=W/H>1.45?4:3, gap=Math.max(10/RW.S,m*.02),cw=(W-2*M-(cols-1)*gap)/cols,ch=cw*H/W;
      if(ch>H*.30){ch=H*.30;cw=ch*W/H;}
      cw=Math.max(64/RW.S,cw);ch=cw*H/W;
      var cardsMade=[],observer=null,timer=null,closed=false,offPhotos=null;
      function makeItem(p,grid,featured){
        var item=RW.el("button","hf-catalog-item"),th=RW.el("span","hf-catalog-preview"),label=RW.el("span","hf-catalog-label");
        item.type="button";item.style.width=px(cw);th.style.height=px(ch);th.style.borderRadius=px(Math.min(cw,ch)*.10);
        var entry={p:p,host:th,item:item,label:label,featured:featured,loaded:false,cleanup:null};
        labelEntry(entry);th.setAttribute("aria-hidden","true");
        item.appendChild(th);item.appendChild(label);item.addEventListener("click",function(ev){ev.stopPropagation();pickAdd(entry.p);});grid.appendChild(item);
        cardsMade.push(entry);
      }
      function labelEntry(c){var p=c.p;c.item.setAttribute("data-face",p.kind);c.item.setAttribute("data-preset",p.key);c.item.setAttribute("aria-label",RW.tr(TITLE[p.kind])+(p.label?" · "+RW.tr(p.label):""));c.label.textContent=RW.tr(c.featured?TITLE[p.kind]:p.label);}
      function unmount(c){if(c.cleanup)c.cleanup();c.cleanup=null;c.loaded=false;c.host.textContent="";}
      catalogGroups().forEach(function(g,i){
        var section=RW.el("section","hf-catalog-section"+(i===0?" hf-catalog-featured":"")),heading=RW.el("h3","hf-catalog-heading",RW.tr(g.title)),grid=RW.el("div",i===0?"hf-catalog-grid":"hf-catalog-rail");
        section.appendChild(heading);if(g.description)section.appendChild(RW.el("p","hf-catalog-description",RW.tr(g.description)));
        grid.style.setProperty("--hf-catalog-gap",px(gap));grid.style.setProperty("--hf-catalog-card",px(cw));
        grid.setAttribute("aria-label",RW.tr(g.title));g.items.forEach(function(p){makeItem(p,grid,i===0);});section.appendChild(grid);sc.appendChild(section);
        grid.addEventListener("scroll",queue,{passive:true});
      });
      function visible(c,far){var a=c.host.getBoundingClientRect(),b=sc.getBoundingClientRect(),y=far?b.height:100,x=far?b.width:40;return a.bottom>=b.top-y&&a.top<=b.bottom+y&&a.right>=b.left-x&&a.left<=b.right+x;}
      // Mouse/trackpad dragging pans a family rail on non-touch displays without
      // breaking card activation: a real click still selects the preset.
      Array.prototype.forEach.call(sc.querySelectorAll(".hf-catalog-rail"),function(rail){
        var downX=0,downLeft=0,moved=false,active=false;
        rail.style.cursor="grab";
        rail.addEventListener("pointerdown",function(ev){
          if(ev.pointerType&&ev.pointerType!=="mouse")return;
          downX=ev.clientX;downLeft=rail.scrollLeft;moved=false;active=true;
        });
        window.addEventListener("pointermove",function(ev){
          if(!active)return;
          var dx=ev.clientX-downX;
          if(Math.abs(dx)>6)moved=true;
          if(moved){rail.scrollLeft=downLeft-dx;rail.style.cursor="grabbing";}
        });
        window.addEventListener("pointerup",function(){if(active){active=false;rail.style.cursor="grab";}});
        rail.addEventListener("click",function(ev){if(moved){ev.stopPropagation();ev.preventDefault();moved=false;}},true);
      });
      function queue(){if(closed||timer!==null)return;timer=setTimeout(loadNext,24);}
      function loadNext(){
        timer=null;if(closed)return;
        cardsMade.forEach(function(c){if(c.loaded&&!visible(c,true))unmount(c);});
        var next=cardsMade.filter(function(c){return !c.loaded&&visible(c);})[0];if(!next)return;
        next.loaded=true;
        try{next.cleanup=catalogPreview(next.p,cw/W,next.host);}catch(e){next.host.textContent=RW.tr(TITLE[next.p.kind]);}
        queue();
      }
      sc.addEventListener("scroll",queue,{passive:true});sheet.style.opacity="0";L.el.appendChild(sheet);
      var me=st.add={el:sheet,close:function(){closed=true;clearTimeout(timer);if(observer)observer.disconnect();if(offPhotos)offPhotos();cardsMade.forEach(unmount);if(sheet.parentNode)sheet.parentNode.removeChild(sheet);},down:function(){return null;}};
      // IntersectionObserver is optional. Native scroll + bounded deferred rendering
      // works on older WebKit and Silk without another dependency.
      if(window.IntersectionObserver){observer=new IntersectionObserver(queue,{root:sc,rootMargin:"100px"});cardsMade.forEach(function(c){observer.observe(c.host);});}
      if(RW.Photos&&RW.Photos.on)offPhotos=RW.Photos.on(function(){
        if(closed)return;
        var grp=catalogGroups().filter(function(g){return g.kind==="photos";})[0],i=0;
        cardsMade.forEach(function(c){if(c.p.kind!=="photos")return;var p=c.featured?grp.items[0]:grp.items[i++];if(p&&JSON.stringify(p)!==JSON.stringify(c.p)){unmount(c);c.p=p;labelEntry(c);}});
        queue();
      });
      queue();RW.tween(.20,"out",function(q){sheet.style.opacity=q;});
    }
    function closeAdd() { if (!st.add) return; var a = st.add; st.add = null; a.el.style.pointerEvents="none"; RW.tween(0.15, "in", function (q) { a.el.style.opacity = 1 - q; }, function () { a.close(); }); }
    function pickAdd(k) {
      if (!st.add || st.leaving) return;
      st.add.close(); st.add = null;
      clearPreview(); recIndex = 0;
      var p=typeof k==="object"?k:null;if(p)k=p.kind;
      var id = RW.newFaceId(k), at = Math.min(App.faces.length, st.index + 1);st.newFaceId=id;st.newPreset=p;st.newOriginalIndex=st.index;
      if(p)RW.FaceCatalog.apply(id,p);
      App.faces.splice(at, 0, id);
      st.index = at; st.q = 1; st.offset = 0;
      if (st.sp.q) st.sp.q._stop();
      if (st.sp.offset) st.sp.offset._stop();
      for (var key in cards) { if (cards[key].sp) cards[key].sp._stop(); cards[key].slot = App.faces.indexOf(key); }
      card(id, at); setTitle(); prepare(1); App.pagerEl.style.visibility = "hidden";
      // Configure the new face before activating it. Done returns to the gallery.
      var tabs = TABS[k] || [];
      if (tabs.length) {
        st.editing = true; st.e = 1; recUI.style.display = "none"; place();
        openEditor(GRIDK[k] && tabs.indexOf("WIDGETS") >= 0 ? "WIDGETS" : null);
      } else { RW.save("faces",App.faces);st.newFaceId=null;st.editing = false; st.e = 0; place(); }
      prepareSoon();
    }

    /* ---- touches ---- */
    L.down = function (p, target) {
      if (st.leaving) return IDLE_TR;
      if (st.add) return st.add.down(p, target);
      if (st.ed) return st.ed.down(p, target);
      if (st.editing) return IDLE_TR;
      if (target && target.closest && target.closest(".fg-btn, .fg-layout-rail")) return null;
      return track(p);
    };
    L.close = function () { if(st.add){closeAdd();return;}if(st.newFaceId){discardNew();return;}clearPreview();recIndex=0;enterFace(); };
    L.relayout = function () { if(st.newFaceId)discardNew();finish(); };
    L.openAdd = openAdd; L.customize = customize; L.setRemove = setRemove; L.goIndex = goIndex; L.enterFace = enterFace;
    L.editor = function () { return st.ed; };

    App.push(L);
    prepare(1);
    if (o.editor) {
      st.q = 1; st.e = 1; st.editing = true; place(); App.pagerEl.style.visibility = "hidden";
      openEditor(o.editor === true ? null : o.editor);
      prepareSoon();
    } else {
      place();
      RW.perf.begin("gallery");
      setTimeout(function () { anim("q", 1, [0.28, 0.95], 0, function () { RW.perf.end(); if (!st.leaving) App.pagerEl.style.visibility = "hidden"; prepare(2); }); }, 34);
    }
    return L;
  };

  /* ================= the editor (FaceEditor) =================
     Tabs with the selected one centred; the face as a card with a white ring outside its corners; the options beside it (under it
     upright): swatches, style choices, or on WIDGETS the face's own cells (tap to select, drag to move) with sizes, the catalogue
     (the same one as rearranging's Change…) and Remove; X / outlined Automatic / blue check at the foot. */
  var TABS = { homeCamera: ["STYLE","CAMERAS"], homeModular: ["STYLE","ROWS","WALLPAPER","WIDGETS"], homeModularPlus: ["STYLE","ROWS","WALLPAPER","WIDGETS"], photos: ["CLOCK","DEPTH","WIDGETS","ALBUM"], modular: ["COLOR","WIDGETS","STYLE"], analog: ["STYLE","BACKGROUND","NUMERALS","HANDS","SECONDS","SECTOR"], flow: ["COLOR","FONT","STYLE","RIM","MOTION","BACKGROUND","CUSTOM"], fade: ["DIAL","STYLE","COLOR"], clock: ["STYLE","COLOR","COMPLICATIONS"], calendar: ["COLOR","STYLE","FONT","HEADER"], weather:["STYLE"] };
  KINDS.forEach(function(k){TABS[k]=(TABS[k]||[]).concat(["DATE"]);});
  var TINT_KEY = { modular: "modular", analog: "numerals", flow: "flow", clock: "clock", calendar:"calendar" }, TINT_DEF = { clock: 5, modular: 5, flow: 4, analog: 0 };
  var SIZE_T = { small: window.RW.tr("Small"), wide: window.RW.tr("Wide"), medium: window.RW.tr("Medium"), large: window.RW.tr("Large") };
  var KIND_T = { thermostat: window.RW.tr("Thermostat"), clock: window.RW.tr("Clock"), homeApp: window.RW.tr("Home"), scene: window.RW.tr("Scene"), accessory: window.RW.tr("Accessory"), group: window.RW.tr("Group"), room: window.RW.tr("Room"), photo: window.RW.tr("Photo"), weather: window.RW.tr("Weather"),
    upNext: window.RW.tr("Up Next"), rotate: window.RW.tr("Rotating"), date: window.RW.tr("Date"), dial: window.RW.tr("Clock"), month: window.RW.tr("Month"), agenda: window.RW.tr("Agenda"), music: "Music", sun: window.RW.tr("Sunrise & Sunset") };
  function makeEditor(L, id, tabName, onDone) {
    var kind = RW.faceKind(id);
    P.inst = id;   // every pick below reads and writes this instance's own keys
    var W = RW.W, H = RW.H, portrait = H > W, f = faceFor(id), G = RW.Grid, isGrid = !!GRIDK[kind], tabs = TABS[kind] || [];
    var st = { tab: Math.max(0, tabName ? tabs.indexOf(tabName) : 0), sel: null, selEmpty: null, browse: null, search: "", moveMode:false, moveMessage:"" };
    if(isGrid){f.gridEditor=tabs[st.tab]==="WIDGETS";if(f.gridEditor)f.render(false);}
    var root = RW.el("div", "fx hf-focused-editor"), cardEl = RW.el("div", "fx-card"), holder = RW.el("div", "fx-holder"), ring = RW.el("div", "fx-ring"), ov = RW.el("div", "fx-ov"), tabsEl = RW.el("div", "fx-tabs"), side = RW.el("div", "fx-side");
    cardEl.appendChild(holder); holder.appendChild(f.el); holder.style.width = px(W); holder.style.height = px(H);
    root.appendChild(cardEl); root.appendChild(ring); root.appendChild(ov); root.appendChild(tabsEl); root.appendChild(side);
    L.el.appendChild(root);
    var ed = { kind: id, root: root }, card, s;
    f.live = true;
    var timer = f instanceof XFace ? setInterval(function () { f.tick(new Date()); }, 1000) : null;
    function tabNow() { return tabs[st.tab] || ""; }
    function widgets() { return isGrid && tabNow() === "WIDGETS"; }
    function hasPanel() { return widgets() || tabNow() === "CAMERAS" || tabNow()==="ALBUM"; }
    function editorGeometry(W,H,scale,tab,isWidePanel){
      // Keep the control area to the right of the preview, including portrait.
      var pad=Math.max(12/scale,H*.028),gap=Math.max(16/scale,H*.035);
      var availableW=W-pad*2-gap, wanted=(tab==="COLOR"||ANALOG_CHANNELS[tab])?Math.max(78/scale,Math.min(118/scale,W*.15)):
        isWidePanel?Math.max(170/scale,Math.min(W*.38,360/scale)):Math.max(132/scale,Math.min(W*.25,255/scale));
      var rail=Math.min(wanted,availableW*.46), left=availableW-rail, maxH=H*.68;
      var size=Math.min(left/W,maxH/H),w=W*size,h=H*size, y=H*.49-h/2,x=pad+(left-w)/2;
      return {card:{x:x,y:y,w:w,h:h},scale:size,panel:{x:pad+left+gap,y:Math.max(H*.17,y),w:rail,h:Math.max(44/scale,H*.84-Math.max(H*.17,y))}};
    }
    var panel;
    function layout() {
      clearRingFlight();
      var geo=editorGeometry(W,H,RW.S,kind==="fade"?"COLOR":(!isGrid&&kind!=="homeCamera"?"STYLE":tabNow()),hasPanel());s=geo.scale;card=geo.card;panel=geo.panel;
      if(!hasPanel()){panel.y=H*.16;panel.h=H*.66;}
      ring.setAttribute("aria-hidden","true");
      st.r = cardRadius(kind, W, H) * s;
      RW.box(cardEl, card.x, card.y, card.w, card.h); cardEl.style.borderRadius = px(st.r);
      var hs = holder.style; hs.webkitTransform = hs.transform = "scale(" + s.toFixed(4) + ")";
      RW.box(ring, card.x - 6.5, card.y - 6.5, card.w + 13, card.h + 13); ring.style.borderRadius = px(st.r + 6.5); ring.style.borderWidth = px(3);
    }
    var tabDock=null,tabTimer=null,tabProgram=0,tabTouch=false,tabStep=0,ringGhost=null,ringTimer=null;
    function drawTabs() {
      var first=!tabDock;
      var fs=Math.max(12/RW.S,Math.min(H*.025,22/RW.S)),step=Math.max(96/RW.S,Math.min(W*.28,H*.205)),bh=Math.max(44/RW.S,fs*1.5+12),tw=W*.90;
      tabStep=step*RW.S;
      if(!tabDock){
        tabDock=RW.el("div","hf-editor-category-track");tabDock.setAttribute("role","tablist");tabDock.setAttribute("aria-label",RW.tr("Customize face"));tabsEl.appendChild(tabDock);
        tabs.forEach(function(t,i){var e=RW.el("button","fx-tab");e.textContent=RW.tr(t);e.type="button";e.setAttribute("role","tab");e.setAttribute("data-tab",t);e.style.width=px(step);e.style.height=px(bh);e.style.fontSize=px(fs);e.addEventListener("click",function(ev){ev.stopPropagation();select(i);});e.addEventListener("keydown",function(ev){var k=ev.key,next=k==="ArrowRight"?i+1:k==="ArrowLeft"?i-1:k==="Home"?0:k==="End"?tabs.length-1:null;if(next!==null){ev.preventDefault();select(Math.max(0,Math.min(tabs.length-1,next)));tabDock.children[st.tab].focus();}});tabDock.appendChild(e);});
        function settleTabs(){clearTimeout(tabTimer);if(tabTouch)return;tabTimer=setTimeout(function(){if(!root.parentNode)return;if(Date.now()<tabProgram){settleTabs();return;}select(Math.max(0,Math.min(tabs.length-1,Math.round(tabDock.scrollLeft/tabStep))));},170);}
        tabDock.addEventListener("scroll",settleTabs,{passive:true});tabDock.addEventListener("touchstart",function(){tabTouch=true;tabProgram=0;clearTimeout(tabTimer);},{passive:true});
        function endTab(){tabTouch=false;settleTabs();}tabDock.addEventListener("touchend",endTab,{passive:true});tabDock.addEventListener("touchcancel",endTab,{passive:true});
        tabDock.addEventListener("wheel",function(){tabProgram=0;},{passive:true});tabDock.addEventListener("touchmove",function(e){e.stopPropagation();},{passive:true});
      }
      RW.box(tabDock,(W-tw)/2,H*.10-bh/2,tw,bh);tabDock.style.setProperty("--hf-category-pad",px(Math.max(0,(tw-step)/2)));
      Array.prototype.forEach.call(tabDock.children,function(e,i){var on=i===st.tab;e.setAttribute("aria-selected",on?"true":"false");e.setAttribute("aria-pressed",on?"true":"false");e.tabIndex=on?0:-1;RW.toggleClass(e,"on",on);});
      var target=st.tab*tabStep,reduced=document.documentElement.classList.contains("reduce")||(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      tabProgram=Date.now()+420;
      if(!first&&!reduced&&tabDock.scrollTo){try{tabDock.scrollTo({left:target,behavior:"smooth"});return;}catch(e){}}
      tabDock.scrollLeft=target;
    }
    function clearRingFlight(){clearTimeout(ringTimer);if(ringGhost&&ringGhost.parentNode)ringGhost.parentNode.removeChild(ringGhost);ringGhost=null;ring.classList.remove("hf-ring-next","hf-ring-prev");ring.style.transform="";}
    function ringFlight(dir,old){
      clearRingFlight();if(!dir||document.documentElement.classList.contains("reduce")||window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
      ringGhost=RW.el("div","fx-ring hf-ring-ghost "+(dir>0?"hf-ring-out-next":"hf-ring-out-prev"));RW.box(ringGhost,old.x-6.5,old.y-6.5,old.w+13,old.h+13);ringGhost.style.borderRadius=px(old.r+6.5);ringGhost.setAttribute("aria-hidden","true");root.appendChild(ringGhost);
      void ring.offsetWidth;ring.classList.add(dir>0?"hf-ring-next":"hf-ring-prev");ringTimer=setTimeout(clearRingFlight,340);
    }
    function select(i) {
      i=Math.max(0,Math.min(tabs.length-1,i));if(i===st.tab||!tabs.length)return;
      if(st.wheel)st.wheel.flush();var dir=RW.FaceWheel.direction(st.tab,i),old={x:card.x,y:card.y,w:card.w,h:card.h,r:st.r};
      st.tab = i; st.browse = null; st.search = "";st.moveMode=false;st.moveMessage="";
      if(isGrid){f.gridEditor=widgets();f.render(false);}
      layout(); drawTabs(); drawSide(); drawOverlay();ringFlight(dir,old);RW.haptic();
    }
    // the foot: X, Automatic, check (12.5% H discs, 5% H from the edges, at 90.3% H)
    var D = Math.max(44/RW.S,Math.min(58/RW.S,H*.07)), rowY = H * 0.944;
    var bok = glassBtn("fg-round fx-btn fx-done", icon("checkmark", RW.n(D * 0.4)), D); RW.box(bok, W - H * 0.05 - D, rowY - D / 2); bok.setAttribute("data-act", "done"); bok.title = RW.tr("Done"); bok.setAttribute("role","button"); bok.setAttribute("aria-label",RW.tr("Done")); bok.tabIndex = 0;
    bok.addEventListener("keydown", function(ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); ev.stopPropagation(); if(st.wheel)st.wheel.flush();onDone(); } });
    var autoW=Math.max(118/RW.S,Math.min(W*.48,H*.21));var auto = RW.el("div", "fx-btn fx-auto"); RW.box(auto,W/2-autoW/2,rowY-D/2,autoW,D);
    auto.style.borderRadius=px(D/2);auto.style.fontSize=RW.pxText(H*.020,15);auto.style.lineHeight=px(D-2);
    auto.setAttribute("role","button");auto.setAttribute("aria-haspopup","menu");auto.tabIndex=0;
    var appearanceSupported=["fade","flow","analog","calendar","clock","modular"].indexOf(kind)>=0, pop=null;
    var originalAppearance=RW.FaceAppearance.get(id);
    function drawAuto(){auto.innerHTML=icon("circle.lefthalf.filled",RW.n(H*.022))+" "+RW.FaceAppearance.label(id);auto.setAttribute("aria-expanded",!!pop);}
    function closePop(){if(pop&&pop.parentNode)pop.parentNode.removeChild(pop);pop=null;drawAuto();}
    function openPop(){if(pop){closePop();return;}pop=RW.el("div","hv-appearance-catcher");
      var menu=RW.el("div","hv-appearance-menu",RW.tr('<h3>Appearance</h3>'));
      menu.setAttribute("role","menu");
      [["auto","Automatic"],["dark","Dark"],["light","Light"]].forEach(function(v){
        var b=RW.el("button","",'<span>'+(RW.FaceAppearance.get(id)===v[0]?"✓":"")+'</span>'+RW.tr(v[1]));
        b.type="button";b.setAttribute("role","menuitemradio");b.setAttribute("aria-checked",RW.FaceAppearance.get(id)===v[0]);
        b.onclick=function(e){e.stopPropagation();RW.FaceAppearance.set(id,v[0]);closePop();rebuild();drawSide();};menu.appendChild(b);
      });pop.appendChild(menu);root.appendChild(pop);pop.onclick=function(e){if(e.target===pop)closePop();};drawAuto();
    }
    drawAuto();auto.style.display=appearanceSupported?"":"none";
    bok.addEventListener("click",function(ev){ev.stopPropagation();if(st.wheel)st.wheel.flush();onDone();});
    auto.onclick=function(ev){ev.stopPropagation();openPop();};auto.onkeydown=function(ev){if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();openPop();}};
    var cancel=glassBtn("fg-round fx-btn",icon("xmark",RW.n(D*.4)),D);RW.box(cancel,H*.05,rowY-D/2);cancel.setAttribute("role","button");cancel.tabIndex=0;cancel.setAttribute("aria-label",RW.tr("Cancel changes"));
    // Track only edits made through this editor, not unrelated application state.
    var before={},oldSet=P.set,oldTint=P.setTint;
    P.set=function(k,v){if(P.inst===id&&!Object.prototype.hasOwnProperty.call(before,k))before[k]=P.get(k,null);oldSet(k,v);};
    var initialTint=RW.load("faceTint",null),initialRows=RW.load("rows."+id,null),initialWall=RW.load("wallpaperFace."+id,null),initialSuggestion=RW.load("suggestion."+id,null),initialGrid=isGrid?G.clone(f.draft||G.store.get(id)):null;
    function cancelEdit(){P.inst=id;Object.keys(before).forEach(function(k){oldSet(k,before[k]);});RW.save("faceTint",initialTint);RW.FaceAppearance.set(id,originalAppearance);if(initialGrid){RW.save("rows."+id,initialRows);RW.save("wallpaperFace."+id,initialWall);f.save(initialGrid);RW.save("suggestion."+id,initialSuggestion);}rebuild();onDone(true);}
    cancel.onclick=function(e){e.stopPropagation();cancelEdit();};cancel.onkeydown=function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();cancelEdit();}};
    root.appendChild(auto);root.appendChild(bok);root.appendChild(cancel);

    /* ---- the column beside the card ---- */
    function panelFrame(){return panel;}
    function rebuild() { if(f._stopPreviewSweep)f._stopPreviewSweep();f.build(); if (!f.live) f.live = true; drawOverlay(); }
    var albumPath=[],albumBrowse=null,albumBusy=false,albumError="",albumRequest=0,albumRefreshed=false,albumSource=null,albumImportMessage="";
    function drawAlbum(){
      var box=fadeRail("hv-album-panel"),al=albumSource||P.album()||"all",folder=P.get("photoFolder",null),pick=P.get("photoPick",null);
      function row(label,attr,active,sym){return '<button type="button" class="hv-album-row" '+attr+' aria-pressed="'+!!active+'">'+icon(sym,19)+'<span>'+RW.esc(RW.tr(label))+'</span></button>';}
      var h='<div class="hv-album-sources">'+photoAlbums().map(function(a){return row(a[1],'data-source="'+a[0]+'"',al===a[0],a[0]==="cameras"?"video":a[0]==="ha"?"folder":"photo");}).join("")+'</div>';
      if(al==="ha"){
        h+='<div class="hv-album-heading">'+(albumPath.length?RW.esc(albumPath[albumPath.length-1].title):RW.esc(RW.tr("Media albums")))+'</div>';
        if(albumPath.length)h+=row("Back",'data-folder-back="1"',false,"chevron.left");
        if(albumBusy)h+='<p class="hv-album-message">'+RW.esc(RW.tr("Loading…"))+'</p>';
        else if(albumError)h+='<p class="hv-album-message">'+RW.esc(albumError)+'</p>'+row("Retry",'data-folder-retry="1"',false,"arrow.clockwise");
        else if(albumBrowse){
          if(albumPath.length)h+=row("Use this album",'data-use-folder="1"',!!folder&&folder.id===albumBrowse.id&&!pick,"checkmark.circle");
          h+=albumBrowse.folders.map(function(c,i){return row(c.title,'data-folder="'+i+'"',false,"folder");}).join("");
          if(!albumBrowse.folders.length&&!albumBrowse.images.length)h+='<p class="hv-album-message">'+RW.esc(RW.tr("No images in this album"))+'</p>';
        }
      }
      var listing=al==="ha"&&albumBrowse?{id:albumBrowse.id,title:albumBrowse.title}:folder;
      var items=photoSources(al,listing);
      if(al!=="ha"||albumBrowse&&albumPath.length){
        if(items.length){
          h+=row("Rotate all",'data-photo-all="1"',!pick&&(al!=="ha"||folder&&listing&&folder.id===listing.id),"arrow.clockwise");
          h+='<div class="hv-album-grid">'+items.map(function(x,i){return '<button type="button" class="hv-album-image" data-photo-index="'+i+'" aria-pressed="'+(pick===x.id)+'" aria-label="'+RW.esc(x.name||x.id)+'" title="'+RW.esc(x.name||x.id)+'"><img loading="lazy" alt="" src="'+RW.esc(x.thumb||x.url)+'"><span>'+RW.esc(x.name||x.id)+'</span></button>';}).join("")+'</div>';
        }else if(!albumBusy)h+='<p class="hv-album-message">'+RW.esc(RW.tr("No pictures available"))+'</p>';
      }
      if(albumImportMessage)h+='<p class="hv-album-message" role="status">'+RW.esc(albumImportMessage)+'</p>';
      if(al==="local"||al==="all")h+='<label class="hv-album-import">'+icon("plus",19)+' '+RW.esc(RW.tr("Import photos"))+'<input type="file" accept="image/*" multiple></label>';
      box.innerHTML=h;side.appendChild(box);
      function update(){if(!root.parentNode||tabNow()!=="ALBUM")return;var y=box.scrollTop;drawSide();var n=side.querySelector(".fx-panel");if(n)n.scrollTop=y;}
      function browse(){
        var req=++albumRequest,at=albumPath[albumPath.length-1];albumBusy=true;albumError="";albumBrowse=null;update();
        RW.Photos.browse(at&&at.id).then(function(b){if(req!==albumRequest)return;albumBrowse=b;
          return at?RW.Photos.faceFolder(b.id,b.title):null;
        }).then(function(){if(req!==albumRequest)return;albumBusy=false;update();},function(e){if(req!==albumRequest)return;albumBusy=false;albumError=e.message||RW.tr("Media unavailable");update();});
      }
      function choose(source,photo,fo){
        P.inst=id;albumSource=source;P.set("photoAlbum",source);P.set("photoPick",photo||null);P.set("photoFolder",fo||null);rebuild();update();
      }
      box.addEventListener("click",function(e){
        var b=e.target.closest("[data-source],[data-folder],[data-folder-back],[data-folder-retry],[data-use-folder],[data-photo-index],[data-photo-all]");if(!b)return;e.stopPropagation();
        if(b.hasAttribute("data-source")){
          var source=b.getAttribute("data-source");if(source==="ha"){if(al!=="ha"){albumSource=source;albumPath=[];albumBrowse=null;}browse();}else{albumRequest++;albumBrowse=null;albumBusy=false;choose(source,null,null);}return;
        }
        if(b.hasAttribute("data-folder")){var c=albumBrowse&&albumBrowse.folders[+b.getAttribute("data-folder")];if(c){albumPath.push(c);browse();}return;}
        if(b.hasAttribute("data-folder-back")){albumPath.pop();browse();return;}
        if(b.hasAttribute("data-folder-retry")){browse();return;}
        var fo=al==="ha"?listing:null;
        if(b.hasAttribute("data-photo-index")){var x=items[+b.getAttribute("data-photo-index")];if(x)choose(al,x.id,fo);}
        else choose(al,null,fo);
      });
      box.addEventListener("change",function(e){if(e.target.type!=="file")return;var files=e.target.files;albumImportMessage=RW.tr("Importing photos…");var work=RW.Photos.addFiles(files);update();work.then(function(r){albumImportMessage=r.failed?(r.error||RW.tr("Some photos could not be imported")):RW.tr("Photos imported");if(root.parentNode&&tabNow()==="ALBUM"){P.inst=id;rebuild();update();}},function(e){albumImportMessage=e.message||RW.tr("Import failed");update();});});
      if(!albumRefreshed&&RW.Photos){albumRefreshed=true;RW.Photos.refresh().then(update);}
      if(al==="ha"&&!albumBrowse&&!albumBusy&&!albumError&&RW.Photos){if(folder&&!albumPath.length)albumPath=[folder];browse();}
    }
    function drawSide() {
      P.inst = id;
      if(st.wheel){st.wheel.dispose();st.wheel=null;}side.innerHTML = ""; st.sw = null;
      var t = tabNow();
      if(t==="ALBUM"&&kind==="photos"){drawAlbum();return;}
      
      if (kind==="analog" && ANALOG_CHANNELS[t]) { drawAnalogSwatches(ANALOG_CHANNELS[t]); return; }
      if(kind==="fade"&&t!=="DATE"){if(t==="COLOR")drawFadeColors();else drawFadeOptions(t);return;}
      if (t === "COLOR") { drawSwatches(); return; }
      if(kind==="flow"&&t==="CUSTOM"){drawFlowCustom();return;}
      if (widgets()) { drawWidgetPanel(); return; }
      if (!t) return;
      var pf = panelFrame(), narrow = pf.w < 170, box = RW.el("div", "fx-panel rw-scroll hv-vertical-options");
      RW.box(box, pf.x, pf.y, pf.w, pf.h);
      box.addEventListener("touchmove", function (ev) { ev.stopPropagation(); }, { passive: true });
      box.innerHTML = options(t, narrow, pf);
      box.addEventListener("click", optionClick);
      side.appendChild(box);
      if(!hasPanel()&&!(kind==="photos"&&t==="WIDGETS")&&t!=="WALLPAPER") {
        var query="[aria-pressed]",textOnly=!box.querySelector(".hv-visual-option,.hv-style-choice");
        st.wheel=RW.FaceWheel.mount(box,query+":not([data-reset]):not([data-wall-library]):not([data-wall-shared])",{text:textOnly,footer:"[data-reset],[data-depth-note]",label:RW.tr(t)});
      }
      if(kind==="analog"&&t==="STYLE"){var th=box.querySelectorAll("[data-astyle] .fx-ast");for(var i=0;i<th.length;i++){P.inst=id;var dim=(th[i].clientWidth||RW.n(96))/RW.S;FD.analogThumb(th[i],dim,dim,i,P.tint("numerals"));}}
    }
    function head(t) { return '<div class="fx-h" style="font-size:' + px(H * 0.018) + ';padding-top:' + px(H * 0.008) + ';margin-bottom:' + px(8) + '">' + RW.tr(t) + '</div>'; }
    /** Apple's outlined option capsule (the "Automatic" style); filled when it is on. */
    function opt(title, on, data, sym, half) {
      var h = H * 0.0605;
      return '<button type="button" class="fx-opt' + (on ? " on" : "") + (half ? " half" : "") + '" ' + data + ' aria-pressed="'+!!on+'" style="min-height:' + px(h - 4) + ';margin-bottom:' + px(H * 0.018) + ';font-size:' + px(20) + ';line-height:' + px(24) + ';padding:' + px((h - 28) / 2) + " " + px(14) + ';border-radius:' + px(h / 2) + ';border-width:' + px(2) + '">' +
        (sym ? '<span class="xf-ic">' + icon(sym, RW.n(H * 0.022)) + '</span> ' : "") + RW.esc(title) + '</button>';
    }
    function visualChoice(title,on,data,art,cls){
      return '<button type="button" class="hv-visual-option '+(cls||"")+'" '+data+' title="'+RW.esc(RW.tr(title))+'" aria-label="'+RW.esc(RW.tr(title))+'" aria-pressed="'+on+'"><span class="hv-option-art">'+art+'</span><span class="hv-option-name">'+RW.esc(RW.tr(title))+'</span></button>';
    }
    function miniDial(key){
      var vals=key==="roman"?["XII","III","VI","IX"]:key==="ticks"?["·","·","·","·"]:key==="minimal"?["","","",""]:["12","3","6","9"];
      return '<span class="hv-mini-dial '+key+'">'+vals.map(function(v,i){return '<b class="hv-mini-mark m'+i+'">'+v+'</b>';}).join("")+'<i></i><em></em></span>';
    }
    function options(t, narrow, pf) {
      var h = "";
      if(t==="DATE"){var show=RW.dateComplication(id);h+=visualChoice("Date",show,'data-date-complication="true"','<span class="hv-mini-date">28</span>')+visualChoice("No Date",!show,'data-date-complication="false"','<span class="hv-mini-date">—</span>');}
      else if (kind === "homeCamera" && t === "STYLE") {
        h+=[[1,"Single camera"],[4,"Four cameras"],[9,"Up to nine cameras"]].map(function(v){return opt(RW.tr(v[1]),P.get("cameraLimit",9)===v[0],'data-face-option="cameraLimit" data-face-value="'+v[0]+'"');}).join("");
      } else if (kind === "homeCamera" && t === "CAMERAS") {
        P.inst=id;var hidden=P.get("hiddenCameras",[]);
        h += head(RW.tr("Tap a camera to show or hide it"));
        h += (Home.cameras || []).map(function (c) { return opt(c.name || c.id, hidden.indexOf(c.id) < 0, 'data-camera-toggle="' + RW.esc(c.id) + '"', hidden.indexOf(c.id) < 0 ? "checkmark.circle.fill" : "circle"); }).join("");
      } else if ((kind === "homeModular" || kind === "homeModularPlus") && t === "WALLPAPER") {
        h += head(RW.tr("WALLPAPER")) + '<div class="hv-face-wall-preview" style="background-image:url('+RW.esc(RW.Wall.src(RW.wallpaper(id)))+')"></div>' + opt(RW.tr("Browse Wallpapers"),false,'data-wall-library="1"',"photo") + opt(RW.tr("Use Shared Wallpaper"),false,'data-wall-shared="1"',"checkmark.circle");
      } else if ((kind === "homeModular" || kind === "homeModularPlus") && t === "STYLE") {
        var rowsC = G.rowChoices[kind], cur = G.homeRows(id);
        var mat=P.get("homeTileMaterial."+kind,"glass");
        h += head(RW.tr("TILE SURFACE")) + [["glass","Glass"],["soft","Soft tint"],["outline","Outline"]].map(function(k){return visualChoice(k[1],mat===k[0],'data-material="'+k[0]+'"','<span class="hv-mini-tiles '+k[0]+'"><i></i><i></i><i></i><i></i></span>');}).join("");
        h += opt(window.RW.tr("Reset Layout"), false, 'data-reset="1"', "arrow.uturn.backward");
      } else if ((kind === "homeModular" || kind === "homeModularPlus") && t === "ROWS") {
        var rowsC=G.rowChoices[kind],cur=G.homeRows(id);
        h += rowsC.map(function (n) { return opt(n + window.RW.tr(" Rows"), cur === n, 'data-rows="' + n + '"', null, true); }).join("");
      } else if (kind === "modular" && t === "STYLE") {
        var dial = P.get("modularDial", "numbers");
        h += head(RW.tr("DIAL")) + [["numbers","Numbers"],["ticks","Ticks"],["quadrant","Quarter numerals"],["roman","Roman numerals"],["minimal","Minimal marks"]].map(function(k){return visualChoice(k[1],dial===k[0],'data-dial="'+k[0]+'"',miniDial(k[0]));}).join("");
        h += head(RW.tr("LAYOUT")) + opt(window.RW.tr("Reset Layout"), false, 'data-reset="1"', "arrow.uturn.backward");
      } else if (kind === "photos" && t === "CLOCK") {
        h += visualChoice(RW.tr("Large"),P.clockLarge(),'data-pclock="large"','<span class="hv-mini-photo large">10:09</span>')+visualChoice(RW.tr("Small"),!P.clockLarge(),'data-pclock="small"','<span class="hv-mini-photo small">10:09</span>');
      } else if (kind === "photos" && t === "DEPTH") {
        // Depth Effect: a live before/after over the photo (the preview is the face itself), for this photo or the rotation;
        // the wheel's footer says what became of it for the photo shown
        P.inst = id; var pick = P.get("photoPick", null), onD = pick ? IMPL.photos.depthWanted({ id: pick }) : !!P.get("photoDepth", false);
        h += visualChoice(RW.tr("Original"),!onD,'data-pdepth="0"','<span class="hv-mini-depth"><i class="a"></i><i class="b"></i><b class="num">10:09</b></span>')+visualChoice(RW.tr("Depth Effect"),onD,'data-pdepth="1"','<span class="hv-mini-depth on"><i class="a"></i><i class="b"></i><b class="num">10:09</b></span>');
        h += '<div class="hv-depth-status" data-depth-note="1" style="font-size:' + px(Math.max(12, H * 0.016)) + ';line-height:1.35;margin:-' + px(H * 0.004) + ' 0 ' + px(H * 0.018) + '">' + RW.esc(depthStatusText(f.st && f.st.depthStatus, onD, !pick)) + '</div>';
      } else if (kind === "photos" && t === "WIDGETS") {
        var on = P.photoWidgets(), rh = H * 0.058;
        h += PHOTO_W.map(function (w) {
          var o = on.indexOf(w[0]) >= 0;
          return '<div class="fx-pw' + (o ? " on" : "") + (portrait ? " half" : "") + '" data-pw="' + w[0] + '" style="height:' + px(rh - 4) + ';line-height:' + px(rh - 4) + ';border-radius:' + px(H * 0.029) + ';margin-bottom:' + px(H * 0.018) + ';font-size:' + px(Math.max(20, H * 0.022)) + ';padding:0 ' + px(12) + ';border-width:' + px(2) + '">' +
            '<span class="xf-ic">' + icon(w[2], RW.n(H * 0.022)) + '</span> ' + w[1] + '<span class="fx-chk">' + icon(o ? "checkmark.circle.fill" : "circle", RW.n(H * 0.024)) + '</span></div>';
        }).join("");
      } else if (kind === "flow" && ["FONT","STYLE","RIM","MOTION","BACKGROUND"].indexOf(t)>=0) {
        P.inst=id; var fo=flowOptions();
        function choices(key,heading,items,selected) {
          return head(heading)+'<div class="hv-flow-choices">'+items.map(function(it){
            if(key==="flowFont"){var d=flowOptions();d.motion=false;d.font=it[0];return visualChoice(it[1],it[0]===selected,'data-flow-option="'+key+'" data-flow-value="'+it[0]+'"','<span class="hf-font-sample">'+RW.FlowArt.render(100,100,"10","09",0,flowTint(),"font-"+it[0]+"-"+(++flowInstance),d)+'</span>');}
            if(key!=="flowMotion")return visualChoice(it[1],it[0]===selected,'data-flow-option="'+key+'" data-flow-value="'+it[0]+'"','<span class="hv-mini-flow '+(String(it[0])==="flat"?"flat":String(it[0])==="dark"?"dark":"")+'" style="--mini-rim:'+(key==="flowRim"?it[0]:1.5)+'px"><i>10</i><i>09</i></span>');
            return '<button type="button" class="hv-flow-option" data-flow-option="'+key+'" data-flow-value="'+it[0]+'" aria-pressed="'+(it[0]===selected)+'">'+RW.esc(RW.tr(it[1]))+'</button>';
          }).join("")+'</div>';
        }
        if(t==="FONT")h+=choices("flowFont",RW.tr("Font"),[["sculpted","Sculpted"],["linear","Linear"],["rounded","Rounded"]],P.get("flowFont","sculpted"));
        if(t==="STYLE")h+=choices("flowMaterial",RW.tr("Finish"),[["glass","Glass"],["flat","Flat"]],fo.material);
        if(t==="RIM")h+=choices("flowRim",RW.tr("Glass rim"),[[0.75,"Fine"],[1.5,"Medium"],[2.25,"Defined"]],fo.rim);
        if(t==="MOTION")h+=choices("flowMotion",RW.tr("Light movement"),[[true,"On"],[false,"Off"]],fo.motion);
        if(t==="BACKGROUND")h+=choices("flowBackground",RW.tr("Background"),[["ambient","Ambient"],["dark","Dark"]],fo.background);
      } else if (kind === "clock" && t === "STYLE") {
        h+=[["classic","Classic","10:09"],["stacked","Stacked","10<br>:09"],["editorial","Editorial","10:09"]].map(function(v){return visualChoice(RW.tr(v[1]),clockLayout()===v[0],'data-face-option="digitalLayout" data-face-value="'+v[0]+'"','<span class="hf-mini-digital '+v[0]+'">'+v[2]+'</span>');}).join("");
      } else if(kind==="clock"&&t==="COMPLICATIONS"){
        h+=[["none","None"],["date","Date"],["weather","Weather"],["dateWeather","Date & weather"],["next","Next event"]].map(function(v){return opt(RW.tr(v[1]),digitalInfo()===v[0],'data-face-option="digitalInfo" data-face-value="'+v[0]+'"');}).join("");
      } else if(kind==="weather"&&t==="STYLE"){
        h+=[["station","Conditions"],["hourly","Hourly forecast"],["daily","Daily forecast"],["temperature","Temperature only"],["dashboard","Detailed forecast"]].map(function(v){return opt(RW.tr(v[1]),weatherMode()===v[0],'data-face-option="weatherLayout" data-face-value="'+v[0]+'"');}).join("");
      } else if (kind === "calendar" && ["STYLE","FONT","HEADER"].indexOf(t)>=0) {
        var cw=P.get("calendarWeight","regular"),cl=P.get("calendarLayout","month"),ch=P.get("calendarHeader","month");
        if(t==="STYLE")h+=[["month","Month view"],["date","Date only"]].map(function(v){return opt(RW.tr(v[1]),cl===v[0],'data-face-option="calendarLayout" data-face-value="'+v[0]+'"');}).join("");
        if(t==="FONT")h+=[["regular","Regular"],["bold","Bold"],["serif","Serif"]].map(function(v){return visualChoice(RW.tr(v[1]),cw===v[0],'data-calendar-weight="'+v[0]+'"','<span class="hv-mini-date '+v[0]+'">27</span>');}).join("");
        if(t==="HEADER")h+=[["month","Month"],["weekday","Weekday"],["weekdayTime","Weekday & time"]].map(function(v){return opt(RW.tr(v[1]),ch===v[0],'data-face-option="calendarHeader" data-face-value="'+v[0]+'"');}).join("");
      } else if (kind === "analog" && t === "STYLE") {
        var as = P.analogStyle();
        h += '<div class="hv-style-grid">' + ANALOG_STYLES.map(function(name,i){
          return '<button type="button" class="hv-style-choice'+(i===as?" on":"")+'" data-astyle="'+i+'" aria-pressed="'+(i===as)+'"><span class="fx-ast hv-style-thumb" style="width:'+px(96)+';height:'+px(96)+'"></span><span>'+RW.esc(RW.tr(name))+'</span></button>';
        }).join("")+'</div>';
      } else if(kind==="analog"&&t==="SECTOR"){
          var sec=P.get("analogSector","auto");
          h+=head(RW.tr("Visible hours"))+[["auto","Automatic"],["first","12–4"],["second","4–8"],["third","8–12"]].map(function(v){return opt(v[1],sec===v[0],'data-analog-sector="'+v[0]+'"');}).join("");
      }
      return '<div style="padding:' + px(8) + " " + px(3) + '">' + h + '</div>';
    }
    function optionClick(ev) {
      var t = ev.target.closest ? ev.target.closest("[data-rows],[data-wall],[data-wall-photo],[data-wall-add],[data-wall-library],[data-wall-shared],[data-material],[data-reset],[data-dial],[data-pclock],[data-pw],[data-astyle],[data-camera-toggle],[data-flow-option],[data-calendar-weight],[data-analog-sector],[data-date-complication],[data-face-option],[data-pdepth]") : null;
      if (!t) return;
      ev.stopPropagation();
      var fromWheel=t.classList.contains("hf-wheel-item");
      P.inst = id;

      if(t.hasAttribute("data-analog-sector")&&kind==="analog"){
        var mode=t.getAttribute("data-analog-sector");
        if(["auto","first","second","third"].indexOf(mode)>=0){P.set("analogSector",mode);RW.selectAnalogStyle(id,8);rebuild();}
      }
      if(t.hasAttribute("data-calendar-weight")&&kind==="calendar"){P.set("calendarWeight",validOption(t.getAttribute("data-calendar-weight"),["regular","bold","serif"],"regular"));rebuild();}
      if(t.hasAttribute("data-face-option")){
        var key=t.getAttribute("data-face-option"),value=t.getAttribute("data-face-value"),allowed={
          clock:{digitalLayout:["classic","stacked","editorial"],digitalInfo:["none","date","weather","dateWeather","next"]},
          calendar:{calendarLayout:["month","date"],calendarHeader:["month","weekday","weekdayTime"]},
          weather:{weatherLayout:["station","hourly","daily","temperature","dashboard"]},
          homeCamera:{cameraLimit:["1","4","9"]}
        }[kind];
        if(allowed&&Object.prototype.hasOwnProperty.call(allowed,key)&&allowed[key].indexOf(value)>=0){P.set(key,key==="cameraLimit"?+value:value);if(key==="calendarHeader")P.set("calendarLayout","date");rebuild();}
      }
      if (t.hasAttribute("data-flow-option") && kind==="flow") {
        var key=t.getAttribute("data-flow-option"), val=t.getAttribute("data-flow-value");
        var values={flowFont:["sculpted","linear","rounded"],flowMaterial:["glass","flat"],flowRim:["0.75","1.5","2.25"],flowBackground:["ambient","dark"],flowMotion:["true","false"]};
        if(Object.prototype.hasOwnProperty.call(values,key) && values[key].indexOf(val)>=0) {
          P.set(key,key==="flowRim"?+val:key==="flowMotion"?val==="true":val);rebuild();
        }
      }
      if (t.hasAttribute("data-camera-toggle")) {
        var hidden = P.get("hiddenCameras", []).slice(), cameraId = t.getAttribute("data-camera-toggle"), cameraIndex = hidden.indexOf(cameraId);
        if (cameraIndex < 0) hidden.push(cameraId); else hidden.splice(cameraIndex, 1);
        P.set("hiddenCameras", hidden); rebuild();
      }
      if (t.hasAttribute("data-rows")) {
        RW.save("rows." + id, +t.getAttribute("data-rows"));
        // a suggested layout is made for the grid: it is made again for the new rows
        var sid = RW.load("suggestion." + id, null);
        if (sid) { var g = G.geometry(id, RW.W, RW.H), sg = (RW.Suggestions ? RW.Suggestions.layouts(kind, g.cols, g.rows, null, id) : G.suggestions(kind, g.cols, g.rows)).filter(function (x) { return x.id === sid; })[0]; if (sg) { G.store.set(id, sg.layout); RW.save("suggestion." + id, sid); } }
        rebuild();
      }
      if (t.hasAttribute("data-wall-library")) { RW.Wallpapers.open(id);return; }
      if (t.hasAttribute("data-wall-shared")) { RW.Wallpapers.useShared(id);P.inst=id;drawOverlay(); }
      if (t.hasAttribute("data-reset")) { G.store.reset(id); RW.save("suggestion." + id, null); rebuild(); }
      if (t.hasAttribute("data-material")) { P.set("homeTileMaterial."+kind,t.getAttribute("data-material")); rebuild(); }
      if (t.hasAttribute("data-dial")) { P.set("modularDial", t.getAttribute("data-dial")); rebuild(); }
      if (t.hasAttribute("data-pclock")) { P.set("photoClockLarge", t.getAttribute("data-pclock") === "large"); rebuild(); }
      if (t.hasAttribute("data-pdepth")) { P.inst = id; var pk = P.get("photoPick", null), kd = pk ? "photoDepth." + pk : "photoDepth"; P.set(kd, t.getAttribute("data-pdepth") === "1"); rebuild(); drawSide(); }
      if (t.hasAttribute("data-pw")) { var l = P.photoWidgets(), w = t.getAttribute("data-pw"), i = l.indexOf(w); if (i >= 0) l.splice(i, 1); else l.push(w); P.set("photoWidgets", l); IMPL.photos.widgets(f); }
      if(t.hasAttribute("data-date-complication")){P.set(dateKey(id),t.getAttribute("data-date-complication")==="true");rebuild();}
      if (t.hasAttribute("data-astyle") && RW.selectAnalogStyle(id,+t.getAttribute("data-astyle"))) rebuild();
      P.inst = id;
      if(fromWheel){RW.haptic();return;}
      var scroll = side.querySelector(".fx-panel"), y = scroll ? scroll.scrollTop : 0, x = scroll ? scroll.scrollLeft : 0;
      drawSide(); scroll = side.querySelector(".fx-panel"); if (scroll) {scroll.scrollTop=y;scroll.scrollLeft=x;}

    }

    /* ---- COLOR: Apple's swatch column (4.8% H discs on a 7.75% H pitch; the pick a 7.5% H disc in a 9% H ring). Tap or scrub. ---- */
    function tintNow() { P.inst = id; return P.tint(TINT_KEY[kind]); }
    var analogPairs=[["Green", "#3d945c", "#000000", "#ffffff", "#ffffff"], ["Mist", "#a8b9b7", "#344849", "#cbea9d"], ["Petal", "#d3b4bc", "#6b3544", "#f8d59d"], ["Dune", "#d2c3a8", "#584b37", "#a7f1dc"], ["Glacier", "#94b8d0", "#24475c", "#f1e0a4"], ["Lilac", "#b5afd2", "#40365e", "#bcefdc"], ["Graphite", "#818e97", "#24303a", "#f0ba83"], ["Pearl", "#e2e0d9", "#3b4146", "#d2ae57"], ["Sage", "#a9bfa0", "#344f42", "#e8cb78"], ["Clay", "#c58d76", "#582e27", "#f5d9ad"], ["Ink", "#9c9ea8", "#24232f", "#9de3ed"], ["Ocean", "#80a5aa", "#1e434b", "#e5bca0"], ["Amethyst", "#c0a3cb", "#553752", "#d4edbc"], ["Snow", "#f1f2f3", "#43484e", "#858b92"], ["Silver", "#c6c9ce", "#41464d", "#82868b"], ["Stone", "#999da2", "#303339", "#686c73"], ["Charcoal", "#676b72", "#e1e3e7", "#a5a8ae"], ["Midnight", "#3b414b", "#dce0e8", "#a8adb6"], ["Cerulean", "#8abce6", "#24496a", "#6084aa"], ["Indigo", "#777ab5", "#302f60", "#a3a5cd"], ["Orchid", "#bc9bcf", "#5f3b75", "#9f7cb8"], ["Rose", "#db9baa", "#773a4c", "#b67080"], ["Coral", "#e2a58b", "#763d29", "#bd7f68"], ["Amber", "#e5c16e", "#684b19", "#b08a3e"], ["Olive", "#abb581", "#465329", "#77854b"], ["Mint", "#9ecdbd", "#315c4c", "#6f9e8d"], ["Jade", "#77b6a0", "#225c4d", "#579585"], ["Ember", "#d77545", "#6e2e20", "#e4b07c"], ["Apricot", "#edbc94", "#75412d", "#ca8d6d"], ["Sea glass", "#8ac4b3", "#2b6053", "#70a58d"], ["Mulberry", "#bd8fa9", "#5d304c", "#e0b6ca"], ["Butter", "#ead791", "#6e582e", "#bda160"], ["Fog blue", "#b8cbdb", "#3c566b", "#91a9bc"], ["Blush", "#d4bfb8", "#832d37", "#e074a4"], ["Eucalyptus", "#94b39a", "#244735", "#fae0ca"], ["Smoke", "#a49796", "#453638", "#ffbba0"], ["Celadon", "#a5bcba", "#28464a", "#ebe9bc"], ["Sienna", "#d88961", "#692d22", "#f8db92"], ["Linen", "#ded3bf", "#685038", "#ec975b"]];
    function drawAnalogSwatches(channel){
      var pf=panelFrame(),cur=analogChannels()[channel],box=RW.el("div","fx-panel rw-scroll hv-colour-panel"),html="";
      RW.box(box,pf.x,pf.y,pf.w,pf.h);
      function colorHex(c){return "#"+c.map(function(n){return ("0"+n.toString(16)).slice(-2);}).join("");}
      var colors=[[255,255,255],[0,0,0]].concat(TINTS.slice(0,TWO_TONE_START).map(function(c){return c[0];}));
      if(cur&&!colors.some(function(c){return colorHex(c)===colorHex(cur);}))colors.unshift(cur);
      colors=colors.filter(function(c,i){return colors.findIndex(function(x){return colorHex(x)===colorHex(c);})===i;});
      html+='<button type="button" class="hv-palette-default" data-channel-color="default" aria-pressed="'+(!cur&&(channel!=="background"||tintNow()==null))+RW.tr('">Default</button>');
      var base=analogColors(P.analogStyle(),tintNow(),analogChannels());
      var defaultC=channel==="background"?base.field:channel==="numerals"?base.ink:channel==="hands"?(HANDS[P.analogStyle()]||{}).hand||base.ink:(HANDS[P.analogStyle()]||{}).second||base.ink;
      html+=RW.tr('<label class="hv-channel-custom">Custom<br><input type="color" aria-label="Custom ')+channel+' colour" value="'+colorHex(cur||defaultC)+'"></label><div class="hv-palette-grid">';
      var paired=false;
      if(channel==="background")analogPairs.forEach(function(t,i){
        var matched=!!cur&&colorHex(cur)===t[1]&&colorHex(analogChannels().numerals||[])===t[2];
        paired=paired||matched;
        html+='<button class="hv-palette-swatch" data-channel-color="pair'+i+'" aria-label="'+RW.esc(RW.tr(t[0]))+'" aria-pressed="'+matched+'"><span style="background:linear-gradient(135deg,'+t[1]+' 50%,'+t[2]+' 50%)"></span></button>';
      });
      colors.forEach(function(c){html+='<button type="button" class="hv-palette-swatch" data-channel-color="'+colorHex(c)+'" aria-label="'+colorHex(c)+'" aria-pressed="'+(!paired&&!!cur&&colorHex(cur)===colorHex(c))+'"><span style="background:'+rgb(c)+'"></span></button>';});
      html+='</div>';
      if(channel==="background")html+=RW.tr('<div class="hv-palette-heading">Linked presets (default colours)</div><div class="hv-palette-grid">')+TINTS.map(function(c,i){return '<button type="button" class="hv-palette-swatch" data-analog-palette="'+i+'" aria-label="'+RW.esc(TINT_NAMES[i])+'" aria-pressed="'+(!cur&&tintNow()===i)+'"><span style="background:linear-gradient(145deg,'+rgb(c[0])+' 50%,'+rgb(c[1])+' 50%)"></span></button>';}).join("")+'</div>';
      box.innerHTML=html;
      function set(k,fromWheel){P.inst=id;var cs=analogChannels();if(/^pair[0-9]+$/.test(k)){
        var t=analogPairs[+k.slice(4)];P.setTint("numerals",null);
        cs={background:parse(t[1]),numerals:parse(t[2]),hands:parse(t[4]||t[2]),seconds:parse(t[3])};
      }else if(k==="default"){if(channel==="background")cs={};else delete cs[channel];}else if(/^#[0-9a-f]{6}$/i.test(k))cs[channel]=parse(k);else return;P.set("analogChannels",cs);rebuild();if(!fromWheel)drawSide();else{var now=analogChannels()[channel],input=box.querySelector("input");if(now&&input)input.value=colorHex(now);RW.haptic();}}
      box.addEventListener("touchmove",function(e){e.stopPropagation();},{passive:true});
      box.addEventListener("click",function(e){
        var b=e.target.closest("[data-channel-color],[data-analog-palette]");if(!b)return;e.stopPropagation();
        if(b.hasAttribute("data-analog-palette")){P.inst=id;P.setTint("numerals",+b.getAttribute("data-analog-palette"));set("default",true);}else{var v=b.getAttribute("data-channel-color");if(v==="default"&&channel==="background")P.setTint("numerals",null);set(v,true);}
      });
      box.querySelector("input").addEventListener("change",function(e){set(e.target.value);});
      side.appendChild(box);st.wheel=RW.FaceWheel.mount(box,"[data-channel-color],[data-analog-palette]",{color:true,footer:".hv-channel-custom",label:RW.tr(tabNow())});
    }
    function fadeRail(className){
      var pf=panelFrame(),box=RW.el("div","fx-panel rw-scroll "+className);
      RW.box(box,pf.x,pf.y,pf.w,pf.h);
      box.addEventListener("touchmove",function(e){e.stopPropagation();},{passive:true});
      return box;
    }
    function drawFadeOptions(t){
      var key=t==="DIAL"?"fadeDial":"fadeStyle",box=fadeRail("hv-fade-option-panel"),current=RW.Fade.selected(key);
      box.innerHTML='<div class="hv-fade-preview-list">'+RW.Fade.choices[key].map(function(v){
        return '<button type="button" class="hv-fade-preview-choice" data-fade-option="'+key+'" data-fade-value="'+v[0]+'" aria-label="'+RW.esc(RW.tr(v[1]))+'" title="'+RW.esc(RW.tr(v[1]))+'" aria-pressed="'+(current===v[0])+'">'+RW.Fade.thumbnail(key,v[0])+'</button>';
      }).join("")+'</div>';
      box.addEventListener("click",function(e){
        var b=e.target.closest("[data-fade-option]");if(!b)return;e.stopPropagation();
        var value=b.getAttribute("data-fade-value");
        if(!RW.Fade.choices[key].some(function(c){return c[0]===value;}))return;
        P.inst=id;P.set(key,value);rebuild();RW.haptic();
      });
      side.appendChild(box);st.wheel=RW.FaceWheel.mount(box,"[data-fade-option]",{label:RW.tr(t)});
    }
    function drawFadeColors(){
      var box=fadeRail("hv-colour-panel hv-fade-palette"),cur=+P.get("fadePalette",0);
      if(!RW.Fade.themes[cur])cur=0;
      box.innerHTML='<div class="hv-palette-heading">'+RW.esc(RW.tr("Two-tone"))+'</div><div class="hv-palette-grid">'+RW.Fade.themes.map(function(t,i){return i;}).sort(function(a,b){return Number(b>=RW.Fade.pairedStart)-Number(a>=RW.Fade.pairedStart);}).map(function(i){var t=RW.Fade.themes[i];return (i===RW.Fade.solidStart?'</div><div class="hv-palette-heading">'+RW.esc(RW.tr("Solid colors"))+'</div><div class="hv-palette-grid">':'')+ '<button type="button" class="hv-palette-swatch" data-fp="'+i+'" aria-label="'+RW.esc(RW.tr(t[0]))+'" title="'+RW.esc(RW.tr(t[0]))+'" aria-pressed="'+(cur===i)+'"><span style="background:'+(i>=RW.Fade.solidStart&&i<RW.Fade.pairedStart?t[1]:'linear-gradient(145deg,'+t[1]+' 50%,'+t[2]+' 50%)')+'"></span></button>';}).join("")+'</div>';
      box.addEventListener("click",function(e){
        var b=e.target.closest("[data-fp]");if(!b)return;e.stopPropagation();
        var i=+b.getAttribute("data-fp");if(!RW.Fade.themes[i])return;
        P.inst=id;P.set("fadePalette",i);P.set("fadeCustom",{});P.set("fadeIllumination",65);rebuild();RW.haptic();
      });
      side.appendChild(box);st.wheel=RW.FaceWheel.mount(box,"[data-fp]",{color:true,label:RW.tr("COLOR")});
    }
    function drawSwatches(y) {
      var pf=panelFrame(), cur=tintNow(), box=RW.el("div","fx-panel rw-scroll hv-colour-panel"), html="";
      RW.box(box,pf.x,pf.y,pf.w,pf.h);
      var customHue=kind==="flow"&&P.get("flowHue",null),defaultOn=cur==null&&!customHue;
      html+='<button type="button" class="hv-palette-default" data-swatch="default" aria-pressed="'+defaultOn+RW.tr('">Default</button>');
      if(/^#[0-9a-f]{6}$/i.test(customHue||""))html+='<button type="button" class="hv-palette-swatch" data-swatch="custom" aria-label="'+RW.esc(RW.tr("Custom hue"))+'" aria-pressed="true"><span style="background:'+customHue+'"></span></button>';
      function group(name,start,end){
        html+='<div class="hv-palette-heading">'+name+'</div><div class="hv-palette-grid">';
        for(var i=start;i<end;i++){
          var bg=i>=TWO_TONE_START?'linear-gradient(145deg,'+rgb(TINTS[i][0])+' 50%,'+rgb(TINTS[i][1])+' 50%)':rgb(TINTS[i][0]);
          html+='<button type="button" class="hv-palette-swatch" data-swatch="'+i+'" aria-label="'+RW.esc(TINT_NAMES[i])+'" title="'+RW.esc(TINT_NAMES[i])+'" aria-pressed="'+(cur===i&&!customHue)+'"><span style="background:'+bg+'"></span></button>';
        }
        html+='</div>';
      }
      if(kind==="flow"){
        html+=RW.tr('<div class="hv-palette-heading">Flow themes</div><div class="hv-palette-grid">');
        Object.keys(RW.FlowArt.themes).forEach(function(key){
          var th=RW.FlowArt.themes[key], value="kit:"+key;
          html+='<button type="button" class="hv-palette-swatch" data-swatch="'+value+'" aria-label="'+RW.esc(th.name)+'" title="'+RW.esc(th.name)+'" aria-pressed="'+(cur===value&&!customHue)+'"><span style="background:linear-gradient(140deg,'+th.a+','+th.b+')"></span></button>';
        });html+='</div>';
      }
      group(RW.tr("Solid"),0,TWO_TONE_START);group(RW.tr("Two-tone"),TWO_TONE_START,TINTS.length);
      box.innerHTML=html;
      box.addEventListener("touchmove",function(ev){ev.stopPropagation();},{passive:true});
      box.addEventListener("click",function(ev){
        var btn=ev.target.closest("[data-swatch]");if(!btn)return;
        ev.stopPropagation(); var key=btn.getAttribute("data-swatch"); if(key==="custom"){P.inst=id;P.set("flowHue",customHue);rebuild();return;}var i=key==="default"?null:kind==="flow"&&RW.FlowArt.themeKey(key)?key:+key;
        if(i===tintNow()&&!(kind==="flow"&&P.get("flowHue",null)))return;
        P.inst=id;if(kind==="flow")P.set("flowHue",null);P.setTint(TINT_KEY[kind],i);rebuild();
        RW.haptic();
      });
      side.appendChild(box);st.wheel=RW.FaceWheel.mount(box,"[data-swatch]",{color:true,label:RW.tr("COLOR")});
    }
    function drawFlowCustom(){
      var box=fadeRail("hf-flow-custom");box.innerHTML=RW.tr('<div class="hv-fade-colors"><label>Custom hue<input type="color" data-flow-hue value="')+RW.esc(P.get("flowHue",null)||"#7298dd")+RW.tr('"></label><label>Illumination<input type="range" data-flow-light min="0" max="100" value="')+(+P.get("flowIllumination",65))+'"></label></div>';
      box.addEventListener("change",function(e){P.inst=id;if(e.target.hasAttribute("data-flow-hue"))P.set("flowHue",e.target.value);else if(e.target.hasAttribute("data-flow-light"))P.set("flowIllumination",+e.target.value);else return;rebuild();});side.appendChild(box);
    }

    /* ---- WIDGETS: the face's own cells on the card ---- */
    function cells() {
      var g = f.geo, lay = f.layout(), placed = G.place(lay, g.cols, g.rows), taken = {}, out = [], sy = f.shiftY || 0, r, c;
      var toCard = function (q) { return { x: card.x + q.x * s, y: card.y + (q.y + sy) * s, w: q.w * s, h: q.h * s }; };
      placed.forEach(function (p) {
        for (r = p.row; r < p.row + p.h; r++) for (c = p.col; c < p.col + p.w; c++) taken[r * 100 + c] = 1;
        out.push({ id: p.id, col: p.col, row: p.row, w: p.w, h: p.h, it: lay[p.index], rect: toCard(G.rect(g, p.col, p.row, p.w, p.h)) });
      });
      for (r = 0; r < g.rows; r++) for (c = 0; c < g.cols; c++) if (!taken[r * 100 + c]) out.push({ id: null, col: c, row: r, w: 1, h: 1, rect: toCard(G.rect(g, c, r, 1, 1)) });
      return out;
    }
    function drawOverlay() {
      ov.innerHTML = "";
      if (!widgets() || st.dragging) return;
      var wr = (kind === "modular" ? 15 : 57) * Math.min(W, H) / 1024, html = "", ps = H * 0.03;
      cells().forEach(function (c) {
        var q = c.rect, radii=kind==="modular"?[wr,wr,wr,wr]:RW.previewTileRadii((q.x-card.x)/s,(q.y-card.y)/s,q.w/s,q.h/s,W,H,57*f.k);
        function corners(extra){return radii.map(function(r){return px(Math.max(0,r*s+extra));}).join(" ");}
        if (!c.id) {
          var on = st.selEmpty && st.selEmpty[0] === c.col && st.selEmpty[1] === c.row;
          html += '<button type="button" aria-label="Add widget at row '+(c.row+1)+', column '+(c.col+1)+'" data-fx-add="'+c.col+','+c.row+'" class="fx-empty' + (on ? " on" : "") + '" style="left:' + px(q.x + 4) + ';top:' + px(q.y + 4) + ';width:' + px(q.w - 8) + ';height:' + px(q.h - 8) + ';border-radius:' + corners(-4) + ';border-width:' + px(on ? 3 : 2) + '"><i style="left:50%;top:50%;margin:-' + px(ps * 0.6) + ' 0 0 -' + px(ps * 0.6) + '">' + icon("plus", RW.n(ps * 1.2)) + '</i></button>';
        } else if (c.id === st.sel) {
          html += '<div class="fx-selring" style="left:' + px(q.x - 7) + ';top:' + px(q.y - 7) + ';width:' + px(q.w + 14) + ';height:' + px(q.h + 14) + ';border-radius:' + corners(7) + ';border-width:' + px(3) + '"></div>';
        }
        if(c.id && c.id === st.sel && !st.moveMode){
          var hit=Math.max(44/RW.S,Math.min(54/RW.S,q.w*.25)),visual=Math.min(hit,Math.max(28/RW.S,hit*.74));
          // Keep the full hit target within the editor; the disc straddles
          // the corner of the widget instead of using the distant side panel.
          html+='<button type="button" class="hv-widget-minus" data-fx-remove="'+RW.esc(c.id)+'" aria-label="Remove '+RW.esc(itemTitle(c.it))+'" style="left:'+px(q.x-hit*.5)+';top:'+px(q.y-hit*.5)+';width:'+px(hit)+';height:'+px(hit)+'"><span style="width:'+px(visual)+';height:'+px(visual)+'" aria-hidden="true"></span></button>';
        }
      });
      if(st.moveMode&&st.sel){
        var target=f.placed().filter(function(p){return p.id===st.sel;})[0],g=f.geo;
        if(target)for(var rr=0;rr<=g.rows-target.h;rr++)for(var cc=0;cc<=g.cols-target.w;cc++){
          var z=G.rect(g,cc,rr,1,1),x=card.x+z.x*s,y=card.y+(z.y+(f.shiftY||0))*s;
          html+='<button type="button" class="hf-grid-destination" aria-label="'+RW.esc(RW.tr("Move to row")+" "+(rr+1)+", "+RW.tr("column")+" "+(cc+1))+'" data-fx-move="'+cc+','+rr+'" style="left:'+px(x+3)+';top:'+px(y+3)+';width:'+px(Math.max(5,z.w*s-6))+';height:'+px(Math.max(5,z.h*s-6))+'"><span aria-hidden="true"></span></button>';
        }
      }
      ov.innerHTML = html;
    }
    function selected() { var lay = f.layout(); for (var i = 0; i < lay.length; i++) if (lay[i].id === st.sel) return lay[i]; return null; }
    function firstId() { var p = f.placed(); return p.length ? p[0].id : null; }
    function firstEmpty() { return cells().filter(function(c) { return !c.id; })[0] || null; }
    function selectEmpty(preferred) { st.moveMode=false;st.moveMessage="";var c=preferred?cells().filter(function(cell){return !cell.id&&cell.col===preferred.col&&cell.row===preferred.row;})[0]:null;c=c||firstEmpty(); st.sel = null; st.selEmpty = c ? [c.col,c.row] : null; st.browse = null; st.search = ""; }
    function removeEditorWidget(widgetId){
      var match=cells().filter(function(c){return c.id===widgetId;})[0];
      if(!match||widgetId!==st.sel)return;
      f.remove(widgetId);selectEmpty(match);RW.haptic();drawOverlay();drawSide();
    }
    ov.addEventListener("click",function(e){
      var b=e.target.closest&&e.target.closest("[data-fx-remove],[data-fx-add],[data-fx-move]");
      if(!b||!widgets())return;
      e.stopPropagation();
      if(b.hasAttribute("data-fx-move")){
        var p=b.getAttribute("data-fx-move").split(",").map(Number);
        if(f.moveToCell(st.sel,p[0],p[1])){st.moveMode=false;st.moveMessage="";}
        else st.moveMessage=RW.tr("Not enough space");
        drawOverlay();drawSide();
      }else if(b.hasAttribute("data-fx-remove"))removeEditorWidget(b.getAttribute("data-fx-remove"));
      else{
        var pos=b.getAttribute("data-fx-add").split(",").map(Number);
        selectEmpty({col:pos[0],row:pos[1]});drawOverlay();drawSide();
      }
    });
    function proxy() {
      var o = {
        kind: kind, id: id, geo: f.geo, browse: st.browse, pickSearch: st.search, selected: st.sel, picking: null, deferDraw: false,
        kinds: function () { return f.kinds(); },
        renderChrome: function () { st.browse = o.browse; st.search = o.pickSearch || ""; if (o.selected && o.selected !== st.sel) { st.sel = o.selected; st.selEmpty = null; } drawSide(); drawOverlay(); },
        replace: function (it, k, param) {
          if (it.id === "__none__") return;
          if (it.id === "__add__") {
            if(!st.selEmpty||!firstEmpty())return;
            f.replace({ id: "__add__", kind: "none" }, k, param);
            var nid = f.selected;
            if (st.selEmpty && nid) { var g2 = G.clone(f.layout()); G.move(g2, nid, st.selEmpty[0], st.selEmpty[1], f.geo.cols, f.geo.rows); f.save(g2); f.render(true); }
            st.sel = o.selected = nid; st.selEmpty = null;
          } else f.replace(it, k, param);
          f.picking = null; f.adding = false;
          drawSide(); drawOverlay();
        },
        refresh: function () { f.refresh(); },
        applySuggestion: function (sg) { f.applySuggestion(sg); st.browse = null; st.sel = firstId(); drawSide(); drawOverlay(); }
      };
      return o;
    }
    /** An item's own name: the accessory, scene, group or room it shows, else its kind. */
    function itemTitle(x) {
      var a = x.kind === "accessory" && RW.accOf ? RW.accOf(x) : null, sc = x.kind === "scene" && RW.sceneOf ? RW.sceneOf(x) : null;
      if (a) return RW.TileText.shortName(a.name, a.room) || a.name;
      if (sc) return sc.name;
      if ((x.kind === "group" || x.kind === "room") && RW.groupName) return RW.groupName(x);
      return KIND_T[x.kind] || x.kind;
    }
    function chip(title, sym, on, data, disabled) {
      return '<div class="fx-chip' + (on ? " on" : "") + (disabled ? " off" : "") + '" ' + data + ' style="min-height:' + px(H * 0.0605) + ';line-height:' + px(H * 0.0605) + ';font-size:' + px(20) + ';border-radius:' + px(H * 0.029) + ';padding:0 ' + px(H * 0.016) + '"><span class="xf-ic" style="width:' + px(H * 0.034) + '">' + icon(sym, RW.n(H * 0.026)) + '</span> ' + RW.esc(title) + '</div>';
    }
    /** Size (Small / Wide / Medium / Large), the catalogue in a scrolling panel, items the grid can't fit, Remove. */
    function drawWidgetPanel() {
      var pf = panelFrame(), narrow = pf.w < 300, g = f.geo, lay = f.layout(), it = selected();
      var box = RW.el("div", "fx-panel fx-wpanel"); RW.box(box, pf.x, pf.y, pf.w, pf.h); side.appendChild(box);
      var ok = it ? G.allowed(f.sizesOf(it.kind), g.cols, g.rows) : [], sh = H * 0.05, gap = H * 0.014, sw = (pf.w - 18) / 4, html = '<div class="fx-sizes" style="height:' + px(sh) + '">';
      ["small", "wide", "medium", "large"].forEach(function (z, i) {
        var on = it && it.size === z, can = ok.indexOf(z) >= 0;
        html += '<div class="fx-size' + (on ? " on" : "") + (can ? "" : " off") + '" data-size="' + z + '" style="left:' + px(i * (sw + 6)) + ';width:' + px(sw) + ';height:' + px(sh) + ';line-height:' + px(sh - 3) + ';border-radius:' + px(sh / 2) + ';font-size:' + px(20) + ';border-width:' + px(1.5) + '">' + (narrow ? G.LETTER[z] : SIZE_T[z]) + '</div>';
      });
      html += '</div>';
      // items the grid can't fit: one tap puts each back (two across sideways, three upright; one row when the panel is short,
      // none rather than squeezing the catalogue under half the panel)
      var per = portrait ? 3 : 2, rowsMax = pf.h > H * 0.45 ? 2 : 1, chipH = H * 0.0605 + 6;
      var shown = G.place(lay, g.cols, g.rows).map(function (p) { return p.id; }), hidden = lay.filter(function (x) { return x.kind !== "none" && shown.indexOf(x.id) < 0; }).slice(0, per * rowsMax);
      var moveRows=Math.ceil(4/Math.max(1,Math.min(4,Math.floor((pf.w*RW.S+4)/48))));
      var footOf = function (n) { return Math.max(44/RW.S,H * 0.0605) + (st.moveMode?(48*moveRows+30)/RW.S:0) + (n ? H * 0.03 + Math.ceil(n / per) * chipH : 0); };
      while (hidden.length && footOf(hidden.length) > (pf.h - sh - gap) * 0.5) hidden = hidden.slice(0, Math.max(0, Math.ceil(hidden.length / per) - 1) * per);
      var foot = footOf(hidden.length);
      html += '<div class="fx-foot" style="height:' + px(foot) + '">';
      if (hidden.length) html += head(window.RW.tr("NOT SHOWN")) + hidden.map(function (x) { return '<div class="' + (per === 3 ? "fx-third" : "fx-half") + '">' + chip(window.RW.tr("Add ") + itemTitle(x), "plus", false, 'data-unhide="' + x.id + '"') + '</div>'; }).join("");
      html += '<div class="hv-widget-actions">' +
        chip(window.RW.tr("Add Widget"), "plus.circle.fill", !!st.selEmpty, RW.tr('data-add-widget="1" role="button" aria-label="Add Widget"'), !firstEmpty()) +
        (it?'<button type="button" class="fx-chip hf-grid-move-button'+(st.moveMode?" on":"")+'" data-move-widget="1" aria-pressed="'+!!st.moveMode+'" aria-label="'+RW.esc(RW.tr(st.moveMode?"Cancel move":"Move widget"))+'">'+RW.esc(RW.tr(st.moveMode?"Cancel":"Move"))+'</button>':"")+'</div>'+
        (st.moveMode?'<div class="hf-grid-direction">'+[[0,-1,"↑","Move up"],[-1,0,"←","Move left"],[1,0,"→","Move right"],[0,1,"↓","Move down"]].map(function(d){return '<button type="button" data-move-dir="'+d[0]+','+d[1]+'" aria-label="'+RW.esc(RW.tr(d[3]))+'">'+d[2]+'</button>';}).join("")+'</div><div role="status" class="hf-grid-move-status">'+RW.esc(st.moveMessage||RW.tr("Tap a destination"))+'</div>':"")+'</div>';
      box.innerHTML = html;
      var host = RW.el("div", "fx-pick"); host.style.top = px(sh + gap); host.style.bottom = px(foot + gap); box.appendChild(host);
      var target = it || (st.selEmpty ? { id: "__add__", kind: "none" } : { id: "__none__", kind: "none" });
      var pk = RW.Picker.panel(proxy(), target, { x: -600, y: 0, w: 2, h: 2 }, null), ps = pk.style;
      ps.left = ps.top = "0"; ps.width = ps.height = "100%"; ps.borderRadius = px(H * 0.03);
      host.appendChild(pk);
      box.addEventListener("keydown",function(ev){
        if(!it||!ev.target.hasAttribute("data-move-widget"))return;
        var dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[ev.key];if(!dir)return;
        ev.preventDefault();ev.stopPropagation();f.moveBy(it.id,dir[0],dir[1]);drawOverlay();
      });
      box.addEventListener("click", function (ev) {
        var t = ev.target.closest ? ev.target.closest("[data-size],[data-remove],[data-unhide],[data-add-widget],[data-move-widget],[data-move-dir]") : null; if (!t) return;
        ev.stopPropagation();
        if (t.classList.contains("off")) return;
        if(t.hasAttribute("data-move-widget")&&it){st.moveMode=!st.moveMode;st.moveMessage="";drawSide();drawOverlay();if(ev.detail===0){var next=side.querySelector("[data-move-widget]");if(next)next.focus();}return;}
        if(t.hasAttribute("data-move-dir")&&it){var dir=t.getAttribute("data-move-dir").split(",").map(Number),ok=f.moveBy(it.id,dir[0],dir[1]);st.moveMessage=ok?"":RW.tr("Not enough space");drawSide();drawOverlay();if(ev.detail===0){var next=side.querySelector('[data-move-dir="'+dir.join(",")+'"]');if(next)next.focus();}return;}
        if (t.hasAttribute("data-size") && it) {st.moveMode=false;f.resize(it.id, t.getAttribute("data-size"));}
        if (t.hasAttribute("data-add-widget")) { if(!firstEmpty())return;selectEmpty(); }
        if (t.hasAttribute("data-remove") && it) { removeEditorWidget(it.id); return; }
        if (t.hasAttribute("data-unhide")) {
          var id = t.getAttribute("data-unhide"), g3 = G.clone(f.layout()), j = G.idx(g3, id);
          if (j >= 0) { g3[j].size = "small"; g3[j].w = g3[j].h = null; G.move(g3, id, g.cols - 1, g.rows - 1, g.cols, g.rows); f.save(g3); f.render(true); st.sel = id; st.selEmpty = null; st.moveMode=false; }
        }
        drawSide(); drawOverlay();
      });
    }
    function cardTracker(p) {
      var hit = null;
      cells().forEach(function (c) { var q = c.rect; if (p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h && (!hit || c.id)) hit = c; });
      if (!hit) return IDLE_TR;
      var tr = { claimed: true, moved: false }, t = null, pend = null, queued = false;
      function flush() { if (pend && t) { var d = pend; pend = null; f.dragTo(t, d); } }
      tr.move = function (q) {
        if (!hit.id) return;
        var dx = (q.x - p.x) / s, dy = (q.y - p.y) / s;
        if (!tr.moved && Math.hypot(q.x - p.x,q.y - p.y)*(RW.S||1)>9) { tr.moved = true; t = f.tiles[hit.id]; st.dragging = true; st.moveMode=false; st.sel = hit.id; st.selEmpty = null; drawOverlay(); }
        if (tr.moved && t) { pend = [dx, dy]; if (!queued) { queued = true; requestAnimationFrame(function () { queued = false; flush(); }); } }
      };
      tr.up = function (q) {
        if (tr.moved && t) { if(q)pend=[(q.x-p.x)/s,(q.y-p.y)/s];flush(); f.drop(t,true); f.selected = null; st.dragging = false; drawOverlay(); drawSide(); return; }
        if (tr.moved) return;
        st.moveMode=false;st.moveMessage="";if (hit.id) { st.sel = hit.id; st.selEmpty = null; } else { st.sel = null; st.selEmpty = [hit.col, hit.row]; }
        st.browse = null; st.search = "";
        drawOverlay(); drawSide();
      };
      tr.cancel = function () { pend=null;if (tr.moved && t && f.dragID)f.drop(t,false);st.dragging=false;drawOverlay(); };
      return tr;
    }
    ed.down = function (p, target) {
      if (target && target.closest && target.closest(".fx-btn, .fx-tab, .hf-editor-category-track, .fx-panel, .hv-appearance-catcher, .picker, [data-fx-add], [data-fx-remove], [data-fx-move]")) return null;
      if (widgets() && p.x >= card.x && p.x <= card.x + card.w && p.y >= card.y && p.y <= card.y + card.h) return cardTracker(p);
      var tr={claimed:false,dx:0};
      tr.move=function(q){tr.dx=q.x-p.x; if(Math.abs(tr.dx)>24 && Math.abs(tr.dx)>Math.abs(q.y-p.y)*1.4){tr.claimed=true;if(!document.documentElement.classList.contains("reduce"))ring.style.transform="translateX("+px(Math.max(-card.w*.3,Math.min(card.w*.3,tr.dx*.45)))+")";}};
      tr.up=function(q){ring.style.transform="";var dx=q.x-p.x;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(q.y-p.y)*1.35){var next=st.tab+(dx<0?1:-1);if(next>=0&&next<tabs.length)select(next);}};
      tr.cancel=function(){ring.style.transform="";};return tr;
    };
    ed.destroy = function () {clearTimeout(tabTimer);clearRingFlight();if(st.wheel)st.wheel.dispose();IMPL.photos.watchDepth(f, null); if(isGrid){if(f.gridOperation&&f.dragID)f.drop(f.tiles[f.dragID],false);f.gridEditor=false;f.render(false);} P.set=oldSet;P.setTint=oldTint;closePop();clearInterval(timer);if(f._stopPreviewSweep)f._stopPreviewSweep();f._stopPreviewSweep=null; if (root.parentNode) root.parentNode.removeChild(root); };
    ed.select = function (name) { var i = tabs.indexOf(name); if (i >= 0) select(i); };
    if (kind === "photos") IMPL.photos.watchDepth(f, drawSide);   // the Depth Effect's status line follows the photo
    ed.state = st;
    if (st.tab < 0) st.tab = 0;
    if (isGrid && !firstId()) selectEmpty();
    layout(); drawTabs(); drawSide(); drawOverlay();
    if(!f._previewSwept){f._previewSwept=true;f._previewSweepUntil=Date.now()+700;f._stopPreviewSweep=RW.sweepPreviewHands(f.el,new Date());}
    return ed;
  }

  /* ================= Automatic: the next face every 10 minutes, while nothing is open ================= */
  var lastCycle = Date.now();
  setInterval(function () {
    var f = App.face && App.face();
    if (!P.auto() || App.layers.length || App.galleryOpen || App.moving || App.faces.length < 2 || (f && f.editing)) { if (!P.auto()) lastCycle = Date.now(); return; }
    if (Date.now() - lastCycle > RW.load("cycleMinutes", 10) * 60000) { lastCycle = Date.now(); App.goTo((App.index + 1) % App.faces.length); }
  }, 15000);

  /* ================= screenshot and test flags =================
     ?gallery=1 (&removeshown=1)  ?addface=1  ?editor=1|STYLE|COLOR|WIDGETS|CLOCK|ALBUM (with ?face=…)  ?analogstyle=0|1|2  ?photoclock=small
     ?photowidgets=temperature,date,upNext,home */
  RW.harnessHooks = RW.harnessHooks || [];
  RW.harnessHooks.push({
    when: function (p) { return !!(p.gallery || p.addface || p.editor); },
    run: function (p) {
      if (p.editor) { App.customize(App.face(), p.editor === "1" ? null : p.editor); return; }
      var L = Gal.open({});
      if (L && p.addface) setTimeout(function () { L.openAdd(); }, 500);
      if (L && p.removeshown) setTimeout(function () { L.setRemove(true); }, 500);
    }
  });
})();
