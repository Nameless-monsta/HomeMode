/* Settings → Guest Mode (HomeMode 1.2.0): the owner's side of Guest Mode.
   The owner PIN, entering Guest Mode on this display, the per-display allowlists (what the gateway will serve a guest), the automatic
   return after inactivity, and the registry of displays. The gateway enforces everything; this page only writes policy through it.
   When no PIN is configured nothing is enforced and the page says so: Guest Mode is then a limited display mode. */
(function () {
  "use strict";
  var RW = window.RW, U = RW.SettingsUI, H = RW.Home, esc = RW.esc, App = RW.App, A = RW.Access;
  if (!U || !A) return;
  var LISTS = A.LISTS, BOOLS = A.BOOLS;
  var ACTIONS = ["light.turn_on", "light.turn_off", "light.toggle", "switch.turn_on", "switch.turn_off", "switch.toggle", "input_boolean.turn_on", "input_boolean.turn_off", "input_boolean.toggle",
    "fan.turn_on", "fan.turn_off", "fan.toggle", "fan.set_percentage", "climate.set_temperature", "climate.set_hvac_mode", "cover.open_cover", "cover.close_cover", "cover.stop_cover", "cover.set_cover_position",
    "lock.lock", "lock.unlock", "scene.turn_on", "script.turn_on", "automation.trigger", "button.press", "vacuum.start", "vacuum.stop", "vacuum.return_to_base", "humidifier.set_humidity", "valve.open_valve", "valve.close_valve"];
  var BOOL_TEXT = { media: ["Media and playback", "Media players, playback and artwork"], photos: ["Photos", "Photo faces and albums"], news: ["News", "Headlines and saved stories"],
    automations: ["Scenes and automations", "Only scenes and automations listed under devices"], search: ["Search and browsing", "Safari and arbitrary web browsing"], assistant: ["Assistant", "Assist commands and push to talk"],
    notifications: ["Notifications", "Home Assistant notifications and the doorbell"], cameras: ["Cameras", "Camera pictures and streams"], intercom: ["Intercom", "Intercom calls"],
    calendar: ["Calendar", "Calendars and events"], reminders: ["Reminders", "To-do lists"] };
  function names(kind, key) {
    try {
      if (kind === "apps") return RW.apps ? Object.keys(RW.apps()).filter(function (id) { return !RW.apps()[id].hidden; }).map(function (id) { return [id, RW.apps()[id].title]; }) : [];
      if (kind === "faces") return (RW.FaceKinds ? RW.FaceKinds.all : []).map(function (k) { return [k, RW.FaceKinds.title(k)]; });
      if (kind === "widgets") return A.widgetCatalog();
      if (kind === "rooms") return (H.rooms || []).map(function (r) { return [r.id, r.name]; });
      if (kind === "devices") return Object.keys(H.states || {}).filter(function (k) { return !/^(sensor\.time|sensor\.date|sun\.|weather\.|media_player\.|camera\.|calendar\.|todo\.)/.test(k); }).slice(0, 400).map(function (k) { return [k, (H.states[k].attributes || {}).friendly_name || k]; });
      if (kind === "actions") { var out = []; ACTIONS.forEach(function (x) { out.push([x, x.replace(".", " · ").replace(/_/g, " ")]); }); return out; }
    } catch (e) { return []; }
    return [];
  }
  function policy(st) { return A.normalise((A.restricted() ? A.policy : A.savedPolicy) || A.DEFAULT_POLICY); }
  function setPolicy(st, p, done) {
    if (A.pinSet) {
      A.askPin({ title: RW.tr("Owner PIN"), check: function (pin, ok) { A.setPolicy(p, pin, function (code) { ok(code === 200, code === 429 ? RW.tr("Too many attempts. Wait a minute.") : null); done(code === 200); }); } });
    } else A.setPolicy(p, "", function (code) { done(code === 200); });
  }
  /** A checkbox layer for one allowlist. */
  function listEditor(st, kind, title) {
    var all = names(kind, kind), cur = policy(st)[kind].slice(), done = false;
    var layer = App.morph(null, "#f2f2f7", true, function (inner, l) {
      var m = Math.min(RW.W, RW.H), tsz = m * 0.02;
      inner.appendChild(RW.topBar(title, false, function () { l.close(); }));
      var scroll = RW.el("div", "st-scroll hv-pol-list"); scroll.style.cssText = "position:absolute;top:" + RW.px(m * 0.12) + ";bottom:0;left:0;right:0;overflow:auto;padding:" + RW.px(m * 0.02) + " " + RW.px(m * 0.06) + ";-webkit-overflow-scrolling:touch";
      function draw() {
        scroll.innerHTML = U.group(null, all.length ? all.map(function (x) { var on = cur.indexOf(x[0]) >= 0; return U.line(U.label(x[1]) + '<button type="button" class="st-sw hv-toggle' + (on ? " on" : "") + '" data-pol="' + esc(x[0]) + '" role="switch" aria-checked="' + on + '" aria-label="' + esc(x[1]) + '"></button>'); }).join(U.sep()) : U.line(U.label(RW.tr("Nothing to choose yet"))), RW.tr("Allowed in Guest Mode. Everything else is refused by the gateway, whatever the page asks for."));
      }
      draw();
      scroll.addEventListener("click", function (e) {
        var b = e.target.closest("[data-pol]"); if (!b) return; e.stopPropagation();
        var i = cur.indexOf(b.getAttribute("data-pol")); if (i >= 0) cur.splice(i, 1); else cur.push(b.getAttribute("data-pol"));
        var p = policy(st); p[kind] = cur; setPolicy(st, p, function () {}); draw();
      });
      inner.appendChild(scroll);
      l.name = "guestPolicyList"; l.down = function () { return null; };
    });
    layer.open();
  }
  function guestAction(text, attr, colour) {   // rows that act need the button semantics a touch user expects
    return U.line(U.label(text, colour || U.S.blue), ' ' + attr + ' role="button" tabindex="0"');
  }
  function pinRows(st) {
    var rows = [];
    rows.push(guestAction(A.pinSet ? RW.tr("Change owner PIN") : RW.tr("Set owner PIN"), 'data-guest="pin"', A.pinSet ? null : U.S.blue));
    return U.group(RW.tr("Owner PIN"), rows.join(U.sep()),
      RW.tr("With a PIN, the gateway serves every display it has not verified as a guest: only the allowed data, subscriptions and commands arrive. Exit Guest Mode or change a policy only with the PIN. The Home Assistant administrator session stays the trust root: an administrator can reach Home Assistant directly, so Guest Mode is a display restriction inside that boundary."));
  }
  RW.registerSettingsPage({
    id: "guestMode", title: RW.tr("Guest Mode"), symbol: "person.2", tint: "#ff9500", after: "displayProtection",
    keywords: "guest mode pin kiosk allowlist policy visitor restricted limited display",
    build: function (st) {
      var p = policy(st), restricted = A.restricted();
      var html = "";
      if (!A.pinSet) html += U.group(null, U.badge("exclamationmark.triangle", "#ff9500", RW.tr("Limited display mode"), RW.tr("No owner PIN is set, so the gateway enforces nothing. Guest Mode only hides items on this display until a PIN is configured.")));
      if (restricted) html += U.group(RW.tr("This display"), guestAction(RW.tr("Exit Guest Mode"), 'data-guest="exit"', U.S.blue) + U.sep() + U.line(U.label(RW.tr("Mode")) + U.value(A.mode === "untrusted" ? RW.tr("Not verified") : RW.tr("Guest"))) + (A.pinSet ? U.sep() + guestAction(RW.tr("Verify this display"), 'data-guest="trust"') : ""), RW.tr("Leaving Guest Mode needs the owner PIN. Identity is never inferred from occupancy or sensors."));
      html += pinRows(st);
      html += U.group(RW.tr("This display"), (!restricted ? guestAction(RW.tr("Enter Guest Mode"), 'data-guest="enter"', U.S.blue) + U.sep() : "") + U.row(RW.tr("Return to Guest Mode after inactivity"), U.popUp("guestAuto", (A.autoReturn() ? A.autoReturn() + " " + RW.tr("min") : RW.tr("Off")))), RW.tr("When the owner has not touched the display for this long, it goes back to Guest Mode with the policy below. Off by default."));
      var bools = BOOLS.filter(function (k) { return BOOL_TEXT[k]; }).map(function (k) { return U.line(U.label(RW.tr(BOOL_TEXT[k][0])) + '<button type="button" class="st-sw hv-toggle' + (p[k] ? " on" : "") + '" data-polb="' + k + '" role="switch" aria-checked="' + p[k] + '" aria-label="' + esc(RW.tr(BOOL_TEXT[k][0])) + '"></button>'); }).join(U.sep());
      html += U.group(RW.tr("Private content hidden in Guest Mode unless allowed"), bools, RW.tr("Photos, calendar, reminders, media, cameras, location, Tesla, locks, alarms, garage, settings, browsing, assistant commands and automations are hidden by default."));
      html += U.group(RW.tr("Allowlists"), LISTS.map(function (k) { var n = p[k].length; return U.line(U.label(RW.tr(k.charAt(0).toUpperCase() + k.slice(1))) + U.value(n ? (n === 1 ? RW.tr("1 item") : n + " " + RW.tr("items")) : RW.tr("None")), ' data-pollist="' + k + '" role="button" tabindex="0"'); }).join(U.sep()), RW.tr("Faces, apps, widgets, rooms, devices and actions a guest may use. Items outside these lists are refused by the gateway for data, subscriptions and commands."));
      html += U.group(RW.tr("Preview"), U.line(U.label(RW.tr("Guests see")) + U.value(p.faces.join(", ") + " · " + p.apps.join(", "))), RW.tr("What a guest sees on this display with the policy above. The lists are the source of truth; this is a summary."));
      var sum = RW.Access.summaryCache, dl = sum && sum.displays ? sum.displays.map(function (d) { return U.line(U.label(esc(d.name || d.id.slice(0, 8)) + (d.id === A.display ? " (" + RW.tr("this display") + ")" : "")) + U.value(d.mode === "owner" ? RW.tr("Owner") : d.mode === "guest" ? RW.tr("Guest") : RW.tr("Not verified"))); }).join(U.sep()) : esc(RW.tr("Loading…"));
      html += U.group(RW.tr("Displays"), '<div data-guest-list="1">' + dl + '</div>', RW.tr("Every display HomeMode has opened: owner displays verified with the PIN and displays in Guest Mode."));
      if (!st.hmSummaryLoaded) { st.hmSummaryLoaded = true; setTimeout(RW.Access.loadSummary, 50); }   // once per open, not per redraw
      return html;
    },
    onClick: function (e, st, redraw) {
      var t = e.target.closest("[data-guest],[data-polb],[data-pollist],[data-pop]");
      if (!t) return false;
      var act = t.getAttribute("data-guest"), p = policy(st);
      function after(code) { redraw(); if (code !== 200 && code !== 403) RW.Access.deny(code); }
      if (act === "pin" && A.pinSet) {   // changing the PIN: verify the current PIN first, then choose the new one
        var change = false, currentPin = "";
        A.askPin({ title: RW.tr("Current owner PIN"), check: function (current, ok) {
          currentPin = current; A.trust(current, A.name, function (code) { ok(code === 200); if (code === 200) change = true; });
        }, didClose: function () {
          if (change) A.askPin({ title: RW.tr("Choose a PIN"), check: function (pin, ok) { A.setup(pin, currentPin, function (code) { ok(code === 200); after(code); }); } });
        }});
        return true;
      }
      if (act === "pin") { A.askPin({ title: RW.tr("Choose a PIN"), check: function (pin, ok) { A.setup(pin, "", function (code) { ok(code === 200, code === 403 ? RW.tr("That did not work. Try another PIN.") : null); after(code); }); } }); return true; }
      if (act === "exit") { A.askExit(function (code) { after(code); }); return true; }
      if (act === "trust") { A.askTrust(function (code) { after(code); }); return true; }
      if (act === "enter") { A.enter(p, function (code) { after(code); }); return true; }
      if (t.hasAttribute("data-polb")) { var k = t.getAttribute("data-polb"); p[k] = !p[k]; setPolicy(st, p, function () { redraw(); }); return true; }
      if (t.hasAttribute("data-pollist")) { listEditor(st, t.getAttribute("data-pollist"), RW.tr("Allowlist")); return true; }
      if (t.getAttribute("data-pop") === "guestAuto") {
        U.openMenu(t, [["0", RW.tr("Off")], ["1", RW.tr("1 min")], ["5", "5 " + RW.tr("min")], ["15", "15 " + RW.tr("min")], ["30", "30 " + RW.tr("min")], ["60", "60 " + RW.tr("min")]], t.textContent, function (v) { A.setAutoReturn(+v); redraw(); });
        return true;
      }
      return false;
    }
  });
  RW.Access.loadSummary = function () { A.summary(function (o) { if (!o) return; RW.Access.summaryCache = o; var l = RW.Settings && RW.Settings.layer(); if (l && l.refresh) l.refresh(); }); };
})();
