/* HomeMode Web: the cell grid every face lays out on (AppModel.swift GridLayout, gridGeometry, suggestedLayouts). */
(function () {
  "use strict";
  var RW = window.RW;
  var Home = RW.Home;

  var SIZES = ["small", "wide", "medium", "large"];
  /** Kinds HomeMode no longer has (owner: Intercom removed, 2026-11-06). A saved layout that still holds one drops it quietly on load
      and the rest reflow: no error and no hole. */
  var RETIRED = { intercom: 1 };
  function dropRetired(l) {
    l = l || [];
    var gone = l.filter(function (it) { return it && RETIRED[it.kind]; });
    if (!gone.length) return l;
    var kept = clone(l.filter(function (it) { return it && !RETIRED[it.kind]; }));
    // the tiles after a dropped one (in reading order) lose their pins and flow up into its cell, so no hole is left mid-face
    gone.forEach(function (g) {
      if (g.col == null || g.row == null) return;
      kept.forEach(function (it) { if (it.col != null && it.row != null && (it.row > g.row || (it.row === g.row && it.col > g.col))) { it.col = null; it.row = null; } });
    });
    return kept;
  }
  var SPAN = { small: [1, 1], wide: [2, 1], medium: [2, 2], large: [3, 3] };
  var LETTER = { small: "S", wide: "W", medium: "M", large: "L" };
  function span(it) { var s = SPAN[it.size || "small"] || SPAN.small; return [it.w || s[0], it.h || s[1]]; }
  function sizeFor(w, h) { return w >= 3 && h >= 3 ? "large" : w >= 2 && h >= 2 ? "medium" : w >= 2 ? "wide" : "small"; }

  /** Where every item lands on a cols x rows grid: pinned first in list order, then the rest by area, first fit in reading order. */
  function place(items, cols, rows) {
    var taken = [], out = [], r, c;
    for (r = 0; r < Math.max(rows, 1); r++) { taken.push([]); for (c = 0; c < Math.max(cols, 1); c++) taken[r].push(false); }
    function free(c, r, w, h) {
      if (c < 0 || r < 0 || c + w > cols || r + h > rows) return false;
      for (var y = r; y < r + h; y++) for (var x = c; x < c + w; x++) if (taken[y][x]) return false;
      return true;
    }
    function take(i, c, r, w, h) { for (var y = r; y < r + h; y++) for (var x = c; x < c + w; x++) taken[y][x] = true; out.push({ id: items[i].id, index: i, col: c, row: r, w: w, h: h }); }
    var loose = [];
    items.forEach(function (it, i) {
      if (it.kind === "none" || RETIRED[it.kind]) return;
      if (it.col != null && it.row != null) {
        var sp = span(it), cc = Math.max(0, Math.min(it.col < 0 ? cols + it.col : it.col, cols - sp[0])), rr = Math.max(0, Math.min(it.row < 0 ? rows + it.row : it.row, rows - sp[1]));
        if (free(cc, rr, sp[0], sp[1])) { take(i, cc, rr, sp[0], sp[1]); return; }
      }
      loose.push(i);
    });
    loose.sort(function (a, b) { var A = span(items[a]), B = span(items[b]); return (B[0] * B[1] - A[0] * A[1]) || (a - b); });
    loose.forEach(function (i) {
      var base = span(items[i]), spans = [base];
      SIZES.slice().reverse().forEach(function (s) { var sp = SPAN[s]; if (sp[0] <= base[0] && sp[1] <= base[1] && !(sp[0] === base[0] && sp[1] === base[1])) spans.push(sp); });
      search: for (var k = 0; k < spans.length; k++) {
        for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) if (free(c, r, spans[k][0], spans[k][1])) { take(i, c, r, spans[k][0], spans[k][1]); break search; }
      }
    });
    out.sort(function (a, b) { return a.index - b.index; });
    return out;
  }
  function idx(items, id) { for (var i = 0; i < items.length; i++) if (items[i].id === id) return i; return -1; }
  /* Transactional placement for edit gestures. Muuri's overlap threshold and
     stable sorting inspire this fixed-cell solver; keep our span/coordinate model.
     A bounded local search preserves every visible tile and its rendered footprint.
     Legacy automatic fitting remains available for initial layouts and rotation. */
  function intersects(a,b) { return a.col<b.col+b.w && b.col<a.col+a.w && a.row<b.row+b.h && b.row<a.row+a.h; }
  function sameRect(a,b) { return !!(a&&b&&a.col===b.col&&a.row===b.row&&a.w===b.w&&a.h===b.h); }
  function loc(p,c,r,w,h){return {id:p.id,index:p.index,col:c,row:r,w:w==null?p.w:w,h:h==null?p.h:h};}
  function planEdit(items,id,c,r,cols,rows,requested){
    var before=place(items,cols,rows),oldById=Object.create(null);before.forEach(function(p){oldById[p.id]=p;});var from=oldById[id];
    function reject(target){return {ok:false,layout:items,placed:before,target:target||null,changed:false};}
    if(!from||!isFinite(c)||!isFinite(r)||cols<1||rows<1)return reject();
    var w=requested?Math.max(1,Math.min(cols,Math.round(requested[0]))):from.w,
        h=requested?Math.max(1,Math.min(rows,Math.round(requested[1]))):from.h;
    if(!isFinite(w)||!isFinite(h))return reject();
    var target=loc(from,Math.max(0,Math.min(cols-w,Math.round(c))),Math.max(0,Math.min(rows-h,Math.round(r))),w,h);
    if(requested&&before.reduce(function(n,p){return n+p.w*p.h;},0)-from.w*from.h+w*h>cols*rows)return reject(target);
    if(sameRect(target,from)&&!requested)return {ok:true,layout:items,placed:before,target:target,changed:false};
    var rest=before.filter(function(p){return p.id!==id;});
    var blocked=rest.filter(function(p){return intersects(target,p);});
    var fixed=rest.filter(function(p){return !intersects(target,p);});
    // Local candidate lists are ranked deterministically by distance from the displaced tile.
    // A same-size exchange gets first refusal on the dragged tile's original cells.
    var options=Object.create(null),budget=1800;
    function candidates(p){
      if(options[p.id])return options[p.id];
      var list=[];
      for(var y=0;y<=rows-p.h;y++)for(var x=0;x<=cols-p.w;x++){
        var v=loc(p,x,y);if(!intersects(v,target))list.push(v);
      }
      list.sort(function(a,b){
        function score(v){
          var swap=blocked.length===1&&v.col===from.col&&v.row===from.row&&p.w===from.w&&p.h===from.h;
          return swap?-1:Math.abs(v.col-p.col)+Math.abs(v.row-p.row);
        }
        return score(a)-score(b)||a.row-b.row||a.col-b.col;
      });
      return options[p.id]=list;
    }
    function solve(released){
      var moving=blocked.concat(released).sort(function(a,b){return b.w*b.h-a.w*a.h||a.index-b.index;});
      var placed=[target].concat(fixed.filter(function(p){return released.indexOf(p)<0;}));
      function search(i){
        if(i===moving.length)return placed.slice();
        var opts=candidates(moving[i]);
        for(var k=0;k<opts.length&&budget>0;k++){
          budget--;var opt=opts[k],free=true;
          for(var n=0;n<placed.length;n++)if(intersects(opt,placed[n])){free=false;break;}
          if(!free)continue;
          placed.push(opt);var result=search(i+1);if(result)return result;placed.pop();
        }
        return null;
      }
      return search(0);
    }
    var positions=solve([]);
    // A mixed-size widget may need one nearby neighbour to move. Expand only
    // locally, never repack the entire dashboard or shrink a widget to force a fit.
    if(!positions&&budget>0){
      var near=fixed.slice().sort(function(a,b){
        function dist(p){return Math.min(Math.abs(p.col-target.col)+Math.abs(p.row-target.row),Math.abs(p.col-from.col)+Math.abs(p.row-from.row));}
        return dist(a)-dist(b)||a.index-b.index;
      }).slice(0,4);
      for(var e=0;e<near.length&&!positions&&budget>0;e++)positions=solve([near[e]]);
      if(!positions&&near.length>1&&budget>0)positions=solve(near.slice(0,2));
    }
    if(!positions)return reject(target);
    var out=clone(items),map=Object.create(null);
    positions.forEach(function(p){
      map[p.id]=p;var old=oldById[p.id],item=out[p.index];
      if(!sameRect(p,old)||item.col==null||item.row==null){item.col=p.col;item.row=p.row;}
    });
    if(requested){
      var item=out[from.index],size=sizeFor(w,h),preset=SPAN[size];
      item.size=size;item.w=preset[0]===w&&preset[1]===h?null:w;item.h=preset[0]===w&&preset[1]===h?null:h;
    }
    // Previously hidden items are retained, but visible pinned items must claim
    // their reserved cells before any unplaced item can be fitted automatically.
    var visible=[],hidden=[];
    out.forEach(function(it){(map[it.id]?visible:hidden).push(it);});
    out=visible.concat(hidden);
    var actual=place(out,cols,rows),actualById=Object.create(null);
    actual.forEach(function(p){actualById[p.id]=p;});
    if(positions.some(function(p){return !sameRect(p,actualById[p.id]);}))return reject(target);
    var changed=positions.some(function(p){return !sameRect(p,oldById[p.id]);});
    if(requested){var old=items[from.index],next=out[idx(out,id)];changed=changed||old.size!==next.size||(old.w||null)!==(next.w||null)||(old.h||null)!==(next.h||null);}
    return {ok:true,layout:changed?out:items,placed:actual,target:target,changed:changed};
  }
  function commit(items,plan) { if(plan.ok&&plan.changed){items.splice.apply(items,[0,items.length].concat(plan.layout));}return items; }
  function unpinOverlaps(items,i,c,r,w,h,cols,rows){
    place(items,cols,rows).forEach(function(p){
      if(p.index!==i&&intersects(p,{col:c,row:r,w:w,h:h})){items[p.index].col=null;items[p.index].row=null;}
    });
  }
  function move(items,id,c,r,cols,rows){
    var i=idx(items,id);if(i<0)return items;
    var existing=place(items,cols,rows).some(function(p){return p.id===id;});
    if(existing)return commit(items,planEdit(items,id,c,r,cols,rows));
    // Explicit Add/restore of an already hidden item retains its historical
    // priority. This path is not used by drag gestures on visible tiles.
    var sp=span(items[i]),cc=Math.max(0,Math.min(c,cols-sp[0])),rr=Math.max(0,Math.min(r,rows-sp[1]));
    unpinOverlaps(items,i,cc,rr,sp[0],sp[1],cols,rows);
    items[i].col=cc;items[i].row=rr;items.unshift(items.splice(i,1)[0]);return items;
  }
  function resize(items,id,size,cols,rows){
    var i=idx(items,id);if(i<0||!SPAN[size])return null;
    var got=size;
    if(SPAN[got][0]>cols||SPAN[got][1]>rows)return null;
    var sp=SPAN[got];return resizeSpan(items,id,sp[0],sp[1],cols,rows)?got:null;
  }
  function resizeSpan(items,id,w,h,cols,rows){
    var at=place(items,cols,rows).filter(function(p){return p.id===id;})[0];
    if(!at)return null;
    w=Math.max(1,Math.min(cols,Math.round(w)));h=Math.max(1,Math.min(rows,Math.round(h)));
    var plan=planEdit(items,id,at.col,at.row,cols,rows,[w,h]);
    if(!plan.ok)return null;
    commit(items,plan);return [w,h];
  }
  function clone(items) { return JSON.parse(JSON.stringify(items)); }

  /* ---------- geometry ---------- */
  var HM = { margin: 21, cell: 315, gap: 18.4, corner: 57 };
  var plusCell = 1024 / (5 + (4 * HM.gap + 2 * HM.margin) / HM.cell) - 0.3;
  function axis(L, k, cell, margin, gap) {
    var c = cell * k, m = margin * k, g = gap * k;
    var n = Math.max(3, Math.floor((L - 2 * m + g) / (c + g) + 0.01));
    var s = Math.max(0.5, (L - n * c) / (2 * m + (n - 1) * g));
    return { n: n, margin: m * s, gap: g * s };
  }
  var rowChoices = { homeModular: [2, 3, 4, 5], homeModularPlus: [4, 5, 6, 7] };
  /** `face` is a face instance id ("homeModular", or a copy "homeModular~2": its own rows and layout, the kind's defaults). */
  function kindOf(face) { return String(face == null ? "" : face).split("~")[0]; }
  function homeRows(face) { var k = kindOf(face), v = RW.load("rows." + face, null); return rowChoices[k].indexOf(v) >= 0 ? v : (k === "homeModularPlus" ? plusRows() : 3); }
  /** The owner (2026-11-06): a real home's Plus starts at 5 rows, the sample home's at 4. A saved choice wins over both. */
  function plusRows() { return (Home && Home.ha && Home.ha.fake) || (RW.params && RW.params.demo) ? 4 : 5; }
  function modularGrid(W, H) {
    var k = Math.min(W, H) / 1024;
    return { cols: Math.max(2, Math.floor((W / k - 143.3 + 30) / (0.93 * 413.7 + 30))), rows: Math.max(2, Math.floor((H / k - 117.7 + 30) / (0.93 * 420 + 30))) };
  }
  /** The face's grid: cols, rows, cell w/h, gap w/h, origin. */
  function geometry(id, W, H) {
    var face = kindOf(id), k = Math.min(W, H) / 1024, g;
    if (face === "modular") {
      var mg = modularGrid(W, H), gap = 30 * k, l = 69.6 * k, r = 73.7 * k, t = 71.7 * k, b = 46 * k;
      return { cols: mg.cols, rows: mg.rows, cw: (W - l - r - (mg.cols - 1) * gap) / mg.cols, ch: (H - t - b - (mg.rows - 1) * gap) / mg.rows, gx: gap, gy: gap, x0: l, y0: t, k: k };
    }
    var dense = face === "homeModularPlus";
    var cell = dense ? plusCell : HM.cell, gp = dense ? plusCell * HM.gap / HM.cell : HM.gap, mm = dense ? plusCell * HM.margin / HM.cell : HM.margin;
    var ax = axis(W, k, cell, mm, gp), ay = axis(H, k, cell, mm, gp);
    var rows = homeRows(id), n;
    if (W >= H) n = rows; else {
      var m0 = mm * k, g0 = gp * k, hc = (Math.min(W, H) - 2 * m0 - (rows - 1) * g0) / rows;
      n = Math.max(rows, Math.floor((H - 2 * m0 + g0) / (hc + g0) + 0.01));
    }
    if (n === ay.n) return { cols: ax.n, rows: ay.n, cw: cell * k, ch: cell * k, gx: ax.gap, gy: ay.gap, x0: ax.margin, y0: ay.margin, k: k, cell: cell };
    var m = mm * k, gg = gp * k, ch = (H - 2 * m - (n - 1) * gg) / n;
    return { cols: ax.n, rows: n, cw: cell * k, ch: ch, gx: ax.gap, gy: gg, x0: ax.margin, y0: m, k: k, cell: cell };
  }
  function rect(g, c, r, w, h) {
    return { x: g.x0 + c * (g.cw + g.gx), y: g.y0 + r * (g.ch + g.gy), w: g.cw * w + g.gx * (w - 1), h: g.ch * h + g.gy * (h - 1) };
  }
  function cellAt(g, x, y, w, h) {
    var c = Math.round((x - g.x0) / (g.cw + g.gx)), r = Math.round((y - g.y0) / (g.ch + g.gy));
    return [Math.max(0, Math.min(g.cols - w, c)), Math.max(0, Math.min(g.rows - h, r))];
  }

  // Hysteresis around each cell midpoint prevents quick oscillation at a boundary.
  // Use raw pointer displacement from the original anchor, not the reflowed tile.
  function snapAxis(value,previous,max){
    max=Math.max(0,max);
    if(!isFinite(value))return Math.max(0,Math.min(max,previous||0));
    if(previous==null)return Math.max(0,Math.min(max,Math.round(value)));
    if(value>=previous+0.60)previous=Math.floor(value+0.40);
    else if(value<=previous-0.60)previous=Math.ceil(value-0.40);
    return Math.max(0,Math.min(max,previous));
  }
  function snapCell(g,x,y,w,h,previous){
    return [snapAxis((x-g.x0)/(g.cw+g.gx),previous&&previous[0],g.cols-w),
      snapAxis((y-g.y0)/(g.ch+g.gy),previous&&previous[1],g.rows-h)];
  }
  function snapSpan(g,w,h,previous,maxW,maxH){
    return [1+snapAxis((w+g.gx)/(g.cw+g.gx)-1,previous&&previous[0]-1,(maxW||g.cols)-1),
      1+snapAxis((h+g.gy)/(g.ch+g.gy)-1,previous&&previous[1]-1,(maxH||g.rows)-1)];
  }

  /* ---------- sizes per kind ---------- */
  function homeSizes(kind) {
    switch (kind) {
      case "thermostat": return ["medium", "small", "large"];
      case "clock": return ["medium", "wide", "small", "large"];
      case "group": case "room": return ["small", "wide"];
      case "homeApp": return ["small", "wide", "medium"];
      case "rotate": case "photo": case "weather": case "upNext": case "scene": case "accessory": return ["small", "wide", "medium", "large"];
      case "haCamera": return ["wide", "small", "medium", "large"];
      default: return /^ha[A-Z]/.test(kind) ? ["small", "wide", "medium", "large"] : ["small"];
    }
  }
  function modularSizes(kind) {
    switch (kind) {
      case "date": case "accessory": case "group": case "room": case "sun": case "none": return ["small"];
      case "dial": case "month": return ["small", "medium"];
      default: return ["small", "wide", "medium"];
    }
  }
  function allowed(sizes, cols, rows) { return SIZES.filter(function (s) { return sizes.indexOf(s) >= 0 && SPAN[s][0] <= cols && SPAN[s][1] <= rows; }); }
  // with the Home Assistant tiles (DashboardTiles.swift): sensors, climate, energy, doors and windows, security, media, people,
  // forecast, to-do, batteries, cameras, sun and air
  var homeKinds = ["haHousehold","thermostat", "clock", "homeApp", "scene", "accessory", "group", "room", "photo", "weather", "upNext", "rotate", "haCamera",
    "haSensor", "haClimate", "haEnergy", "haOpenings", "haSecurity", "haMedia", "haPeople", "haForecast", "haTodo", "haBatteries", "haSunAir"];
  var modularKinds = ["haHousehold","date", "dial", "month", "agenda", "upNext", "weather", "music", "scene", "accessory", "group", "room", "sun", "rotate"];

  /* ---------- default layouts ---------- */
  function W(id, kind, size, param, col, row) { return { id: id, kind: kind, size: size || "small", param: param == null ? null : param, col: col == null ? null : col, row: row == null ? null : row }; }
  function rotateParam(iv, list) { return iv + "|" + list.map(function (e) { return e[1] ? e[0] + ":" + e[1] : e[0]; }).join(";"); }
  function rotateParse(p, kinds) {
    var parts = String(p || "").split("|"), x = parts.length === 2 ? parseInt(parts[0], 10) || 30 : 30;
    var iv = [10, 30, 60, 300].indexOf(x) >= 0 ? x : 30, known = kinds || homeKinds.concat(modularKinds);
    var list = (parts[parts.length - 1] || "").split(";").map(function (e) { var kv = e.split(":"); return [kv[0], kv.length > 1 ? kv.slice(1).join(":") : null]; })
      .filter(function (e) { return e[0] && known.indexOf(e[0]) >= 0 && e[0] !== "rotate" && e[0] !== "none"; });
    return { interval: iv, items: list.slice(0, 6) };
  }
  /** What the automatic layouts may add: only tiles the home can fill (no "--" hero, no weather stub, no art in place of a photo).
      The hero needs a thermostat, a temperature sensor or the weather (RW.heroSource); Up Next a calendar; the photo the user's
      own photos or the sample home's. */
  function canFill(kind) {
    var k, P = RW.Photos, own;
    switch (kind) {
      case "thermostat": return !RW.heroSource || RW.heroSource(null).kind !== "none";
      case "weather": return !!(Home.weather && Home.weather.temp != null);
      case "upNext":
        if (Home.upcoming && Home.upcoming().length) return true;
        for (k in Home.states) if (k.indexOf("calendar.") === 0) return true;
        return false;
      case "photo": own = RW.ownPhotos ? RW.ownPhotos() : (P && P.now ? P.now() : null); return !!((own && own.length) || (Home.ha && Home.ha.fake && RW.demoPhoto));
      default: return true;
    }
  }
  /** Home Modular's automatic order: the temperature hero 2x2 top-left, the clock and the first scene down the third column, then
      the bottom row. A home with nothing for the hero gets the clock there, and the Home tile in the clock's cell. */
  function autoHome() {
    var hero = canFill("thermostat"), l = [hero ? W("thermostat", "thermostat", "medium", null, 0, 0) : W("clock", "clock", "medium", null, 0, 0)];
    var pins = [[2, 0], [2, 1], [0, 2], [1, 2], [2, 2]], rest = [];
    rest.push(hero ? W("clock", "clock") : W("homeApp", "homeApp"));
    var sc = Home.scenes.slice(0, 2);
    if (sc[0]) rest.push(W("scene." + sc[0].id, "scene", "small", sc[0].id));
    Home.favorites.filter(function (a) { return a.kind !== "thermostat"; }).forEach(function (a) { rest.push(W("acc." + a.id, "accessory", "small", a.id)); });
    sc.slice(1).forEach(function (s) { rest.push(W("scene." + s.id, "scene", "small", s.id)); });
    rest.forEach(function (it, i) { if (i < pins.length) { it.col = pins[i][0]; it.row = pins[i][1]; } });
    return fillGrid(l.concat(rest), "homeModular");
  }
  /** "Essentials", the suggestion a home with only a few things can still fill honestly: a big clock, the Home tile, the hero and
      a photo when the home has them, then its own accessories and scenes (fillGrid, growing tiles when there are too few; the Home tile at most wide, a bigger one was mostly empty). */
  function essentials(face) {
    var l = [W("clock", "clock", "large", null, 0, 0), W("homeApp", "homeApp", "wide")];
    if (canFill("thermostat")) l.push(W("thermostat", "thermostat", "small"));
    if (canFill("photo")) l.push(W("photo", "photo", "medium"));
    return fillGrid(l, face);
  }
  /** Only what fits, then every empty cell filled (a sparse home left five cells, or a whole row upright, empty): small tiles of
      the home's own things that aren't on the face yet: favourites, scenes, the Home tile, rooms with two or more lights, then the
      other accessories. Never a second copy of anything. `face` gives the grid at its rows in this orientation. */
  function fillGrid(l, face) {
    var g = geometry(face, RW.W, RW.H), cols = g.cols, rows = g.rows;
    var placed = place(l, cols, rows), ids = {}, used = {}, area = 0;
    placed.forEach(function (p) { ids[p.id] = 1; area += p.w * p.h; });
    l = l.filter(function (it) { return ids[it.id]; });
    l.forEach(function (it) { used[it.id] = 1; });
    var free = cols * rows - area;
    if (free <= 0) return l;
    var pool = [], roomN = {};
    Home.favorites.forEach(function (a) { if (a.kind !== "thermostat") pool.push(W("acc." + a.id, "accessory", "small", a.id)); });
    Home.scenes.forEach(function (s) { pool.push(W("scene." + s.id, "scene", "small", s.id)); });
    pool.push(W("homeApp", "homeApp", "small"));
    Home.accessories.forEach(function (a) { if (a.kind === "light") roomN[a.room] = (roomN[a.room] || 0) + 1; });
    Object.keys(roomN).sort().forEach(function (r) { if (roomN[r] >= 2 && r && r !== "Other") pool.push(W("room." + r, "room", "small", r)); });
    Home.accessories.forEach(function (a) { if (a.kind !== "thermostat" && a.reachable !== false && RW.controllable && RW.controllable(a)) pool.push(W("acc." + a.id, "accessory", "small", a.id)); });
    for (var i = 0; i < pool.length && free > 0; i++) {
      var it = pool[i];
      if (used[it.id] || (it.kind === "homeApp" && l.some(function (x) { return x.kind === "homeApp"; }))) continue;
      used[it.id] = 1; l.push(it); free--;
    }
    // a home with too few things for its grid: the tiles it has grow instead (the Home tile to wide, never a mostly empty 2x2; the photo, the clock, then scenes and
    // accessories one cell wider), each step kept only if everything still fits and fewer cells are empty
    if (free > 0) {
      var covered = function () { var pl = place(l, cols, rows), a = 0; pl.forEach(function (p) { a += p.w * p.h; }); return pl.length === l.length ? a : -1; };
      var steps = [["homeApp", "wide"], ["photo", "large"], ["clock", "large"], ["scene", "wide"], ["accessory", "wide"], ["scene", "medium"], ["accessory", "medium"]];
      var best = covered();
      for (var si = 0; si < steps.length && best < cols * rows; si++) {
        for (var j = 0; j < l.length && best < cols * rows; j++) {
          var x = l[j], before = x.size, sp0 = span(x), sp1 = SPAN[steps[si][1]];
          if (x.kind !== steps[si][0] || x.w || sp1[0] * sp1[1] <= sp0[0] * sp0[1] || homeSizes(x.kind).indexOf(steps[si][1]) < 0) continue;
          x.size = steps[si][1];
          var a2 = covered();
          if (a2 > best) best = a2; else x.size = before;
        }
      }
    }
    return l;
  }
  /** Plus without the 3D house: the hero and clock mediums, weather / up next / scene bands, one photo, then favourites. Only what
      the home can fill (canFill); no rotating tile (it only cycled through Weather, Up Next and Photo, already here: two identical
      Up Next tiles on a real home, two family photos in the sample one). The cells the face has at its rows in this orientation
      are filled with favourites, then scenes. */
  /** A real home's few things for the face, the way the sample home picks them (the owner: "it should be the nice layout in
      the demo, just with their own lights"; his home put twenty bulbs on the face): lights that are on, then locks, doors and
      shades, then one light from each room, then the rest. A name that looks like a device id ("LIFX Z 423E12", "Unnamed…")
      or a thing with no room comes last. Rooms with three or more lights become one room tile instead of their bulbs. */
  function curated(skipRooms) {
    var acc = Home.accessories.filter(function (a) { return a.kind !== "thermostat" && a.reachable !== false && RW.controllable && RW.controllable(a); });
    var odd = function (a) { return !a.room || a.room === "Other" || /unnamed|^[a-z0-9 ]*[0-9a-f]{5,}$/i.test(a.name || "") ? 1 : 0; };
    var skip = skipRooms || {}, out = [], seen = {}, roomSeen = {};
    var add = function (a) { if (!seen[a.id] && !(a.kind === "light" && skip[a.room])) { seen[a.id] = 1; out.push(a); } };
    var byOdd = function (l) { return l.slice().sort(function (a, b) { return odd(a) - odd(b); }); };
    byOdd(acc.filter(function (a) { return a.kind === "light" && a.isOn; })).slice(0, 2).forEach(add);
    byOdd(acc.filter(function (a) { return ["lock", "garage", "cover", "door"].indexOf(a.kind) >= 0; })).slice(0, 3).forEach(add);
    byOdd(acc).forEach(function (a) { if (a.kind === "light" && !odd(a) && !roomSeen[a.room]) { roomSeen[a.room] = 1; add(a); } });
    byOdd(acc.filter(function (a) { return a.kind !== "light"; })).forEach(add);
    byOdd(acc).forEach(add);
    return out;
  }
  /** Rooms with three or more lights, the biggest first (one tile switches them all). */
  function bigRooms() {
    var n = {};
    Home.accessories.forEach(function (a) { if (a.kind === "light" && a.room && a.room !== "Other") n[a.room] = (n[a.room] || 0) + 1; });
    return Object.keys(n).filter(function (r) { return n[r] >= 3; }).sort(function (a, b) { return n[b] - n[a] || (a < b ? -1 : 1); });
  }
  /** Home Modular Plus on a real home: the sample home's composition with the home's own things. Top: the thermostat (or the
      clock), the clock (or the weather), and the photo three by three ("Add Photo Here" until there is one); then weather and Up
      Next (or the Home tile); then the camera, or the two biggest rooms; two scenes; and a handful of small tiles (curated). On
      the 7 and 8 column grids the tiles are pinned where the sample home has them; any other grid packs the same list. */
  function realPlus() {
    var g = geometry("homeModularPlus", RW.W, RW.H), cols = g.cols, rows = g.rows;
    var src = RW.heroSource ? RW.heroSource(null) : { kind: "none" }, hero = src.kind === "thermostat" || src.kind === "sensor";
    var hasW = canFill("weather"), hasUp = canFill("upNext"), cam = null, k;
    for (k in Home.states) if (k.indexOf("camera.") === 0) { cam = k; break; }
    var pin = (cols === 7 || cols === 8) && rows === 5, pw = cols - 4, l = [], usedW = false;
    var put = function (it, c, r) { if (pin) { it.col = c; it.row = r; } l.push(it); return it; };
    if (hero) { put(W("thermostat", "thermostat", "medium"), 0, 0); put(W("clock", "clock", "medium"), 2, 0); }
    else { put(W("clock", "clock", "medium"), 0, 0); if (hasW) { put(W("weather", "weather", "medium"), 2, 0); usedW = true; } else put(W("homeApp", "homeApp", "medium"), 2, 0); }
    var ph = put(W("photo", "photo", "medium"), 4, 0); if (pin) { ph.w = pw; ph.h = 3; }
    var band = [];
    if (hasW && !usedW) band.push(W("weather", "weather", "wide"));
    if (hasUp) band.push(W("upNext", "upNext", "wide"));
    if (!l.some(function (i) { return i.kind === "homeApp"; })) band.push(W("homeApp", "homeApp", "wide"));
    // the band is two wide tiles, as the sample home's weather and calendar: a scene where the home has nothing else for it
    var scn = Home.scenes.slice(), sc;
    while (band.length < 2 && scn.length) { var s0 = scn.shift(); band.push(W("scene." + s0.id, "scene", "wide", s0.id)); }
    band.slice(0, 2).forEach(function (it, i) { put(it, 2 * i, 2); });
    sc = scn.slice(0, 2);
    var rooms = bigRooms(), skip = {};
    if (cam) put(W("camera", "haCamera", "medium", cam), 0, 3);
    else rooms.slice(0, 2).forEach(function (r, i) { skip[r] = 1; put(W("room." + r, "room", "wide", r), 0, 3 + i); });
    sc.forEach(function (s, i) { put(W("scene." + s.id, "scene", "wide", s.id), 2 + 2 * i, 3); });
    // the small tiles: the cells left over, in reading order
    var cells = [];
    if (pin) {
      var taken = {};
      place(l, cols, rows).forEach(function (p) { for (var y = p.row; y < p.row + p.h; y++) for (var x = p.col; x < p.col + p.w; x++) taken[x + "," + y] = 1; });
      for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) if (!taken[c + "," + r]) cells.push([c, r]);
    }
    var smalls = curated(skip);
    if (!pin) {
      // other grids pack the same list; spare room goes to the photo (3 x 3, as on the wall) before more single lights
      var ll = l.concat(smalls.slice(0, 6).map(function (a) { return W("acc." + a.id, "accessory", "small", a.id); })), ar = 0;
      ll.forEach(function (it) { var sp = span(it); ar += sp[0] * sp[1]; });
      if (cols >= 3 && rows >= 3 && cols * rows - ar >= 5) ph.size = "large";
      return fillGrid(ll, "homeModularPlus");
    }
    cells.forEach(function (cr, i) {
      var a = smalls[i];
      if (a) put(W("acc." + a.id, "accessory", "small", a.id), cr[0], cr[1]);
      else { var s2 = scn[2 + i - smalls.length]; if (s2) put(W("scene." + s2.id, "scene", "small", s2.id), cr[0], cr[1]); }
    });
    return fillGrid(l, "homeModularPlus");
  }
  function autoPlus() {
    if (!(Home.ha && Home.ha.fake)) return realPlus();
    var l = [];
    if (canFill("thermostat")) l.push(W("thermostat", "thermostat", "medium", null, 0, 0));
    l.push(W("clock", "clock", "medium", null, l.length ? null : 0, l.length ? null : 0));
    if (!l[0] || l[0].kind !== "thermostat") l.push(W("homeApp", "homeApp", "wide"));
    if (canFill("weather")) l.push(W("weather", "weather", "wide"));
    if (canFill("upNext")) l.push(W("upNext", "upNext", "wide"));
    Home.scenes.slice(0, 2).forEach(function (s) { l.push(W("scene." + s.id, "scene", "wide", s.id)); });
    if (canFill("photo")) l.push(W("photo", "photo", "medium"));
    return fillGrid(l, "homeModularPlus");
  }
  /** Native Demo Mode's Home Modular (DemoMode.homeLayout): thermostat and the wide doorbell camera first, then the clock, a light,
      the Home app, a scene, the kitchen pendants and the front door; every cell filled sideways (4 x 3) and upright (3 x 4),
      nothing pinned. */
  function nativeSample() {
    return [W("thermostat", "thermostat", "medium"), W("camera", "haCamera", "wide", "camera.front_doorbell"), W("clock", "clock"),
      W("acc.light.living_room_ceiling", "accessory", "small", "light.living_room_ceiling"), W("homeApp", "homeApp"),
      W("scene.scene.movie_night", "scene", "small", "scene.movie_night"), W("acc.light.kitchen_pendants", "accessory", "small", "light.kitchen_pendants"),
      W("acc.lock.front_door", "accessory", "small", "lock.front_door")];
  }
  /** The sample home's Home Modular follows native Demo Mode (thermostat and the doorbell camera first). ?samplelayout=auto shows
      the home-derived layout instead. */
  var SAMPLE_NATIVE = false;   // the owner chose his automatic layouts (2026-11-06); ?samplelayout=native still shows native's
  /** The sample home's Home Modular Plus, exactly as the owner set it on his iPad (his photo, 2026-11-06), on the 7 x 5 grid:
      thermostat and the analog clock, the photo across three by three on the right; weather and the calendar; the doorbell camera
      two by two; Arrive Home, Good Morning and the bedroom fan; then shades, front door, porch light, garage and back door.
      On any other grid, or a sample home without those entities (?strip=), the automatic layout is used. */
  var OWNER_PLUS = [
    ["thermostat", "thermostat", "medium", null, 0, 0], ["clock", "clock", "medium", null, 2, 0], ["photo", "photo", "medium", null, 4, 0, 3, 3],
    ["weather", "weather", "wide", null, 0, 2], ["upNext", "upNext", "wide", null, 2, 2],
    ["camera", "haCamera", "medium", "camera.front_doorbell", 0, 3],
    ["scene.script.arrive_home", "scene", "wide", "script.arrive_home", 2, 3], ["scene.scene.good_morning", "scene", "wide", "scene.good_morning", 4, 3],
    ["acc.fan.bedroom_fan", "accessory", "small", "fan.bedroom_fan", 6, 3],
    ["acc.cover.bedroom_shades", "accessory", "small", "cover.bedroom_shades", 2, 4], ["acc.lock.front_door", "accessory", "small", "lock.front_door", 3, 4],
    ["acc.light.porch", "accessory", "small", "light.porch", 4, 4], ["acc.cover.garage_door", "accessory", "small", "cover.garage_door", 5, 4],
    ["acc.lock.back_door", "accessory", "small", "lock.back_door", 6, 4]];
  /** The owner's layout for a grid one column wider (8 x 5: Safari with its bars, bigger iPads): the photo one column wider, and
      the living room light and the bedside lamp in the new column. */
  var OWNER_PLUS_8 = OWNER_PLUS.map(function (t) { t = t.slice(); if (t[0] === "photo") t[6] = 4; return t; }).concat([
    ["acc.light.living_room_ceiling", "accessory", "small", "light.living_room_ceiling", 7, 3], ["acc.light.bedside_lamp", "accessory", "small", "light.bedside_lamp", 7, 4]]);
  /** And one column narrower (6 x 5: older 4:3 iPads): the photo two columns wide; Fan and the back door make room. */
  var OWNER_PLUS_6 = OWNER_PLUS.filter(function (t) { return t[0] !== "acc.fan.bedroom_fan" && t[0] !== "acc.lock.back_door"; })
    .map(function (t) { t = t.slice(); if (t[0] === "photo") t[6] = 2; return t; });
  /** Upright (5 x 7): the same tiles, the photo below the thermostat and clock, the doorbell at the bottom left. */
  var OWNER_PLUS_UP = [
    ["thermostat", "thermostat", "medium", null, 0, 0], ["clock", "clock", "medium", null, 2, 0],
    ["acc.fan.bedroom_fan", "accessory", "small", "fan.bedroom_fan", 4, 0], ["acc.cover.bedroom_shades", "accessory", "small", "cover.bedroom_shades", 4, 1],
    ["photo", "photo", "medium", null, 0, 2, 3, 3],
    ["weather", "weather", "wide", null, 3, 2], ["upNext", "upNext", "wide", null, 3, 3], ["scene.script.arrive_home", "scene", "wide", "script.arrive_home", 3, 4],
    ["camera", "haCamera", "medium", "camera.front_doorbell", 0, 5], ["scene.scene.good_morning", "scene", "wide", "scene.good_morning", 2, 5],
    ["acc.lock.front_door", "accessory", "small", "lock.front_door", 4, 5],
    ["acc.light.porch", "accessory", "small", "light.porch", 2, 6], ["acc.cover.garage_door", "accessory", "small", "cover.garage_door", 3, 6],
    ["acc.lock.back_door", "accessory", "small", "lock.back_door", 4, 6]];
  /** Four rows (6 x 4: the first iPads in Safari): the top row and the scenes as on the wall, the photo square, two accessories. */
  var OWNER_PLUS_64 = [
    ["thermostat", "thermostat", "medium", null, 0, 0], ["clock", "clock", "medium", null, 2, 0], ["photo", "photo", "medium", null, 4, 0],
    ["weather", "weather", "wide", null, 0, 2], ["upNext", "upNext", "wide", null, 2, 2], ["camera", "haCamera", "wide", "camera.front_doorbell", 4, 2],
    ["scene.script.arrive_home", "scene", "wide", "script.arrive_home", 0, 3], ["scene.scene.good_morning", "scene", "wide", "scene.good_morning", 2, 3],
    ["acc.light.porch", "accessory", "small", "light.porch", 4, 3], ["acc.lock.front_door", "accessory", "small", "lock.front_door", 5, 3]];
  /** Four rows (the sample home's Plus default): thermostat, clock and the big photo on top; weather, Up Next, the scenes, the
      doorbell and the accessories below. 7 x 4, and one column wider at 8 x 4. */
  var OWNER_PLUS_74 = [
    ["thermostat", "thermostat", "medium", null, 0, 0], ["clock", "clock", "medium", null, 2, 0], ["photo", "photo", "medium", null, 4, 0, 3, 2],
    ["weather", "weather", "wide", null, 0, 2], ["upNext", "upNext", "wide", null, 2, 2], ["scene.script.arrive_home", "scene", "wide", "script.arrive_home", 4, 2],
    ["acc.fan.bedroom_fan", "accessory", "small", "fan.bedroom_fan", 6, 2],
    ["camera", "haCamera", "wide", "camera.front_doorbell", 0, 3], ["scene.scene.good_morning", "scene", "wide", "scene.good_morning", 2, 3],
    ["acc.lock.front_door", "accessory", "small", "lock.front_door", 4, 3], ["acc.light.porch", "accessory", "small", "light.porch", 5, 3],
    ["acc.cover.garage_door", "accessory", "small", "cover.garage_door", 6, 3]];
  var OWNER_PLUS_84 = OWNER_PLUS_74.map(function (t) { t = t.slice(); if (t[0] === "photo") t[6] = 4; return t; }).concat([
    ["acc.cover.bedroom_shades", "accessory", "small", "cover.bedroom_shades", 7, 2], ["acc.lock.back_door", "accessory", "small", "lock.back_door", 7, 3]]);
  /** Upright with four rows' worth of height (5 x 5). */
  var OWNER_PLUS_UP5 = [
    ["thermostat", "thermostat", "medium", null, 0, 0], ["clock", "clock", "medium", null, 2, 0],
    ["acc.fan.bedroom_fan", "accessory", "small", "fan.bedroom_fan", 4, 0], ["acc.cover.bedroom_shades", "accessory", "small", "cover.bedroom_shades", 4, 1],
    ["photo", "photo", "medium", null, 0, 2, 3, 2], ["weather", "weather", "wide", null, 3, 2], ["upNext", "upNext", "wide", null, 3, 3],
    ["camera", "haCamera", "wide", "camera.front_doorbell", 0, 4], ["scene.script.arrive_home", "scene", "wide", "script.arrive_home", 2, 4],
    ["acc.light.porch", "accessory", "small", "light.porch", 4, 4]];
  function samplePlus(cols, rows) {
    var has = function (id) { return !!Home.states[id]; };
    var SETS = { "7x5": OWNER_PLUS, "8x5": OWNER_PLUS_8, "6x5": OWNER_PLUS_6, "5x7": OWNER_PLUS_UP, "5x5": OWNER_PLUS_UP5,
      "7x4": OWNER_PLUS_74, "8x4": OWNER_PLUS_84, "6x4": OWNER_PLUS_64 };
    var set = SETS[cols + "x" + rows] || null;
    var ok = !!set && set.every(function (t) { return !t[3] || has(t[3]); });
    if (!ok) {   // upright, or a home without those things: the automatic layout, with the doorbell camera where there is one
      // one photo only: the automatic layout's rotating tile (weather, calendar, photo) goes when there is a photo tile
      var l = autoPlus(); if (l.some(function (i) { return i.kind === "photo"; })) l = l.filter(function (i) { return i.kind !== "rotate"; });
      if (has("camera.front_doorbell") && !l.some(function (i) { return i.kind === "haCamera"; })) l.unshift(W("camera", "haCamera", "wide", "camera.front_doorbell"));
      // only what fits: nothing waits off the grid
      if (cols && rows && RW.Grid.place) { var fit = RW.Grid.place(l, cols, rows).map(function (p) { return p.id; }); l = l.filter(function (i) { return fit.indexOf(i.id) >= 0; }); }
      return l;
    }
    return set.map(function (t) { var it = W(t[0], t[1], t[2], t[3], t[4], t[5]); if (t[6]) { it.w = t[6]; it.h = t[7]; } return it; });
  }
  // Modular's four corners; with no weather entity the bottom right is Up Next (a calendar) or Sunrise & Sunset, never a stub
  var defaultModular = function () {
    var br = canFill("weather") ? "weather" : canFill("upNext") ? "upNext" : "sun";
    var l = [W("date", "date", "small", null, 0, 0), W("dial", "dial", "small", null, -1, 0), W("bottomLeft", "month", "small", null, 0, -1), W("bottomRight", br, "small", null, -1, -1)];
    // a grid bigger than 2 x 2 (upright 2 x 3, sideways 3 x 2) had a dead middle band: the home's own widgets fill it, wide where
    // two cells sit side by side, each kind once
    var g = geometry("modular", RW.W, RW.H), cols = g.cols, rows = g.rows, taken = {}, have = {};
    place(l, cols, rows).forEach(function (p) { for (var y = p.row; y < p.row + p.h; y++) for (var x = p.col; x < p.col + p.w; x++) taken[x + "," + y] = 1; });
    l.forEach(function (it) { have[it.kind] = 1; });
    var media = false; for (var mk in Home.states) if (mk.indexOf("media_player.") === 0) { media = true; break; }
    var pool = [];
    if (canFill("upNext") && !have.upNext) pool.push("agenda");
    if (canFill("weather") && !have.weather) pool.push("weather");
    if (media) pool.push("music");
    if (!have.sun) pool.push("sun");
    var favs = Home.favorites.filter(function (a) { return a.kind !== "thermostat"; }), sc = Home.scenes.slice(), n = 0;
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      if (taken[c + "," + r]) continue;
      var wide = c + 1 < cols && !taken[(c + 1) + "," + r], k = null, it;
      for (var i = 0; i < pool.length; i++) if (wide || ["agenda"].indexOf(pool[i]) < 0) { k = pool.splice(i, 1)[0]; break; }
      if (k) it = W("fill." + k, k, wide && k !== "sun" ? "wide" : "small", null, c, r);
      else if (favs.length) { var a = favs.shift(); it = W("fill.acc." + a.id, "accessory", "small", a.id, c, r); }
      else if (sc.length) { var s1 = sc.shift(); it = W("fill.scene." + s1.id, "scene", "small", s1.id, c, r); }
      else continue;
      var sp = span(it); for (var x = c; x < c + sp[0]; x++) taken[x + "," + r] = 1;
      l.push(it); n++;
    }
    return l;
  };

  var store = {
    /** The face's layout without retired kinds; a saved one that held any is saved again without them. */
    get: function (id) {
      var l = store.raw(id), kept = dropRetired(l);
      if (kept.length !== (l || []).length && RW.load("layout." + id, null)) RW.save("layout." + id, kept);
      return kept;
    },
    raw: function (id) {
      var face = kindOf(id);
      // the sample home's Home Modular Plus was rebuilt (the owner's layout at 6, 7 and 8 columns): one time, a layout saved in
      // the sample home before that is dropped, so the new one shows. A real home's layouts are never touched.
      if (face === "homeModularPlus" && Home.ha && Home.ha.fake && (+RW.load("sampleLayout.v", 0) || 0) < 2) { RW.save("layout." + id, null); RW.save("sampleLayout.v", 2); }
      var saved = RW.load("layout." + id, null);
      if (Array.isArray(saved)) return saved;
      if (face === "homeModular" && Home.ha && Home.ha.fake && ((SAMPLE_NATIVE && RW.params.samplelayout !== "auto") || RW.params.samplelayout === "native")) return nativeSample();
      if (face === "homeModularPlus" && Home.ha && Home.ha.fake && RW.params.samplelayout !== "auto") { var g = RW.Grid.geometry ? RW.Grid.geometry(face, RW.W, RW.H) : null; return samplePlus(g && g.cols, g && g.rows); }
      return face === "modular" ? defaultModular() : face === "homeModularPlus" ? autoPlus() : autoHome();
    },
    set: function (face, items) { RW.save("layout." + face, items); RW.save("suggestion." + face, null); },
    reset: function (face) { RW.save("layout." + face, null); }
  };

  /* ---------- suggested layouts (AppModel.suggestedLayouts) ---------- */
  function suggestions(face, cols, rows) {
    var modular = face === "modular", homeFace = !modular;
    function sizesFor(k) { return modular ? modularSizes(k) : homeSizes(k); }
    var fill = [];
    if (modular) fill = [["weather"], ["upNext"], ["month"], ["music"], ["sun"], ["agenda"]];
    else {
      var fav = Home.favorites.filter(function (a) { return a.kind !== "thermostat"; }), favIds = fav.map(function (a) { return a.id; });
      var rest = Home.accessories.filter(function (a) { return RW.controllable(a) && a.kind !== "thermostat" && favIds.indexOf(a.id) < 0; })
        .sort(function (a, b) { return a.room === b.room ? (a.name < b.name ? -1 : 1) : (a.room < b.room ? -1 : 1); });
      var roomNames = []; Home.accessories.forEach(function (a) { if (a.kind === "light" && roomNames.indexOf(a.room) < 0) roomNames.push(a.room); }); roomNames.sort();
      fill = fav.map(function (a) { return ["accessory", a.id]; }).concat(Home.scenes.map(function (s) { return ["scene", s.id]; }), rest.map(function (a) { return ["accessory", a.id]; }),
        roomNames.map(function (r) { return ["room", r]; }), [["homeApp"], ["weather"], ["upNext"], ["photo"], ["clock", "digital"]]);
    }
    var lightIDs = {}, dimIDs = {}, secureIDs = {};
    Home.accessories.forEach(function (a) {
      if (a.kind === "light") { lightIDs[a.id] = 1; if (a.level != null) dimIDs[a.id] = 1; }
      if (["lock", "garage", "doorbell", "camera"].indexOf(a.kind) >= 0 || a.sensorType === "door" || a.sensorType === "window") secureIDs[a.id] = 1;
    });
    var hero = ["thermostat", "clock", "weather", "upNext", "photo", "homeApp"];
    function build(feats) {
      var taken = [], items = [], used = {}, r, c;
      for (r = 0; r < rows; r++) { taken.push([]); for (c = 0; c < cols; c++) taken[r].push(false); }
      function free(c, r, w, h) { if (c < 0 || r < 0 || c + w > cols || r + h > rows) return false; for (var y = r; y < r + h; y++) for (var x = c; x < c + w; x++) if (taken[y][x]) return false; return true; }
      function put(k, p, c, r, w, h) {
        for (var y = r; y < r + h; y++) for (var x = c; x < c + w; x++) taken[y][x] = true;
        var id = k + "." + (p || items.length), it = W(used[id] ? id + "." + items.length : id, k, sizeFor(w, h), p, c, r);
        var sp = SPAN[sizeFor(w, h)]; if (sp[0] !== w || sp[1] !== h) { it.w = w; it.h = h; }
        used[it.id] = 1; items.push(it);
      }
      function next(ph) {
        for (var i = 0; i < fill.length; i++) {
          var f = fill[i], p = f[1]; if (!p || used[f[0] + "." + p]) continue;
          if (ph === "light*" && f[0] === "accessory" && lightIDs[p]) return f;
          if (ph === "dim*" && f[0] === "accessory" && dimIDs[p]) return f;
          if (ph === "lock*" && f[0] === "accessory" && secureIDs[p]) return f;
          if (ph === "acc*" && f[0] === "accessory") return f;
          if (ph === "scene*" && f[0] === "scene") return f;
          if (ph === "room*" && f[0] === "room") return f;
        }
        return null;
      }
      feats.forEach(function (f1) {
        var f = { kind: f1[0], param: f1[1], w: f1[2], h: f1[3], col: f1[4], row: f1[5] };
        if (/\*$/.test(f.kind)) {
          var n = next(f.kind) || ((f.kind === "light*" || f.kind === "dim*") ? (next("light*") || next("acc*")) : null);
          if (!n) return; f.kind = n[0]; f.param = n[1];
        }
        if (homeFace && hero.indexOf(f.kind) < 0 && f.w * f.h > 2) { f.w = Math.min(2, f.w); f.h = 1; }
        if (["scene", "accessory", "room", "group"].indexOf(f.kind) >= 0 && !f.param) return;
        var fw = Math.min(f.w, cols), fh = Math.min(f.h, rows);
        if (f.col != null && f.row != null) { var cc = f.col < 0 ? cols + f.col - fw + 1 : f.col, rr = f.row < 0 ? rows + f.row - fh + 1 : f.row; if (free(cc, rr, fw, fh)) { put(f.kind, f.param, cc, rr, fw, fh); return; } }
        for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) if (free(c, r, fw, fh)) { put(f.kind, f.param, c, r, fw, fh); return; }
      });
      var placedKinds = {}; items.forEach(function (it) { placedKinds[it.kind] = 1; });
      function unused(f) { return (!f[1] || f[0] === "clock") ? !placedKinds[f[0]] : !used[f[0] + "." + f[1]]; }
      var cycle = ["wide", "small", "small", "wide", "small", "small"], t = 0;
      outer: for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) {
        if (taken[r][c]) continue;
        if (!fill.some(unused)) break outer;
        var want = homeFace ? cycle[t % cycle.length] : "small"; t++;
        var wa = SPAN[want][0] * SPAN[want][1];
        var order = SIZES.slice().reverse();
        for (var si = 0; si < order.length; si++) {
          var sz = order[si], sp = SPAN[sz];
          if (sp[0] * sp[1] > wa || !free(c, r, sp[0], sp[1])) continue;
          var pk = null; for (var fi = 0; fi < fill.length; fi++) if (unused(fill[fi]) && sizesFor(fill[fi][0]).indexOf(sz) >= 0) { pk = fill[fi]; break; }
          if (pk) { put(pk[0], pk[1], c, r, sp[0], sp[1]); placedKinds[pk[0]] = 1; break; }
        }
      }
      if (homeFace) {
        while (true) {
          var total = 0, small = 0; items.forEach(function (x) { var s = span(x); total += s[0] * s[1]; if (s[0] * s[1] === 1) small++; });
          if (!(total > 0 && small > 0.4 * total)) break;
          var a = -1, b = -1;
          for (var i = 0; i < items.length && a < 0; i++) {
            var x = items[i], sx = span(x); if (sx[0] * sx[1] !== 1 || sizesFor(x.kind).indexOf("wide") < 0) continue;
            for (var j = 0; j < items.length; j++) { var y = items[j], sy = span(y); if (sy[0] * sy[1] === 1 && y.row === x.row && y.col === x.col + 1) { a = i; b = j; break; } }
          }
          if (a < 0) break;
          items[a].size = "wide"; items.splice(b, 1);
        }
      }
      return items;
    }
    if (modular) {
      return [
        { id: "apple", name: "Apple", layout: defaultModular() },
        { id: "day", name: window.RW.tr("My Day"), layout: build([["date", null, 1, 1, 0, 0], ["dial", null, 1, 1, -1, 0], ["agenda", null, 2, 1], ["rotate", rotateParam(30, [["weather"], ["upNext"]]), 1, 1]]) },
        { id: "clock", name: window.RW.tr("Big Clock"), layout: build([["dial", null, 2, 2, 0, 0], ["date", null, 1, 1], ["rotate", rotateParam(30, [["weather"], ["upNext"], ["sun"]]), 1, 1]]) },
        { id: "weather", name: window.RW.tr("Weather"), layout: build([["weather", null, 2, 2, 0, 0], ["date", null, 1, 1], ["dial", null, 1, 1]]) },
        { id: "calendar", name: window.RW.tr("Calendar"), layout: build([["month", null, 2, 2, -1, 0], ["date", null, 1, 1, 0, 0], ["upNext", null, 1, 1]]) }
      ];
    }
    var L = rows >= 3 && cols >= 3 && cols * rows >= 16 ? 3 : 2, M = 2;
    var night = Home.scenes.filter(function (s) { return /night/i.test(s.name); })[0];
    var recipes = [
      ["morning", window.RW.tr("Morning"), [["clock", null, L, L, 0, 0], ["weather", null, 2, 1], ["upNext", null, 2, 1], ["homeApp", null, 1, 1], ["light*", null, 1, 1], ["scene*", null, 1, 1], ["light*", null, 1, 1]]],
      ["home", window.RW.tr("Home"), [["thermostat", null, M, M, 0, 0], ["homeApp", null, 2, L === 3 ? 2 : 1], ["room*", null, 2, 1], ["room*", null, 2, 1], ["scene*", null, 2, 1], ["scene*", null, 1, 1]]],
      ["evening", window.RW.tr("Evening"), [["photo", null, M, M, 0, 0], ["scene", night ? night.id : (Home.scenes.length ? Home.scenes[Home.scenes.length - 1].id : null), 2, 1], ["scene*", null, 2, 1], ["dim*", null, 1, 1], ["dim*", null, 1, 1], ["dim*", null, 1, 1], ["homeApp", null, 1, 1]]],
      ["climate", window.RW.tr("Climate"), [["thermostat", null, L, L, 0, 0], ["weather", null, 2, 1], ["upNext", null, 2, 1], ["homeApp", null, 1, 1]]],
      ["security", window.RW.tr("Security"), [["homeApp", null, M, M, 0, 0], ["lock*", null, 1, 1], ["lock*", null, 1, 1], ["lock*", null, 1, 1], ["acc*", null, 1, 1]]],
      ["minimal", window.RW.tr("Minimal"), [["clock", null, L, L, 0, 0], ["acc*", null, 1, 1], ["acc*", null, 1, 1], ["acc*", null, 1, 1]]],
      ["photo", "Photo Frame", [["photo", null, L, L, -1, 0], ["clock", "digital", 2, 1, 0, 0], ["weather", null, 2, 1], ["homeApp", null, 1, 1], ["scene*", null, 1, 1]]]
    ];
    var good = [], weak = [], seen = {};
    recipes.forEach(function (rc) {
      var g = build(rc[2]), sk = g.map(function (x) { var s = span(x); return x.col + "," + x.row + "," + s[0] + "x" + s[1]; }).sort().join(";");
      if (seen[sk]) return; seen[sk] = 1;
      var spans = g.map(span), area = 0, small = 0, kinds = {};
      spans.forEach(function (s) { area += s[0] * s[1]; if (s[0] * s[1] === 1) small++; kinds[s[0] + "x" + s[1]] = 1; });
      (Object.keys(kinds).length >= 3 && small <= 0.4 * Math.max(1, area) ? good : weak).push({ id: rc[0], name: rc[1], layout: g });
    });
    return [{ id: "apple", name: window.RW.tr("Apple Home"), layout: face === "homeModularPlus" ? autoPlus() : autoHome() }].concat(good, weak.slice(0, Math.max(0, 6 - good.length)));
  }

  RW.Grid = { SIZES: SIZES, SPAN: SPAN, LETTER: LETTER, span: span, place: place, planEdit: planEdit, snapCell: snapCell, snapSpan: snapSpan, move: move, resize: resize, resizeSpan: resizeSpan, clone: clone, idx: idx,
    HM: HM, plusCell: plusCell, geometry: geometry, rect: rect, cellAt: cellAt, homeRows: homeRows, rowChoices: rowChoices,
    homeSizes: homeSizes, modularSizes: modularSizes, allowed: allowed, homeKinds: homeKinds, modularKinds: modularKinds,
    store: store, nativeSample: nativeSample, autoHome: autoHome, autoPlus: autoPlus, curated: curated, canFill: canFill, plusRows: plusRows, fillGrid: fillGrid, essentials: essentials, retired: RETIRED, suggestions: suggestions, rotateParam: rotateParam, rotateParse: rotateParse, sizeFor: sizeFor };
})();
