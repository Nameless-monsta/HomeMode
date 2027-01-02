/* HomeMode Tesla Studio face (1.2.0): an oversized clock behind the three-quarter vehicle render, with the
   battery, range, charging state and last update along the bottom. The render is RW.Tesla's original drawing
   (tesla-studio.js); the scene follows the display's appearance (or the scene pick), the paint and viewing angle
   are the shared picks. Nothing here talks to the car: it draws what Home Assistant already sent. */
(function () {
  "use strict";
  var RW = window.RW, App = RW.App, Home = RW.Home;
  if (!RW || !RW.Tesla || RW.FaceImpl.tesla) return;

  function current() {
    var v = RW.Tesla.current();
    return v ? RW.Tesla.snapshot(v) : null;
  }
  function agoText(d) { return RW.Tesla.ago ? RW.Tesla.ago(d) : RW.shortTime(d); }

  function paint() {
    var P = RW.Tesla.PAINTS || [["", "#F2F4F6"], ["", "#212428"], ["", "#5E6570"], ["", "#1F3D5C"], ["", "#8E1B27"]];
    return P[RW.Tesla.paint ? RW.Tesla.paint() : 0][1];
  }
  function draw(f) {
    var el = f.el, W = f.W, H = f.H, m = Math.min(W, H), T = RW.Tesla;
    var dark = T.sceneDark ? T.sceneDark(f.id) : false;
    var o = current();
    el.style.background = dark ? "linear-gradient(180deg,#0d0f13 0%,#171a20 70%,#0b0d11 100%)" : "linear-gradient(180deg,#eceff3 0%,#d9dee5 70%,#c6ccd4 100%)";
    var ink = dark ? "rgba(255,255,255,.13)" : "rgba(22,30,40,.11)", fg = dark ? "rgba(255,255,255,.88)" : "rgba(22,30,40,.85)", dim = dark ? "rgba(255,255,255,.55)" : "rgba(22,30,40,.55)";
    var h = "";
    // the oversized clock behind the render
    h += '<div class="xf-t num" id="tsk-clock-' + f.id.replace(/[^a-z0-9]/gi, "") + '" style="position:absolute;left:0;right:0;top:' + RW.px(H * 0.17) + ';text-align:center;font-size:' + RW.px(W * 0.3) + ';font-weight:600;color:' + ink + ';font-variant-numeric:tabular-nums;line-height:1">' + RW.clock(RW.faceTime(f, new Date())) + '</div>';
    // the vehicle
    h += '<div style="position:absolute;left:' + RW.px(W * 0.11) + ';right:' + RW.px(W * 0.11) + ';top:' + RW.px(H * 0.36) + ';z-index:1">' + T.render({ paint: paint(), angle: T.angle ? T.angle() : "front", dark: dark, charging: o && o.isCharging }) + '</div>';
    // the status line
    var bits = [];
    if (o) {
      if (o.battery != null) bits.push(Math.round(o.battery) + "%");
      if (o.range && o.range.v != null) bits.push(Math.round(o.range.v) + " " + o.range.u);
      if (o.isCharging) { bits.push(RW.tr("Charging") + (o.timeToFull ? " · " + RW.tr("finishes") + " " + RW.shortTime(o.timeToFull) : "")); }
      else if (o.online === false) bits.push(RW.tr("Asleep or offline"));
      else if (o.stale) bits.push(RW.tr("Stale data"));
      bits.push(RW.tr("updated") + " " + (o.lastUpdate ? agoText(o.lastUpdate) : "--"));
    }
    h += '<div style="position:absolute;left:0;right:0;bottom:' + RW.px(H * 0.055) + ';text-align:center;z-index:1;font-size:' + RW.px(m * 0.026) + ';font-weight:600;color:' + (o && o.isCharging ? (dark ? "#4fe07a" : "#1c8a3c") : fg) + '">';
    h += (o && o.isCharging ? '<span style="display:inline-block;vertical-align:-' + RW.px(m * 0.008) + ';margin-right:' + RW.px(m * 0.008) + '">' + RW.icon("bolt.zap.fill", RW.n(m * 0.024)) + "</span>" : "") + RW.esc(bits.join("  ·  "));
    h += '</div>';
    if (o && o.name) h += '<div style="position:absolute;left:' + RW.px(W * 0.05) + ';top:' + RW.px(H * 0.045) + ';font-size:' + RW.px(m * 0.02) + ';font-weight:700;color:' + dim + ';z-index:1">' + RW.esc(o.name) + '</div>';
    el.innerHTML = h;
  }

  RW.FaceImpl.tesla = {
    build: function (f, el, W, H) { f.W = W; f.H = H; draw(f); },
    data: function (f) { draw(f); },
    minute: function (f, now) {
      var c = f.el.querySelector && f.el.querySelector('[id^="tsk-clock-"]');
      if (c) c.textContent = RW.clock(RW.faceTime(f, new Date()));
      else draw(f);
    },
    live: function (f, on) { if (on) draw(f); },
    watches: function (id) {
      if (!id || !RW.Tesla.current) return true;
      var v = RW.Tesla.current();
      if (!v) return /_battery_level$|_charging$/.test(id);
      return String(id).indexOf((v.prefix || v.id) + "_") >= 0;
    },
    tap: function (f) {  }
  };
})();
