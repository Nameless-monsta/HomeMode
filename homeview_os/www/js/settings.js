/* HomeMode settings: single-page navigation, shared profile and local preferences. */
(function () {
  "use strict";
  var RW = window.RW, App = RW.App, Home = RW.Home, px = RW.px, icon = RW.icon, esc = RW.esc;
  // CSS-pixel typography and controls, independent of the clock-face stage scale.
  var S = { grey:"var(--hv-secondary)",sep:"var(--hv-separator)",chevron:"var(--hv-secondary)",field:"var(--hv-field)",blue:"var(--hv-accent)",green:"var(--system-green)",text:17,footer:13,section:15,value:15,row:48,navRow:48,icon:26,iconRadius:7,iconGlyph:17,radius:16,pad:15,gap:19,largeTitle:26 };
  function settingsLayout(W,H,scale,isPortrait) {
    var width=W*scale;
    return {compact:true,rail:width,width:width,height:H*scale,content:Math.min(width,880)};
  }
  function csspx(n){return n+"px";}
  var PAGES = {
    general: {title:RW.tr("General"),symbol:"gearshape.fill",tint:"#777b85",keywords:"system home assistant connection language performance about version"},
    surfaces: {title:RW.tr("Tile & icon appearance"),symbol:"paintbrush.fill",tint:"#855ca8",keywords:"tint clear dark default color hue saturation intensity widget icon tile appearance"},
    people: {title:RW.tr("People"),symbol:"person.2.fill",tint:"#1db85e",keywords:"profile residents presence people home assistant person household"},
    profile: { title: RW.tr("Profile"), symbol: "person.fill", tint: "#607d8b", keywords: "profile name photo avatar picture display" },
    appearance: { title: RW.tr("Appearance"), symbol: "circle.lefthalf.filled", tint: "#167ee6", keywords: "theme light dark system accent colour color contrast style frosted glass solid motion" },
    home: { title: RW.tr("Home Assistant"), symbol: "house.fill", tint: "rgb(255,149,0)", keywords: "home assistant sign in token network server connect ingress bridge" },
    assistant: { title: window.RW.tr("Voice & Assistant"), symbol: "waveform", tint: "rgb(175,82,222)", keywords: "voice siri hey rehome listen listening assist conversation agent claude chatgpt api key model answers microphone" },
    faces: { title: window.RW.tr("Faces"), symbol: "clock.fill", tint: "rgb(50,173,230)", keywords: "photos customize cycle rotate widgets wallpaper" },
    display: { title: window.RW.tr("Display & Brightness"), symbol: "sun.max.fill", tint: "rgb(0,122,255)", keywords: "display night mode clock time format 12 24 hour am pm brightness red dark style liquid glass frosted flat solid motion reduce pixel shift image retention burn in protection" },
    // Settings → Display & Brightness → Display Protection, and the setup step after Appearance: the same page (RW.PixelShift)
    displayProtection: { title: RW.tr("Display Protection"), symbol: "arrow.up.and.down.and.arrow.left.and.right", tint: "rgb(50,173,230)", keywords: "pixel shift image retention burn in protection display move screen subtle standard enhanced" },
    apps: { title: window.RW.tr("Apps"), symbol: "square.grid.2x2.fill", tint: "rgb(88,86,214)", keywords: "apple app open guided access" },
    music: { title: RW.tr("Music"), symbol: "music.note", tint: "rgb(250,45,72)", keywords: "music spotify apple music tidal deezer youtube amazon music assistant sonos account sign in connect speaker source qr phone" },
    speaker: { title: window.RW.tr("Speaker"), symbol: "speaker.wave.2.fill", tint: "rgb(255,45,85)", keywords: "airplay homepod output music sound audio spoken answers" },
    performance: { title: window.RW.tr("Performance"), symbol: "gauge.with.dots.needle.67percent", tint: "rgb(142,142,147)", keywords: "frame rate fps dropped slow" },
    about: { title: window.RW.tr("About"), symbol: "info.circle.fill", tint: "#2D4051", keywords: "version sample data demo classic mode walkthrough setup" }
  };
  var GROUPS = [["home"], ["assistant"], ["appearance", "faces", "display"], ["apps", "music", "speaker"], ["performance", "about"]];

  function div(cls, html) { return RW.el("div", cls, html); }
  function f(sz) { return "font-size:" + Math.max(13,Math.min(24,sz)) + "px;"; }
  // Consistent HomeMode icon family: geometric line glyphs with semantic accents.
  var marks={
    "gearshape.fill":'<circle cx="12" cy="12" r="3"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3"/><circle cx="12" cy="12" r="8"/>',
    "person.fill":'<circle cx="12" cy="7" r="3.1"/><path d="M4.5 20v-2a7.5 7.5 0 0115 0v2"/>',
    "person.2.fill":'<circle cx="9" cy="7.5" r="3"/><path d="M2.5 20v-2a6.5 6.5 0 0113 0v2M16 5a3 3 0 010 6m1.5 3A5 5 0 0122 19v1"/>',
    "person.crop.circle":'<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="9" r="3"/><path d="M5.4 19a7 7 0 0113.2 0"/>',
    "circle.lefthalf.filled":'<circle cx="12" cy="12" r="9"/><path fill="currentColor" stroke="none" d="M12 3a9 9 0 010 18Z"/>',
    "sun.max.fill":'<circle cx="12" cy="12" r="4.5"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2m10-10 2-2"/>',
    "waveform":'<path d="M3 12h2m2-4v8m4-12v16m4-13v10m4-7v4h2"/>',
    "wifi":'<path d="M2 8a15 15 0 0120 0M5.5 11.5a10 10 0 0113 0M9 15a5 5 0 016 0"/><circle cx="12" cy="19" r="1" fill="currentColor"/>',
    "bluetooth":'<path d="M12 2v20l6-6-11-9m0 10L18 8z"/>',
    "bell.badge.fill":'<path d="M5 17h14l-2-3V9A5 5 0 007 9v5zM9 20h6"/><circle cx="19" cy="4.5" r="2.4" fill="currentColor" stroke="none"/>',
    "speaker.wave.2.fill":'<path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 010 8m3-11a10 10 0 010 14"/>',
    "house.fill":'<path d="M3 11l9-8 9 8v10H3zM9 21v-7h6v7"/>',
    "lock.fill":'<rect x="5" y="10" width="14" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 018 0v3m-4 4v3"/>',
    "square.grid.2x2.fill":'<rect x="3" y="3" width="7" height="7" rx="1.8"/><rect x="14" y="3" width="7" height="7" rx="1.8"/><rect x="3" y="14" width="7" height="7" rx="1.8"/><rect x="14" y="14" width="7" height="7" rx="1.8"/>',
    "info.circle.fill":'<circle cx="12" cy="12" r="9.5"/><path d="M12 10v7m0-10h.01"/>',
    "arrow.triangle.2.circlepath":'<path d="M4 12a8 8 0 0114-5l2 2m0-5v5h-5M20 12a8 8 0 01-14 5l-2-2m0 5v-5h5"/>',
    "globe":'<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.4" ry="9.5"/><path d="M3 12h18M5 7.5h14M5 16.5h14"/>',
    "photo.on.rectangle":'<rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><circle cx="8" cy="9" r="1.8"/><path d="M3 17l5-5 4 4 4-6 5.5 7"/>',
    "clock.fill":'<circle cx="12" cy="12" r="9.5"/><path d="M12 6v6l4 3"/>',
    "music.note":'<path d="M9 18V5l10-2v13M9 9l10-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="16" cy="16" rx="3" ry="2"/>',
    "iphone":'<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10 18h4"/>',
    "accessibility":'<circle cx="12" cy="4.5" r="2.2"/><path d="M3 9l9 2 9-2M12 11v5m0 0l-5 6m5-6 5 6"/>',
    "slider.horizontal.3":'<path d="M3 6h18M3 12h18M3 18h18"/><circle cx="8" cy="6" r="2" fill="currentColor"/><circle cx="16" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="18" r="2" fill="currentColor"/>',
    "doc.text":'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    "airplay":'<rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M7 21l5-8 5 8z"/>',
    "arrow.clockwise":'<path d="M20 9a8.5 8.5 0 10.5 6M20 4v5h-5"/>',
    "arrow.counterclockwise":'<path d="M4 9a8.5 8.5 0 11-.5 6M4 4v5h5"/>'
  };
  function settingsGlyph(sym){return marks[sym]?'<svg class="hv-setting-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+marks[sym]+'</svg>':icon(sym,19);}
  function squircle(sym,tint,k) {
    if(sym==="rehome")return '<span class="st-ic st-ic-img"><img alt="" src="img/icon-152.png?v=5"></span>';
    return '<span class="st-ic" style="--hv-icon-accent:'+tint+'">'+settingsGlyph(sym)+'</span>';
  }
  function sep(leading) { return '<div class="st-sep" style="margin-left:' + csspx(leading || 0) + '"></div>'; }
  /** One inset group: optional header, the white card, the grey footer. */
  function group(header, rows, footer) {
    var ft = f(S.footer); // secondary copy remains legible without competing with the row label
    return '<div class="st-group">' + (header ? '<div class="st-gh" style="' + f(S.section) + 'padding:0 ' + csspx(S.pad) + ';margin-bottom:' + csspx(10) + '">' + esc(header) + '</div>' : "") +
      '<div class="st-card" >' + rows + '</div>' +
      (footer ? '<div class="st-gf" style="' + ft + 'padding:0 ' + csspx(S.pad) + ';margin-top:' + csspx(10) + '">' + esc(footer) + '</div>' : "") + '</div>';
  }
  function line(inner, attrs, minH) { return '<div class="st-line"' + (attrs || "") + ' style="--hv-row-min:' + csspx(Math.max(44,minH || S.row)) + '">' + inner + '</div>'; }
  function label(t, color) { return '<span class="st-tx ell" style="' + f(S.text) + (color ? "color:" + color : "") + '">' + esc(t) + '</span>'; }
  function value(t, color) { return '<span class="st-val" style="' + f(S.value) + "color:" + (color || S.grey) + '">' + esc(t) + '</span>'; }
  function row(t, trailing, attrs) { return line(label(t) + (trailing || ""), attrs); }
  function action(t, attr, color) { return line(label(t, color || S.blue), ' data-act="' + attr + '" role="button" aria-label="' + esc(t) + '"'); }
  /** iPadOS Settings' pop-up button: the choice in grey and ⌃⌄. */
  function popUp(id, current) { return '<button type="button" class="st-pop" data-pop="' + id + '"><span>' + esc(current) + '</span>' + icon("chevron.up.chevron.down", 13) + '</button>'; }
  function toggle(id, on) { return '<button type="button" class="st-sw hv-toggle' + (on ? " on" : "") + '" data-sw="' + esc(id) + '" role="switch" aria-checked="' + (!!on) + '" aria-label="' + esc(id) + '"' + (id === "wake-off" ? " disabled" : "") + '><span class="hv-toggle-track"><i></i></span></button>'; }
  function badge(sym, tint, title, detail) {
    return line(squircle(sym, tint) + '<span class="st-tx2" style="margin-left:' + csspx(12) + '"><span class="ell" style="' + f(S.text) + '">' + esc(title) + '</span><span class="ell" style="' + f(S.footer) + 'color:' + S.grey + ';margin-top:' + csspx(2) + '">' + esc(detail) + '</span></span>', "", 62);
  }

  /* ================= the pages ================= */
  function homePage() {
    var ha = Home.ha || {}, fake = !!ha.fake, live = Home.connected && !fake, n = 0, k;
    for (k in Home.states) n++;
    var rows = line('<span class="st-tx2"><span class="ell" style="' + f(S.text) + '">Home Assistant</span>' + (live ? '<span class="ell" style="' + f(S.footer) + 'color:' + S.grey + ';margin-top:' + px(2) + '">' + esc(Home.name + " · " + n + " entities") + '</span>' : "") + '</span>' +
      value(live ? window.RW.tr("In Use") : window.RW.tr("Not Connected"), live ? S.green : S.grey), "", 62);
    
    if (live) rows += sep() + row(window.RW.tr("Updates"), value(ha.viaBridge ? window.RW.tr("Every second (compatible)") : window.RW.tr("Live")));
    if (!Home.connected && Home.status) rows += sep() + line(label(RW.tr(Home.status), S.grey));
    var foot = "Connected locally through Home Assistant. Devices, rooms and scenes are discovered automatically. No cloud connection or separate sign-in is needed.";
    if (live) rows += sep() + row(RW.tr("Devices"), value(String(Home.deviceCount || 0))) + sep() + row(RW.tr("Entities"), value(String(n)));
    return group(null, rows, foot);
  }
  /* ---------- Style: Liquid Glass (frosted glass, highlights) or Flat (solid, opaque tiles and panels) ----------
     RW.load("style") = "flat" or null; ?style=flat|glass for screenshots. Flat sets html.style-flat (the solid colours, in
     faces.css and app.css) and html.flat (so nothing blurs). Per display: it is kept in this browser like the other settings. */
  RW.Style = {
    // Flat by itself when the iPad asks for more contrast (Settings → Accessibility → Increase Contrast), unless Liquid Glass
    // was chosen here on purpose (saved as "glass"; nothing saved means "not chosen")
    get: function () {
      var v = RW.params.style || RW.load("style", null);
      if (v === "flat") return "flat";
      if (v === "glass") return "glass";
      try { if (window.matchMedia && window.matchMedia("(prefers-contrast: more)").matches) return "flat"; } catch (e) {}
      return "glass";
    },
    set: function (v) { RW.save("style", v === "flat" ? "flat" : "glass"); RW.Style.apply(); },
    apply: function () {
      var root = document.documentElement, flat = RW.Style.get() === "flat";
      if(root.setAttribute)root.setAttribute("data-hm-finish",String(materialMode()));
      RW.toggleClass(root, "style-flat", flat);
      if (flat) RW.toggleClass(root, "flat", true);
      else if (!RW.classic && !(RW.load("glassUser", false) && RW.load("glass", null) === "flat")) {
        RW.toggleClass(root, "flat", false);
        if (RW.perf && !RW.load("glassUser", false)) RW.perf.decided = false;   // Automatic decides again
      }
    }
  };
  RW.Style.apply();
  try { var mqc = window.matchMedia && window.matchMedia("(prefers-contrast: more)"); if (mqc && mqc.addListener) mqc.addListener(function () { RW.Style.apply(); }); } catch (e) {}
  function glassMode() { var g = RW.params.glass || RW.load("glass", null); return RW.load("glassUser", false) ? (g === "flat" ? window.RW.tr("Flat") : window.RW.tr("Frosted")) : window.RW.tr("Automatic"); }
  function hour(h) { return RW.use24Hour() ? RW.pad2(h) + ":00" : ((h + 11) % 12 + 1) + ":00 " + (h < 12 ? "AM" : "PM"); }

  /* ---------- Night Mode (RW.NightMode in js/homeview-night-mode.js): Apple's StandBy night appearance ---------- */
  var NM_MODES = [["manual", "Manual"], ["schedule", "Scheduled"], ["sun", "Sunset to Sunrise"], ["entity", "Home Assistant Entity"]];
  function nm() { return RW.NightMode ? RW.NightMode.settings() : { enabled: false, mode: "manual", start: 22, end: 7, entity: null, intensity: 55, autoReturn: true, on: false, pinned: false }; }
  function nmSet(k, v) { if (RW.NightMode) RW.NightMode.set(k, v); }
  function nmModeName(m) { var f = NM_MODES.filter(function (x) { return x[0] === m; })[0]; return f ? RW.tr(f[1]) : RW.tr("Manual"); }
  function nmGroup() {
    var c = nm(), N = RW.NightMode;
    var active = !!(N && N.active()), enabled = c.enabled && (c.mode !== "manual" || c.on);
    var rows = row(RW.tr("Night Mode"), toggle("nmOn", enabled));
    if (!enabled) rows += sep() + line(label(RW.tr("Off"), S.grey), ' data-dim="1"');
    else {
      rows += sep() + row(RW.tr("Status"), value(RW.tr(active ? "Active now" : "Waiting for activation")).replace('class="st-val"', 'data-nm-status class="st-val"'));
      rows += sep() + row(RW.tr("Activation"), popUp("nmMode", nmModeName(c.mode)));
      if (c.mode !== "manual") rows += sep() + action(RW.tr(active ? "Turn Off Now" : "Turn On Now"), "nmToggle");
      if (c.mode === "schedule") rows += sep() + row(RW.tr("Starts"), popUp("nmStart", hour(c.start))) + sep() + row(RW.tr("Ends"), popUp("nmEnd", hour(c.end)));
      if (c.mode === "entity") {
        var opts = N ? N.entityOptions() : [], cur = opts.filter(function (o) { return o[1] === c.entity; })[0];
        rows += sep() + row(RW.tr("Trigger Entity"), popUp("nmEntity", cur ? cur[0] : RW.tr("Choose an entity")));
      }
      rows += sep() + row(RW.tr("Intensity"),
        '<div class="hv-sys-slider"><span class="hv-sys-slider-icon" aria-hidden="true">' + icon("sun.min", 17) + '</span>' +
        '<input aria-label="' + esc(RW.tr("Night Mode intensity")) + '" type="range" min="15" max="100" step="1" data-nm-intensity="1" value="' + c.intensity + '" style="--hv-range:' + c.intensity + '%"><span class="hv-sys-slider-icon" aria-hidden="true">' + icon("sun.max.fill", 20) + '</span><output>' + c.intensity + '%</output></div>');
      if (c.mode !== "manual") rows += sep() + row(RW.tr("Return to Normal Automatically"), toggle("nmAuto", c.autoReturn));
    }
    rows += sep() + action(RW.tr((RW.NightMode && RW.NightMode.previewing()) ? "Stop Night Mode Preview" : "Preview Night Mode"), "nmPreview");
    var foot;
    if (c.mode === "sun") foot = RW.tr("Sunset to sunrise follows Home Assistant's sun.sun entity. Night Mode dims the interface and renders it in red monochrome, like Apple's StandBy at night; the physical backlight stays with your display hardware.");
    else if (c.mode === "entity") foot = RW.tr("Night Mode is on while the selected entity is on. Use a Home Assistant input_boolean, a Companion-app sensor or your own automation. Night Mode dims the interface and renders it in red monochrome; the physical backlight stays with your display hardware.");
    else foot = RW.tr("Night Mode dims the interface and renders it in red monochrome, like Apple's StandBy at night, so a dark room stays dark. It adjusts this display's appearance; the physical backlight stays with your display hardware.");
    return group(RW.tr("Night Mode"), rows, foot);
  }
  function minutes(n) { return n >= 60 ? (n / 60) + " hour" + (n > 60 ? "s" : "") : n + " min"; }
  function materialMode() {
    return RW.Style.get() === "flat" || (RW.load("glassUser", false) && RW.load("glass", null) === "flat") ? 0 : RW.load("glassUser", false) ? 2 : 1;
  }
  function setMaterial(n) {
    RW.save("glassUser", n !== 1); RW.save("glass", n === 0 ? "flat" : null);
    if (n === 1 && RW.perf) RW.perf.decided = false;
    if (n === 1) { RW.save("style", null); RW.Style.apply(); }
    else RW.Style.set(n === 0 ? "flat" : "glass");
  }
  var MATERIALS = ["Solid", "Adaptive", "Frosted"];
  function appearancePage(state) {
    var mode = RW.Appearance.get(), accent = RW.Appearance.accent(), material = materialMode();
    var previews = ["light","dark","system"].map(function(v) {
      return '<button type="button" class="hv-mode-choice" data-appearance-choice="' + v + '" aria-pressed="' + (mode===v) + '"><span class="hv-mode-art hv-mode-' + v + '"><span class="hv-mode-mini"><b></b><i></i><i></i><i></i></span><span class="hv-mode-clock">'+esc(RW.clock(new Date()))+'</span><span class="hv-mode-tiles"><i></i><i></i><i></i><i></i></span></span><span>' + RW.tr(v.charAt(0).toUpperCase() + v.slice(1)) + '</span></button>';
    }).join("");
    var palette = RW.Appearance.colors.map(function(c) {
      return '<button type="button" data-accent="' + c.id + '" class="hv-accent-choice" aria-label="' + c.name + '" title="' + c.name + '" aria-pressed="' + (accent===c.id) + '"><span style="background:' + c.light + '"></span></button>';
    }).join("");
    var h = group(RW.tr("Interface"), '<div class="hv-mode-strip">' + previews + '</div>', RW.tr("Choose the display appearance, or follow the system."));
    h += group(RW.tr("Surface finish"), '<div class="hv-material-area"><div class="hv-material-preview" data-material="' + material + RW.tr('"><div class="hv-material-clock">HomeMode</div><div class="hv-material-widgets"><span></span><span></span><span></span></div></div><div class="hv-material-control"><label for="hv-material-slider">Material</label><strong data-material-label>') + RW.tr(MATERIALS[material]) + '</strong></div><input id="hv-material-slider" type="range" min="0" max="2" step="1" value="' + material + RW.tr('" aria-label="Surface finish" data-material-slider><div class="hv-material-scale"><span>Solid</span><span>Adaptive</span><span>Frosted</span></div></div>'), RW.tr("Adaptive uses the display’s performance and contrast settings. Older devices may render frosted surfaces as a tint."));
    h += group(RW.tr("Accent colour"), '<div class="hv-accent-strip">' + palette + '</div>', RW.tr("Applies to settings, selections and supported controls. Face colours stay independent."));
    if (state && state.embedded) return h; return h+group(RW.tr("Home surfaces"),navLinks(["wallpaper","surfaces","faces","photos"]));
  }
  function profile() { return RW.Profile.get(); }
  function avatar(p,large) { return '<span class="hv-profile-avatar">'+RW.Profile.avatar((large?64:32)/RW.S)+'</span>'; }
  function profileEditPage(st) {
    var p=profile(),busy=st.profileBusy?" disabled":"";
    return group(null,'<div class="hv-profile-edit">'+avatar(p,true)+'<strong>'+esc(p.name)+'</strong></div>'+
      sep()+line(label(RW.tr("Display name"))+RW.tr('<input class="st-input st-right hv-profile-name" type="text" maxlength="40" aria-label="Display name" data-profile-name value="')+esc(p.name)+'"'+busy+'>')+
      sep()+RW.tr('<div class="hv-profile-actions"><label class="hv-profile-upload">Choose photo<input type="file" accept="image/*" data-profile-photo')+busy+'></label>'+(p.photo?'<button type="button" data-act="profile-remove"'+busy+RW.tr('>Remove photo</button>'):'')+'</div>'+
      '<p class="hv-profile-status" role="status">'+esc(st.profileBusy?RW.tr("Saving to Home Assistant…"):st.profileError||st.profileStatus||"")+'</p>',
      RW.tr("Saved in Home Assistant app data and shared across authorized displays. This is not a Home Assistant user account."));
  }
  function profilePage(st) {
    var p=profile();
    return '<section class="hv-account-hero">'+avatar(p,true)+'<h3>'+esc(p.name)+'</h3></section>'+
      group(null,navLink("profileDevice")+sep(38)+navLink("profileEdit")+sep(38)+navLink("displayRoom"))+
      group(null,navLink("profileRecognition")+sep(38)+navLink("accessibility"),
        RW.tr("Presence and device associations come from Home Assistant. The dashboard does not identify people by face or voice.")); 
  }
  function voicePage(){return group(null,navLink("assistant"),RW.tr("Voice commands use Home Assistant Assist. Siri itself remains managed by your Apple device."));}
  function appsRootPage(){return appOpeningPage()+group(null,navLinks(["weatherSettings","music","speaker"]));}
  function displayPage() {
    var h = (RW.SystemSettings?RW.SystemSettings.brightness():"");
    if(RW.Display&&RW.Display.prefs) {
      var sleep=+RW.Display.prefs().sleepAfter||0,opts=[[0,RW.tr("Never")],[2,RW.tr("2 min")],[5,RW.tr("5 min")],[10,RW.tr("10 min")],[15,RW.tr("15 min")],[30,RW.tr("30 min")]];
      if(!opts.some(function(o){return o[0]===sleep;}))opts.push([sleep,sleep+" min"]);
      h+=group(null,row(RW.tr("Turn Off Display"),'<select class="hv-sys-select" aria-label="'+esc(RW.tr("Turn Off Display"))+'" data-display-sleep>'+opts.map(function(o){return '<option value="'+o[0]+'"'+(sleep===o[0]?' selected':'')+'>'+esc(o[1])+'</option>';}).join("")+'</select>'),RW.tr("After inactivity, HomeMode blacks out the dashboard. Tap to wake. Physical screen power is managed by your device."));
    }
    h+=group(null,row(RW.tr("Island"),toggle("islandEnabled",RW.load("islandEnabled",true)).replace('aria-label="islandEnabled"', 'aria-label="'+esc(RW.tr("Island"))+'"')),RW.tr("Show playback, charging and timers above the clock."));
    h+=pixelShiftGroup(false);
    h+=group(null,row(RW.tr("24-Hour Time"),toggle("hour24",RW.use24Hour())));
    h+=nmGroup();
    h += group(RW.tr("Motion"), row(window.RW.tr("Reduce Motion"), toggle("reduce", document.documentElement.classList.contains("reduce"))), window.RW.tr("Tiles stop wobbling while you arrange them."));
    return h+group(null,navLinks(["screen","accessibility"]));
  }
  /* ---------- Display Protection: Pixel Shift (RW.PixelShift, js/homeview-pixel-shift.js) ----------
     One per-display preference; the same rows in the setup step (embedded, after Appearance) and here. The interval is a
     sentence, not a control: Automatic is the only mode, so a selector would do nothing. */
  var PS_AMP = { subtle: "Subtle", standard: "Standard", enhanced: "Enhanced" };
  function ps() { return RW.PixelShift ? RW.PixelShift.settings() : { enabled: false, amplitude: "subtle" }; }
  function psName(id) { return RW.tr(PS_AMP[id] || "Subtle") + " ±" + (id === "enhanced" ? 6 : id === "standard" ? 4 : 2); }
  function psInterval() { var m = RW.PixelShift ? RW.PixelShift.minutes() : [2, 5]; return RW.tr("Automatic") + " · " + m[0] + "–" + m[1] + " min"; }
  function pixelShiftGroup(setup) {
    var c = ps(), rows = row(RW.tr("Pixel Shift"), toggle("psOn", c.enabled).replace('aria-label="psOn"', 'aria-label="' + esc(RW.tr("Pixel Shift")) + '"'));
    if (c.enabled) rows += sep() + row(RW.tr("Amount"), popUp("psAmp", psName(c.amplitude)));
    rows += sep() + row(RW.tr("Interval"), value(psInterval()));
    var foot = setup ? RW.tr("Recommended for displays that stay on for hours.") :
      RW.tr("Moves the whole picture by the chosen amount, in screen points (a pair of device pixels on a Retina display), at a random 2 to 5 minute interval. It waits while a finger is down, something is edited or typed, then carries on.") + " " +
      RW.tr("This may help reduce image retention when the same screen stays on for long periods. It cannot prevent burn-in.") +
      (RW.PixelShift && RW.PixelShift.reducedMotion && RW.PixelShift.reducedMotion() ? " " + RW.tr("Reduce Motion is on, so each move is a single step.") : "");
    return group(RW.tr("Display Protection"), rows, foot);
  }
  function performancePage() {
    var spans = RW.perf.spans.slice(-8).reverse(), rows = spans.map(function (s, i) { return (i ? sep() : "") + row(s.name.charAt(0).toUpperCase() + s.name.slice(1), value(s.fps + window.RW.tr(" fps · p95 ") + s.p95 + " ms")); }).join("");
    return group(window.RW.tr("Last Animations"), rows || line(label(window.RW.tr("Nothing measured yet"), S.grey)), window.RW.tr("Measured on this iPad while things move. When more than a fifth of the frames are late, the glass turns flat."));
  }
  /** The brand (kit v2, Mist Blue): the wordmark centred with its clear space, the tagline and the version, above About's groups. */
  function brandHead() {
    var wm = RW.brandWordmark ? RW.brandWordmark(300) : "";
    return '<div class="st-abouthead">' + wm + '<div style="' + f(22) + window.RW.tr('font-weight:600">Local home dashboard</div><div style="') + f(S.footer) + 'color:' + S.grey + ';margin:' + px(6) + ' 0 ' + px(26) + window.RW.tr('">Version ') + esc(RW.version || "1.2.2") + '</div></div>';
  }
  function aboutPage() {
    var pp=RW.Profile.get(),rows=row(RW.tr("Name"),value(pp.name),' data-page="profileEdit" role="button" tabindex="0"')+sep()+row(RW.tr("Room"),value(RW.load("displayRoomName",null)||RW.tr("Not configured")),' data-page="displayRoom" role="button" tabindex="0"')+sep()+row(RW.tr("Home"),value(Home.name||"Home"))+sep()+row(RW.tr("Model"),value(RW.tr("HomeMode web display")))+sep()+row(RW.tr("Version"),value(RW.version||"1.2.2"))+sep()+row(window.RW.tr("Data"), value(RW.tr("Home Assistant"))) + sep() +
      row(window.RW.tr("Mode"), value(RW.classic ? window.RW.tr("Classic (iOS ") + RW.ios + ")" : window.RW.tr("Standard")));
    return brandHead() + group(null, rows, RW.tr("HomeMode · Home Assistant")) +
      group(null, row(RW.tr("What’s new"), value(""), ' data-page="release" role="button" tabindex="0"'), RW.tr("A local smart-home display with configurable faces, live accessories and HA-hosted photos."));
  }

  /* ---------- Faces ---------- */
  function facesPage() {
    var on = RW.load("autoCycle", false), rows = row(window.RW.tr("Change faces automatically"), toggle("cycle", on));
    if (on) rows += sep() + row(window.RW.tr("Change faces every"), popUp("cycleMinutes", minutes(RW.load("cycleMinutes", 10))));
    rows += sep() + row(window.RW.tr("Change photo every"), popUp("photoMinutes", minutes(RW.load("photoMinutes", 5))));
    return group(null, rows, window.RW.tr("Rotate through your faces on their own while the iPad is idle. The Photos face shows a new picture at the pace you choose.")) +
      group(null, action(window.RW.tr("Customize Faces"), "customize"), window.RW.tr("Add, remove and reorder faces, and change their colors and widgets."));
  }

  /* ---------- Apps: which open in Apple's own app (AppModel.openInAppleApp) ----------
     RW.AppleApps (js/app-media.js) does the hand-off and keeps the choice (RW.load("appleApps")); this page is its switches,
     in native's place. Without it, the choice is kept as RW.load("openInApple") for any app that reads it. */
  var APPLE_APPS = ["homeApp", "music", "podcasts", "news", "audiobooks", "tv", "safari", "calendar", "reminders", "clock", "findMy", "weather", "photos"];
  function appleApps() { var AA = RW.AppleApps; return AA && AA.prefs ? AA.prefs() : (RW.load("openInApple", []) || []); }
  function setAppleApp(id) {
    var AA = RW.AppleApps;
    if (AA && AA.set) { AA.set(id, !AA.isOn(id)); return; }
    var set = appleApps().slice(), k = set.indexOf(id); if (k >= 0) set.splice(k, 1); else set.push(id); RW.save("openInApple", set);
  }
  function appChoice(id,on,available){
    return '<div class="hv-app-choice" role="group" aria-label="'+esc(RW.tr("Open app in"))+'">'+
      '<button type="button" data-open-app="'+esc(id)+'" data-app-mode="local" aria-pressed="'+(!on)+'"'+(!available?' disabled':'')+'>'+esc(RW.tr("HomeMode"))+'</button>'+
      '<button type="button" data-open-app="'+esc(id)+'" data-app-mode="native" aria-pressed="'+on+'"'+(!available?' disabled':'')+'>'+esc(RW.tr("Native"))+'</button></div>';
  }
  function appOpeningPage() {
    var AA = RW.AppleApps, apps = RW.apps ? RW.apps() : {}, set = appleApps(), ok = !AA || !AA.available || AA.available();
    var known = AA && AA.list ? AA.list() : APPLE_APPS, list = APPLE_APPS.filter(function (id) { return !!apps[id] && known.indexOf(id) >= 0; });
    known.forEach(function (id) { if (list.indexOf(id) < 0 && apps[id]) list.push(id); });
    var rows = list.map(function (id, i) {
      return (i ? sep(S.icon + 14) : "") + line('<span class="st-appic">' + (RW.appIconHTML ? RW.appIconHTML(id, 28 / (RW.S || 1)) : "") + '</span>' +
        '<span class="st-tx ell">' + esc(apps[id].title) + '</span>' + appChoice(id, set.indexOf(id) >= 0, ok), ' id="apps-' + id + '"' + (ok ? "" : ' data-dim="1"'));
    }).join("");
    return group(window.RW.tr("Open apps in"), rows, "Choose which apps open in Apple's own app instead of HomeMode's. Apple's app takes over the screen; swipe up to come back. " +
      (ok ? window.RW.tr("If the iPad is locked to HomeMode with Guided Access (an iPadOS setting that stops other apps opening), turn it off to use this.") : window.RW.tr("Apple's apps open only on an iPad or iPhone, so on this screen every app stays in HomeMode.")));
  }

  /* ---------- Speaker: where spoken answers play ---------- */
  function answerSpeakers() { return M().speakerLabels().filter(function (p) { return p.id.indexOf("|") < 0; }); }
  function speakerPage() {
    var cur = RW.load("answerSpeaker", null), sp = answerSpeakers().filter(function (p) { return p.id === cur; })[0];
    return group(null, row(window.RW.tr("Output"), popUp("answerSpeaker", sp ? sp.label : window.RW.tr("This iPad"))), window.RW.tr("Spoken answers play here. Music and podcasts play on the Default Speaker, under Music."));
  }

  /* ---------- Voice & Assistant (SettingsScreen.assistantPage), against RW.Brain (js/assistant-connect.js) ----------
     "Answers from": Built in (Home Assistant's Assist), Claude or ChatGPT through the add-on. The key goes to the add-on and is
     never read back or kept here: the field is never filled, its placeholder says "Saved · ••••1234". Native's listening
     switches (Hey HomeMode, coming closer, smoke alarms) need the iPad's own microphone and camera and aren't on the web. */
  function aiState(st) {
    var a = st.ai || (st.ai = { cfg: null, agents: null, test: null, loading: false });
    if (!a.loading && (!a.cfg || !a.agents)) {
      a.loading = true;
      var pending = 2, done = function () { if (--pending === 0) { a.loading = false; if (st.redraw && st.page === "assistant") st.redraw(); } };
      var B = RW.Brain, none = { provider: "builtIn", available: false, order: ["builtIn"], providers: {} };
      if (B && B.config) B.config().then(function (c) { a.cfg = c || none; done(); }, function () { a.cfg = none; done(); }); else { a.cfg = none; done(); }
      var ag = B && B.haAgents ? B.haAgents() : Home.ha && Home.ha.send ? Home.ha.send({ type: "conversation/agent/list" }).then(function (r) { return ((r && r.agents) || []).map(function (x) { return { id: x.id, name: x.name || x.id }; }); }) : null;
      if (ag) ag.then(function (l) { a.agents = l || []; done(); }, function () { a.agents = []; done(); }); else { a.agents = []; done(); }
    }
    return a;
  }
  function aiName(c, id) { var p = c.providers && c.providers[id]; return p && p.name ? p.name : ({ builtIn: window.RW.tr("Built in"), claude: "Claude", openai: "ChatGPT" })[id] || id; }
  function aiOptions(c) { var order = c.available && c.order && c.order.length ? c.order : ["builtIn"]; return order.map(function (id) { return [aiName(c, id), id]; }); }
  function haAgent() { return RW.Brain && RW.Brain.haAgent ? RW.Brain.haAgent() : RW.load("assistant.haAgent", null); }
  function agentOptions(a) { return [[window.RW.tr("Default"), null]].concat((a.agents || []).map(function (x) { return [x.name, x.id]; })); }
  /** Native's first group, for the web: "Hey HomeMode" through Home Assistant's wake word, and saying plainly why not when it can't. */
  function voiceGroup(st, a) {
    var As = RW.Assist, mic = As && As.canMic(), fake = Home.ha && Home.ha.fake, on = RW.load("voice.wake", false), W = RW.Wake;
    if (mic && !a.pipe && !a.pipeLoading && As.pipelines) { a.pipeLoading = true; As.pipelines(function (v) { a.pipe = v; a.pipeLoading = false; if (st.redraw && st.page === "assistant") st.redraw(); }); }
    var pi = a.pipe, can = mic && pi && pi.wake, name = pi && pi.name ? pi.name : window.RW.tr("Hey HomeMode");
    var rows = row(window.RW.tr("Listen for \u201c") + name + "\u201d", can ? toggle("wake", on) : '<span style="opacity:.4">' + toggle("wake-off", false) + '</span>');
    if (!mic) rows += sep() + action(window.RW.tr("Type a Question"), "asktype");
    var foot;
    if (fake && !mic) foot = window.RW.tr("The sample home answers typed questions: touch and hold the top of the screen. Installed as a Home Assistant add-on, HomeMode listens through Home Assistant's own voice assistant.");
    else if (!mic) foot = window.RW.tr("The microphone works only when HomeMode is opened from a secure address (https, or on this computer), so this page can't listen. Typing works everywhere: touch and hold the top of the screen, or tap Type a Question.");
    else if (!pi) foot = window.RW.tr("Checking Home Assistant's voice assistant\u2026");
    else if (!pi.ok) foot = window.RW.tr("Home Assistant has no voice assistant to listen with. Set one up in Home Assistant, under Settings \u2192 Voice assistants.");
    else if (!pi.wake && !pi.engine) foot = window.RW.tr("\u201cHey HomeMode\u201d needs a wake word engine in Home Assistant, such as openWakeWord. Add it, then choose a wake word for the assistant under Settings \u2192 Voice assistants. Until then, touch and hold the top of the screen to talk.");
    else if (!pi.wake) foot = window.RW.tr("Home Assistant has a wake word engine, but the assistant") + (pi.pipeline ? " \u201c" + pi.pipeline + "\u201d" : "") + window.RW.tr(" has no wake word yet. Choose one in Home Assistant, under Settings \u2192 Voice assistants.");
    else foot = window.RW.tr("Home Assistant listens for \u201c") + pi.name + window.RW.tr("\u201d while HomeMode is open. Audio goes only to your Home Assistant and isn't saved here. Touch and hold the top of the screen to talk any time.") + (on && W && W.problem ? "\n\n" + W.problem : "");
    return group(null, rows, foot);
  }
  function assistantPage(st) {
    var a = aiState(st), c = a.cfg || { provider: "builtIn", available: false, order: ["builtIn"], providers: {} }, prov = c.available ? c.provider || "builtIn" : "builtIn", name = aiName(c, prov), h = "";
    h += voiceGroup(st, a);
    var rows = row(window.RW.tr("Answers from"), popUp("answers", name));
    if (prov !== "builtIn") {
      rows += sep() + line('<input class="st-input" type="password" data-input="key" placeholder="' + esc(c.key_set ? window.RW.tr("Saved \u00b7 \u2022\u2022\u2022\u2022") + (c.key_hint || "") : name + window.RW.tr(" API key")) + '" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" style="' + f(S.text) + '">');
      rows += sep() + row(window.RW.tr("Model"), '<input class="st-input st-right" type="text" data-input="model" placeholder="' + esc(c.default_model || "") + '" value="' + esc(c.model && c.model !== c.default_model ? c.model : "") + '" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" style="' + f(S.text) + 'width:' + px(260) + '">');
      rows += sep() + line(label(window.RW.tr("Test Connection"), S.blue) + (a.test ? value(a.test) : ""), ' data-act="aitest"');
      if (c.key_set) rows += sep() + action(window.RW.tr("Remove Key"), "aiclear", "#FF3B30");
    }
    var foot = c.footer || ((prov !== "builtIn" && c.note ? c.note + "\n\n" : "") + window.RW.tr("Touch and hold the top of the screen and ask. ") + (prov === "builtIn" ? window.RW.tr("Home Assistant's Assist answers: the home, timers, music and anything else it understands.") : name + window.RW.tr(" hears what you ask, can control the home, timers, music and apps, and speaks back as it answers.")));
    if (!c.available) foot += window.RW.tr("\n\nExternal AI providers are not configured in this local build.");
    h += group(null, rows, foot);
    var cur = haAgent(), ag = (a.agents || []).filter(function (x) { return x.id === cur; })[0];
    h += group(null, row(window.RW.tr("Home Assistant agent"), popUp("agent", ag ? ag.name : window.RW.tr("Default"))),
      window.RW.tr("Assist answers with this agent for Built in, and whenever ") + (prov === "builtIn" ? window.RW.tr("the assistant") : name) + window.RW.tr(" has no answer."));
    return h;
  }
  /* ---------- Settings → Music (MusicSettingsPage) ---------- */
  var M = function () { return RW.Music; };
  function musicPage(st) {
    var m = M(), conn = m.haConnected(), list = conn ? m.players() : [], h = "", rows = "";
    if (conn && list.length) {
      if (m.hasMA()) { var c = m.maCount(); rows += badge("music.note.house.fill", "rgb(48,176,199)", "Music Assistant", window.RW.tr("Connected through Home Assistant")) + sep(S.icon + 14); }
      var seen = {}, names = m.speakers().map(function (p) { return p.name; }).filter(function (nm) { var k = nm.toLowerCase(); if (seen[k]) return false; seen[k] = 1; return true; });
      rows += badge("hifispeaker.2.fill", "rgb(142,142,147)", names.length + (names.length === 1 ? window.RW.tr(" Speaker") : window.RW.tr(" Speakers")), names.slice(0, 3).join(", ") + (names.length > 3 ? " and " + (names.length - 3) + " more" : ""));
    } else if (!conn) rows = action(window.RW.tr("Connect Home Assistant"), "gohome");
    else rows = line(label(window.RW.tr("No Speakers Found"), S.grey));
    h += group(window.RW.tr("Through Home Assistant"), rows, conn ? (list.length ? null : window.RW.tr("Home Assistant has no speakers yet. Add Music Assistant, Sonos, Spotify or a HomePod there and they appear here.")) : window.RW.tr("Connect Home Assistant to use the speakers and music services it already has."));
    rows = m.SERVICES.map(function (s, i) { return (i ? sep(S.icon + 14) : "") + serviceRow(s, st); }).join("");
    h += group(window.RW.tr("Music Services"), rows, window.RW.tr("HomeMode uses what Home Assistant already plays and asks for nothing more. Sign in here only for a service Home Assistant doesn't have. Sign-ins stay in your Home Assistant."));
    var spk = m.speakerLabels().filter(function (p) { return p.id === m.prefs.speaker; })[0];
    rows = row(window.RW.tr("Default Source"), popUp("source", m.prefs.source === "homeAssistant" ? RW.tr("Home Assistant") : window.RW.tr("Automatic"))) + sep() + row(window.RW.tr("Default Speaker"), popUp("speaker", spk ? spk.label : window.RW.tr("Automatic")));
    h += group(window.RW.tr("Playback"), rows, window.RW.tr("HomeMode plays on the default speaker when you ask for music. Automatic follows whatever is playing."));
    h += group(null, line(label(window.RW.tr("Sign In on Your Phone"), S.blue) + '<span style="color:' + S.blue + '">' + icon("qrcode", RW.n(26)) + '</span>', ' data-act="phone"'),
      window.RW.tr("For a display on the wall: scan a code with your phone and add the service in Home Assistant there. HomeMode picks it up by itself."));
    return h;
  }
  function serviceRow(s, st) {
    var m=M(),state=m.rowState(s.id),active=st.howTo[s.id],detail=s.id==="appleMusic"?m.APPLE_WEB:s.howTo;
    var status=state==="throughHA"?RW.tr("Connected"):state==="throughMusicAssistant"?RW.tr("Available"):RW.tr("Not connected");
    var body=line(squircle(s.symbol,s.tint)+label(s.title)+value(status)+icon("chevron.right",13),' data-service="'+s.id+'" id="music-'+s.id+'" role="button" tabindex="0" aria-expanded="'+!!active+'"');
    if(active){
      var note=state==="throughHA"?RW.tr("Managed in Home Assistant."):detail||m.SUBTITLE[state];
      body+='<div class="hv-music-expanded"><p>'+esc(note)+'</p>';
      if(s.id==="spotify"&&state!=="throughHA"){
        var url=m.linkFor("spotify");if(/^https?:\/\//i.test(url))body+='<a class="hv-music-link" href="'+esc(url)+'" target="_blank" rel="noopener">'+esc(RW.tr("Connect in Home Assistant"))+' '+icon("arrow.up.right",13)+'</a>';
      }
      body+='</div>';
    }
    return body;
  }
  // Performance is for us, not for buyers: only with ?dev=1 (or rw.dev saved as true)
  PAGES.performance.visible = function () { return !!((RW.params && RW.params.dev) || RW.load("dev", false)); };
  PAGES.legal={title:RW.tr("Legal & information"),symbol:"doc.text",tint:"#777c86",keywords:"legal information license privacy"};
  PAGES.profileEdit={title:RW.tr("Name & photo"),symbol:"person.crop.circle",tint:"#82746d",keywords:"name photo avatar user account profile"};
  PAGES.voice={title:RW.tr("Siri & Voice"),symbol:"waveform",tint:"#8752df",keywords:"siri voice assistant listening"};
  PAGES.appOpening={title:RW.tr("App opening"),symbol:"square.grid.2x2.fill",tint:"#5c7391",keywords:"apps native homeview app opening"};
  PAGES.release={title:RW.tr("What’s new"),symbol:"info.circle.fill",tint:"#516b78",keywords:"release version changelog updates"};
  function releasePage(){return group(RW.tr("Version")+" "+esc(RW.version||"1.2.2"),["Island","Notifications","Guest Mode","Display Protection","Depth Effect","News","Widgets","Control Centre"].map(function(x){return line(label(RW.tr(x)));}).join(sep()),"")+group(null,'<a class="hv-settings-deeplink" href="https://github.com/Nameless-monsta/HomeMode" target="_blank" rel="noopener noreferrer">'+esc(RW.tr("Visit HomeMode on GitHub"))+RW.icon("arrow.up.right",14)+'</a>',"");}
  function navLink(id) {
    var p=PAGES[id];if(!p||!BUILD[id]||(p.visible&&!p.visible()))return "";
    return line(squircle(p.symbol,p.tint)+label(RW.tr(p.title))+icon("chevron.right",14),' data-page="'+id+'" role="button" tabindex="0"',48);
  }
  function navLinks(ids){return ids.map(navLink).filter(Boolean).join(sep(42));}
  function generalPage(){
    return group(null,navLinks(["about","softwareUpdate","release","mediaContinuity","language","legal"]))+
      group(RW.tr("Home Assistant"),navLinks(["home","deviceControls","inventory","connectivity","performance"]))+
      '<section class="hv-reset-entry"><button type="button" data-page="resetDisplay">'+esc(RW.tr("Erase all settings"))+'</button></section>'+
      group(null,navLink("restartDisplay"));
  }
  function peoplePage(){
    var rows=Object.keys(Home.states||{}).filter(function(k){return k.indexOf("person.")===0;}).map(function(k){
      var e=Home.states[k],a=e.attributes||{},name=a.friendly_name||k.slice(7),state=e.state==="home"?"Home":e.state==="not_home"?"Away":String(e.state||"Unknown");
      return line(squircle("person.fill","#258b91")+label(name)+value(RW.tr(state)),"",60);
    });
    return group(null,line(avatar(profile())+label(profile().name)+icon("chevron.right",14),' data-page="profile" role="button" tabindex="0"'))+group(RW.tr("Household"),rows.length?rows.join(sep()):line(label(RW.tr("No people configured"),S.grey)),RW.tr("Presence comes from Home Assistant."));
  }
  var BUILD = {legal:function(){return group(null,line(label(RW.tr("HomeMode")))+sep()+line(label(RW.tr("Independent Home Assistant dashboard. Not affiliated with Apple."))),RW.tr("No warranty or device regulatory claims are made by this web dashboard."))+group(null,navLink("privacy"));},general:generalPage,people:peoplePage,surfaces:function(){return RW.SurfaceStyle.html();}, release:releasePage, profile: profilePage, appearance: appearancePage, home: homePage, assistant: assistantPage, faces: facesPage, display: displayPage, displayProtection: function (st) { return pixelShiftGroup(!!(st && st.embedded)); }, apps: appsRootPage, appOpening: appOpeningPage, profileEdit:profileEditPage, voice:voicePage, music: musicPage, speaker: speakerPage, performance: performancePage, about: aboutPage };

  /* ================= other scripts' pages =================
     RW.registerSettingsPage({ id, title, symbol, tint, group: <index into the sidebar groups> | "new", after: "<page id>", keywords,
       build: function (st) { return html }, onClick: function (e, st, redraw) { return true when it handled the tap } })
     Build with RW.SettingsUI (the same groups, rows, switches and pop-ups as these pages). A page redraws on every Home Assistant
     change (coalesced), on redraw(), and after a tap it handled. st.page is its id; keep your own state on st.ext[id]. */
  var EXT = {};
  RW.registerSettingsPage = function (o) {
    if (!o || !o.id || !o.build) return;
    var id = o.id;
    PAGES[id] = { title: typeof o.title === "string" ? RW.tr(o.title) : id, symbol: o.symbol || "gearshape.fill", tint: o.tint || "rgb(142,142,147)", keywords: String(o.keywords || "").toLowerCase(), visible: o.visible || null };
    // a title that depends on where HomeMode is opened (a function): read each time it's drawn
    if (typeof o.title === "function") { try { Object.defineProperty(PAGES[id], "title", { get: function () { try { return o.title() || id; } catch (e) { return id; } }, enumerable: true }); } catch (e2) { PAGES[id].title = id; } }
    BUILD[id] = function (st) { st.ext = st.ext || {}; st.ext[id] = st.ext[id] || {}; try { return o.build(st) || ""; } catch (e) { console.log("[settings] " + id + ": " + e); return ""; } };
    EXT[id] = o;
    GROUPS.forEach(function (g) { var k = g.indexOf(id); if (k >= 0) g.splice(k, 1); });
    for (var gi = GROUPS.length - 1; gi >= 0; gi--) if (!GROUPS[gi].length) GROUPS.splice(gi, 1);
    var placed = false;
    if (o.after) GROUPS.forEach(function (g) { var k = g.indexOf(o.after); if (!placed && k >= 0) { g.splice(k + 1, 0, id); placed = true; } });
    if (!placed && typeof o.group === "number" && GROUPS[o.group]) { if (o.first) GROUPS[o.group].unshift(id); else GROUPS[o.group].push(id); placed = true; }
    // "new" (or nowhere else): its own group, above Performance and About
    if (!placed) GROUPS.splice(Math.max(0, GROUPS.length - 1), 0, [id]);
    var l = RW.Settings && RW.Settings.layer(); if (l && l.refresh) l.refresh();
  };
  /** The building blocks, for pages that look like these. openMenu(anchor, [[label, value]…], currentLabel, pick) works while
      Settings is open. */
  RW.SettingsUI = { S: S, layout: settingsLayout, group: group, row: row, line: line, label: label, value: value, popUp: popUp, toggle: toggle, sep: sep, action: action, badge: badge, squircle: squircle,
    openMenu: function (anchor, options, current, pick) { var l = RW.Settings && RW.Settings.layer(); if (l && l.openMenu) l.openMenu(anchor, options, current, pick); } };

  /* ================= the screen ================= */
  function settingsPage(inner, layer, start) {
    inner.classList.add("st");
    var L=settingsLayout(RW.W,RW.H,RW.S,RW.portrait),portrait=L.compact;
    inner.classList.add("hv-settings-shell");
    inner.style.setProperty("--hv-settings-pad",csspx(S.pad));
    inner.style.setProperty("--hv-settings-row-radius","10px");
    var st={embedded:inner.classList.contains("hv-setup-embed"),page:PAGES[start]?start:(PAGES[RW.params.page]?RW.params.page:"general"),detail:!!(PAGES[start]||PAGES[RW.params.page]),query:"",howTo:{},managed:null,history:[]};
    layer.settings=st;
    var rail=div("hv-settings-rail"), main=div("hv-settings-main"), side=div("st-scroll st-side"), detail=div("st-scroll st-detail"), sideIn=div("st-in"),detIn=div("st-in");
    var railHead=div("hv-settings-header hv-settings-rail-header"), mainHead=div("hv-settings-header hv-settings-detail-header"), title=RW.el("h1","hv-settings-heading",RW.tr("Settings")), dTitle=RW.el("h2","hv-settings-heading"), back=RW.el("button","hv-settings-back",icon("chevron.left",18)+RW.tr("<span>Settings</span>"));
    back.type="button";back.setAttribute("aria-label",RW.tr("Back"));back.addEventListener("click",function(){pop();});
    railHead.appendChild(title);mainHead.appendChild(back);mainHead.appendChild(dTitle);
    function statusClock(){var c=RW.el("span","hv-settings-clock num",RW.clock(new Date()));c.setAttribute("data-clock","1");c.setAttribute("aria-label",RW.tr("Current time"));return c;}
    railHead.appendChild(statusClock());mainHead.appendChild(statusClock());
    side.appendChild(sideIn);detail.appendChild(detIn);rail.appendChild(railHead);rail.appendChild(side);main.appendChild(mainHead);main.appendChild(detail);inner.appendChild(rail);inner.appendChild(main);
    function drawTitles(){
      dTitle.textContent=RW.tr(PAGES[st.page].title);
      back.hidden=!portrait||!st.detail;
      inner.classList.add("hv-st-compact","hv-st-single");
      inner.classList.toggle("hv-st-detail",st.detail);
      back.querySelector("span").textContent=st.history.length?PAGES[st.history[st.history.length-1]].title:RW.tr("Settings");
    }
    function matches(id) { if (PAGES[id].visible && !PAGES[id].visible()) return false; var q = st.query.toLowerCase().replace(/^\s+|\s+$/g, ""); return !q || RW.tr(PAGES[id].title).toLowerCase().indexOf(q) >= 0 || PAGES[id].keywords.indexOf(q) >= 0 || (id==="profile"&&profile().name.toLowerCase().indexOf(q)>=0); }
    var search=div("st-search",'<span>'+icon("magnifyingglass",18)+RW.tr('</span><input type="search" placeholder="Search" autocomplete="off" autocorrect="off" spellcheck="false">'));
    var dock=div("hv-settings-search-dock");dock.setAttribute("role","search");dock.appendChild(search);
    var exit=RW.el("button","hv-settings-exit",icon("xmark",18));exit.setAttribute("aria-label",RW.tr("Close Settings"));exit.type="button";exit.addEventListener("click",function(){layer.close(true);});
    sideIn.appendChild(dock);
    // Root has no obstructive close bubble; the small bottom home affordance closes Settings.
    exit.className="hv-settings-home-gesture";exit.innerHTML="<span></span>";inner.appendChild(exit);
    var input = search.querySelector("input"); input.setAttribute("aria-label", RW.tr("Search settings"));
    var clear = document.createElement("button"); clear.type = "button"; clear.className = "hv-search-clear";
    clear.setAttribute("aria-label", RW.tr("Clear search")); clear.innerHTML = icon("xmark", RW.n(17)); clear.hidden = true; search.appendChild(clear);
    clear.addEventListener("click", function() { input.value = ""; st.query = ""; clear.hidden = true; drawSide(); input.focus(); });
    var sideList = div("st-list"); sideIn.appendChild(sideList);
    search.querySelector("input").addEventListener("input", function (e) { st.query = e.target.value || ""; clear.hidden = !st.query; drawSide(); });
    inner.addEventListener("change",function(e){if(e.target&&e.target.hasAttribute("data-display-sleep")&&RW.Display){RW.Display.setPref("sleepAfter",+e.target.value||0);}});
    inner.addEventListener("keydown", function(e) {
      var row = e.target.closest && e.target.closest("[data-page]:not(button)");
      if (row && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); push(row.getAttribute("data-page")); }
      else if(e.target.matches&&e.target.matches("[data-service],[data-act],[data-pop]")&&(e.key==="Enter"||e.key===" ")){e.preventDefault();e.target.click();}
    });
    function drawSide(){
      var planned=[[null,["general","people","appearance","display","displayProtection","guestMode","voice"]],[null,["wifi","bluetooth"]],[null,["notifications","sounds","homeAlerts","privacy"]],[null,["controlCenter","apps"]]];
      if(st.query)planned=[[RW.tr("Search results"),Object.keys(PAGES).filter(function(id){return id!=="profile"&&id!=="resetDisplay"&&id!=="initialSetup";})]];
      var h="",count=0;
      if(matches("profile")){
        var p=profile(),sel=!portrait&&st.page==="profile";
        h+='<button type="button" class="hv-profile-nav'+(sel?' sel':'')+'" data-page="profile" aria-current="'+(sel?'page':'false')+'">'+avatar(p)+'<span class="st-tx2"><strong class="ell">'+esc(p.name)+'</strong></span>'+icon("chevron.right",14)+'</button>';count++;
      }
      var newsQuery = st.query.trim().toLowerCase();
      if (newsQuery && RW.apps && RW.apps().news && ("news rss feedreader " + RW.tr("News").toLowerCase()).indexOf(newsQuery) >= 0) {
        h += '<section class="st-sgroup"><button type="button" class="st-srow" data-launch-news>'+squircle("newspaper.fill","#fa243c")+'<span class="hv-nav-copy"><span class="hv-nav-label">'+esc(RW.tr("News"))+'</span><small class="hv-nav-status">'+esc(RW.tr("Open"))+'</small></span></button></section>';
      }
      planned.forEach(function(g){
        var ids=g[1].filter(function(id){return PAGES[id]&&matches(id);});if(!ids.length)return;
        count+=ids.length;
        h+=(g[0]?'<h3 class="hv-nav-section">'+esc(g[0])+'</h3>':'')+'<section class="st-sgroup">'+ids.map(function(id){
          var p=PAGES[id],sel=!portrait&&(id===st.page||(id==="about"&&st.page==="release")),status=null;
          return '<button type="button" class="st-srow'+(sel?' sel':'')+'" data-page="'+id+'" id="settings-'+id+'" aria-current="'+(sel?'page':'false')+'">'+squircle(p.symbol,p.tint)+'<span class="hv-nav-copy"><span class="hv-nav-label">'+esc(RW.tr(p.title))+'</span>'+(status?'<small class="hv-nav-status">'+esc(status)+'</small>':'')+'</span>'+(portrait?icon("chevron.right",14):'')+'</button>';
        }).join("")+'</section>';
        if(!st.query&&ids.indexOf("privacy")>=0)h+='<p class="hv-settings-note">'+esc(RW.tr("Home-wide settings and permissions are managed in Home Assistant."))+'</p>';
      });
      sideList.innerHTML=h||RW.tr('<div class="st-none">No results</div>');
    }
    function drawDetail() {
      var y = detail.scrollTop, strips=detIn.querySelectorAll(".hv-wp-strip"), offsets=[];for(var n=0;n<strips.length;n++)offsets.push(strips[n].scrollLeft);
      detIn.innerHTML = '<div class="st-groups">' + BUILD[st.page](st) + '</div>';
      var gs = detIn.querySelectorAll(".st-group"); /* Vertical rhythm is defined in the settings stylesheet. */
      detail.scrollTop = y;strips=detIn.querySelectorAll(".hv-wp-strip");for(var n=0;n<strips.length;n++)strips[n].scrollLeft=offsets[n]||0;
    }
    function show(){drawTitles();}
    function push(id){if(!PAGES[id]||!BUILD[id])return;if(st.detail&&st.page!==id)st.history.push(st.page);if(!st.detail)st.rootScroll=side.scrollTop;st.page=id;if(id==="resetDisplay")st.reset=null;st.howTo={};st.managed=null;closeMenu();st.detail=true;detail.scrollTop=0;drawDetail();show();slide(main,1);}
    layer.back=pop;
    function pop(){closeMenu();if(st.history.length){st.page=st.history.pop();st.howTo={};st.managed=null;detail.scrollTop=0;drawDetail();show();slide(main,-1);}else{st.detail=false;drawSide();show();side.scrollTop=st.rootScroll||0;slide(rail,-1);}}
    /** The upright push: the new page slides in from the trailing edge (or the list from the leading one), on the compositor. */
    function slide(el, dir) {
      if (document.documentElement.classList.contains("reduce")) return;
      el.classList.remove("st-slide");
      el.style.webkitTransform = el.style.transform = "translate3d(" + (dir > 0 ? 18 : -12) + "%,0,0)"; el.style.opacity = dir > 0 ? 1 : 0;
      el.offsetWidth;   // commit the start before the transition
      el.classList.add("st-slide");
      el.style.webkitTransform = el.style.transform = "translate3d(0,0,0)"; el.style.opacity = 1;
      setTimeout(function () { el.classList.remove("st-slide"); el.style.webkitTransform = el.style.transform = ""; }, 400);
    }
    st.redraw = function () { if (!layer.closing && !editing()) drawDetail(); };
    function editing() { var a = document.activeElement; return !!(a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) && detIn.contains(a)); }
    drawSide(); if(st.detail)drawDetail(); drawTitles(); show();


    /* ---------- pop-up menus ---------- */
    var menu = null;
    function closeMenu() { if (menu) { inner.removeChild(menu); menu = null; } }
    function openMenu(anchor, options, current, pick) {
      closeMenu();
      var r = anchor.getBoundingClientRect(), ir = inner.getBoundingClientRect(), sc = ir.width / RW.W;
      var catcher = div("st-menu-back"), box = div("st-menu"), w = Math.max(320, r.width / sc);
      options.forEach(function (o) { w = Math.max(w, RW.textWidth(String(o[0]), Math.max(S.text * RW.S, 16), 400) / RW.S + 80); });
      w = Math.min(RW.W - 32, w);
      box.style.borderRadius = px(20); box.style.width = px(w);
      box.innerHTML = options.map(function (o, i) {
        return (i ? '<div class="st-sep"></div>' : "") + '<div class="st-mi" data-i="' + i + '" style="' + f(S.text) + 'height:' + csspx(S.row) + ';padding:0 ' + px(18) + '"><span class="st-tx ell">' + esc(o[0]) + '</span><span style="width:' + px(26) + ';margin-left:' + px(14) + '">' + (o[0] === current ? icon("checkmark", RW.n(22)) : "") + '</span></div>';
      }).join("");
      catcher.appendChild(box); inner.appendChild(catcher); menu = catcher;
      var menuRow = (Math.max(S.row,44)+1)/RW.S;
      var right = (ir.right - r.right) / sc, y = (r.bottom - ir.top) / sc + 8, hgt = Math.min(options.length * menuRow, RW.H - 60);
      if (y + hgt > RW.H - 30) y = Math.max(30, (r.top - ir.top) / sc - 8 - hgt);
      if (y + hgt > RW.H - 30) y = Math.max(30, RW.H - 30 - hgt);
      box.style.right = px(Math.max(16, Math.min(RW.W - w - 16, right - 8))); box.style.top = px(y);
      // a long list (the 24 hours) scrolls inside the menu, opened at the current choice
      if (options.length * menuRow > hgt) {
        box.className += " st-scroll st-menu-scroll"; box.style.maxHeight = px(hgt);
        var ci = 0; options.forEach(function (o, i) { if (o[0] === current) ci = i; });
        box.scrollTop = Math.max(0, RW.n(ci * menuRow) - RW.n(hgt) / 2);
      }
      catcher.addEventListener("click", function (e) {
        e.stopPropagation();
        var it = e.target.closest && e.target.closest("[data-i]");
        closeMenu();
        if (it) pick(options[+it.getAttribute("data-i")][1]);
      });
    }

    /* ---------- taps ---------- */
    inner.addEventListener("click", function (e) {
      var t = e.target, c = function (sel) { return t.closest ? t.closest(sel) : null; };
      var newsButton = c("[data-launch-news]");
      if (newsButton) { e.stopPropagation(); input.blur(); RW.apps().news.open(newsButton.getBoundingClientRect()); return; }
      var modeBtn = c("[data-appearance-choice]"), accentBtn = c("[data-accent]");
      if(st.page==="surfaces"&&RW.SurfaceStyle.handle(e,detIn)){return;}
      if(modeBtn){e.stopPropagation();RW.Appearance.set(modeBtn.getAttribute("data-appearance-choice"));return;}
      if(accentBtn){e.stopPropagation();RW.Appearance.setAccent(accentBtn.getAttribute("data-accent"));drawDetail();return;}
      var choice=c("[data-open-app]");if(choice){e.stopPropagation();var appid=choice.getAttribute("data-open-app"),want=choice.getAttribute("data-app-mode")==="native";if(!choice.disabled&&(appleApps().indexOf(appid)>=0)!==want){setAppleApp(appid);drawDetail();}return;}
      var pg = c("[data-page]"); if (pg) { e.stopPropagation(); push(pg.getAttribute("data-page")); return; }
      var ext = EXT[st.page];
      if (ext && ext.onClick && detIn.contains(t)) {
        var handled = false;
        try { handled = ext.onClick(e, st, st.redraw) === true; } catch (er) { console.log("[settings] " + st.page + ": " + er); }
        if (handled) { e.stopPropagation(); st.redraw(); return; }
      }
      var pop1 = c("[data-pop]");
      if (pop1) {
        e.stopPropagation();
        var id = pop1.getAttribute("data-pop"), mu = M();
        if (id === "appearance") openMenu(pop1, [["Light","light"],["Dark","dark"],["System","system"]], RW.Appearance.label(), function(v) { RW.Appearance.set(v); drawDetail(); drawSide(); });
        if (id === "style") openMenu(pop1, [[window.RW.tr("Liquid Glass"), "glass"], [window.RW.tr("Flat"), "flat"]], RW.Style.get() === "flat" ? window.RW.tr("Flat") : window.RW.tr("Liquid Glass"), function (v) { RW.Style.set(v); drawDetail(); });
        if (id === "glass") openMenu(pop1, [[window.RW.tr("Automatic"), null], [window.RW.tr("Frosted"), "full"], [window.RW.tr("Flat"), "flat"]], glassMode(), function (v) {
          RW.save("glassUser", v != null); RW.save("glass", v === "flat" ? "flat" : null);
          RW.toggleClass(document.documentElement, "flat", v === "flat"); if (v == null) RW.perf.decided = false;
          drawDetail();
        });
        if (id === "source") openMenu(pop1, [[window.RW.tr("Automatic"), null]].concat(mu.sources().map(function (s) { return ["Home Assistant", s]; })), mu.prefs.source === "homeAssistant" ? "Home Assistant" : window.RW.tr("Automatic"), function (v) { mu.setSource(v); drawDetail(); });
        if (id === "speaker") {
          var labels = mu.speakerLabels(), cur = labels.filter(function (p) { return p.id === mu.prefs.speaker; })[0];
          openMenu(pop1, [[window.RW.tr("Automatic"), null]].concat(labels.map(function (p) { return [p.label, p.id]; })), cur ? cur.label : window.RW.tr("Automatic"), function (v) { mu.setSpeaker(v); drawDetail(); });
        }
        if (id === "nmMode") {
          openMenu(pop1, NM_MODES.map(function (m) { return [RW.tr(m[1]), m[0]]; }), nmModeName(nm().mode), function (v) { nmSet("mode", v); drawDetail(); });
        }
        if (id === "nmStart" || id === "nmEnd") {
          var nmhrs = []; for (var nh = 0; nh < 24; nh++) nmhrs.push([hour(nh), nh]);
          openMenu(pop1, nmhrs, hour(nm()[id === "nmStart" ? "start" : "end"]), function (v) { nmSet(id === "nmStart" ? "start" : "end", v); drawDetail(); });
        }
        if (id === "nmEntity") {
          var nmo = RW.NightMode ? RW.NightMode.entityOptions() : [], nmc = nmo.filter(function (o) { return o[1] === nm().entity; })[0];
          openMenu(pop1, [[RW.tr("Choose an entity"), null]].concat(nmo), nmc ? nmc[0] : RW.tr("Choose an entity"), function (v) { nmSet("entity", v || null); drawDetail(); });
        }
        if (id === "psAmp" && RW.PixelShift) {   // Display Protection: Subtle ±2, Standard ±4, Enhanced ±6
          openMenu(pop1, RW.PixelShift.options(), psName(ps().amplitude), function (v) { RW.PixelShift.set({ amplitude: v }); drawDetail(); });
        }
        if (id === "cycleMinutes" || id === "photoMinutes") {
          var mins = id === "cycleMinutes" ? [5, 10, 30, 60] : [1, 5, 15, 60];
          openMenu(pop1, mins.map(function (n) { return [minutes(n), n]; }), minutes(RW.load(id, id === "cycleMinutes" ? 10 : 5)), function (v) { RW.save(id, v); drawDetail(); });
        }
        if (id === "answerSpeaker") {
          var sps = answerSpeakers(), cs = sps.filter(function (p) { return p.id === RW.load("answerSpeaker", null); })[0];
          openMenu(pop1, [[window.RW.tr("This iPad"), null]].concat(sps.map(function (p) { return [p.label, p.id]; })), cs ? cs.label : window.RW.tr("This iPad"), function (v) { RW.save("answerSpeaker", v); drawDetail(); });
        }
        if (id === "answers") {
          var ai = aiState(st), c0 = ai.cfg || {}, opts = aiOptions(c0);
          openMenu(pop1, opts, aiName(c0, c0.available ? c0.provider || "builtIn" : "builtIn"), function (v) { setAnswers(v); });
        }
        if (id === "agent") {
          var ai3 = aiState(st), ao = agentOptions(ai3), ca = ao.filter(function (o) { return o[1] === haAgent(); })[0] || ao[0];
          openMenu(pop1, ao, ca[0], function (v) { if (RW.Brain && RW.Brain.setHaAgent) RW.Brain.setHaAgent(v); else RW.save("assistant.haAgent", v); drawDetail(); });
        }
        return;
      }
      var sw = c("[data-sw]");
      if (sw) {
        e.stopPropagation();
        var sid = sw.getAttribute("data-sw");
        if (sid === "islandEnabled") {
          RW.save("islandEnabled",!RW.load("islandEnabled",true));
          RW.Island.sync(); drawDetail();
          if(e.detail===0){var control=document.querySelector('[data-sw="islandEnabled"]');if(control)control.focus();}
          return;
        }
        if (sid === "hour24") {
          RW.save("hour24", !RW.use24Hour());
          App.homeChanged("all");
          var clocks = document.querySelectorAll("[data-clock]"), now = new Date();
          for (var ci = 0; ci < clocks.length; ci++) clocks[ci].textContent = RW.clock(now);
        }
        if (sid === "reduce") { var on = !document.documentElement.classList.contains("reduce"); RW.toggleClass(document.documentElement, "reduce", on); RW.save("reduce", on); }
        if (sid === "nmOn") { var nmc2 = nm(); nmSet("enabled", !(nmc2.enabled && (nmc2.mode !== "manual" || nmc2.on))); }
        if (sid === "nmAuto") nmSet("autoReturn", !nm().autoReturn);
        if (sid === "psOn" && RW.PixelShift) {   // Display Protection: off restores at once; a keyboard user keeps the focus on the switch
          var kbSw = e.detail === 0; RW.PixelShift.set({ enabled: !ps().enabled }); drawDetail();
          if (kbSw) { var swEl = document.querySelector('[data-sw="psOn"]'); if (swEl) { try { swEl.focus({ preventScroll: true }); } catch (err) { try { swEl.focus(); } catch (e2) {} } } }
          return;
        }
        if (sid === "wake") { RW.save("voice.wake", !RW.load("voice.wake", false)); if (RW.Wake) RW.Wake.update(); }   // from the tap: iOS lets the microphone start here
        if (sid === "cycle") RW.save("autoCycle", !RW.load("autoCycle", false));
        if (sid.indexOf("app:") === 0) setAppleApp(sid.slice(4));
        drawDetail(); return;
      }
      var conn = c("[data-connect]"); if (conn) { e.stopPropagation(); return; }   // the link itself opens Home Assistant in a new tab
      var ht = c("[data-howto]"); if (ht) { e.stopPropagation(); var sid = ht.getAttribute("data-howto"); st.howTo[sid] = !st.howTo[sid]; drawDetail(); return; }
      var sv = c("[data-service]");
      if (sv) {
        e.stopPropagation();
        var svc = sv.getAttribute("data-service");
        st.howTo[svc]=!st.howTo[svc];drawDetail();
        return;
      }
      var act = c("[data-act]");
      if (act) {
        e.stopPropagation();
        var a = act.getAttribute("data-act");
        if (a === "profile-remove") { saveProfile({photo:null}); }
        if (a === "gohome") push("home");
        if (a === "phone") phoneSheet(inner, layer);

        if (a === "asktype" && RW.Assistant) RW.Assistant.open({ typing: true });
        if (a === "walkthrough" && RW.Setup) RW.Setup.open({ reopened: true });
        if (a === "customize") { layer.close(); setTimeout(function () { var fc = App.face(); if (fc && RW.Gallery) RW.Gallery.open({kind:fc.id}); }, 450); }
        if (a === "nmToggle" && RW.NightMode) { RW.NightMode.toggle(); drawDetail(); return; }
        if (a === "nmPreview" && RW.NightMode) {
          if (RW.NightMode.previewing()) { RW.NightMode.endPreview(); } else { RW.NightMode.preview(15000); setTimeout(function () { if (!layer.closing && st.page === "display") drawDetail(); }, 15100); }
          drawDetail();
        }
        if (a === "aitest" && RW.Brain) {
          var ai2 = aiState(st); ai2.test = window.RW.tr("Checking\u2026"); drawDetail();
          RW.Brain.test().then(function (r) { ai2.test = (r && r.message) || (r && r.ok ? "Connected" : window.RW.tr("Not connected")); st.redraw(); });
        }
        if (a === "aiclear" && RW.Brain) { var ai4 = aiState(st); ai4.test = null; RW.Brain.save({ provider: (ai4.cfg || {}).provider, clear: true }).then(function (n) { ai4.cfg = n; st.redraw(); }, function () { st.redraw(); }); }
      }
    });

    function saveProfile(patch){
      if(st.profileBusy)return;
      st.profileBusy=true;st.profileError=null;st.profileStatus=null;
      if(st.page==="profileEdit")drawDetail();
      RW.Profile.save(patch).then(function(){st.profileStatus="Saved in Home Assistant.";},function(e){st.profileError=e.message;}).then(function(){st.profileBusy=false;if(!layer.closing){drawSide();if(st.page==="profileEdit")drawDetail();}});
    }
    var unsubscribe=RW.Profile.subscribe(function(){if(!layer.closing){drawSide();if((st.page==="profileEdit"||st.page==="profile")&&!editing()&&!st.profileBusy)drawDetail();}});
    RW.Profile.refresh().catch(function(e){st.profileError=e.message;if(st.page==="profileEdit"&&!layer.closing)drawDetail();});
    /** "Answers from": saved in the add-on (RW.Brain.save resolves with the new config). */
    function setAnswers(v) {
      var ai = aiState(st); ai.test = null;
      if (!RW.Brain) return;
      RW.Brain.save({ provider: v }).then(function (n) { ai.cfg = n; st.redraw(); }, function () { st.redraw(); });
    }
    /** The key field and the model: to the add-on, and the key is gone from the page once sent. */
    function saveInput(inp) {
      var ai = aiState(st), what = inp.getAttribute("data-input"), v = inp.value.replace(/^\s+|\s+$/g, ""), prov = (ai.cfg || {}).provider;
      if (!RW.Brain || (what === "key" && !v)) return;
      var o = { provider: prov }; o[what] = v;
      if (what === "key") inp.value = "";
      ai.test = null;
      RW.Brain.save(o).then(function (n) { ai.cfg = n; st.redraw(); }, function () { st.redraw(); });
      o = null; v = null;
    }
    detIn.addEventListener("input",function(e){
      var t=e.target;if(st.page==="surfaces"&&RW.SurfaceStyle.handle(e,detIn))return;
      if(t&&t.hasAttribute&&t.hasAttribute("data-nm-intensity")){   // Night Mode intensity: live, saved per display
        var out=t.parentNode&&t.parentNode.querySelector("output");if(out)out.textContent=t.value+"%";
        if(t.style&&t.style.setProperty)t.style.setProperty("--hv-range",t.value+"%");
        nmSet("intensity",+t.value);return;
      }
      if(!t.hasAttribute("data-material-slider"))return;
      var preview=detIn.querySelector(".hv-material-preview"), text=detIn.querySelector("[data-material-label]");
      if(preview)preview.setAttribute("data-material",t.value);if(text)text.textContent=RW.tr(MATERIALS[+t.value]);
      document.documentElement.setAttribute("data-hm-finish",t.value);
    });
    detIn.addEventListener("change", function (e) {
      var t = e.target; if(!t || !t.getAttribute)return;if(st.page==="surfaces"&&RW.SurfaceStyle.handle(e,detIn))return;
      if(t.hasAttribute("data-material-slider")){setMaterial(+t.value);drawDetail();return;}
      if(t.hasAttribute("data-profile-name")){saveProfile({name:t.value.trim().slice(0,40)||"Home display"});return;}
      if(t.hasAttribute("data-profile-photo")){
        var file=t.files && t.files[0];if(!file)return;
        var fail=function(){st.profileError="Could not read this image. Try a JPEG or PNG under 8 MB.";if(!layer.closing && st.page==="profile")drawDetail();};
        if(file.size>8*1024*1024 || !/^image\//.test(file.type)){fail();return;}
        var reader=new FileReader();reader.onerror=fail;reader.onload=function(){
          var img=new Image();img.onerror=fail;img.onload=function(){
            try{var canvas=document.createElement("canvas");canvas.width=canvas.height=192;var ctx=canvas.getContext("2d"),d=Math.min(img.width,img.height);ctx.drawImage(img,(img.width-d)/2,(img.height-d)/2,d,d,0,0,192,192);saveProfile({photo:canvas.toDataURL("image/jpeg",.85)});}catch(er){fail();}
          };img.src=reader.result;
        };reader.readAsDataURL(file);return;
      }
      if(t.getAttribute("data-input"))saveInput(t);
    }, true);
    detIn.addEventListener("keydown", function (e) { var t = e.target; if ((e.keyCode === 13 || e.key === "Enter") && t && t.getAttribute && (t.getAttribute("data-input") || t.hasAttribute("data-profile-name"))) { e.preventDefault(); t.blur(); } }, true);

    // Home Assistant changes: the Music page follows its players, the sidebar its connection (coalesced, a quarter second)
    var pending = null;
    function changed(what) {
      if (layer.closing || pending) return;
      if (what && what.id && what.id.indexOf("media_player.") !== 0 && !(st.page==="people"&&what.id.indexOf("person.")===0) && !EXT[st.page]) return;
      pending = setTimeout(function () { pending = null; if (layer.closing) return; drawSide(); if (st.page !== "performance" && !editing()) drawDetail(); if (layer.sheet) layer.sheet.update(); }, 250);
    }
    Home.on(changed);
    layer.willClose = function () { unsubscribe(); clearTimeout(pending); var i = Home.listeners.indexOf(changed); if (i >= 0) Home.listeners.splice(i, 1); if (layer.sheet) layer.sheet.stop(); };
    // The actual settings header can be dragged down; swipe up from bottom edge also returns to apps.
    layer.down=function(p,target){
      if(menu||layer.sheet||!target||!target.closest||target.closest("button,input,select,textarea,label,a,[role=button]"))return null;
      var header=!!target.closest(".hv-settings-header"),bottom=p.y>RW.H-24/RW.S,left=portrait&&st.detail&&p.x<24/RW.S;
      if(!header&&!bottom&&!left)return null;
      return {claimed:false,move:function(q){var dx=(q.x-p.x)*RW.S,dy=(q.y-p.y)*RW.S;
        if(left&&dx>76&&Math.abs(dx)>Math.abs(dy)*1.3){this.claimed=true;pop();}
        else if((header&&dy>76||bottom&&dy< -76)&&Math.abs(dy)>Math.abs(dx)*1.3){this.claimed=true;layer.close(true,header);}
      },up:function(){},cancel:function(){}};
    };
    layer.resizeContent=function(){portrait=settingsLayout(RW.W,RW.H,RW.S,RW.portrait).compact;drawSide();drawDetail();show();};
    if(!layer.relayout)layer.relayout=layer.resizeContent;
    layer.open2 = function (id) { push(id); };
    layer.openMenu = openMenu;
    layer.refresh = function () { if (!layer.closing) { drawSide(); if (!editing()) drawDetail(); } };
  }

  /* ================= Sign In on Your Phone (MusicPhoneSheet, spec §6.2) ================= */
  var LIFETIME = 300;
  function phoneSheet(inner, layer) {
    if (layer.sheet) return;
    var m = M(), back = div("st-sheet-back"), sheet = div("st-sheet"), W = 648, H = Math.min(744, RW.H - 120);
    RW.box(sheet, (RW.W - W) / 2, (RW.H - H) / 2, W, H); sheet.style.borderRadius = px(30);
    back.appendChild(sheet); inner.appendChild(back);
    var navH = 66;
    sheet.innerHTML = '<div class="st-nav" style="height:' + px(navH) + '"><div class="st-nav-t" style="' + f(S.text) + 'line-height:' + px(navH) + window.RW.tr('">Sign In on Your Phone</div><div class="st-done" data-done="1" style="') + f(20) + 'line-height:' + px(navH) + ';padding:0 ' + px(22) + window.RW.tr('">Done</div></div><div class="st-sbody" style="top:') + px(navH) + ';padding:0 ' + px(40) + '"></div>';
    var body = sheet.querySelector(".st-sbody");
    var baseline = { ma: m.hasMA(), spotify: m.provides("spotify") }, opened = Date.now(), target = baseline.ma && !baseline.spotify ? "spotify" : "musicAssistant", doneAt = 0, lastKey = "", qr = { link: null, svg: "" };
    function done() { return target === "spotify" ? m.provides("spotify") && !baseline.spotify : m.hasMA() && !baseline.ma; }
    function draw() {
      var left = LIFETIME - (Date.now() - opened) / 1000, expired = left <= 0, ok = done(), conn = m.haConnected(), h = "";
      var secs = Math.max(0, Math.floor(left)), wait = window.RW.tr("Your phone needs to be on this Wi\u2011Fi and signed in to Home Assistant. Waiting ") + Math.floor(secs / 60) + ":" + (secs % 60 < 10 ? "0" : "") + secs % 60;
      // the countdown ticks in its own text node; the code and the rest redraw only when the state changes
      var key = [conn, target, expired, ok].join("|");
      if (key === lastKey) { var wl = body.querySelector(".st-wait"); if (wl && !ok && !expired) wl.textContent = wait; return; }
      lastKey = key;
      if (ok && !doneAt) { doneAt = Date.now(); setTimeout(close, 2000); }
      if (!conn) {
        h = '<div class="st-sc" style="padding-top:' + px(170) + '"><div style="color:#FF9500">' + icon("house.and.flag.fill", RW.n(62)) + '</div>' +
          '<div style="' + f(24) + 'font-weight:600;margin-top:' + px(22) + window.RW.tr('">Sign in on your phone works through Home Assistant.</div>') +
          '<div style="' + f(20) + 'color:' + S.grey + ';margin-top:' + px(14) + window.RW.tr('">Connect Home Assistant first, or sign in on this display.</div></div>');
      } else {
        var link = m.linkFor(target);
        if (qr.link !== link) { qr.link = link; qr.svg = RW.QR.svg(link, RW.n(240)); }   // encoded once per address, not every second
        h = '<div class="st-sc"><div class="st-seg" style="width:' + px(420) + ';height:' + px(38) + ';border-radius:' + px(10) + ';margin-top:' + px(24) + '">' +
          [["musicAssistant", "Music Assistant"], ["spotify", "Spotify"]].map(function (o) { return '<span class="' + (o[0] === target ? "on" : "") + '" data-target="' + o[0] + '" style="' + f(17) + 'border-radius:' + px(8) + ';line-height:' + px(34) + '">' + o[1] + '</span>'; }).join("") + '</div>' +
          '<div class="st-qr" style="width:' + px(300) + ';height:' + px(300) + ';border-radius:' + px(28) + ';margin-top:' + px(22) + '">';
        if (ok) h += '<div class="st-ok" style="padding-top:' + px(78) + '"><span class="st-check" style="width:' + px(72) + ';height:' + px(72) + '">' + icon("checkmark", RW.n(40)) + '</span><div style="' + f(22) + 'font-weight:600;margin-top:' + px(14) + window.RW.tr('">Connected through Home Assistant</div></div>');
        else {
          h += '<div class="st-code" style="left:' + px(30) + ';top:' + px(30) + ';opacity:' + (expired ? 0.12 : 1) + '">' + qr.svg + '</div>';
          if (expired) h += '<div class="st-ok" style="padding-top:' + px(100) + '"><div style="' + f(20) + window.RW.tr('font-weight:600">Still waiting? Scan again.</div><span class="st-refresh" data-refresh="1" style="') + f(20) + 'height:' + px(44) + ';line-height:' + px(44) + ';padding:0 ' + px(22) + ';border-radius:' + px(22) + ';margin-top:' + px(12) + window.RW.tr('">Refresh</span></div>');
        }
        h += '</div><div style="max-width:' + px(520) + ';margin:' + px(22) + ' auto 0">' +
          '<div style="' + f(20) + '">' + (target === "spotify" ? "Scan with your phone's camera. Home Assistant opens on your phone; add Spotify there." : "Scan with your phone's camera. Music Assistant opens on your phone; add Spotify, Tidal, YouTube Music or another service under Settings → Providers.") + '</div>' +
          '<div class="num st-wait" style="' + f(17) + 'color:' + S.grey + ';margin-top:' + px(8) + '">' + (ok ? window.RW.tr("HomeMode will use it from now on.") : expired ? window.RW.tr("The code stopped waiting after 5 minutes.") : wait) + '</div></div></div>';
      }
      body.innerHTML = h;
    }
    var timer = setInterval(draw, 1000);
    function stop() { clearInterval(timer); }
    function close() {
      if (!layer.sheet) return; stop(); layer.sheet = null;
      back.classList.add("st-anim"); back.style.opacity = 0; sheet.style.webkitTransform = sheet.style.transform = "translate3d(0," + px(RW.H) + ",0)";
      setTimeout(function () { if (back.parentNode) back.parentNode.removeChild(back); }, 380);
    }
    layer.sheet = { update: draw, stop: stop, close: close, state: function () { return { target: target, done: done(), expired: (Date.now() - opened) / 1000 >= LIFETIME, link: m.linkFor(target) }; },
      age: function (sec) { opened = Date.now() - sec * 1000; lastKey = ""; draw(); } };
    back.addEventListener("click", function (e) {
      e.stopPropagation();
      var t = e.target, c = function (sel) { return t.closest ? t.closest(sel) : null; };
      if (c("[data-done]") || t === back) { close(); return; }
      var tg = c("[data-target]"); if (tg) { target = tg.getAttribute("data-target"); lastKey = ""; draw(); return; }
      if (c("[data-refresh]")) { opened = Date.now(); lastKey = ""; draw(); }
    });
    draw();
    // slide up, like a form sheet
    back.style.opacity = 0; sheet.style.webkitTransform = sheet.style.transform = "translate3d(0," + px(RW.H * 0.6) + ",0)";
    back.offsetWidth;
    back.classList.add("st-anim"); back.style.opacity = 1; sheet.style.webkitTransform = sheet.style.transform = "translate3d(0,0,0)";
    setTimeout(function () { back.classList.remove("st-anim"); }, 420);
  }

  App.screens.settings = [function (inner, l) { settingsPage(inner, l, null); }, "#F2F2F7", false];
  App.screens.about = [function (inner, l) { settingsPage(inner, l, "about"); }, "#F2F2F7", false];
  RW.Settings = {
    /** Opens Settings, on one page if given (home, display, music, performance, about). */
    open: function (page, from) {
      var top = App.layers.filter(function (l) { return l.name === "settings"; })[0];
      if (top) { if (page) top.open2(page); return; }
      var card=div("card hv-settings-window"),inner=div("card-in"),l={el:card,inner:inner,name:"settings"};
      card.appendChild(inner);App.push(l);
      l.close=function(returnApps,down){if(l.closing)return;l.closing=true;if(l.willClose)l.willClose();card.classList.remove("hv-settings-visible");if(down)card.classList.add("hv-settings-down");setTimeout(function(){App.pop(l);if(returnApps&&RW.HomeScreen&&!App.layers.length)RW.HomeScreen.open();},document.documentElement.classList.contains("reduce")?0:240);};
      settingsPage(inner,l,page||null);card.offsetWidth;card.classList.add("hv-settings-visible");
    },
    layer: function () { return App.layers.filter(function (l) { return !!l.settings; })[0] || null; },
    /** Draws one page — the same groups, rows, switches and menus as in the Settings window — inside another surface:
        the initial setup assistant's panel (homeview-setup.js). host is the element to fill; layer is that surface's own
        App layer (the page's menus, redraws and cleanup hang off it; call layer.willClose() before discarding the host). */
    embed: function (host, layer, page) {
      if (!host || !layer || !PAGES[page] || !BUILD[page]) return null;
      layer.closing = false;
      settingsPage(host, layer, page);
      return layer.settings;
    }
  };
  if (RW.load("reduce", false)) document.documentElement.classList.add("reduce");
  // hairlines one device pixel thick where Safari draws half pixels (iOS 8 and later on Retina)
  if ((window.devicePixelRatio || 1) >= 2 && !(RW.ios && RW.ios < 8)) document.documentElement.classList.add("hair");
})();
