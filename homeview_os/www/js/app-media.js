/* HomeMode Web: the media and people apps. Podcasts, News, TV (with the video chrome), Books, Photos and Find My
   (homeview-ipad Screens/PodcastsNewsTV.swift), the people avatars (Screens/PeopleScreens.swift; the Messages app was removed,
   owner 2026-11-06), Safari and Start Cooking (Screens/CookingScreens.swift, Services/CookingService.swift),
   Mirror (Screens/GateAndMirror.swift MirrorView), and Settings → Apps "Open in Apple's App" (SettingsScreen.swift appsPage,
   AppModel.swift AppScreen.appleURL and open(_:)).

   Where the data comes from (docs/notes/media-people.md has the long version). Sample data appears only in the sample home
   (Home.ha.fake); on a real Home Assistant each page shows that home's own data or says plainly that there is none:
     Podcasts, Books, TV   media_player/browse_media on a player that can browse (Music Assistant first); sample: the native demo.
     News                  Feedreader's event.* entities (and feed sensors with an `entries` list); sample: the native stories.
     Find My               person.* and device_tracker.* entities, zone.* for places and distances, in the sample home too.
     Photos                image.* entities and cameras, through the add-on's picture proxy; sample: the generated art.
     Safari                a page in a frame (many sites refuse frames: Open in New Tab); the built-in recipe page.
     Mirror                getUserMedia's front camera (HTTPS or localhost only).
   Test flags: ?mediaapp=<app id> (&podshow=<n> &tvlink=1 &tvplay=1 &cook=1|steps &step=<n> &ingredients=1 &findtab=<0-2>
   &ring=1), ?appleapps=1, ?medialive=1 (the sample home through the real-Home-Assistant paths, with sample answers).
   Plain ES5 for old Safari. */
