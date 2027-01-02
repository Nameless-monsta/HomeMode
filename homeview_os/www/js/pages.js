/* HomeMode Web: pages that open over the face. Home app (HomeApp.swift: on the Home Modular wallpaper with its glass tiles, 30% smaller),
   the light / shade / fan level page and the thermostat (AccessoryDetail, ThermostatView), Weather, Calendar, World Clock,
   the retired Intercom's Assist page (development flag ?intercom=1 only), and the face editor's entry (App.customize). Every page has the round X. */
(function () {
  "use strict";
  var RW = window.RW, Home = RW.Home, App = RW.App, px = RW.px, icon = RW.icon;

  function edgeClose(layer) {
    // a swipe up from the bottom edge, or in from the left edge, closes the page (MOTION §5.2, the owner's left-edge pull)
    return function (p) {
      if (p.y > RW.H - 70 || p.x < 36) {
        var st = p;
        return { claimed: false, move: function (q) { if (q.y - st.y < -90 || q.x - st.x > 140) { this.claimed = true; layer.close(); } }, up: function () {}, cancel: function () {} };
      }
      return null;
    };
  }

  /** A picture URL Home Assistant gave us, made safe for background-image: its own paths (through RW.haImage), http(s) or
      data:image only, quoted with nothing that can close the url("…"). Anything else: null (the plate shows instead). */
  function safeImage(u) {
    u = String(u == null ? "" : u);
    if (/^\/(?!\/)/.test(u)) u = RW.haImage(u);
    else if (!/^https?:\/\//i.test(u) && !/^data:image\//i.test(u)) return null;
    return 'url("' + u.replace(/["'\\\n\r\f()<>`\s]/g, function (c) { return "%" + ("0" + c.charCodeAt(0).toString(16).toUpperCase()).slice(-2); }) + '")';
  }
  RW.safeImage = safeImage;   // for tools/selftest-hostile.js

  /* ================= Home app ================= */
  var HMs = 0.7;
  // kept warm: the Home app's camera stills are fetched and decoded while the display idles after start, so the first open's
  // first frame doesn't decode four photos (the open cost 33–50 ms at 6× CPU)
  setTimeout(function warm() {
    if (!Home.connected) { setTimeout(warm, 3000); return; }
    (Home.cameras || []).slice(0, 4).forEach(function (c) {
      var u = Home.ha.fake && RW.demoCamera ? RW.demoCamera(c.id) : null;
      if (!u) return;
      var im = new Image(); im.src = u; if (im.decode) im.decode().then(function () {}, function () {});
    });
    // the wallpaper behind the page, decoded ahead (the page shows it at full size: a big decode on a slow iPad)
    RW.Wall.get(RW.wallpaper(), function (c) { if (c && c.normal) { var w = new Image(); w.src = c.normal; if (w.decode) w.decode().then(function () {}, function () {}); } });
    // and the page itself is built once, hidden, so its code, styles and fonts are warm for the real open
    setTimeout(function () {
      if (App.layers.length) return;
      var box = RW.el("div"); box.style.cssText = "position:absolute;left:0;top:0;width:" + px(RW.W) + ";height:" + px(RW.H) + ";visibility:hidden;pointer-events:none;overflow:hidden;z-index:-1";
      var stub = { close: function () {}, closing: false };
      try { document.body.appendChild(box); homeApp(box, stub); void box.offsetHeight; } catch (e) {}
      setTimeout(function () { stub.closing = true; if (box.parentNode) box.parentNode.removeChild(box); }, 300);
    }, 1500);
  }, 2500);
  function homeApp(inner, layer) {
    var W = RW.W, H = RW.H, m = RW.portrait ? Math.min(W, 1024) : 1024, inset = m * 0.06, btn = m * 0.09;
    var ts = btn / 0.09 * 0.06 / 0.705, base = btn / 0.09 * 0.15, lead = inset + btn + btn * 0.22;
    var edge = 46 * HMs, cols = Math.max(1, Math.min(RW.portrait ? 3 : 4, Math.floor(RW.vw / 200) || 1)), tileH = 128 * HMs, disc = 78 * HMs, radius = 42 * HMs, gap = 22 * HMs, colGap = 24 * HMs;
    var bg = RW.el("div", "hp-bg"); inner.appendChild(bg);
    RW.Wall.get(RW.wallpaper(), function (c) { bg.style.backgroundImage = "url(" + c.normal + ")"; RW.Wall.place(bg, c, 0, 0); });
    var sc = RW.el("div", "hp-scroll"); inner.appendChild(sc);
    var content = RW.el("div", "hp-content"); sc.appendChild(content);
    var head = RW.el("div", "hp-head"); head.style.height = px(inset + btn + 64); inner.appendChild(head);
    var small = RW.el("div", "hp-small ell", RW.esc(Home.name)); small.style.fontSize = px(m * 0.03 / 0.705); small.style.top = px(inset); small.style.height = px(btn); small.style.lineHeight = px(btn); head.appendChild(small);
    var hbar = RW.topBar(null, false, function () { layer.close(); }); inner.appendChild(hbar);
    RW.Wall.get(RW.wallpaper(), function (c) { if (document.documentElement.classList.contains("flat") && c.tint) { var x = hbar.querySelector(".gcircle"); if (x) x.style.backgroundColor = c.tint; } });
    var room = null, category=null, collapsed={};
    function section(t, open, f) {
      // label semibold 23.8 at 95%, then chevron.right (bold 19 s, 55%) 5.6 after it, turned down while the room is open
      var e = RW.el("div", "hp-sec", '<span style="opacity:.95">' + RW.esc(t) + '</span><span style="margin-left:' + px(8 * HMs) + ';opacity:.55;display:inline-block;line-height:0;' + (open ? "-webkit-transform:rotate(90deg);transform:rotate(90deg)" : "") + '">' + icon("chevron.right", RW.n(19 * HMs)) + '</span>');
      e.style.fontSize = px(34 * HMs); e.style.marginLeft = px(edge + 48 * HMs); e.style.marginTop = px(47 * HMs);
      if(f)e.addEventListener("click", function (ev) { ev.stopPropagation(); f(); });else {e.style.cursor="default";var arrow=e.lastElementChild;if(arrow)arrow.style.display="none";}
      return e;
    }
    // tiles in rows of n with fixed widths (floats: CSS grid is iOS 10.3+); a row's last tile has no right margin
    function grid(n) {
      var g = RW.el("div", "hp-grid"), cw = (W - 2 * edge - (n - 1) * colGap) / n, k = 0;
      g.style.margin = px(25 * HMs) + " " + px(edge) + " " + px(-gap);
      g.add = function (el) {
        el.style.width = px(cw); el.style.cssFloat = "left"; el.style.marginBottom = px(gap);
        el.style.marginRight = k % n === n - 1 ? "0" : px(colGap); if (k % n === 0) el.style.clear = "left";
        k++; g.appendChild(el);
      };
      return g;
    }
    var flatTint = null;
    RW.Wall.get(RW.wallpaper(), function (c) { if (document.documentElement.classList.contains("flat")) flatTint = c.tint; });
    function tile(on) {
      var t = RW.el("div", "hp-tile" + (on ? " on" : "") + (flatTint && !on ? " tinted" : ""));
      if (flatTint && !on) t.style.backgroundColor = flatTint;
      t.style.height = px(tileH); t.style.borderRadius = px(radius); t.style.paddingLeft = px((tileH - disc) / 2); t.style.paddingRight = px(18 * HMs);
      var rw = (2.2 * radius / 57 * RW.S).toFixed(2);
      t.style.boxShadow = "inset 0 " + rw + "px 0 rgba(255,255,255," + (on ? .41 : .69) + "), inset 0 -" + rw + "px 0 rgba(255,255,255," + (on ? .47 : .78) + ")";
      return t;
    }
    // one size for every tile (HomeApp.swift): the name semibold 33.5 s, sideways one line, upright up to two (the row grows with it),
    // ending in an ellipsis; the state regular 34 s on one line at 50% (on) / 60% (off). Nothing shrinks.
    function texts(title, sub, on, two) {
      var nm = two ? "display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;white-space:normal;word-wrap:break-word" : "";
      return '<div class="hp-tx" style="margin-left:' + px(18 * HMs) + ';line-height:1.2"><div class="' + (two ? "" : "ell") + '" style="font-size:' + px(33.5 * HMs) + ';font-weight:600;' + nm + '">' + RW.esc(title) + '</div><div class="ell" style="font-size:' + px(34 * HMs) + ';opacity:' + (on ? .5 : .6) + '">' + RW.esc(sub) + '</div></div>';
    }
    var tileW = function (n) { return (W - 2 * edge - (n - 1) * colGap) / n; };
    var nameRoom = tileW(cols) - (tileH - disc) / 2 - disc - 2 * 18 * HMs;   // the name's width beside the disc
    // the tile name (HomeApp.name): the room stripped from the front (TileText.shortName), else the room's first word when the name
    // starts with it ("Backyard Motion" in "Backyard Patio" → "Motion"), never a positional word ("Front Door" stays)
    var POS = "front back side main upper lower north south east west left right top bottom master guest first second third big small old new".split(" ");
    function fold(x) { x = String(x).toLowerCase(); return x.normalize ? x.normalize("NFD").replace(/[\u0300-\u036f]/g, "") : x; }
    function tileName(a) {
      var full = String(a.name || "").replace(/^\s+|\s+$/g, ""), short = RW.TileText.shortName(a.name, a.room) || full;
      if (short !== full) return short;
      var m = /[A-Za-z0-9\u00C0-\u024F]+/.exec(a.room || ""), first = m ? m[0] : "", words = short.split(" ").filter(function (w) { return !!w; });
      if (first.length >= 4 && POS.indexOf(first.toLowerCase()) < 0 && words.length >= 2 && fold(words[0]) === fold(first)) return words.slice(1).join(" ");
      return short;
    }
    function discHTML(a, on) {
      var well = "rgba(255,255,255,.16)", inner2, bgc = well, ink = on ? "rgba(0,0,0,.8)" : "#fff", ring = "";
      if (a.kind === "thermostat" && a.target != null) { bgc = on ? "rgba(51,199,219,.18)" : well; inner2 = '<span class="num" style="font-size:' + px(36 * HMs) + ';font-weight:600;color:' + (on ? "rgb(51,199,219)" : ink) + '">' + Math.round(a.target) + '</span>'; }
      else {
        bgc=on?"rgba(255,255,255,.85)":well;
        var glyphInk=RW.accessoryInk?RW.accessoryInk(a,on,on):ink;
        inner2=a.kind==="vacuum"&&RW.Appliances?RW.Appliances.robot(Home.states[a.id]?.state==="cleaning"):'<span style="color:'+glyphInk+'">'+icon(a.kind==="light"?"lightbulb.fill":RW.symbol(a),RW.n(30*HMs))+'</span>';
      }
      return '<div class="hp-disc" style="width:' + px(disc) + ';height:' + px(disc) + ';background:' + bgc + ';' + ring + '">' + inner2 + '</div>';
    }
    var statusEl = null;
    // the status capsules (thermostat, lights on, locks), drawn on their own so a state change redraws only them and its tile
    function drawChips(st) {
      st.innerHTML="";
      function chip(kind,sym,txt,tint,title){
        var c=RW.el("button","hp-chip hv-home-chip"+(category===kind?" selected":""));c.type="button";c.setAttribute("aria-label",title);c.setAttribute("aria-pressed",category===kind);
        c.style.height=px(66*HMs);c.style.borderRadius=px(22*HMs);c.style.color=tint;c.innerHTML=icon(sym,RW.n(31*HMs))+'<span>'+RW.esc(txt)+'</span>';
        c.addEventListener("click",function(){category=category===kind?null:kind;room=null;draw();sc.scrollTop=0;});st.appendChild(c);
      }
      var acc=Home.accessories||[],cl=acc.filter(function(a){return a.kind==="thermostat";}),temps=cl.map(function(a){return a.temperature;}).filter(function(v){return v!=null&&isFinite(v);});
      if(cl.length)chip("climate","fan.fill",temps.length?Math.round(Math.min.apply(null,temps))+"°"+(Math.round(Math.min.apply(null,temps))!==Math.round(Math.max.apply(null,temps))?"–"+Math.round(Math.max.apply(null,temps))+"°":""):"Climate","#51d3ed","Climate");
      if(acc.some(function(a){return a.kind==="light";}))chip("light","lightbulb.fill",String(Home.lightsOn||0),"#ffd05a","Lights");
      if(acc.some(function(a){return a.kind==="lock";}))chip("lock","lock.fill",String(Home.unlocked||0),"#64ddc5","Locks");
      if(acc.some(function(a){return ["media","tv","speaker"].indexOf(a.kind)>=0||a.id.indexOf("media_player.")===0;}))chip("media","speaker.wave.2.fill","Media","#c3c7f3","Media");
      if(acc.some(function(a){return a.kind==="blinds";}))chip("blinds","square", "Shades","#78d7f1","Shades");
    }
    function inCategory(a){return !category||category==="climate"&&(a.kind==="thermostat"||a.kind==="fan")||category==="media"&&(a.id.indexOf("media_player.")===0||["media","tv","speaker"].indexOf(a.kind)>=0)||a.kind===category;}
    // one accessory tile (glass or plate, disc, name, state); `two` is its row's two-line height (upright long names)
    function makeTile(a, two) {
      var on = a.isOn && a.reachable && a.kind !== "lock" && a.kind !== "sensor";
      var e = tile(on); e.setAttribute("data-acc", a.id); e.setAttribute("data-two", two ? "1" : "0");
      var sub = a.reachable ? (a.statusText || (a.isOn ? (a.level != null ? Math.floor(a.level) + "%" : window.RW.tr("On")) : window.RW.tr("Off"))) : window.RW.tr("No Response");
      var rule = RW.AccessoryControls.quickPlan(a), quickLabel = rule.mode === "service" ? rule.label : "Open controls";
      var quick = discHTML(a, on).replace('<div class="hp-disc"', '<button type="button" class="hp-disc hv-quick" data-hv-quick="1" aria-label="' + RW.esc(quickLabel + " " + a.name) + '"').replace(/<\/div>$/, "</button>");
      e.innerHTML = quick + '<button class="hv-detail-target" type="button" aria-label="' + RW.esc("Adjust " + a.name) + '" style="margin-left:' + px(18*HMs) + '">' + texts(tileName(a), sub, on, two && RW.tw(tileName(a), 33.5 * HMs, 600) > nameRoom) + '</button>';
      // Assistive technology/keyboard click (detail 0) invokes the same zone. Pointer/touch is routed on release.
      e.addEventListener("click", function(ev) {
        if (ev.detail !== 0 || Date.now() - (layer.tileActionAt || 0) < 500) return;
        var live = Home.byId(a.id); if (!live || layer.closing) return;
        ev.stopPropagation(); var r=e.getBoundingClientRect(), rect={x:r.left/RW.S,y:r.top/RW.S,w:r.width/RW.S,h:r.height/RW.S};
        if(ev.target.closest && ev.target.closest("[data-hv-quick]")) RW.AccessoryControls.quick(live,rect,openDetail);
        else openDetail(live.id,rect);
      });
      if (two) { e.style.height = px(2 * 28.14 + 28.56 + 32.9); e.style.webkitBoxAlign = "start"; e.style.alignItems = "flex-start"; e.style.paddingTop = px((tileH - 1.2 * (33.5 + 34) * HMs) / 2); }
      if (!a.reachable) { for (var q = 0; q < e.children.length; q++) e.children[q].style.opacity = 0.5; }   // the foreground fades, not the glass
      return e;
    }
    function draw() {
      content.innerHTML = "";
      var t = RW.el("div", "hp-title ell", RW.esc(Home.name));
      t.style.fontSize = px(ts); t.style.height = px(ts * 1.2); t.style.paddingTop = px(base - 0.352 * ts - ts * 0.6); t.style.paddingLeft = px(lead); t.style.paddingRight = px(m * 0.09 + m * 0.13);
      content.appendChild(t);
      // status capsules
      var st = statusEl = RW.el("div", "hp-status"); st.style.margin = px(22) + " " + px(edge) + " 0";
      drawChips(st);
      content.appendChild(st);
      if (!room && !category) {
        var favorites=(Home.favorites||[]).filter(function(a){return a.kind!=="camera"&&a.kind!=="doorbell";});
        if(favorites.length){content.appendChild(section("Favorites",!!collapsed.favorites,favorites.length>cols?function(){collapsed.favorites=!collapsed.favorites;draw();}:null));var fg=grid(cols);(collapsed.favorites?favorites:favorites.slice(0,cols)).forEach(function(a){fg.add(makeTile(a,RW.portrait));});content.appendChild(fg);}
        var cameraNodes=[];
        if (Home.cameras.length) {
          // the label leaves the app for the Home Camera face, when the display has one (HomeApp.swift: openCameraFace)
          var cs = section(RW.tr("Cameras"), false, function () {
            var i = App.faces.map(function (f) { return String(f).split("~")[0]; }).indexOf("homeCamera");
            layer.close();
            // no Home Camera face on this display: the first camera full screen instead
            setTimeout(function () { if (i >= 0) App.goTo(i); else if (RW.LiveCamera && Home.cameras.length) RW.LiveCamera.open(Home.cameras[0].id); }, i >= 0 ? 0 : 360);
          }); cs.style.marginTop = px(47 * HMs); cameraNodes.push(cs);
          // every camera (up to four); upright two across; a short last row's feeds widen to fill it (each row n cells, 1.84:1 each)
          var cams = RW.el("div", "hp-cams"), list = Home.cameras.slice(0, 4), n = RW.portrait ? Math.max(1, Math.min(2, list.length)) : Math.max(1, Math.min(4, list.length));
          cams.style.margin = px(25) + " " + px(edge) + " 0"; cams.style.borderRadius = px(31 * HMs);
          var rowH = (W - 2 * edge) / (1.84 * n);   // every row keeps a full row's height; a short last row's feeds widen
          for (var r0 = 0; r0 < list.length; r0 += n) {
            var row = RW.el("div", "hp-camrow"); row.style.height = px(rowH); if (r0) row.style.marginTop = "5px";
            var inRow = list.slice(r0, r0 + n), wide = ((W - 2 * edge - (inRow.length - 1) * 5) / inRow.length) / rowH > 2.2;
            inRow.forEach(function (c, i) {
              var e = RW.el("div", "hp-cam", icon("video.fill", RW.n(34))); e.setAttribute("data-camera-id",c.id);
              if (i) e.style.marginLeft = "5px";
              if (Home.ha.fake) e.innerHTML = RW.coverHTML(RW.demoCamera(c.id));
              else if (c.picture && safeImage(c.picture)) { e.style.backgroundImage = safeImage(c.picture); e.innerHTML = ""; }
              if (wide) { e.style.backgroundSize = window.RW.tr("100% auto"); e.style.backgroundPosition = "50% 30%"; var im = e.querySelector("img"); if (im) { im.style.objectPosition = "50% 30%"; } }
              row.appendChild(e);
            });
            cams.appendChild(row);
          }
          cameraNodes.push(cams);
        }
        if (Home.scenes.length) {
          content.appendChild(section(window.RW.tr("Scenes"), !collapsed.scenes, function () {collapsed.scenes=!collapsed.scenes;draw();}));
          if(!collapsed.scenes){
          var nsc = RW.portrait && Home.scenes.length % 3 !== 0 && Home.scenes.length % 2 === 0 ? 2 : cols, g = grid(nsc);
          Home.scenes.forEach(function (s) {
            var e = tile(false); e.innerHTML = '<div class="hp-disc" style="width:' + px(disc) + ';height:' + px(disc) + ';background:none">' + icon(/morning/i.test(s.name) ? "sun.max.fill" : s.symbol, RW.n(40 * HMs)) + '</div>' + texts(s.name, window.RW.tr("Scene"), false, false);
            e.addEventListener("click", function () { Home.run(s); e.classList.add("pressed"); setTimeout(function () { e.classList.remove("pressed"); }, 300); });
            g.add(e);
          });
          content.appendChild(g);}
        }
        cameraNodes.forEach(function(n){content.appendChild(n);});
      }
      // the rooms below the first screenful are built after the page has opened (the open stays smooth on slow iPads)
      var budget = draw.full ? 1e9 : H * 1.05, used = 400;   // the first build is the first screenful only
      var later = [];
      (room ? [room] : Home.rooms).forEach(function (r) {
        var list = Home.inRoom(r).filter(function (a) { return a.kind !== "camera" && a.kind !== "doorbell" && inCategory(a); });
        if (!list.length) return;
        if (used > budget) { later.push(r); return; }
        used += 60 + Math.ceil(list.length / cols) * (tileH + gap);
        content.appendChild(section(r, room === r, function () { room = room ? null : r; draw(); }));
        var g = grid(cols);
        // a row is as tall as its tallest tile: upright a name that needs two lines makes its whole row 117.74 tall, every tile in it
        // top-aligned at the one-line padding (16.45)
        list.forEach(function (a, i) {
          var r0 = i - i % cols, row = list.slice(r0, r0 + cols);
          var two = RW.portrait && row.some(function (b) { return RW.tw(tileName(b), 33.5 * HMs, 600) > nameRoom; });
          g.add(makeTile(a, two));
        });
        content.appendChild(g);
      });
      var pad = RW.el("div"); pad.style.height = px(later.length ? H : 120); content.appendChild(pad);
      if (later.length && !draw.full) setTimeout(function () { if (!layer.closing) { var y = sc.scrollTop; draw.full = true; draw(); sc.scrollTop = y; } }, 700);   // after the open has landed
    }
    // the brightness wash (HomeTileWash): where the wallpaper under an off tile's words is bright, a multiply layer darkens its glass:
    // the brightest of four pieces across the right 70% of the middle half (85th-percentile luma × 1.15), 0 at 0.45 to 0.4 at 0.7, in
    // steps of 0.04; tone(w) = rgb(1 − 0.6w, 1 − 1.05w, 1 − 1.5w), tone(0.35 w) at the top to tone(w) from the middle down
    function lumaAt(c, r) {
      var L = c.lum, g = c.geo || { bw: RW.vw, bh: RW.vh, ox: 0, oy: 0 }, S = RW.S, v = [];
      var gx = function (x) { return (x * S - g.ox) / g.bw * L.w; }, gy = function (y) { return (y * S - g.oy) / g.bh * L.h; };
      var x0 = Math.max(0, Math.floor(gx(r.x))), x1 = Math.min(L.w - 1, Math.floor(gx(r.x + r.w))), y0 = Math.max(0, Math.floor(gy(r.y))), y1 = Math.min(L.h - 1, Math.floor(gy(r.y + r.h)));
      for (var yy = y0; yy <= y1; yy++) for (var xx = x0; xx <= x1; xx++) v.push(L.v[yy * L.w + xx]);
      if (!v.length) return 0;
      v.sort(function (a, b) { return a - b; }); return v[Math.min(v.length - 1, Math.floor(v.length * 0.85))] * 1.15;
    }
    // the wash darkens a tile over a bright patch of wallpaper. It was a multiply blend, which Safari can't do in this scroll
    // area (it showed the wash's own beige): a warm see-through brown of the same strength instead
    function tone(w) { return "rgba(120,62,0," + (0.55 * w).toFixed(3) + ")"; }
    function applyWash() {
      if (document.documentElement.classList.contains("flat") || layer.closing) return;
      RW.Wall.get(RW.wallpaper(), function (c) {
        if (!c || !c.lum) return;
        var els = content.querySelectorAll(".hp-tile:not(.on), .hp-chip");
        for (var i = 0; i < els.length; i++) {
          var e = els[i], b = e.getBoundingClientRect(), x = Math.round(b.left / RW.S / 16) * 16, y = Math.round(b.top / RW.S / 16) * 16, w = b.width / RW.S, h = b.height / RW.S, lum = 0;
          if (y + h < 0 || y > H) continue;
          for (var k = 0; k < 4; k++) lum = Math.max(lum, lumaAt(c, { x: x + 0.3 * w + k * 0.7 * w / 4, y: y + 0.25 * h, w: 0.7 * w / 4, h: 0.5 * h }));
          var wash = Math.round(RW.clamp((lum - 0.45) / 0.25 * 0.4, 0, 0.4) / 0.04) * 0.04, lay = e.querySelector(".hp-wash");
          if (wash <= 0) { if (lay) lay.style.display = "none"; continue; }
          if (!lay) { lay = RW.el("i", "hp-wash"); lay.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;border-radius:inherit;pointer-events:none"; e.insertBefore(lay, e.firstChild); }
          lay.style.display = ""; lay.style.background = "-webkit-linear-gradient(top," + tone(wash * 0.35) + "," + tone(wash) + " 50%," + tone(wash) + ")"; lay.style.background = "linear-gradient(to bottom," + tone(wash * 0.35) + "," + tone(wash) + " 50%," + tone(wash) + ")";
        }
      });
    }
    // the wash reads every tile's frame (a layout): never during the open; after that, right after each redraw
    var opened = false; setTimeout(function () { opened = true; applyWash(); }, 650);
    var drawPlain = draw; draw = function () { drawPlain(); if (opened) setTimeout(applyWash, 0); };
    draw();
    var lastScroll = 0, washT = null;
    sc.addEventListener("scroll", function () {
      var y = sc.scrollTop, p = Math.round(Math.min(1, Math.max(0, (y - 20) / 60)) * 10) / 10;
      if (p !== lastScroll) { lastScroll = p; head.style.opacity = p; var t = content.querySelector(".hp-title"); if (t) t.style.opacity = 1 - p; }
      clearTimeout(washT); washT = setTimeout(applyWash, 180);   // re-sampled where the tiles came to rest
    }, { passive: true });
    head.style.opacity = 0;
    RW.Wall.get(RW.wallpaper(), function (c) { head.style.backgroundImage = "url(" + c.normal + ")"; RW.Wall.place(head, c, 0, 0); });
    // A short tap is decided by its touch zone, not by its duration. Dragging scrolls the app.
    // The hold exists only as an alternate way to open details; it never also toggles.
    layer.down = function (p, target) {
      var e = edgeClose(layer)(p); if (e) return e;
      if(sheet) return null;
      var tEl = target && target.closest && target.closest("[data-acc]"); if (!tEl) return null;
      var id=tEl.getAttribute("data-acc");
      var zone=target.closest("[data-hv-quick]")?"quick":"detail";
      var handle=function(which){
        var a=Home.byId(id);if(!a)return;
        layer.tileActionAt=Date.now();
        var r=tEl.getBoundingClientRect(),rect={x:r.left/RW.S,y:r.top/RW.S,w:r.width/RW.S,h:r.height/RW.S};
        if(which==="quick") RW.AccessoryControls.quick(a,rect,openDetail);
        else openDetail(id,rect);
      },closed=function(){return !!layer.closing || App.layers[App.layers.length-1]!==layer;};
      var live=Home.byId(id);
      return zone==="quick"&&live&&RW.supportsLevel(live)?RW.AccessoryControls.tileLevelTracker(p,live,tEl,handle,closed,true):RW.AccessoryControls.trackTile(p,zone,handle,closed);
    };
    /* Clean Rooms (HouseMapView.swift CleanRoomsSheet), a sheet over the page: the robot's own rooms as square glass tiles in the column
       count that gives the largest cells, a tap picks or unpicks a room; "Clean Everywhere" with nothing picked, "Start Cleaning"
       with rooms (their segment ids, sent the way the robot's integration takes them); while it cleans, Stop and Dock. Its X closes it. */
    var sheet = null;
    // the robot's own rooms with their segment ids, where Home Assistant shows them: the vacuum's `rooms` (Dreame, map extractor:
    // a list, or lists per map) or `segments`, or a "<name>_map_segments" sensor on the same device (Valetudo: { id: name }).
    // None: no grid (the page says so) and it cleans everywhere.
    function vacRooms(a) {
      var at = (Home.states[a.id] || {}).attributes || {}, r = at.rooms || at.segments, list = null, k;
      if (!r) {
        var dev = (Home.areas.device || {})[a.id];
        for (k in Home.states) if (/^sensor\..*_map_segments$/.test(k) && (!dev || Home.areas.device[k] === dev)) { r = Home.states[k].attributes; break; }
      }
      if (r && r.length != null) list = r;
      else if (r && typeof r === "object") {
        var maps = r[at.selected_map] || r[Object.keys(r)[0]];
        if (maps && maps.length != null) list = maps;
        else { list = []; for (k in r) if (/^\d+$/.test(k)) list.push({ id: +k, name: String(r[k]) }); }
      }
      return (list || []).filter(function (x) { return x && x.id != null; }).map(function (x) { return { id: String(x.id), seg: +x.id, name: x.name || window.RW.tr("Room ") + x.id }; });
    }
    function roomGlyph(n) {
      n = n.toLowerCase();
      var m = [["bed", "bed.double.fill"], ["kitchen", "fork.knife"], ["dining", "fork.knife"], ["bath", "bathtub.fill"], ["living", "sofa.fill"], ["lounge", "sofa.fill"], ["office", "desktopcomputer"], ["study", "desktopcomputer"], ["hall", "door.left.hand.open"], ["entry", "door.left.hand.open"], ["closet", "hanger"], ["laundry", "washer.fill"], ["garage", "car.fill"], ["kid", "teddybear.fill"], ["nursery", "teddybear.fill"], ["balcony", "sun.max.fill"]];
      for (var i = 0; i < m.length; i++) if (n.indexOf(m[i][0]) >= 0) return m[i][1];
      return "square.dashed";
    }
    function cleanRooms(a0) {
      if (sheet) return;
      var pick = {}, k = Math.min(W, H) / 1024, gap = 18.4 * k, mb2 = RW.portrait ? Math.min(W, 1024) : 1024;
      var el = sheet = RW.el("div"); el.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;z-index:30;color:#fff;opacity:0;overflow:hidden";
      var bgc = RW.el("div", "hp-bg"); el.appendChild(bgc); RW.Wall.get(RW.wallpaper(), function (c) { bgc.style.backgroundImage = "url(" + c.normal + ")"; RW.Wall.place(bgc, c, 0, 0); });
      var dim = RW.el("div"); dim.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;background:rgba(0,0,0,.25)"; el.appendChild(dim);
      var body = RW.el("div"); body.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%"; el.appendChild(body);
      var tb = RW.topBar(window.RW.tr("Clean Rooms"), false, function () { close(); }); el.appendChild(tb);
      inner.appendChild(el); RW.tween(0.2, "out", function (q) { el.style.opacity = q; });
      function close() { if (!sheet) return; sheet = null; RW.tween(0.2, "out", function (q) { el.style.opacity = 1 - q; }, function () { if (el.parentNode) el.parentNode.removeChild(el); }); }
      function send(rooms, a) {
        var segs = rooms.map(function (r) { return r.seg; }).filter(function (x) { return x != null; }).sort(function (x, y) { return x - y; });
        if (!segs.length) return;
        var pl = (Home.areas.platform || {})[a.id];
        if (pl === "dreame_vacuum") Home.ha.call("dreame_vacuum", "vacuum_clean_segment", a.id, { segments: segs });
        else if (pl === "ecovacs") Home.ha.call("vacuum", "send_command", a.id, { command: "spot_area", params: { rooms: segs.join(","), cleanings: 1 } });
        else Home.ha.call("vacuum", "send_command", a.id, { command: "app_segment_clean", params: segs });   // roborock, xiaomi_miio
      }
      function render() {
        var a = Home.byId(a0.id) || a0, st = Home.states[a.id] || {}, sf = (st.attributes || {}).supported_features || 0, pl = (Home.areas.platform || {})[a.id];
        // Home Assistant's vacuum features: 4 pause, 8 stop, 16 return home, 256 send command, 8192 start
        var rooms = (sf & 256) || pl === "dreame_vacuum" ? vacRooms(a) : [], n = Math.max(1, rooms.length), cleaning = /^(cleaning|returning)$/.test(st.state || "");
        var top = mb2 * 0.06 + mb2 * 0.09 + 6 + 24 * 1.2 + 20, pillH = 76, bottom = 48 + pillH + 20, aw = W - 2 * 48, ah = H - top - bottom;
        // the column count with the largest square cells (fewest empty ones on a tie), between 0.55 and 1.2 of a tile
        var best = { c: 1, cell: 0, empty: 0 };
        for (var c = 1; c <= n; c++) { var r = Math.ceil(n / c), cell = Math.min((aw - (c - 1) * gap) / c, (ah - (r - 1) * gap) / r), empty = r * c - n; if (cell > best.cell + 0.5 || (Math.abs(cell - best.cell) <= 0.5 && empty < best.empty)) best = { c: c, cell: cell, empty: empty }; }
        var cellS = Math.max(315 * k * 0.55, Math.min(best.cell, 315 * k * 1.2)), cols = best.c, s2 = cellS / 315, rowsN = Math.ceil(n / cols);
        var gridW = cols * cellS + (cols - 1) * gap, gridH = rowsN * cellS + (rowsN - 1) * gap;
        var h = '<div style="position:absolute;left:0;right:0;top:' + px(mb2 * 0.06 + mb2 * 0.09 + 6) + ';text-align:center;font-size:' + px(24) + ';font-weight:500;opacity:.7">' + RW.esc(a.name + " · " + (a.statusText || "")) + '</div>';
        h += '<div class="rw-scroll" style="position:absolute;left:0;right:0;top:' + px(top) + ';height:' + px(ah) + ';overflow-y:auto;-webkit-overflow-scrolling:touch"><div style="position:relative;width:' + px(gridW) + ';height:' + px(gridH) + ';margin:' + px(Math.max(0, (ah - gridH) / 2)) + ' auto 0">';
        rooms.forEach(function (rm, i) {
          var on = !!pick[rm.id], x = (i % cols) * (cellS + gap), y = Math.floor(i / cols) * (cellS + gap), sub = on ? window.RW.tr("Selected") : rm.seg == null ? window.RW.tr("Not Mapped") : "";
          h += '<div data-room="' + RW.esc(rm.id) + '" class="hp-tile' + (on ? " on" : "") + '" style="position:absolute;left:' + px(x) + ';top:' + px(y) + ';width:' + px(cellS) + ';height:' + px(cellS) + ';border-radius:' + px(57 * s2) + ';display:block;padding:0' + (on ? "" : ";background:rgba(255,255,255,.12)") + '">' +
            '<div style="position:absolute;left:0;right:0;top:' + px(cellS * 0.2) + ';text-align:center;line-height:0"><span style="display:inline-block;line-height:0">' + icon(on ? "checkmark.circle.fill" : roomGlyph(rm.name), RW.n(77 * s2)) + '</span></div>' +
            '<div style="position:absolute;left:' + px(12 * s2) + ';right:' + px(12 * s2) + ';top:' + px(cellS * 0.6) + ';text-align:center;line-height:1.2"><div class="ell" style="font-size:' + px(Math.max(20, 34 * s2)) + ';font-weight:600">' + RW.esc(rm.name) + '</div>' +
            '<div class="ell" style="font-size:' + px(Math.max(17, 30 * s2)) + ';opacity:.6;min-height:1.2em">' + sub + '</div></div></div>';
        });
        h += '</div></div>';
        if (!rooms.length) h = h.replace(/<div class="rw-scroll"[\s\S]*$/, "") + '<div style="position:absolute;left:' + px(48) + ';right:' + px(48) + ';top:' + px(top + ah / 2 - 40) + ';text-align:center;font-size:' + px(28) + ';font-weight:500;line-height:1.4;opacity:.85">' + RW.esc(a.name) + window.RW.tr(" doesn't share its rooms with Home Assistant, so it cleans the whole home.") + '</div>';
        var pills = cleaning ? [(sf & 8) ? ["stop", window.RW.tr("Stop"), "stop.fill", null] : (sf & 4) ? ["pause", window.RW.tr("Pause"), "pause.fill", null] : null, (sf & 16) ? ["dock", window.RW.tr("Dock"), "house.fill", null] : null]
          : [(sf & 8192) || Object.keys(pick).length ? ["start", Object.keys(pick).length ? window.RW.tr("Start Cleaning") : window.RW.tr("Clean Everywhere"), "play.fill", "rgb(64,140,255)"] : null];
        pills = pills.filter(function (p) { return !!p; });
        h += '<div style="position:absolute;left:0;right:0;bottom:' + px(48) + ';text-align:center">' + pills.map(function (p) {
          return '<span data-pill="' + p[0] + '" style="display:inline-block;height:' + px(pillH) + ';line-height:' + px(pillH) + ';padding:0 ' + px(34) + ';margin:0 ' + px(8) + ';border-radius:' + px(pillH / 2) + ';font-size:' + px(28) + ';font-weight:600;color:#fff;background:' + (p[3] || "rgba(255,255,255,.16)") + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.35)"><span style="display:inline-block;vertical-align:middle;line-height:0;margin-right:' + px(10) + '">' + icon(p[2], RW.n(26)) + '</span>' + p[1] + '</span>';
        }).join("") + '</div>';
        body.innerHTML = h;
        el.render = render; el.vac = a; el.rooms = rooms;
      }
      var openedAt = Date.now();
      el.addEventListener("click", function (e) {
        if (Date.now() - openedAt < 450) { e.stopPropagation(); return; }   // the click of the tap that opened the sheet lands on it: not a pick
        var t = e.target, rm = t.closest && t.closest("[data-room]"), pl = t.closest && t.closest("[data-pill]"), a = el.vac;
        if (rm) { e.stopPropagation(); var id = rm.getAttribute("data-room"), r = el.rooms.filter(function (x) { return x.id === id; })[0]; if (r && r.seg != null) { if (pick[id]) delete pick[id]; else pick[id] = true; render(); } return; }
        if (!pl) return; e.stopPropagation();
        var act = pl.getAttribute("data-pill");
        if (act === "start") { var chosen = el.rooms.filter(function (x) { return pick[x.id]; }); if (chosen.length) send(chosen, a); else Home.ha.call("vacuum", "start", a.id); pick = {}; }
        if (act === "stop") Home.ha.call("vacuum", "stop", a.id);
        if (act === "pause") Home.ha.call("vacuum", "pause", a.id);
        if (act === "dock") Home.ha.call("vacuum", "return_to_base", a.id);
        render();
      });
      render();
    }
    // a state change redraws only its tile and the capsules (a whole redraw cost 160+ ms at 6× CPU); everything else, the whole page,
    // never while the page is opening
    var fullT = null;
    function redraw() { fullT = null; if (layer.closing) return; if (!opened) { fullT = setTimeout(redraw, 200); return; } var y = sc.scrollTop; draw(); sc.scrollTop = y; }
    layer.update = function (what) {
      if (sheet && sheet.render) sheet.render();
      if (layer.dimming) return;
      if (what && what.id) {
        var olds = content.querySelectorAll('[data-acc="' + String(what.id).replace(/["\\]/g, "") + '"]'), old=olds[0], a = Home.byId(what.id);
        if (statusEl) drawChips(statusEl);
        if (!old || !a) { if (/^(light|switch|lock|cover|fan|climate|media_player|vacuum|sensor|binary_sensor)\./.test(what.id) && !old && a && inCategory(a)) { if (!fullT) fullT = setTimeout(redraw, 0); } return; }
        Array.prototype.forEach.call(olds,function(old){var n = makeTile(a, old.getAttribute("data-two") === "1");
        n.style.width = old.style.width; n.style.cssFloat = old.style.cssFloat; n.style.marginBottom = old.style.marginBottom; n.style.marginRight = old.style.marginRight; n.style.clear = old.style.clear;
        old.parentNode.replaceChild(n, old);});
        if (opened) setTimeout(applyWash, 0);
        return;
      }
      if ((what == null || what === "all") && !fullT) fullT = setTimeout(redraw, 0);   // weather, events, music don't change this page
    };
  }

  /* ================= light / shade / fan page ================= */
  function levelPage(inner, layer, id) {
    var W = RW.W, H = RW.H, m = Math.min(W, H);
    var a = Home.byId(id), drag = null, dragHS = null, stripping = false;
    inner.classList.add("lp");
    var fill = RW.el("div", "lp-fill"); inner.appendChild(fill);
    var bulb = RW.el("div", "lp-bulb"); inner.appendChild(bulb);
    // the number layer (AccessoryDetail): digits 14% of m tall (semibold, cap 0.71 em), "%" 4.5% of m (regular), m × 0.02 apart on one
    // baseline at 53% of the height, the row centred then m × 0.025 to the left; black over white, white inside the fill
    function num(cls) {
      var F = m * 0.14 / 0.71, P = m * 0.045 / 0.71, light = cls === "light", e = RW.el("div", "lp-n " + cls);
      e.style.cssText = "position:absolute;width:100%;text-align:center;white-space:nowrap;pointer-events:none;line-height:" + px(F) + ";height:" + px(F) + ";top:" + px(H * 0.53 - 0.878 * F) + ";left:" + px(-m * 0.025);
      e.innerHTML = '<span class="num" style="font-size:' + px(F) + ';font-weight:600;color:' + (light ? "#fff" : "#000") + '"></span><span style="font-size:' + px(P) + ';font-weight:400;margin-left:' + px(m * 0.02) + ';color:' + (light ? "rgba(245,245,245,.9)" : "#B8B8B8") + '">%</span>';
      return e;
    }
    var dark = num("dark"), clip = RW.el("div", "lp-clip"), lightN = num("light"), clipIn = RW.el("div", "lp-clip-in");
    clipIn.style.height = px(H); clipIn.appendChild(lightN); clip.appendChild(clipIn);
    inner.appendChild(dark); inner.appendChild(clip);
    var b = RW.topBar(null, "white", function () { layer.close(); }); inner.appendChild(b);
    var title = RW.el("div", "lp-title ell"); var bm = Math.min(W, H, 1024); title.style.fontSize = px(bm * 0.03 / 0.705); title.style.top = px(bm * 0.06); title.style.height = px(bm * 0.09); title.style.lineHeight = px(bm * 0.09); b.appendChild(title);
    var colorBtn = null, panel = null;
    // the fill (AccessoryDetail lightFill): a colour light in its own colour, the one being dragged first, hsb(h, 0.35 + 0.65 s, 1)
    // when its saturation is 12 or more; otherwise the light's yellow, the fan's blue, the shade's or speaker's lilac
    function color() {
      var hs = dragHS || a.hs;
      if (a.kind === "light" && a.supportsColor && hs && hs[1] >= 12) return "hsl(" + Math.round(hs[0]) + ",100%," + (100 - Math.min(1, 0.35 + hs[1] / 100 * 0.65) * 50).toFixed(1) + "%)";
      return a.kind === "light" ? "rgb(255,230,46)" : a.kind === "fan" ? "rgb(140,204,255)" : "rgb(191,184,242)";
    }
    function draw() {
      a = Home.byId(id) || a;
      var lv = drag != null ? drag : (a.level != null ? a.level : (a.isOn ? 100 : 0));
      fill.style.height = lv + "%"; fill.style.background = color();
      clip.style.height = lv + "%";
      var n = Math.round(lv); dark.firstChild.textContent = n; lightN.firstChild.textContent = n;
      bulb.innerHTML = icon(a.kind === "light" ? "lightbulb.fill" : RW.symbol(a), RW.n(m * 0.118 * 1.3));
      RW.box(bulb, W / 2 - m * 0.118 * 0.65, H * 0.26 - m * 0.118 * 0.65, m * 0.118 * 1.3, m * 0.118 * 1.3);
      title.textContent = a.name;
      // more than native on purpose (the owner's 75-year-old test, 2026-11-06): plain words and one button that switches it.
      // Keep it: buyers who can't guess "drag the fill" need it.
      if (onBtn) { onBtn.textContent = a.isOn ? window.RW.tr("Turn Off") : window.RW.tr("Turn On"); RW.toggleClass(onBtn, "on", !!a.isOn); }
      if (hint) hint.textContent = a.isOn ? window.RW.tr("Drag up or down to change the brightness.") : window.RW.tr("Off. Tap Turn On, or drag up.");
    }
    var onBtn = null, hint = null;
    if (a && (a.kind === "light" || a.kind === "fan")) {
      onBtn = RW.el("div", "lp-onoff"); var ob = m * 0.07;
      onBtn.style.cssText = "position:absolute;left:50%;bottom:" + px(m * 0.05) + ";height:" + px(ob) + ";line-height:" + px(ob) + ";min-width:" + px(m * 0.26) + ";margin-left:" + px(-m * 0.13) + ";border-radius:" + px(ob / 2) + ";font-size:" + px(Math.max(m * 0.03, 26)) + ";z-index:3";
      onBtn.addEventListener("click", function (e) { e.stopPropagation(); Home.toggle(Home.byId(id) || a); setTimeout(draw, 60); });
      inner.appendChild(onBtn);
      hint = RW.el("div", "lp-hint"); hint.style.cssText = "position:absolute;left:0;right:0;text-align:center;pointer-events:none;bottom:" + px(m * 0.05 + ob + m * 0.025) + ";font-size:" + px(Math.max(m * 0.024, 22)) + ";z-index:3";
      inner.appendChild(hint);
    }
    draw();
    if (a && a.kind === "light" && (a.supportsColor || a.ctRange)) {
      var d = m * 0.12;
      colorBtn = RW.glassCircle("paintpalette.fill", d, true, function () { toggleColor(); }, "colors");
      colorBtn.style.right = px(m * 0.05); colorBtn.style.bottom = px(m * 0.04); colorBtn.style.position = "absolute";
      inner.appendChild(colorBtn);
    }
    /* The colour panel sits above Turn Off and the colour button, never on them, and the brightness hint steps aside while it's
       open (the owner's iPad, 2026-11-07: the panel covered the hint and half of Turn Off). Dots at least 44 real pixels; on a narrow
       screen the panel centres and the dots wrap. */
    function toggleColor() {
      if (panel) { panel.parentNode.removeChild(panel); panel = null; colorBtn.innerHTML = icon("paintpalette.fill", RW.n(m * 0.12 * 0.42)); if (hint) hint.style.display = ""; return; }
      colorBtn.innerHTML = icon("xmark", RW.n(m * 0.12 * 0.42));
      if (hint) hint.style.display = "none";
      var pad = m * 0.035, dot = Math.max(44 / RW.S, Math.min(56, m * 0.055)), gap = dot * 0.3, sh = Math.max(m * 0.035, 30 / RW.S), sg = Math.max(22, dot * 0.45);
      // between the number's line (its box ends at 0.53 H + 0.024 m) and the colour button: tighter spacing when that's short
      var strips = (a.supportsColor ? 1 : 0) + (a.ctRange ? 1 : 0), room = H - (m * 0.04 + m * 0.12 + m * 0.025) - (H * 0.53 + m * 0.024) - 8;
      if (2 * pad + (a.supportsColor ? dot + gap * 0.6 : 0) + strips * (sg + sh) > room) { pad = m * 0.022; sg = 16; }
      var rowW = 7 * dot + 6 * gap, sw = Math.max(m * 0.42, rowW), right = m * 0.05 + m * 0.12 + m * 0.025, edge = m * 0.05;
      var fits = W - right - (sw + 2 * pad) >= edge, left;
      if (!fits) { sw = Math.min(sw, W - 2 * edge - 2 * pad); left = (W - sw - 2 * pad) / 2; }
      panel = RW.el("div", "lp-panel");
      if (fits) panel.style.right = px(right); else panel.style.left = px(left);
      panel.style.bottom = px(m * 0.04 + m * 0.12 + m * 0.025);   // above the colour button, which sits higher than Turn Off
      panel.style.padding = px(pad); panel.style.borderRadius = px(m * 0.045); panel.style.width = px(sw);
      var html = "";
      if (a.supportsColor) {
        var presets = [[2700, 32, 38], [3000, 36, 28], [4000, 40, 12], [5000, 45, 5], [6500, 215, 8], [null, 34, 58], [null, 208, 30]];
        html += '<div class="lp-sw" style="margin-right:' + px(-gap) + '">' + presets.map(function (p, i) { var c = p[0] ? kelvinColor(p[0]) : "hsl(" + p[1] + ",100%," + (100 - p[2] / 2) + "%)"; return '<i data-preset="' + i + '" role="button" aria-label="' + (p[0] ? p[0] + " K white" : window.RW.tr("Colour ") + (i - 4)) + '" style="background:' + c + ';width:' + px(dot) + ';height:' + px(dot) + ';margin:0 ' + px(gap) + ' ' + px(gap * 0.6) + ' 0"></i>'; }).join("") + '</div>';
        html += '<div class="lp-strip hue" data-strip="hue" style="width:' + px(sw) + ';height:' + px(sh) + ';margin-top:' + px(sg) + '"><b></b></div>';
      }
      if (a.ctRange) html += '<div class="lp-strip ct" data-strip="ct" style="width:' + px(sw) + ';height:' + px(sh) + ';margin-top:' + px(sg) + '"><b></b></div>';
      panel.innerHTML = html;
      inner.appendChild(panel);
      thumbs();
      panel.addEventListener("click", function (e) {
        var p = e.target.closest && e.target.closest("[data-preset]"); if (!p) return; e.stopPropagation();
        var pr = [[2700, 32, 38], [3000, 36, 28], [4000, 40, 12], [5000, 45, 5], [6500, 215, 8], [null, 34, 58], [null, 208, 30]][+p.getAttribute("data-preset")];
        if (pr[0] && a.ctRange) { dragHS = null; Home.setColorTemp(a, pr[0]); } else { dragHS = [pr[1], pr[2]]; Home.setHS(a, pr[1], pr[2]); }
        draw();
      });
    }
    /** The strips' thumbs at the light's own hue and white, except during a drag or while Home Assistant settles. */
    function thumbs() {
      if (!panel || stripping || Home.holding(id)) return;
      var hb = panel.querySelector('[data-strip="hue"] b'), cb = panel.querySelector('[data-strip="ct"] b');
      if (hb && a.hs) hb.style.left = (RW.clamp(a.hs[0] / 360, 0, 1) * 100) + "%";
      if (cb && a.ctRange && a.colorTemp) cb.style.left = (RW.clamp((a.colorTemp - a.ctRange[0]) / (a.ctRange[1] - a.ctRange[0]), 0, 1) * 100) + "%";
    }
    layer.down = function (p, target) {
      var e = edgeClose(layer)(p); if (e && p.x < 36) return e;
      if (target && target.closest && (target.closest(".gcircle") || target.closest(".lp-onoff"))) return null;   // buttons take their own taps
      var strip = target && target.closest && target.closest("[data-strip]");
      if (strip) {
        var r = strip.getBoundingClientRect(), last = 0;
        var hue = strip.getAttribute("data-strip") === "hue";
        // while the finger is down the drag wins: previews at most every 250 ms (a real bulb fades on each), and on lifting the
        // final value is always sent and shown until Home Assistant reports it (Home.hold)
        var xAt = function (q) { return RW.clamp((q.x * RW.S - r.left) / r.width, 0, 1); };
        var send = function (x, commit) { if (hue) Home.setHS(a, x * 360, 100, commit); else Home.setColorTemp(a, a.ctRange[0] + x * (a.ctRange[1] - a.ctRange[0]), commit); };
        var f = function (q) { var x = xAt(q); strip.querySelector("b").style.left = (x * 100) + "%"; dragHS = hue ? [x * 360, 100] : null; stripping = true; draw(); if (Date.now() - last > 250) { last = Date.now(); send(x, false); } };
        var done = function (q) { var x = xAt(q); strip.querySelector("b").style.left = (x * 100) + "%"; dragHS = hue ? [x * 360, 100] : null; stripping = false; send(x, true); draw(); };
        f(p); return { claimed: true, move: f, up: done, cancel: function () { stripping = false; dragHS = null; draw(); } };
      }
      if (target && target.closest && target.closest(".lp-panel")) return null;
      var set = function (q) { drag = RW.clamp((1 - q.y / H) * 100, 0, 100); draw(); var now = Date.now(); if (now - (layer.sent || 0) > 250) { layer.sent = now; Home.setLevel(a, drag, false); } };
      set(p);
      return { claimed: true, move: set, up: function () { if (drag != null) { Home.setLevel(a, drag, true); drag = null; } draw(); }, cancel: function () { drag = null; draw(); } };
    };
    // the light's own colour takes over again once Home Assistant reports what was asked for (Home.hold); a drag in progress, and
    // the moments after it while the bulb settles, keep their own. Another light changing elsewhere changes nothing here.
    layer.update = function () { if (drag == null) { if (!stripping && !Home.holding(id)) dragHS = null; draw(); thumbs(); } };
  }
  // screenshots: ?detail=<light>&colors=1 opens the colour panel on the light's page
  RW.harnessHooks = RW.harnessHooks || [];
  RW.harnessHooks.push({ when: function (p) { return !!p.colors; }, run: function () { setTimeout(function () { var b = document.querySelector('.lp #colors'); if (b) b.click(); }, 900); } });
  function kelvinColor(k) { if (k >= 6000) return "rgb(214,232,255)"; var t = k / 100, r = 255, g = 99.47 * Math.log(t) - 161.12, b = t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04; function c(v) { return Math.round(Math.min(255, Math.max(0, v)) * 0.5 + 127.5); } return "rgb(" + c(r) + "," + c(g) + "," + c(b) + ")"; }

  /* ================= thermostat ================= */
  function thermostatPage(inner, layer, id) {
    var W = RW.W, H = RW.H, m = Math.min(W, H), top = (H - m) / 2, cx = W / 2;
    var bg = RW.el("div", "tp-bg"); inner.appendChild(bg);
    var lab = RW.el("div", "tp-lab"), val = RW.el("div", "tp-val num"), read = RW.el("div", "tp-read");
    inner.appendChild(lab); inner.appendChild(val); inner.appendChild(read);
    function chev(sym, dx, d) { var e = RW.el("div", "tp-chev", icon(sym, RW.n(m * 0.06 * 1.2))); RW.box(e, cx + dx - m * 0.065, top + m * 0.49 - m * 0.065, m * 0.13, m * 0.13); e.addEventListener("click", function (ev) { ev.stopPropagation(); var t = Home.byId(id); if (t) Home.setTarget(t, (t.target || 70) + d * (t.step || 1)); }); inner.appendChild(e); }
    chev("chevron.down", -m * 0.35, -1); chev("chevron.up", m * 0.35, 1);
    var t0 = Home.byId(id);
    inner.appendChild(RW.topBar(t0 ? t0.name : window.RW.tr("Thermostat"), false, function () { layer.close(); }));
    var mode = RW.glassCircle("thermometer.medium", m * 0.12, false, function () { var t = Home.byId(id); if (t) Home.toggle(t); });
    mode.style.position = "absolute"; mode.style.right = px(m * 0.05); mode.style.bottom = px(m * 0.04); inner.appendChild(mode);
    function draw() {
      var t = Home.byId(id); if (!t) return;
      var cooling = (t.target || 20) < (t.temperature || 20), off = !t.isOn;
      bg.style.background = off ? "rgb(77,77,77)" : cooling ? "rgb(13,133,219)" : "rgb(237,115,36)";
      lab.textContent = off ? window.RW.tr("Off") : cooling ? window.RW.tr("Cooling to") : window.RW.tr("Heating to"); lab.style.fontSize = px(m * 0.0425);
      RW.box(lab, 0, top + m * 0.31 - m * 0.03, W, m * 0.06);
      val.textContent = Math.round(t.target != null ? t.target : 70); val.style.fontSize = px(m * 0.312);
      RW.box(val, 0, top + m * 0.49 - m * 0.2, W, m * 0.4); val.style.lineHeight = px(m * 0.4);
      read.innerHTML = icon("thermometer.medium", RW.n(m * 0.05)) + " " + (t.temperature != null ? Math.round(t.temperature) + "°" : "--") + (t.humidity != null ? '<span style="margin-left:' + px(m * 0.03) + '">' + icon("humidity.fill", RW.n(m * 0.05)) + " " + t.humidity + "%</span>" : "");
      read.style.fontSize = px(m * 0.04); RW.box(read, 0, top + m * 0.67 - m * 0.03, W, m * 0.06);
    }
    draw();
    layer.update = draw; layer.down = edgeClose(layer);
  }

  /* ================= simple app pages ================= */
  /* ================= Weather app (WeatherScreen.swift WeatherDetail, up close; sky = WeatherFace.swift SkyBackground) ================= */
  // Home Assistant conditions as the WMO codes the native sky is keyed on
  var WX_CODE = { sunny: 0, "clear-night": 0, partlycloudy: 2, cloudy: 3, fog: 45, windy: 3, "windy-variant": 3, rainy: 61, pouring: 65, "snowy-rainy": 67, snowy: 71, hail: 96, lightning: 95, "lightning-rainy": 95, exceptional: 3 };
  function wxSkyPair(code, day) {
    if (!day) return [[8, 13, 41], [26, 36, 77]];
    if (code <= 1) return [[33, 107, 214], [122, 189, 245]];
    if (code === 2) return [[61, 122, 204], [158, 196, 232]];
    if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) return [[51, 64, 84], [107, 122, 143]];
    if (code >= 71 && code <= 77) return [[115, 138, 168], [201, 214, 230]];
    return [[92, 112, 138], [163, 179, 196]];
  }
  function wxMix(a, b, t) { return "rgb(" + Math.round(a[0] + (b[0] - a[0]) * t) + "," + Math.round(a[1] + (b[1] - a[1]) * t) + "," + Math.round(a[2] + (b[2] - a[2]) * t) + ")"; }
  /** A temperature's colour on the 10-day range bars (Apple's cold-blue to hot-red ramp), Fahrenheit inside. */
  var WX_TSTOPS = [[10, [64, 120, 214]], [32, [90, 200, 250]], [50, [52, 199, 89]], [68, [255, 214, 10]], [86, [255, 159, 10]], [105, [255, 69, 58]]];
  function wxTempColor(v) {
    if (v == null || isNaN(v)) return "rgba(255,255,255,.85)";
    if (!Home.unitF) v = v * 9 / 5 + 32;
    var s = WX_TSTOPS;
    if (v <= s[0][0]) return wxMix(s[0][1], s[0][1], 0);
    for (var i = 0; i < s.length - 1; i++) if (v <= s[i + 1][0]) return wxMix(s[i][1], s[i + 1][1], (v - s[i][0]) / (s[i + 1][0] - s[i][0]));
    return wxMix(s[s.length - 1][1], s[s.length - 1][1], 0);
  }
  function wxLayer(parent, css) {
    var e = RW.el("div"); e.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none";
    e.style.background = "-webkit-" + css.replace("linear-gradient(to bottom,", "linear-gradient(top,"); e.style.background = css; parent.appendChild(e); return e;
  }
  /** The face's sky: day (four stops, the sun's glow for codes 0–2, a warm horizon haze) or night (four stops, a low glow, 240 fixed
      stars for clear nights), then drifting cloud puffs (codes 2, 3, 45, 48, ≥ 51) and rain or snow. Classic mode: still sky only. */
  function weatherSky(el, W, H, code, day) {
    var c = wxSkyPair(code, day), anim = !RW.classic, i;
    if (day) {
      wxLayer(el, "linear-gradient(to bottom," + wxMix(c[0], [0, 0, 0], 0.12) + " 0%," + wxMix(c[0], c[0], 0) + " 35%," + wxMix(c[1], c[1], 0) + " 82%," + wxMix(c[1], [255, 255, 255], 0.25) + " 100%)");
      if (!RW.classic) {
        if (code <= 2) wxLayer(el, "radial-gradient(circle " + px(760) + " at " + px(0.84 * W) + " " + px(0.04 * H) + ",rgba(255,255,255,.42) 0%,rgba(255,242,209,.18) 50%,rgba(255,242,209,0) 100%)");
        wxLayer(el, "linear-gradient(to bottom,rgba(255,237,219,0) 60%,rgba(255,237,219,.14) 100%)");
      }
    } else {
      wxLayer(el, "linear-gradient(to bottom,#05081A 0%,#0F1A45 45%,#293D7A 85%,#455494 100%)");
      if (!RW.classic) wxLayer(el, "radial-gradient(circle " + px(900) + " at " + px(0.5 * W) + " " + px(1.15 * H) + ",rgba(89,102,179,.35) 0%,rgba(89,102,179,0) 100%)");
      if (code <= 1) {
        // the fixed star field: a 64-bit LCG (16-bit limbs), four draws per star, as SkyBackground
        var s = [0x7C15, 0x7F4A, 0x79B9, 0x9E37], A = [0x7F2D, 0x4C95, 0xF42D, 0x5851], C = [0x814F, 0xF767, 0x7B7E, 0x1405];
        var rnd = function () {
          var r = [0, 0, 0, 0], a, b, carry, t;
          for (a = 0; a < 4; a++) { carry = 0; for (b = 0; a + b < 4; b++) { t = r[a + b] + s[a] * A[b] + carry; r[a + b] = t % 65536; carry = Math.floor(t / 65536); } }
          carry = 0; for (a = 0; a < 4; a++) { t = r[a] + C[a] + carry; r[a] = t % 65536; carry = Math.floor(t / 65536); }
          s = r; return ((s[3] * 65536 + s[2]) * 2097152 + Math.floor((s[1] * 65536 + s[0]) / 2048)) / 9007199254740992;
        };
        var cv = document.createElement("canvas"), sc = Math.min(2, window.devicePixelRatio || 1) * RW.S;
        cv.width = Math.round(W * sc); cv.height = Math.round(H * sc); cv.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none";
        var g = cv.getContext && cv.getContext("2d");
        if (g) {
          g.fillStyle = "#fff";
          for (i = 0; i < 240; i++) {
            var x = rnd() * W, yf = Math.pow(rnd(), 1.6), y = yf * H * 0.85, rr = 0.6 + rnd() * 1.4, al = (0.25 + rnd() * 0.55) * (1 - yf * 0.8);
            g.globalAlpha = al; g.beginPath(); g.arc((x + rr) * sc, (y + rr) * sc, rr * sc, 0, Math.PI * 2); g.fill();
          }
          el.appendChild(cv);
        }
      }
    }
    var css = "", now = Date.now() / 1000 - 978307200;
    if ([2, 3, 45, 48].indexOf(code) >= 0 || code >= 51) {
      // 16 puffs: a white ellipse 2r × r blurred by 38·r/140, drifting right and wrapping from 1.15 W back to −0.15 W
      var clouds = RW.el("div"); clouds.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;overflow:hidden;pointer-events:none;opacity:0";
      var a0 = day ? 0.55 : 0.10;
      for (i = 0; i < 16; i++) {
        var r = 110 + 60 * Math.abs(Math.sin(i)), pad = 38 * r / 140 * 1.4, v = (0.2 + 0.03 * i) / 26, period = 1.3 / v;
        var phase = ((i * 0.17 + now / 26 * (0.2 + 0.03 * i)) % 1.3), yc = (0.08 + 0.34 * Math.abs(Math.sin(i * 2.4))) * H;
        var p = RW.el("i"); p.style.cssText = "position:absolute;display:block;pointer-events:none;width:" + px(2 * r + 2 * pad) + ";height:" + px(r + 2 * pad) + ";top:" + px(yc - r / 2 - pad) +
          ";background:-webkit-radial-gradient(center,ellipse closest-side,rgba(255,255,255," + (a0 * 0.85).toFixed(3) + ") 20%,rgba(255,255,255," + (a0 * 0.4).toFixed(3) + ") 60%,rgba(255,255,255,0) 100%);background:radial-gradient(ellipse closest-side,rgba(255,255,255," + (a0 * 0.85).toFixed(3) + ") 20%,rgba(255,255,255," + (a0 * 0.4).toFixed(3) + ") 60%,rgba(255,255,255,0) 100%)";
        if (anim) { p.style.left = px(-0.15 * W - r - pad); p.className = "wxdrift"; p.style.webkitAnimationDuration = p.style.animationDuration = period.toFixed(1) + "s"; p.style.webkitAnimationDelay = p.style.animationDelay = (-phase / 1.3 * period).toFixed(1) + "s"; }
        else p.style.left = px((phase - 0.15) * W - r - pad);
        clouds.appendChild(p);
      }
      el.appendChild(clouds);
      // absent in the opening frame, then a 0.4 s ease-out fade after 300 ms (the native face's first-open cost)
      setTimeout(function () { RW.tween(0.4, "out", function (q) { clouds.style.opacity = q; }); }, 300);
      css += "@-webkit-keyframes wxdrift{from{-webkit-transform:translate3d(0,0,0)}to{-webkit-transform:translate3d(" + px(1.3 * W) + ",0,0)}}@keyframes wxdrift{from{transform:translate3d(0,0,0)}to{transform:translate3d(" + px(1.3 * W) + ",0,0)}}" +
        ".wxdrift{-webkit-animation:wxdrift 60s linear infinite;animation:wxdrift 60s linear infinite}";
    }
    var rain = (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95, snow = (code >= 71 && code <= 77) || code === 85 || code === 86;
    if ((rain || snow) && anim) {
      // 140 drops (a 1.6-wide streak 20 tall, white 28%) or flakes (6 pt dots, white 75%) falling 1.05 H and wrapping
      var pr = RW.el("div"); pr.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;overflow:hidden;pointer-events:none";
      for (i = 0; i < 140; i++) {
        var sp = snow ? 0.06 + 0.02 * Math.sin(i) : 0.8 + 0.3 * Math.sin(i), per = 1.05 / sp, ph = (i * 0.077 + now * sp) % 1.05;
        var d = RW.el("i"); d.className = "wxfall";
        d.style.cssText = "position:absolute;display:block;pointer-events:none;left:" + px(((i * 0.137) % 1) * W) + ";top:0;" +
          (snow ? "width:" + px(6) + ";height:" + px(6) + ";border-radius:50%;background:rgba(255,255,255,.75)" : "width:" + px(1.6) + ";height:" + px(20) + ";background:rgba(255,255,255,.28);-webkit-transform-origin:0 0;transform-origin:0 0");
        d.style.webkitAnimationDuration = d.style.animationDuration = per.toFixed(2) + "s"; d.style.webkitAnimationDelay = d.style.animationDelay = (-ph / 1.05 * per).toFixed(2) + "s";
        pr.appendChild(d);
      }
      el.appendChild(pr);
      var skew = snow ? "" : " skewX(5.7deg)";
      css += "@-webkit-keyframes wxfall{from{-webkit-transform:translate3d(0,0,0)" + skew + "}to{-webkit-transform:translate3d(0," + px(1.05 * H) + ",0)" + skew + "}}@keyframes wxfall{from{transform:translate3d(0,0,0)" + skew + "}to{transform:translate3d(0," + px(1.05 * H) + ",0)" + skew + "}}" +
        ".wxfall{-webkit-animation:wxfall 1s linear infinite;animation:wxfall 1s linear infinite}";
    }
    if (css) { var st = document.createElement("style"); st.textContent = css; el.appendChild(st); }
  }

  function weatherPage(inner, layer, faceMode, preview) {
    faceMode = faceMode === true;   // openScreen passes its options object here: only the face mount says true
    var W = RW.W, H = RW.H, up = RW.portrait, M = Math.min(48,W*.048), mb = up ? Math.min(W, 1024) : 1024, inset = mb * 0.06, btn = mb * 0.09, tsz = mb * 0.03 / 0.705;
    var CYAN = "#64D2FF", metric = 0, fc = { hourly: null, daily: null };
    inner.style.background = "#3389F5";
    var sky = RW.el("div"); sky.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;overflow:hidden"; inner.appendChild(sky);
    var body = RW.el("div", "wp-body rw-scroll"); body.style.color = "#fff"; inner.appendChild(body);
    var bar = RW.topBar(null, false, function () { layer.close(); }); if(!faceMode)inner.appendChild(bar);
    if(faceMode){body.classList.add("hv-face-scroll","hv-wx-face");body.setAttribute("data-hv-face-scroll","");}
    // the list button, in the bar's trailing slot (14 left of the clock): scrolls to the detail tiles
    var list = RW.glassCircle("list.bullet", btn, false, function () {
      var tgt = body.querySelector("[data-details]"); if (!tgt) return;
      var y0 = body.scrollTop, y1 = Math.min(tgt.offsetTop - inset - btn - 18, body.scrollHeight - body.clientHeight) ;
      RW.tween(0.5, "inout", function (q) { body.scrollTop = y0 + (y1 - y0) * q; });
    }, "wx-list");
    function placeList() { var cw = RW.tw(RW.clock(new Date()), tsz, 600); list.style.position = "absolute"; list.style.top = px(inset); list.style.left = px(W - mb * 0.09 - cw - 8 - 14 - btn); }   // the clock's own 8 of padding, then the bar's 14
    placeList(); bar.appendChild(list);
    function deg(v) { return v == null || isNaN(v) ? "--" : Math.round(v) + "°"; }
    function inl(sym, size) { return '<span style="display:inline-block;vertical-align:middle;line-height:0">' + icon(sym, RW.n(size)) + '</span>'; }
    function attrs() { var id = Home.weatherEntity(); return { id: id, a: id && Home.states[id] ? Home.states[id].attributes || {} : {} }; }
    function shortTime(v) { return v ? RW.shortTime(RW.date(v)) : "—"; }
    function fit(text, size, weight, width, floor) { var w = RW.tw(text, size, weight); return w > width ? Math.max(size * floor, size * width / w) : size; }
    var drawnCode = null, forecastId=null, loadedId=null, loadedAt=0;
    function draw() {
      var w = Home.weather, at = attrs();
      if(forecastId!==at.id){fc={hourly:null,daily:null};forecastId=at.id;}
      if(!preview&&at.id&&(loadedId!==at.id||Date.now()-loadedAt>15*60000))load();
      if (!w || w.temp == null) {
        body.innerHTML = '<div style="position:absolute;left:0;top:0;width:100%;height:100%;display:-webkit-box;display:flex;-webkit-box-align:center;align-items:center;-webkit-box-pack:center;justify-content:center;font-size:' + px(34) + ';font-weight:600">' + window.RW.tr("Weather Unavailable") + '</div>';
        if (drawnCode !== "none") { sky.innerHTML = ""; weatherSky(sky, W, H, 2, true); drawnCode = "none"; }
        return;
      }
      var code = WX_CODE[w.cond] != null ? WX_CODE[w.cond] : 3, day = w.isDay !== false;
      if (drawnCode !== code + "|" + day) { sky.innerHTML = ""; weatherSky(sky, W, H, code, day); drawnCode = code + "|" + day; }
      var y = body.scrollTop, h = "";
      // hero: city medium 60 (to 0.6), the temperature thin, condition medium 44, "H:x°  L:y°" medium 40, 6 apart, white with a soft shadow
      var heroH = faceMode ? H*.62 : up ? H * 0.8 : H, tS = Math.min(heroH * 0.275, W * 0.3), cityS = fit(w.place || "", 60, 500, W - 2 * M, 0.6);
      // white type over a bright sky stays legible: a soft shadow on the type and a faint darkening behind the block
      var hero = '<div style="text-align:center;padding:0 ' + px(M) + ';text-shadow:0 ' + px(1) + ' ' + px(3) + ' rgba(0,0,0,.16),0 0 ' + px(16) + ' rgba(0,0,0,.24);line-height:1.19;background:-webkit-radial-gradient(center,ellipse closest-side,rgba(0,30,80,.42),rgba(0,30,80,.24) 55%,rgba(0,30,80,0));background:radial-gradient(ellipse closest-side,rgba(0,30,80,.42),rgba(0,30,80,.24) 55%,rgba(0,30,80,0))">' +
        '<div class="ell" style="font-size:' + px(cityS) + ';font-weight:500">' + RW.esc(w.place || "") + '</div>' +
        '<div class="num" style="font-size:' + px(tS) + ';font-weight:100;text-shadow:0 0 ' + px(3) + ' rgba(0,25,70,.3),0 0 ' + px(24) + ' rgba(0,25,70,.35);margin-top:' + px(6) + ';padding-left:' + px(40) + ';white-space:nowrap">' + deg(w.temp) + '</div>' +
        '<div style="font-size:' + px(44) + ';font-weight:500;margin-top:' + px(6) + '">' + RW.esc(RW.condName(w.cond)) + '</div>' +
        (w.high != null ? '<div style="font-size:' + px(40) + ';font-weight:500;margin-top:' + px(6) + '">H:' + deg(w.high) + '&nbsp;&nbsp;L:' + deg(w.low) + '</div>' : "") + '</div>';
      var heroBlock = (60 + tS + 44 + (w.high != null ? 40 : 0)) * 1.19 + 6 * (w.high != null ? 3 : 2);
      // Conditions: one dark card (corner 38, black 18%, padding 28): title + metric, the three-way switch, the hourly strip
      var unit = at.a.temperature_unit || (Home.ha&&Home.ha.fake ? "°F" : "°"), hrs = (fc.hourly || []).length ? fc.hourly : null;
      var sub = RW.esc(metric === 0 ? window.RW.tr("Temperature (") + unit + ")" : metric === 1 ? window.RW.tr("Chance of Rain") : window.RW.tr("Wind"));
      var segWidth=Math.min(68,W*.115);var seg = ["cloud.fill", "drop.fill", "wind"].map(function (s, i) { return '<span data-metric="' + i + '" style="display:inline-block;vertical-align:top;width:' + px(segWidth) + ';height:' + px(56) + ';line-height:' + px(56) + ';text-align:center;border-radius:' + px(28) + ';margin-left:' + px(i ? 2 : 0) + ';background:' + (metric === i ? "rgba(255,255,255,.25)" : "transparent") + '">' + inl(s, 26) + '</span>'; }).join("");
      // "Now" is the current reading (the headline's temperature and sky), then the forecast's hours from the next one on
      var thisHour = new Date(); thisHour.setMinutes(0, 0, 0);
      var ahead = (hrs || w.hours || []).filter(function (x) { var t = x.datetime ? RW.date(x.datetime) : x.time; return t && t.getTime() > thisHour.getTime(); });
      var nowRow = { now: true, temperature: w.temp, condition: w.cond, day: w.isDay !== false, precipitation_probability: null, time: new Date() };
      var hours = [nowRow].concat(ahead).slice(0, 16).map(function (x, i) {
        var t = x.datetime ? RW.date(x.datetime) : x.time, cond = x.condition || x.cond, dd = x.day != null ? x.day : (t.getHours() >= 7 && t.getHours() < 18);
        var val = metric === 0 ? deg(x.temperature != null ? x.temperature : x.temp) : metric === 1 ? (x.precipitation_probability != null ? Math.round(x.precipitation_probability) + "%" : "—") : (x.wind_speed != null ? String(Math.round(x.wind_speed)) : i===0&&at.a.wind_speed!=null?String(Math.round(at.a.wind_speed)):"—");
        var lab = i ? (RW.use24Hour() ? RW.hourLabel(t) : (t.getHours() % 12 || 12) + " " + (t.getHours() < 12 ? "AM" : "PM")) : window.RW.tr("Now");
        return '<span class="hv-wx-hcol" style="display:inline-block;vertical-align:top;min-width:' + px(72) + ';margin-right:' + px(22) + ';text-align:center"><div style="font-size:' + px(26) + ';font-weight:600;white-space:nowrap;line-height:1.19">' + lab + '</div>' +
          '<div style="height:' + px(46) + ';margin:' + px(12) + ' 0;line-height:' + px(46) + '">' + RW.weatherIcon(cond, dd, RW.n(38)) + '</div><div style="font-size:' + px(30) + ';font-weight:600;line-height:1.19">' + val + '</div></span>';
      }).join("");
      var cardW = W - 2 * M;
      var cond = '<div class="hv-wx-card" style="width:' + px(cardW) + ';box-sizing:border-box;padding:' + px(28) + ';border-radius:' + px(38) + ';overflow:hidden">' +
        '<div style="position:relative;height:' + px(64) + '"><div style="position:absolute;left:0;top:0"><div style="font-size:' + px(34) + window.RW.tr(';font-weight:600;line-height:1.19">Conditions</div><div style="font-size:') + px(26) + ';color:' + CYAN + ';margin-top:' + px(1) + ';line-height:1.19">' + sub + '</div></div>' +
        '<div style="position:absolute;right:0;top:' + px(4) + ';padding:' + px(4) + ';border-radius:' + px(32) + ';background:rgba(255,255,255,.12);box-shadow:inset 0 1px 0 rgba(255,255,255,.3);white-space:nowrap">' + seg + '</div></div>' +
        '<div data-strip="1" class="rw-scroll" style="margin:' + px(14) + ' ' + px(-28) + ' 0;padding:0 ' + px(28) + ';overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch;white-space:nowrap;-webkit-mask-image:-webkit-linear-gradient(left,#000 94%,transparent);-webkit-mask-image:linear-gradient(to right,#000 94%,transparent);mask-image:linear-gradient(to right,#000 94%,transparent)">' + hours + '</div></div>';
      var condH = 28 + 64 + 14 + (26 + 30) * 1.19 + 12 * 2 + 46 + 28;
      // the detail tiles: 4 across sideways, 2 upright, 14 apart; label semibold 18 at 75% with its glyph, value medium 32 (to 0.7)
      var sun = Home.states && Home.states["sun.sun"] ? Home.states["sun.sun"].attributes || {} : {};
      var uv = at.a.uv_index, aqiId = Object.keys(Home.states || {}).filter(function (k) { var s = Home.states[k]; return k.indexOf("sensor.") === 0 && s.attributes && s.attributes.device_class === "aqi"; })[0];
      var aqi = aqiId ? Math.round(parseFloat(Home.states[aqiId].state)) : null, d0 = (fc.daily || [])[0];
      var items = [
        ["thermometer.medium", window.RW.tr("Feels Like"), deg(at.a.apparent_temperature)],
        ["sun.max.fill", window.RW.tr("UV Index"), uv == null ? "—" : Math.round(uv) + " " + (uv < 3 ? window.RW.tr("Low") : uv < 6 ? window.RW.tr("Moderate") : uv < 8 ? window.RW.tr("High") : window.RW.tr("Very High"))],
        ["humidity.fill", window.RW.tr("Humidity"), w.humidity != null ? Math.round(w.humidity) + "%" : "—"],
        ["wind", window.RW.tr("Wind"), at.a.wind_speed != null ? Math.round(at.a.wind_speed) + " " + (at.a.wind_speed_unit || "km/h") : "—",
          at.a.wind_bearing != null ? '<span style="display:inline-block;vertical-align:' + px(-3) + ';margin-left:' + px(7) + ';-webkit-transform:rotate(' + ((+at.a.wind_bearing + 180) % 360) + 'deg);transform:rotate(' + ((+at.a.wind_bearing + 180) % 360) + 'deg)">' + icon("location.north.fill", RW.n(24)) + '</span>' : ""],
        ["gauge.medium", RW.tr("Pressure"), at.a.pressure!=null?Math.round(at.a.pressure)+" "+(at.a.pressure_unit||""):"—"],
        ["eye.fill", RW.tr("Visibility"), at.a.visibility!=null?at.a.visibility+" "+(at.a.visibility_unit||""):"—"],
        ["sunrise.fill", RW.tr("Sunrise"), shortTime(sun.next_rising)],
        ["sunset.fill", window.RW.tr("Sunset"), shortTime(sun.next_setting)],
        ["cloud.rain.fill", window.RW.tr("Rain Today"), (d0 && d0.precipitation_probability != null ? Math.round(d0.precipitation_probability)+"%" : "—")],
        ["aqi.medium", window.RW.tr("Air Quality"), aqi == null || isNaN(aqi) ? "—" : aqi + " " + (aqi <= 50 ? window.RW.tr("Good") : aqi <= 100 ? window.RW.tr("Moderate") : window.RW.tr("Poor"))]
      ];
      items = items.filter(function (it) { return it[2] !== "—" && !/^(--|NaN)/.test(it[2]); });   // a metric Home Assistant doesn't give is left out
      var cols = up ? 2 : 4, tw = (cardW - (cols - 1) * 14) / cols;
      var det = '<div data-details="1" style="width:' + px(cardW) + ';margin:' + px(18) + ' ' + px(M) + ' 0;overflow:hidden">' + items.map(function (it, i) {
        var vs = fit(it[2], 32, 500, tw - 36, 0.7);
        return '<div class="hv-wx-tile" style="float:left;width:' + px(tw) + ';min-height:' + px(120) + ';box-sizing:border-box;padding:' + px(18) + ';margin:0 ' + px(i % cols === cols - 1 ? 0 : 14) + ' ' + px(14) + ' 0;border-radius:' + px(28) + '">' +
          '<div class="ell" style="font-size:' + px(18) + ';font-weight:600;opacity:.75;line-height:1.19">' + inl(it[0], 18) + '&nbsp;' + it[1].toUpperCase() + '</div>' +
          '<div class="ell" style="font-size:' + px(vs) + ';font-weight:500;margin-top:' + px(8) + ';line-height:1.19">' + RW.esc(it[2]) + (it[3] || "") + '</div></div>';
      }).join("") + '</div>';
      // the 10-day forecast: rows 56 tall, 14 apart: day semibold 28 (96), glyph 30 (46), rain % semibold 24 cyan (62, shown from 20%),
      // low 28 at 65% (66), the range bar (track white 20%, span white 85%, at least 10), high semibold 28 (66)
      var days = (fc.daily || []).length ? fc.daily.map(function (x) { return { date: RW.date(x.datetime), high: x.temperature, low: x.templow != null ? x.templow : null, cond: x.condition, rain: x.precipitation_probability == null ? null : x.precipitation_probability }; }) : (w.days || []);
      days = days.slice(0, 10);
      var lows=days.filter(function(x){return x.low!=null&&isFinite(+x.low);}).map(function(x){return +x.low;}),highs=days.filter(function(x){return x.high!=null&&isFinite(+x.high);}).map(function(x){return +x.high;});
      var lo=lows.length?Math.min.apply(null,lows):0,hi=highs.length?Math.max.apply(null,highs):1;
      var ten=days.length?'<section class="hv-wx-daily" style="margin:'+px(18)+' '+px(M)+' '+px(M)+'"><div class="hv-wx-cardhead">'+RW.esc(window.RW.tr("Daily forecast").toUpperCase())+'</div>'+days.map(function(x,i){
        var valid=x.low!=null&&x.high!=null&&isFinite(+x.low)&&isFinite(+x.high),r=Math.max(1,hi-lo),l=valid?Math.max(0,(x.low-lo)/r*100):0,b=valid?Math.max(2,(x.high-x.low)/r*100):0;
        // Apple's range bar: the span runs cold-to-warm by the day's own temperatures, and today carries a dot at the live reading
        var grad=valid?'background:linear-gradient(90deg,'+wxTempColor(x.low)+','+wxTempColor(x.high)+')':'';
        var dot=i===0&&valid&&w.temp!=null&&!isNaN(w.temp)?'<b style="left:'+RW.clamp((w.temp-x.low)/Math.max(0.1,x.high-x.low)*100,0,100).toFixed(1)+'%"></b>':'';
        return '<div class="hv-wx-day"><strong>'+RW.esc(i?RW.DAYS[x.date.getDay()].slice(0,3):RW.tr("Today"))+'</strong><span class="hv-wx-dayicon">'+RW.weatherIcon(x.cond==="clear-night"?"sunny":x.cond,true,RW.n(30))+'</span><span class="hv-wx-rain">'+(x.rain!=null?Math.round(x.rain)+"%":"—")+'</span><span class="hv-wx-low">'+deg(x.low)+'</span><span class="hv-wx-range">'+(valid?'<i style="left:'+l+'%;width:'+Math.min(100-l,b)+'%;'+grad+'"></i>':'')+dot+'</span><span>'+deg(x.high)+'</span></div>';
      }).join("")+'</section>':"";
      h = '<div class="hv-wx-hero" style="padding-top:'+px(faceMode?Math.max(34,H*.075):Math.max(inset+btn,140))+'">'+hero+'</div><div class="hv-wx-conditions" style="margin:'+px(26)+' '+px(M)+' 0">'+cond+'</div>'+
        ten+
        '<div class="hv-wx-section" style="margin:'+px(24)+' '+px(M)+RW.tr(' 0">Weather details</div>')+det;
      var stripX = body.querySelector("[data-strip]"), sx = stripX ? stripX.scrollLeft : 0;
      body.innerHTML = h; body.scrollTop = y;
      var ns = body.querySelector("[data-strip]"); if (ns) ns.scrollLeft = sx;
      var segs = body.querySelectorAll("[data-metric]");
      for (var q = 0; q < segs.length; q++) segs[q].addEventListener("click", function (ev) { ev.stopPropagation(); metric = +this.getAttribute("data-metric"); draw(); });
    }
    // the forecasts with rain chances (Home.weather keeps temperatures only): asked for once when the page opens
    function load() {
      var id = attrs().id; if (!id || !Home.ha || !Home.ha.call) return;loadedId=id;loadedAt=Date.now();
      ["hourly", "daily"].forEach(function (t) {
        var p = Home.ha.call("weather", "get_forecasts", id, { type: t }, true);
        if (p && p.then) p.then(function (r) { var x = r && r.response && r.response[id] ? r.response[id].forecast : null; if (x && !layer.closing && forecastId===id) { fc[t] = x; draw(); } },function(){});
      });
    }
    draw();
    if (!faceMode && RW.params && RW.params.wxscroll) setTimeout(function () { body.scrollTop = +RW.params.wxscroll * RW.S; }, 1500);   // screenshots: ?screen=weather&wxscroll=<canvas pt>
    layer.update = function (what) { if (what === "all" || what === "weather" || (what && what.id && (what.id.indexOf("weather.") === 0 || what.id === "sun.sun"))) draw(); };
    layer.minute = function () { placeList(); };
    if(!faceMode)layer.down = edgeClose(layer);
  }
  RW.mountWeatherFace=function(root,layer,preview){weatherPage(root,layer,true,preview);};

  /* ================= Calendar app (CalendarScreen.swift: CalendarView, BigEventCard, EventEditor) ================= */
  var CAL_FIRST = RW.firstWeekday?RW.firstWeekday():0;   // weeks start on Sunday, as the US calendar the sample home uses
  var CAL_RED = "rgb(214,41,61)", CAL_BLUE = "rgb(0,122,255)", CAL_COLORS = ["#FF453A", "#0A84FF", "#30D158", "#FF9F0A", "#BF5AF2"];
  // Home Assistant calendar features: 1 create, 2 delete, 4 update (CalendarEntityFeature)
  function calList() {
    var st = Home.states || {}, hid = (Home.areas && Home.areas.hidden) || {};
    return Object.keys(st).filter(function (k) { return k.indexOf("calendar.") === 0 && !hid[k]; }).map(function (k, i) {
      var a = st[k].attributes || {};
      return { id: k, name: a.friendly_name || k.slice(9), color: CAL_COLORS[i % CAL_COLORS.length], sf: a.supported_features || 0 };
    });
  }
  function calPad(n) { return (n < 10 ? "0" : "") + n; }
  function calYMD(d) { return d.getFullYear() + "-" + calPad(d.getMonth() + 1) + "-" + calPad(d.getDate()); }
  function calHM(d) { return calPad(d.getHours()) + ":" + calPad(d.getMinutes()); }
  function calStamp(d) { return calYMD(d) + " " + calHM(d) + ":00"; }
  function calDay(d) { var x = new Date(d.getTime()); x.setHours(0, 0, 0, 0); return x; }
  function calSame(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
  /** The face's time line: "9–9:45AM", "11AM–1PM" (CalendarFace.range / suffix). */
  function calShort(d) { var h = d.getHours() % 12 || 12, m = d.getMinutes(); return RW.use24Hour() ? RW.clock(d) : m ? h + ":" + calPad(m) : String(h); }
  function calSuf(d) { return RW.use24Hour() ? "" : d.getHours() < 12 ? "AM" : "PM"; }
  function calRange(a, b) { return calShort(a) + (calSuf(a) !== calSuf(b) ? calSuf(a) : "") + "–" + calShort(b); }

  function calendarPage(inner, layer, options) {
    var W = RW.W, H = RW.H, up = RW.portrait, bm = Math.min(W, H, 1024), inset = bm * 0.06, btn = bm * 0.09, tsz = bm * 0.03 / 0.705;
    var chosen = options && typeof options.date==="number" ? new Date(options.date) : new Date();
    var selected = calDay(isNaN(chosen.getTime())?new Date():chosen), showMonth = false, weeks = {}, loading = {};
    inner.classList.add("light-page"); inner.style.background = "#fff";
    var view = RW.el("div"); view.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%"; inner.appendChild(view);
    // the bar: the round X in the button slot (the owner: an X on every app; it closes Calendar), the month as the title (a tap shows
    // the month grid, and there the year takes you back to the week), the clock
    var bar = RW.el("div", "topbar light"); bar.style.height = px(inset + btn); inner.appendChild(bar);
    var back = RW.glassCircle("xmark", btn, "white", function () { layer.close(); }, "close");
    RW.box(back, inset, inset); bar.appendChild(back);
    var ttl = RW.el("div"); ttl.id = "calendar-month"; ttl.style.cssText = "position:absolute;font-weight:500;color:var(--hv-text);white-space:nowrap";
    ttl.addEventListener("click", function (e) { e.stopPropagation(); showMonth = !showMonth; draw(); });
    ttl.style.left = px(inset + btn + btn * 0.22); ttl.style.top = px(inset); ttl.style.height = px(btn); ttl.style.lineHeight = px(btn); ttl.style.fontSize = px(tsz); bar.appendChild(ttl);
    var clk = RW.el("div", "tb-time num"); clk.setAttribute("data-clock", "1"); clk.textContent = RW.clock(new Date());
    clk.style.cssText += ";color:var(--hv-text);right:" + px(bm * 0.09) + ";top:" + px(inset) + ";height:" + px(btn) + ";line-height:" + px(btn) + ";font-size:" + px(tsz); bar.appendChild(clk);
    var plusG = H * 0.045, plus = RW.el("div", "", '<span style="position:absolute;left:50%;top:50%;width:' + px(plusG) + ';height:' + px(plusG) + ';margin:' + px(-plusG / 2) + ' 0 0 ' + px(-plusG / 2) + ';line-height:0">' + icon("plus", RW.n(plusG)) + '</span>'); plus.id = "cal-add";
    // a red "+" on regular glass tinted black 6%: the disc reads by its rim and soft shadow, not by a fill
    plus.style.cssText = "position:absolute;border-radius:50%;background:rgba(0,0,0,.06);box-shadow:0 " + px(4) + " " + px(14) + " rgba(0,0,0,.12),inset 0 " + px(1) + " 0 rgba(255,255,255,.9),inset 0 0 0 " + px(1) + " rgba(0,0,0,.05);color:" + CAL_RED;   // the glyph is centred by position, so the 2009 box model can't push it off the disc
    RW.box(plus, W - H * 0.16, H * 0.85, H * 0.08, H * 0.08); inner.appendChild(plus);
    plus.addEventListener("click", function (e) { e.stopPropagation(); var d = new Date(selected.getTime()), now = new Date(); d.setHours(calSame(d, now) ? Math.min(22, now.getHours() + 1) : 9, 0, 0, 0); editor(null, d); });
    var editorEl = null;

    function weekStart(d) { var x = calDay(d); x.setDate(x.getDate() - ((x.getDay() - CAL_FIRST + 7) % 7)); return x; }
    // the events of a week, asked of every calendar (get_events), cached per week; the faces keep using Home.events
    function load(ws, force) {
      var key = calYMD(ws); if ((weeks[key] && !force) || loading[key]) return;
      loading[key] = true;
      var end = new Date(ws.getTime() + 7 * 864e5), cals = calList(), all = [];
      Promise.all(cals.map(function (c) {
        return Home.ha.call("calendar", "get_events", c.id, { start_date_time: calStamp(ws), end_date_time: calStamp(end) }, true).then(function (r) {
          var ev = r && r.response && r.response[c.id] ? r.response[c.id].events || [] : [];
          ev.forEach(function (e) { all.push({ uid: e.uid, rid: e.recurrence_id, title: e.summary || window.RW.tr("Event"), start: RW.date(e.start), end: RW.date(e.end), allDay: !/T|:/.test(e.start), location: e.location, notes: e.description || "", cal: c.id, color: c.color }); });
        }, function () {});
      })).then(function () { all.sort(function (a, b) { return a.start - b.start; }); weeks[key] = all; loading[key] = false; if (!layer.closing) draw(); });
    }
    function eventsOn(d) {
      var w = weeks[calYMD(weekStart(d))]; if (!w) return null;
      var a = calDay(d).getTime(), b = a + 864e5;
      return w.filter(function (e) { return e.start.getTime() < b && e.end.getTime() > a || (e.allDay && calSame(e.start, d)); });
    }
    function dayCell(day, sz, weekend, other, tap) {
      var today = calSame(day, new Date()), sel = calSame(day, selected);
      var col = today ? "#fff" : (other || weekend) ? "rgb(158,158,158)" : "#000";
      return '<div data-day="' + day.getTime() + '"' + (tap ? ' data-close="1"' : "") + ' style="display:inline-block;vertical-align:top;width:' + (100 / 7) + '%;height:' + px(sz) + ';text-align:center">' +
        '<span style="display:inline-block;width:' + px(sz) + ';height:' + px(sz) + ';line-height:' + px(sz) + ';border-radius:50%;font-size:' + px(H * 0.046) + ';font-weight:' + (today ? 600 : 400) + ';color:' + col + ';background:' + (today ? CAL_RED : sel ? "rgb(230,230,230)" : "transparent") + '">' + day.getDate() + '</span></div>';
    }
    function letters() {
      var s = "";
      for (var i = 0; i < 7; i++) s += '<div style="display:inline-block;width:' + (100 / 7) + '%;text-align:center;font-size:' + px(H * 0.029) + ';font-weight:500;color:rgb(153,153,153)">' + RW.DAYS[(CAL_FIRST + i) % 7].charAt(0) + '</div>';
      return s;
    }
    function card(e, i) {
      var canceled = /^CANCELED/i.test(e.title), c = canceled ? "rgb(128,128,128)" : e.color;
      var tone = canceled ? "rgb(115,115,115)" : "color-mix(in srgb," + e.color + " 78%,#000)";
      var time = e.allDay ? window.RW.tr("All day") : calRange(e.start, e.end) + '<span style="font-size:' + px(H * 0.024) + '">' + calSuf(e.end) + '</span>';
      return '<div data-ev="' + i + '" style="position:relative;height:' + px(H * 0.145) + ';margin-top:' + px(i ? H * 0.02 : 0) + ';border-radius:' + px(H * 0.03) + ';overflow:hidden;color:' + e.color + ';color:' + tone + '">' +
        '<i style="position:absolute;left:0;top:0;width:100%;height:100%;background:' + c + ';opacity:.17"></i>' +
        '<i style="position:absolute;left:' + px(H * 0.025) + ';top:' + px(H * 0.03) + ';width:' + px(H * 0.01) + ';height:' + px(H * 0.085) + ';border-radius:' + px(H * 0.005) + ';background:' + (canceled ? "rgb(184,184,184)" : e.color) + '"></i>' +
        '<div style="position:absolute;left:' + px(H * 0.06) + ';right:' + px(H * 0.03) + ';top:' + px(H * 0.145 / 2 - (H * 0.042 + H * 0.032) * 1.19 / 2 - H * 0.002) + ';line-height:1.19">' +
        '<div class="ell" style="font-size:' + px(H * 0.042) + ';font-weight:500;' + (canceled ? "text-decoration:line-through;" : "") + '">' + RW.esc(e.title) + '</div>' +
        '<div class="ell" style="margin-top:' + px(H * 0.004) + ';opacity:.78;font-size:' + px(H * 0.032) + ';' + (canceled ? "text-decoration:line-through;" : "") + '"><span style="display:inline-block;vertical-align:middle;line-height:0;margin-right:' + px(H * 0.01) + '">' + icon("clock", RW.n(H * 0.028)) + '</span>' + time + '</div></div></div>';
    }
    var shown = [];
    // no calendar in Home Assistant at all: say so, and how to add one (not "No Events", which reads as a free day)
    function noCalendar() {
      return '<div style="text-align:center;padding:' + px(H * 0.07) + ' ' + px(H * 0.04) + ' 0"><div style="font-size:' + px(H * 0.04) + ';font-weight:600;color:var(--hv-text)">' + RW.esc(RW.noCalendar.title) + '</div>' +
        '<div style="font-size:' + px(H * 0.028) + ';line-height:1.3;color:var(--hv-secondary);margin-top:' + px(H * 0.012) + '">' + RW.esc(RW.noCalendar.hint) + '</div></div>';
    }
    function draw() {
      ttl.innerHTML = RW.esc(showMonth ? String(selected.getFullYear()) : RW.MONTHS[selected.getMonth()]) + '<span style="display:inline-block;vertical-align:middle;line-height:0;margin-left:' + px(tsz * 0.25) + ';color:' + CAL_RED + ';' + (showMonth ? "-webkit-transform:rotate(180deg);transform:rotate(180deg)" : "") + '">' + icon("chevron.down", RW.n(tsz * 0.6)) + '</span>';
      var canAdd = calList().some(function (c) { return c.sf & 1; });
      plus.style.display = canAdd ? "" : "none";
      var h = "";
      if (showMonth) {
        // the month: 7 columns, the weekday letters, then the days (weekends grey, today in red, the chosen day on grey); a tap picks it
        var first = new Date(selected.getFullYear(), selected.getMonth(), 1), pad = (first.getDay() - CAL_FIRST + 7) % 7, n = new Date(selected.getFullYear(), selected.getMonth() + 1, 0).getDate();
        h = '<div class="rw-scroll" style="position:absolute;left:0;right:0;top:' + px(H * 0.2) + ';bottom:0;overflow-y:auto;-webkit-overflow-scrolling:touch"><div style="padding:' + px(8) + ' ' + px(H * 0.043) + '">' +
          '<div style="height:' + px(H * 0.05) + ';line-height:' + px(H * 0.05) + '">' + letters() + '</div><div>';
        for (var p = 0; p < pad; p++) h += '<div style="display:inline-block;width:' + (100 / 7) + '%;height:' + px(H * 0.086) + ';margin-bottom:' + px(2) + '"></div>';
        for (var d = 1; d <= n; d++) { var day = new Date(selected.getFullYear(), selected.getMonth(), d), wd = day.getDay(); h += dayCell(day, H * 0.086, wd === 0 || wd === 6, false, true).replace('height:', 'margin-bottom:' + px(2) + ';height:'); }
        h += '</div></div></div>';
      } else {
        var ws = weekStart(selected); load(ws);
        h = '<div style="position:absolute;left:' + px(H * 0.043) + ';right:' + px(H * 0.043) + ';top:' + px(H * 0.219) + '"><div style="height:' + px(H * 0.054) + ';line-height:' + px(H * 0.054) + '">' + letters() + '</div><div style="height:' + px(H * 0.086) + '">';
        for (var i = 0; i < 7; i++) { var dd = new Date(ws.getFullYear(), ws.getMonth(), ws.getDate() + i); h += dayCell(dd, H * 0.086, false, dd.getMonth() !== selected.getMonth(), false); }
        h += '</div></div>';
        var list = eventsOn(selected); shown = list || [];
        h += '<div class="rw-scroll cal-body" style="top:' + px(H * 0.396) + ';height:auto;bottom:0;background:transparent"><div style="padding:0 ' + px(H * 0.05) + ' ' + px(H * 0.2) + '">' +
          (!calList().length ? noCalendar() : list == null ? "" : list.length ? list.map(card).join("") : '<div style="text-align:center;font-size:' + px(H * 0.04) + ';color:rgb(115,115,115);padding:' + px(H * 0.08) + window.RW.tr('">No Events</div>')) + '</div></div>';
      }
      view.innerHTML = h;
    }
    view.addEventListener("click", function (e) {
      var t = e.target.closest ? e.target : null; if (!t) return;
      var d = t.closest("[data-day]"); if (d) { e.stopPropagation(); selected = new Date(+d.getAttribute("data-day")); if (d.getAttribute("data-close")) showMonth = false; draw(); return; }
      var c = t.closest("[data-ev]"); if (c) { e.stopPropagation(); var ev = shown[+c.getAttribute("data-ev")]; if (ev) editor(ev, null); }
    });

    /* the editor (EventEditor): Cancel · New Event / Event · Save; title, all-day, a duration in one tap, the calendar, notes, Delete;
       the start and end pickers beside the form sideways, under it upright */
    function editor(ev, startAt) {
      var cals = calList(), mine = ev ? cals.filter(function (c) { return c.id === ev.cal; })[0] : null;
      var canSave = ev ? !!(mine && (mine.sf & 4)) : true, canDelete = ev ? !!(mine && (mine.sf & 2)) : false;
      var choices = cals.filter(function (c) { return (c.sf & 1) || (ev && c.id === ev.cal); }).slice(0, 6);
      var d = { title: ev ? ev.title : "", allDay: ev ? ev.allDay : false, start: ev ? new Date(ev.start.getTime()) : startAt, end: ev ? new Date(ev.end.getTime()) : new Date(startAt.getTime() + 3600e3), cal: ev ? ev.cal : (choices[0] || {}).id, notes: ev ? ev.notes || "" : "" };
      if (d.allDay && ev) d.end = new Date(d.end.getTime() - 1);   // Home Assistant's all-day end is the next day
      var el = editorEl = RW.el("div"); el.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;background:var(--hv-panel);color:var(--hv-text);z-index:20;opacity:0";
      inner.appendChild(el); RW.tween(0.2, "out", function (q) { el.style.opacity = q; });
      var G = "background:var(--hv-field);border-radius:" + px(H * 0.03) + ";", inp = "border:0;outline:0;background:transparent;font-family:inherit;color:var(--hv-text);-webkit-appearance:none;";
      function head() {
        var ok = canSave && d.title.replace(/\s/g, "");
        return '<div style="position:relative;height:' + px(H * 0.045 * 1.2) + ';margin:' + px(H * 0.06) + ' ' + px(H * 0.06) + ' ' + px(H * 0.025) + ';line-height:' + px(H * 0.045 * 1.2) + '">' +
          '<span data-act="cancel" style="position:absolute;left:0;top:0;font-size:' + px(H * 0.04) + ';color:' + CAL_BLUE + window.RW.tr('">Cancel</span>') +
          '<div style="text-align:center;font-size:' + px(H * 0.045) + ';font-weight:600">' + (ev ? window.RW.tr("Event") : window.RW.tr("New Event")) + '</div>' +
          (canSave ? '<span data-act="save" style="position:absolute;right:0;top:0;font-size:' + px(H * 0.04) + ';font-weight:600;color:' + (ok ? CAL_BLUE : "rgb(179,179,179)") + window.RW.tr('">Save</span>') : "") + '</div>';
      }
      function form() {
        var dis = canSave ? "" : " disabled", h = "";
        h += window.RW.tr('<input data-f="title" placeholder="Title" value="') + RW.esc(d.title) + '"' + dis + ' style="' + inp + G + 'display:block;box-sizing:border-box;width:100%;height:' + px(H * 0.1) + ';padding:0 ' + px(H * 0.03) + ';font-size:' + px(H * 0.045) + '">';
        h += '<div data-act="allday" style="' + G + 'position:relative;height:' + px(H * 0.09) + ';line-height:' + px(H * 0.09) + ';padding:0 ' + px(H * 0.03) + ';margin-top:' + px(H * 0.03) + ';font-size:' + px(H * 0.04) + window.RW.tr('">All-day') +
          '<span style="position:absolute;right:' + px(H * 0.03) + ';top:' + px(H * 0.045 - 15.5) + ';width:' + px(51) + ';height:' + px(31) + ';border-radius:' + px(15.5) + ';background:' + (d.allDay ? "rgb(52,199,89)" : "rgb(230,230,230)") + '"><i style="position:absolute;top:' + px(2) + ';left:' + px(d.allDay ? 22 : 2) + ';width:' + px(27) + ';height:' + px(27) + ';border-radius:50%;background:#fff;box-shadow:0 ' + px(1) + ' ' + px(3) + ' rgba(0,0,0,.2)"></i></span></div>';
        if (!d.allDay && canSave) {
          h += '<div style="margin-top:' + px(H * 0.03) + ';white-space:nowrap">' + [[30, "30 min"], [60, "1 h"], [120, "2 h"]].map(function (m, i) {
            var on = Math.round((d.end - d.start) / 60000) === m[0];
            return '<span data-dur="' + m[0] + '" style="display:inline-block;width:' + (100 / 3) + '%;box-sizing:border-box;padding-left:' + px(i ? H * 0.01 : 0) + ';padding-right:' + px(i < 2 ? H * 0.005 : 0) + '"><span style="display:block;height:' + px(H * 0.075) + ';line-height:' + px(H * 0.075) + ';border-radius:' + px(H * 0.0375) + ';text-align:center;font-size:' + px(H * 0.034) + ';font-weight:600;color:' + (on ? "#fff" : CAL_BLUE) + ';background:' + (on ? CAL_BLUE : "rgba(0,122,255,.12)") + '">' + m[1] + '</span></span>';
          }).join("") + '</div>';
        }
        if (choices.length && (!ev || canSave)) {
          h += '<div style="margin-top:' + px(H * 0.03) + ';font-size:' + px(H * 0.03) + window.RW.tr(';font-weight:500;color:rgb(128,128,128)">Calendar</div><div style="margin-top:') + px(H * 0.012) + '">' + choices.map(function (c) {
            var on = c.id === d.cal;
            return '<span data-cal="' + RW.esc(c.id) + '" style="display:inline-block;vertical-align:top;height:' + px(H * 0.07) + ';line-height:' + px(H * 0.07) + ';padding:0 ' + px(H * 0.02) + ';margin:0 ' + px(H * 0.012) + ' ' + px(H * 0.012) + ' 0;border-radius:' + px(H * 0.035) + ';font-size:' + px(H * 0.03) + ';font-weight:500;background:' + (on ? "rgba(0,0,0,.04)" : "rgb(242,242,242)") + ';box-shadow:' + (on ? "inset 0 0 0 2px " + c.color : "none") + '"><i style="display:inline-block;vertical-align:middle;width:' + px(H * 0.026) + ';height:' + px(H * 0.026) + ';border-radius:50%;background:' + c.color + ';margin-right:' + px(H * 0.01) + '"></i>' + RW.esc(c.name) + '</span>';
          }).join("") + '</div>';
        }
        h += window.RW.tr('<textarea data-f="notes" placeholder="Notes" rows="3"') + dis + ' style="' + inp + G + 'display:block;box-sizing:border-box;width:100%;min-height:' + px(H * 0.12) + ';padding:' + px(H * 0.03) + ';margin-top:' + px(H * 0.03) + ';font-size:' + px(H * 0.036) + ';resize:none">' + RW.esc(d.notes) + '</textarea>';
        if (canDelete) h += '<div data-act="delete" style="' + G + 'height:' + px(H * 0.09) + ';line-height:' + px(H * 0.09) + ';margin-top:' + px(H * 0.03) + ';text-align:center;font-size:' + px(H * 0.04) + window.RW.tr(';color:rgb(255,59,48)">Delete Event</div>');
        return h;
      }
      function pickers() {
        var dis = canSave ? "" : " disabled";
        return [[window.RW.tr("Starts"), "start"], [window.RW.tr("Ends"), "end"]].map(function (r, i) {
          var v = d[r[1]];
          return '<div style="margin-top:' + px(i ? H * 0.03 : 0) + '"><div style="font-size:' + px(H * 0.03) + ';font-weight:500;color:rgb(128,128,128)">' + r[0] + '</div>' +
            '<div style="' + G + 'margin-top:' + px(H * 0.012) + ';padding:' + px(H * 0.02) + ' ' + px(H * 0.03) + ';white-space:nowrap">' +
            '<input type="date" data-f="' + r[1] + 'D" value="' + calYMD(v) + '"' + dis + ' style="' + inp + 'font-size:' + px(H * 0.04) + ';width:50%">' +
            (d.allDay ? "" : '<input type="time" data-f="' + r[1] + 'T" value="' + calHM(v) + '"' + dis + ' style="' + inp + 'font-size:' + px(H * 0.04) + ';width:48%;margin-left:2%">') + '</div></div>';
        }).join("");
      }
      function render() {
        var body = up ? '<div>' + form() + '</div><div style="margin-top:' + px(H * 0.03) + '">' + pickers() + '</div>'
          : '<div style="display:inline-block;vertical-align:top;width:' + px(W * 0.4) + '">' + form() + '</div><div style="display:inline-block;vertical-align:top;width:' + px(W - 2 * H * 0.06 - W * 0.4 - H * 0.05) + ';margin-left:' + px(H * 0.05) + '">' + pickers() + '</div>';
        el.innerHTML = head() + '<div class="rw-scroll" style="position:absolute;left:0;right:0;top:' + px(H * 0.06 + H * 0.054 + H * 0.025) + ';bottom:0;overflow-y:auto;-webkit-overflow-scrolling:touch"><div style="padding:0 ' + px(H * 0.06) + ' ' + px(H * 0.1) + ';white-space:normal">' + body + '</div></div>';
      }
      function close() { editorEl = null; RW.tween(0.2, "out", function (q) { el.style.opacity = 1 - q; }, function () { if (el.parentNode) el.parentNode.removeChild(el); }); }
      function refresh() { weeks = {}; draw(); if (Home.loadEvents) Home.loadEvents(); }
      function save() {
        if (!canSave || !d.title.replace(/\s/g, "")) return;
        var s = d.allDay ? calDay(d.start) : d.start, e = d.allDay ? new Date(calDay(d.start).getTime() + 864e5) : new Date(Math.max(d.end.getTime(), d.start.getTime() + 300e3));
        var data = { summary: d.title, description: d.notes };
        if (d.allDay) { data.start_date = calYMD(s); data.end_date = calYMD(e); } else { data.start_date_time = calStamp(s); data.end_date_time = calStamp(e); }
        var p;
        if (!ev) p = Home.ha.call("calendar", "create_event", d.cal, data);
        else if (d.cal !== ev.cal) p = Home.ha.call("calendar", "create_event", d.cal, data).then(function () { return Home.ha.send({ type: "calendar/event/delete", entity_id: ev.cal, uid: ev.uid, recurrence_id: ev.rid || undefined }); });
        else p = Home.ha.send({ type: "calendar/event/update", entity_id: ev.cal, uid: ev.uid, recurrence_id: ev.rid || undefined,
          event: { summary: d.title, description: d.notes, dtstart: d.allDay ? calYMD(s) : calStamp(s).replace(" ", "T"), dtend: d.allDay ? calYMD(e) : calStamp(e).replace(" ", "T") } });
        close();
        if (p && p.then) p.then(refresh, refresh); else refresh();
      }
      el.addEventListener("click", function (e) {
        var t = e.target, a = t.closest && t.closest("[data-act],[data-dur],[data-cal]"); if (!a) return;
        e.stopPropagation();
        var act = a.getAttribute("data-act");
        if (act === "cancel") { close(); return; }
        if (act === "save") { save(); return; }
        if (act === "delete") { close(); var p = Home.ha.send({ type: "calendar/event/delete", entity_id: ev.cal, uid: ev.uid, recurrence_id: ev.rid || undefined }); if (p && p.then) p.then(refresh, refresh); return; }
        if (!canSave) return;
        if (act === "allday") d.allDay = !d.allDay;
        if (a.getAttribute("data-dur")) d.end = new Date(d.start.getTime() + (+a.getAttribute("data-dur")) * 60000);
        if (a.getAttribute("data-cal")) d.cal = a.getAttribute("data-cal");
        render();
      });
      // typing updates the draft (Save turns blue once there is a title); moving the start moves the end with it
      function field(e) {
        var t = e.target, f = t.getAttribute && t.getAttribute("data-f"); if (!f) return;
        if (f === "title") { d.title = t.value; var s = el.querySelector('[data-act="save"]'); if (s) s.style.color = d.title.replace(/\s/g, "") ? CAL_BLUE : "rgb(179,179,179)"; return; }
        if (f === "notes") { d.notes = t.value; return; }
        var which = f.charAt(0) === "s" ? "start" : "end", cur = d[which], nv = new Date(cur.getTime());
        if (/D$/.test(f) && t.value) { var p = t.value.split("-"); nv.setFullYear(+p[0], +p[1] - 1, +p[2]); }
        if (/T$/.test(f) && t.value) { var q = t.value.split(":"); nv.setHours(+q[0], +q[1], 0, 0); }
        if (which === "start") { d.end = new Date(d.end.getTime() + (nv - d.start)); d.start = nv; } else d.end = nv;
        if (e.type === "change") render();
      }
      el.addEventListener("input", field); el.addEventListener("change", field);
      render();
    }
    draw();
    layer.update = function (what) { if (!editorEl && (what === "all" || what === "events")) { weeks = {}; draw(); } };
    layer.down = function (p, target) { if (target && target.closest && target.closest("input,textarea")) return null; return edgeClose(layer)(p); };
    var a0 = RW.params || {};
    if (a0.newevent) setTimeout(function () { var d = new Date(); d.setHours(Math.min(22, d.getHours() + 1), 0, 0, 0); editor(null, d); }, 600);   // screenshots: ?screen=calendar&newevent=1
    if (a0.editevent) { var tries = 0, iv = setInterval(function () { if (shown.length || ++tries > 30) { clearInterval(iv); if (shown.length) editor(shown[0], null); } }, 200); }   // &editevent=1
    if (a0.calmonth) { showMonth = true; draw(); }   // &calmonth=1
  }
  function worldClockPage(inner, layer) {
    inner.classList.add("wc");
    var W = RW.W, H = RW.H, m = Math.min(W, H);
    var d = m * 0.62, disc = RW.el("div", "wc-disc");
    RW.box(disc, W / 2 - d / 2, H / 2 - d / 2 - m * 0.02, d, d); inner.appendChild(disc);
    var t = RW.el("div", "wc-t num"); t.setAttribute("data-clock", "1"); t.textContent = RW.clock(new Date()); t.style.fontSize = px(m * 0.05); RW.box(t, 0, H / 2 + d / 2 + m * 0.01, W, m * 0.08); inner.appendChild(t);
    inner.appendChild(RW.topBar(window.RW.tr("World Clock"), false, function () { layer.close(); }));
    var svg;
    function draw() {
      var ticks = "", i;
      for (i = 0; i < 60; i++) ticks += '<rect x="' + (i % 5 ? -0.0025 : -0.006) + '" y="-0.49" width="' + (i % 5 ? 0.005 : 0.012) + '" height="' + (i % 5 ? 0.025 : 0.06) + '" fill="rgba(255,255,255,' + (i % 5 ? 0.3 : 0.9) + ')" transform="rotate(' + i * 6 + ')"/>';
      disc.innerHTML = '<svg width="' + RW.n(d).toFixed(1) + '" height="' + RW.n(d).toFixed(1) + '" viewBox="-0.5 -0.5 1 1">' + ticks + '<g class="hh"><rect x="-0.016" y="-0.26" width="0.032" height="0.26" rx="0.016" fill="#fff"/></g><g class="hm"><rect x="-0.013" y="-0.41" width="0.026" height="0.41" rx="0.013" fill="#fff"/></g><g class="hs"><rect x="-0.004" y="-0.33" width="0.008" height="0.5" rx="0.004" fill="#FF9500"/></g><circle r="0.0175" fill="#FF9500"/></svg>';
      svg = disc.firstChild; RW.setHands(svg);
    }
    draw(); layer.tick = function () { RW.setHands(svg); }; layer.down = edgeClose(layer);
    var iv = setInterval(function () { if (svg) RW.setHands(svg); }, 1000);
    layer.didClose = function () { clearInterval(iv); };
  }

  /* ---------- Intercom: Home Assistant's Assist (push to talk where the browser has a microphone, typing otherwise) ----------
     Retired with Intercom (owner, 2026-11-06): registered only with the development flag ?intercom=1 (js/displays.js wraps it then).
     Buyers ask Home Assistant through the assistant overlay (js/assist.js) instead. */
  function intercomPage(inner, layer) {
    var W = RW.W, H = RW.H, m = Math.min(W, H);
    inner.classList.add("ic-page");
    inner.appendChild(RW.topBar(window.RW.tr("Intercom"), false, function () { layer.close(); }));
    var log = RW.el("div", "ic-log"); RW.box(log, m * 0.09, m * 0.18, W - m * 0.18, H - m * 0.5); log.style.fontSize = px(30); inner.appendChild(log);
    var canMic = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && (window.isSecureContext !== false);
    var talk = RW.el("div", "ic-talk", icon("mic.fill", RW.n(m * 0.06)) + '<span style="margin-left:' + px(14) + '">' + (canMic ? window.RW.tr("Hold to Talk") : window.RW.tr("Microphone not available here")) + '</span>');
    talk.style.height = px(m * 0.11); talk.style.fontSize = px(30); talk.style.borderRadius = px(m * 0.055); RW.box(talk, W / 2 - m * 0.3, H - m * 0.27, m * 0.6, m * 0.11); inner.appendChild(talk);
    var form = RW.el("form", "ic-form", window.RW.tr('<input type="text" placeholder="Ask Home Assistant…" autocomplete="off">'));
    RW.box(form, W / 2 - m * 0.3, H - m * 0.14, m * 0.6, m * 0.08); form.firstChild.style.fontSize = px(26); form.firstChild.style.borderRadius = px(m * 0.04); inner.appendChild(form);
    function say(who, text) { var e = RW.el("div", "ic-msg " + who); e.textContent = text; log.appendChild(e); log.scrollTop = 1e6; }
    say("ha", Home.ha && Home.ha.fake ? window.RW.tr("This is the sample home: Assist answers come from your own Home Assistant once HomeMode runs there.") : window.RW.tr("Ask Home Assistant anything Assist understands, like “turn on the porch light”."));
    form.addEventListener("submit", function (e) {
      e.preventDefault(); var q = form.firstChild.value.trim(); if (!q) return; form.firstChild.value = ""; say("me", q);
      if (Home.ha.fake) { say("ha", window.RW.tr("(Sample home) I would ask Assist: “") + q + "”."); return; }
      Home.ha.send({ type: "conversation/process", text: q }).then(function (r) {
        var sp = r && r.response && r.response.speech && r.response.speech.plain && r.response.speech.plain.speech; say("ha", sp || window.RW.tr("Done."));
      }).catch(function (er) { say("ha", window.RW.tr("Assist is not available: ") + (er && er.message || "error")); });
    });
    var rec = null;
    function startTalk() {
      if (!canMic || rec) return;
      if (Home.ha.fake) { say("ha", window.RW.tr("(Sample home) Push to talk goes to your Home Assistant's Assist pipeline.")); return; }
      talk.classList.add("on");
      rec = RW.Assist.listen(function (kind, text) { if (kind === "stt") say("me", text); if (kind === "speech") say("ha", text); if (kind === "error") say("ha", text); });
    }
    function stopTalk() { talk.classList.remove("on"); if (rec) { rec.stop(); rec = null; } }
    layer.down = function (p, target) {
      var e = edgeClose(layer)(p); if (e) return e;
      if (target && target.closest && target.closest(".ic-talk")) { startTalk(); return { claimed: true, move: function () {}, up: stopTalk, cancel: stopTalk }; }
      return null;
    };
    layer.didClose = stopTalk;
  }

  /* ---------- Customize: the face editor (faces-extra.js, FaceGallery.swift FaceEditor) ----------
     Rows, wallpaper and Reset Layout are on its STYLE tab, as native has them; faces are added (+) and removed (swipe a card up)
     in the gallery. */
  function aboutPage(inner, layer) {
    inner.classList.add("cz");
    inner.appendChild(RW.el("div", "cz-bg"));
    var m = Math.min(RW.W, RW.H), body = RW.el("div", "cz-body"); body.style.padding = px(m * 0.17) + " " + px(m * 0.09); inner.appendChild(body);
    inner.appendChild(RW.topBar("Connection", false, function () { layer.close(); }));
    var perf = RW.perf.spans.slice(-6).map(function (s) { return s.name + " " + s.fps + window.RW.tr(" fps, p95 ") + s.p95 + " ms"; }).join("<br>");
    body.innerHTML = '<div class="cz-row" style="font-size:' + px(30) + '"><span>Home Assistant</span><span>' + RW.esc(Home.status || "") + '</span></div><div class="cz-row" style="font-size:' + px(30) + window.RW.tr('"><span>Home</span><span>') + RW.esc(Home.name) + '</span></div><div class="cz-row" style="font-size:' + px(30) + window.RW.tr('"><span>Glass</span><span>') + (document.documentElement.classList.contains("flat") ? window.RW.tr("Flat (this iPad is slower)") : window.RW.tr("Frosted")) + '</span></div><div class="cz-note" style="font-size:' + px(22) + '">' + perf + '</div>';
    layer.down = edgeClose(layer);
  }

  /* ================= opening pages ================= */
  var SCREENS = { homeApp: [homeApp, "#2a2a2a", false], weather: [weatherPage, "rgb(51,140,250)", false], calendar: [calendarPage, "#fff", false], worldClock: [worldClockPage, "#000", false], about: [aboutPage, "#141414", false] };
  if (RW.params && RW.params.intercom) SCREENS.intercom = [intercomPage, "#141414", false];
  App.screens = SCREENS;
  App.openScreen = function (name, from, options) {
    if (App.layers.some(function (l) { return l.name === name; })) return;
    var s = SCREENS[name]; if (!s) return;
    if (RW.Access && !RW.Access.app(name)) { RW.Access.deny(name); return; }   // Guest Mode (1.2.0)
    var layer = App.morph(from, s[1], s[2], function (inner, l) { l.name = name; s[0](inner, l, options || {}); });
    if (["tv","safari","soundscapes"].indexOf(name)>=0 && layer.inner) {
      var exit = RW.el("button","hm-exit hm-exit-"+name), bar = RW.el("button","hm-home");
      exit.innerHTML = '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24"><path d="M6 6L18 18M18 6L6 18" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>';
      function leave(e) {
        e.stopPropagation();
        if (!layer.closing) layer.close();
      }
      [exit,bar].forEach(function(b){
        b.type="button"; b.setAttribute("aria-label", RW.tr("Close")+" "+name);
        b.addEventListener("click",leave);
        layer.inner.appendChild(b);
      });
      var start=null;
      bar.addEventListener("pointerdown",function(e){
        e.stopPropagation(); start=e.clientY;
        if(bar.setPointerCapture) bar.setPointerCapture(e.pointerId);
      });
      bar.addEventListener("pointercancel",function(){start=null;});
      bar.addEventListener("pointerup",function(e){
        if(start!==null && start-e.clientY>24) leave(e);
        start=null;
      });
    }
    layer.open();
  };
  function openDetail(id, from, ref) {   // ref: the tile it was opened from (homeview-tile-alias.js); a popup opened another way has no tile to name
    var a = Home.byId(id); if (!a) return;
    if ((a.kind === "camera" || a.kind === "doorbell") && RW.LiveCamera) { RW.LiveCamera.open(id); return; }
    if (RW.Appliances && RW.Appliances.handles(a)) { RW.Appliances.open(id, from, ref); return; }
    if (RW.AccessoryControls) { RW.AccessoryControls.open(id, from, ref); return; }
    var l3 = App.morph(from, "#222", true, function (inner, l) { l.name = "detail"; genericPage(inner, l, id, ref); }); l3.open();
  }
  App.openDetail = function (id, from, ref) { openDetail(id, from, ref); };
  function genericPage(inner, layer, id, ref) {
    var bg = RW.el("div", "hp-bg"); inner.appendChild(bg);
    RW.Wall.get(RW.wallpaper(), function (c) { bg.style.backgroundImage = "url(" + c.normal + ")"; RW.Wall.place(bg, c, 0, 0); });
    var box = RW.el("div", "gp"); inner.appendChild(box);
    inner.appendChild(RW.topBar(null, false, function () { layer.close(); }));
    function draw() {
      var a = Home.byId(id); if (!a) return;
      var on = { lock: [window.RW.tr("Unlock"), window.RW.tr("Lock")], garage: [window.RW.tr("Close"), window.RW.tr("Open")], blinds: [window.RW.tr("Close"), window.RW.tr("Open")] }[a.kind] || [window.RW.tr("Turn Off"), window.RW.tr("Turn On")];
      var nameEl = RW.el("div", "gp-name", a.name); nameEl.style.cssText = "font-size:" + px(34) + ";font-weight:700;margin-top:" + px(20) + ";display:inline-block;min-height:44px;padding:0 12px;position:relative"; if (RW.Alias) RW.Alias.mount(nameEl, id, ref);
      box.innerHTML = '<div style="color:' + (RW.accessoryInk?RW.accessoryInk(a,a.isOn,false):"rgba(255,255,255,.6)") + '">' + icon(RW.symbol(a), RW.n(84)) + '</div><div style="text-align:center">' + nameEl.outerHTML + '</div><div style="font-size:' + px(24) + ';opacity:.7;margin-top:' + px(6) + '">' + RW.esc(RW.stateText(a)) + '</div>' +
        (RW.controllable(a) ? '<div class="pill" data-toggle="1" style="font-size:' + px(28) + ';height:' + px(76) + ';padding:0 ' + px(34) + ';margin-top:' + px(30) + ';border-radius:' + px(38) + '">' + (a.isOn ? on[0] : on[1]) + '</div>' : "");
    }
    draw();
    box.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("[data-toggle]")) { e.stopPropagation(); Home.toggle(Home.byId(id)); } });
    layer.update = draw; layer.down = edgeClose(layer);
  }
  /** The face's editor, opened straight from the face (native editorOpenTab): rearranging's Customize opens it on WIDGETS; with no tab
      it opens on the face's first tab (STYLE for the home faces: Rows, Wallpaper, Reset Layout). X and the check go back to the
      gallery; closing the layer (Escape, App.closeTop) goes back to the face. */
  App.customize = function (face, tab) {
    if (face && face.editing && face.finish) face.finish();
    if (RW.Gallery) RW.Gallery.open({ editor: tab || true, kind: face ? face.id : null });
  };
  RW.Pages = { open: function (n) { App.openScreen(n); } };
  /** Home Assistant pictures go through the add-on (it adds the sign-in), never straight to Home Assistant from the page. */
  RW.haImage = function (path) { return "ha" + path; };
})();
