/* HomeMode Web: a grid face (HomeModularFace.swift GridStage): Home Modular, Home Modular Plus and Modular.
   One touch model (owner-approved): tap = the tile's action (on an accessory the icon toggles and the name opens);
   drag up/down on a light sets its level; hold = open the face gallery; use Customize to rearrange, resize and change widgets;
   a stationary hold anywhere on a face opens the face gallery (faces-extra.js). */
(function () {
  "use strict";
  var RW = window.RW, Home = RW.Home, G = RW.Grid, px = RW.px;

  /* ---------- the wallpaper and its glass ----------
     Apple's Home Modular glass is the wallpaper itself, brighter: the same picture added again at 15% (plus-lighter) inside each
     tile, no blur (HomeModularFace.swift). It is baked once per wallpaper and screen shape into a second picture, so a tile's glass
     is just that picture shown through it: no blend or blur work per frame, on any iPad. */
  var Wall = { cache: {}, luma: {} };
  Wall.key = function (i) { return RW.Wallpapers.src(i) + "|" + (RW.portrait ? "p" : "l") + "|" + Math.round(RW.vw) + "x" + Math.round(RW.vh); };
  Wall.photoName = RW.Wallpapers.photoName;
  Wall.src = RW.Wallpapers.src;
  Wall.currentPhoto = function () { return Wall.photoName(RW.Wallpapers.global()); };
  Wall.selectPhoto = function (name, faceId) { return RW.Wallpapers.apply("photo:"+name,faceId,!faceId); };
  Wall.removePhoto = function (name) {
    RW.Wallpapers.removePhoto(name);
    Object.keys(Wall.cache).forEach(function(k){if(k.indexOf("photos/file/"+name+"|")===0){var c=Wall.cache[k];[c.normal,c.bright].forEach(function(u){if(u&&/^blob:/.test(u)&&window.URL)URL.revokeObjectURL(u);});delete Wall.cache[k];}});
  };
  /** Calls back with {normal, bright, geo, lum}: the picture and its glass, and `geo`, where the picture lies on screen in CSS px
      ({bw, bh, ox, oy}: scaled to fill and centred). Modern iPads bake both cropped to the screen (geo is the screen); classic ones
      take the pictures baked in advance (tools/bake.py) at their own size, with the same fill-and-centre geometry. */
  Wall.get = function (i, cb) {
    var key = Wall.key(i), c = Wall.cache[key];
    if (c && c.ready) { cb(c); return; }
    if (c) { c.waiting.push(cb); return; }
    c = Wall.cache[key] = { ready: false, waiting: [cb] };
    if (RW.classic && typeof RW.Wallpapers.normalize(i) === "number") { Wall.classic(i, c); return; }
    c.geo = { bw: RW.vw, bh: RW.vh, ox: 0, oy: 0 };
    var img = new Image();
    img.onload = function () {
      var dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(RW.vw * dpr), H = Math.round(RW.vh * dpr);
      var maxW = RW.classic ? 1024 : 2048, longest = Math.max(W,H); if (longest > maxW) { H = Math.round(H * maxW / longest); W = Math.round(W * maxW / longest); }
      var cv = document.createElement("canvas"); cv.width = W; cv.height = H;
      var x = cv.getContext("2d"), s = Math.max(W / img.width, H / img.height), dw = img.width * s, dh = img.height * s;
      x.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
      // luma grid for dark ink over pale wallpaper (WallLuma): a 64-px-wide grey copy
      var gw = 64, gh = Math.max(1, Math.round(64 * H / W)), g = document.createElement("canvas"); g.width = gw; g.height = gh;
      var gx = g.getContext("2d"); gx.drawImage(cv, 0, 0, gw, gh);
      var d = gx.getImageData(0, 0, gw, gh).data, lum = new Float32Array(gw * gh);
      // CoreGraphics' grey (WallLuma draws into DeviceGray): luminance in linear light, encoded back to sRGB
      var lin = function (c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
      var enc = function (l) { return l <= 0.0031308 ? 12.92 * l : 1.055 * Math.pow(l, 1 / 2.4) - 0.055; };
      for (var p = 0; p < gw * gh; p++) lum[p] = enc(0.2126 * lin(d[p * 4]) + 0.7152 * lin(d[p * 4 + 1]) + 0.0722 * lin(d[p * 4 + 2]));
      c.lum = { w: gw, h: gh, v: lum };
      var mr = 0, mg = 0, mb = 0; for (var q = 0; q < gw * gh; q++) { mr += d[q * 4]; mg += d[q * 4 + 1]; mb += d[q * 4 + 2]; }
      c.tint = Wall.tintOf([mr / (gw * gh), mg / (gw * gh), mb / (gw * gh)]);
      var done = function () { c.ready = true; c.waiting.forEach(function (f) { f(c); }); c.waiting = []; };
      var toURL = function (canvas, f) {
        if (canvas.toBlob) canvas.toBlob(function (b) { f(b ? URL.createObjectURL(b) : canvas.toDataURL("image/jpeg", 0.9)); }, "image/jpeg", 0.92);
        else f(canvas.toDataURL("image/jpeg", 0.9));
      };
      toURL(cv, function (n) {
        c.normal = n;
        x.globalCompositeOperation = "lighter"; x.globalAlpha = 0.15;
        x.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
        toURL(cv, function (b) { c.bright = b; done(); });
      });
    };
    img.onerror = function () {
      var waiting = c.waiting.slice(); c.waiting = [];
      if (Wall.photoName(i)) {
        delete Wall.cache[key];
        Wall.get(RW.Wallpapers.defaultValue, function(fallback) { waiting.forEach(function(f) { f(fallback); }); });
      } else {
        c.ready = true; c.normal = c.bright = Wall.src(RW.Wallpapers.defaultValue); waiting.forEach(function (f) { f(c); });
      }
    };
    img.src = Wall.src(i);
  };
  Wall.classic = function (i, c) {
    var name = "wall" + (i % 4) + (RW.portrait ? "_p" : "");
    function finish(meta) {
      var iw = meta ? meta.iw : (RW.portrait ? 1199 : 1600), ih = meta ? meta.ih : (RW.portrait ? 1600 : 1199);
      var s = Math.max(RW.vw / iw, RW.vh / ih), bw = iw * s, bh = ih * s;
      c.geo = { bw: bw, bh: bh, ox: (RW.vw - bw) / 2, oy: (RW.vh - bh) / 2 };
      c.normal = "img/" + name + ".jpg"; c.bright = "img/" + name + "_glass.jpg";
      if (meta) { c.lum = { w: meta.w, h: meta.h, v: meta.v }; c.tint = Wall.tintOf(meta.mean); }
      c.ready = true; var w = c.waiting; c.waiting = []; w.forEach(function (f) { f(c); });
    }
    if (Wall.lumaJSON) { finish(Wall.lumaJSON[name]); return; }
    RW.xhrGet("img/luma.json", function (o) { Wall.lumaJSON = o; finish(o ? o[name] : null); });
  };
  /** The wallpaper under a rect (canvas pts) is pale: white labels would fail on it (luma × 1.15 > 0.72). */
  Wall.pale = function (c, r) {
    if (!c || !c.lum) return false;
    var L = c.lum, g = c.geo || { bw: RW.vw, bh: RW.vh, ox: 0, oy: 0 }, S = RW.S;
    var gx = function (v) { return (v * S - g.ox) / g.bw * L.w; }, gy = function (v) { return (v * S - g.oy) / g.bh * L.h; };
    var x0 = Math.max(0, Math.floor(gx(r.x))), x1 = Math.min(L.w - 1, Math.floor(gx(r.x + r.w))), y0 = Math.max(0, Math.floor(gy(r.y))), y1 = Math.min(L.h - 1, Math.floor(gy(r.y + r.h)));
    var sum = 0, n = 0;
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) { sum += L.v[y * L.w + x]; n++; }
    return n > 0 && sum / n * 1.15 > 0.72;
  };
  /** A restrained neutral veil for white labels over a bright patch. Keep the
      wallpaper visible even on large clock/weather tiles; a local text shadow
      supplies the remaining separation instead of turning the glass brown. */
  Wall.wash = function (c, r, oneRow) {
    if (!c || !c.lum) return 0;
    var L = c.lum, g = c.geo || { bw: RW.vw, bh: RW.vh, ox: 0, oy: 0 }, S = RW.S, y = oneRow ? r.y + 0.45 * r.h : r.y, h = oneRow ? 0.55 * r.h : r.h;
    var gx = function (v) { return (v * S - g.ox) / g.bw * L.w; }, gy = function (v) { return (v * S - g.oy) / g.bh * L.h; };
    var x0 = Math.max(0, Math.floor(gx(r.x))), x1 = Math.min(L.w - 1, Math.floor(gx(r.x + r.w))), y0 = Math.max(0, Math.floor(gy(y))), y1 = Math.min(L.h - 1, Math.floor(gy(y + h)));
    var vals = [];
    for (var yy = y0; yy <= y1; yy++) for (var xx = x0; xx <= x1; xx++) vals.push(L.v[yy * L.w + xx]);
    if (!vals.length) return 0;
    vals.sort(function (a, b) { return a - b; });
    var p = Math.min(1, vals[Math.min(vals.length - 1, Math.floor(vals.length * 0.85))] * 1.15);
    var lin = p <= 0.04045 ? p / 12.92 : Math.pow((p + 0.055) / 1.055, 2.4);
    return lin <= 0.29 ? 0 : Math.min(0.16, (lin - 0.29) / lin * 0.24);
  };
  /** Flat glass without blending: the wallpaper's mean colour × 1.5 at 30%, which over the wallpaper reads about 1.15 × as bright
      and keeps its hue (a white overlay washes it out). */
  Wall.tintOf = function (m) {
    if (!m) return "rgba(255,255,255,.12)";
    var f = function (v) { return Math.min(255, Math.round(v * 1.5)); };
    return "rgba(" + f(m[0]) + "," + f(m[1]) + "," + f(m[2]) + ",.3)";
  };
  /** Puts the picture behind an element whose top-left is at (x, y) canvas pts so it lines up with the wallpaper. */
  Wall.place = function (el, c, x, y) {
    var g = c.geo || { bw: RW.vw, bh: RW.vh, ox: 0, oy: 0 }, S = RW.S;
    el.style.backgroundSize = g.bw.toFixed(1) + "px " + g.bh.toFixed(1) + "px";
    el.style.backgroundPosition = (g.ox - x * S).toFixed(1) + "px " + (g.oy - y * S).toFixed(1) + "px";
  };
  RW.Wall = Wall;
  RW.wallpaper = function (id) { var f=RW.App&&RW.App.face&&RW.App.face();var key=id||(f&&f.id);return (RW.FaceCatalog&&RW.FaceCatalog.wall(key))||RW.Wallpapers.valueFor(key); };   // per face instance (faces-extra.js)

  /* ================= Face ================= */
  function Face(kind, id) {
    this.kind = kind; this.id = id || kind; this.dense = kind === "homeModularPlus"; this.modular = kind === "modular";
    this.el = RW.el("div", "face " + kind);
    this.tiles = {}; this.editing = false; this.selected = null; this.picking = null; this.browse = null; this.adding = false; this.draft = null;
    this.live = false;
  }
  Face.prototype.layout = function () {
    var l = this.draft || G.store.get(this.id);
    if(this.gridOperation) return this.draft || this.gridOperation.start;
    if (this.modular && RW.H > RW.W && !this.editing && !this.gridEditor) return this.compactUpright(l);
    this.shiftY = 0; return l;
  };
  /** Modular upright (ModularFace.compactUpright): the lower pair moves up under the dial and the stack is centred on the height,
      instead of a dead band mid-face. Shown, not saved. */
  Face.prototype.compactUpright = function (g0) {
    var geo = this.geoBase || this.geo; if (!geo) return g0;
    var placed = G.place(g0, geo.cols, geo.rows), used = [], r, i;
    for (r = 0; r < geo.rows; r++) used.push(false);
    placed.forEach(function (p) { for (var y = p.row; y < Math.min(geo.rows, p.row + p.h); y++) used[y] = true; });
    var first = used.indexOf(true), last = used.lastIndexOf(true), hole = -1;
    for (r = first; r <= last; r++) if (!used[r]) { hole = r; break; }
    if (first < 0 || last <= first || hole < 0) { this.shiftY = 0; return g0; }
    var len = 0; while (hole + len <= last && !used[hole + len]) len++;
    var out = G.clone(g0);
    placed.forEach(function (p) { if (p.row > hole) { out[p.index].col = p.col; out[p.index].row = p.row - len; } });
    var below = geo.rows - 1 - (last - len);
    this.shiftY = Math.max(0, (below - first) / 2 * (geo.ch + geo.gy));
    return out;
  };
  Face.prototype.sizesOf = function (kind) { return this.modular ? G.modularSizes(kind) : G.homeSizes(kind); };
  Face.prototype.kinds = function () { return this.modular ? G.modularKinds : G.homeKinds; };
  Face.prototype.build = function () { if (RW.FacePrefs) RW.FacePrefs.inst = this.id;
    var self = this, el = this.el;
    if(this.gridOperation){this.draft=this.gridOperation.oldDraft;this.gridOperation=null;this.pendingDrag=null;this.dragID=null;this.drag=[0,0];this.resizing=null;this.snapGuide=null;el.classList.remove("hf-grid-dragging");el.classList.remove("resizing");}
    RW.toggleClass(el,"hv-face-preview",!!(this.preview||this.thumb));
    el.innerHTML = "";
    if (!this.modular) el.setAttribute("data-material", RW.FacePrefs ? RW.FacePrefs.get("homeTileMaterial."+this.kind,"glass") : "glass");
    this.builtKey = RW.vw + "x" + RW.vh;
    this.geo = this.gridGeo();
    this.k = this.geo.k * (this.dense ? G.plusCell / 315 : 1);   // tileK: corners and rims follow the cell
    el.style.width = px(RW.W); el.style.height = px(RW.H);
    this.wallEl = RW.el("div", "wall"); el.appendChild(this.wallEl);
    this.layer = RW.el("div", "tiles"); el.appendChild(this.layer);
    this.chrome = RW.el("div", "chrome"); el.appendChild(this.chrome);
    this.tiles = {};
    if (this.modular) { this.wallEl.style.background = RW.Modular.colors().field; this.render(); if(RW.renderDateComplication)RW.renderDateComplication(this,new Date()); return; }
    this.wall = null; var wi = RW.wallpaper(this.id);
    // draw at once on the plain picture (tiles get a flat glass for that moment), then swap in the baked glass
    this.wallEl.style.backgroundImage = RW.cssURL(Wall.src(wi)); this.wallEl.style.backgroundSize = "cover"; this.wallEl.style.backgroundPosition = "50% 50%";
    this.render();
    if(RW.renderDateComplication)RW.renderDateComplication(this,new Date());
    var wallEl = this.wallEl;
    Wall.get(wi, function (c) {
      if (self.wallEl !== wallEl || (!self.el.parentNode && (!self.thumb || (self.id.indexOf("~catalog-")>=0 && !RW.FaceCatalog.active(self.id))))) return;
      self.wall = c;
      if (c.normal) { self.wallEl.style.backgroundImage = RW.cssURL(c.normal); Wall.place(self.wallEl, c, 0, 0); }
      var prior=RW.FacePrefs&&RW.FacePrefs.inst;self.refresh();if(RW.FacePrefs)RW.FacePrefs.inst=prior;
    });
  };
  Face.prototype.placed = function () { return G.place(this.layout(), this.geo.cols, this.geo.rows); };
  /** Draws every tile where the layout puts it (creating, moving or removing tile elements). */
  Face.prototype.render = function (animate) { if (RW.FacePrefs) RW.FacePrefs.inst = this.id;
    // the home's own tiles appear together: until Home Assistant has answered (at most 3 s), only the wallpaper
    if (!Home.connected && !this.thumb && !this.modular && Date.now() - RW.bootTime < 3000) { var me = this; clearTimeout(this.waitT); this.waitT = setTimeout(function () { if (RW.App && RW.App.deferRender && RW.App.deferRender(me)) return; me.render(); }, 3100 - (Date.now() - RW.bootTime)); return; }   // (a face off screen, or during a slide: in an idle slot, shell.js)
    var self = this, lay = this.layout(), placed = G.place(lay, this.geo.cols, this.geo.rows), seen = {};
    // the pager's idle builds (shell.js afterLand) set drawUntil, a Date.now() deadline: a tile not drawn yet past it is left for the
    // next render() (one frame per idle slot on an old iPad; Home Modular's nine first draws were 37 ms at 6× CPU). null: draw all.
    this.undrawn = 0;
    placed.forEach(function (p, n) {
      var it = lay[p.index], r = self.rectFor(p, it);
      var t = self.tiles[p.id];
      if (!t) { t = self.tiles[p.id] = self.makeTile(p.id); self.layer.appendChild(t.el); t.x = r.x; t.y = r.y; t.w = r.w; t.h = r.h; t.seed = n; }
      t.it = it; t.p = p; seen[p.id] = 1;
      if(self.editing){t.el.tabIndex=0;t.el.setAttribute("aria-keyshortcuts","ArrowLeft ArrowRight ArrowUp ArrowDown");t.el.setAttribute("aria-roledescription",RW.tr("Editable widget"));}else{t.el.removeAttribute("tabindex");t.el.removeAttribute("aria-keyshortcuts");t.el.removeAttribute("aria-roledescription");}
      var sizeChanged = Math.abs(t.w - r.w) > 0.5 || Math.abs(t.h - r.h) > 0.5;
      if (animate && t.id !== self.dragID) self.springTile(t, r); else if (t.id !== self.dragID) { self.stopTile(t); t.x = r.x; t.y = r.y; t.w = r.w; t.h = r.h; self.placeTile(t); }
      // regrid (rearranging's inset): a drawn tile whose contents are unchanged keeps them, scaled to its new rect, not redrawn
      // (and while rearranging, any render whose only change for a tile is the inset's few percent: a drag's reflow that came while
      // the tiles were still springing into the inset redrew every one of them, the drag's 33–50 ms first frame at 6×)
      var near = t.dw && t.dh && Math.abs(r.w - t.dw) / t.dw < 0.08 && Math.abs(r.h - t.dh) / t.dh < 0.08;
      if ((self.scaleOnly || (self.editing && near)) && t.drawn && !t.stale && t.kindKey === it.kind + "|" + it.param + "|" + it.icon && t.dw) self.fitContent(t, r);
      else if (sizeChanged || !t.drawn || t.stale || t.kindKey !== it.kind + "|" + it.param + "|" + it.icon) {
        // the tile under the finger (lifted or dragged) keeps its node and its contents until it is put down: replacing them
        // ends the touch on iPad (the target leaves the page), the web's form of native's round-15 drag bug
        if (t.drawn && (t.id === self.dragID || t.id === self.liftedID || t.id === self.renamingID)) t.stale = true;
        else if (!t.drawn && self.drawUntil && Date.now() > self.drawUntil) self.undrawn++;
        else { t.drawn = true; t.stale = false; t.kindKey = it.kind + "|" + it.param + "|" + it.icon; self.drawTile(t, r); }
      }
    });
    Object.keys(this.tiles).forEach(function (id) { if (!seen[id]) { var t = self.tiles[id]; self.stopTile(t); if (t.el.parentNode) t.el.parentNode.removeChild(t.el); delete self.tiles[id]; } });
    this.renderChrome();
  };
  /** Modular keeps Apple's own widget boxes inside the cells (hugging the outer margins); home faces fill their cells. */
  Face.prototype.rectFor = function (p, it) {
    var r = G.rect(this.geo, p.col, p.row, p.w, p.h);
    if (!this.modular) return r;
    var g = this.geo, k = g.k, lastC = p.col + p.w === g.cols, lastR = p.row + p.h === g.rows, small = p.w === 1 && p.h === 1;
    var natW = lastC && p.col > 0 ? 403.5 : 413.7, natH = (it.kind === "date" || it.kind === "dial") ? 399.4 : 440.3;
    var s = small ? Math.min(1, (g.cw + g.gx) / (natW * k), (g.ch + g.gy) / (natH * k)) : Math.min(1, g.ch / (natH * k));
    var bw = small ? natW * k * s : r.w, bh = small ? natH * k * s : r.h;
    var x = p.col === 0 ? r.x : lastC ? r.x + r.w - bw : r.x + (r.w - bw) / 2, y = (p.row === 0 ? r.y : lastR ? r.y + r.h - bh : r.y + (r.h - bh) / 2) + (this.shiftY || 0);
    return { x: x, y: y, w: bw, h: bh, s: s, trailing: lastC && p.col > 0 };
  };
  Face.prototype.makeTile = function (id) {
    var self=this,e = RW.el("div", "tile"), wig = RW.el("div", "wig"), c = RW.el("div", "tc");
    wig.appendChild(c); e.appendChild(wig);
    e.addEventListener("keydown",function(ev){
      if(!self.editing||ev.target!==e||self.gridOperation)return;
      var keys={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]},dir=keys[ev.key];
      if(dir){ev.preventDefault();ev.stopPropagation();self.moveBy(id,dir[0],dir[1]);}
      else if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();self.selected=id;self.renderChrome();}
    });
    return { id: id, el: e, wig: wig, c: c, springs: null };
  };
  RW.previewTileRadii = function (x,y,w,h,W,H,base,radius) {
    var R=radius == null ? Math.min(W,H)*.132 : Math.max(0,radius), cap=Math.min(w,h)*.5, normal=Math.min(base,cap);
    var l=Math.max(0,x), u=Math.max(0,y), e=Math.max(0,W-x-w), b=Math.max(0,H-y-h);
    // Only the corners that actually meet the rounded face need to change.
    // Use the smaller inset so unequal horizontal/vertical margins cannot expose a clipped shoulder.
    function corner(a,z){return a>=R || z>=R ? normal : Math.min(cap,Math.max(normal,R-Math.min(a,z)));}
    return [corner(l,u),corner(e,u),corner(e,b),corner(l,b)];
  };
  Face.prototype.placeTile = function (t) {
    var s = t.el.style, S = RW.S;
    var lift = (t.id === this.liftedID || t.id === this.dragID) && !(RW.gridReduceMotion&&RW.gridReduceMotion()) ? 1.04 : 1;
    var dragKey=t.id===this.dragID?t.w+"|"+t.h:null,sameDrag=dragKey&&t._dragSize===dragKey; t._dragSize=dragKey;
    if(!sameDrag){s.width = px(t.w); s.height = px(t.h);}
    if (!sameDrag && s.setProperty && !this.modular) {
      var radii=RW.previewTileRadii(t.x,t.y,t.w,t.h,RW.W,RW.H,57*this.k);
      s.setProperty("--hv-preview-radius",radii.map(px).join(" "));
      this.applyPageTileRadius(t);
    }
    var dx = t.id === this.dragID ? this.drag[0] : 0, dy = t.id === this.dragID ? this.drag[1] : 0;
    s.webkitTransform = s.transform = "translate(" + ((t.x + dx) * S).toFixed(2) + "px," + ((t.y + dy) * S).toFixed(2) + "px)" + (lift !== 1 ? " scale(" + lift + ")" : "");
    // the lifted tile shows no glass while it moves (CSS): leave its picture alone, so each frame is a transform only
    if (t.glass && !this.modular && this.wall && t.id !== this.dragID) Wall.place(t.c, this.wall, t.x + dx, t.y + dy);
  };
  // The live pager has its own dynamic radius, separate from the still/gallery previews.
  Face.prototype.applyPageTileRadius = function (t) {
    if (this.modular || !t.el.style.setProperty) return;
    if (!this.pageRadius && !this.preview) { if(t.el.style.removeProperty)t.el.style.removeProperty("--hv-page-radius"); return; }
    var radii=RW.previewTileRadii(t.x,t.y,t.w,t.h,RW.W,RW.H,57*this.k,this.pageRadius||0);
    t.el.style.setProperty("--hv-page-radius",radii.map(px).join(" "));
  };
  Face.prototype.setPageRadius = function (radius) {
    // Round in CSS pixels; only recalculate geometry when the actual visible radius changes.
    var key=Math.round(Math.max(0,radius)*RW.S*10)/10;
    if (this._pageRadiusKey===key && this._pageRadiusScale===RW.S) return;
    this._pageRadiusKey=key; this._pageRadiusScale=RW.S; this.pageRadius=key/RW.S;
    var self=this;
    if (!this.modular) Object.keys(this.tiles).forEach(function(id){self.applyPageTileRadius(self.tiles[id]);});
  };
  Face.prototype.springTile = function (t, r) {
    var self = this, reduce=RW.gridReduceMotion && RW.gridReduceMotion();
    if(reduce){this.stopTile(t);t.x=r.x;t.y=r.y;t.w=r.w;t.h=r.h;this.placeTile(t);return;}
    if(t.springs&&["x","y","w","h"].every(function(k){return t.springs[k]&&Math.abs(t.springs[k].target-r[k])<.01;}))return;
    if(!t.springs&&Math.abs(t.x-r.x)+Math.abs(t.y-r.y)+Math.abs(t.w-r.w)+Math.abs(t.h-r.h)<.02)return;
    if (RW.classic) {   // the compositor animates the move (a CSS transition); the size changes at once
      this.stopTile(t); t.el.classList.add("moving");
      t.x = r.x; t.y = r.y; t.w = r.w; t.h = r.h; this.placeTile(t);
      clearTimeout(t.movingT); t.movingT = setTimeout(function () { t.el.classList.remove("moving"); }, 300);
      return;
    }
    if (!t.springs) t.springs = {};
    ["x", "y", "w", "h"].forEach(function (k) {
      var sp = t.springs[k];
      if (!sp) sp = t.springs[k] = new RW.Spring(t[k], function (v) { t[k] = v; self.placeTileSoon(t); });
      sp.to(r[k], RW.Motion.grid);
    });
  };
  Face.prototype.stopTile = function (t) { if (t.springs) { for (var k in t.springs) t.springs[k]._stop(); t.springs = null; } };
  Face.prototype.placeTileSoon = function (t) {
    if(t.gridFrame)return;
    var self=this;t.gridFrame=true;
    requestAnimationFrame(function(){t.gridFrame=false;if(self.tiles[t.id]===t)self.placeTile(t);});
  };

  /** Fills a tile with its kind's drawing. */
  /** VoiceOver (persona Ray): every tile is a button, or a switch with its state for a toggle, named by what it shows:
      "Porch Light, Entry, On", "Thermostat, Living Room, 70 degrees". Built from the words the tile drew. */
  function speakable(t, c, res) {
    var pick = function (sel) { var e = c.querySelector(sel); return e ? String(e.textContent || "").replace(/\s+/g, " ").trim() : ""; };
    var words = [c._hvFullTitle || pick('[data-role="title"]'), pick('[data-role="subtitle"]'), pick('[data-role="value"]')].filter(Boolean);
    if (!words.length) words = [String(c.textContent || "").replace(/\s+/g, " ").trim().slice(0, 120) || (t.it && t.it.kind) || window.RW.tr("Tile")];
    var label = words.join(", ").replace(/\u00a0/g, " ").replace(/\s*[•·]\s*/g, ", ").replace(/(\d)°/g, "$1 degrees").replace(/(\d)%/g, "$1 percent");
    var it = t.it || {}, a = it.kind === "accessory" && RW.accOf ? RW.accOf(it) : null, toggle = !!(a && RW.controllable && RW.controllable(a) && a.kind !== "thermostat" && a.kind !== "lock" && a.kind !== "garage" && a.kind !== "blinds");
    t.el.setAttribute("role", toggle ? "switch" : "button");
    t.el.setAttribute("aria-label", label);
    if (toggle) t.el.setAttribute("aria-checked", res && res.on ? "true" : "false"); else t.el.removeAttribute("aria-checked");
  }
  RW.speakableTile = speakable;
  Face.prototype.drawTile = function (t, r) {
    var it = t.it, p = t.p, c = t.c;
    c.innerHTML = ""; c.style.color = ""; c.style.opacity = ""; c.style.textShadow = ""; c.bandTop = null;
    c.style.webkitTransform = c.style.transform = ""; c.style.width = c.style.height = ""; t.dw = r.w; t.dh = r.h;   // (fitContent's scale off; drawn at this size)
    if (this.modular) { RW.Modular.draw(this, t, r); speakable(t, c, null); this.placeTile(t); return; }
    // one ink per grid (TILES-SPEC §5): the whole wallpaper decides, so neighbouring tiles never alternate black and white words
    var ctx = { it: it, p: p, w: r.w, h: r.h, k: this.k, dense: this.dense, dark: Wall.pale(this.wall, { x: 0, y: 0, w: RW.W, h: RW.H }), face: this, settled: t.settled };
    if (RW.tileRowWraps) { var lay = this.layout(); ctx.rowWraps = RW.tileRowWraps(this, p, lay, G.place(lay, this.geo.cols, this.geo.rows)); }
    var fn = RW.Tiles[it.kind] || RW.Tiles.photo;
    var res = fn(ctx, c) || {};
    t.res = res;
    var glass = res.glass !== false && !res.on, on = !!res.on;
    t.glass = glass;
    var radius = 57 * this.k;
    t.el.className = "tile" + (glass ? " glass" : "") + (on ? " on" : "") + (res.glass === false ? " bare" : "");
    t.el.style.borderRadius = c.style.borderRadius = t.wig.style.borderRadius = px(radius);
    c.style.backgroundImage = glass && this.wall ? RW.cssURL(this.wall.bright) : "";
    c.style.backgroundColor = glass && !this.wall ? "rgba(255,255,255,.09)" : "";
    if (glass && this.wall) Wall.place(c, this.wall, t.x, t.y); else c.style.backgroundSize = "";
    if (glass && !ctx.dark) c.style.textShadow = "0 " + px(1.2 * this.k) + " " + px(3 * this.k) + " rgba(0,0,0,.34)";
    // the wash under the words (TileWash): white ink on OFF glass only; none on the ON plate, dark ink or flat style
    var wa = glass && this.wall && !ctx.dark && !RW.params.nowash ? Wall.wash(this.wall, { x: r.x != null ? r.x : t.x, y: r.y != null ? r.y : t.y, w: r.w, h: r.h }, p && p.h === 1) : 0;
    if (wa > 0.005) {
      var we = RW.el("div", "wash"), tone = function (f) { return "rgba(0,0,0," + (wa * f).toFixed(3) + ")"; };
      we.style.borderRadius = px(radius);
      // The same soft material for every tile height, not a solid large-tile plate.
      we.style.background = "-webkit-gradient(linear, 0 0, 0 100%, from(" + tone(0.35) + "), to(" + tone(1) + "))";
      we.style.background = "-webkit-linear-gradient(top, " + tone(0.35) + " 0%, " + tone(1) + " 100%)";
      we.style.background = "linear-gradient(to bottom, " + tone(0.35) + " 0%, " + tone(1) + " 100%)";
      c.insertBefore(we, c.firstChild);
    }
    t.wash = wa;
    speakable(t, c, res);
    if (!c.querySelector(".rim")) c.appendChild(RW.el("div", "rim"));
    var rim = c.querySelector(".rim"), rw = 2.2 * this.k * RW.S;
    rim.style.borderRadius = px(radius);
    rim.style.boxShadow = res.glass === false ? "none" : "inset 0 " + rw.toFixed(2) + "px 0 rgba(255,255,255," + (on ? 0.41 : 0.69) + "), inset 0 -" + rw.toFixed(2) + "px 0 rgba(255,255,255," + (on ? 0.47 : 0.78) + "), inset 0 0 0 " + (rw * 0.6).toFixed(2) + "px rgba(255,255,255," + (on ? 0.03 : 0.05) + ")";
    this.placeTile(t);
  };
  /** Redraws tile contents after a state change (only tiles that show `id`, or all). */
  Face.prototype.refresh = function (id) { if (RW.FacePrefs) RW.FacePrefs.inst = this.id;
    var self = this;
    Object.keys(this.tiles).forEach(function (k) {
      var t = self.tiles[k]; if (!t.it || t.dimming || t.renaming || !t.drawn) return;   // (a tile not drawn yet is drawn fresh by the next render; one being renamed keeps its field)
      if (id && !self.shows(t.it, id)) return;
      if (t.id === self.dragID || t.id === self.liftedID || t.id === self.resizing) { t.stale = true; return; }
      self.drawTile(t, { x: t.x, y: t.y, w: t.w, h: t.h, s: self.modular ? self.rectFor(t.p, t.it).s : 1, trailing: self.modular ? self.rectFor(t.p, t.it).trailing : false });
    });
  };
  Face.prototype.shows = function (it, id) {
    if (it.kind === "accessory") return it.param === id || !it.param;
    if (it.kind === "thermostat") return id.indexOf("climate.") === 0 || id.indexOf("sensor.") === 0;
    if (it.kind === "homeApp") return true;
    if (it.kind === "group" || it.kind === "room") return RW.members(it).some(function (a) { return a.id === id; });
    if (it.kind === "rotate") return true;
    if (it.kind === "music") return id.indexOf("media_player.") === 0;
    if (it.kind === "haCamera") return id === it.param;
    if (/^ha[A-Z]/.test(it.kind) && RW.dashShows) return RW.dashShows(it, id);
    return false;
  };
  Face.prototype.tick = function (now) { if(this.preview&&Date.now()<(this._previewSweepUntil||0))return; if (RW.FacePrefs) RW.FacePrefs.inst = this.id;
    var self = this;
    Object.keys(this.tiles).forEach(function (k) {
      var t = self.tiles[k]; if (!t.res) return;
      if (t.res.tick) t.res.tick(now);
      if (t.res.rotate && !self.gridOperation) { var i = Math.floor(now.getTime() / 1000 / t.res.rotate.interval) % (RW.Grid.rotateParse(t.it.param).items.length || 1); if (i !== t.res.rotate.index) self.crossfade(t); }
    });
  };
  Face.prototype.minute = function () { if (RW.FacePrefs) RW.FacePrefs.inst = this.id; this.refreshKinds(["upNext", "homeApp", "weather", "date", "month", "agenda", "sun", "clock"]); if(RW.renderDateComplication)RW.renderDateComplication(this,new Date()); };
  Face.prototype.refreshKinds = function (kinds) {
    var self = this;
    Object.keys(this.tiles).forEach(function (k) { var t = self.tiles[k]; if (t.it && t.id!==self.dragID && t.id!==self.resizing && kinds.indexOf(t.it.kind) >= 0 && !(t.it.kind === "clock" && t.it.param !== "digital" && t.p.w === 1)) self.drawTile(t, self.rectOf(t)); });
  };
  Face.prototype.rectOf = function (t) { var r = this.rectFor(t.p, t.it); return { x: t.x, y: t.y, w: t.w, h: t.h, s: r.s, trailing: r.trailing }; };
  Face.prototype.crossfade = function (t) {
    var self = this, old = t.c.cloneNode(true); old.className += " fadeout";
    t.wig.appendChild(old);
    this.drawTile(t, this.rectOf(t));
    t.c.style.opacity = 0;
    RW.tween(0.6, "inout", function (q) { t.c.style.opacity = q; old.style.opacity = 1 - q; }, function () { if (old.parentNode) old.parentNode.removeChild(old); t.c.style.opacity = ""; });
  };

  /* ================= touches ================= */
  Face.prototype.tileAt = function (pt) {
    var self = this, hit = null, best = -1;
    Object.keys(this.tiles).forEach(function (k) {
      var t = self.tiles[k];
      if (pt.x >= t.x && pt.x <= t.x + t.w && pt.y >= t.y && pt.y <= t.y + t.h) { var z = t.id === self.dragID ? 2 : 1; if (z > best) { best = z; hit = t; } }
    });
    return hit;
  };
  /** A finger came down at pt (canvas pts). Returns a tracker {move, up, cancel, claimed} or null. */
  var TAP_MS = 700, TAP_PT = 24, DIM_PT = 40, DIM_MS = 250, TWICE_MS = 350;
  RW.touchRules = { tapMs: TAP_MS, tapPt: TAP_PT, dimPt: DIM_PT, dimMs: DIM_MS, twiceMs: TWICE_MS };
  Face.prototype.holdTile = function(t) {
    if (!t || !t.it || RW.App.layers.length || RW.App.moving || RW.App.face()!==this || this.editing) return false;
    var it=t.it, rect={x:t.x,y:t.y,w:t.w,h:t.h}, a, src;
    if(it.kind==="accessory"){
      a=RW.accOf(it); if(!a)return false;
      RW.haptic(); if(a.kind==="camera" && RW.LiveCamera) RW.LiveCamera.open(a.id);
      else RW.App.openDetail(a.id,rect,this.tileRef(t));
      return true;
    }
    if(it.kind==="thermostat"){
      src=(t.res&&t.res.hero)||(RW.heroSource?RW.heroSource(it.param):null);
      if(src&&src.kind==="thermostat"){RW.haptic();RW.App.openDetail(src.t.id,rect,tileRefFor(this,t,src.t.id));return true;}
      if(src&&src.kind=="sensor"){RW.haptic();RW.App.openDetail(src.a.id,rect,this.tileRef(t));return true;}
    }
    if(it.kind==="haCamera" && it.param){RW.haptic();if(RW.LiveCamera)RW.LiveCamera.open(it.param);else RW.App.openDetail(it.param,rect,this);return true;}
    if(it.kind==="group" || it.kind==="room" || it.kind==="homeApp"){RW.haptic();RW.App.openScreen("homeApp",rect);return true;}
    return false;
  };
  Face.prototype.down = function (pt, target) {
    var self = this;
    if (target && target.closest && target.closest(".chrome .ctl:not(.rzh), .chrome .picker")) return null;   // controls handle their own taps
    var rz = target && target.closest && target.closest(".chrome .rzh");
    if (this.editing && rz && this.tiles[rz.getAttribute("data-id")]) return this.resizeTracker(this.tiles[rz.getAttribute("data-id")], pt, rz);
    var t = this.tileAt(pt);
    if (this.editing) {
      if (!t) return { claimed: true, move: function () {}, up: function (q) { if (Math.hypot(q.x - pt.x, q.y - pt.y) < 10) self.finish(); }, cancel: function () {} };
      // a tap on the tile's own title renames it in place (homeview-tile-alias.js); a drag still reorders
      var ttl = target && target.closest ? target.closest('[data-role="title"]') : null;
      return this.editTracker(t, pt, ttl && t.c.contains(ttl) && RW.Alias && RW.Alias.can(t.it) ? ttl : null);
    }
    // Stationary hold on an accessory opens its controls; clock/blank space opens face customization.
    if (!t) return RW.faceHold ? RW.faceHold(this, pt) : null;
    var tr = { claimed: false, start: pt, t0: Date.now(), moved: false, dim: null };
    var lv = t.res && t.res.level;
    // Horizontal face paging stays available; vertical adjustment uses the device capability.
    tr.hold = setTimeout(function () {
      if (tr.moved || tr.dim) return;
      var detailKind=t.it && ["accessory","thermostat","haCamera","group","room","homeApp"].indexOf(t.it.kind)>=0;
      if (detailKind) { tr.claimed = true; tr.fired = true; self.holdTile(t); return; }
      if (!RW.openFaceGallery || !RW.openFaceGallery(self)) return;
      tr.claimed = true; tr.fired = true;
    }, t.it && ["accessory","thermostat","haCamera","group","room","homeApp"].indexOf(t.it.kind)>=0 ? 550 : (RW.faceHoldMs || 800));
    // tremor-safe (owner: accessibility before pixel-matching; persona Ray, low vision and a tremor): a tap is anything up to
    // TAP_MS and TAP_PT of wobble; drag-to-dim only after DIM_PT of mostly-vertical movement held DIM_MS, and it starts from where
    // the finger is then (no jump); a second tap within TWICE_MS of the last one is ignored (no double toggle); the stationary hold remains a separate gesture
    tr.move = function (q) {
      var dx = q.x - pt.x, dy = q.y - pt.y, d = Math.hypot(dx, dy);
      if (tr.fired) return;
      if (tr.dim) { tr.dim.move(dy - tr.dimFrom); return; }
      if (d > 12) clearTimeout(tr.hold);
      if (d > TAP_PT) tr.moved = true;
      if (!tr.dim && lv && Math.abs(dy) > DIM_PT && Math.abs(dy) > 1.5 * Math.abs(dx) && Date.now() - tr.t0 >= DIM_MS && Date.now() - tr.t0 < 950) {
        tr.dim = self.dimmer(t, lv); tr.claimed = true; tr.dimFrom = dy; tr.dim.move(0);
      }
    };
    tr.up = function (q, target2) {
      clearTimeout(tr.hold);
      if (tr.dim) { tr.dim.end(); return; }
      if (tr.fired) return;
      if (tr.moved || Math.hypot(q.x-pt.x,q.y-pt.y)>TAP_PT || Date.now() - tr.t0 > TAP_MS) return;
      var now = Date.now(); if (now - (self.lastTapAt || 0) < TWICE_MS) return;
      self.lastTapAt = now;
      self.tap(t, { x: (q.x - t.x) / t.w, y: (q.y - t.y) / t.h }, target2 || target);
    };
    tr.cancel = function () { clearTimeout(tr.hold); if (tr.dim) tr.dim.end(); };
    return tr;
  };
  Face.prototype.editTracker = function (t, pt, ttl) {
    var self = this, moved = false;
    return { claimed: true,
      // the same tap rule as outside rearranging (TAP_PT of wobble is still a tap: it selects, it doesn't start a drag)
      move: function (q) { var dx = q.x - pt.x, dy = q.y - pt.y; if (moved || Math.hypot(dx,dy)*(RW.S||1)>9) { moved = true; self.dragSoon(t, [dx,dy]); } },
      up: function (q) { if(moved&&q)self.dragSoon(t,[q.x-pt.x,q.y-pt.y]);self.flushDrag(); if (self.dragID) self.drop(t,true); else { self.selected = ttl ? t.id : self.selected === t.id ? null : t.id; self.picking = null; self.browse = null; self.renderChrome(); if (ttl && RW.Alias) RW.Alias.inlineTile(self, t, ttl); } },
      cancel: function () { self.pendingDrag=null; if (self.dragID) self.drop(t,false); } };
  };
  /** Tap: the face is a quick-action surface, independent from the split tiles inside Home. */
  Face.prototype.tap = function (t, u, target) {
    var it = t.it, rect = { x: t.x, y: t.y, w: t.w, h: t.h };
    if (this.modular) { RW.Modular.tap(this, t, u); return; }
    if (target && target.closest) { var st = target.closest("[data-step]"); if (st && it.kind === "thermostat") { var hs = t.res && t.res.hero, th = hs && hs.kind === "thermostat" ? hs.t : null; if (th) Home.setTarget(th, (th.target || 70) + (+st.getAttribute("data-step")) * (th.step || 1)); return; } }
    switch (it.kind) {
      case "thermostat":
        // the hero's own source: the thermostat's page, the sensor's page, or Weather; nothing with no sensor at all
        var src = (t.res && t.res.hero) || (RW.heroSource ? RW.heroSource(it.param) : { kind: "none" });
        if (src.kind === "thermostat") RW.App.openDetail(src.t.id, rect, tileRefFor(this, t, src.t.id));
        else if (src.kind === "sensor") RW.App.openDetail(src.a.id, rect, this.tileRef(t));
        else if (src.kind === "outdoor") RW.App.openScreen("weather", rect);
        return;
      case "clock": RW.App.openScreen("worldClock", rect); return;
      case "homeApp": RW.App.openScreen("homeApp", rect); return;
      case "weather": RW.App.openScreen("weather", rect); return;
      case "upNext": RW.App.openScreen("calendar", rect); return;
      case "scene": var sc = RW.sceneOf(it); if (sc) { Home.run(sc); this.flash(t); } return;
      case "accessory":
        var a = RW.accOf(it); if (!a) return;
        if (RW.AccessoryControls) RW.AccessoryControls.quick(a, rect, null, this.tileRef(t));
        else Home.toggle(a);
        return;
      case "group": case "room": RW.toggleAll(RW.members(it)); return;
      case "haCamera": if (RW.LiveCamera) RW.LiveCamera.open(it.param); else if (it.param) RW.App.openDetail(it.param, rect, this); return;
      default: if (/^ha[A-Z]/.test(it.kind) && RW.dashTap) { RW.dashTap(it, t.res, target, rect, this); return; }
      case "photo":
        // a real home with no photos of its own yet: the tile says "Add Your Own" and opens Settings → Photos
        if (t.res && t.res.addPhotos) { if (RW.Photos && RW.Photos.prompt) RW.Photos.prompt(); else if (RW.Settings && RW.Settings.open) RW.Settings.open("photos", rect); return; }
        RW.photoIndex = (RW.photoIndex || 0) + 1; this.refreshKinds(["photo", "rotate"]); return;
      case "rotate": return;
    }
  };
  /** Kinds whose tap opens their page instead of toggling (the owner: locks and garage doors toggle like every other tile). */
  var TAP_OPENS = { lock: false, garage: false };
  /** The label band: from the top of the title line (the tile's own layout, tiles.js labels) to the tile's bottom edge;
      about the bottom 41% of a 1 x 1, the same physical band on bigger tiles. */
  Face.prototype.inBand = function (t, u) {
    var top = t.c && t.c.bandTop != null ? t.c.bandTop : t.h - 0.41 * Math.min(t.h, this.geo.ch);
    // a narrow tile (a phone) wraps its name onto two or three lines, which put the band at 41 % of the tile: a tap in the
    // middle opened the page instead of switching the light. The top 55 % always toggles (iPad tiles are already below that).
    return u.y * t.h >= Math.max(top, 0.55 * t.h);
  };
  Face.prototype.flash = function (t) {
    var f = RW.el("div", "flash"); f.style.borderRadius = t.el.style.borderRadius; t.wig.appendChild(f);
    RW.tween(0.45, "out", function (q) { f.style.opacity = 0.35 * (1 - q); }, function () { if (f.parentNode) f.parentNode.removeChild(f); });
  };

  /* ---------- drag-to-dim (LevelDrag) ---------- */
  Face.prototype.dimmer = function (t, lv) {
    var self = this, on = lv.targets.filter(function (a) { return a.isOn; });
    var base = on.length ? on.reduce(function (s, a) { return s + (a.level == null ? 100 : a.level); }, 0) / on.length : 0;
    var step = lv.lead.kind === "fan" ? Math.max(1,Number((Home.states[lv.lead.id]||{}).attributes && Home.states[lv.lead.id].attributes.percentage_step)||1) : 1, level = base, sentAt = 0, sent = -1, trail = null;
    var fill = RW.levelFill(t.w, t.h, lv.lead.kind, lv.symbol);
    fill.style.borderRadius = t.el.style.borderRadius;
    t.wig.appendChild(fill); fill.set(level); t.dimming = true;
    fill.style.opacity = 0; RW.tween(0.12, "out", function (q) { fill.style.opacity = q; });
    var lastDy = 0, queued = false, finished=false;
    function apply() {
      queued = false;
      if(finished)return;
      var raw = RW.clamp(base - lastDy / Math.max(t.h, 120) * 100, 0, 100), x = RW.clamp(Math.round(raw / step) * step,0,100);
      if (x !== level) { level = x; fill.set(level); preview(); }
    }
    function preview() {
      if (level === sent) return;
      var wait = 150 - (Date.now() - sentAt);
      if (wait <= 0) { sent = level; sentAt = Date.now(); lv.targets.forEach(function (a) { Home.setLevel(a, level, false); }); }
      else if (!trail) trail = setTimeout(function () { trail = null; preview(); }, wait);
    }
    return {
      // touch events can come faster than frames: the newest position is applied once per frame
      move: function (dy) {
        lastDy = dy;
        if (!queued) { queued = true; requestAnimationFrame(apply); }
      },
      end: function () {
        if (queued) apply();
        finished=true;clearTimeout(trail);
        lv.targets.forEach(function (a) { Home.setLevel(a, level, true); });
        t.dimming = false;
        // the level just set shows as the tile's state ("35%") while the echoes of the earlier previews come back (native settled)
        t.settled = { level: level, until: Date.now() + 3000 };
        clearTimeout(t.settledT); t.settledT = setTimeout(function () { t.settled = null; if (self.tiles[t.id] === t) self.drawTile(t, self.rectOf(t)); }, 3050);
        RW.tween(0.25, "out", function (q) { fill.style.opacity = 1 - q; }, function () { if (fill.parentNode) fill.parentNode.removeChild(fill); self.refresh(lv.lead.id); });
      }
    };
  };

  /* ---------- rearranging ---------- */
  Face.prototype.beginEditing = function (id) {
    var was = this.editing;
    this.editing = true; this.selected = id; this.el.classList.add("editing");
    RW.App.editing(true);
    if (!was) this.regrid();   // the grid insets above the raised + / Customize / Done
    this.renderChrome();
  };
  RW.gridReduceMotion=function(){return !!((document.documentElement.classList&&document.documentElement.classList.contains("reduce"))||(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches));};
  /** Non-interactive target indicator uses the real tile radius and the existing layer.
      Its check/cross has a shape as well as colour, with no permanent editing chrome. */
  Face.prototype.gridTarget=function(p,ok,it){
    if(!p){if(this.snapGuide&&this.snapGuide.parentNode)this.snapGuide.parentNode.removeChild(this.snapGuide);this.snapGuide=null;return;}
    var b=this.snapGuide;
    if(!b){b=this.snapGuide=RW.el("div","hf-grid-target");b.setAttribute("aria-hidden","true");this.layer.appendChild(b);}
    RW.toggleClass(b,"blocked",!ok);
    var r=this.rectFor(p,it);RW.box(b,r.x,r.y,r.w,r.h);
    b.style.borderRadius=px(Math.min(r.w/2,r.h/2,(this.modular?15:57)*this.k));
    b.innerHTML=ok?"":'<span aria-hidden="true">×</span>';
  };
  Face.prototype.startGridOperation=function(t,type){
    var start=G.clone(this.layout()),from=G.place(start,this.geo.cols,this.geo.rows).filter(function(p){return p.id===t.id;})[0];
    if(!from)return null;
    var op={type:type,start:start,oldDraft:this.draft,from:from,geo:this.geo,id:t.id,cell:[from.col,from.row],valid:true,plan:null,shift:this.shiftY||0};
    op.origin={x:t.x,y:t.y,w:t.w,h:t.h};this.gridOperation=op;return op;
  };
  Face.prototype.dragTo = function (t, tr) {
    if(this.dragID!==t.id){
      if(this.gridOperation)return;
      var op=this.startGridOperation(t,"move");if(!op)return;
      this.stopTile(t);t.el.classList.remove("moving");this.dragID=t.id;this.drag=[0,0];this.selected=null;this.picking=null;this.browse=null;
      this.el.classList.add("hf-grid-dragging");this.renderChrome();t.el.classList.add("lifted");RW.haptic();
      this.gridTarget(op.from,true,t.it);
    }
    var op=this.gridOperation;if(!op||op.geo!==this.geo)return;
    var from=op.from,g=op.geo,base=G.rect(g,from.col,from.row,from.w,from.h);
    var cell=G.snapCell(g,base.x+tr[0],base.y+tr[1],from.w,from.h,op.cell);
    if(cell[0]!==op.cell[0]||cell[1]!==op.cell[1]){
      op.cell=cell;var plan=G.planEdit(op.start,t.id,cell[0],cell[1],g.cols,g.rows);
      var previous=op.plan,valid=plan.ok;
      op.plan=plan;op.valid=valid;
      var next=valid&&plan.changed?plan.layout:op.start;
      this.draft=next;
      this.gridTarget(plan.target,valid,t.it);
      if(!previous||previous.layout!==next){this.render(true);}
      if(valid&&(!previous||!previous.ok||previous.target.col!==plan.target.col||previous.target.row!==plan.target.row))RW.haptic();
    }
    // Preserve the finger's original pickup offset; the visual rect of modular
    // tiles may differ from the grid rect. No jumps when the surrounding layout moves.
    var landed=op.valid&&op.plan?op.plan.target:from,rect=this.rectFor(landed,t.it);
    t.x=rect.x;t.y=rect.y;t.w=rect.w;t.h=rect.h;
    this.drag=[op.origin.x+tr[0]-t.x,op.origin.y+tr[1]-t.y];this.placeTile(t);
  };
  Face.prototype.flushDrag = function () { if (this.pendingDrag) { var p = this.pendingDrag; this.pendingDrag = null; this.dragTo(p[0], p[1]); } };
  Face.prototype.dragSoon = function (t, tr) {
    var self = this; this.pendingDrag = [t, tr];
    if (this.dragQueued) return; this.dragQueued = true;
    requestAnimationFrame(function () { self.dragQueued = false; var p = self.pendingDrag; self.pendingDrag = null; if (p && self.editing !== false) self.dragTo(p[0], p[1]); });
  };
  Face.prototype.drop = function (t,commit) {
    if(commit!==false)this.flushDrag();else this.pendingDrag=null;
    var op=this.gridOperation;
    if(!op||!t||op.id!==t.id)return;
    var dx=this.drag?this.drag[0]:0,dy=this.drag?this.drag[1]:0;
    var accept=commit!==false&&op.valid&&op.plan&&op.plan.changed;
    this.dragID=null;this.drag=[0,0];this.gridOperation=null;this.gridTarget(null);
    this.el.classList.remove("hf-grid-dragging");t.el.classList.remove("lifted");
    this.draft=op.oldDraft;
    if(accept){this.save(op.plan.layout);this.draft=null;}
    this.selected=t.id;
    // Start the return animation at the actual lifted position. A cancelled or
    // invalid drop returns to the original layout without a write.
    this.stopTile(t);t.x+=dx;t.y+=dy;this.placeTile(t);
    if(RW.classic)void t.el.offsetWidth;
    this.render(true);
  };
  Face.prototype.moveBy=function(id,dx,dy){
    var p=this.placed().filter(function(x){return x.id===id;})[0];if(!p||p.col+dx<0||p.row+dy<0||p.col+dx+p.w>this.geo.cols||p.row+dy+p.h>this.geo.rows)return false;
    return this.moveToCell(id,p.col+dx,p.row+dy);
  };
  Face.prototype.moveToCell=function(id,c,r){
    var plan=G.planEdit(this.layout(),id,c,r,this.geo.cols,this.geo.rows);
    if(!plan.ok){if(this.tiles[id])this.nudge(this.tiles[id]);return false;}
    if(plan.changed){this.save(plan.layout);this.selected=id;this.render(true);RW.haptic();}
    return true;
  };
  Face.prototype.save = function (g) { G.store.set(this.id, g); if (RW.Alias && !this._noSweep) RW.Alias.sweep(this.id); };   // names of tiles that are gone go with them
  /** The tile reference the popups rename through (homeview-tile-alias.js). */
  Face.prototype.tileRef = function (t) { return RW.Alias ? RW.Alias.ref(this, t) : null; };
  function tileRefFor(face, t, entity) { var r = face.tileRef(t); if (r) r.entity = entity; return r; }
  Face.prototype.resize = function (id, size) {
    var g = G.clone(this.layout()), got = G.resize(g, id, size, this.geo.cols, this.geo.rows);
    if(got){this.save(g);this.render(true);RW.haptic();}
    else if(this.tiles[id])this.nudge(this.tiles[id]);return !!got;
  };
  /** A short wiggle: requested placement could not fit without changing other tiles. */
  Face.prototype.nudge = function (t) {
    var self=this,w=t.wig;
    if(this.editing){
      if(this.gridHint&&this.gridHint.parentNode)this.gridHint.parentNode.removeChild(this.gridHint);
      var hint=this.gridHint=RW.el("div","hf-grid-hint");hint.textContent=RW.tr("Not enough space");hint.setAttribute("role","status");
      hint.style.left=px(t.x+t.w/2);hint.style.top=px(t.y+Math.min(t.h*.25,40));this.layer.appendChild(hint);
      clearTimeout(this.gridHintT);this.gridHintT=setTimeout(function(){if(hint.parentNode)hint.parentNode.removeChild(hint);if(self.gridHint===hint)self.gridHint=null;},1400);
    }
    if(RW.gridReduceMotion&&RW.gridReduceMotion())return; w.classList.remove("nudge"); void w.offsetWidth; w.classList.add("nudge");
    clearTimeout(t.nudgeT); t.nudgeT = setTimeout(function () { w.classList.remove("nudge"); }, 450);
  };
  /** The corner handle: drag it and the tile takes any span of whole cells (1 x 1 to the grid), snapping cell by cell while the
      others reflow (GridLayout's resize / unpinOverlaps). Only transforms and sizes change while the finger is down: the chrome
      (the handle under the finger) and the tile's node stay as they are. */
  Face.prototype.resizeTracker = function (t, pt, handle) {
    if(this.gridOperation)return null;
    var self=this,geo=this.geo,op=this.startGridOperation(t,"resize");if(!op)return null;
    var p0=op.from,r0=G.rect(geo,p0.col,p0.row,p0.w,p0.h),span=[p0.w,p0.h],pend=null,queued=false,ended=false;
    this.resizing=t.id;this.selected=t.id;this.el.classList.add("resizing");handle.classList.add("on");
    this.gridTarget(p0,true,t.it);
    function apply(){
      queued=false;if(ended||!pend||self.gridOperation!==op)return;
      var q=pend;pend=null;
      var next=G.snapSpan(geo,r0.w+q[0],r0.h+q[1],span,geo.cols-p0.col,geo.rows-p0.row);
      if(next[0]===span[0]&&next[1]===span[1])return;
      span=next;var plan=G.planEdit(op.start,t.id,p0.col,p0.row,geo.cols,geo.rows,span[0]===p0.w&&span[1]===p0.h?null:span);
      op.plan=plan;op.valid=plan.ok;self.draft=plan.ok&&plan.changed?plan.layout:op.start;
      self.render(true);self.gridTarget(plan.target,plan.ok,t.it);
      var target=plan.target&&plan.ok?plan.target:p0,r=G.rect(geo,target.col,target.row,target.w,target.h);
      handle.style.webkitTransform=handle.style.transform="translate("+RW.px(r.x+r.w-r0.x-r0.w)+","+RW.px(r.y+r.h-r0.y-r0.h)+")";
      if(plan.ok)RW.haptic();
    }
    function end(commit,q){
      if(ended)return;
      if(commit&&q){pend=[q.x-pt.x,q.y-pt.y];apply();}else if(commit)apply();
      ended=true;pend=null;self.resizing=null;self.el.classList.remove("resizing");self.gridTarget(null);
      self.gridOperation=null;self.draft=op.oldDraft;
      if(commit&&op.valid&&op.plan&&op.plan.changed){self.save(op.plan.layout);self.draft=null;}
      self.render(true);
    }
    return {claimed:true,
      move:function(q){if(ended)return;pend=[q.x-pt.x,q.y-pt.y];if(!queued){queued=true;requestAnimationFrame(apply);}},
      up:function(q){end(true,q);},cancel:function(){end(false);}};
  };
  Face.prototype.remove = function (id) {
    var g = G.clone(this.layout()).filter(function (x) { return x.id !== id; });
    if (this.selected === id) { this.selected = null; this.picking = null; }
    this.save(g); this.render(true);
  };
  /** The tile's name as it shows it (its first line of words), for the badge's label and the Undo pill. */
  Face.prototype.tileName = function (id) {
    var t = this.tiles[id], els = t && t.c ? t.c.querySelectorAll("*") : [], i, n;
    for (i = 0; i < els.length; i++) for (n = els[i].firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && /\S/.test(n.nodeValue)) return n.nodeValue.replace(/^\s+|\s+$/g, "");
    return "tile";
  };
  /** A − badge's tap: the tile goes at once, and for 5 s an Undo pill puts it and the whole layout back exactly as they were. */
  Face.prototype.removeWithUndo = function (id) {
    var self = this, before = G.clone(this.layout()), hadDraft = !!this.draft, name = this.tileName(id);
    this._noSweep = true;   // the name waits with the tile for Undo
    this.remove(id); this._noSweep = false;
    clearTimeout(this.undoT);
    this.undoRemove = { layout: before, draft: hadDraft, name: name };
    this.undoT = setTimeout(function () { self.undoRemove = null; self.renderChrome(); if (RW.Alias) RW.Alias.sweep(self.id); }, 5000);
    this.renderChrome();
  };
  Face.prototype.undoRemoval = function () {
    var u = this.undoRemove; if (!u) return;
    clearTimeout(this.undoT); this.undoRemove = null;
    if (u.draft) this.draft = u.layout; else this.save(u.layout);
    this.render(true);
  };
  Face.prototype.finish = function () {
    if(this.gridOperation&&this.dragID)this.drop(this.tiles[this.dragID],false);
    else if(this.gridOperation){this.draft=this.gridOperation.oldDraft;this.gridOperation=null;this.resizing=null;this.gridTarget(null);}
    clearTimeout(this.undoT); this.undoRemove = null;   // Done makes a removal final
    if (RW.Alias) RW.Alias.sweep(this.id);
    if (this.draft) { this.save(this.draft); this.draft = null; }
    this.editing = false; this.selected = null; this.picking = null; this.browse = null; this.adding = false; this.dragID = null; this.liftedID = null;
    if(this.gridHint&&this.gridHint.parentNode)this.gridHint.parentNode.removeChild(this.gridHint);this.gridHint=null;clearTimeout(this.gridHintT);
    this.el.classList.remove("editing");this.el.classList.remove("resizing");this.el.classList.remove("hf-grid-dragging");
    RW.App.editing(false);
    this.regrid();   // back to the full grid
  };

  /* ---------- rearrange chrome: badges, size bar, Change…, +, Done ---------- */
  Face.prototype.renderChrome = function () {
    var self = this, ch = this.chrome;
    if (this.resizing || (this.dragID&&this._dragChromeHidden)) return;   // the handle under the finger stays the node it is (a removed node loses the rest of its touch)
    ch.innerHTML = "";
    this._dragChromeHidden=!!this.dragID;
    if (!this.editing) return;
    var placed = G.place(this.layout(), this.geo.cols, this.geo.rows), lay = this.layout();
    // the selected tile's resize handle on its bottom-right corner (a glass corner grip, 44 pt to touch), concentric with its
    // rounded corner: only that tile's (owner: a white arc on every tile at once crowded the edges)
    if (!this.dragID) placed.forEach(function (p) {
      var t = self.tiles[p.id]; if (!t || p.id !== self.selected) return;
      var r = G.rect(self.geo, p.col, p.row, p.w, p.h), sz = Math.max(44,44/(RW.S||1)), rad = (self.modular ? 15 : 57) * self.k, inset = 5;
      var a = Math.max(6, rad - inset), x1 = sz - inset, y1 = sz - inset;
      var hd = RW.el("div", "ctl rzh", '<svg width="' + RW.n(sz).toFixed(1) + '" height="' + RW.n(sz).toFixed(1) + '" viewBox="0 0 ' + sz + " " + sz + '"><path d="M' + x1 + " " + Math.max(4, y1 - a - 10) + " L" + x1 + " " + (y1 - a) + " A" + a + " " + a + " 0 0 1 " + (x1 - a) + " " + y1 + " L" + Math.max(4, x1 - a - 10) + " " + y1 + '" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>');
      RW.box(hd, r.x + r.w - sz + 6, r.y + (self.modular ? self.shiftY || 0 : 0) + r.h - sz + 6, sz, sz);
      hd.setAttribute("data-id", p.id);
      ch.appendChild(hd);
    });
    if (!this.dragID) placed.forEach(function (p, n) {
      var t = self.tiles[p.id]; if (!t) return;
      // native's remove badge: a 34-pt minus disc centred 14 pt in from the tile's top-left corner, touched anywhere in at least
      // 44 screen points (accessibility round 2: a tremor; 52 canvas pts is only 39 pt on a 1024-wide iPad)
      var tr0 = t.it ? self.rectFor(p, t.it) : t, hz = Math.max(52, Math.ceil(44 / (RW.S || 1)) + 2);
      var b = RW.el("div", "ctl badge wobble w" + (n % 3), RW.icon("minus.circle.fill", RW.n(34)));
      RW.box(b, tr0.x + 14 - hz / 2, tr0.y + 14 - hz / 2, hz, hz);
      b.setAttribute("role", "button"); b.setAttribute("aria-label", "Remove " + self.tileName(p.id));
      b.onclick = function (e) { e.stopPropagation(); self.removeWithUndo(p.id); };
      ch.appendChild(b);
    });
    if (!this.dragID && this.selected) {
      var p = placed.filter(function (x) { return x.id === self.selected; })[0];
      if (p) {
        var it = lay[p.index], r = G.rect(this.geo, p.col, p.row, p.w, p.h), bar = this.sizeBar(it, r);
        ch.appendChild(bar.el);
        if (this.picking === it.id) ch.appendChild(RW.Picker.panel(this, it, r, bar.rect));
      }
    }
    // the 5 s Undo after a removal (accessibility round 2: one tap removed a tile for good): "Removed Porch Light · Undo"
    if (this.undoRemove) {
      var u = this.undoRemove, pill = RW.el("div", "ctl capsule undopill"), lab = RW.el("span", "");
      lab.textContent = window.RW.tr("Removed ") + u.name + " · "; pill.appendChild(lab);
      var ub = RW.el("span", "undo"); ub.textContent = window.RW.tr("Undo"); ub.setAttribute("role", "button"); pill.appendChild(ub);
      pill.style.height = px(48); pill.style.fontSize = px(22); pill.style.padding = "0 " + px(24);
      var bbr = this.bottomBarRect(); pill.style.bottom = px(RW.H - bbr.y + 12);
      pill.onclick = function (e) { e.stopPropagation(); self.undoRemoval(); };
      ch.appendChild(pill);
    }
    var bottom = RW.el("div", "ctl bottombar");
    bottom.appendChild(cap("+", true, function () { self.adding = !self.adding; self.picking = null; self.browse = null; self.renderChrome(); }, this.adding));
    bottom.appendChild(cap(window.RW.tr("Customize"), false, function () { RW.App.customize(self, "WIDGETS"); }));
    bottom.appendChild(cap(window.RW.tr("Done"), false, function () { self.finish(); }));
    // native: slim 44-pt capsules centred on the face's bottom edge, in its margin, so they never sit on a bottom tile's name
    bottom.style.bottom = px(this.barInset()); bottom.style.height = px(44); bottom.style.zIndex = "26"; ch.appendChild(bottom);   // over a handle that reaches the foot
    if (this.adding) { var w = 420; ch.appendChild(RW.Picker.panel(this, { id: "__add__", kind: "none" }, { x: RW.W / 2 - w / 2 - 30, y: RW.H - 110, w: 2, h: 2 }, null)); }
  };
  function cap(title, round, f, on) {
    var b = RW.el("div", "capsule" + (round ? " round" : "") + (on ? " on" : ""), round ? RW.icon("plus", RW.n(34)) : RW.esc(title));
    b.style.height = px(44); b.style.fontSize = px(22);
    if (round) b.style.width = px(44); else b.style.padding = "0 " + px(28);
    b.style.marginLeft = px(8); b.style.marginRight = px(8);
    b.onclick = function (e) { e.stopPropagation(); f(); };
    return b;
  }
  Face.prototype.sizeBar = function (it, r) {
    var self = this, sizes = G.allowed(this.sizesOf(it.kind), this.geo.cols, this.geo.rows);
    var barH = 56, half = (sizes.length * 29 + 100), spot = this.barSpot(it.id, r, half * 2, barH), compact = false;
    // a crowded grid (Rows 5: a ⊖ on every gutter corner, short tiles) with no clean spot next to the tile: the compact bar
    // (44-pt letters, Change… as its glyph alone) fits between the badges
    // (and always while Change… is open: the narrower bar leaves the popover a full-height column beside the tile)
    if (this.picking === it.id || spot.words > 0 || spot.dist > (this.geo.gy || 18) + 8) {
      var half2 = sizes.length * 24 + 34, s2 = this.barSpot(it.id, r, half2 * 2, barH);
      if (s2.sc < spot.sc || this.picking === it.id) { spot = s2; half = half2; compact = true; }
    }
    var x = spot.x, y = spot.y;
    var el = RW.el("div", "ctl sizebar");
    el.style.height = px(barH); el.style.padding = "0 " + px(6); el.style.borderRadius = px(barH / 2);
    var cur = G.place(this.layout(), this.geo.cols, this.geo.rows).filter(function (p) { return p.id === it.id; })[0];
    sizes.forEach(function (s) {
      var on = cur ? cur.w === G.SPAN[s][0] && cur.h === G.SPAN[s][1] : it.size === s;
      var b = RW.el("div", "sz" + (on ? " on" : ""), G.LETTER[s]);
      b.style.width = px(compact ? 44 : 52); b.style.height = px(44); b.style.fontSize = px(24); b.style.marginRight = px(compact ? 4 : 6); b.style.borderRadius = px(22);
      b.onclick = function (e) { e.stopPropagation(); self.resize(it.id, s); };
      el.appendChild(b);
    });
    var sep = RW.el("i", "sep"); sep.style.height = px(30); sep.style.margin = "0 " + px(4); el.appendChild(sep);
    var chg = RW.el("div", "sz chg" + (this.picking === it.id ? " on" : ""), RW.icon("rectangle.2.swap", RW.n(22)) + (compact ? "" : '<span style="margin-left:' + px(6) + window.RW.tr('">Change…</span>')));
    chg.style.height = px(44); chg.style.fontSize = px(22); chg.style.padding = "0 " + px(compact ? 11 : 14); chg.style.borderRadius = px(22);
    chg.setAttribute("aria-label", "Change…"); chg.setAttribute("role", "button");
    chg.onclick = function (e) { e.stopPropagation(); self.browse = null; self.picking = self.picking === it.id ? null : it.id; self.renderChrome(); };
    el.appendChild(chg);
    // Rename (accessible: a focusable button, also for a tile that shows no title): the one editor over the tile's title (homeview-tile-alias.js)
    if (RW.Alias && RW.Alias.can(it)) {
      var rn = RW.el("div", "sz chg" + (compact ? "" : " hv-rn"), RW.esc(RW.tr("Rename")));
      rn.style.height = px(44); rn.style.fontSize = px(22); rn.style.padding = "0 " + px(compact ? 11 : 14); rn.style.borderRadius = px(22);
      rn.setAttribute("role", "button"); rn.tabIndex = 0; rn.setAttribute("aria-label", RW.tr("Rename"));
      rn.onclick = function (e) { e.stopPropagation(); self.renameTile(it.id); };
      rn.onkeydown = function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); self.renameTile(it.id); } };
      el.appendChild(rn);
    }
    el.style.left = px(x); el.style.top = px(y - barH / 2);
    el.style.webkitTransform = el.style.transform = "translateX(-50%)";
    return { el: el, rect: { x: x - half, y: y - barH / 2, w: half * 2, h: barH } };
  };
  /** Edit mode: rename a tile in place over its own title (or a field over the tile when it shows no title). */
  Face.prototype.renameTile = function (id) {
    var t = this.tiles[id], it = this.layout().filter(function (x) { return x.id === id; })[0];
    if (!t || !it || !RW.Alias || !RW.Alias.can(it)) return false;
    var host = t.c.querySelector('[data-role="title"]');
    if (host) return RW.Alias.inlineTile(this, t, host);
    host = RW.el("div", "hv-alias-float"); host.style.cssText = "position:absolute;left:50%;top:50%;width:72%;height:40px;margin:-20px 0 0 -36%;color:#fff;font-size:20px;font-weight:600;text-align:center;line-height:40px";
    t.c.appendChild(host);
    return RW.Alias.inlineTile(this, t, host);
  };
  /** The bottom bar's rect (+ / Customize / Done), canvas pts: 44 pt high, centred on the face's bottom edge. */
  Face.prototype.bottomBarRect = function () { var b = this.barInset(); return { x: RW.W / 2 - 230, y: RW.H - b - 46, w: 460, h: 46 }; };
  /** Canvas pts from the face's bottom edge to the bottom bar's foot (owner: "too close to the bottom"): clear of the home
      indicator, the screen's safe-area inset (at least 20 pt, the 11-inch iPad's) plus 6. */
  var safeProbe = null;
  RW.safeBottom = function () {
    if (!safeProbe) { safeProbe = document.createElement("div"); safeProbe.style.cssText = "position:absolute;left:0;top:0;width:0;height:0;visibility:hidden;padding-bottom:env(safe-area-inset-bottom)"; document.body.appendChild(safeProbe); }
    return parseFloat(getComputedStyle(safeProbe).paddingBottom) || 0;
  };
  Face.prototype.barInset = function () { return (Math.max(RW.safeBottom(), 20) + 6) / (RW.S || 1); };
  /** While rearranging the grid insets from the bottom so the raised bar never sits on a bottom-row name (its foot clears the
      bar by 6 pt); otherwise the full face. */
  Face.prototype.editInset = function () {
    if (!this.editing || this.thumb) return 0;
    var g0 = G.geometry(this.id, RW.W, RW.H), margin = RW.H - (g0.y0 + g0.rows * g0.ch + (g0.rows - 1) * g0.gy);
    return Math.max(0, this.barInset() + 44 + 14 - margin);   // (14 pt between the bottom row and the bar: at 6 it read as touching, WEB2)
  };
  /** The grid changed size (into or out of rearranging): every tile springs to its new rect at once, and their contents are redrawn
      at the new size a few per frame (6 ms of drawing each), not all in the first frame (rearrange's first frame was 83 ms at 6×). */
  Face.prototype.regrid = function () {
    var self = this;
    if(this.gridOperation){
      if(this.dragID&&this.tiles[this.dragID])this.drop(this.tiles[this.dragID],false);
      else{this.draft=this.gridOperation.oldDraft;this.gridOperation=null;this.resizing=null;this.gridTarget(null);this.el.classList.remove("resizing");}
    }
    this.geo = this.gridGeo();
    this.k=this.geo.k*(this.dense?G.plusCell/315:1);
    // the tiles spring to their new rects with their contents uniformly scaled (fitContent), nothing redrawn: rearranging's first
    // frame was 83–100 ms at 6× CPU when every tile was drawn again at the inset size
    this.scaleOnly = true; this.render(true); this.scaleOnly = false;
  };
  /** A tile's contents, drawn at t.dw × t.dh, shown in rect r: scaled by the smaller ratio (from its top-left), or as drawn. A tile
      that would have to grow is drawn again instead (its words would blur). */
  Face.prototype.fitContent = function (t, r) {
    var c = t.c, k = Math.min(r.w / t.dw, r.h / t.dh), st = c.style;
    if (k > 1.002) { t.drawn = false; this.drawTile(t, r); t.drawn = true; return; }
    if (k > 0.998) { st.webkitTransform = st.transform = ""; st.width = st.height = ""; return; }
    st.width = px(t.dw); st.height = px(t.dh);
    st.webkitTransformOrigin = st.transformOrigin = "0 0";
    st.webkitTransform = st.transform = "scale(" + k.toFixed(4) + ")";
  };
  Face.prototype.gridGeo = function () {
    var g=G.geometry(this.id,RW.W,RW.H),inset=this.editInset();
    if(!inset)return g;
    // Scale the geometry, not its logical grid. The old calculation changed
    // row/column counts on entering edit mode and clamped saved coordinates on exit.
    var k=Math.max(.2,(RW.H-inset)/RW.H);
    g.x0=(RW.W-RW.W*k)/2+g.x0*k;g.y0*=k;g.cw*=k;g.ch*=k;g.gx*=k;g.gy*=k;g.k*=k;
    return g;
  };
  /** Where a tile's words are (canvas pts): from the top of the title's line box (tiles.js bandTop) to the subtitle's foot. */
  Face.prototype.labelRects = function (skip) {
    var self = this, out = [], ch = this.geo.ch;
    Object.keys(this.tiles).forEach(function (k) {
      var t = self.tiles[k]; if (k === skip || !t.c) return;
      // where the tile is going, not where its spring is now (the chrome is placed as rearranging begins, while tiles still move)
      var g = t.p && t.it ? self.rectFor(t.p, t.it) : { x: t.x, y: t.y, w: t.w, h: t.h };
      // every word the tile shows (WEB2: a status or a date line drawn outside the title band, "Closed", "Recycling Day", was
      // covered): each element with text of its own, as a fraction of the tile's box now, mapped onto where it is going
      var cr = t.c.getBoundingClientRect();
      if (cr.width > 1 && cr.height > 1) {
        var els = t.c.querySelectorAll("*"), i, n, found = false;
        for (i = 0; i < els.length; i++) {
          var e = els[i], own = false;
          for (n = e.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && /\S/.test(n.nodeValue)) { own = true; break; }
          if (!own) continue;
          var er = e.getBoundingClientRect(); if (er.width < 1 || er.height < 1) continue;
          var fx = (er.left - cr.left) / cr.width, fy = (er.top - cr.top) / cr.height, fw = er.width / cr.width, fh = er.height / cr.height;
          var x0 = Math.max(g.x, g.x + fx * g.w), y0 = Math.max(g.y, g.y + fy * g.h), x1 = Math.min(g.x + g.w, g.x + (fx + fw) * g.w), y1 = Math.min(g.y + g.h, g.y + (fy + fh) * g.h);
          // the ink, not the line box: a line's box is about 1.2 em, cap height to descender about 0.75 em of it, centred
          var pad = (y1 - y0) * 0.18; y0 += pad; y1 -= pad;
          if (x1 > x0 && y1 > y0) { out.push({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }); found = true; }
        }
        if (found || t.c.bandTop == null) return;
      }
      // (not laid out yet: the title band tiles.js labels() recorded, in the size it was drawn at, scaled like fitContent)
      if (t.c.bandTop == null) return;
      var dh = t.dh || g.h, kk = t.dw ? Math.min(1, g.w / t.dw, g.h / dh) : 1, s0 = Math.min(dh, ch / kk), top = t.c.bandTop;
      out.push({ x: g.x, y: g.y + top * kk, w: g.w, h: Math.max(10, Math.min(dh - top, 0.27 * s0)) * kk });
    });
    return out;
  };
  /** Centre of the size bar (w × h) for the selected tile r: in the gutter above or below it (native barRect), then slid along it,
      wherever it covers the fewest words of the other tiles, never the selected tile, nor the bottom bar. */
  Face.prototype.barSpot = function (id, r, w, h) {
    var self = this, labels = this.labelRects(id), bb = this.bottomBarRect(), gy = this.geo.gy || 18, W = RW.W, H = RW.H, best = null;
    // the selected tile below its empty top margin (native's bar reaches into that margin, above the glyph) and its remove badge
    var s0 = Math.min(r.h, this.geo.ch), sel = { x: r.x - 4, y: r.y + 0.12 * s0, w: r.w + 8, h: r.h - 0.12 * s0 + 4 }, badge = { x: r.x - 4, y: r.y - 4, w: 36, h: 36 };   // (the ⊖ disc itself)
    var tiles = Object.keys(this.tiles).filter(function (k) { return k !== id; }).map(function (k) { var t = self.tiles[k]; return t.p && t.it ? self.rectFor(t.p, t.it) : { x: t.x, y: t.y, w: t.w, h: t.h }; });
    function over(a, b) { var ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); return ox > 0 && oy > 0 ? ox * oy : 0; }
    var up = r.y - gy / 2, down = r.y + r.h + gy / 2, ys = [[up, 0], [down, 120], [r.y - 6 - h / 2, 60], [r.y + r.h + 6 + h / 2, 160]], dy, step;
    // and, for crowded grids (Rows 5: short tiles, a ⊖ on every gutter corner), every 8 pt up to a tile's height away either side:
    // a picture band of the tile above or below, the farther the dearer
    // (only when the gutters have no clean spot: the sweep is the costly part on an old iPad)
    var sweep = []; for (dy = 8; dy <= r.h + gy + h; dy += 8) { sweep.push([up - dy, 200 + 3 * dy]); sweep.push([down + dy, 320 + 3 * dy]); }
    var xs = [r.x + r.w / 2], reach = Math.max(0, w / 2 - 40);
    for (step = 24; step <= reach + 24; step += 24) { xs.push(r.x + r.w / 2 - step); xs.push(r.x + r.w / 2 + step); }
    function pass(list) { list.forEach(function (yy) {
      var y = Math.min(Math.max(yy[0], h / 2 + 4), H - h / 2 - 4);
      xs.forEach(function (x0) {
        var x = Math.min(Math.max(x0, w / 2 + 8), W - w / 2 - 8), b = { x: x - w / 2, y: y - h / 2, w: w, h: h }, sc = yy[1] + 3 * Math.abs(x - (r.x + r.w / 2));
        // it stays the selected tile's bar: never slid so far that it no longer spans the tile's centre (with 40 pt to spare)
        if (Math.abs(x - (r.x + r.w / 2)) > Math.max(0, w / 2 - 40) && Math.abs(x0 - (r.x + r.w / 2)) > 0.5) return;
        var hard = over(b, sel) + over(b, badge) + over(b, bb);
        sc += 60 * over(b, sel) + 60 * over(b, badge) + 8 * over(b, bb);
        var words = 0; labels.forEach(function (l) { words += over(b, l); }); sc += 4 * words;   // another tile's words: the worst to cover
        // another tile's picture: less bad; its ⊖ a little worse than a picture (it stays usable once this tile is deselected; a
        // crowded upright gutter has no room between the corners for any bar, and the alternative was a bar two rows away)
        tiles.forEach(function (t) { sc += 0.5 * over(b, t) + 2 * over(b, { x: t.x - 4, y: t.y - 4, w: 36, h: 36 }); });
        if (!best || sc < best.sc) best = { x: x, y: y, sc: sc, words: words, hard: hard, dist: Math.abs(y - up) };
      });
    }); }
    pass(ys);
    if (best && (best.words > 0 || best.hard > 0)) pass(sweep);
    return best;
  };
  /** Change… picked a kind for this tile (or, in add mode, a new tile). */
  Face.prototype.replace = function (it, kind, param) {
    var g = G.clone(this.layout());
    if (it.id === "__add__") {
      var ok = G.allowed(this.sizesOf(kind), this.geo.cols, this.geo.rows), size = ok[0] || "small";
      var n = { id: RW.uuid(), kind: kind, size: size, param: param == null ? null : param, col: null, row: null };
      g.push(n);
      if (!G.place(g, this.geo.cols, this.geo.rows).some(function (p) { return p.id === n.id; })) G.move(g, n.id, this.geo.cols - 1, this.geo.rows - 1, this.geo.cols, this.geo.rows);
      this.adding = false; this.selected = n.id; this.picking = (kind === "group" || kind === "rotate") ? n.id : null;
      this.save(g); this.render(true); return;
    }
    var i = G.idx(g, it.id); if (i < 0) return;
    var at = G.place(g, this.geo.cols, this.geo.rows).filter(function (p) { return p.id === it.id; })[0];
    if (at) { g[i].col = at.col; g[i].row = at.row; }
    var ok2 = this.sizesOf(kind);
    if (ok2.indexOf(it.size) < 0) { var order = G.SIZES, cur = order.indexOf(it.size); g[i].size = ok2.slice().sort(function (a, b) { return Math.abs(order.indexOf(a) - cur) - Math.abs(order.indexOf(b) - cur); })[0] || "small"; g[i].w = g[i].h = null; }
    if (g[i].kind !== kind) g[i].icon = null;
    if ((g[i].kind !== kind || g[i].param !== (param == null ? null : param)) && RW.Alias) RW.Alias.remove(this.id, it.id, g[i].param);   // a replacement tile never inherits the name
    g[i].kind = kind; g[i].param = param == null ? null : param;
    this.save(g); this.render(true);
  };
  Face.prototype.applySuggestion = function (sg) {
    var old = G.clone(this.layout());
    this.draft = null; G.store.set(this.id, sg.layout); RW.save("suggestion." + this.id, sg.id);
    this.picking = null; this.browse = null; this.selected = null; this.adding = false;
    this.render(true);
    this.undo = old;
  };

  RW.Face = Face;
})();
