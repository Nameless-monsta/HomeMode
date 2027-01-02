/* HomeMode Web: start. The add-on's server says whether a Home Assistant is behind it (config.json); without one, or with ?demo,
   the page runs on the sample home. */
(function () {
  "use strict";
  var RW = window.RW;
  RW.bootTime = Date.now();
  function go(mode) {
    RW.sampleMode = mode === "demo";
    RW.App.boot();
    RW.Profile.refresh().catch(function(){});
    document.addEventListener("visibilitychange",function(){if(!document.hidden)RW.Profile.refresh().catch(function(){});});
    setInterval(function(){if(!document.hidden&&((RW.HomeScreen&&RW.HomeScreen.isOpen())||(RW.Settings&&RW.Settings.layer())))RW.Profile.refresh().catch(function(){});},20000);
    RW.Home.start(mode);
    if(RW.SetupFlow)RW.SetupFlow.check();   // first run or a reset: the Hello curtain, then the setup assistant
    // No screenshot or demo harness runs on a production display.
  }
  /** Screenshot harness, like the native launch arguments (-screen, -cc, -gridedit …): shown, never saved.
      ?screen=homeApp|weather|calendar|worldClock  ?home=1|edit (the Home Screen; &app=<id> opens an app from it)  ?settings=1|home|display|music|performance|about (&phone=1: the QR sheet)
      ?music=bare (sample home without Music Assistant or Spotify)  ?detail=<entity>  ?cc=1  ?edit=<tile id>  ?pick=<tile id>&browse=cat:<id> (cat:suggested opens Suggested; plain "suggested" does not)
      ?dim=<entity>=<level>  ?add=1  ?swipe=<px> (a face held mid-swipe)  ?faces=all (every face kind in the pager)  ?strip=<domains>|minimal|basic (data.js)  ?bench=1 (scripted frame-time run) */
  function harness() {
    var p = RW.params, App = RW.App, Home = RW.Home;
    if (RW.Access && RW.Access.restricted()) return;   // a display in Guest Mode ignores links
    var hooks = RW.harnessHooks || [];   // other scripts' flags: RW.harnessHooks.push({ when: function (p) {...}, run: function (p) {...} })
    if (!(hooks.some(function (h) { return h.when(p); }) || p.screen || p.settings || p.home || p.detail || p.cc || p.edit || p.pick || p.dim || p.add || p.swipe || p.bench)) return;
    var tries = 0;
    (function wait() {
      if (!Home.connected && tries++ < 40) { setTimeout(wait, 150); return; }
      setTimeout(function () {
        var f = App.face();
        if (p.screen) App.openScreen(p.screen, null);
        hooks.forEach(function (h) { if (h.when(p)) { try { h.run(p); } catch (e) { console.log("[harness] " + e); } } });
        if (p.home) { RW.HomeScreen.open(); if (p.home === "edit") setTimeout(function () { RW.HomeScreen.setEditing(true); }, 500); if (p.app) setTimeout(function () { RW.openApp(p.app, null); }, 700); }
        if (p.settings) { RW.Settings.open(p.settings === "1" ? null : p.settings); if (p.phone) setTimeout(function () { var l = RW.Settings.layer(), b = l && l.inner.querySelector('[data-act="phone"]'); if (b) b.click(); }, 700); }
        if (p.detail) App.openDetail(p.detail, null);
        if (p.cc) RW.CC.open();
        var id = p.edit || p.pick;
        if (id && f) { f.beginEditing(id); if (p.pick) { f.picking = id; f.browse = p.browse || null; } f.renderChrome(); }
        if (p.add && f) { f.beginEditing(null); f.adding = true; f.browse = p.browse || null; f.renderChrome(); }
        if (p.dim && f) { var kv = p.dim.split("="), t = null; for (var k in f.tiles) if (f.tiles[k].it.param === kv[0]) t = f.tiles[k]; if (t && t.res.level) { var d = f.dimmer(t, t.res.level); d.move(-(+kv[1] - (t.res.level.lead.level || 0)) / 100 * t.h); } }
        if (p.swipe) { App.dragPager(+p.swipe); }
        if (p.bench) RW.bench();
      }, 600);
    })();
  }
  // HomeMode has its own local gateway: no activation service or sample home.
  delete RW.params.demo;
  delete RW.params.setup;
  RW.sampleMode = false;
  RW.haConfigured = true;
  RW.version = "1.2.2";
  RW.projectURL = "https://github.com/Nameless-monsta/HomeMode";
  go("ha");
  if (window.HVLaunch) window.HVLaunch.finish();
})();
