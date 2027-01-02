/* Read-only vehicle data and drawing for the Studio face. */
(function () {
  "use strict";
  var RW = window.RW, App = RW.App, Home = RW.Home;
  if (!RW || !App || RW.Tesla) return;

  /* ---------- glyphs (original drawings, the icon set has no car) ---------- */
  RW.addIcons({
    "car.side.fill": "M6.1 12.2c.8 0 1.5-.4 2-1l1.3-1.9c.5-.8 1.4-1.2 2.3-1.2h.6c1 0 1.8.4 2.4 1.2l1.3 1.9c.5.6 1.2 1 2 1h4.3c1.2 0 2.2 1 2.2 2.2v2.2c0 .7-.5 1.2-1.2 1.2h-2.2c0-1.8-1.4-3.2-3.2-3.2s-3.2 1.4-3.2 3.2H9.2c0-1.8-1.4-3.2-3.2-3.2s-3.2 1.4-3.2 3.2H1.2c-.7 0-1.2-.5-1.2-1.2v-2.2c0-1.2 1-2.2 2.2-2.2z",
    "bolt.zap.fill": "M13.4 1.6c.2 0 .4.1.5.3l.2.4-6.6 10.1c-.2.3 0 .8.4.8h3.5l-1 8.4c-.1.6.7.9 1 .4l6.7-9.7c.3-.4 0-.9-.4-.9h-3.9l1.4-8.6c.1-.6-.7-.9-1-.3z"
  });

  var STORE = "teslaVehicles", SEL = "teslaSelected", 
      SCENE = "teslaScene", PAINT = "teslaPaint", ANGLE = "teslaAngle", STALE_MS = 25 * 60000;
  var PAINTS = [["Pearl White", "#F2F4F6"], ["Solid Black", "#212428"], ["Stealth Grey", "#5E6570"], ["Deep Blue", "#1F3D5C"], ["Ultra Red", "#8E1B27"]];
  var T = RW.Tesla = { vehicles: [] };
  

  /* ---------- storage ---------- */
  function saved() { return RW.load(STORE, null) || []; }
  T.current = function () {
    var l = saved();
    if (!T.allowed()) return null;
    if (!l.length) {
      var eligible = T.discover().filter(function(v){ return v.platform === "tesla_fleet"; });
      return eligible.length === 1 ? eligible[0] : null;
    }
    var s = RW.load(SEL, null);
    for (var i = 0; i < l.length; i++) if (l[i].id === s) return l[i];
    return l[0];
  };
  function niceName(p) {
    return String(p).split("_").map(function (w) { return w ? (w.charAt(0).toUpperCase() + w.slice(1)) : ""; }).join(" ");
  }

  /* ---------- discovery: the integration's own entity naming, never a login ----------
     A vehicle is a prefix with a battery-level sensor AND a charging-domain sibling (a charging state sensor,
     a Charge switch or a charger power sensor). A lone battery sensor (a remote, a phone) is not a vehicle. */
  T.discover = function () {
    var byP = {};
    for (var k in Home.states) {
      var m = /^sensor\.([a-z0-9_]{1,60})_battery_level$/.exec(k);
      if (!m) continue;
      var s = Home.states[k], at = s.attributes || {};
      if (!(at.device_class === "battery" || at.unit_of_measurement === "%" || (s.state && !isNaN(parseFloat(s.state))))) continue;
      byP[m[1]] = 1;
    }
    var out = [];
    for (var p in byP) {
      if (!(Home.states["sensor." + p + "_charging"] || Home.states["switch." + p + "_charge"] || Home.states["sensor." + p + "_charger_power"])) continue;
      out.push({ id: p, prefix: p, name: niceName(p), discovered: true, platform: Home.areas && Home.areas.platform ? Home.areas.platform["sensor." + p + "_battery_level"] : null });
    }
    return out;
  };

  /* ---------- the entity map (the integration's suffixes) ---------- */
  var FIELDS = [
    ["battery", "sensor", "battery_level"], ["range", "sensor", "battery_range"], ["charging", "sensor", "charging"],
    ["rate", "sensor", "charge_rate"], ["power", "sensor", "charger_power"], ["current", "sensor", "charger_current"],
    ["energy", "sensor", "charge_energy_added"], ["timeToFull", "sensor", "time_to_full_charge"],
    ["inside", "sensor", "inside_temp"], ["outside", "sensor", "outside_temp"],
    ["status", "binary_sensor", "status"], ["chargeSwitch", "switch", "charge"],
    ["chargeLimit", "number", "charge_limit"], ["chargeCurrent", "number", "charge_current"],
    ["climate", "climate", "climate"], ["lock", "lock", "lock"],
    ["chargePort", "cover", "charge_port_door"], ["trunk", "cover", "trunk"], ["frunk", "cover", "frunk"],
    ["seatLeft", "select", "seat_heater_left"], ["seatRight", "select", "seat_heater_right"], ["wheel", "select", "steering_wheel_heat_level"]
  ];
  var DOORS = ["front_driver_door", "front_passenger_door", "rear_driver_door", "rear_passenger_door"];
  var WINDOWS = ["front_driver_window", "front_passenger_window", "rear_driver_window", "rear_passenger_window"];
  var TIRES = ["fl", "fr", "rl", "rr"];
  T.ago = agoText;
  T.PAINTS = PAINTS;
  T.ent = function (p) {
    var out = { doors: [], windows: [], tires: [] };
    FIELDS.forEach(function (f) { var e = f[1] + "." + p + "_" + f[2]; if (Home.states[e]) out[f[0]] = e; });
    DOORS.forEach(function (s) { var e = "binary_sensor." + p + "_" + s; if (Home.states[e]) out.doors.push(e); });
    WINDOWS.forEach(function (s) { var e = "binary_sensor." + p + "_" + s; if (Home.states[e]) out.windows.push(e); });
    TIRES.forEach(function (s) { var e = "sensor." + p + "_tire_pressure_" + s; if (Home.states[e]) out.tires.push(e); });
    return out;
  };
  function eid(p, domain, suffix) { return domain + "." + p + "_" + suffix; }

  /* ---------- a snapshot of one vehicle (read-only; unavailable states stay unknown) ---------- */
  function st(e) { return e ? Home.states[e] : null; }
  function num(e) { var s = st(e); if (!s) return null; var v = parseFloat(s.state); return isNaN(v) ? null : v; }
  function unit(e) { var s = st(e); return s && s.attributes ? (s.attributes.unit_of_measurement || "") : ""; }
  function off(e) { var s = st(e); return !s || s.state === "unavailable" || s.state === "unknown" || s.state === "none"; }
  function when(e) {   // a timestamp sensor: an ISO string (Home Assistant's timestamp class)
    if (off(e)) return null;
    var s = st(e).state, d = new Date(s);
    if (isNaN(d)) { var n = parseFloat(s); d = isNaN(n) ? null : new Date(n * 1000); }
    return d && !isNaN(d.getTime()) ? d : null;
  }
  function agoText(d) {
    var m = Math.max(0, Math.round((Date.now() - d.getTime()) / 60000));
    if (m < 1) return RW.tr("Just now");
    if (m < 60) return m + " " + RW.tr("min ago");
    return Math.floor(m / 60) + " " + RW.tr("h ago");
  }
  T.snapshot = function (v) {
    var p = v.prefix || v.id, e = T.ent(p), o = { id: p, name: v.name || niceName(p), ent: e };
    o.battery = num(e.battery);
    o.range = e.range ? { v: num(e.range), u: unit(e.range) } : null;
    o.chargingState = e.charging ? st(e.charging).state : null;
    o.isCharging = /^(charging|starting)$/i.test(String(o.chargingState));
    o.plugged = e.chargePort ? st(e.chargePort).state === "open" : (/plugged|complete|stopped/i.test(String(o.chargingState)) || null);
    o.power = num(e.power); o.energy = num(e.energy); o.rate = num(e.rate);
    o.timeToFull = when(e.timeToFull);
    o.inside = num(e.inside); o.outside = num(e.outside);
    o.limit = num(e.chargeLimit); o.requested = num(e.chargeCurrent);
    o.online = e.status ? st(e.status).state === "on" : null;
    o.locked = e.lock ? st(e.lock).state === "locked" : null;
    o.portOpen = e.chargePort ? st(e.chargePort).state === "open" : null;
    o.climate = e.climate ? st(e.climate).state : null;
    o.climateTemp = e.climate && st(e.climate).attributes ? st(e.climate).attributes.temperature : null;
    o.trunk = e.trunk ? st(e.trunk).state : null;
    o.frunk = e.frunk ? st(e.frunk).state : null;
    o.doors = e.doors.map(function (x) { return { id: x, open: st(x).state === "on", name: (st(x).attributes && st(x).attributes.friendly_name) || x }; });
    o.windows = e.windows.map(function (x) { return { id: x, open: st(x).state === "on", name: (st(x).attributes && st(x).attributes.friendly_name) || x }; });
    o.tires = e.tires.map(function (x) { return { id: x, v: num(x), u: unit(x) }; });
    var lu = e.battery ? st(e.battery).last_updated : null;
    o.lastUpdate = lu ? new Date(lu) : null;
    o.ageMin = o.lastUpdate ? Math.round((Date.now() - o.lastUpdate.getTime()) / 60000) : null;
    o.stale = o.ageMin != null && o.ageMin > 25;
    o.anyDoor = o.doors.some(function (d) { return d.open; });
    o.anyWindow = o.windows.some(function (d) { return d.open; });
    return o;
  };

  T.allowed = function () { return !RW.Access || !RW.Access.restricted(); };
  /* ---------- scenes, paint, angle (shared by the face, the app and the widget) ---------- */
  T.scene = function () { var s = RW.load(SCENE, "auto"); return ["auto", "day", "night"].indexOf(s) >= 0 ? s : "auto"; };
  T.sceneDark = function (faceId) {
    var s = T.scene();
    if (s === "day") return false;
    if (s === "night") return true;
    return !!(RW.FaceAppearance && RW.FaceAppearance.dark(faceId || "tesla"));
  };
  T.sceneLabel = function (faceId) { return T.sceneDark(faceId) ? "night" : "day"; };
  T.paint = function () { var i = parseInt(RW.load(PAINT, 0), 10); return PAINTS[i] ? i : 0; };
  T.angle = function () { var a = RW.load(ANGLE, "front"); return ["front", "right", "rear"].indexOf(a) >= 0 ? a : "front"; };
  function reduced() { try { return !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; } }
  function mixc(c, t, f) {   // "#rrggbb" toward white/black
    var p = function (i) { return parseInt(c.substr(1 + i * 2, 2), 16); };
    var to = function (i) { return Math.round(p(i) + (t === "w" ? 255 : 0 - p(i)) * (f == null ? .5 : f)); };
    var h = function (n) { return ("0" + n.toString(16)).slice(-2); };
    return "#" + h(to(0)) + h(to(1)) + h(to(2));
  }

  /* ================= the vehicle render (original artwork, drawn for HomeMode) =================
     A stylised three-quarter view of a fastback electric sedan: one body silhouette with wheel arches cut by
     arcs, the glass as an inner canopy, pillars over it, and simple detail work. Nothing traced or imported. */
  var W = 920, H = 400;
  function wheel(cx, cy, r, dark) {
    var rim = r * 0.58, g = [];
    g.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + (dark ? "#0b0d10" : "#14171b") + '"/>');
    g.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="rgba(255,255,255,.10)" stroke-width="2"/>');
    g.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + rim + '" fill="' + (dark ? "#2a2e34" : "#b8bdc3") + '"/>');
    for (var i = 0; i < 5; i++) {   // aero wheel spokes
      var a = (i / 5) * Math.PI * 2 - Math.PI / 2, x1 = cx + Math.cos(a) * rim * 0.22, y1 = cy + Math.sin(a) * rim * 0.22, x2 = cx + Math.cos(a) * rim * 0.92, y2 = cy + Math.sin(a) * rim * 0.92;
      g.push('<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="' + (dark ? "#3c4148" : "#7f868d") + '" stroke-width="' + (r * 0.13).toFixed(1) + '" stroke-linecap="round"/>');
    }
    g.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + (rim * 0.2) + '" fill="' + (dark ? "#565c63" : "#3b4046") + '"/>');
    return g.join("");
  }
  function frontMarkup(paint, dark, charging) {
    var body = dark ? mixc(paint, "b", .5) : paint, glass = dark ? "#121519" : "#8fa2b4", glassHi = dark ? "rgba(160,190,220,.16)" : "rgba(255,255,255,.42)", ink = dark ? "rgba(255,255,255,.16)" : "rgba(20,26,34,.20)";
    var out = [];
    // Model 3 proportions in the 920x400 box: length 720 (104..824), wheelbase 0.61 → axles 231/669, A-pillar base 0.44L,
    // roof peak 0.52L at ~0.78 height, deck 0.87L. One silhouette from nose to tail with the arches cut in.
    out.push('<path d="M104 316 Q82 314 82 290 Q82 254 98 234 Q110 218 136 214 Q280 201 400 194 Q418 188 432 180 Q456 166 478 160 L566 156 Q640 162 690 190 Q716 206 730 214 Q762 240 784 262 Q806 284 804 300 Q802 312 784 316 L762 318 L748 318 A52 54 0 0 0 644 318 L340 318 A62 58 0 0 0 216 318 Q150 318 104 316 Z" fill="' + body + '" stroke="' + ink + '" stroke-width="2"/>');
    // the greenhouse: one continuous line — windshield (432,180) to roof (566,156), one cubic sweeping the
    // fastback to the deck (730,214); the glass fills under it with no kink at the roof->deck change
    out.push('<path d="M432 180 Q456 166 478 160 L566 156 C640 162 700 190 730 214 C690 178 640 168 566 156 L478 160 Q452 168 434 184 Z" fill="' + glass + '"/>');
    out.push('<path d="M442 176 Q462 166 480 161 L496 163 Q466 169 450 178 Z" fill="' + glassHi + '"/>');
    // pillars over the glass (A at the windshield, B mid-door, C at the fastback's start)
    out.push('<path d="M432 180 L452 162 L464 165 L444 182 Z" fill="' + body + '"/>');
    out.push('<path d="M546 156 L558 156 L564 186 L552 186 Z" fill="' + body + '"/>');
    out.push('<path d="M624 162 L636 168 L664 190 L652 187 Z" fill="' + body + '"/>');
    // bonnet crease and shoulder line (the long bonnet is the point)
    out.push('<path d="M150 224 Q300 210 418 196" fill="none" stroke="' + ink + '" stroke-width="2"/>');
    out.push('<path d="M140 250 Q440 238 790 224" fill="none" stroke="' + ink + '" stroke-width="2.5"/>');
    // door seams, flush handles, a mirror on the A-pillar's shoulder
    out.push('<path d="M452 192 Q448 256 454 312" fill="none" stroke="' + ink + '" stroke-width="2"/>');
    out.push('<path d="M580 188 Q578 252 584 310" fill="none" stroke="' + ink + '" stroke-width="2"/>');
    out.push('<rect x="482" y="210" width="50" height="8" rx="4" fill="' + (dark ? "rgba(255,255,255,.18)" : "rgba(20,26,34,.28)") + '"/>');
    out.push('<rect x="612" y="206" width="46" height="8" rx="4" fill="' + (dark ? "rgba(255,255,255,.18)" : "rgba(20,26,34,.28)") + '"/>');
    out.push('<path d="M449 188 Q444 178 450 170 L468 172 Q464 186 456 190 Z" fill="' + body + '" stroke="' + ink + '"/>');
    // the headlight: a slim swept LED unit high on the nose's shoulder
    out.push('<path d="M122 228 Q146 214 178 216 Q166 230 146 238 Q132 238 122 228 Z" fill="' + (dark ? "#cfe3f4" : "#dfeaf2") + '"/>');
    out.push('<path d="M130 232 Q152 224 174 226" fill="none" stroke="' + (dark ? "#9ec9e8" : "#9fc2dc") + '" stroke-width="4" stroke-linecap="round"' + (dark ? ' style="filter:drop-shadow(0 0 5px #9ec9e8)"' : "") + '/>');
    // the closed front fascia below the nose
    out.push('<path d="M96 260 L96 292 Q114 300 142 296 L142 262 Q118 254 96 260 Z" fill="rgba(0,0,0,.14)"/>');
    out.push('<path d="M776 226 Q798 234 804 256 Q786 242 768 240 Q766 230 776 226 Z" fill="#c0202a"/>');
    // rocker shadow (kept under the sills, between the wheels), arch lips, the charge port (rear quarter)
    out.push('<path d="M300 306 Q470 314 640 300 L640 310 Q470 326 300 314 Z" fill="rgba(0,0,0,.18)"/>');
    out.push('<path d="M216 318 A62 58 0 0 0 340 318" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="5"/>');
    out.push('<path d="M644 318 A52 54 0 0 0 748 318" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="5"/>');
    out.push('<circle cx="712" cy="216" r="7" fill="' + (charging ? "#39d353" : body) + '" stroke="' + (charging ? "#39d353" : "rgba(0,0,0,.25)") + '" stroke-width="3"' + (charging ? ' style="filter:drop-shadow(0 0 6px #39d353)"' : "") + '/>');
    if (charging) {   // the cable, with the energy flow animating along it (still under reduced motion)
      var anim = reduced() ? "" : ' class="tesla-flow"';
      out.push('<path d="M852 330 Q816 262 772 244 Q744 232 712 220" fill="none" stroke="#39d353" stroke-width="5" stroke-linecap="round"' + anim + '/>');
    }
    out.push(wheel(231, 312, 52, dark));
    out.push(wheel(669, 312, 46, dark));
    return out.join("");
  }
  function rearMarkup(paint, dark, charging) {
    var body = dark ? mixc(paint, "b", .5) : paint, glass = dark ? "#121519" : "#8fa2b4", ink = dark ? "rgba(255,255,255,.16)" : "rgba(20,26,34,.20)";
    var out = [];
    // a low wide tail: the body wider and lower than the glass above it (a sedan seen from behind, not a van)
    out.push('<path d="M188 316 Q172 314 172 292 Q172 240 200 222 Q232 202 300 196 L620 196 Q690 202 724 222 Q752 240 752 292 Q752 314 736 316 Z" fill="' + body + '" stroke="' + ink + '" stroke-width="2"/>');
    // the rear glass: narrower than the body, curved, set low (the fastback's raked screen)
    out.push('<path d="M286 196 Q282 170 316 154 L608 154 Q640 170 636 196 Q470 188 286 196 Z" fill="' + glass + '"/>');
    out.push('<path d="M318 162 Q470 154 606 162 L602 170 Q470 162 322 170 Z" fill="rgba(255,255,255,.28)"/>');
    // the light bar wraps the tail's corners (a continuous blade, not a floating stripe)
    out.push('<path d="M196 244 Q194 232 206 228 L218 226 Q300 214 470 212 Q640 214 716 226 Q730 230 728 244 Q726 254 712 252 L690 248 Q540 236 470 236 Q400 236 250 248 L216 252 Q198 254 196 244 Z" fill="#c0202a" style="filter:drop-shadow(0 0 8px rgba(192,32,42,.6))"/>');
    out.push('<path d="M240 232 L300 226 L300 238 L242 244 Z" fill="rgba(255,255,255,.35)"/>');
    out.push('<circle cx="477" cy="278" r="7" fill="' + (dark ? "#454b52" : "#c9ced5") + '"/>');   // the badge
    out.push('<path d="M250 284 L670 284" stroke="' + ink + '" stroke-width="2"/>');   // boot line
    out.push('<path d="M204 292 Q470 306 720 290 L720 306 Q470 322 204 306 Z" fill="rgba(0,0,0,.16)"/>');
    out.push('<path d="M340 316 A30 30 0 0 1 400 316" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="4"/>');
    out.push('<path d="M540 316 A30 30 0 0 1 600 316" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="4"/>');
    if (charging) {
      var anim = reduced() ? "" : ' class="tesla-flow"';
      out.push('<path d="M470 330 Q470 300 470 288" fill="none" stroke="#39d353" stroke-width="5" stroke-linecap="round"' + anim + '/>');
      out.push('<circle cx="470" cy="282" r="7" fill="#39d353" style="filter:drop-shadow(0 0 6px #39d353)"/>');
    }
    out.push(wheel(252, 312, 50, dark));
    out.push(wheel(672, 312, 50, dark));
    return out.join("");
  }
  /** The render as an SVG string. o = {paint: "#hex", angle, dark, charging, w (view-box width in px)}. */
  T.render = function (o) {
    var dark = !!o.dark, paint = o.paint || PAINTS[0][1], charging = !!o.charging;
    var inner = o.angle === "rear" ? rearMarkup(paint, dark, charging) : frontMarkup(paint, dark, charging);
    var mirror = o.angle === "right" ? ' transform="translate(' + W + ',0) scale(-1,1)"' : "";
    return '<svg viewBox="0 0 ' + W + " " + H + '" style="width:' + (o.w || 100) + '%;height:auto;display:block;overflow:visible" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' +
      '<ellipse cx="460" cy="331" rx="335" ry="20" fill="rgba(0,0,0,' + (dark ? .34 : .16) + ')"' + (mirror ? ' transform="translate(' + W + ',0) scale(-1,1)"' : "") + '/>' +
      '<g' + mirror + '>' + inner + '</g></svg>';
  };
  /* the charging animation (subtle; disabled under reduced motion via T.render) */
  try {
    var style = document.createElement("style");
    style.textContent = ".tesla-flow{stroke-dasharray:14 10;animation:teslaflow 1.1s linear infinite}@keyframes teslaflow{to{stroke-dashoffset:-48}}@media (prefers-reduced-motion: reduce){.tesla-flow{animation:none}}";
    document.head.appendChild(style);
  } catch (e) {}
})();