(function () {
  "use strict";
  var RW = window.RW, App = RW.App, Home = RW.Home, px = RW.px, esc = RW.esc, icon = RW.icon;
  var M = RW.Media = { dryRun: false, lastHandoff: null, live: RW.params.medialive === "1" };
  /** The sample home, unless ?medialive=1 asks for the real-Home-Assistant paths. */
  function fake() { return !!(Home.ha && Home.ha.fake) && !M.live; }
  M.fake = fake;

  /** The skip glyphs (gobackward.15, goforward.30 …): our own arc and arrowhead with the seconds set in type. */
  function skipIcon(back, n, size) {
    var s = size.toFixed(2), g = '<path d="M12 3.2A8.8 8.8 0 1 1 3.6 9.2" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><path d="M11 .4l4.2 2.8L11 6z" fill="currentColor"/>';
    return '<svg class="ic" width="' + s + '" height="' + s + '" viewBox="0 0 24 24">' + (back ? '<g transform="translate(24,0) scale(-1,1)">' + g + '</g>' : g) +
      '<text x="12" y="15.4" text-anchor="middle" font-size="7.6" font-weight="700" fill="currentColor" font-family="' + RW.FONT.replace(/"/g, "'") + '">' + n + '</text></svg>';
  }

  /* ================= shared pieces ================= */
  function div(cls, html) { return RW.el("div", cls, html); }
  function f(sz) { return "font-size:" + px(sz) + ";"; }
  /** AppTopBar's sizes (Metrics.bar), m = 1024 sideways, the canvas width upright. */
  function bar() { var m = RW.portrait ? Math.min(RW.W, 1024) : 1024; return { m: m, inset: m * 0.06, button: m * 0.09, trailing: m * 0.09, time: m * 0.03 / 0.705, h: m * 0.15 }; }
  /** Old WebKit's gradient syntax first, then the standard one: "v" top to bottom, "d" top left to bottom right. */
  function grad(dir, a, b) {
    return dir === "d" ? "background:" + a + ";background:-webkit-linear-gradient(top left," + a + "," + b + ");background:linear-gradient(to bottom right," + a + "," + b + ");"
      : "background:" + a + ";background:-webkit-linear-gradient(top," + a + "," + b + ");background:linear-gradient(to bottom," + a + "," + b + ");";
  }
  /** Into a style="" attribute: RW.safeURL (http(s), data:image, blob:, same-origin paths; quotes, brackets and spaces
      percent-encoded), then "&" as &amp; so an "&quot;" in the address can't close the url() (security review 2, L-5). */
  function bgImage(url) { var u = RW.safeURL(url); return u ? "background-image:url(&quot;" + u.replace(/&/g, "&amp;") + "&quot;);" : ""; }
  function pic(path) { return !path ? null : /^https?:/.test(path) ? path : RW.haImage(path); }
  function closest(t, sel) { return t && t.closest ? t.closest(sel) : null; }
  function stop(e) { if (e && e.stopPropagation) e.stopPropagation(); }
  /** A swipe up from the bottom edge, or in from the left edge, closes the page (as pages.js does). */
  function edgeClose(layer) {
    return function (p) {
      if (p.y > RW.H - 70 || p.x < 36) {
        var st = p;
        return { claimed: false, move: function (q) { if (q.y - st.y < -90 || q.x - st.x > 140) { this.claimed = true; layer.close(); } }, up: function () {}, cancel: function () {} };
      }
      return null;
    };
  }
  /** Redraws a page when entities it shows change (Home.onEntity, mapped or not), at most every 250 ms and only while it is
      open; the listener goes when the page closes. `want(entityId)` picks the entities. */
  function watch(layer, want, redraw) {
    if (!Home.onEntity) return;
    var t = null, f = function (id) { if (!layer.closing && want(id) && !t) t = setTimeout(function () { t = null; if (!layer.closing) redraw(); }, 250); };
    Home.onEntity(f);
    var done = layer.didClose;
    layer.didClose = function () { clearTimeout(t); var l = Home.entityListeners || [], i = l.indexOf(f); if (i >= 0) l.splice(i, 1); if (done) done(); };
  }
  /** The top bar with a title, and helpers to change its round button and title in place (a sub-page's chevron). */
  /** light "white": a white or near-white page, whose X takes the grey disc (.gcircle.light.onwhite in app-media.css). */
  function topBar(inner, title, light, onClose) { var b = RW.topBar(title, !!light, onClose), x = b.querySelector("#close"); if (light === "white" && x) x.className += " onwhite"; inner.appendChild(b); return b; }
  function barSymbol(b, sym) { var c = b.querySelector("#close"); if (c) c.innerHTML = icon(sym, RW.n(bar().button * 0.42)); }
  function barTitle(b, t) { var e = b.querySelector(".tb-title"); if (e) e.textContent = t; }
  /** A round button in the bar's trailing slot, 22 pt left of the clock (AppTopBar's HStack spacing 14 and the clock's padding 8). */
  function barTrailing(b, sym, light, onTap, id) {
    var g = bar(), cw = RW.tw("12:00", g.time, 600), c = RW.glassCircle(sym, g.button, !!light, onTap, id);
    if (light === "white") c.className += " onwhite";
    RW.box(c, RW.W - g.trailing - cw - 22 - g.button, g.inset); b.appendChild(c); return c;
  }
  /** LargeTitleHeader: title cap 6% (font 8.5%) with its baseline at 15.2% of the short side, starting 2% right of the X. */
  function largeTitle(inner, title, color) {
    var m = Math.min(RW.W, RW.H), u = m / 1024, g = bar(), size = 87.2 * u;
    var t = div("mx-ltitle", esc(title));
    t.style.fontSize = px(size); t.style.lineHeight = px(size * 1.193); t.style.color = color || "#fff";
    RW.box(t, g.inset + g.button + m * 0.02, 155.6 * u - 0.952 * size, RW.W * 0.6); inner.appendChild(t);
    return t;
  }
  var CONTENT_TOP = 0.205;   // LargeTitleHeader.contentTop
  /** A scrolling list (the router lets only lists with st-scroll and friends scroll). */
  function scroller(cls) { return div("st-scroll mx-scroll" + (cls ? " " + cls : "")); }
  function sec(s) { var n = Math.max(0, Math.floor(s || 0)); return n >= 3600 ? Math.floor(n / 3600) + ":" + RW.pad2(Math.floor(n % 3600 / 60)) + ":" + RW.pad2(n % 60) : Math.floor(n / 60) + ":" + RW.pad2(n % 60); }
  function plainText(s) {
    return String(s || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
  }
  function nameOf(s) { return (s.attributes && s.attributes.friendly_name) || s.entity_id.split(".")[1].replace(/_/g, " "); }
  function statesOf(dom) { var out = [], k; for (k in Home.states) if (k.indexOf(dom + ".") === 0) out.push(Home.states[k]); return out; }
  function ago(d) {
    if (!d) return "";
    var s = (Date.now() - d.getTime()) / 1000;
    if (s < 60) return window.RW.tr("Now");
    if (s < 3600) return Math.floor(s / 60) + window.RW.tr(" min ago");
    if (s < 86400) return Math.floor(s / 3600) + window.RW.tr(" hr ago");
    if (s < 172800) return window.RW.tr("Yesterday");
    return RW.DAYS[d.getDay()];
  }

  /* ---------- the person's disc (PersonAvatar): their own colour and initials, or their Home Assistant picture ---------- */
  var HUES = ["#FF2D55", "#FF9500", "#30B0C7", "#007AFF", "#AF52DE", "#00C7BE"];
  function hueOf(name) { var sum = 0; for (var i = 0; i < name.length; i++) sum += name.charCodeAt(i); return HUES[sum % HUES.length]; }
  function initials(name) { return name.split(/\s+/).filter(function (w) { return w; }).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join(""); }
  /** The sample home's people pictures (js/demo-photos.js RW.demoPerson: square, 512 px): Find My's Home Assistant people,
      matched to the sample faces by who they are. */
  var FACES = { "person.alex": "dad", "person.sam": "mom", "person.grandma": "grandma", "person.jordan": "friend" };
  function demoFace(key) { return FACES[key] && RW.demoPerson ? RW.demoPerson(FACES[key]) : null; }
  function avatar(p, size) {
    var hue = hueOf(p.name), img = p.picture ? '<i class="mx-avimg" style="' + bgImage(p.picture) + '"></i>' : "";
    return '<div class="mx-av" style="width:' + px(size) + ';height:' + px(size) + ';' + grad("v", hue, RW.mix(hue, "#000000", 0.25)) + '"><span style="' + f(size * 0.36) + '">' + esc(initials(p.name)) + '</span>' + img + '</div>';
  }
  M.avatar = avatar;

  /* ================= Open in Apple's App (AppScreen.appleURL, AppModel.open, Settings → Apps) ================= */
  var APPLE = { findMy: "findmy://", audiobooks: "ibooks://", tv: "videos://", news: "applenews://", podcasts: "podcasts://",
    music: "music://", safari: "x-web-search://", calendar: "calshow://", reminders: "x-apple-reminderkit://", photos: "photos-redirect://", weather: "weather://",
    homeApp: "com.apple.home://", clock: "clock-worldclock://", timers: "clock-timer://", alarms: "clock-alarm://", worldClock: "clock-worldclock://" };
  /** Apple's app addresses open only on an iPad or iPhone (iPadOS 13 and later reports itself as a Mac with touch). */
  function onApple() { var ua = navigator.userAgent || ""; return RW.ios != null || /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && (navigator.maxTouchPoints || 0) > 1); }
  /** Hands a URL to the system (sms:, an Apple app). If the page is still showing after a moment, nothing took it: `failed` runs. */
  function handoff(url, failed) {
    M.lastHandoff = url;
    if (M.dryRun) return;
    var gone = false, mark = function () { if (document.hidden) gone = true; };
    document.addEventListener("visibilitychange", mark);
    window.addEventListener("pagehide", mark);
    try { (window.top || window).location.href = url; } catch (e) { try { location.href = url; } catch (e2) {} }
    setTimeout(function () { document.removeEventListener("visibilitychange", mark); window.removeEventListener("pagehide", mark); if (!gone && failed) failed(); }, 2500);
  }
  M.handoff = handoff;
  var AA = RW.AppleApps = {
    urls: APPLE,
    available: onApple,
    /** On the web nothing hands off until it is turned on: every page here shows the home's own data from Home Assistant. */
    prefs: function () { return RW.load("appleApps", []); },
    isOn: function (id) { return this.prefs().indexOf(id) >= 0; },
    set: function (id, on) { var l = this.prefs().filter(function (x) { return x !== id; }); if (on) l.push(id); RW.save("appleApps", l); },
    list: function () { var apps = RW.apps(), out = []; for (var id in apps) if (APPLE[id]) out.push(id); return out; },
    /** Opens Apple's app when this one is set to and the device can; if that fails, HomeMode's own page opens (AppModel.open). */
    open: function (id, own) {
      if (!this.isOn(id) || !onApple() || RW.params.inapp) { own(); return false; }
      handoff(APPLE[id], own); return true;
    }
  };
  /** Every app with an Apple counterpart goes through AA.open, the apps of the other files too: their own open (or screen) runs
      unchanged unless Settings → Apps turns the hand-off on. Later registrations are wrapped as they come in. */
  function wrapApp(id, fresh) {
    var a = RW.apps()[id]; if (!a || !APPLE[id]) return;
    var src = (fresh && fresh.open) || a._aaOrig || (a.open && a.open !== a._aaWrap ? a.open : null);
    if (!src && a.screen) src = function (r) { App.openScreen(a.screen, r); };
    if (!src) return;
    a._aaOrig = src;
    if (!a._aaWrap) a._aaWrap = function (r) { AA.open(id, function () { a._aaOrig(r); }); };
    a.open = a._aaWrap;
  }
  var baseRegister = RW.registerApp;
  RW.registerApp = function (id, o) { baseRegister(id, o); if (o && (o.open || o.screen)) { var a = RW.apps()[id]; if (a && o.open) a._aaOrig = null; wrapApp(id, o); } };
  for (var aid in RW.apps()) wrapApp(aid);

  /** Settings → Apps as its own page, in Settings' look (its file has no way to add a page yet: see the notes). */
  function appleAppsPage(inner, layer) {
    inner.classList.add("st");
    var g = bar(), S = { text: 20.4, foot: 17, row: 52.8, icon: 34.8, pad: 20, radius: 22 };
    var bodyEl = scroller("mx-aa"); RW.box(bodyEl, RW.portrait ? 38 : RW.W * 0.18, g.h, RW.portrait ? RW.W - 76 : RW.W * 0.64, RW.H - g.h); inner.appendChild(bodyEl);
    var b = topBar(inner, null, "white", function () { layer.close(); });
    var t = div("st-title ell", window.RW.tr("Apps")); t.style.fontSize = px(52); t.style.top = px(g.inset); t.style.height = t.style.lineHeight = px(g.button); t.style.left = px(g.inset + g.button + 22); t.style.width = px(400); b.appendChild(t);
    function draw() {
      var ok = onApple(), apps = RW.apps(), ids = AA.list();
      var rows = ids.map(function (id, i) {
        var on = AA.isOn(id);
        return (i ? '<div class="st-sep" style="margin-left:' + px(S.icon + 14) + '"></div>' : "") + '<div class="st-line" data-aa="' + id + '" style="min-height:' + px(S.row) + ';padding-right:' + px(S.pad) + (ok ? "" : ";opacity:.45") + '">' +
          '<span class="mx-aaic" style="width:' + px(S.icon) + ';height:' + px(S.icon) + '">' + RW.appIconHTML(id, S.icon) + '</span><span class="st-tx ell" style="' + f(S.text) + 'margin-left:' + px(14) + '">' + esc(apps[id].title) + '</span>' +
          '<span class="st-sw' + (on ? " on" : "") + '" style="width:' + px(61.2) + ';height:' + px(37.2) + ';border-radius:' + px(18.6) + '"><i style="width:' + px(32.4) + ';height:' + px(32.4) + ';top:' + px(2.4) + ';left:' + px(on ? 26.4 : 2.4) + '"></i></span></div>';
      }).join("");
      var foot = "Choose which apps open in Apple's own app instead of HomeMode's. Apple's app takes over the screen; swipe up to come back." +
        (ok ? window.RW.tr(" If the iPad is locked to HomeMode with Guided Access, turn it off to use this.") : window.RW.tr(" Apple's apps open only on an iPad or iPhone, so on this screen every app stays in HomeMode."));
      bodyEl.innerHTML = '<div style="padding:' + px(14) + ' 0 ' + px(48) + '"><div class="st-group"><div class="st-gh" style="' + f(S.foot) + 'padding:0 ' + px(S.pad) + ';margin-bottom:' + px(8) + window.RW.tr('">OPEN IN APPLE\'S APP</div>') +
        '<div class="st-card" style="border-radius:' + px(S.radius) + ';padding-left:' + px(S.pad) + '">' + rows + '</div><div class="st-gf" style="' + f(S.foot) + 'padding:0 ' + px(S.pad) + ';margin-top:' + px(8) + '">' + esc(foot) + '</div></div></div>';
    }
    draw();
    bodyEl.addEventListener("click", function (e) { var r = closest(e.target, "[data-aa]"); if (!r || !onApple()) return; stop(e); var id = r.getAttribute("data-aa"); AA.set(id, !AA.isOn(id)); draw(); });
    layer.down = edgeClose(layer);
  }

  /* ================= Home Assistant media browsing (media_player/browse_media) ================= */
  var BROWSE = 131072;
  var KINDS = {
    podcasts: { cls: ["podcast"], re: /podcast/i },
    audiobooks: { cls: ["audiobook", "book"], re: /audio ?books?|^books$/i },
    tv: { cls: ["tv_show", "movie", "video", "channel", "season", "episode"], re: /\btv\b|shows?|movies?|films?|videos?|watch/i }
  };
  function browsers() {
    return statesOf("media_player").filter(function (s) { return ((s.attributes.supported_features || 0) & BROWSE) && s.state !== "unavailable"; })
      .sort(function (a, b) { var ma = a.attributes.mass_player_type ? 0 : 1, mb = b.attributes.mass_player_type ? 0 : 1; return ma - mb || (a.state === "playing" ? -1 : 0) - (b.state === "playing" ? -1 : 0); });
  }
  function browseMsg(player, id, type) { var msg = { type: "media_player/browse_media", entity_id: player }; if (id) { msg.media_content_id = id; msg.media_content_type = type; } return Home.ha.send(msg); }
  function matches(node, k) { return node && (k.cls.indexOf(node.media_class) >= 0 || k.cls.indexOf(node.children_media_class) >= 0 || k.re.test(node.title || "")); }
  function item(n) {
    return { title: n.title || "", id: n.media_content_id, type: n.media_content_type, canPlay: !!n.can_play, canExpand: !!n.can_expand, cls: n.media_class || "",
      thumb: pic(n.thumbnail), sub: n.media_artist || n.artist || "" };
  }
  var libCache = {};
  /** The first library of a kind on a player that can browse: its root's child that looks like it (by class or title), one level
      deeper for at most three folders. cb({ player, node, items }) or cb(null). */
  M.library = function (kind, cb) {
    var c = libCache[kind]; if (c && Date.now() - c.t < 60000) { cb(c.v); return; }
    var k = KINDS[kind], list = browsers(), i = 0;
    function done(v) { libCache[kind] = { t: Date.now(), v: v }; cb(v); }
    function open(player, node) {
      browseMsg(player, node.media_content_id, node.media_content_type).then(function (r) { done({ player: player, node: item(r || node), items: ((r && r.children) || []).map(item) }); }, function () { next(); });
    }
    function next() {
      if (i >= list.length) { done(null); return; }
      var player = list[i++].entity_id;
      browseMsg(player).then(function (root) {
        var kids = (root && root.children) || [], hit = kids.filter(function (n) { return matches(n, k); })[0];
        if (hit) { open(player, hit); return; }
        var folders = kids.filter(function (n) { return n.can_expand; }).slice(0, 3), j = 0;
        (function deeper() {
          if (j >= folders.length) { next(); return; }
          var fo = folders[j++];
          browseMsg(player, fo.media_content_id, fo.media_content_type).then(function (r) { var h = ((r && r.children) || []).filter(function (n) { return matches(n, k); })[0]; if (h) open(player, h); else deeper(); }, deeper);
        })();
      }, function () { next(); });
    }
    if (!Home.ha || !list.length) { cb(null); return; }
    next();
  };
  M.expand = function (player, it, cb) { browseMsg(player, it.id, it.type).then(function (r) { cb(((r && r.children) || []).map(item)); }, function () { cb([]); }); };
  M.play = function (player, it) { Home.ha.call("media_player", "play_media", player, { media_content_id: it.id, media_content_type: it.type }); };

  /* ================= placeholder art (ArtPlaceholder) ================= */
  var GLYPHS = ["mic.fill", "sun.max.fill", "fork.knife", "leaf.fill", "moon.stars.fill", "book.fill", "music.note", "hammer.fill", "tram.fill", "figure.hiking", "sofa.fill", "sparkles"];
  var OWN = { "Morning Light": "sun.max.fill", "The Long Table": "fork.knife", "Field Notes": "leaf.fill", "Small Machines": "gearshape.2.fill", "Night Sky": "moon.stars.fill", "Quiet Rooms": "sofa.fill",
    "Weekend Fix": "hammer.fill", "Story Time": "book.fill", "The Commute": "tram.fill", "Slow Food": "carrot.fill", "Trailheads": "figure.hiking", "Sound Check": "music.note" };
  var PAL = [["rgb(242,107,77)", "rgb(179,41,77)"], ["rgb(51,140,217)", "rgb(26,56,128)"], ["rgb(250,199,77)", "rgb(230,115,31)"], ["rgb(77,191,153)", "rgb(20,97,102)"], ["rgb(158,115,242)", "rgb(77,36,153)"], ["rgb(235,235,235)", "rgb(179,179,179)"]];
  function artGlyph(t) { if (OWN[t]) return OWN[t]; var h = 7; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return GLYPHS[Math.abs(h) % GLYPHS.length]; }
  function artPlaceholder(title, size) {
    var sum = 0; for (var i = 0; i < title.length; i++) sum += title.charCodeAt(i);
    var p = PAL[sum % PAL.length], light = sum % PAL.length === 5;
    return '<div class="mx-ph" style="' + grad("d", p[0], p[1]) + '"><span style="color:' + (light ? "rgba(38,38,38,.85)" : "rgba(255,255,255,.85)") + '">' + icon(artGlyph(title), RW.n(size * 0.3)) + '</span></div>';
  }

  /* ================= Podcasts ================= */
  var SHOWS = [[window.RW.tr("Morning Light"), window.RW.tr("HomeMode Radio")], [window.RW.tr("The Long Table"), window.RW.tr("Home Cookbook")], [window.RW.tr("Field Notes"), window.RW.tr("Garden Hour")], [window.RW.tr("Small Machines"), window.RW.tr("Tinker Works")], [window.RW.tr("Night Sky"), window.RW.tr("Backyard Astronomy")], [window.RW.tr("Quiet Rooms"), window.RW.tr("Design Desk")],
    [window.RW.tr("Weekend Fix"), window.RW.tr("House Works")], [window.RW.tr("Story Time"), window.RW.tr("Bedtime Club")], [window.RW.tr("The Commute"), window.RW.tr("City Desk")], [window.RW.tr("Slow Food"), window.RW.tr("Home Cookbook")], [window.RW.tr("Trailheads"), window.RW.tr("Outdoors Club")], [window.RW.tr("Sound Check"), window.RW.tr("Music Room")]];
  function sampleShows() { return SHOWS.map(function (s, i) { return { title: s[0], sub: s[1], id: "sample://show/" + i, sample: true, canExpand: true }; }); }
  function sampleEpisodes() { var out = [], now = Date.now(); for (var i = 1; i <= 8; i++) out.push({ title: window.RW.tr("Episode ") + (9 - i), date: new Date(now - 7 * i * 864e5), sample: true }); return out; }
  function podcastsPage(inner, layer) {
    var W = RW.W, g = bar(), st = { show: null, eps: null, query: "", lib: undefined, player: null };
    inner.setAttribute("style", inner.getAttribute("style") + ";" + grad("v", "rgb(82,31,128)", "rgb(15,15,15)"));
    var b = topBar(inner, window.RW.tr("Podcasts"), false, function () { if (st.show) { st.show = null; st.eps = null; draw(); } else layer.close(); });
    var body = div("mx-pod"); RW.box(body, 48, g.h + 20, W - 96, RW.H - g.h - 20); inner.appendChild(body);
    var nowEl = div("mx-npbar"), form = RW.el("form", "mx-search", '<span>' + icon("magnifyingglass", RW.n(26)) + window.RW.tr('</span><input type="search" placeholder="Search Podcasts" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">'));
    form.style.height = px(72); form.style.padding = "0 " + px(26); form.style.borderRadius = px(36); form.lastChild.style.fontSize = px(28); form.lastChild.style.marginLeft = px(12);
    var list = scroller("mx-podlist");
    body.appendChild(nowEl); body.appendChild(form); body.appendChild(list);
    form.addEventListener("submit", function (e) { e.preventDefault(); st.query = form.lastChild.value || ""; try { form.lastChild.blur(); } catch (er) {} draw(); });
    form.lastChild.addEventListener("input", function () { if (!form.lastChild.value && st.query) { st.query = ""; draw(); } });
    function shows() {
      var all = fake() ? sampleShows() : (st.lib ? st.lib.items : []), q = st.query.toLowerCase().replace(/^\s+|\s+$/g, "");
      return q ? all.filter(function (s) { return (s.title + " " + (s.sub || "")).toLowerCase().indexOf(q) >= 0; }) : all;
    }
    function nowBar() {
      var s = st.player && Home.states[st.player], a = s && s.attributes;
      if (!a || !a.media_title || (s.state !== "playing" && s.state !== "paused")) return "";
      var pos = +(a.media_position || 0); if (s.state === "playing" && a.media_position_updated_at) pos += (Date.now() - RW.date(a.media_position_updated_at).getTime()) / 1000;
      var c = function (inner_, act) { return '<div class="gcircle" data-np="' + act + '" style="width:' + px(54) + ';height:' + px(54) + ';margin-left:' + px(14) + '">' + inner_ + '</div>'; };
      return '<div class="mx-np" style="padding:' + px(14) + ';border-radius:' + px(30) + '"><div class="mx-grow"><div class="ell" style="' + f(28) + 'font-weight:600">' + esc(a.media_title) + '</div><div class="num" style="' + f(24) + 'opacity:.7">' + sec(pos) + " / " + sec(a.media_duration) + '</div></div>' +
        c(skipIcon(true, 15, RW.n(26)), "back") + c(icon(s.state === "playing" ? "pause.fill" : "play.fill", RW.n(24)), "toggle") + c(skipIcon(false, 30, RW.n(26)), "fwd") + '</div>';
    }
    function layout() {
      var y = 0, np = nowBar();
      nowEl.innerHTML = np; nowEl.style.display = np ? "block" : "none";
      if (np) y += 82 + 14;
      form.style.display = st.show ? "none" : ""; form.style.top = px(y);
      if (!st.show) y += 72 + 14;
      st.listH = RW.H - g.h - 20 - y;
      RW.box(list, 0, y, W - 96, st.listH);
    }
    /** Columns for the shows: at least 3 upright and 4 sideways, more when needed so two whole rows, art and both title lines,
        fit above the list's bottom fade (the last 12 %). */
    function gridCols() {
      var cols = RW.portrait ? 3 : 4, room = (st.listH || RW.H) * (RW.classic ? 1 : 0.88), label = 8 + 24 * 1.2 * 2;
      var most = (room - 2 * label - 30) / 2;
      while (cols < 7 && (W - 96 - 26 * (cols - 1)) / cols > most) cols++;
      return cols;
    }
    function draw() {
      barTitle(b, st.show ? st.show.title : window.RW.tr("Podcasts")); barSymbol(b, st.show ? "chevron.left" : "xmark");
      layout();
      var h = "";
      if (!st.show) {
        var l = shows(), cols = gridCols(), cw = (W - 96 - 26 * (cols - 1)) / cols;
        list.classList.add("mx-fade");
        if (!l.length) {
          var none = st.lib === undefined && !fake() ? [window.RW.tr("Loading Podcasts…"), ""] : (!fake() && !st.lib) ? [window.RW.tr("No Podcasts in Home Assistant"), window.RW.tr("Add Music Assistant with a podcast provider, and its shows appear here.")] : [window.RW.tr("Search for a Show"), window.RW.tr("Find a show by its name or a topic.")];
          h = '<div class="mx-empty" style="height:' + px(RW.H - g.h - 140) + '"><div style="opacity:.6">' + icon("dot.radiowaves.left.and.right", RW.n(64)) + '</div><div style="' + f(34) + 'font-weight:600;margin-top:' + px(14) + '">' + esc(none[0]) + '</div><div style="' + f(26) + 'opacity:.65;margin-top:' + px(14) + '">' + esc(none[1]) + '</div></div>';
        } else {
          h = '<div class="mx-grid" style="width:' + px(W - 96 + 3) + ';padding-bottom:' + px(60) + '">' + l.map(function (s, i) {
            var art = s.thumb ? '<i class="mx-img" style="' + bgImage(s.thumb) + '"></i>' : artPlaceholder(s.title, cw);
            return '<div class="mx-cell" data-show="' + i + '" style="width:' + px(cw) + ';margin:0 ' + px(i % cols === cols - 1 ? 0 : 26) + ' ' + px(30) + ' 0"><div class="mx-sq" style="width:' + px(cw) + ';height:' + px(cw) + ';border-radius:' + px(20) + '">' + art + '</div>' +
              '<div class="mx-clamp2" style="' + f(24) + 'font-weight:600;margin-top:' + px(8) + ';height:' + px(24 * 1.2 * 2) + ';line-height:1.2">' + esc(s.title) + '</div></div>';
          }).join("") + '</div>';
        }
        st.list = l;
      } else {
        list.classList.remove("mx-fade");
        var eps = st.eps;
        if (!eps) h = '<div class="mx-empty" style="height:' + px(300) + '"><div style="' + f(26) + window.RW.tr('opacity:.65">Loading…</div></div>');
        else if (!eps.length) h = '<div class="mx-empty" style="height:' + px(300) + '"><div style="' + f(26) + window.RW.tr('opacity:.65">No episodes</div></div>');
        else h = eps.slice(0, 40).map(function (e, i) {
          var playing = st.player && Home.states[st.player] && Home.states[st.player].attributes.media_title === e.title;
          return '<div class="mx-ep" data-ep="' + i + '" style="padding:' + px(14) + ';margin-bottom:' + px(10) + '"><span style="color:#AF52DE">' + icon(playing ? "waveform" : "play.circle.fill", RW.n(38)) + '</span><div class="mx-grow" style="margin-left:' + px(16) + '"><div class="mx-clamp2" style="' + f(30) + 'font-weight:600">' + esc(e.title) + '</div>' +
            (e.date ? '<div style="' + f(24) + 'opacity:.65;margin-top:' + px(3) + '">' + RW.MONTHS[e.date.getMonth()].slice(0, 3) + " " + e.date.getDate() + ", " + e.date.getFullYear() + '</div>' : (e.sub ? '<div class="ell" style="' + f(24) + 'opacity:.65;margin-top:' + px(3) + '">' + esc(e.sub) + '</div>' : "")) + '</div></div>';
        }).join("");
      }
      list.innerHTML = h;
    }
    function openShow(s) {
      st.show = s; st.eps = null; list.scrollTop = 0; draw();
      if (s.sample) { st.eps = sampleEpisodes(); draw(); return; }
      M.expand(st.lib.player, s, function (l) { if (st.show === s) { st.eps = l; draw(); } });
    }
    list.addEventListener("click", function (e) {
      var c = closest(e.target, "[data-show]"), ep = closest(e.target, "[data-ep]");
      if (c) { stop(e); openShow(st.list[+c.getAttribute("data-show")]); return; }
      if (ep && st.eps) {
        stop(e); var it = st.eps[+ep.getAttribute("data-ep")];
        if (it.sample || !st.lib) return;   // the sample episodes have no audio (as in the native demo)
        if (it.canPlay) { M.play(st.lib.player, it); st.player = st.lib.player; setTimeout(draw, 600); }
        else if (it.canExpand) openShow(it);
      }
    });
    nowEl.addEventListener("click", function (e) {
      var c = closest(e.target, "[data-np]"); if (!c || !st.player) return; stop(e);
      var a = c.getAttribute("data-np"), s = Home.states[st.player], at = s.attributes, pos = +(at.media_position || 0);
      if (a === "toggle") Home.ha.call("media_player", "media_play_pause", st.player);
      else Home.ha.call("media_player", "media_seek", st.player, { seek_position: Math.max(0, pos + (a === "back" ? -15 : 30)) });
    });
    draw();
    if (!fake()) M.library("podcasts", function (lib) { st.lib = lib; draw(); });   // the bar shows only what this page started
    var tick = setInterval(function () { if (st.player && nowEl.style.display !== "none") layout(); }, 1000);
    layer.update = function (w) { if (w && w.id && w.id === st.player) layout(); };
    layer.didClose = function () { clearInterval(tick); };
    layer.down = edgeClose(layer);
    layer.openShow = function (i) { var l = shows(); if (l[i]) openShow(l[i]); };
  }

  /* ================= News ================= */
  var SAMPLE_NEWS = [
    { title: window.RW.tr("City opens its first riverfront park in forty years"), summary: window.RW.tr("Thousands turned out for the opening weekend of the new green space along the old shipping docks."), source: window.RW.tr("Local") },
    { title: window.RW.tr("Why winter tomatoes might finally taste good"), summary: window.RW.tr("Growers say a new greenhouse method brings summer flavor to the off season."), source: window.RW.tr("Food") },
    { title: window.RW.tr("A clear night for the meteor shower this weekend"), summary: window.RW.tr("Forecasters expect dark skies and good viewing after midnight."), source: window.RW.tr("Science") },
    { title: window.RW.tr("High school robotics team heads to nationals"), summary: window.RW.tr("The team built its entry from parts donated by local shops."), source: window.RW.tr("Local") }];
  /** Feedreader makes one event entity per feed, holding its latest entry; feed sensors (feedparser) carry a list of entries. */
  M.newsStories = function () {
    if (fake()) return SAMPLE_NEWS;
    var out = [];
    statesOf("event").forEach(function (s) {
      var a = s.attributes || {}, fr = a.event_type === "feedreader" || (a.event_types || []).indexOf("feedreader") >= 0;
      if (a.title && (fr || a.link)) out.push({ title: plainText(a.title), summary: plainText(a.description || a.content || a.summary).slice(0, 320), link: a.link, source: nameOf(s), date: RW.date(s.state && /^\d{4}-/.test(s.state) ? s.state : s.last_changed) });
    });
    statesOf("sensor").forEach(function (s) {
      var e = s.attributes && s.attributes.entries; if (!e || !e.length || !e[0].title) return;
      e.slice(0, 8).forEach(function (x) { out.push({ title: plainText(x.title), summary: plainText(x.summary || x.description).slice(0, 320), link: x.link, source: nameOf(s), date: x.published ? RW.date(x.published) : RW.date(s.last_changed) }); });
    });
    out.sort(function (a, b) { return (b.date ? b.date.getTime() : 0) - (a.date ? a.date.getTime() : 0); });
    return out.slice(0, 13);
  };
  var speech = window.speechSynthesis && window.SpeechSynthesisUtterance ? window.speechSynthesis : null;
  function newsPage(inner, layer) {
    var W = RW.W, g = bar(), portrait = RW.portrait, st = { reading: null, list: [] };
    inner.style.background = "rgb(18,18,18)";
    topBar(inner, window.RW.tr("News"), false, function () { layer.close(); });
    var sc = scroller("mx-news"); RW.box(sc, 0, g.h, W, RW.H - g.h); inner.appendChild(sc);
    function card(s, i, lead) {
      var speak = speech ? '<div class="gcircle mx-speak" data-read="' + i + '" style="width:' + px(76) + ';height:' + px(76) + '">' + icon(st.reading === i ? "stop.fill" : "speaker.wave.2.fill", RW.n(76 * 0.42)) + '</div>' : "";
      var text = '<div class="mx-ntext"><div style="' + f(26) + 'font-weight:700;color:rgb(255,115,115)">' + esc(s.source) + '</div><div class="mx-clamp" style="' + f(lead ? 44 : 34) + 'font-weight:600;margin-top:' + px(8) + ';-webkit-line-clamp:6">' + esc(s.title) + '</div>' +
        (s.summary ? '<div class="mx-clamp" style="' + f(lead ? 30 : 26) + 'opacity:.72;margin-top:' + px(8) + ';-webkit-line-clamp:5">' + esc(s.summary) + '</div>' : "") + '</div>';
      var pad = portrait ? 30 : 40, inside = !portrait && lead ? '<div class="mx-row">' + text + '<div style="width:' + px(24) + ';flex:none"></div>' + speak + '</div>' : text + '<div class="mx-fill" style="min-height:' + px(14) + '"></div><div class="mx-foot">' + speak + '</div>';
      return '<div class="mx-ncard' + (lead ? " lead" : "") + '" data-story="' + i + '" style="padding:' + px(pad) + ';border-radius:' + px(34) + '">' + inside + '</div>';
    }
    function draw() {
      var l = st.list = M.newsStories(), gap = portrait ? 18 : 28, h = "";
      if (!l.length) h = '<div class="mx-empty" style="height:100%"><div style="opacity:.55">' + icon("newspaper.fill", RW.n(64)) + '</div><div style="' + f(34) + 'font-weight:600;margin-top:' + px(14) + window.RW.tr('">No News in Home Assistant</div><div style="') + f(26) + 'opacity:.65;margin-top:' + px(10) + ';max-width:' + px(720) + window.RW.tr('">Add the Feedreader integration with the feeds you like, and their headlines appear here.</div></div>');
      else {
        var rest = l.length - 1, ncol = portrait ? 1 : (rest % 3 === 0 ? 3 : 2), count = portrait ? rest : Math.max(ncol, Math.floor(rest / ncol) * ncol);
        h = card(l[0], 0, true);
        var rows = "", i;
        for (i = 0; i < Math.min(count, rest); i += ncol) {
          var row = "";
          for (var j = 0; j < ncol; j++) { var k = 1 + i + j; row += (j ? '<div style="width:' + px(18) + ';flex:none"></div>' : "") + (k <= rest ? card(l[k], k, false) : '<div class="mx-ncell"></div>'); }
          rows += '<div class="mx-nrow" style="margin-top:' + px(i ? 18 : gap) + '">' + row + '</div>';
        }
        h += rows;
      }
      sc.innerHTML = '<div class="mx-ncol" style="padding:' + px(24) + ' ' + px(48) + ';min-height:' + px(Math.max(0, RW.H - g.h)) + '">' + h + '</div>';
    }
    function say(i) {
      speech.cancel();
      if (st.reading === i) { st.reading = null; draw(); return; }
      var s = st.list[i], u = new window.SpeechSynthesisUtterance(s.title + ". " + (s.summary || ""));
      u.onend = function () { if (st.reading === i) { st.reading = null; draw(); } };
      st.reading = i; draw(); speech.speak(u);
    }
    sc.addEventListener("click", function (e) { var r = closest(e.target, "[data-read]"); if (r && speech) { stop(e); say(+r.getAttribute("data-read")); } });
    draw();
    layer.willClose = function () { if (speech && st.reading != null) speech.cancel(); };
    // a feed's entity changes when a new entry comes in (not while a story is being read out)
    watch(layer, function (id) { return id.indexOf("event.") === 0 || id.indexOf("sensor.") === 0 && Home.states[id] && Home.states[id].attributes && Home.states[id].attributes.entries; }, function () { if (st.reading == null) draw(); });
    layer.down = edgeClose(layer);
  }

  /* ================= TV and the video chrome ================= */
  function tvPage(inner, layer) {
    function tvThumb(u){if(!u)return "";u=String(u);if(/^https?:\/\//i.test(u))return u;if(/^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(u)&&u.length<260000)return u;if(/^\/api\/(?:media_player_proxy\/|image_proxy\/|image\/serve\/|camera_proxy\/)/.test(u))return pic(u);return "";}
    function convert(n,player) {
      if(!n)return null;var cls=String(n.media_class||""),type=String(n.media_content_type||"");
      var folder=!!n.can_expand;
      if(!folder&&(!n.can_play||!/video|movie|episode|channel|tv_show/i.test(cls+" "+type)))return null;
      return {id:n.media_content_id,type:n.media_content_type,title:n.title||"Media",folder:folder,player:player||"",thumb:tvThumb(n.thumbnail),sub:cls.replace(/_/g," "),mediaKind:cls,overview:n.description||"",duration:0};
    }
    function browse(top,refresh) {
      if(fake()||!Home.ha||!Home.ha.send)return Promise.resolve([]);
      if(top&&top.player)return browseMsg(top.player,top.id,top.type).then(function(r){return ((r&&r.children)||[]).map(function(n){return convert(n,top.player);}).filter(Boolean);});
      var m={type:"media_source/browse_media"};if(top&&top.id)m.media_content_id=top.id;
      function playerLibrary(){
        if(refresh)delete libCache.tv;
        return new Promise(function(resolve){M.library("tv",function(l){resolve(l?l.items.filter(function(i){return i.canExpand||(i.canPlay&&/video|movie|episode|channel|tv_show/i.test(i.cls+" "+i.type));}).map(function(i){return {id:i.id,type:i.type,title:i.title,folder:i.canExpand,player:l.player,thumb:i.thumb,sub:i.cls,mediaKind:i.cls};}):[]);});});
      }
      return Home.ha.send(m).then(function(r){var nodes=((r&&r.children)||[]).map(function(n){return convert(n,"");}).filter(Boolean);return nodes.length||top?nodes:playerLibrary();},function(e){if(top)throw e;return playerLibrary();});
    }
    RW.TV.page(inner,layer,{bar:bar,topBar:topBar,barTrailing:barTrailing,edgeClose:edgeClose,videoChrome:videoChrome,
      safeThumb:function(u){return RW.TV.url(u)||(/^ha\/api\//.test(String(u||""))||/^data:image\/(?:png|jpeg|webp|gif);base64,/.test(String(u||""))?RW.safeURL(u):null);},
      currentVideo:function(){var a=statesOf("media_player").filter(function(s){return /^(playing|paused)$/.test(s.state)&&/^(video|movie|episode|tvshow|tv_show|channel)$/.test(s.attributes.media_content_type||"")&&s.attributes.media_title;})[0];if(!a)return null;return {title:a.attributes.media_title,sub:nameOf(a),thumb:tvThumb(a.attributes.entity_picture),mediaKind:a.attributes.media_content_type,duration:Number(a.attributes.media_duration||0)*1000,position:Number(a.attributes.media_position||0)*1000,playing:a.state==="playing",control:!!((a.attributes.supported_features||0)&(a.state==="playing"?1:16384))};},
      toggleCurrent:function(){var a=statesOf("media_player").filter(function(s){return /^(playing|paused)$/.test(s.state)&&/^(video|movie|episode|tvshow|tv_show|channel)$/.test(s.attributes.media_content_type||"")&&s.attributes.media_title;})[0];if(!a||!Home.ha)return;var f=a.state==="playing"?1:16384;if(!((a.attributes.supported_features||0)&f))return;var r=Home.ha.send({type:"call_service",domain:"media_player",service:a.state==="playing"?"media_pause":"media_play",target:{entity_id:a.entity_id},service_data:{}});if(r&&r.catch)r.catch(function(){alert(RW.tr("Playback failed."));});},
      haBrowse:browse,libraries:function(){return browsers().map(function(s){return {id:s.entity_id,name:nameOf(s)};});},outputs:function(){return statesOf("media_player").filter(function(s){return s.state!=="unavailable"&&((s.attributes.supported_features||0)&512);}).map(function(s){return {id:s.entity_id,name:nameOf(s)};});},
      haPlay:function(player,it){try{var r=Home.ha.send({type:"call_service",domain:"media_player",service:"play_media",target:{entity_id:player},service_data:{media_content_id:it.id,media_content_type:it.type}});if(r&&r.catch)r.catch(function(){alert(RW.tr("Playback failed. Check the selected Home Assistant player."));});}catch(e){alert(RW.tr("Playback failed. Check the selected Home Assistant player."));}}
    });
    watch(layer,function(id){return id.indexOf("media_player.")===0;},function(){if(layer.update)layer.update("all");});
  }
  /** VideoChrome: X and the mute capsule at the corners, −10 / play-pause / +10 glass circles across the middle, the title with a
      "…" menu over a glass scrubber capsule with elapsed and remaining time. Positions are fractions of the height; u = m / 865. */
  function videoChrome(host, url, title, onClose) {
    var W = RW.W, H = RW.H, u = Math.min(W, H) / 865, g = bar();
    var el = div("mx-video"), v = RW.el("video");
    v.setAttribute("playsinline", ""); v.setAttribute("webkit-playsinline", ""); v.setAttribute("preload", "metadata");
    v.src = url; el.appendChild(v);
    var chrome = div("mx-vchrome");
    function round(sym, d, gl, cx, cy, act) { return '<div class="gcircle mx-vc" data-v="' + act + '" style="left:' + px(cx - d * u / 2) + ';top:' + px(cy - d * u / 2) + ';width:' + px(d * u) + ';height:' + px(d * u) + '">' + sym + '</div>'; }
    var capH = 76, capW = 163;
    chrome.innerHTML = '<div class="mx-vgrad"></div>' +
      '<div class="gcircle mx-vc" data-v="close" id="video-close" style="left:' + px(48) + ';top:' + px(40) + ';width:' + px(76) + ';height:' + px(76) + '">' + icon("xmark", RW.n(36 * 0.8)) + '</div>' +
      '<div class="gcircle mx-vc mx-vcap" data-v="mute" style="left:' + px(W - 48 - capW) + ';top:' + px(40) + ';width:' + px(capW) + ';height:' + px(capH) + ';border-radius:' + px(capH / 2) + '"></div>' +
      round(skipIcon(true, 10, RW.n(54 * u)), 108, 54, W / 2 - 152 * u, H * 0.4982, "back") + round(icon("pause.fill", RW.n(66 * u)), 145, 66, W / 2, H * 0.4982, "toggle") + round(skipIcon(false, 10, RW.n(54 * u)), 108, 54, W / 2 + 153 * u, H * 0.4982, "fwd") +
      '<div class="mx-vtitle ell" style="left:' + px(71 * u) + ';width:' + px(W - 2 * 71 * u - 100 * u) + ';top:' + px(H * 0.809 - 0.952 * 48 * u) + ';' + f(48 * u) + '">' + esc(title) + '</div>' +
      '<div class="gcircle mx-vc" data-v="menu" style="left:' + px(W - 48 - 76) + ';top:' + px(H * 0.7896 - 38) + ';width:' + px(76) + ';height:' + px(76) + '">' + icon("ellipsis", RW.n(34)) + '</div>' +
      '<div class="gcircle mx-vscrub num" style="left:' + px(47 * u) + ';top:' + px(H * 0.8994 - 34 * u) + ';width:' + px(W - 2 * 47 * u) + ';height:' + px(68 * u) + ';border-radius:' + px(34 * u) + ';padding:0 ' + px(22 * u) + ';' + f(24 * u) + '">' +
      '<span class="mx-vt0" style="min-width:' + px(52 * u) + '">0:00</span><span class="mx-vbar" data-v="seek" style="height:' + px(40) + ';margin:0 ' + px(20 * u) + '"><i style="height:' + px(8 * u) + ';border-radius:' + px(4 * u) + '"><b style="width:0"></b></i></span><span class="mx-vt1" style="min-width:' + px(66 * u) + ';text-align:right">-0:00</span></div>';
    el.appendChild(chrome); host.appendChild(el);
    var t0 = chrome.querySelector(".mx-vt0"), t1 = chrome.querySelector(".mx-vt1"), fill = chrome.querySelector(".mx-vbar b"), tog = chrome.querySelector('[data-v="toggle"]'), cap = chrome.querySelector(".mx-vcap"), shown = true, menu = null;
    function drawCap() { cap.innerHTML = '<span style="opacity:' + (v.muted ? 0.32 : 1) + '">' + icon(v.muted ? "speaker.slash.fill" : "speaker.wave.2.fill", RW.n(24 * 1.1)) + '</span>'; }
    function times() {
      var live = v.duration === Infinity, d = isFinite(v.duration) ? v.duration : 0, p = v.currentTime || 0;
      t0.textContent = sec(p); t1.textContent = live ? RW.tr("LIVE") : "-" + sec(Math.max(0, d - p)); fill.style.width = (d ? p / d * 100 : 0).toFixed(2) + "%";
    }
    function playing() { tog.innerHTML = icon(v.paused ? "play.fill" : "pause.fill", RW.n(66 * u)); }
    drawCap(); v.addEventListener("timeupdate", times); v.addEventListener("durationchange", times); v.addEventListener("play", playing); v.addEventListener("pause", playing);
    v.addEventListener("error", function () { tog.innerHTML = icon("play.fill", RW.n(66 * u)); t1.textContent = window.RW.tr("Can't play this link"); var note=div("hf-tv-video-error",esc(RW.tr("This stream cannot be played in this browser. Check HTTPS, format and access, or use the provider web player.")));el.appendChild(note); });
    try { var pr = v.play(); if (pr && pr.catch) pr.catch(function () { playing(); }); } catch (e) {}
    function closeMenu() { if (menu) { menu.parentNode.removeChild(menu); menu = null; } }
    function openMenu() {
      closeMenu(); menu = div("mx-vmenu");
      menu.innerHTML = [["start", window.RW.tr("Start Over")], ["0.5", "0.5x"], ["1", window.RW.tr("Normal")], ["1.5", "1.5x"], ["2", "2x"]].map(function (o, i) { return '<div data-vm="' + o[0] + '" style="' + f(24) + 'height:' + px(58) + ';padding:0 ' + px(22) + (i === 1 ? ";border-top:" + px(6) + " solid rgba(255,255,255,.08)" : "") + '">' + o[1] + (o[0] !== "start" && +o[0] === v.playbackRate ? '<span style="margin-left:auto">' + icon("checkmark", RW.n(22)) + '</span>' : "") + '</div>'; }).join("");
      RW.box(menu, W - 48 - 300, H * 0.7896 - 38 - 5 * 58 - 24, 300); menu.style.borderRadius = px(22); chrome.appendChild(menu);
    }
    var lastTap = 0;
    el.addEventListener("click", function (e) {
      stop(e);
      var m = closest(e.target, "[data-vm]"), c = closest(e.target, "[data-v]");
      if (m) { var k = m.getAttribute("data-vm"); if (k === "start") v.currentTime = 0; else v.playbackRate = +k; closeMenu(); return; }
      if (menu) { closeMenu(); return; }
      if (!c || !shown) { shown = !shown; chrome.style.opacity = shown ? 1 : 0; chrome.style.pointerEvents = shown ? "auto" : "none"; return; }
      var a = c.getAttribute("data-v");
      if (a === "close") api.close();
      else if (a === "toggle") { if (v.paused) { try { v.play(); } catch (er) {} } else v.pause(); }
      else if (a === "back") v.currentTime = Math.max(0, (v.currentTime || 0) - 10);
      else if (a === "fwd") v.currentTime = (v.currentTime || 0) + 10;
      else if (a === "mute") { v.muted = !v.muted; drawCap(); }
      else if (a === "menu") openMenu();
      else if (a === "seek") { var r = c.getBoundingClientRect(), fr = RW.clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1); if (isFinite(v.duration)) v.currentTime = fr * v.duration; times(); }
      lastTap = Date.now();
    });
    var api = { el: el, video: v, close: function () { try { v.pause(); v.removeAttribute("src"); v.load(); } catch (e) {} if (el.parentNode) el.parentNode.removeChild(el); onClose(); } };
    return api;
  }

  /* ================= Books ================= */
  var BOOKS = [[window.RW.tr("Pride and Prejudice"), window.RW.tr("Jane Austen"), [0.62, 0.18, 0.22], [0.36, 0.07, 0.12], 0.42], [window.RW.tr("Moby-Dick"), window.RW.tr("Herman Melville"), [0.11, 0.33, 0.5], [0.04, 0.14, 0.26], 0.12],
    [window.RW.tr("Frankenstein"), window.RW.tr("Mary Shelley"), [0.2, 0.24, 0.2], [0.06, 0.08, 0.07], 0.88], [window.RW.tr("Walden"), window.RW.tr("Henry David Thoreau"), [0.42, 0.56, 0.32], [0.2, 0.32, 0.16], 0], [window.RW.tr("The Odyssey"), window.RW.tr("Homer"), [0.86, 0.6, 0.24], [0.6, 0.32, 0.1], 0.3],
    [window.RW.tr("Dracula"), window.RW.tr("Bram Stoker"), [0.3, 0.06, 0.08], [0.08, 0.02, 0.03], 0], [window.RW.tr("Little Women"), window.RW.tr("Louisa May Alcott"), [0.86, 0.72, 0.7], [0.66, 0.46, 0.48], 1], [window.RW.tr("The Time Machine"), window.RW.tr("H. G. Wells"), [0.24, 0.22, 0.4], [0.1, 0.09, 0.2], 0.05],
    [window.RW.tr("Jane Eyre"), window.RW.tr("Charlotte Brontë"), [0.2, 0.36, 0.4], [0.07, 0.16, 0.19], 0], [window.RW.tr("Treasure Island"), window.RW.tr("Robert Louis Stevenson"), [0.52, 0.38, 0.2], [0.27, 0.18, 0.08], 0.6], [window.RW.tr("Persuasion"), window.RW.tr("Jane Austen"), [0.5, 0.42, 0.62], [0.26, 0.2, 0.36], 0],
    [window.RW.tr("The Jungle Book"), window.RW.tr("Rudyard Kipling"), [0.22, 0.46, 0.3], [0.08, 0.22, 0.12], 0], [window.RW.tr("Emma"), window.RW.tr("Jane Austen"), [0.72, 0.5, 0.4], [0.46, 0.28, 0.22], 0]];
  function rgbF(c) { return "rgb(" + c.map(function (x) { return Math.round(x * 255); }).join(",") + ")"; }
  /** BookCover: a cloth-coloured board with a lit spine, thin rules, the title in a serif and the author in small capitals. */
  function bookCover(bk, w) {
    var h = w * 1.5;
    if (bk.thumb) return '<div class="mx-cover" style="width:' + px(w) + ';height:' + px(h) + ';border-radius:' + px(w * 0.03) + '"><i class="mx-img" style="' + bgImage(bk.thumb) + '"></i></div>';
    var rule = '<div class="mx-rule" style="width:' + px(w * 0.36) + ';height:' + px(Math.max(1, w * 0.008)) + '"></div>';
    return '<div class="mx-cover" style="width:' + px(w) + ';height:' + px(h) + ';border-radius:' + px(w * 0.03) + ';' + grad("v", bk.c0, bk.c1) + '"><i class="mx-spine" style="width:' + px(w * 0.06) + '"></i>' +
      '<div class="mx-cin" style="padding:' + px(h * 0.16) + ' ' + px(w * 0.1) + ' ' + px(h * 0.08) + '">' + rule + '<div class="mx-ctitle" style="' + f(w * 0.115) + 'margin:' + px(h * 0.03) + ' 0">' + esc(bk.title) + '</div>' + rule +
      '<div class="mx-fill"></div><div class="mx-cauthor ell" style="' + f(w * 0.06) + 'letter-spacing:' + px(w * 0.006) + '">' + esc((bk.author || "").toUpperCase()) + '</div></div></div>';
  }
  function booksPage(inner, layer) {
    var W = RW.W, H = RW.H, m = Math.min(W, H), inset = m * 0.045, gap = m * 0.03, land = W > H, st = { lib: undefined };
    inner.style.background = "rgb(18,18,18)";
    var sc = scroller("mx-books"); RW.box(sc, 0, 0, W, H); inner.appendChild(sc);
    topBar(inner, null, false, function () { layer.close(); });
    largeTitle(inner, window.RW.tr("Books"));
    var cols = land ? 6 : 4, cw = Math.min((W - 2 * inset - gap * (cols - 1)) / cols, land ? 166 : 158), sgap = Math.max(gap, (W - 2 * inset - cw * cols) / Math.max(1, cols - 1));
    function open() { if (onApple()) handoff(APPLE.audiobooks); }
    function draw() {
      var h = "", books, live = !fake();
      if (!live) books = BOOKS.map(function (x) { return { title: x[0], author: x[1], c0: rgbF(x[2]), c1: rgbF(x[3]), progress: x[4] }; });
      else books = st.lib ? st.lib.items.map(function (it) { var sum = 0; for (var i = 0; i < it.title.length; i++) sum += it.title.charCodeAt(i); var p = BOOKS[sum % BOOKS.length]; return { title: it.title, author: it.sub, thumb: it.thumb, c0: rgbF(p[2]), c1: rgbF(p[3]), it: it }; }) : [];
      st.books = books;
      if (!live) {
        var cur = books[0];
        h += '<div class="mx-cont" data-book="0" style="padding:' + px(m * 0.035) + ';border-radius:' + px(m * 0.045) + '">' + bookCover(cur, m * 0.17) + '<div class="mx-grow" style="margin-left:' + px(m * 0.04) + '">' +
          '<div style="' + f(m * 0.022) + 'font-weight:600;opacity:.55">CONTINUE</div><div class="mx-clamp2" style="' + f(m * 0.045) + 'font-weight:600;margin-top:' + px(m * 0.01) + '">' + esc(cur.title) + '</div><div style="' + f(m * 0.03) + 'opacity:.65;margin-top:' + px(m * 0.01) + '">' + esc(cur.author) + '</div>' +
          '<div class="mx-row" style="margin-top:' + px(m * 0.02) + '"><span class="mx-cap" style="width:' + px(m * 0.22) + ';height:' + px(m * 0.008) + '"><i style="width:' + (cur.progress * 100) + '%"></i></span><span style="' + f(m * 0.024) + 'font-weight:500;opacity:.65;margin-left:' + px(m * 0.015) + '">' + Math.round(cur.progress * 100) + '%</span></div>' +
          (onApple() ? '<div class="mx-orange" style="' + f(m * 0.028) + 'height:' + px(m * 0.075) + ';padding:0 ' + px(m * 0.035) + ';border-radius:' + px(m * 0.0375) + ';margin-top:' + px(m * 0.03) + '">' + icon("book.fill", RW.n(m * 0.028)) + '<span style="margin-left:' + px(m * 0.012) + window.RW.tr('">Continue in Books</span></div>') : "") +
          '</div></div>';
        books = books.slice(1);
      }
      if (books.length) {
        var n = live ? Math.min(books.length, (land ? 2 : 3) * cols) : Math.min((land ? 1 : 2) * cols, Math.max(cols, Math.floor(books.length / cols) * cols));
        h += '<div style="' + f(m * 0.04) + 'font-weight:600;margin-top:' + px(live ? 0 : m * 0.04) + '">' + esc(live ? st.lib.node.title : window.RW.tr("Recent")) + '</div><div class="mx-shelf" style="margin-top:' + px(m * 0.03) + ';width:' + px(W - 2 * inset + sgap + 3) + '">' + books.slice(0, n).map(function (bk, i) {
          var lab = live ? (bk.author || "") : bk.progress >= 1 ? window.RW.tr("Finished") : bk.progress > 0 ? Math.round(bk.progress * 100) + "%" : window.RW.tr("New");
          return '<div class="mx-bk" data-book="' + (live ? i : i + 1) + '" style="width:' + px(cw) + ';margin:0 ' + px(sgap) + ' ' + px(m * 0.035) + ' 0">' + bookCover(bk, cw) + '<div class="ell" style="' + f(m * 0.022) + 'font-weight:500;opacity:.55;margin-top:' + px(m * 0.012) + '">' + esc(lab) + '</div></div>';
        }).join("") + '</div>';
      } else if (live) {
        h += st.lib === undefined ? '<div style="' + f(m * 0.03) + window.RW.tr('opacity:.55">Looking for audiobooks in Home Assistant…</div>') :
          '<div class="mx-cont" style="padding:' + px(m * 0.05) + ';border-radius:' + px(m * 0.045) + ';display:block"><div style="' + f(m * 0.04) + window.RW.tr('font-weight:600">No Audiobooks in Home Assistant</div><div style="') + f(m * 0.028) + 'opacity:.65;margin-top:' + px(m * 0.015) + window.RW.tr('">Music Assistant can add audiobooks from Audiobookshelf or your own files, and they appear here.</div>') +
          (onApple() ? '<div class="mx-orange" data-book="apple" style="' + f(m * 0.028) + 'height:' + px(m * 0.075) + ';padding:0 ' + px(m * 0.035) + ';border-radius:' + px(m * 0.0375) + ';margin-top:' + px(m * 0.03) + ';display:inline-block;line-height:' + px(m * 0.075) + window.RW.tr('">Open Books</div>') : "") + '</div>';
      }
      sc.innerHTML = '<div style="padding:' + px(m * CONTENT_TOP) + ' ' + px(inset) + ' ' + px(inset) + '">' + h + '</div>';
    }
    sc.addEventListener("click", function (e) {
      var c = closest(e.target, "[data-book]"); if (!c) return; stop(e);
      var k = c.getAttribute("data-book"), bk = st.books && st.books[+k];
      if (bk && bk.it && st.lib) { if (bk.it.canPlay) M.play(st.lib.player, bk.it); return; }
      open();
    });
    draw();
    if (!fake()) M.library("audiobooks", function (lib) { st.lib = lib; draw(); });
    layer.down = edgeClose(layer);
  }

  /* ================= Find My ================= */
  function zoneName(state) {
    if (state === "home") return window.RW.tr("Home"); if (state === "not_home") return window.RW.tr("Away"); if (state === "unknown" || state === "unavailable" || !state) return window.RW.tr("No Location");
    var z = Home.states["zone." + state.toLowerCase().replace(/[^a-z0-9]+/g, "_")]; return z ? nameOf(z) : state;
  }
  function homeAt() { var z = Home.states["zone.home"], a = z && z.attributes, c = Home.config || {}; if (a && a.latitude != null) return [+a.latitude, +a.longitude]; if (c.latitude != null) return [+c.latitude, +c.longitude]; return null; }
  function coord(s) {
    if(!s||s.state==="unavailable"||s.state==="unknown")return null;
    var a=s.attributes||{},lat=a.latitude,lon=a.longitude;
    if(![lat,lon].every(function(v){return (typeof v==="number"||typeof v==="string"&&v.trim())&&isFinite(+v);}))return null;
    return Math.abs(+lat)<=90&&Math.abs(+lon)<=180?[+lat,+lon]:null;
  }
  /** Offset from home in km (east, south), flat-earth: plenty for a picture of the neighbourhood. */
  function offsetKm(h, p) { var k = 111.32; return [(p[1] - h[1]) * k * Math.cos(h[0] * Math.PI / 180), -(p[0] - h[0]) * k]; }
  function distText(s, h, p) {
    if (!p) return "No GPS";
    if (s.state === "home") return "";
    if (!h || !p) return "";
    var d = offsetKm(h, p), km = Math.sqrt(d[0] * d[0] + d[1] * d[1]), mi = Home.unitF !== false;
    var v = mi ? km * 0.621371 : km; return (v < 10 ? v.toFixed(1) : Math.round(v)) + (mi ? " mi" : " km");
  }
  function deviceGlyph(n) { n = n.toLowerCase(); return /ipad|tablet/.test(n) ? "ipad" : /watch/.test(n) ? "applewatch" : /airpod|buds|headphone/.test(n) ? "airpods" : /mac|laptop|book/.test(n) ? "laptopcomputer" : "iphone"; }
  function itemGlyph(n) { n = n.toLowerCase(); return /key/.test(n) ? "key.fill" : /backpack|bag/.test(n) ? "backpack.fill" : /suitcase|luggage/.test(n) ? "suitcase.rolling.fill" : "location.fill"; }
  /** Classification is per display. External tracking integrations publish their own HA entities. */
  M.findGroup=function(s,groups){
    var id=s.entity_id,a=s.attributes||{},g=(groups||{})[id];
    if(id.indexOf("person.")===0)return 0;
    if(g===1||g===2||g===-1)return g;
    var n=id+" "+nameOf(s)+" "+String(a.integration||"")+" "+String(a.source_type||"");
    return /bluetooth|air[ _-]?tag|open[ _-]?haystack|find[ _-]?my|tracker[ _-]?tag|chipolo|smart[ _-]?tag/i.test(n)?2:1;
  };
  M.findRows = function (tab) {
    var out = [];
    if (tab === 0) statesOf("person").forEach(function (s) { out.push({ id: s.entity_id, name: nameOf(s), s: s, picture: fake() ? demoFace(s.entity_id) : s.attributes.entity_picture ? pic(s.attributes.entity_picture) : null, person: true }); });
    else statesOf("device_tracker").forEach(function (s) {
      var g=M.findGroup(s,RW.load("findmy.groups",{})||{}),item=g===2;
      if (g===tab) out.push({ id: s.entity_id, name: nameOf(s), s: s, glyph: item ? itemGlyph(nameOf(s)) : deviceGlyph(nameOf(s)) });
    });
    out.sort(function (a, b) { return a.name.localeCompare(b.name); });
    return out;
  };
  // Native HA map stays in HA's document. The map, its styles, and the existing
  // interactive controls must live in the SAME root (including an HA shadow root).
  // Never expose a map-only portal; fail closed to the interactive in-frame panel.
  function nativeFindMap(slot,layer,overlay) {
    var host,frame,ha,box,mapHost,card,loader,styleLink,styleReady,styleTimer,timer,signature="",generation=0,closed=false;
    var originalParent=overlay&&overlay.parentNode,ready=false;
    function remove(node){if(node&&node.parentNode)node.parentNode.removeChild(node);}
    function detachCard(){remove(card);card=null;if(mapHost)mapHost.innerHTML="";}
    function restore(){
      ready=false;
      if(overlay&&originalParent&&overlay.parentNode!==originalParent)originalParent.appendChild(overlay);
      detachCard();remove(styleLink);remove(box);box=mapHost=styleLink=styleReady=null;clearTimeout(styleTimer);
    }
    function message(msg){
      slot.innerHTML='<div class="hf-find-map-message" role="status">'+esc(RW.tr(msg))+'<a target="_blank" rel="noopener" href="/map">'+esc(RW.tr("Open Home Assistant Map"))+'</a></div>';
    }
    function connected(el){return !!(el&&(el.isConnected!==undefined?el.isConnected:el.parentNode));}
    function active(){return !closed&&!layer.closing&&!document.hidden&&App.layers[App.layers.length-1]===layer;}
    function position(){
      if(!box||!connected(frame)||!connected(slot))return false;
      var r=slot.getBoundingClientRect(),f=frame.getBoundingClientRect(),b=box.getBoundingClientRect();
      if(!r.width||!r.height||!f.width||!f.height||r.left<-1||r.top<-1||r.right>window.innerWidth+1||r.bottom>window.innerHeight+1)return false;
      var x=f.left+(frame.clientLeft||0)+r.left,y=f.top+(frame.clientTop||0)+r.top;
      if(Math.abs(x-b.left)>.5)box.style.left=((parseFloat(box.style.left)||0)+x-b.left)+"px";
      if(Math.abs(y-b.top)>.5)box.style.top=((parseFloat(box.style.top)||0)+y-b.top)+"px";
      box.style.width=r.width+"px";box.style.height=r.height+"px";
      if(overlay){
        // Use the dimensions of this app, not the parent browser viewport.
        overlay.classList.toggle("is-land",r.width>r.height&&r.width>=560);
        overlay.classList.toggle("is-portrait",!(r.width>r.height&&r.width>=560));
        overlay.classList.toggle("is-compact",r.height<460||r.width<740);
      }
      return true;
    }
    function controlsReady(){
      if(!overlay)return true; // Legacy isolated native map test/consumer.
      if(overlay.parentNode!==box)return false;
      var panel=overlay.querySelector(".hf-find-panel"),exit=overlay.querySelector(".hf-find-exit");
      if(!panel||!exit||!host.getComputedStyle)return false;
      try{
        var ps=host.getComputedStyle(panel),es=host.getComputedStyle(exit),rs=panel.getBoundingClientRect(),er=exit.getBoundingClientRect(),br=box.getBoundingClientRect();
        // Hidden while staging, so the inherited visibility is expected here.
        return ps.position==="absolute"&&ps.display!=="none"&&rs.width>40&&rs.height>40&&es.display!=="none"&&es.pointerEvents!=="none"&&er.width>=32&&er.height>=32&&er.left>=br.left-2&&er.right<=br.right+2&&er.top>=br.top-2&&er.bottom<=br.bottom+2;
      }catch(e){return false;}
    }
    function align(){
      if(!box)return;
      if(!active()||!ready){box.style.visibility="hidden";return;}
      if(!position()){restore();message("Map unavailable in this view");return;}
      // A stylesheet lost or changed at runtime must not strand the user.
      if(overlay&&!controlsReady()){restore();message("Map unavailable in this view");return;}
      if(overlay){try{var stage=document.getElementById("stage"),filter=stage&&window.getComputedStyle(stage).filter||"none";box.style.filter=filter;box.style.webkitFilter=filter;}catch(e){}}
      box.style.visibility="visible";
      if(card&&ha.hass&&card.hass!==ha.hass)card.hass=ha.hass;
    }
    function close(){if(closed)return;closed=true;generation++;clearInterval(timer);restore();window.removeEventListener("pagehide",close);}
    var before=layer.willClose,after=layer.didClose;
    layer.willClose=function(){close();if(before)before.apply(layer,arguments);};
    layer.didClose=function(){close();if(after)after.apply(layer,arguments);};
    window.addEventListener("pagehide",close);
    function ensureHost(){
      if(box)return;
      box=host.document.createElement("div");box.className="hf-find-host";
      box.style.cssText="position:absolute;left:0px;top:0px;z-index:2;visibility:hidden;overflow:hidden;isolation:isolate;background:var(--card-background-color,#e5e7e5)";
      mapHost=host.document.createElement("div");mapHost.className="hf-find-map-host";
      // Explicit stacking context: map controls/tiles may use high z-indices.
      mapHost.style.cssText="position:absolute;inset:0;top:0;left:0;width:100%;height:100%;overflow:hidden;z-index:0;isolation:isolate";
      box.appendChild(mapHost);frame.parentNode.appendChild(box);
    }
    function loadStyle(){
      if(!overlay)return Promise.resolve();
      if(styleReady)return styleReady;
      styleReady=new Promise(function(resolve,reject){
        try{
          var own=document.querySelector('link[href*="homeview-findmy.css"]');
          if(!own||!own.href)throw Error("Find My stylesheet unavailable");
          styleLink=host.document.createElement("link");styleLink.rel="stylesheet";styleLink.href=own.href;
          styleLink.onload=function(){clearTimeout(styleTimer);resolve();};
          styleLink.onerror=function(){clearTimeout(styleTimer);reject(Error("Find My stylesheet could not load"));};
          styleTimer=setTimeout(function(){reject(Error("Find My stylesheet timed out"));},6500);
          // Styles in document.head CANNOT style nodes within HA shadow roots.
          // Insert the sheet inside the actual mounted portal, before moving controls.
          box.appendChild(styleLink);
        }catch(e){reject(e);}
      });return styleReady;
    }
    return function retry(ids,focused,force){
      if(closed)return;
      var dark=overlay&&overlay.classList.contains("is-dark"),key=JSON.stringify([ids,focused,!!dark]);
      if(key===signature&&!force){align();return;}
      signature=key;var request=++generation;
      clearInterval(timer);
      if(!ids.length){restore();message("No location available");return;}
      function failed(){
        if(closed||request!==generation)return;
        clearInterval(timer);restore();message("Map unavailable in this view");
      }
      try{
        host=window.parent;frame=window.frameElement;
        if(!frame||host===window||fake())return failed();
        ha=host.document.querySelector("home-assistant");
        if(!ha||!ha.hass)return failed();
        if(!box)message("Loading map…");
        loader=loader||(host.loadCardHelpers?host.loadCardHelpers():Promise.resolve({createCardElement:function(cfg){var node=host.document.createElement("hui-map-card");node.setConfig(cfg);return node;}}));
        ensureHost();
        function make(helpers){
          if(closed||request!==generation)return;
          var cfg={type:"map",entities:ids,auto_fit:true,default_zoom:focused?16:13,aspect_ratio:"100%",hours_to_show:0,theme_mode:dark?"dark":"light"};
          var w=slot.offsetWidth,h=slot.offsetHeight;if(w&&h)cfg.aspect_ratio=(100*h/w)+"%";
          var next=helpers.createCardElement(cfg);if(!next)return failed();
          if(next.localName==="hui-error-card"&&host.customElements&&!host.customElements.get("hui-map-card")){
            var timeout=setTimeout(function(){if(request===generation&&!closed)failed();},6500);
            host.customElements.whenDefined("hui-map-card").then(function(){clearTimeout(timeout);if(!closed&&request===generation){signature="";retry(ids,focused);}});return;
          }
          if(next.localName==="hui-error-card")return failed();
          next.hass=ha.hass;next.style.cssText="display:block;height:100%;width:100%;--ha-card-border-width:0;--ha-card-border-radius:0";
          // Opening/rotation can briefly move the app outside the iframe viewport.
          // Keep the usable in-frame controls while waiting for stable geometry.
          var attempts=0;
          function mount(){
            if(closed||request!==generation)return;
            if(!active()||!position()){
              if(++attempts<20){setTimeout(mount,100);return;}
              return failed();
            }
            if(overlay&&overlay.parentNode!==box)box.appendChild(overlay);
            if(!controlsReady())return failed();
            detachCard();card=next;mapHost.appendChild(card);ready=true;align();
            timer=setInterval(function(){if(!box||!connected(frame)||layer.closing){clearInterval(timer);if(!connected(frame)||layer.closing)close();return;}if(card&&card.localName==="hui-error-card")failed();else align();},150);
          }
          mount();
        }
        if(overlay)Promise.all([loader,loadStyle()]).then(function(result){make(result[0]);}).catch(failed);
        else loader.then(make).catch(failed);
      }catch(e){failed();}
    };
  }

  function findMyPage(inner,layer){
    return RW.FindMy.page(inner,layer,{
      nativeFindMap:nativeFindMap,findRows:M.findRows,findGroup:M.findGroup,statesOf:statesOf,
      coord:coord,zoneName:zoneName,distText:distText,homeAt:homeAt,nameOf:nameOf,initials:initials,pic:pic,
      ago:ago,watch:watch,edgeClose:edgeClose,onApple:onApple,handoff:handoff,appleURL:APPLE.findMy,
      homeZone:function(){return Home.states["zone.home"];}
    });
  }

  /* ================= Photos ================= */
  /** What Photos shows: the user's own imported photos first (RW.Photos, when there are some); then, in the sample home, Demo
      Mode's family photos and the sample cameras' frames (js/demo-photos.js, the generated art if those aren't there); on a real
      Home Assistant its image entities and cameras. */
  M.photos = function () {
    var out = [], P = RW.Photos, own = P && P.now ? P.now() : null, samples = false;
    // RW.Photos.now(): [{ url, thumb, name, album, id, cover, sample }], your photos (or the Home Assistant album chosen for them),
    // then the sample home's family photos when the home is the sample
    if (own && own.length) own.forEach(function (x, i) {
      var u = typeof x === "string" ? x : (x.url || x.src); if (!u) return;
      if (x.sample) { if (!fake()) return; samples = true; }
      out.push({ src: u, cover: !!x.sample, art: i % 3, album: x.sample ? window.RW.tr("Sample Photos") : (x.album || "This Home"), name:x.name, thumb:x.thumb, mtime:x.mtime, id: x.id || "own" + i });
    });
    if (fake()) {
      if (RW.demoPhoto) {
        if (!samples) for (var n = 0, cnt = RW.demoPhotoCount ? RW.demoPhotoCount() : 8; n < cnt; n++) out.push({ src: RW.demoPhoto(n), cover: true, art: n % 3, album: window.RW.tr("Sample Photos"), id: "demo" + n });
        (Home.cameras || []).forEach(function (c) { out.push({ src: RW.demoCamera(c.id), cover: true, art: 1, album: "Cameras", id: c.id }); });
      } else if (!out.length) [0, 1, 2].forEach(function (i) { out.push({ art: i, album: window.RW.tr("Sample Photos") }); });
      return out;
    }
    statesOf("image").forEach(function (s) { if (s.attributes.entity_picture && s.state !== "unavailable") out.push({ src: pic(s.attributes.entity_picture), name: nameOf(s), album: window.RW.tr("Images"), id: s.entity_id }); });
    (Home.cameras || []).forEach(function (c) { var s = Home.states[c.id], p = s && s.attributes.entity_picture; if (p) out.push({ src: pic(p), name: c.name, album: "Cameras", id: c.id }); });
    return out;
  };
  // the widget follows your photos as they arrive or go
  if (RW.Photos && RW.Photos.on) RW.Photos.on(function () { if (RW.HomeScreen && RW.HomeScreen.refreshWidgets) RW.HomeScreen.refreshWidgets(); });
  /** A sample picture over the generated art (so a missing file still shows a picture), cover-cropped as iOS 5–7 can draw it. */
  function photoHTML(p) {
    if (p.cover && RW.coverHTML) return RW.art(p.art || 0) + RW.coverHTML(p.src);
    return p.src ? '<i class="mx-img" style="' + bgImage(p.src) + '"></i>' : RW.art(p.art || 0);
  }
  M.photoIndex = (function () { var d = new Date(); return d.getDate() * 24 + d.getHours(); })();
  function photosPage(inner, layer) {
    var P = RW.Photos, root = div("hf-photos"), scope = "", current = "", chosen = [], selecting = false, query="", sort="new", albums=false;
    var items = [], folders = [], sources = [], folder, menu, busy, closed, hold, toast, suppress = 0, scroll = 0, notice = "", pending = [];
    inner.appendChild(root);
    function btn(action, text, cls, disabled) {
      var labels={close:"Close Photos",add:"Add photos",more:"Photo actions",prev:"Previous photo",next:"Next photo"};
      return '<button type="button" aria-label="'+esc(labels[action]||text)+'" data-act="'+action+'" class="'+(cls||"")+'" '+(disabled?"disabled":"")+'>'+esc(text)+'</button>';
    }
    function updateList() {
      var local = P.localNow(), ids = local.map(function(p){return p.id;});
      var rest = M.photos().filter(function(p){return ids.indexOf(p.id)<0;});
      sources = [];
      rest.forEach(function(p,i){ if (!p.id) p.id="art"+i; if(sources.indexOf(p.album)<0) sources.push(p.album); });
      folders = P.folders || [];
      folder = folders.filter(function(f){return f.id===scope;})[0];
      if (scope && scope!=="local" && scope!=="favorites" && !folder && scope.indexOf("src:")!==0) scope="";
      items = folder ? local.filter(function(p){return folder.names.indexOf(p.name)>=0;}) :
        scope==="favorites"?local.filter(function(p){return p.favorite;}):scope==="local" ? local : scope ? rest.filter(function(p){return "src:"+p.album===scope;}) : local.concat(rest);
      items.forEach(function(p){p.managed=ids.indexOf(p.id)>=0;});
      items.sort(function(a,b){return (sort==="old"?1:-1)*((a.mtime||0)-(b.mtime||0));});
      if(query)items=items.filter(function(p){return (String(p.caption||"")+" "+String(p.name||"")+" "+String(p.album||"")).toLowerCase().indexOf(query.toLowerCase())>=0;});
      chosen = chosen.filter(function(n){return items.some(function(p){return p.managed && p.name===n;});});
    }
    function position(){return items.map(function(p){return p.id;}).indexOf(current);}
    function draw(){
      if(closed || busy || menu) return;
      var grid=root.querySelector(".ph-grid");
      if(grid) scroll=grid.scrollTop;
      updateList();
      var i=position(), view=i>=0, title=folder?folder.title:scope==="local"?"HomeMode":scope==="favorites"?"Favourites":scope?scope.slice(4):"Library";
      if(!view) current="";
      var names=items.filter(function(p){return p.managed;}).map(function(p){return p.name;});
      var left=btn(view?"back":albums?"library":"close",view||albums?"‹ Back":"×","ph-back");
      var right=view?btn("more","•••"):albums?btn("add","+","ph-plus"):selecting?btn("done","Done"):btn("select","Select","",!names.length)+btn("add","+","ph-plus");
      var header='<header>'+left+'<strong>'+esc(view?(items[i].caption||title):albums?"Albums":title)+'</strong>'+right+'</header>';
      var body="", foot="";
      if(view){
        body='<div class="ph-view" data-photo="'+i+'"></div>';
        foot=btn("prev","‹","ph-arrow",items.length<2)+'<span>'+(i+1)+' of '+items.length+'</span>'+(items[i].managed?btn("favorite",items[i].favorite?"♥":"♡","ph-heart"):"")+btn("next","›","ph-arrow",items.length<2);
      }else{
        if(albums){
          var own=P.localNow(),favorites=own.filter(function(p){return p.favorite;});
          body='<div class="rw-scroll ph-grid ph-albums">'+[["library","Library",own.length,own[0]],["favorites","Favourites",favorites.length,favorites[0]]].concat(folders.map(function(f,i){return ["folder"+i,f.title,f.names.length,own.filter(function(p){return f.names.indexOf(p.name)>=0;})[0]];})).concat(sources.map(function(n,i){return ["source"+i,n,"View only"];})).map(function(a){var cover=a[3]&&(a[3].thumb||a[3].src);return '<button class="ph-album" data-act="'+a[0]+'"><span class="ph-album-art">'+(cover?'<img src="'+esc(cover)+'" alt="" loading="lazy">':a[0]==="favorites"?"♥":"▧")+'</span><strong>'+esc(a[1])+'</strong><small>'+esc(String(a[2]))+'</small></button>';}).join("")+'</div>';
          foot=btn("library","Library")+'<span>'+folders.length+' albums</span>'+btn("new","New Album");
        }else{
          var last=null;
          body='<div class="rw-scroll ph-grid"><div class="ph-tools"><input type="search" data-ph-search placeholder="Search photos" value="'+esc(query)+'" aria-label="Search photos">'+btn("sort",sort==="new"?"Newest":"Oldest")+'</div>'+items.map(function(p,k){
            var picked=chosen.indexOf(p.name)>=0 && p.managed,date=p.mtime?new Date(p.mtime*1000):null,key=date?date.getFullYear()+"-"+date.getMonth():"Other sources",head="";
            if(last!==key){last=key;head='<h2 class="ph-date">'+esc(date?date.toLocaleDateString(RW.locale||undefined,{month:"long",year:"numeric"}):"Other sources")+'</h2>';}
            return head+'<button type="button" aria-label="'+esc(p.caption||"Photo "+(k+1))+'" data-photo="'+k+'" '+(selecting?(p.managed?'aria-pressed="'+picked+'"':'disabled'):'')+'>'+(p.favorite?'<span class="ph-fav-marker">♥</span>':"")+'</button>';
          }).join("")+(items.length?"":'<div class="ph-empty">'+(query?"No matching photos":"No photos here yet")+'<br>'+btn("add","Add Photos")+'</div>')+'</div>';
          foot=selecting?btn("all",names.length===chosen.length?"Clear":"Select All")+'<span>'+chosen.length+' selected</span>'+btn("move","Move","",!chosen.length)+btn("delete","Delete","danger",!chosen.length):
            btn("albums","Albums")+'<span>'+items.length+(items.length===1?" photo":" photos")+'</span>'+btn(folder?"manage":"new",folder?"Edit Folder":"New Folder");
        }
      }
      root.className="hf-photos"+(view?" viewing":"");
      root.innerHTML=header+body+'<footer>'+foot+'</footer>'+(notice||P.folderError?'<button class="ph-note" role="status" data-act="dismiss">'+esc(notice||"Folders unavailable")+'</button>':"");
      Array.prototype.forEach.call(root.querySelectorAll("[data-photo]"),function(el){
        var p=items[+el.dataset.photo], img=document.createElement("img");
        if(!p.src){el.innerHTML=RW.art(p.art||0);return;}
        img.alt=p.caption||""; img.draggable=false;
        if(!view) img.loading="lazy";
        img.onerror=function(){el.textContent="Unavailable";};
        img.src=view?p.src:p.thumb||p.src; el.appendChild(img);
      });
      if(!view && root.querySelector(".ph-grid")) root.querySelector(".ph-grid").scrollTop=scroll;
      clearTimeout(toast);
      if(notice) toast=setTimeout(function(){
        var el=root.querySelector(".ph-note");
        if(el) root.removeChild(el);
        notice="";
      },7000);
    }
    function hide(){if(menu) root.removeChild(menu);menu=null;}
    function sheet(title,html){
      hide();
      menu=div("ph-shade",'<section role="dialog" aria-modal="true" class="rw-scroll"><h3>'+esc(title)+'</h3>'+html+btn("cancel","Cancel")+'</section>');
      menu.dataset.act="cancel";root.appendChild(menu);
      var field=menu.querySelector("input[type=text]");
      if(field){field.focus();field.select();}
    }
    function choices(move){
      var html=move?btn("unfile","Remove from Folder"):btn("library","Library")+btn("favorites","Favourites")+btn("local","HomeMode uploads");
      folders.forEach(function(f,i){html+=btn("folder"+i,f.title+" · "+f.names.length,"",move && scope===f.id);});
      if(!move) sources.forEach(function(s,i){html+=btn("source"+i,s+" · View only");});
      sheet(move?"Move to Folder":"Folders",html+btn(move?"createMove":"new","＋ New Folder"));
    }
    function details(i){
      var p=items[i]; if(!p)return;
      pending=p.managed?[p.name]:[];
      sheet(p.managed?"Photo":"View only",btn("open"+i,"View Photo")+(p.managed?btn("pick","Select")+btn("favorite",p.favorite?"Remove Favourite":"Add Favourite")+btn("caption","Edit Caption")+btn("move","Move to Folder")+btn("delete","Delete Photo","danger"):""));
    }
    function change(key){
      hide();albums=false;query="";scope=key;current="";chosen=[];selecting=false;scroll=0;
      var g=root.querySelector(".ph-grid");if(g)g.scrollTop=0;
      draw();
    }
    function run(task){
      hide();busy=true;clearTimeout(hold);
      menu=div("ph-shade",'<section role="status">Saving…</section>');root.appendChild(menu);
      Promise.resolve().then(task).then(function(){return P.refresh();}).catch(function(e){notice=e.message||"Could not save changes.";}).then(function(){
        busy=false;hide();draw();
      });
    }
    function move(key,names){
      return P.editFolder({action:"move",id:key,names:names}).then(function(){chosen=[];selecting=false;notice=key?"Moved to folder":"Removed from folder";});
    }
    function batch(files,remove){
      var saved=[], failed=[], reason="", destination=folder && folder.id;
      run(function(){
        return files.reduce(function(chain,file,i){
          return chain.then(function(){
            menu.firstChild.textContent=(remove?"Deleting ":"Uploading ")+(i+1)+" of "+files.length;
            return (remove?P.deleteLocal(file):P.upload(file)).then(function(o){saved.push(remove?file:o.name);},function(e){failed.push(file);reason=e.message;});
          });
        },Promise.resolve()).then(function(){
          if(remove){current="";chosen=failed;selecting=!!failed.length;}
          else if(scope.indexOf("src:")===0)scope="";
          notice=saved.length+(remove?" deleted":" uploaded")+(failed.length?" · "+failed.length+" failed. "+reason:"");
          if(!remove && destination && saved.length) return P.editFolder({action:"move",id:destination,names:saved}).catch(function(){notice+=" · Saved in Library only.";});
        });
      });
    }
    function step(n){if(items.length){current=items[(position()+n+items.length)%items.length].id;draw();}}
    root.addEventListener("input",function(e){
      if(!e.target.hasAttribute||!e.target.hasAttribute("data-ph-search"))return;
      query=e.target.value;scroll=0;draw();var field=root.querySelector("[data-ph-search]");if(field)field.focus();
    });
    root.addEventListener("change",function(e){
      if(e.target.type==="file" && e.target.files.length) batch(Array.prototype.slice.call(e.target.files),false);
    });
    root.addEventListener("click",function(e){
      stop(e);
      if(busy || Date.now()<suppress)return;
      var t=e.target.closest("[data-act],[data-photo]");
      if(!t || (t===menu && e.target!==menu) || t.disabled)return;
      var a=t.dataset.act, i=+t.dataset.photo, p=items[i], n;
      notice="";
      if(p){
        if(selecting && p.managed){n=chosen.indexOf(p.name);if(n<0)chosen.push(p.name);else chosen.splice(n,1);}
        else if(current) return step(1);
        else current=p.id;
        return draw();
      }
      if(a==="close")return layer.close();
      if(a==="more")return details(position());
      if(a==="folders")return choices(false);
      if(a==="albums"){albums=true;current="";query="";draw();return;}
      if(a==="sort"){sort=sort==="new"?"old":"new";return draw();}
      if(a==="favorite"||a==="caption"){var item=items[position()]||items.filter(function(x){return x.name===pending[0];})[0];if(!item||!item.managed)return;
        if(a==="favorite")return run(function(){return P.editMetadata({name:item.name,favorite:!item.favorite});});
        pending=[item.name];return sheet("Edit caption",'<input type="text" maxlength="120" aria-label="Caption" value="'+esc(item.caption||"")+'">'+btn("savecaption","Save"));
      }
      if(a==="savecaption"){var caption=menu.querySelector("input").value;return run(function(){return P.editMetadata({name:pending[0],caption:caption});});}
      if(a==="add")return sheet("Add to "+(folder?folder.title:"Library"),(P.canUpload()?'<label>Upload Photos<input type="file" accept="image/*" multiple></label>':"")+btn("phone","Add from Phone")+btn("new","New Folder"));
      if(a==="phone"){hide();change("");return P.fromPhone();}
      if(a==="manage")return sheet(folder.title,btn("rename","Rename Folder")+btn("drop","Delete Folder","danger"));
      if(a==="drop")return sheet("Delete folder? All photos will stay in Library.",btn("dropOK","Delete Folder","danger"));
      if(a==="dropOK")return run(function(){return P.editFolder({action:"delete",id:scope}).then(function(){scope="";});});
      if(a==="move" || a==="delete"){
        if(selecting)pending=chosen.slice();
        if(!pending.length)return;
        if(a==="move")return choices(true);
        return sheet("Permanently delete "+pending.length+(pending.length===1?" photo":" photos")+" from HomeMode on all devices? This cannot be undone.",btn("confirm","Delete","danger"));
      }
      if(a==="confirm")return batch(pending.slice(),true);
      if(a==="new" || a==="rename" || a==="createMove"){
        sheet(a==="rename"?"Rename Folder":"New Folder",'<input type="text" maxlength="60" aria-label="Folder name" placeholder="Folder name">'+btn("save"+a,a==="createMove"?"Create and Move":"Save"));
        if(a==="rename") menu.querySelector("input").value=folder.title;
        return;
      }
      if(a.indexOf("save")===0){
        var title=menu.querySelector("input").value.trim();
        if(!title)return menu.querySelector("input").focus();
        return run(function(){return P.editFolder({action:a==="saverename"?"rename":"create",id:scope,title:title}).then(function(o){
          if(a==="savecreateMove")return move(o.folder.id,pending);
          scope=o.folder.id;albums=false;
        });});
      }
      if(a.indexOf("folder")===0 || a==="unfile"){
        var key=a==="unfile"?"":folders[+a.slice(6)].id;
        if(menu&&menu.querySelector('[data-act="createMove"]'))return run(function(){return move(key,pending);});
        return change(key);
      }
      if(a.indexOf("source")===0)return change("src:"+sources[+a.slice(6)]);
      if(a==="library" || a==="local" || a==="favorites")return change(a==="library"?"":a);
      hide();
      if(a==="back")current="";
      if(a.indexOf("open")===0)current=items[+a.slice(4)].id;
      if(a==="prev" || a==="next")return step(a==="prev"?-1:1);
      if(a==="select" || a==="pick"){selecting=true;chosen=a==="pick"?pending.slice():[];current="";}
      if(a==="done"){chosen=[];selecting=false;}
      if(a==="all"){var all=items.filter(function(x){return x.managed;}).map(function(x){return x.name;});chosen=chosen.length===all.length?[]:all;}
      draw();
    });
    root.oncontextmenu=function(e){
      var t=e.target.closest("[data-photo]");
      if(t){e.preventDefault();clearTimeout(hold);if(!menu && !selecting)details(+t.dataset.photo);}
    };
    layer.down=function(p,target){
      clearTimeout(hold);
      if(menu || busy)return null;
      var t=target.closest("[data-photo]");
      if(!t || selecting)return null;
      var held=false;
      hold=setTimeout(function(){held=true;details(+t.dataset.photo);},510);
      return {claimed:!!current,move:function(q){
        if(Math.abs(q.x-p.x)+Math.abs(q.y-p.y)>12)clearTimeout(hold);
        if(current && !held)t.style.transform="translateX("+(q.x-p.x)+"px)";
      },up:function(q){
        clearTimeout(hold);t.style.transform="";
        if(held || menu){suppress=Date.now()+320;return;}
        if(current && Math.abs(q.x-p.x)>55){suppress=Date.now()+350;step(q.x<p.x?1:-1);}
      },cancel:function(){clearTimeout(hold);t.style.transform="";}};
    };
    function refresh(){if(typeof document!=="undefined"&&document.activeElement&&document.activeElement.hasAttribute&&document.activeElement.hasAttribute("data-ph-search"))return;if(!selecting && !menu && !busy && !closed){clearTimeout(hold);draw();}}
    var off=P.on(refresh);
    layer.willClose=function(){closed=true;clearTimeout(toast);clearTimeout(hold);off();};
    layer.update=function(w){if(w==="all")refresh();};
    if(!fake())watch(layer,function(id){return !!current && id===current;},refresh);
    draw();P.refresh();
  }
  /** The Photos widget uses real photos (not arbitrary camera images). An unavailable photo leaves a usable add prompt. */
  RW.registerWidget("photos", { title: window.RW.tr("Photos"), symbol: "photo.fill.on.rectangle.fill", open: "photos", draw: function (el) {
    var P = RW.Photos, own = P && P.localPhotos ? P.localPhotos() : [], all = M.photos();
    var list = own.length ? own.map(function(p){return {src:p.thumb || p.url};}) : all.filter(function(p){return p.album !== "Cameras" && p.src;});
    var empty = RW.tr('<div class="hs-w hs-wempty" role="button" aria-label="Add photo" style="background:#2A2A2A;color:#fff">') + icon("plus.circle.fill", RW.n(64)) + '<div style="' + f(28) + 'font-weight:600;margin-top:' + px(12) + RW.tr('">Add Photo Here</div></div>');
    el.innerHTML = empty;
    if (!list.length) return;
    var url = RW.safeURL(list[M.photoIndex % list.length].src); if (!url) return;
    var image = new Image();
    image.alt = "Photo"; image.style.cssText = "position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block";
    var placeholder = el.firstChild;
    image.onload = function(){ if(el.firstChild !== placeholder) return; el.innerHTML = '<div class="hs-w" style="background:#333"></div>'; el.firstChild.appendChild(image); };
    image.onerror = function(){ /* leave the usable add-photo prompt */ };
    image.src = url;
  }, tap: function (cell) {
    // the empty widget's tap adds a photo (the Photos app would only say there are none)
    if (!cell.querySelector(".hs-wempty")) return false;
    if (RW.Photos && RW.Photos.prompt) RW.Photos.prompt(); else if (RW.Settings) RW.Settings.open("photos");
    return true;
  } });

  /* ================= Safari and Start Cooking ================= */
  var DEMO_URL = "https://home-cookbook.local/butternut-squash-soup";
  /** CookingService.parse: the first schema.org Recipe in a page's JSON-LD (in a @graph too), as title, steps and ingredients. */
  var C = M.cooking = {
    parse: function (html, url) {
      var re = /<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi, m;
      while ((m = re.exec(html))) {
        var j; try { j = JSON.parse(m[1]); } catch (e) { continue; }
        var node = C.find(j), r = node && C.build(node, url); if (r) return r;
      }
      var md = C.microdata(html);   // structured-data fallback: schema.org microdata
      if (md) { var r2 = C.build(md, url); if (r2) return r2; }
      return null;
    },
    find: function (j) {
      var i, r;
      if (j && j.length != null && typeof j !== "string") { for (i = 0; i < j.length; i++) { r = C.find(j[i]); if (r) return r; } return null; }
      if (j && typeof j === "object") { var t = j["@type"]; if (t === "Recipe" || (t && t.indexOf && typeof t !== "string" && t.indexOf("Recipe") >= 0)) return j; if (j["@graph"]) return C.find(j["@graph"]); if (j.mainEntity) { r = C.find(j.mainEntity); if (r) return r; } }
      return null;
    },
    /** A schema.org Recipe written as microdata (itemtype .../Recipe), read as attributes only — never executed. */
    microdata: function (html) {
      if (typeof html !== "string" || html.length > 2000000) return null;
      var re = /<[^>]*itemtype=["']https?:\/\/schema\.org\/Recipe["'][^>]*>/i, m = re.exec(html);
      if (!m) return null;
      var open = m[0], container = /<\/(div|section|article|body|main)>/i.exec(html.slice(m.index + open.length)), close = container ? m.index + open.length + container.index : -1;
      if (close < 0) close = Math.min(html.length, m.index + 200000);
      var scope = html.slice(m.index, close);
      function prop(name) {
        var r = new RegExp("<[^>]*itemprop=[\"']" + name + "[\"'][^>]*>([^<]*)", "i"), x = r.exec(scope);
        var a = new RegExp("<[^>]*itemprop=[\"']" + name + "[\"'][^>]*content=[\"']([^\"']*)[\"']", "i"), y = a.exec(scope);
        return y ? y[1] : x ? plainText(x[1]) : null;
      }
      function propList(name) {
        var out = [], r = new RegExp("<[^>]*itemprop=[\"']" + name + "[\"'][^>]*>", "gi"), mm, depth = 0;
        while ((mm = r.exec(scope))) { var e = /^([^<]*)/.exec(scope.slice(mm.index + mm[0].length)); out.push(plainText(e ? e[1] : "")); }
        return out;
      }
      var name = prop("name"), ing = propList("recipeIngredient"), steps = propList("recipeInstructions");
      if (!name || !steps.length) return null;
      return { name: name, recipeIngredient: ing, recipeInstructions: steps, image: prop("image"), recipeYield: prop("recipeYield") || prop("yield"), author: prop("author") };
    },
    steps: function (v) {
      if (typeof v === "string") return v.split("\n").map(plainText).filter(function (s) { return s; });
      var out = [];
      (v || []).forEach(function (x) {
        if (typeof x === "string") out.push(plainText(x));
        else if (x && x.itemListElement) out = out.concat(C.steps(x.itemListElement));
        else if (x && x.text) out.push(plainText(x.text));
      });
      return out.filter(function (s) { return s; });
    },
    /** HowToSection names become part of their steps, and a step's own duplicated name is dropped. */
    structuredSteps: function (v, heading) {
      var out = [];
      if (typeof v === "string") return C.structuredSteps(v.split("\n"), heading);
      (v || []).forEach(function (x) {
        if (typeof x === "string") { var t = plainText(x); if (t) out.push({ name: heading || "", text: t }); }
        else if (x && x.itemListElement) out = out.concat(C.structuredSteps(x.itemListElement, x && x.name && typeof x.name === "string" ? plainText(x.name) : heading));
        else if (x && (x.text || x.name)) {
          var nm = x.name ? plainText(x.name) : "", tx = x.text ? plainText(x.text) : "";
          if (!tx && nm) { tx = nm; nm = ""; }
          if (nm && (tx.indexOf(nm) === 0 || /\u2026$/.test(nm))) nm = "";
          out.push({ name: heading || "", text: tx, sub: nm });
        }
      });
      return out.filter(function (s) { return s && s.text; });
    },
    minutes: function (iso) {
      var r = /^PT(?:(\d+)H)?(?:(\d+)M)?/.exec(iso || ""); if (!r) return null; var h = +(r[1] || 0), mi = +(r[2] || 0);
      if (!h && !mi) return null; return h ? h + " hr " + mi + " min" : mi + " min";
    },
    isoSeconds: function (iso) {
      var r = /^PT(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?/.exec(iso || "");
      if (!r || (!r[1] && !r[2] && !r[3])) return null;
      return Math.round((+(r[1] || 0)) * 3600 + (+(r[2] || 0)) * 60 + (+(r[3] || 0)));
    },
    authorOf: function (a) {
      if (!a) return null;
      if (typeof a === "string") return plainText(a);
      if (a.length) return C.authorOf(a[0]);
      return a.name ? plainText(a.name) : null;
    },
    imageOf: function (img) {
      if (!img) return null;
      if (typeof img === "string") return img;
      if (img.length) return C.imageOf(img[0]);
      return img.url || null;
    },
    servingsOf: function (y) {
      if (y == null) return null;
      if (typeof y === "number") return { count: y, text: String(y) };
      var t = String(y);
      if (/^[\d.]+$/.test(t)) return { count: +t, text: t };
      var m = /(\d+(?:\.\d+)?)/.exec(t);
      return m ? { count: +m[1], text: t } : null;
    },
    nutritionOf: function (n) {
      if (!n || typeof n !== "object" || n.length != null) return null;   // only when actually supplied
      var out = {}, any = false;
      ["calories", "fatContent", "saturatedFatContent", "carbohydrateContent", "sugarContent", "fiberContent", "proteinContent", "sodiumContent"].forEach(function (k) {
        if (n[k] != null && String(n[k]).length) { out[k] = plainText(String(n[k])); any = true; }
      });
      return any ? out : null;
    },
    build: function (o, url) {
      var st = C.steps(o.recipeInstructions); if (!st.length) return null;
      var img = C.imageOf(o.image), y = C.servingsOf(o.recipeYield != null ? o.recipeYield : o.yield);
      var structured = C.structuredSteps(o.recipeInstructions, "");
      var src = (/^[a-z]+:\/\/([^\/]+)/i.exec(url || "") || [])[1] || "";
      var safeImg = img && /^(https?:)?\/\//i.test(img) ? (/^\/\//.test(img) ? "https:" + img : img) : null;
      return { title: plainText(o.name || "Recipe"), source: src, url: url || "", author: C.authorOf(o.author), image: safeImg, yields: y ? y.text : null, servings: y && y.count > 0 ? y.count : null,
        prepTime: C.minutes(o.prepTime), cookTime: C.minutes(o.cookTime), totalTime: C.minutes(o.totalTime || o.performTime),
        nutrition: C.nutritionOf(o.nutrition),
        ingredients: (o.recipeIngredient || o.ingredients || []).map(plainText).filter(Boolean),
        steps: st, structured: structured.length === st.length ? structured : st.map(function (t) { return { name: "", text: t }; }) };
    },
    /** "simmer for 20 minutes" -> 1200 s (the higher end of a range). */
    durations: function (text) {
      var re = /(\d+)(?:\s*(?:-|to|\u2013)\s*(\d+))?\s*(hour|hr|minute|min|second|sec)/gi, m, out = [];
      while ((m = re.exec(text))) { var v = +(m[2] || m[1]), u = m[3].toLowerCase(); out.push(v * (u.charAt(0) === "h" ? 3600 : u.charAt(0) === "m" ? 60 : 1)); }
      return out;
    },
    /** Serving adjustment: scale only reliably parsed quantities; ambiguous lines stay unchanged. */
    FRACTION: /^\s*(\d+(?:\.\d+)?)\s*(?:\/\s*(\d+(?:\.\d+)?)\s*)?/,
    scaleIngredient: function (line, factor) {
      if (!factor || factor === 1) return { text: line, scaled: false };
      var m = C.FRACTION.exec(line);
      if (!m) return { text: line, scaled: false };
      var v = m[2] ? +(m[1]) / +(m[2]) : +(m[1]);
      if (!isFinite(v) || v <= 0) return { text: line, scaled: false };
      var scaled = v * factor, rounded = Math.abs(scaled - Math.round(scaled)) < 0.05 ? String(Math.round(scaled)) : String(Math.round(scaled * 100) / 100);
      var consumed = m[0].replace(/\s+$/, "");
      return { text: line.slice(0, m.index) + rounded + line.slice(m.index + consumed.length), scaled: true };
    },
    scale: function (recipe, servings) {
      if (!recipe.servings || !servings || servings === recipe.servings) return recipe;
      var factor = servings / recipe.servings;
      var r = {}; for (var k in recipe) r[k] = recipe[k];
      r.ingredients = recipe.ingredients.map(function (l) { return C.scaleIngredient(l, factor).text; });
      r.servingsShown = servings;
      return r;
    },
    key: function (r) { return (r.url || r.title || "recipe").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 80); }
  };
  /* ---------- recipes saved for offline use ( favourites ), with their source attribution ---------- */
  M.recipeStore = {
    favorites: function () { return RW.load("cook.favorites", []) || []; },
    save: function (r) {
      var list = M.recipeStore.favorites().filter(function (x) { return C.key(x) !== C.key(r); });
      var copy = {}; for (var k in r) copy[k] = r[k]; copy.savedAt = Date.now();
      list.unshift(copy); RW.save("cook.favorites", list.slice(0, 40)); return copy;
    },
    remove: function (r) { RW.save("cook.favorites", M.recipeStore.favorites().filter(function (x) { return C.key(x) !== C.key(r); })); },
    isFavorite: function (r) { return M.recipeStore.favorites().some(function (x) { return C.key(x) === C.key(r); }); }
  };
  /* ---------- the narrow server-side recipe import (see the add-on's /api/recipe-import) ---------- */
  /** Asks this HomeMode add-on to fetch one explicitly chosen recipe page and return only
      its structured data (JSON-LD scripts and the title). Falls back with a clear error so
      the browser page and manual entry remain the other paths. */
  M.importRecipe = function (url) {
    var u = Turl(url);
    if (!u) return Promise.reject(Error(window.RW.tr("Enter a full recipe web address.")));
    return new Promise(function (resolve, reject) {
      RW.xhr("POST", "api/recipe-import", { url: u }, 20000, function (code, o) {
        if (code !== 200 || !o || !o.ok) { reject(Error(o && o.error ? o.error : window.RW.tr("The page could not be read."))); return; }
        var html = o.jsonld || "", title = o.title || "";
        var r = null;
        try { r = C.parse(html ? '<script type="application/ld+json">' + html + '</script>' : "", u); } catch (e) {}
        if (!r && o.microdata) { try { r = C.build(o.microdata, u); } catch (e) {} }
        if (!r && title) r = { title: plainText(title), source: (/^[a-z]+:\/\/([^\/]+)/i.exec(u) || [])[1] || "", url: u, author: null, image: null, yields: null, servings: null, prepTime: null, cookTime: null, totalTime: null, nutrition: null, ingredients: [], steps: [], structured: [] };
        if (!r) { reject(Error(window.RW.tr("No recipe data found on that page. Enter it manually or open the site in the browser."))); return; }
        r.url = u; resolve(r);
      });
    });
  };
  function Turl(u) { return RW.TV && RW.TV.url ? RW.TV.url(u) : (/^https?:\/\//i.test(u || "") ? u : null); }
  /* ---------- timers: the Timers app's when it is there (RW.Timers), else a small one of this page's own ---------- */
  var ownTimers = [];
  M.startTimer = function (secs, label) {
    if (RW.Timers && typeof RW.Timers.add === "function") { RW.Timers.add(secs, label); return; }
    ownTimers.push({ end: Date.now() + secs * 1000, label: label });
  };
  /** All running cooking timers (the shared engine first, own fallback after), newest last. */
  M.cookTimers = function () {
    var out = [], T = RW.Timers, now = Date.now();
    if (T) {
      var l = typeof T.running === "function" ? T.running() : typeof T.list === "function" ? T.list() : T.running || T.list || null;
      if (l && l.length) l.forEach(function (t) { var left = typeof T.left === "function" ? T.left(t, now) : t.left != null ? t.left : t.remaining != null ? t.remaining : t.end ? (t.end - now) / 1000 : t.endsAt ? (+RW.date(t.endsAt) - now) / 1000 : null; if (left != null && left > 0) out.push({ id: t.id, label: t.label || "", left: Math.max(0, left) }); });
    }
    ownTimers = ownTimers.filter(function (x) { return x.end > now - 60000; });
    ownTimers.forEach(function (x) { out.push({ id: null, label: x.label || "", left: Math.max(0, (x.end - now) / 1000) }); });
    return out;
  };
  /** Seconds left on the first running timer (kept for the step header chip). */
  M.firstTimer = function () { var l = M.cookTimers(); return l.length ? l[0].left : null; };
  var TIMER_RE = /\d+(\s*(-|to|\u2013)\s*\d+)?\s*(hours?|hrs?|minutes?|mins?|seconds?|secs?)/gi;
  /** Each duration in a step is an orange link with a stopwatch; tapping it starts that timer (CookingView.highlight). */
  function highlight(text) {
    var out = "", last = 0, m; TIMER_RE.lastIndex = 0;
    while ((m = TIMER_RE.exec(text))) {
      var d = C.durations(m[0])[0]; if (!d) continue;
      out += esc(text.slice(last, m.index)) + '<span class="mx-tlink" data-timer="' + d + '">' + icon("timer", RW.n(0.05 * Math.min(RW.W, RW.H))) + " " + esc(m[0]) + '</span>';
      last = m.index + m[0].length;
    }
    return out + esc(text.slice(last));
  }
  /* Safari moved to js/app-safari.js (the iPhone interface); this file keeps the recipe kit, the reader's sample page and
     Start Cooking, which the browser uses through RW.Media.safariKit. */
  function cookingView(host, layer, recipe, onDone) {
    var W = RW.W, H = RW.H, m = Math.min(W, H), portrait = RW.portrait, st = { started: false, step: 0, servings: null, checks: {} }, iv = null;
    var rkey = C.key(recipe);
    // restore an interrupted session for this same recipe (progress survives minimizing)
    var session = RW.load("cook.session", null);
    if (session && session.key === rkey && typeof session.step === "number" && session.step > 0 && session.step < recipe.steps.length && session.started) { st.step = session.step; st.resume = true; }
    st.servings = recipe.servings || null; st.shownServings = recipe.servings || null;
    if (recipe.servings) { var ck = RW.load("cook.checks", {}) || {}; st.checks = ck[rkey] || {}; }
    var el = div("mx-cook"); RW.box(el, 0, 0, W, H); host.appendChild(el);
    var titleEl = div("mx-ctitlepage"), stepEl = div("mx-cstep"); el.appendChild(titleEl); el.appendChild(stepEl);
    var wakeLock = null;
    function keepAwake(on) {
      if (!on) { if (wakeLock && wakeLock.release) { try { wakeLock.release(); } catch (e) {} } wakeLock = null; return; }
      if (!navigator.wakeLock || !navigator.wakeLock.request || wakeLock) return;
      navigator.wakeLock.request("screen").then(function (l) { wakeLock = l; })["catch"](function () {});
    }
    function circle(size, light, act) { return '<div class="gcircle' + (light ? " light onwhite" : "") + '" data-c="' + act + '" style="width:' + px(size) + ';height:' + px(size) + '">' + icon("xmark", RW.n(size * 0.42)) + '</div>'; }
    function wide(t, sym, w, act) { return '<div class="mx-gpill" data-c="' + act + '" style="width:' + px(w) + ';height:' + px(m * 0.1) + ';border-radius:' + px(m * 0.05) + ';' + f(m * 0.04) + '">' + icon(sym, RW.n(m * 0.04)) + '<span class="ell" style="margin-left:' + px(12) + '">' + t + '</span></div>'; }
    /* the hero: full-bleed picture (or the warm gradient), two-line bold title, the meta line and two glass capsules */
    function drawTitle() {
      var pill = Math.min(m * 0.45, (W - 2 * m * 0.095 - m * 0.025) / 2), meta = [recipe.source, recipe.author, recipe.totalTime, recipe.yields ? window.RW.tr("Serves ") + recipe.yields : null].filter(function (s) { return s; }).join(" \u2022 ");
      var fav = M.recipeStore.isFavorite(recipe);
      titleEl.innerHTML = '<div class="mx-full" style="' + (recipe.image ? "background:rgb(107,66,36);" + bgImage(recipe.image) + "background-size:cover;background-position:center;" : grad("v", "rgb(245,153,51)", "rgb(87,51,31)")) + '"></div><div class="mx-full mx-shade"></div>' +
        '<div class="mx-chero" style="left:' + px(m * 0.095) + ';bottom:' + px(m * 0.05) + '"><div class="mx-clamp2" style="' + f(m * 0.065) + 'font-weight:700;line-height:1.1;max-width:' + px(m * 0.8) + '">' + esc(recipe.title) + '</div>' +
        '<div style="' + f(m * 0.037) + 'font-weight:600;opacity:.85;margin-top:' + px(m * 0.012) + '">' + esc(meta) + '</div><div class="mx-row" style="margin-top:' + px(m * 0.042) + '">' + wide(window.RW.tr("Ingredients"), "checklist", pill, "ingredients") + '<div style="width:' + px(m * 0.025) + '"></div>' + wide(window.RW.tr("Start Cooking"), "frying.pan", pill, "start") + '</div></div>' +
        '<div class="mx-cbar" style="left:' + px(m * 0.065) + ';top:' + px(m * 0.06) + ';display:flex;gap:' + px(m * 0.015) + '">' + circle(m * 0.095, false, "close") + '<div class="mx-gpill" data-c="favorite" role="button" aria-pressed="' + fav + '" style="height:' + px(m * 0.095) + ';padding:0 ' + px(m * 0.028) + ';border-radius:' + px(m * 0.0475) + ';' + f(m * 0.028) + '">' + (fav ? "\u2605" : "\u2606") + '<span class="ell" style="margin-left:' + px(10) + '">' + (fav ? window.RW.tr("Saved") : window.RW.tr("Save for offline")) + '</span></div></div>' +
        '<div class="num mx-cclock" data-clock="1" style="right:' + px(m * 0.08) + ';top:' + px(m * 0.06) + ';height:' + px(m * 0.095) + ';line-height:' + px(m * 0.095) + ';' + f(m * 0.04) + 'color:#fff">' + RW.clock(new Date()) + '</div>' +
        (st.resume ? '<div class="mx-gpill" data-c="resume" style="left:' + px(m * 0.095) + ';top:' + px(m * 0.185) + ';position:absolute;height:' + px(m * 0.075) + ';padding:0 ' + px(m * 0.028) + ';border-radius:' + px(m * 0.0375) + ';' + f(m * 0.026) + '">' + icon("arrow.clockwise", RW.n(m * 0.026)) + '<span style="margin-left:8px">' + window.RW.tr("Resume at step ") + (st.step + 1) + '</span></div>' : "");
    }
    /* a step: white, the recipe title with timer chips, page dots, "Step n" and the step in large type, the ingredients button */
    function drawStep() {
      var shown = st.shownServings && recipe.servings ? C.scale(recipe, st.shownServings) : recipe;
      var n = shown.steps.length, i = Math.max(0, Math.min(st.step, n - 1)), column = Math.min(W - m * 0.2, m * 0.82 * 1.2), timers = M.cookTimers();
      var dots = ""; for (var d = 0; d < Math.min(n, 8); d++) dots += '<i style="width:' + px(m * 0.016) + ';height:' + px(m * 0.016) + ';margin:0 ' + px(m * 0.012) + ';background:' + (d === i ? "rgb(51,51,51)" : "rgb(209,209,209)") + '"></i>';
      var paras = shown.steps[i].split("\n\n").map(function (p) { return '<div style="' + f(m * 0.062) + 'color:rgb(51,51,51);line-height:1.13;margin-top:' + px(m * 0.035) + '">' + highlight(p) + '</div>'; }).join("");
      var chipH = '<div class="mx-row mx-centre" style="max-width:' + px(portrait ? m * 0.6 : m * 0.8) + ';flex-wrap:wrap">' + timers.slice(0, 3).map(function (t, k) {
        return '<span class="mx-chip" data-c="timers" data-t="' + k + '" style="' + f(m * 0.03) + 'padding:' + px(6) + ' ' + px(14) + ';margin:0 ' + px(m * 0.012) + ' ' + px(m * 0.008) + ' 0">' + icon("timer", RW.n(m * 0.03)) + '<b class="num" style="margin-left:' + px(6) + '">' + sec(t.left) + '</b></span>';
      }).join("") + '<span class="ell" style="' + f(m * 0.035) + 'font-weight:500">' + esc(recipe.title) + '</span></div>';
      stepEl.innerHTML = '<div class="mx-shead" style="top:' + px(m * 0.075) + '">' + chipH + '<div class="mx-dots" style="margin-top:' + px(m * 0.03) + '">' + dots + '</div>' +
        (recipe.servings ? '<div class="mx-row mx-centre" style="margin-top:' + px(m * 0.018) + '"><button type="button" class="mx-chip" data-c="servminus" aria-label="' + window.RW.tr("Fewer servings") + '" style="' + f(m * 0.028) + 'padding:' + px(4) + ' ' + px(m * 0.02) + '">\u2212</button><span class="mx-chip" style="' + f(m * 0.028) + 'padding:' + px(4) + ' ' + px(m * 0.02) + '">' + window.RW.tr("Serves ") + (st.shownServings || recipe.servings) + '</span><button type="button" class="mx-chip" data-c="servplus" aria-label="' + window.RW.tr("More servings") + '" style="' + f(m * 0.028) + 'padding:' + px(4) + ' ' + px(m * 0.02) + '">+</button></div>' : "") + '</div>' +
        '<div class="mx-cbar" style="left:' + px(m * 0.0625) + ';top:' + px(m * 0.07) + '">' + circle(m * 0.075, true, "close") + '</div><div class="num mx-cclock" data-clock="1" style="right:' + px(m * 0.08) + ';top:' + px(m * 0.07) + ';height:' + px(m * 0.075) + ';line-height:' + px(m * 0.075) + ';' + f(m * 0.04) + 'color:#000">' + RW.clock(new Date()) + '</div>' +
        '<div class="st-scroll mx-sbody" style="top:0;left:0;width:100%;height:100%"><div style="width:' + px(column) + ';padding:' + px(m * 0.215) + ' 0 ' + px(m * 0.2) + ' ' + px(m * 0.1) + '"><div style="' + f(m * 0.037) + window.RW.tr('color:rgb(184,184,184)">Step ') + (i + 1) + (shown.structured && shown.structured[i] && shown.structured[i].name ? ' \u00b7 ' + esc(shown.structured[i].name) : "") + '</div>' + paras +
        (i === n - 1 ? '<div class="mx-done" data-c="done" style="margin-top:' + px(m * 0.04) + ';height:' + px(76) + ';padding:0 ' + px(34) + ';border-radius:' + px(38) + ';' + f(28) + '">' + icon("checkmark", RW.n(28)) + '<span style="margin-left:' + px(12) + window.RW.tr('">Done</span></div>') : "") + '</div></div>' +
        '<div class="mx-ingbtn" data-c="ingredients" style="right:' + px(m * 0.115 - 48 + m * 0.03) + ';bottom:' + px(m * 0.105 - 48 + m * 0.03) + ';width:' + px(96) + ';height:' + px(96) + '">' + icon("checklist", RW.n(m * 0.06)) + '</div>';
      // the head and the X sit over the scrolling step
      var sb = stepEl.querySelector(".mx-sbody"); stepEl.insertBefore(sb, stepEl.firstChild);
      RW.save("cook.session", { key: rkey, step: st.step, started: true, at: Date.now() });
      clearInterval(iv); iv = timers.length ? setInterval(function () {
        var now = M.cookTimers();
        var chips = stepEl.querySelectorAll(".mx-chip[data-t] b");
        if (now.length !== chips.length) { drawStep(); return; }
        for (var k = 0; k < chips.length; k++) chips[k].textContent = sec(now[k] ? now[k].left : 0);
      }, 1000) : null;
    }
    function show(started, dir) {
      var was = st.started; st.started = started;
      titleEl.style.display = started ? "none" : "block"; stepEl.style.display = started ? "block" : "none";
      if (started) drawStep(); else { clearInterval(iv); iv = null; }
      keepAwake(started);
      var moving = started ? stepEl : titleEl;
      if (dir && !document.documentElement.classList.contains("reduce")) slideIn(moving, dir, was !== started);
    }
    /** The step's push from the trailing edge with a fade (.move(edge: .trailing) + .opacity, 0.34 s smooth). */
    function slideIn(e2, dir, fade) {
      var s = e2.style, from = dir * W * 0.3;
      if (RW.classic) { e2.classList.remove("mx-slide"); s.webkitTransform = s.transform = "translate3d(" + px(from) + ",0,0)"; s.opacity = fade ? 0 : 1; void e2.offsetWidth; e2.classList.add("mx-slide"); s.webkitTransform = s.transform = "translate3d(0,0,0)"; s.opacity = 1; setTimeout(function () { e2.classList.remove("mx-slide"); }, 360); return; }
      RW.tween(0.34, "out", function (q) { s.webkitTransform = s.transform = "translate3d(" + px(from * (1 - q)) + ",0,0)"; s.opacity = fade ? q : 1; });
    }
    function next() { if (st.step < recipe.steps.length - 1) { st.step++; show(true, 1); } }
    function prev() { if (st.step === 0) show(false, -1); else { st.step--; show(true, -1); } }
    function finish() { clearInterval(iv); keepAwake(false); RW.save("cook.session", null); if (el.parentNode) el.parentNode.removeChild(el); onDone(); }
    function ingredients() {
      if (el.querySelector(".mx-ing")) return;
      var shown = st.shownServings && recipe.servings ? C.scale(recipe, st.shownServings) : recipe;
      var back = div("mx-ing"), sheet = div("mx-ingsheet"), w = Math.min(W - 80, 700), hh = H - 140;
      sheet.innerHTML = '<div class="mx-ingnav" style="height:' + px(70) + ';' + f(24) + '"><span data-c="ingdone" style="padding:0 ' + px(26) + window.RW.tr('">Done</span></div><div class="st-scroll" style="top:') + px(70) + ';left:0;right:0;bottom:0"><div style="padding:0 ' + px(36) + ' ' + px(30) + '"><div style="' + f(44) + 'font-weight:700;margin-bottom:' + px(16) + window.RW.tr('">Ingredients</div>') +
        (recipe.servings ? '<div style="' + f(24) + 'color:#8a8a8e;margin-bottom:' + px(12) + '">' + window.RW.tr("Serves ") + (st.shownServings || recipe.servings) + (st.shownServings && st.shownServings !== recipe.servings ? window.RW.tr(" (adjusted)") : "") + '</div>' : "") +
        shown.ingredients.map(function (t, i) {
          var on = !!st.checks[i];
          return (i ? '<div class="mx-isep"></div>' : "") + '<button type="button" class="mx-ingredient' + (on ? " on" : "") + '" data-c="check" data-i="' + i + '" aria-pressed="' + on + '" style="display:flex;width:100%;align-items:center;gap:' + px(16) + ';padding:' + px(18) + ' 0;background:none;border:0;color:inherit;font:inherit;text-align:left;cursor:pointer;' + f(28) + '"><span style="flex:none;color:' + (on ? "#30b0c7" : "#b0b0b5") + '">' + icon(on ? "checkmark.circle.fill" : "circle", RW.n(30)) + '</span><span style="' + (on ? "opacity:.55;" : "") + '">' + esc(t) + '</span></button>';
        }).join("") + '</div></div>';
      RW.box(sheet, (W - w) / 2, 70, w, hh); sheet.style.borderRadius = px(30);
      back.appendChild(sheet); el.appendChild(back);
    }
    el.addEventListener("click", function (e) {
      var tl = closest(e.target, "[data-timer]"), c = closest(e.target, "[data-c]");
      if (tl) { stop(e); M.startTimer(+tl.getAttribute("data-timer"), window.RW.tr("Step ") + (st.step + 1)); drawStep(); return; }
      if (!c) { if (e.target.classList && e.target.classList.contains("mx-ing")) { stop(e); e.target.parentNode.removeChild(e.target); } return; }
      stop(e);
      var a = c.getAttribute("data-c");
      if (a === "close" || a === "done") finish();
      else if (a === "start") { st.step = 0; show(true, 1); }
      else if (a === "resume") { st.resume = false; show(true, 1); }
      else if (a === "ingredients") ingredients();
      else if (a === "ingdone") { var b2 = el.querySelector(".mx-ing"); if (b2) b2.parentNode.removeChild(b2); }
      else if (a === "check") {
        var idx = +c.getAttribute("data-i"); st.checks[idx] = !st.checks[idx];
        var ck = RW.load("cook.checks", {}) || {}; ck[rkey] = st.checks; RW.save("cook.checks", ck);
        c.setAttribute("aria-pressed", st.checks[idx] ? "true" : "false"); RW.toggleClass(c, "on", st.checks[idx]);
        var ic = c.querySelector("span"); if (ic) ic.innerHTML = icon(st.checks[idx] ? "checkmark.circle.fill" : "circle", RW.n(30)); c.lastChild.style.opacity = st.checks[idx] ? ".55" : "";
      }
      else if (a === "favorite") { var fav = M.recipeStore.isFavorite(recipe); if (fav) M.recipeStore.remove(recipe); else M.recipeStore.save(recipe); drawTitle(); }
      else if (a === "servplus" || a === "servminus") {
        var base = st.shownServings || recipe.servings || 0, next2 = a === "servplus" ? base + 1 : Math.max(1, base - 1);
        if (next2 !== base) { st.shownServings = next2; drawStep(); }
      }
      else if (a === "timers") {
        var k = c.getAttribute("data-t"), list = M.cookTimers(), t = list[+k || 0];
        if (t && t.id != null && RW.Timers && RW.Timers.open) RW.Timers.open(t.id);
        else if (RW.Timers && RW.Timers.running && RW.Timers.running()[0] && RW.Timers.open) RW.Timers.open(RW.Timers.running()[0].id);
        else RW.openApp("timers", null);
      }
    });
    drawTitle(); show(st.resume, st.resume ? 1 : 0);
    return {
      el: el, state: st, next: next, prev: prev, show: show, ingredients: ingredients, stopTimers: function () { clearInterval(iv); keepAwake(false); },
      /** a sideways swipe of 60 pt turns the step (DragGesture minimumDistance 40) */
      down: function (p) {
        if (!st.started || el.querySelector(".mx-ing")) return null;
        var s0 = p;
        return { claimed: false, move: function (q) { if (Math.abs(q.x - s0.x) > 40 && Math.abs(q.x - s0.x) > Math.abs(q.y - s0.y)) this.claimed = true; },
          up: function (q) { if (!this.claimed) return; var dx = q.x - s0.x; if (dx < -60) next(); else if (dx > 60) prev(); }, cancel: function () {} };
      }
    };
  }

  /* ================= Mirror ================= */
  function mirrorPage(inner, layer) {
    var W = RW.W, H = RW.H, m = Math.min(W, H), d = m * 0.13, st = { zoom: false, ring: false, stream: null };
    inner.style.background = "#000";
    var v = RW.el("video", "mx-mirror"); v.setAttribute("playsinline", ""); v.setAttribute("webkit-playsinline", ""); v.setAttribute("autoplay", ""); v.muted = true;
    RW.box(v, 0, 0, W, H); inner.appendChild(v);
    var msg = div("mx-mmsg"); RW.box(msg, W * 0.15, H * 0.36, W * 0.7); inner.appendChild(msg);
    var ring = div("mx-ring"); RW.box(ring, 0, 0, W, H); inner.appendChild(ring);
    var zoom = div("gcircle mx-zoom", "1x"); zoom.id = "mirror-zoom"; zoom.style.fontSize = px(d * 0.3); RW.box(zoom, m * 0.075, H - m * 0.14 - d / 2, d, d); inner.appendChild(zoom);
    var x = RW.glassCircle("xmark", d, false, function () { layer.close(); }, "close"); x.className += " mx-zoom"; RW.box(x, W - m * 0.075 - d, H - m * 0.14 - d / 2, d, d); inner.appendChild(x);
    function unavailable(why) { msg.innerHTML = '<div style="opacity:.5">' + icon("camera.slash", RW.n(64)) + '</div><div style="' + f(34) + 'font-weight:600;margin-top:' + px(14) + window.RW.tr('">Camera Unavailable</div>') + (why ? '<div style="' + f(24) + 'opacity:.65;margin-top:' + px(10) + '">' + esc(why) + '</div>' : ""); msg.style.display = "block"; }
    function setZoom() { zoom.textContent = st.zoom ? "2x" : "1x"; var s = st.zoom ? 1.5 : 1; v.style.webkitTransform = v.style.transform = "scale(" + (-s) + "," + s + ")"; }
    setZoom();
    zoom.addEventListener("click", function (e) { stop(e); st.zoom = !st.zoom; setZoom(); });
    var lastTap = 0;
    inner.addEventListener("click", function (e) {
      if (closest(e.target, ".gcircle")) return;
      var now = Date.now(); if (now - lastTap < 400) { st.ring = !st.ring; ring.style.opacity = st.ring ? 1 : 0; lastTap = 0; return; } lastTap = now;
    });
    msg.style.display = "none";
    var md = navigator.mediaDevices;
    if (window.isSecureContext === false) unavailable(window.RW.tr("The camera works only over a secure connection: open HomeMode through Home Assistant's https address, or on this device's localhost."));
    else if (!md || !md.getUserMedia) unavailable(window.RW.tr("This browser can't use the camera."));
    else md.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 } }, audio: false }).then(function (s) {
      if (layer.closing) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
      st.stream = s;
      if ("srcObject" in v) v.srcObject = s; else v.src = window.URL.createObjectURL(s);
      try { var p = v.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
    }, function (er) { unavailable(er && er.name === "NotAllowedError" ? window.RW.tr("HomeMode isn't allowed to use the camera. Allow it in the browser's settings for this site.") : window.RW.tr("No front camera was found.")); });
    function off() { if (st.stream) { st.stream.getTracks().forEach(function (t) { t.stop(); }); st.stream = null; } try { v.pause(); } catch (e) {} }
    layer.willClose = off; layer.didClose = off;
    layer.down = edgeClose(layer);
    layer.setRing = function (on) { st.ring = on; ring.style.opacity = on ? 1 : 0; };
    layer.mirror = st;
  }

  /* ================= registering ================= */
  /** Mirror only where the page can use the camera: a secure (https or localhost) page with getUserMedia (app-status.md). */
  function canMirror() { return window.isSecureContext !== false && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }
  var NEEDS = { mirror: canMirror };
  /** In a real home, Add to Home Screen offers these only when their source is there (always in the sample home): Music Assistant
      for Podcasts and Books. News and TV can open without sources. */
  function hasMA() { return statesOf("media_player").some(function (s) { return !!s.attributes.mass_player_type && s.state !== "unavailable"; }); }
  var ADDABLE = {
    podcasts: function () { return fake() || hasMA(); },
    audiobooks: function () { return fake() || hasMA(); },
    news: function () { return true; },
    tv: function () { return true; }
  };
  var PAGES = { podcasts: [podcastsPage, "rgb(82,31,128)"], news: [newsPage, "rgb(18,18,18)"], tv: [tvPage, "rgb(18,18,18)"], audiobooks: [booksPage, "rgb(18,18,18)"],
    findMy: [findMyPage, "rgb(246,243,237)"], photos: [photosPage, "#000"], mirror: [mirrorPage, "#000"], appleApps: [appleAppsPage, "#F2F2F7"] };
  Object.keys(PAGES).forEach(function (id) {
    App.screens[id] = [PAGES[id][0], PAGES[id][1], false];
    if (id !== "appleApps") RW.registerApp(id, { open: function (r) { App.openScreen(id, r); }, needs: NEEDS[id] || null, addable: ADDABLE[id] || null });
  });
  RW.AppleApps.openSettings = function (r) { App.openScreen("appleApps", r || null); };
  M.layer = function (id) { return App.layers.filter(function (l) { return l.name === id; })[0] || null; };
  /** What the browser (app-safari.js) uses from here: the recipe parser, Start Cooking. */
  M.safariKit = { cookingView: cookingView, key: C.key, parse: C.parse, DEMO_URL: DEMO_URL, fake: fake, scroller: scroller, grad: grad, f: f };

  /* ================= screenshot and test flags ================= */
  RW.harnessHooks = RW.harnessHooks || [];
  RW.harnessHooks.push({ when: function (p) { return !!(p.mediaapp || p.appleapps); }, run: function (p) {
    if (p.appleapps) { App.openScreen("appleApps", null); return; }
    if (!App.screens[p.mediaapp]) return;
    App.openScreen(p.mediaapp, null);
    setTimeout(function () {
      var l = M.layer(p.mediaapp); if (!l) return;
      if (p.podshow && l.openShow) l.openShow(+p.podshow);
      if (p.tvlink && l.askLink) l.askLink();
      if (p.tvplay && l.play) l.play(p.tvplay === "1" ? "sample.mp4" : p.tvplay);
      if (p.findtab && l.setTab) l.setTab(+p.findtab);
      if (p.ring && l.setRing) l.setRing(true);
      if (p.cook && l.startCooking) { var c = l.startCooking(); if (c && p.cook === "steps") { c.state.step = +(p.step || 0); c.show(true); } if (c && p.ingredients) c.ingredients(); }
    }, 700);
  } });
})();
