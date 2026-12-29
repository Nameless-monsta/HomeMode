/* HomeMode system controls — grouped settings, switches, and captions.
   Preserves all existing RW / SoundPrefs / HomeAlerts / SystemSettings APIs and HA bindings. */
(function (RW) {
  "use strict";
  var U = RW.SettingsUI, H = RW.Home, esc = RW.esc, App = RW.App;

  function section(title, body, note) { return U.group(title, body, note || null); }
  function button(label, attr) { return '<button type="button" class="hv-sys-button" ' + attr + '>' + esc(label) + '</button>'; }
  function actionRow(label, attr) { return '<div class="hv-sys-row-action">' + button(label, attr) + '</div>'; }
  function select(key, items, value) {
    return '<select class="hv-sys-select" data-system-pref="' + esc(key) + '">' +
      items.map(function (x) {
        return '<option value="' + esc(x[0]) + '"' + (x[0] === value ? ' selected' : '') + '>' + esc(x[1]) + '</option>';
      }).join("") +
    '</select>';
  }
  function slider(key, value) {
    var pct = Math.round(Math.max(0,Math.min(1,value)) * 100), light=key==="displayDim";
    return '<div class="hv-sys-slider"><span class="hv-sys-slider-icon" aria-hidden="true">'+RW.icon(light?"sun.min":"speaker.fill",17)+'</span><input aria-label="' + esc(RW.tr(key === "alertVolume" ? "Alerts and system sounds" : key === "alarmVolume" ? "Alarms and timers" : "Display brightness")) + '" type="range" min="0" max="100" step="1" data-system-pref="' + esc(key) + '" value="' + pct + '" style="--hv-range:'+pct+'%"><span class="hv-sys-slider-icon" aria-hidden="true">'+RW.icon(light?"sun.max.fill":"speaker.wave.2.fill",20)+'</span><output>' + pct + '%</output></div>';
  }

  /* Accessible HomeMode switch; state is persisted in the existing preferences. */
  function iosSwitch(attr, checked, label) {
    return '<button type="button" role="switch" aria-checked="' + (!!checked) + '" aria-label="' + esc(label || "") + '" class="st-sw hv-toggle' + (checked ? ' on' : '') + '" ' + attr + '>' +
      '<span class="hv-toggle-track"><i></i></span></button>';
  }

  var defaults = { alertVolume: 0.65, alarmVolume: 0.8, match: true, silent: false, notifications: true, critical: true, soundSensor: "", intercomScript: "" };
  var Sound = RW.SoundPrefs = {
    get: function () {
      var p = RW.load("systemSound", {}) || {}, o = {};
      Object.keys(defaults).forEach(function (k) { o[k] = p[k] === undefined ? defaults[k] : p[k]; });
      return o;
    },
    set: function (k, v) {
      if (!Object.prototype.hasOwnProperty.call(defaults, k)) return;
      var p = Sound.get();
      p[k] = v;
      RW.save("systemSound", p);
      if (RW.refreshRingVolume) RW.refreshRingVolume();
    },
    volume: function (type, critical) {
      var p = Sound.get();
      if (type === "alarm") return p.match ? p.alertVolume : p.alarmVolume;
      if (p.silent && !critical) return 0;
      return p.alertVolume;
    }
  };

  function toggle(k, label, value) {
    return U.row(label, iosSwitch('data-system-toggle="' + k + '"', value, label));
  }

  function register(id, title, symbol, tint, build, keywords) {
    RW.registerSettingsPage({
      id: id,
      title: title,
      symbol: symbol,
      tint: tint || "#007aff",
      keywords: keywords || title,
      build: build,
      onClick: function (e) {
        var b = e.target.closest("[data-system-toggle],[data-sound-test],[data-cc-open],[data-cc-action],[data-cc-reset],[data-intercom-test],[data-system-reload]");
        if (!b) return false;
        if (b.hasAttribute("data-system-toggle")) {
          var k = b.getAttribute("data-system-toggle");
          Sound.set(k, !Sound.get()[k]);
        }
        if (b.hasAttribute("data-sound-test") && RW.Display) {
          RW.Display.sound.prepare(true);
          RW.Display.sound.notify();
        }
        if (b.hasAttribute("data-cc-action")) RW.CC.editConfig(b.getAttribute("data-cc-group"), b.getAttribute("data-cc-id"), b.getAttribute("data-cc-action"));
        if (b.hasAttribute("data-cc-open")) RW.CC.edit();
        if (b.hasAttribute("data-cc-reset") && confirm(RW.tr("Restore default Control Center controls?"))) RW.CC.reset();
        if (b.hasAttribute("data-intercom-test")) Alerts.intercom();
        if (b.hasAttribute("data-system-reload") && confirm(RW.tr("Reload HomeMode on this display?"))) location.reload();
        return true;
      }
    });
  }

  register("controlCenter", RW.tr("Control Center"), "slider.horizontal.3", "#8e8e93", function () {
    return section(RW.tr("Available home controls"), actionRow(RW.tr("Open Control Center"), 'data-cc-open="1"'),
      RW.tr("Touch and hold a control to enter editing. Drag to move it, tap an empty slot to add one, or select a control to remove it.")) +
      section(null, actionRow(RW.tr("Restore default controls"), 'data-cc-reset="1"'),
      RW.tr("System controls may also be removed or rearranged."));
  }, "control center customize shortcut scene script automation add remove rearrange");

  register("sounds", RW.tr("Sounds"), "speaker.wave.2.fill", "#ff2d55", function () {
    var p = Sound.get();
    return section(RW.tr("Alerts and system sounds"), slider("alertVolume", p.alertVolume) + U.sep() + actionRow(RW.tr("Play test alert"), 'data-sound-test="1"'),RW.tr("Controls local notification and system sound volume.")) +
      section(RW.tr("Alarms and timers"),
        toggle("match", RW.tr("Match Alerts and System Sounds"), p.match) +
        (p.match ? "" : U.sep() + slider("alarmVolume", p.alarmVolume)) +
        U.sep()+U.row(RW.tr("Alarm volume"),U.value(Math.round(Sound.volume("alarm")*100)+"%")), RW.tr("Alarms and timers may use their own volume."))+
      section(null,toggle("silent",RW.tr("Silent Mode"),p.silent),RW.tr("Silent Mode mutes ordinary HomeMode alerts, not alarms or timers. Device-level mute and browser audio rules still apply."));
  }, "volume alarms timers silent alert audio reduce bass");

  register("notifications", RW.tr("Notifications"), "bell.badge.fill", "#ff3b30", function () {
    var p = Sound.get();
    return section(RW.tr("Home"),
      toggle("notifications", RW.tr("Show ordinary notifications"), p.notifications) + U.sep() +
      U.line(U.label(RW.tr("Home")) + U.value(RW.tr("Critical Alerts")), ' data-page="homeNotif" role="button" tabindex="0"'));
  }, "home critical notifications alerts");

  register("homeNotif", RW.tr("Home notifications"), "house.fill", "#ed931b", function () {
    var p = Sound.get();
    return section(RW.tr("Priority alerts"), toggle("critical", RW.tr("Critical Alerts"), p.critical),
      RW.tr("Critical alerts explicitly marked by your HA automation may play despite HomeMode silent mode. They cannot override iPad hardware mute or browser restrictions. Not a life-safety alarm."));
  }, "home critical notifications alerts");

  function entities(domain) {
    return [["", RW.tr("Not configured")]].concat(Object.keys(H.states || {}).filter(function (k) {
      return k.indexOf(domain + ".") === 0;
    }).map(function (k) {
      return [k, (H.states[k].attributes || {}).friendly_name || k];
    }));
  }

  register("weatherSettings", RW.tr("Weather"), "cloud.sun.fill", "#007aff", function () {
    return section(RW.tr("Forecast provider"), U.row(RW.tr("Weather entity"), select("weatherEntity", entities("weather"), RW.load("weatherEntity", ""))),
      RW.tr("Choose the Home Assistant entity used by the Weather app and its widgets. An unconfigured provider uses the first available weather entity."));
  }, "weather forecast location provider");

  register("profileDevice", RW.tr("Primary Device"), "iphone", "#8e8e93", function () {
    return section(RW.tr("Display preferences"), U.row(RW.tr("Device tracker"), select("profileDevice", entities("device_tracker"), RW.load("profileDevice", ""))),
      RW.tr("Optional association with an existing Home Assistant tracker. This does not change the device's permissions or network connection."));
  }, "profile device tracker");

  register("profileRecognition", RW.tr("Recognition & Presence"), "person.crop.circle", "#30b0c7", function () {
    var id = RW.load("profilePerson", ""), v = H.states[id];
    return section(RW.tr("Household presence"),
      U.row(RW.tr("Person"), select("profilePerson", entities("person"), id)) + U.sep() +
      U.row(RW.tr("Current status"), U.value(v ? RW.tr(String(v.state).replace(/_/g," ")) : RW.tr("Not configured"))),
      RW.tr("Uses Home Assistant presence only. There is no facial or microphone recognition."));
  }, "profile person presence");

  register("accessibility", RW.tr("Accessibility"), "accessibility", "#007aff", function () {
    var r = document.documentElement;
    var reduceOn = r.classList.contains("reduce");
    var contrastOn = r.classList.contains("hv-high-contrast");
    var ts = RW.load("textSize", 0);
    return section(RW.tr("Vision"),
      U.row(RW.tr("Reduce Motion"), iosSwitch('data-accessibility="reduce"', reduceOn, RW.tr("Reduce Motion"))) + U.sep() +
      U.row(RW.tr("High Contrast"), iosSwitch('data-accessibility="contrast"', contrastOn, RW.tr("High Contrast"))) + U.sep() +
      U.row(RW.tr("Text Size"), '<span class="hv-textsize">' + RW.icon("textformat.size.smaller", 15) +
        '<input aria-label="' + esc(RW.tr("Text Size")) + '" type="range" min="0" max="3" step="1" data-system-pref="textSize" value="' + ts + '" style="--hv-range:' + Math.round(ts / 3 * 100) + '%">' +
        RW.icon("textformat.size.larger", 19) + '</span>'),
      RW.tr("Scales the interface text on this display. Pinch-zoom is off in kiosk mode, so Text Size is this display's equivalent of Larger Text."));
  }, "accessibility voiceover zoom display text size motion contrast touch");

  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-accessibility]");
    if (!t) return;
    var k = t.getAttribute("data-accessibility"),
      r = document.documentElement,
      c = k === "reduce" ? "reduce" : "hv-high-contrast",
      on = !r.classList.contains(c);
    RW.toggleClass(r, c, on);
    RW.save(k === "reduce" ? "reduce" : "highContrast", on);
    t.classList.toggle("on", on);
    t.setAttribute("aria-checked", String(on));
  });
  if (RW.load("highContrast", false)) document.documentElement.classList.add("hv-high-contrast");

  var Alerts = RW.HomeAlerts = {
    intercom: function () {
      var id = Sound.get().intercomScript;
      var e = H.states[id];
      if (id && id.indexOf("script.") === 0 && e && H.ha && e.state !== "unavailable") {
        H.ha.call("script", "turn_on", id);
        return true;
      }
      RW.Settings.open("homeAlerts");
      return false;
    }
  };

  register("homeAlerts",RW.tr("Home Accessory Alerts"),"house.fill","#f19518",function(){
    var p=Sound.get();
    return section(null,U.line(U.squircle("waveform","#f19518")+U.label(RW.tr("Sound Recognition"))+U.value(RW.tr(p.soundSensor?"Configured":"Not configured"))+RW.icon("chevron.right",13),' data-page="soundRecognition" role="button" tabindex="0"')+U.sep(42)+
      U.line(U.squircle("speaker.wave.2.fill","#f19518")+U.label(RW.tr("Intercom"))+U.value(RW.tr(p.intercomScript?"Configured":"Not configured"))+RW.icon("chevron.right",13),' data-page="intercom" role="button" tabindex="0"')+
      U.sep(42)+U.line(U.label(RW.tr("Screen & Doorbell"))+RW.icon("chevron.right",13),' data-page="screen" role="button" tabindex="0"'));
  },"sound recognition intercom home accessory alerts");
  register("soundRecognition",RW.tr("Sound Recognition"),"waveform","#f19518",function(){
    var p=Sound.get();return section(null,U.row(RW.tr("Detection sensor"),select("soundSensor",entities("binary_sensor"),p.soundSensor)),RW.tr("Use a Home Assistant binary sensor that detects sound. HomeMode does not record or classify microphone audio."));
  },"sound recognition detection sensor");
  register("intercom",RW.tr("Intercom"),"speaker.wave.2.fill","#f19518",function(){
    var p=Sound.get();return section(null,U.row(RW.tr("Intercom script"),select("intercomScript",entities("script"),p.intercomScript))+U.sep()+actionRow(RW.tr("Run intercom script"),'data-intercom-test="1"'+(!p.intercomScript?" disabled":"")),RW.tr("Assign a Home Assistant script that handles announcements on your speakers."));
  },"intercom announcement script");
  register("connectivity", RW.tr("Connectivity"), "wifi", "#007aff", function () {
    return section(RW.tr("Home Assistant"),
      U.row(RW.tr("Status"), U.value(RW.tr(H.status || "Connecting"))) + U.sep() +
      U.row(RW.tr("Home"), U.value(H.name || "Home")) + U.sep() +
      U.line(U.label(RW.tr("Connection settings")), ' data-page="home" role="button" tabindex="0"')) +
      section(RW.tr("Display network"),
        U.row(RW.tr("Network"), U.value(navigator.onLine === false ? RW.tr("Offline") : RW.tr("Online"))) + U.sep() +
        U.row(RW.tr("Bluetooth"), U.value(RW.tr("Managed on device"))),
        RW.tr("Wi-Fi networks, Bluetooth pairing and physical radio switches are managed by the device or Home Assistant integration, not this web dashboard."));
  }, "wi-fi wifi bluetooth network connectivity");

  register("softwareUpdate", RW.tr("Software Update"), "arrow.triangle.2.circlepath", "#8796a0", function () {
    var matches=Object.keys(H.states||{}).filter(function(k){var a=H.states[k].attributes||{};return k.indexOf("update.")===0&&/(homeview[ _-]*os|home[ _-]*mode)/i.test(k+" "+(a.friendly_name||"")+" "+(a.title||""));});
    var available=matches.map(function(k){var st=H.states[k],a=st.attributes||{};return U.row(a.friendly_name||k,U.value(st.state==="on"?(a.latest_version||RW.tr("Update available")):st.state==="off"?RW.tr("No update reported"):RW.tr("Status unavailable")));}).join(U.sep());
    return '<div class="hv-version-hero"><img src="img/icon-180.png" alt=""><strong>' + esc(RW.tr("Version")) + ' ' + esc(RW.version || "1.0.0") + '</strong><span>' + esc(RW.tr("Installed version")) + '</span></div>' +
      section(RW.tr("Updates"),(available||U.line(U.label(RW.tr("Check for updates in Home Assistant"))))+
        (RW.SettingsExternalLink?RW.SettingsExternalLink("Open Home Assistant updates","/config/updates"):""),RW.tr("Install updates using Home Assistant's add-on management. HomeMode does not install updates from the browser."))+
      section("Assistant",U.line(U.label("Siri Island · Luke Vink · AGPL-3.0-only"))+
        '<a style="display:block;padding:16px;color:inherit" href="siri/source.zip" download="Siri-Island-source.zip">Download source and licences</a>')+
      section(null,'<a class="hv-settings-deeplink" href="https://github.com/Nameless-monsta/HomeMode" target="_blank" rel="noopener noreferrer">'+esc(RW.tr("Visit HomeMode on GitHub"))+RW.icon("arrow.up.right",14)+'</a>',RW.tr("The public repository is pending publication."))+
      section(null,actionRow(RW.tr("Reload dashboard"),'data-system-reload="1"'));
  }, "software update version build");
  register("privacy", RW.tr("Privacy"), "lock.fill", "#007aff", function () {
    return section(RW.tr("Local data"),
      U.row(RW.tr("Face layouts and controls"), U.value(RW.tr("This browser"))) + U.sep() +
      U.row(RW.tr("Profile and photos"), U.value(RW.tr("Home Assistant"))),
      RW.tr("Home-wide settings and permissions are managed in Home Assistant.")) +
      section(RW.tr("Access"), U.row(RW.tr("Home Assistant"), U.value(RW.tr("Administrator ingress"))),
      RW.tr("Normal browser, HA, and device permissions remain in effect."));
  }, "privacy permissions home app");

  /* Text Size (HIG audit A-AC-01): the display's Dynamic Type. Scales reading text via --hv-type;
     pinch-zoom stays off in kiosk mode by design and the row's note says so. index.html applies the
     saved value before first paint. */
  var TEXT_SCALES = [1, 1.12, 1.25, 1.5];
  function applyTextSize(i) {
    document.documentElement.style.setProperty("--hv-type", String(TEXT_SCALES[i] || 1));
  }
  applyTextSize(RW.load("textSize", 0));

  document.addEventListener("input", function (e) {
    var k = e.target.getAttribute && e.target.getAttribute("data-system-pref");
    if (["alertVolume", "alarmVolume", "displayDim", "textSize"].indexOf(k) < 0) return;
    if (k === "textSize") {
      var ti = Math.max(0, Math.min(3, +e.target.value));
      RW.save("textSize", ti);
      applyTextSize(ti);
      if (e.target.style && e.target.style.setProperty) e.target.style.setProperty("--hv-range", Math.round(ti / 3 * 100) + "%");
      return;
    }
    var v = Math.max(0, Math.min(1, +e.target.value / 100));
    if (k === "displayDim") App.setDim((1 - v) * 0.7);
    else Sound.set(k, v);
    if(e.target.style&&e.target.style.setProperty)e.target.style.setProperty("--hv-range",Math.round(v*100)+"%");
    var out = e.target.parentNode.querySelector("output");
    if (out) out.textContent = Math.round(v * 100) + "%";
  });

  document.addEventListener("change", function (e) {
    var k = e.target.getAttribute && e.target.getAttribute("data-system-pref");
    if (k === "soundSensor" || k === "intercomScript") Sound.set(k, e.target.value);
    if (k === "weatherEntity") { RW.save(k, e.target.value); if (H.ha) H.loadWeather(); }
    if (k === "profileDevice" || k === "profilePerson") RW.save(k, e.target.value);
  });

  RW.SystemSettings = {
    brightness: function () {
      return section(RW.tr("Display brightness"), slider("displayDim", 1 - RW.load("dim", 0) / 0.7),
        RW.tr("Adjusts the dashboard dimming overlay. Physical backlight control depends on the display hardware."));
    }
  };

  var changed = H.changed;
  H.changed = function (d) {
    var r = changed.apply(this, arguments),
      p = Sound.get(),
      s = d && d.new_state,
      old = d && d.old_state;
    if (d && p.soundSensor && d.entity_id === p.soundSensor && s && s.state === "on" && old && old.state === "off" && RW.Display && RW.Display.banner) {
      RW.Display.banner.post({ title: RW.tr("Sound detected"), body: (s.attributes || {}).friendly_name || p.soundSensor, symbol: "waveform", sound: true });
    }
    return r;
  };
})(window.RW);