/* HomeMode Web: ?bench=1 drives the real code paths frame by frame (like the native -pagertest) and records frame times per
   interaction: swipes between faces, a page opening and closing out of its tile, Control Center, a rearrange drag, a dim.
   The result is left in window.RW_BENCH (and logged as "[bench] {...}") for the frame-time report. */
(function () {
  "use strict";
  var RW = window.RW, App = RW.App;
  function frames(n, step) { return new Promise(function (res) { var i = 0; function f() { step(i); if (++i >= n) res(); else requestAnimationFrame(f); } requestAnimationFrame(f); }); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function measure(name, run) {
    RW.perf.benchBegin(name); RW.perf.forceSample = true; RW.kick();
    return run().then(function () { return wait(700); }).then(function () { RW.perf.forceSample = false; return RW.perf.benchEnd(); });
  }
  RW.bench = function () {
    var out = { ua: navigator.userAgent, viewport: RW.vw + "x" + RW.vh, dpr: window.devicePixelRatio, glass: document.documentElement.classList.contains("flat") ? "flat" : "frosted", runs: [] };
    var W = RW.W, chain = wait(1500);
    function add(r) { if (r) out.runs.push(r); }
    [1, -1, 1, -1].forEach(function (dir, k) {
      chain = chain.then(function () {
        return measure("swipe " + (dir < 0 ? "next" : "back"), function () {
          App.pagerSlop = 0;
          return frames(14, function (i) { App.dragPager(-dir * W * 0.04 * (i + 1)); }).then(function () { App.endPager(-dir * W * 0.56, -dir * 2400); return wait(900); });
        }).then(add);
      });
    });
    chain = chain.then(function () {
      var f = App.face(), t = null; for (var k in f.tiles) { if (f.tiles[k].it.kind === "thermostat" || !t) t = f.tiles[k]; }
      return measure("open Home app", function () { App.openScreen("homeApp", { x: t.x, y: t.y, w: t.w, h: t.h }); return wait(900); }).then(add)
        .then(function () { return measure("close Home app", function () { App.closeTop(); return wait(900); }); }).then(add);
    });
    chain = chain.then(function () {
      return measure("open light page", function () { App.openDetail("light.porch", { x: 900, y: 600, w: 300, h: 300 }); return wait(900); }).then(add)
        .then(function () { return measure("close light page", function () { App.closeTop(); return wait(900); }); }).then(add);
    });
    chain = chain.then(function () { return measure("Control Center", function () { RW.CC.open(); return wait(900).then(function () { RW.CC.close(); return wait(500); }); }).then(add); });
    chain = chain.then(function () {
      var f = App.face(), ids = Object.keys(f.tiles), t = f.tiles[ids[ids.length - 1]];
      return measure("rearrange drag", function () {
        f.beginEditing(t.id);
        return frames(40, function (i) { f.dragTo(t, [-(i + 1) * 12, -(i + 1) * 6]); }).then(function () { f.drop(t); return wait(600); }).then(function () { f.draft = null; RW.Grid.store.reset(f.kind); f.finish(); return wait(400); });
      }).then(add);
    });
    chain = chain.then(function () {
      var f = App.face(), t = null; for (var k in f.tiles) if (f.tiles[k].res && f.tiles[k].res.level) t = f.tiles[k];
      if (!t) return;
      return measure("drag to dim", function () { var d = f.dimmer(t, t.res.level); return frames(40, function (i) { d.move(-i * 6); }).then(function () { d.end(); return wait(400); }); }).then(add);
    });
    // Settings → Music and the phone sheet (the music accounts work): open, the QR sheet in and out, close
    chain = chain.then(function () {
      return measure("open Settings, Music", function () { RW.Settings.open("music", { x: 900, y: 600, w: 200, h: 200 }); return wait(900); }).then(add)
        .then(function () { return measure("phone sign-in sheet", function () { var l = RW.Settings.layer(), b = l && l.inner.querySelector('[data-act="phone"]'); if (b) b.click(); return wait(900).then(function () { if (l && l.sheet) l.sheet.close(); return wait(500); }); }); }).then(add)
        .then(function () { return measure("close Settings", function () { App.closeTop(); return wait(900); }); }).then(add);
    });
    return chain.then(function () {
      window.RW_BENCH = out;
      console.log("[bench] " + JSON.stringify(out));
      var el = RW.el("div", "", "<pre style='position:absolute;left:10px;bottom:10px;z-index:999;background:rgba(0,0,0,.75);color:#fff;font:12px ui-monospace,Menlo,monospace;padding:8px;border-radius:8px;margin:0'>" +
        out.runs.map(function (r) { return r.name + ": " + r.fps + " fps, mean " + r.mean + " ms, p95 " + r.p95 + " ms, worst " + r.worst + " ms, late " + r.late + "/" + r.frames; }).join("\n") + "</pre>");
      document.getElementById("stage").appendChild(el);
      return out;
    });
  };
})();
