/* HomeMode Web: the Music app and Lyrics. Port of homeview-ipad MusicScreen.swift (MusicView: Now Playing over ArtBackdrop, the
   Scrubber, NPCircle buttons, the NPCapsule speaker capsule, MarqueeText, the full-screen art, the empty state; MiniPlayer;
   LyricsView with its word-by-word line), MusicBrowser.swift (search) and MusicAccounts.swift's MusicSpeakerButton menu.
   Everything goes through the unified model RW.Music (music.js): now(), position(n), the commands, search() and speakers().
   What the active player can't do is drawn dimmed, never hidden. Home Assistant has no lyrics source, so on a real home Lyrics
   says so; the sample home shows lines written for it (never a real song's), and its songs and artists are invented.
   The browser's Recently Played and Playlists come from RW.Music.recent() / playlists() (Music Assistant's library).
   Flags: ?musicapp=1 | search | speaker | more | full | lyrics | lyricsdemo | empty (&q=<search text>, &speaker=<entity id>).
   Plain ES5 for Safari on iOS 5-12. */
(function () {
  "use strict";
  var RW = window.RW, App = RW.App, Home = RW.Home, M = RW.Music, px = RW.px, icon = RW.playerIcon||RW.icon, esc = RW.esc;
  var BUTTON = 76, PINK = "rgb(250,45,72)", TINT_PILL = "rgb(255,45,85)";
  function noop() {}

  /* ---------- small helpers ---------- */
  /** The shared top bar's sizes (Metrics.bar): % of the short side, 1024 sideways, the width (at most 1024) upright. */
  function bar() { return {inset:20/RW.S,button:46/RW.S,trailing:20/RW.S}; }
  function mmss(t) { var s = Math.floor(Math.max(0, t || 0)); return Math.floor(s / 60) + ":" + RW.pad2(s % 60); }
  function fake() { return !!(Home.ha && Home.ha.fake); }
  function hasTrack(n) { return !!(n && n.title); }
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  function rectOf(el) { var r = el.getBoundingClientRect(), s = App.stage.getBoundingClientRect(); return { x: (r.left - s.left) / RW.S, y: (r.top - s.top) / RW.S, w: r.width / RW.S, h: r.height / RW.S }; }
  function closest(t, sel) { return t && t.closest ? t.closest(sel) : null; }
  function tap(el, f) { el.addEventListener("click", function (e) { e.stopPropagation(); f(e); }); return el; }
  /** A one-line text whose frame is centred at cy (SwiftUI .position): SF's line box is 1.193 em. */
  function line(text, size, weight, x, cy, w, cls) {
    var e = RW.el("div", "mu-t" + (cls ? " " + cls : "")); e.textContent = text || "";
    RW.box(e, x, cy - size * 0.5965, w, size * 1.193); e.style.fontSize = px(size); if (weight) e.style.fontWeight = weight;
    return e;
  }

  /* ---------- artwork and its colour (ArtBackdrop, UIImage.dominant) ---------- */
  // the sample home's generated art (RW.art, three palettes) and each palette's middle colour as its "average"
  var ART_TONE = [[199, 69, 102], [61, 135, 173], [112, 168, 120]], DEFAULT_TONE = [0.18 * 255, 0.28 * 255, 0.36 * 255];
  function artIndex(n) { return hash((n.title || "") + "|" + (n.artist || "")) % 3; }
  /** The song's artwork filling its box: RW.art in the sample home, the proxied ha/... picture on a real one, else nothing. */
  function artEl(n) {
    var e = RW.el("div", "mu-img");
    if (!hasTrack(n)) return e;
    if (fake()) e.innerHTML = RW.art(artIndex(n));
    else {
      var a=n.player&&n.player.state.attributes||{};
      e.className+=" hm-cover"+(/youtube|video|movie|tvshow/i.test([a.app_name,a.source,a.media_content_type].join(" "))?" video":"");
      e.innerHTML=icon("music.note",58);
      if(n.artwork){var img=new Image();img.alt="";e.appendChild(img);RW.coverImage(img,n.covers||[n.artwork]);}
    }
    return e;
  }
  /** The art's average colour, scaled so its luma is at most 0.42 (white text stays readable). */
  function shade(p) { var l = (p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11) / 255, k = Math.min(1, 0.42 / Math.max(0.01, l)); return [p[0] * k, p[1] * k, p[2] * k]; }
  var tones = {};
  function tone(n, cb) {
    if (!hasTrack(n)) { cb(null); return; }
    if (fake()) { cb(shade(ART_TONE[artIndex(n)])); return; }
    var u = n.artwork; if (!u) { cb(null); return; }
    if (tones.hasOwnProperty(u)) { cb(tones[u]); return; }
    var img = new Image();
    img.onload = function () {
      var c = null;
      try { var cv = document.createElement("canvas"); cv.width = cv.height = 1; var x = cv.getContext("2d"); x.drawImage(img, 0, 0, 1, 1); var d = x.getImageData(0, 0, 1, 1).data; c = shade([d[0], d[1], d[2]]); } catch (e) {}
      tones[u] = c; cb(c);
    };
    img.onerror = function () { tones[u] = null; cb(null); };
    img.src = u;
  }
  function toneNow(n) { if (fake() && hasTrack(n)) return shade(ART_TONE[artIndex(n)]); return (n && n.artwork && tones[n.artwork]) || DEFAULT_TONE; }
  /** c mixed toward black by k (Color.mix(with: .black, by: k)), at alpha a. */
  function rgba(c, k, a) { var f = 1 - k; return "rgba(" + Math.round(c[0] * f) + "," + Math.round(c[1] * f) + "," + Math.round(c[2] * f) + "," + (a == null ? 1 : a) + ")"; }
  /** Near-black in the art's colour, the colour glowing in from the top right, darker toward the foot. */
  function backdrop(parent) {
    var el = RW.el("div", "mu-back"), glow = RW.el("div", "mu-glow"), foot = RW.el("div", "mu-foot");
    el.appendChild(glow); el.appendChild(foot); parent.appendChild(el);
    var W = RW.W, H = RW.H, R = Math.max(W, H) * 0.62;
    RW.box(glow, W * 0.76 - R, H * 0.07 - R, 2 * R, 2 * R);
    el.set = function (c) {
      c = c || DEFAULT_TONE;
      el.style.backgroundColor = rgba(c, 0.84);
      glow.style.backgroundImage = "-webkit-radial-gradient(center, circle closest-side, " + rgba(c, 0.5) + ", " + rgba(c, 0.84, 0) + ")";
      glow.style.backgroundImage = "radial-gradient(circle closest-side, " + rgba(c, 0.5) + ", " + rgba(c, 0.84, 0) + ")";
    };
    return el;
  }

  /* ---------- MarqueeText ---------- */
  // A title too long for its box rests 2.5 s, glides to its end at 38 pt/s, rests 1.5 s and eases back in 0.35 s, with 13 % fades
  // at the edges (the left one only while it is away from its start). Within 20 % of fitting it is drawn smaller and never moves.
  // CSS animations (the compositor runs them): no timers.
  var kf = null, kfN = 0;
  function addKeyframes(css) {
    if (!kf) { kf = document.createElement("style"); document.getElementsByTagName("head")[0].appendChild(kf); }
    if (kfN % 24 === 0) kf.textContent = "";
    kf.appendChild(document.createTextNode(css));
  }
  function marquee(text, size, weight, width) {
    var e = RW.el("div", "mu-mq"), inn = RW.el("div", "mu-mq-in"), t = RW.el("span", "mu-mq-t");
    t.textContent = text || ""; inn.appendChild(t); e.appendChild(inn);
    e.style.width = px(width); e.style.height = px(size * 1.193); e.style.fontSize = px(size); e.style.fontWeight = weight;
    var tw = RW.tw(text || "", size, weight), fits = tw <= width + 0.5;
    if (fits) return e;
    if (width / tw >= 0.8) { e.style.fontSize = px(size * width / tw * 0.995); return e; }
    var over = tw - width, d = (over + 24) / 38, T = 2.5 + d + 1.5 + 0.35, a = 2.5 / T * 100, b = (2.5 + d) / T * 100, c = (2.5 + d + 1.5) / T * 100;
    var name = "mumq" + (++kfN), nm = name + "m", dx = "-" + RW.n(over + 24).toFixed(1) + "px", fw = RW.n(width * 0.13).toFixed(1) + "px";
    function tr(x) { return "-webkit-transform:translate3d(" + x + ",0,0);transform:translate3d(" + x + ",0,0)"; }
    var steps = "{0%{" + tr("0") + "}" + a.toFixed(2) + "%{" + tr("0") + ";-webkit-animation-timing-function:linear;animation-timing-function:linear}" +
      b.toFixed(2) + "%{" + tr(dx) + "}" + c.toFixed(2) + "%{" + tr(dx) + ";-webkit-animation-timing-function:ease-in-out;animation-timing-function:ease-in-out}100%{" + tr("0") + "}}";
    var mpos = function (v) { return "-webkit-mask-position:" + v + " 0;mask-position:" + v + " 0"; };
    var msteps = "{0%{" + mpos("-" + fw) + "}" + a.toFixed(2) + "%{" + mpos("-" + fw) + "}" + Math.min(99, a + 0.6).toFixed(2) + "%{" + mpos("0") + "}99.6%{" + mpos("0") + "}100%{" + mpos("-" + fw) + "}}";
    addKeyframes("@-webkit-keyframes " + name + steps + "@keyframes " + name + steps + "@-webkit-keyframes " + nm + msteps + "@keyframes " + nm + msteps);
    e.className += " over";
    t.style.webkitAnimation = t.style.animation = name + " " + T.toFixed(2) + "s infinite";
    if (!document.documentElement.classList.contains("flat")) {
      e.style.webkitMaskImage = "-webkit-linear-gradient(left, #000 87%, transparent)";
      inn.style.webkitMaskImage = "-webkit-linear-gradient(left, transparent, #000 " + fw + ")";
      inn.style.webkitMaskSize = inn.style.maskSize = "calc(100% + " + fw + ") 100%";
      inn.style.webkitMaskRepeat = "no-repeat";
      inn.style.webkitAnimation = inn.style.animation = nm + " " + T.toFixed(2) + "s infinite";
    }
    return e;
  }

  /* ---------- menus (SwiftUI Menu: a dark glass card by the button) ---------- */
  /** host: a page controller ({ inner, menu }); items: [{ label, sym, checked, dim, act }] or { sep: true }; o: { header, x, y, right (x is the right edge), up, width, iconRight } */
  function popMenu(host, items, o) {
    closeMenu(host);
    var shield = RW.el("div", "mu-shield"), menu = RW.el("div", "mu-menu" + (o.light ? " light" : "")), w = o.width || 260;
    var h = o.header ? '<div class="mu-mh" style="font-size:' + px(12.5) + ';padding:' + px(10) + " " + px(18) + " " + px(4) + '">' + esc(o.header) + "</div>" : "";
    items.forEach(function (it, i) {
      if (it.sep) { h += '<div class="mu-msep" style="height:' + px(7) + '"></div>'; return; }
      var g = '<span class="mu-mg" style="width:' + px(30) + (o.iconRight ? ";margin-left:" + px(10) : "") + '">' + (it.checked ? icon("checkmark", RW.n(17)) : it.sym ? icon(it.sym, RW.n(18)) : "") + "</span>";
      h += '<div class="mu-mi' + (it.dim ? " dim" : "") + '" data-mi="' + i + '" style="padding:' + px(9) + " " + px(16) + ';min-height:' + px(26) + '">' + (o.iconRight ? "" : g) + '<span class="mu-ml">' + esc(it.label) + "</span>" + (o.iconRight ? g : "") + "</div>";
    });
    menu.innerHTML = h; menu.style.width = px(w); menu.style.fontSize = px(16); menu.style.borderRadius = px(14); menu.style.paddingBottom = px(5);
    shield.appendChild(menu); host.inner.appendChild(shield);
    var mh = menu.offsetHeight / RW.S, x = o.right ? o.x - w : o.x, y = o.up ? o.y - mh : o.y;
    x = RW.clamp(x, 12, RW.W - w - 12); y = RW.clamp(y, 12, RW.H - mh - 12);
    menu.style.left = px(x); menu.style.top = px(y);
    menu.style.webkitTransformOrigin = menu.style.transformOrigin = (o.right ? "100% " : "0 ") + (o.up ? "100%" : "0");
    void menu.offsetWidth; menu.classList.add("in");
    shield.addEventListener("click", function (e) {
      e.stopPropagation();
      var mi = closest(e.target, "[data-mi]");
      if (mi) { var it = items[+mi.getAttribute("data-mi")]; if (it.dim && !it.act) return; closeMenu(host); if (it.act) it.act(); return; }
      if (!closest(e.target, ".mu-menu")) closeMenu(host);
    });
    host.menu = shield;
    return shield;
  }
  function closeMenu(host) { var s = host.menu; if (s && s.parentNode) s.parentNode.removeChild(s); host.menu = null; }
  /** MusicSpeakerButton's menu: "Playing on <speaker>", every speaker, the one playing ticked (MusicSpeaker.symbol for the rest). */
  function speakerItems(after) {
    var n = M.now(), cur = n.speaker ? n.speaker.id : null;
    return M.speakers().map(function (s) {
      var on = s.id === cur || (s.id.indexOf("|") > 0 && s.active), nm = s.name.toLowerCase();
      return { label: on ? s.name : s.name + (s.detail ? " · " + s.detail : ""), checked: on, sym: /homepod/.test(nm) ? "homepod.fill" : /tv/.test(nm) ? "tv.fill" : "hifispeaker.fill",
        act: function () { M.setSpeaker(s.id); if (after) after(); } };
    });
  }
  function speakerHeader() { var n = M.now(); return n.speaker ? window.RW.tr("Playing on ") + n.speaker.name : window.RW.tr("Speaker"); }

  /* ---------- the controls ---------- */
  /** A transport glyph (MusicView.ctl): font size `font`, its glyph box `k` × the font, the hit area max(80, 1.6 × font). */
  function ctl(sym, font, k, base, cx, cy, can, f, id) {
    var hit = Math.max(44/RW.S, font * 1.65), e = RW.el("div", "mu-ctl", icon(sym, RW.n(font * k)));
    RW.box(e, cx - hit / 2, cy - hit / 2, hit, hit);
    if (id) e.id = id;
    e.k = k; e.font = font; e.base = base; e.sym = sym;
    setCan(e, can);
    if (f) tap(e, function () { if (e.can) f(); });
    else e.className += " mu-state";   // a state the display can show but not change: no press animation
    return e;
  }
  /** What the player can't do is drawn at 30 %, never hidden. */
  function setCan(e, can) { e.can = !!can; e.style.opacity = e.base * (can ? 1 : 0.3); RW.toggleClass(e, "off", !can); }
  function setGlyph(e, sym) { if (e.sym === sym) return; e.sym = sym; e.innerHTML = icon(sym, RW.n(e.font * e.k)); e.setAttribute("data-sym", sym); }
  function glass(sym, size, glyph, light, f, id) {
    var b = RW.glassCircle(sym, size, light, f, id);
    b.innerHTML = icon(sym, RW.n(glyph)); b.style.position = "absolute"; b.className += " mu-g";
    return b;
  }

  /* ================= Now Playing (MusicView) ================= */
  var live = null;
  function plate() { return rgba(toneNow(M.now()), 0.84); }
  function openMusic(from, then) {
    if (live) { if (then) then(); return live.layer; }
    var layer = App.morph(from, plate(), false, function (inner, l) { l.name = "music"; live = musicPage(inner, l); });
    layer.open(function () { if (then) then(); });
    return layer;
  }

  function musicPage(inner, layer) {
    var st = { layer: layer, inner: inner, view: null, el: null, n: M.now(), key: "", drag: null, p: null, menu: null, timer: null, br: null };
    inner.classList.add("mu-page");
    var back = backdrop(inner), stage = RW.el("div", "mu-stage"); inner.appendChild(stage);
    var top = topBar(); inner.appendChild(top);
    function trackKey(n) { return [n.title, n.artist, n.album, n.artwork, n.player&&n.player.app, n.duration, n.speaker ? n.speaker.id : ""].join("|"); }

    /** Switches between Now Playing, the empty state, the full-screen art and the browser, cross-fading 0.3 s. */
    function go(view, instant) {
      closeMenu(st);
      var n = st.n = M.now();
      if ((view === "player" || view === "full") && !hasTrack(n)) view = "empty";
      if (view === "search" && !M.players().length) view = "empty";   // no media player to play a result on (sparse-homes U5)
      var prev = st.view, old = st.el;
      var el = view === "search" ? browser() : view === "full" ? full(n) : view === "empty" ? empty(n) : player(n);
      if (view !== "player") st.p = null;
      if (view !== "full") st.f = null;
      if (view !== "search") st.br = null;
      st.view = view; st.el = el; stage.appendChild(el);
      RW.toggleClass(top, "hid", view === "full" || view === "search");
      top.update(n);
      // the art grows out of Now Playing into the centered square, and folds back the same way
      if (!instant) {
        if (view === "full" && prev === "player") zoomArt(el.querySelector(".mu-fart"), st.artRect, st.fullRect);
        if (view === "player" && prev === "full") zoomArt(el.querySelector(".mu-art"), st.fullRect, st.artRect);
      }
      if (old) {
        if (instant) { if (old.parentNode) old.parentNode.removeChild(old); }
        else { el.classList.add("out"); void el.offsetWidth; el.classList.remove("out"); old.classList.add("out"); setTimeout(function () { if (old.parentNode) old.parentNode.removeChild(old); }, 330); }
      }
      if (view === "player" || view === "full") paint();
    }
    st.go = go;
    function refresh(what) {
      var n = M.now(), k = trackKey(n);
      st.n = n;
      if (k !== st.key) {
        st.key = k; tone(n, function (c) { if (!layer.closing && st.key===k) back.set(c); });
        if (st.view !== "search") { go(st.view === "full" ? "full" : "player", true); return; }
      }
      top.update(n);
      if (st.view === "search") { if (st.br) st.br.refresh(what === "music"); return; }
      if (st.view === "empty" && hasTrack(n)) { go("player", true); return; }
      if (st.view === "player" && st.p) {
        var p = st.p;
        setGlyph(p.play, n.isPlaying ? "pause.fill" : "play.fill");
        setCan(p.play, n.can.playPause); setCan(p.prev, n.can.previous); setCan(p.next, n.can.next);
        RW.toggleClass(p.scrub, "off", !n.can.seek);
        // shuffle and repeat: the player's own state, tinted like Apple's when it is on (the gateway has no toggle service)
        var pa = n.player && n.player.state ? n.player.state.attributes || {} : {};
        [p.shuffle, p.repeat].forEach(function (e, i) {
          if (!e) return;
          var on = i ? (pa.repeat === "all" || pa.repeat === "one") : !!pa.shuffle;
          e.style.color = on ? PINK : "";
          e.style.opacity = on ? 1 : e.base;
        });
        paint();
      }
      if (st.view === "full" && st.f) { if (st.f.play) setGlyph(st.f.play, n.isPlaying ? "pause.fill" : "play.fill"); paint(); }
    }
    st.refresh = refresh;
    /** The scrubber and the times: the position interpolated between Home Assistant's reads (RW.Music.position). */
    function paint() {
      var n = st.n, p = st.p, f = st.f;
      var d = n.duration || 0, pos = st.drag != null ? st.drag : M.position(n);
      if (p) {
        var pc = d ? Math.min(100, pos / d * 100) : 0;
        p.fill.style.width = pc.toFixed(2) + "%"; p.knob.style.left = pc.toFixed(2) + "%";
        p.tl.textContent = mmss(pos); p.tr.textContent = "-" + mmss(Math.max(0, d - pos));
        if (p.vol && st.dragV == null) {
          var vol = n.muted ? 0 : (n.volume != null ? n.volume : 0);
          p.volFill.style.width = (vol * 100).toFixed(1) + "%";
          if(p.lastMute!==(n.muted||vol<=0)){p.lastMute=n.muted||vol<=0;p.volLow.innerHTML = icon(n.muted || vol <= 0 ? "speaker.slash.fill" : "speaker.fill", RW.n(18/RW.S));}
        }
      }
      if (f) {
        f.fill.style.width = (d ? Math.min(100, pos / d * 100) : 0).toFixed(2) + "%";
        if (f.tl) { f.tl.textContent = mmss(pos); f.tr.textContent = "-" + mmss(Math.max(0, d - pos)); }
      }
    }
    /** The player view's own u (its layout scale), for glyphs redrawn after the view exists. */
    function u0() { return Math.min(RW.W, RW.H) / 865; }

    /* ----- the top bar: X and the note button left, the speaker capsule right (topBar, NPCircle, NPCapsule) ----- */
    function topBar() {
      var b = bar(), W = RW.W, el = RW.el("div", "mu-top"), s = b.button / BUTTON;
      el.style.height = px(b.inset + b.button);
      var x = glass("xmark", b.button, b.button * 0.57, false, function () { layer.close(); }, "close"); RW.box(x, b.inset, b.inset); el.appendChild(x);
      var note = glass("music.note", b.button, b.button * 0.47, false, function () { go("search"); }, "mu-note"); RW.box(note, b.inset + b.button * 1.15, b.inset); el.appendChild(note);
      if (!M.players().length) note.style.display = "none";   // no media players: nothing to search for (sparse-homes U5)
      var cw = 163 * s, cap = RW.el("div", "gcircle mu-cap");
      RW.box(cap, W - b.trailing - cw, b.inset, cw, b.button); cap.style.borderRadius = px(b.button / 2);
      var spk = RW.el("div", "mu-spk", icon("hifispeaker.fill", RW.n(36 * s))); spk.id = "mu-speaker";
      RW.box(spk, 0.286 * cw - 30 * s, b.button / 2 - 30 * s, 60 * s, 60 * s); cap.appendChild(spk);
      var mute = RW.el("div", "mu-mute", icon("speaker.slash.fill", RW.n(26 * s)));
      RW.box(mute, 0.739 * cw - 20 * s, b.button / 2 - 20 * s, 40 * s, 40 * s); cap.appendChild(mute);
      el.appendChild(cap);
      tap(spk, function () { speakerMenu(); });
      // the second glyph is a working mute toggle when the player supports volume_mute (a service the gateway permits)
      tap(mute, function () { var n = M.now(); if (n.can.mute) M.setMuted(!n.muted); });
      el.update = function (n) {
        spk.style.opacity = n.can.changeSpeaker ? 1 : 0.4;
        if (n.can.mute) {
          mute.style.display = ""; mute.style.opacity = 1;
          mute.innerHTML = icon(n.muted ? "speaker.slash.fill" : "speaker.wave.2.fill", RW.n(26 * s));
        } else mute.style.display = "none";
      };
      el.style.opacity = 0;
      setTimeout(function () { RW.tween(0.2, "in", function (q) { el.style.opacity = q; }, function () { el.style.opacity = ""; }); }, 280);
      el.cap = cap;
      return el;
    }
    function speakerMenu() {
      var r = rectOf(top.cap), b = bar();
      popMenu(st, speakerItems(function () { refresh("music"); }), { header: speakerHeader(), x: r.x + 0.286 * r.w + 26 * b.button / BUTTON, right: true, y: r.y + 20 * b.button / BUTTON, width: 250 });
    }
    st.speakerMenu = speakerMenu;

    /* ----- Now Playing ----- */
    function player(n) {
      var W = RW.W, H = RW.H, P = RW.portrait, u = Math.min(W, H) / 865;
      var unit=1/RW.S,wide=!P&&RW.vw>=650,margin=wide?W*.061:W*.068;
      var gap=wide?W*.058:0,rowW=wide?(W-2*margin-gap)*.51:Math.min(W-2*margin,550*unit);
      var rowL=wide?W-margin-rowW:(W-rowW)/2;
      var bh=Math.min(360*unit,H-100*unit),A=wide?Math.min(rowL-gap-margin,H-132*unit):Math.min(rowW,H-355*unit,H*.47);
      A=Math.max(0,A);
      var ax=wide?margin+(rowL-gap-margin-A)/2:(W-A)/2,aT=wide?(H-A)/2+18*unit:Math.max(80*unit,(H-A-280*unit)/2);
      var top=wide?(H-bh)/2+36*unit:aT+A+22*unit;
      if(!wide)bh=Math.min(310*unit,H-top-8*unit);
      var y=function(k){return top+bh*({title:.098,artist:.36,scrub:.49,time:.55,ctl:.723,vol:.929})[k];};
      var dotsX=rowL+rowW-22*unit,titleW=rowW-54*unit;
      u=Math.min(.79*unit,bh/425);
      var v = RW.el("div", "mu-view mu-player"), p = st.p = {};
      var meta=n.player&&n.player.state.attributes||{};
      var video=/youtube|video|movie|tvshow/i.test([meta.app_name,meta.source,meta.media_content_type].join(" "));
      var ah=video?A*9/16:A,ay=aT+(A-ah)/2;
      var art=RW.el("div",video?"mu-art video":"mu-art");RW.box(art,ax,ay,A,ah); art.style.borderRadius = px(0.075 * A);
      art.appendChild(artEl(n)); art.appendChild(RW.el("div", "mu-shade"));
      tap(art, function () { go("full"); }); v.appendChild(art);
      st.artRect = { x: ax, y: ay, w: A, h: ah };
      var ts=Math.min(32*unit,bh*.094,rowW*.077);
      var source=n.player&&n.player.app||n.sourceDetail||RW.tr("Music");
      var src=line(source,Math.min(15*unit,bh*.049),600,rowL,top+bh*.021,rowW,"hm-source");v.appendChild(src);
      var tl=RW.el("div");tl.id="mu-title";tl.textContent=n.title;tl.title=n.title;tl.dir="auto";
      RW.box(tl,rowL,y("title"),titleW);tl.style.fontSize=px(ts);v.appendChild(tl);
      v.appendChild(line(n.artist||n.album||n.speaker&&n.speaker.name,Math.min(21*unit,bh*.063),400,rowL,y("artist"),rowW,"mu-artist"));
      var dots=glass("ellipsis",44*unit,22*unit,false,function(){moreMenu();},"mu-more");
      RW.box(dots,dotsX-22*unit,y("title")-4*unit);v.appendChild(dots);p.dots=dots;
      // the scrubber: a thin bar that thickens while it's touched, its knob appearing under the finger
      var sc = RW.el("div", "mu-scrub" + (n.can.seek ? "" : " off")), trk = RW.el("div", "mu-track"), fill = RW.el("div", "mu-fill"), knob = RW.el("div", "mu-knob");
      RW.box(sc, rowL, y("scrub") - 22*unit, rowW, 44*unit); trk.style.top = px(22*unit - 4 * u); trk.style.height = px(8 * u);
      trk.appendChild(fill); sc.appendChild(trk); sc.appendChild(knob); v.appendChild(sc);
      knob.style.top = px(22*unit); knob.style.width = knob.style.height = px(24 * u); knob.style.margin = px(-12 * u) + " 0 0 " + px(-12 * u);
      p.scrub = sc; p.fill = fill; p.knob = knob; p.rowL = rowL; p.rowW = rowW;
      var tsz = 17 * unit;
      p.tl = line("0:00", tsz, 400, rowL, y("time"), 200, "mu-time num"); v.appendChild(p.tl);
      p.tr = line("-0:00", tsz, 400, rowL + rowW - 200, y("time"), 200, "mu-time num right"); v.appendChild(p.tr);
      var cy = y("ctl");
      p.shuffle = ctl("shuffle", 34 * u, 1.38, 0.4, rowL + 0.038 * rowW, cy, true, null, "mu-shuffle"); v.appendChild(p.shuffle);
      v.appendChild(p.prev = ctl("backward.fill", 29 * u, 1.5, 1, rowL + 0.24 * rowW, cy, n.can.previous, function () { M.previous(); }, "mu-prev"));
      v.appendChild(p.play = ctl(n.isPlaying ? "pause.fill" : "play.fill", 42 * u, 1.09, 1, rowL + rowW / 2, cy, n.can.playPause, function () { M.playPause(); }, "mu-play"));
      v.appendChild(p.next = ctl("forward.fill", 29 * u, 1.5, 1, rowL + 0.759 * rowW, cy, n.can.next, function () { M.next(); }, "mu-next"));
      p.repeat = ctl("repeat", 34 * u, 1.38, 0.4, rowL + 0.962 * rowW, cy, true, null, "mu-repeat"); v.appendChild(p.repeat);
      // the volume row (Apple Music's): small and large speaker glyphs flanking a bar the finger can drag
      if (n.can.volume) {
        var vr = RW.el("div", "mu-vol"), vtrk = RW.el("div", "mu-vtrack"), vfill = RW.el("div", "mu-vfill");
        var vx = rowL + 44*u, vw = rowW - 88*u, vy = y("vol");
        RW.box(vr, vx - 44 * u, vy - 22*unit, vw + 88 * u, 44*unit);
        var vlo = RW.el("div", "mu-vic"), vhi = RW.el("div", "mu-vic right");
        RW.box(vlo, 0, 0, 40 * u, 40 * u); RW.box(vhi, vw + 48 * u, 0, 40 * u, 40 * u);
        vlo.innerHTML = icon("speaker.fill", RW.n(26 * u)); vhi.innerHTML = icon("speaker.wave.3.fill", RW.n(30 * u));
        RW.box(vtrk, 44 * u, 22*unit - 4 * u, vw, 8 * u);
        vtrk.appendChild(vfill); vr.appendChild(vlo); vr.appendChild(vtrk); vr.appendChild(vhi); v.appendChild(vr);
        p.vol = vr; p.volFill = vfill; p.volL = vx; p.volW = vw; p.volLow = vlo;
      }
      return v;
    }
    /** The ••• menu: Search, Full Screen Artwork (Lyrics is dropped: Home Assistant has no lyrics source). */
    function moreMenu() {
      if (!st.p) return;
      var r = rectOf(st.p.dots);
      popMenu(st, [
        { label: window.RW.tr("Search"), sym: "magnifyingglass", act: function () { go("search"); } },
        { label: window.RW.tr("Full Screen Artwork"), sym: "arrow.up.left.and.arrow.down.right", act: function () { go("full"); } }
      ], { x: r.x + r.w, right: true, y: r.y - 10, up: true, width: 280, iconRight: true });
    }
    st.moreMenu = moreMenu;
    function scrub(p0) {
      var n = st.n, ctx = st.view === "full" ? st.f : st.p;
      if (!n.can.seek || !ctx) return { claimed: true, move: noop, up: noop, cancel: noop };
      ctx.scrub.classList.add("drag");
      var f = function (q) { st.drag = RW.clamp((q.x - ctx.rowL) / ctx.rowW, 0, 1) * n.duration; paint(); };
      f(p0);
      return { claimed: true, move: f,
        up: function (q) { f(q); var t = st.drag; st.drag = null; ctx.scrub.classList.remove("drag"); n.position = t; n.positionAt = Date.now(); M.seek(t); paint(); },
        cancel: function () { st.drag = null; ctx.scrub.classList.remove("drag"); paint(); } };
    }
    /** The volume bar: the fill follows the finger, the player is told on release (Music.setVolume debounces). */
    function volDrag(p0) {
      var p = st.p;
      if (!p || !p.vol) return { claimed: true, move: noop, up: noop, cancel: noop };
      var set = function (q) { st.dragV = RW.clamp((q.x - p.volL) / p.volW, 0, 1); p.volFill.style.width = (st.dragV * 100).toFixed(1) + "%"; };
      set(p0);
      return { claimed: true, move: set,
        up: function (q) { set(q); var v = st.dragV; st.dragV = null; st.n.volume = v; st.n.muted = false; M.setVolume(v); },
        cancel: function () { st.dragV = null; paint(); } };
    }

    /* ----- nothing playing ----- */
    function empty(n) {
      var v = RW.el("div", "mu-view mu-empty"), src = n.sourceDetail || "Home Assistant";
      if (!M.players().length) {
        // a home with no media players: nothing to search for or play on, so one honest line instead of the Search pill
        v.innerHTML = '<div class="mu-en" style="opacity:.6">' + icon("music.note", RW.n(96)) + '</div><div class="mu-eh" style="font-size:' + px(40) + ';margin-top:' + px(20) + window.RW.tr('">Nothing Playing</div>') +
          '<div style="font-size:' + px(26) + ';margin-top:' + px(14) + window.RW.tr(';opacity:.7">No speakers in Home Assistant</div>');
        return v;
      }
      v.innerHTML = '<div class="mu-en" style="opacity:.6">' + icon("music.note", RW.n(96)) + '</div><div class="mu-eh" style="font-size:' + px(40) + ';margin-top:' + px(20) + window.RW.tr('">Nothing Playing</div>') +
        '<div class="mu-pill" id="mu-search-pill" style="margin-top:' + px(20) + ";height:" + px(76) + ";padding:0 " + px(34) + ";font-size:" + px(28) + ";border-radius:" + px(38) + ";background:" + TINT_PILL + '">' + icon("magnifyingglass", RW.n(30)) + '<span style="margin-left:' + px(12) + window.RW.tr('">Search ') + esc(src) + "</span></div>";
      tap(v.querySelector(".mu-pill"), function () { go("search"); });
      return v;
    }
    /* ----- the art, full screen: a centered square that grew out of the Now Playing art, with its own light controls ----- */
    function full(n) {
      var W = RW.W, H = RW.H, u = u0();
      var S = Math.min(W * 0.92, H * 0.6), ax = (W - S) / 2, ay = (H - S) / 2 - H * 0.05;
      var v = RW.el("div", "mu-view mu-full");
      var art = RW.el("div", "mu-fart"); RW.box(art, ax, ay, S, S); art.style.borderRadius = px(0.04 * S);
      art.appendChild(artEl(n)); v.appendChild(art);
      st.fullRect = { x: ax, y: ay, w: S, h: S };
      v.appendChild(RW.el("div", "mu-fshade"));
      var t = RW.el("div", "mu-ftext");
      t.innerHTML = '<div class="ell" style="font-size:' + px(46) + ';font-weight:700">' + esc(n.title) + '</div><div class="ell" style="font-size:' + px(30) + ';font-weight:400;opacity:.8;margin-top:' + px(4) + '">' + esc(n.artist) + "</div>";
      t.style.left = px(50); t.style.right = px(50); t.style.bottom = px(150); v.appendChild(t);
      // light controls over the shade: the same scrubber, then prev / play / next
      var f = st.f = {};
      var rowL = 50, rowW = W - 100;
      var sc = RW.el("div", "mu-scrub" + (n.can.seek ? "" : " off")), trk = RW.el("div", "mu-track"), fill = RW.el("div", "mu-fill");
      RW.box(sc, rowL, H - 104, rowW, 32); trk.style.top = px(16 - 3.5 * u); trk.style.height = px(7 * u);
      trk.appendChild(fill); sc.appendChild(trk); sc.classList.add("mu-fscrub"); v.appendChild(sc);
      f.scrub = sc; f.fill = fill; f.rowL = rowL; f.rowW = rowW;
      var row = RW.el("div", "mu-fctl");
      f.prev = ctl("backward.fill", 36 * u, 1.5, 1, W / 2 - 96 * u, H - 34, n.can.previous, function () { M.previous(); }, "mu-fprev");
      f.play = ctl(n.isPlaying ? "pause.fill" : "play.fill", 48 * u, 1.09, 1, W / 2, H - 34, n.can.playPause, function () { M.playPause(); }, "mu-fplay");
      f.next = ctl("forward.fill", 36 * u, 1.5, 1, W / 2 + 96 * u, H - 34, n.can.next, function () { M.next(); }, "mu-fnext");
      row.appendChild(f.prev); row.appendChild(f.play); row.appendChild(f.next); v.appendChild(row);
      tap(v, function () { go("player"); });
      return v;
    }
    /** The art-to-art zoom between Now Playing and the full-screen view (Apple's expanding artwork). */
    function zoomArt(el, from, to) {
      if (!from || !to || !el) return;
      var s = from.w / to.w;
      el.style.webkitTransition = el.style.transition = "none";
      el.style.webkitTransformOrigin = el.style.transformOrigin = "0 0";
      el.style.webkitTransform = el.style.transform = "translate3d(" + RW.n(from.x - to.x * s).toFixed(2) + "px," + RW.n(from.y - to.y * s).toFixed(2) + "px,0) scale(" + s.toFixed(4) + ")";
      void el.offsetWidth;
      el.style.webkitTransition = "-webkit-transform .42s cubic-bezier(.32,.72,0,1)";
      el.style.transition = "transform .42s cubic-bezier(.32,.72,0,1)";
      el.style.webkitTransform = el.style.transform = "";
    }

    /* ----- the browser (MusicBrowser): search, Recently Played and Playlists from Music Assistant ----- */
    function browser() {
      var W = RW.W, H = RW.H, mg = 48, top0 = 40, v = RW.el("div", "mu-view mu-br");
      // an empty search shows what was played recently, as Apple Music's search page does
      var b = st.br = { q: "", tab: "search", items: [], list: [], loading: false, token: 0, tabs: [] };
      var fh = 67, fw = W - 2 * mg - BUTTON - 12;
      var form = RW.el("form", "mu-field"); form.setAttribute("action", "#");
      form.innerHTML = '<span class="mu-fg">' + icon("magnifyingglass", RW.n(26)) + '</span><input type="search" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"><span class="mu-clear">' + icon("xmark.circle.fill", RW.n(26)) + "</span>";
      RW.box(form, mg, top0 + (BUTTON - fh) / 2, fw, fh); form.style.borderRadius = px(fh / 2); form.style.padding = "0 " + px(18);
      var input = form.querySelector("input"), clear = form.querySelector(".mu-clear");
      input.style.fontSize = px(26); input.style.marginLeft = px(10); clear.style.marginLeft = px(10);
      v.appendChild(form);
      var x = glass("xmark", BUTTON, BUTTON * 0.42, true, function () { go("player"); }, "mu-brx"); RW.box(x, W - mg - BUTTON, top0); v.appendChild(x);
      var segTop = top0 + BUTTON + 16;
      var seg = RW.el("div", "mu-seg"); seg.style.fontSize = px(20); seg.style.padding = px(4); seg.style.borderRadius = px(25); v.appendChild(seg);
      var src = RW.el("div", "mu-src"); src.style.fontSize = px(20); src.style.lineHeight = px(50); v.appendChild(src);
      var note = RW.el("div", "mu-bnote ell"); note.style.fontSize = px(20); v.appendChild(note);
      var head = RW.el("div", "mu-bhead", window.RW.tr("RECENTLY PLAYED")); head.style.fontSize = px(18); v.appendChild(head);
      var list = RW.el("div", "mu-list st-scroll"); v.appendChild(list);
      var TITLES = { search: window.RW.tr("Search"), recent: window.RW.tr("Recently Played"), playlists: window.RW.tr("Playlists") };
      /** Home Assistant without Music Assistant has no library: Search and Playlists only (MusicBrowser.tabs). */
      function tabs() { return M.hasMA() ? ["search", "recent", "playlists"] : ["search", "playlists"]; }
      function drawTabs() {
        var t = tabs(); if (t.indexOf(b.tab) < 0) b.tab = "search";
        if (t.join() !== b.tabs.join()) {
          b.tabs = t;
          seg.innerHTML = t.map(function (k) { return '<span data-tab="' + k + '" style="height:' + px(42) + ";line-height:" + px(42) + ";border-radius:" + px(21) + '">' + TITLES[k] + "</span>"; }).join("");
          RW.box(seg, mg, segTop, t.length * 200, 50);
          var sl = mg + t.length * 200 + 16; RW.box(src, sl, segTop, W - mg - sl, 50); b.srcW = W - mg - sl;   // the source line takes what the tabs leave (upright it truncates)
        }
        var sp = seg.querySelectorAll("span"); for (var i = 0; i < sp.length; i++) RW.toggleClass(sp[i], "on", sp[i].getAttribute("data-tab") === b.tab);
      }
      function noteText() { return M.hasMA() ? "" : window.RW.tr("Search, Recently Played and Playlists come from Music Assistant in Home Assistant."); }
      /** What the list shows: search results while there is a query, else the tab's list (Recently Played under an empty search). */
      function shown() { return b.tab === "search" && b.q ? b.items : b.list; }
      function layout() {
        drawTabs();
        var t = noteText(), y = segTop + 50 + 16;
        note.textContent = t; note.style.display = t ? "" : "none";
        if (t) { RW.box(note, mg, y, W - 2 * mg, 26); y += 26 + 12; }
        var withHead = b.tab === "search" && !b.q && b.list.length > 0 && !b.loading;
        head.style.display = withHead ? "" : "none";
        if (withHead) { RW.box(head, mg, y, W - 2 * mg, 22); y += 22 + 16; }
        RW.box(list, mg, y, W - 2 * mg, H - y);
        // where results play: Music Assistant's player (RW.Music.play uses it even while another speaker is current)
        var n = st.n, ma = M.maPlayer ? M.maPlayer() : null;
        src.innerHTML = '<span class="mu-srct" style="max-width:' + px(Math.max(40, (b.srcW || 600) - 26)) + '">' + esc((ma ? ["Music Assistant", ma.name] : [n.sourceDetail || "Home Assistant", n.speaker ? n.speaker.name : ""]).filter(function (s) { return !!s; }).join(" · ")) + '</span><span class="mu-srcg" style="margin-left:' + px(6) + '">' + icon("chevron.up.chevron.down", RW.n(16)) + "</span>";
        input.placeholder = M.hasMA() ? window.RW.tr("Search Music Assistant") : window.RW.tr("Search");
      }
      function sub(it) {
        var s = it.subtitle || "";
        if (it.kind !== "track" && s.toLowerCase() === String(it.kind || "").toLowerCase()) s = s.charAt(0).toUpperCase() + s.slice(1);
        return it.kind === "track" ? window.RW.tr("Song · ") + s : s;
      }
      /** Music Assistant's picture for a row (a proxied Home Assistant path, or its own address); the glyph shows until it loads. */
      function pic(it) {
        var u = typeof it.image === "string" ? it.image : null; if (!u) return "";
        if (u.charAt(0) === "/") u = RW.haImage(u);
        return '<span class="mu-rimg" style="background-image:url(&quot;' + esc(u.replace(/["\\()]/g, "")) + '&quot;)"></span>';
      }
      function emptyLine() {
        if (b.tab === "search") return b.q ? window.RW.tr("No Results") : window.RW.tr("Search for a song, artist or playlist.");
        if (!M.hasMA()) return window.RW.tr("No Playlists");
        return b.tab === "recent" ? window.RW.tr("Nothing Played Recently") : window.RW.tr("No Playlists");
      }
      function render() {
        layout();
        var rows = shown();
        if (b.loading) { list.innerHTML = '<div class="mu-bempty" style="padding-top:' + px(80) + '"><div class="mu-spin" style="width:' + px(40) + ";height:" + px(40) + '"></div></div>'; return; }
        if (rows.length) {
          list.innerHTML = rows.map(function (it, i) {
            return '<div class="mu-row" data-row="' + i + '" style="padding:' + px(8) + ' 0"><div class="mu-rart" style="width:' + px(72) + ";height:" + px(72) + ";border-radius:" + px(12) + '">' + icon(it.kind === "playlist" ? "music.note.list" : "music.note", RW.n(30)) + pic(it) + "</div>" +
              '<div class="mu-rt" style="margin-left:' + px(16) + '"><div class="ell" style="font-size:' + px(25) + ';font-weight:500">' + esc(it.title) + '</div><div class="ell mu-rs" style="font-size:' + px(20) + ";margin-top:" + px(2) + '">' + esc(sub(it)) + "</div></div>" +
              '<span class="mu-rp" style="margin-left:' + px(8) + ";color:" + PINK + '">' + icon("play.circle.fill", RW.n(34)) + '</span></div><div class="mu-div" style="margin-left:' + px(88) + '"></div>';
          }).join("");
          return;
        }
        list.innerHTML = '<div class="mu-bempty" style="padding-top:' + px(80) + '"><div style="color:rgb(191,191,191)">' + icon(b.tab === "search" ? "magnifyingglass" : "music.note.list", RW.n(56)) + '</div><div style="font-size:' + px(24) + ";font-weight:600;color:rgb(128,128,128);margin-top:" + px(12) + '">' + esc(emptyLine()) + "</div></div>";
      }
      function finish(tok) { return [function (items) { if (tok !== b.token || layer.closing) return; b.loading = false; if (b.tab === "search" && b.q) b.items = items || []; else b.list = items || []; render(); },
        function () { if (tok !== b.token || layer.closing) return; b.loading = false; render(); }]; }
      function run(q) {
        q = String(q || "").replace(/^\s+|\s+$/g, ""); b.q = q; b.tab = "search";
        if (!q) { load(); return; }
        var tok = ++b.token, f = finish(tok); b.loading = true; render();
        M.search(q).then(f[0], f[1]);
      }
      /** The tab's own list: Recently Played (also under an empty search), or the library's playlists and albums. */
      function load() {
        var tok = ++b.token, f = finish(tok);
        if (b.tab === "search" && b.q) { run(b.q); return; }
        b.list = []; b.loading = true; render();
        var p = b.tab === "playlists" ? M.playlists().then(function (l) { var pl = (l || []).filter(function (i) { return i.kind === "playlist" || i.kind === "album"; }); return pl.length ? pl : l; }) : M.recent();
        p.then(f[0], f[1]);
      }
      b.run = function (q) { input.value = q; RW.toggleClass(form, "has", !!q); run(q); };
      b.tabTo = function (t) { b.tab = t; load(); };
      b.refresh = function (reload) { var t = b.tabs.join(); layout(); if (reload || b.tabs.join() !== t) load(); };
      form.addEventListener("submit", function (e) { e.preventDefault(); try { input.blur(); } catch (er) {} run(input.value); });
      input.addEventListener("input", function () { RW.toggleClass(form, "has", !!input.value); if (!input.value) { b.q = ""; b.items = []; b.tab = "search"; load(); } });
      tap(clear, function () { input.value = ""; RW.toggleClass(form, "has", false); b.q = ""; b.items = []; b.tab = "search"; load(); });
      tap(seg, function (e) { var t = closest(e.target, "[data-tab]"); if (!t) return; var k = t.getAttribute("data-tab"); if (k === b.tab && !(k === "search" && b.q)) return; if (k !== "search") { b.q = ""; input.value = ""; RW.toggleClass(form, "has", false); } b.tabTo(k); });
      tap(list, function (e) { var r = closest(e.target, "[data-row]"); if (!r) return; var it = shown()[+r.getAttribute("data-row")]; if (!it) return; M.play(it); go("player"); });
      // where results come from and play: "Music Assistant · Kitchen", the source (one on the web) and the speakers
      tap(src, function () {
        var r = rectOf(src.querySelector(".mu-srcg") || src), pref = M.prefs.source;
        var items = [{ label: RW.tr("Home Assistant"), checked: pref === "homeAssistant", act: function () { M.setSource("homeAssistant"); refresh("music"); } },
          { label: window.RW.tr("Automatic"), checked: !pref, act: function () { M.setSource(null); refresh("music"); } }, { sep: true }].concat(speakerItems(function () { refresh("music"); }));
        popMenu(st, items, { header: speakerHeader(), x: r.x + r.w, right: true, y: r.y + r.h + 8, width: 300, light: true });
      });
      load();
      return v;
    }

    /* ----- wiring ----- */
    st.n = M.now(); st.key = trackKey(st.n); back.set(toneNow(st.n));
    var initialKey=st.key; tone(st.n, function (c) { if (!layer.closing && st.key===initialKey) back.set(c); });
    go("player", true);
    st.timer = setInterval(function () { if ((st.view === "player" || st.view === "full") && st.drag == null && st.n.isPlaying) paint(); }, 1000);
    layer.update = function (what) { if (layer.closing) return; if (what === "all" || what === "music" || (what && what.id && what.id.indexOf("media_player.") === 0)) refresh(what); };
    layer.down = function (p, target) {
      if ((st.view === "player" || st.view === "full") && closest(target, ".mu-scrub")) return scrub(p);
      if (st.view === "player" && closest(target, ".mu-vol")) return volDrag(p);
      if (st.view !== "search" && (p.y > RW.H - 70 || p.x < 36)) {
        var s0 = p;
        return { claimed: false, move: function (q) { if (q.y - s0.y < -90 || q.x - s0.x > 140) { this.claimed = true; layer.close(); } }, up: noop, cancel: noop };
      }
      return null;
    };
    layer.willClose = function () { clearInterval(st.timer); st.timer = null; closeMenu(st); if (live === st) live = null; };
    return st;
  }

  /* ================= Lyrics (LyricsView) ================= */
  var lyricsLive = null;
  function openLyrics(from) {
    if (lyricsLive) return lyricsLive.layer;
    var layer = App.morph(from, plate(), false, function (inner, l) { l.name = "lyrics"; lyricsLive = lyricsPage(inner, l); });
    layer.open(function () { if (lyricsLive && lyricsLive.layer === layer) lyricsLive.opened(); });
    return layer;
  }
  /** The sample home's lyrics (Home Assistant has no lyrics source): lines written for HomeMode, never a real song's. The sample
      song has its own; any other song played in the sample home gets the house song. A real home says "Lyrics Unavailable". */
  var SAMPLE = [window.RW.tr("Morning light on the kitchen floor"), window.RW.tr("Steam from a cup by the open door"), window.RW.tr("Every room hums a quiet tune"), window.RW.tr("Shades roll up to meet the noon"),
    window.RW.tr("Lamps glow warm when the day is through"), window.RW.tr("The house keeps a little song for you"), window.RW.tr("Hold the evening, let it stay"), window.RW.tr("Turn the lights down, end the day")];
  var SAMPLE_LYRICS = {
    "Slow Tide Over Linden Bay": [window.RW.tr("Grey water folding round the pier"), window.RW.tr("Gulls drift low as the boats come near"), window.RW.tr("Coil the rope and let it run"), window.RW.tr("Slow tide sleeping in the sun"),
      window.RW.tr("Lights come on along the bay"), window.RW.tr("Every window hums the day away"), window.RW.tr("Shells and pebbles in a paper cup"), window.RW.tr("Wait for the water to lift us up")]
  };
  function lyricsFor(n) {
    if (!hasTrack(n)) return null;
    if (fake()) { var L = SAMPLE_LYRICS[n.title] || SAMPLE, d = Math.max(60, n.duration || 240), step = d / (L.length + 1); return L.map(function (t, i) { return { time: step * (i + 0.5), text: t }; }); }
    return typeof M.lyrics === "function" ? M.lyrics(n) : null;   // a source, should RW.Music ever gain one: [{ time, text }]
  }
  function lyricsPage(inner, layer) {
    var st = { layer: layer, n: M.now(), key: null, lines: null, idx: -2, timer: null, opened: false };
    inner.classList.add("mu-page");
    var back = backdrop(inner), soft = RW.el("div", "mu-lsoft"), body = RW.el("div", "mu-lbody");
    inner.appendChild(soft); inner.appendChild(body);
    var tb = RW.topBar(null, false, function () { toMusic(); }); inner.appendChild(tb);
    /** The art, blurred 110 pt, as a soft colour field (built after the card has grown; not on flat-glass iPads). */
    function fillSoft(n) {
      soft.innerHTML = ""; soft.classList.remove("on");
      if (!hasTrack(n) || document.documentElement.classList.contains("flat")) return;
      var a = artEl(n); a.style.webkitFilter = a.style.filter = "blur(" + RW.n(110).toFixed(0) + "px) saturate(1.3)";
      soft.appendChild(a); soft.appendChild(RW.el("div", "mu-ldim"));
      void soft.offsetWidth; soft.classList.add("on");
    }
    function draw() {
      var n = st.n = M.now(), k = [n.title, n.artist, n.artwork].join("|");
      if (k === st.key) { tick(); return; }
      st.key = k; st.idx = -2;
      tone(n, function (c) { if (!layer.closing && st.key===k) back.set(c); });
      if (st.opened) fillSoft(n);
      st.lines = lyricsFor(n);
      if (!st.lines || !st.lines.length) {
        body.innerHTML = '<div class="mu-lnone"><div style="font-size:' + px(36) + '">' + (hasTrack(n) ? window.RW.tr("Lyrics Unavailable") : window.RW.tr("Nothing Playing")) + "</div>" +
          (hasTrack(n) ? '<div class="mu-lwhy" style="font-size:' + px(22) + ";margin-top:" + px(14) + window.RW.tr('">Home Assistant doesn’t provide lyrics for this song.</div>') : "") + "</div>";
        st.list = null; return;
      }
      var sc = RW.el("div", "mu-lscroll"), list = RW.el("div", "mu-llist");
      // flat glass has no fade mask: the lines scroll below the top bar instead of under its X and clock
      if (document.documentElement.classList.contains("flat")) { var tbH = bar().inset + bar().button + 12; sc.style.top = px(tbH); sc.style.height = px(RW.H - tbH); }
      list.style.padding = "0 " + px(48);
      list.innerHTML = st.lines.map(function (l, i) {
        return '<div class="mu-ll" data-line="' + i + '" style="font-size:' + px(80) + ";margin-bottom:" + px(34) + '">' + l.text.split(" ").map(function (w) { return "<i>" + esc(w) + "</i>"; }).join(" ") + "</div>";
      }).join("");
      sc.appendChild(list); body.innerHTML = ""; body.appendChild(sc); st.list = list;
      tap(list, function (e) { var el = closest(e.target, "[data-line]"); if (el) M.seek(st.lines[+el.getAttribute("data-line")].time); });
      tick();
    }
    /** The current line (the last one started 0.3 s ago or earlier) lights word by word across its length; the others dim and
        blur with their distance from it; the list slides to keep it in the middle. Once a second. */
    function tick() {
      var L = st.lines, list = st.list; if (!L || !list) return;
      var n = st.n, pos = M.position(n), idx = 0, i;
      for (i = 0; i < L.length; i++) if (L[i].time <= pos + 0.3) idx = i;
      var els = list.children, flat = document.documentElement.classList.contains("flat");
      for (i = 0; i < els.length; i++) {
        var dist = Math.abs(i - idx), e = els[i];
        RW.toggleClass(e, "cur", i === idx);
        e.style.webkitFilter = e.style.filter = i === idx || flat ? "" : "blur(" + RW.n(Math.min(4, dist * 0.9)).toFixed(1) + "px)";
      }
      var cur = els[idx], words = cur.children, next = idx + 1 < L.length ? L[idx + 1].time : L[idx].time + 5;
      var p = RW.clamp((pos - L[idx].time) / Math.max(0.5, next - L[idx].time), 0, 1), total = 0, acc = 0;
      for (i = 0; i < words.length; i++) total += words[i].textContent.length + 1;
      for (i = 0; i < words.length; i++) {
        var s = acc / total; acc += words[i].textContent.length + 1; var en = acc / total;
        var q = RW.clamp((p - s) / Math.max(0.001, en - s), 0, 1);
        words[i].style.opacity = (0.38 + 0.62 * q).toFixed(2);
      }
      if (idx !== st.idx && list.offsetHeight) {   // measured once the card is in the page
        st.idx = idx;
        var off = (list.parentNode.offsetHeight || RW.vh) / 2 - (cur.offsetTop + cur.offsetHeight / 2);
        list.style.webkitTransform = list.style.transform = "translate3d(0," + off.toFixed(1) + "px,0)";
      }
    }
    /** X: back to Now Playing (AppTopBar's action opens .music): the page under it, or Now Playing growing out of the X. */
    function toMusic() {
      if (live) { layer.close(); return; }
      var x = tb.querySelector(".gcircle");
      openMusic(x ? rectOf(x) : null, function () {
        if (layer.closing) return; layer.closing = true;
        if (layer.willClose) layer.willClose();
        App.pop(layer); if (layer.didClose) layer.didClose();
      });
    }
    draw();
    setTimeout(function () { if (!layer.closing) tick(); }, 0);
    st.timer = setInterval(function () { if (st.lines && st.n.isPlaying) tick(); }, 1000);
    layer.update = function (what) { if (layer.closing) return; if (what === "all" || what === "music" || (what && what.id && what.id.indexOf("media_player.") === 0)) draw(); };
    layer.down = function (p) {
      if (p.y > RW.H - 70 || p.x < 36) { var s0 = p; return { claimed: false, move: function (q) { if (q.y - s0.y < -90 || q.x - s0.x > 140) { this.claimed = true; toMusic(); } }, up: noop, cancel: noop }; }
      return null;
    };
    layer.willClose = function () { clearInterval(st.timer); st.timer = null; if (lyricsLive === api) lyricsLive = null; };
    var api = { layer: layer, state: st, toMusic: toMusic, opened: function () { st.opened = true; fillSoft(st.n); tick(); } };
    return api;
  }

  /* ================= MiniPlayer ================= */
  /** The small player (MiniPlayer, the assistant's music card): art, title, artist, play/pause and next; a tap opens Music.
      RW.MusicApp.mini(el) draws it into a sized box. */
  function mini(el) {
    var n = M.now(), has = hasTrack(n);
    el.className += " mu-mini"; el.innerHTML = ""; el.style.padding = px(22);
    var a = RW.el("div", "mu-miart"); a.style.width = a.style.height = px(232); a.style.borderRadius = px(30);
    if (has) a.appendChild(artEl(n)); else a.innerHTML = '<span class="mu-minote">' + icon("music.note", RW.n(56)) + "</span>";
    var t = RW.el("div", "mu-mitx"); t.style.marginLeft = px(22);
    t.innerHTML = '<div class="mu-mit" style="font-size:' + px(40) + '">' + esc(has ? n.title : window.RW.tr("Not Playing")) + '</div><div class="ell" style="font-size:' + px(26) + ';opacity:.75;margin-top:' + px(4) + '">' + esc(n.artist) + '</div><div class="mu-mib" style="margin-top:' + px(12) + ";height:" + px(BUTTON) + '"></div>';
    el.appendChild(a); el.appendChild(t);
    var row = t.querySelector(".mu-mib");
    var pp = glass(n.isPlaying ? "pause.fill" : "play.fill", BUTTON, BUTTON * 0.42, false, function () { M.playPause(); }); pp.style.position = "relative"; pp.style.opacity = n.can.playPause ? 1 : 0.3;
    var nx = glass("forward.fill", BUTTON, BUTTON * 0.42, false, function () { M.next(); }); nx.style.position = "relative"; nx.style.marginLeft = px(14); nx.style.opacity = n.can.next ? 1 : 0.3;
    row.appendChild(pp); row.appendChild(nx);
    el.onclick = function () { openMusic(rectOf(el)); };
    return el;
  }

  /* ================= registration and flags ================= */
  RW.registerApp("music", { title: RW.tr("Music"), open: function (r) { openMusic(r); } });
  // Lyrics is dropped (the owner, 2026-11-06): no app, no menu entry; the page stays only behind ?musicapp=lyrics for development
  RW.MusicApp = {
    open: openMusic, openLyrics: openLyrics, mini: mini,
    /** Music with its speaker menu open (Control Center's AirPlay button). */
    chooseSpeaker: function (from) { openMusic(from || null, function () { setTimeout(function () { if (live && live.speakerMenu) live.speakerMenu(); }, 350); }); },
    page: function () { return live; }, lyrics: function () { return lyricsLive; },
    /** For tests: is a page open, and is its once-a-second timer running. */
    state: function () { return { music: !!live, musicTimer: !!(live && live.timer), lyrics: !!lyricsLive, lyricsTimer: !!(lyricsLive && lyricsLive.state.timer), view: live ? live.view : null }; }
  };
  RW.harnessHooks = RW.harnessHooks || [];
  RW.harnessHooks.push({ when: function (p) { return !!p.musicapp; }, run: function (p) {
    var v = p.musicapp;
    if (p.speaker) M.setSpeaker(p.speaker);
    if (v === "lyrics" || v === "lyricsdemo") { openLyrics(null); return; }
    openMusic(null, function () {
      if (!live) return;
      if (v === "search") { live.go("search"); if (p.q && live.br) live.br.run(p.q); }
      if (v === "full") live.go("full");
      if (v === "speaker") live.speakerMenu();
      if (v === "more") live.moreMenu();
    });
  } });
})();
