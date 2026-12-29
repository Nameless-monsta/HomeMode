/* HomeMode Safari — the iPhone interface: one floating bar at the bottom with back and forward, an address field
   that shows the page's name (aA at its left, reload or stop at its right), and a tabs button; a start page with
   favourites, recent sites, saved recipes and a recipe import; a tab overview; web pages shown full-bleed behind
   the bar. Pages load in a restricted frame (scripts, forms and pop-ups allowed, never top navigation); a site that
   refuses to be framed gets an honest card that opens it in the system browser. Nothing here bypasses a site's
   security. The recipe reader and Start Cooking come from app-media.js (RW.Media.safariKit). Plain ES5. */
(function () {
  "use strict";
  var RW = window.RW, App = RW.App, M = RW.Media;
  var px = RW.px, esc = RW.esc, icon = RW.icon, tr = RW.tr;
  var S = RW.Safari = { tabs: [], active: null, maxTabs: 8, seq: 0 };
  function reduced() { return document.documentElement.classList.contains("reduce"); }
  function dark() { return document.documentElement.classList.contains("hv-dark"); }
  function hostOf(u) { var m = /^[a-z]+:\/\/([^\/?#]+)/i.exec(u || ""); return m ? m[1].replace(/^www\./, "") : ""; }
  function isUrl(t) { return /\./.test(t) && !/\s/.test(t); }
  function normalise(t) { t = (t || "").replace(/^\s+|\s+$/g, ""); if (!t) return ""; if (/^[a-z]+:\/\//i.test(t)) return t; if (isUrl(t)) return "https://" + t; return "https://duckduckgo.com/?q=" + encodeURIComponent(t); }
  function labelOf(u) { var h = hostOf(u); return h || (u || "").replace(/^[a-z]+:\/\//i, "").split("/")[0]; }
  function favs() { return (RW.load("safari.favorites", []) || []).filter(function(x){return x.url !== (M.safariKit || {}).DEMO_URL;}); }
  function hist() { return (RW.load("safari.history", []) || []).filter(function(x){return x.url !== (M.safariKit || {}).DEMO_URL;}); }
  function remember(url, label) {
    if (!url || url === "start" || /duckduckgo\.com/.test(url)) return;
    var h = hist().filter(function (x) { return x.url !== url; });
    h.unshift({ url: url, label: label || labelOf(url) });
    RW.save("safari.history", h.slice(0, 24));
  }
  /** The one probe the add-on makes for the browser: can this address be shown in a frame? */
  function frameCheck(url, done) {
    RW.xhr("GET", "/api/frame-check?url=" + encodeURIComponent(url), null, 9000, function (status, r) {
      if (status !== 200 || !r || r.ok !== true) { done(null); return; }   // unknown: the frame is tried anyway
      done(!!r.framable);
    });
  }

  /* ---------- tabs ---------- */
  function Tab(url, title) { return { id: ++S.seq, url: url || null, title: title || "", back: [], fwd: [], recipe: null, mode: url ? "web" : "start" }; }
  function restore() {
    var saved = RW.load("safari.tabs", null);
    if (saved && Array.isArray(saved.tabs) && saved.tabs.length) {
      saved.tabs.slice(0, S.maxTabs).forEach(function (t) { S.tabs.push(t.url === (M.safariKit || {}).DEMO_URL ? new Tab(null) : new Tab(t.url, t.title)); });
      S.active = S.tabs[Math.max(0, Math.min(S.tabs.length - 1, +(saved.active || 0)))];
    }
    if (!S.active) { S.active = new Tab(null); S.tabs = [S.active]; }
  }
  function persist() { try { RW.save("safari.tabs", { tabs: S.tabs.map(function (t) { return { url: t.url, title: t.title }; }), active: Math.max(0, S.tabs.indexOf(S.active)) }); } catch (e) {} }
  S.newTab = function (url) { if (S.tabs.length >= S.maxTabs) S.tabs.shift(); var t = new Tab(url); S.tabs.push(t); S.active = t; persist(); return t; };
  S.closeTab = function (tab) {
    var i = S.tabs.indexOf(tab); if (i < 0) return;
    S.tabs.splice(i, 1);
    if (!S.tabs.length) S.tabs.push(new Tab(null));
    if (S.active === tab) S.active = S.tabs[Math.min(i, S.tabs.length - 1)];
    persist();
  };

  /* ---------- the page ---------- */
  function safariPage(inner, layer) {
    var K = M.safariKit || {}, m = Math.min(RW.W, RW.H);
    inner.classList.add("sf-root");
    if (!S.tabs.length) restore();
    var root = RW.el("div", "sf" + (dark() ? " dark" : "")), views = RW.el("div", "sf-views"), bar = RW.el("div", "sf-bar"), overview = RW.el("div", "sf-overview"), sheet = RW.el("div", "sf-sheet"), menuBack = RW.el("div", "sf-menu-back");
    root.appendChild(views); root.appendChild(menuBack); root.appendChild(sheet); root.appendChild(overview); root.appendChild(bar);
    inner.appendChild(root);
    var st = { editing: false, loading: false, checked: null, probe: null, cook: null, view: null, frame: null, loadT: 0, overview: false };

    /* the bar */
    bar.innerHTML =
      '<div class="sf-bar-row">' +
        '<div class="sf-nav"><button type="button" class="sf-btn sf-back" aria-label="' + esc(tr("Back")) + '">' + icon("chevron.left", Math.round(m * .028)) + '</button>' +
        '<button type="button" class="sf-btn sf-fwd" aria-label="' + esc(tr("Forward")) + '">' + icon("chevron.right", Math.round(m * .028)) + '</button></div>' +
        '<form class="sf-field" autocomplete="off">' +
          '<button type="button" class="sf-aa" aria-label="' + esc(tr("Page options")) + '" aria-expanded="false">aA</button>' +
          '<input type="text" class="sf-input" placeholder="' + esc(tr("Search or enter website")) + '" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" aria-label="' + esc(tr("Search or enter website")) + '">' +
          '<button type="button" class="sf-reload" aria-label="' + esc(tr("Reload")) + '">' + icon("arrow.clockwise", Math.round(m * .024)) + '</button>' +
        '</form>' +
        '<button type="button" class="sf-btn sf-tabs" aria-label="' + esc(tr("Tabs")) + '">' + icon("square.on.square", Math.round(m * .03)) + '<span class="sf-count">' + S.tabs.length + '</span></button>' +
        '<button type="button" class="sf-cancel">' + esc(tr("Cancel")) + '</button>' +
      '</div>' +
      '<div class="sf-suggest"></div>';
    var field = bar.querySelector(".sf-field"), input = bar.querySelector(".sf-input"), aa = bar.querySelector(".sf-aa"), reload = bar.querySelector(".sf-reload"), tabsBtn = bar.querySelector(".sf-tabs"), cancel = bar.querySelector(".sf-cancel"), back = bar.querySelector(".sf-back"), fwd = bar.querySelector(".sf-fwd"), suggest = bar.querySelector(".sf-suggest");

    function syncBar() {
      var t = S.active, hasUrl = !!t.url, fav = hasUrl ? icon("lock.fill", Math.round(m * .016)) : "";
      input.value = st.editing ? (st.draft || "") : (hasUrl ? (t.title && !st.loading ? t.title : labelOf(t.url)) : "");
      input.placeholder = tr("Search or enter website");
      field.classList.toggle("has-url", hasUrl); field.classList.toggle("empty", !hasUrl && !st.editing);
      field.classList.toggle("lock", hasUrl && !st.editing);
      var lock = field.querySelector(".sf-lock"); if (lock) lock.parentNode.removeChild(lock);
      if (hasUrl && !st.editing) { var l = RW.el("span", "sf-lock"); l.innerHTML = icon("lock.fill", Math.round(m * .016)); field.insertBefore(l, input); }
      reload.innerHTML = icon(st.loading ? "xmark" : "arrow.clockwise", Math.round(m * .024));
      reload.setAttribute("aria-label", st.loading ? tr("Stop") : tr("Reload"));
      reload.classList.toggle("busy", st.loading);
      back.disabled = !t.back.length; fwd.disabled = !t.fwd.length;
      bar.classList.toggle("has-history", !!(t.back.length || t.fwd.length));
      tabsBtn.querySelector(".sf-count").textContent = String(S.tabs.length);
      bar.classList.toggle("editing", st.editing);
    }
    function setEditing(on) {
      st.editing = on; st.draft = on ? (S.active.url || input.value || "") : "";
      bar.classList.toggle("editing", on);
      if (on) { input.value = st.draft; renderSuggest(""); setTimeout(function () { try { input.focus(); input.select(); } catch (e) {} }, 30); }
      else { suggest.innerHTML = ""; try { input.blur(); } catch (e) {} }
      syncBar();
    }
    function renderSuggest(q) {
      q = (q || "").toLowerCase();
      var out = [], seen = {};
      favs().concat(hist()).forEach(function (s) { if (out.length < 6 && (s.label || "").toLowerCase().indexOf(q) >= 0 && !seen[s.url]) { seen[s.url] = true; out.push(s); } });
      suggest.innerHTML = out.map(function (s) { return '<button type="button" class="sf-sug" data-url="' + esc(s.url) + '">' + tileArt(s.label || labelOf(s.url), m * .05) + '<span>' + esc(s.label || labelOf(s.url)) + '</span><small>' + esc(hostOf(s.url)) + '</small></button>'; }).join("");
    }
    input.addEventListener("focus", function () { if (!st.editing) setEditing(true); });
    input.addEventListener("input", function () { st.draft = input.value; renderSuggest(st.draft); });
    field.addEventListener("submit", function (e) {
      e.preventDefault();
      var u = normalise(st.draft);
      if (!u) return;
      setEditing(false);
      navigate(u, true);
    });
    cancel.addEventListener("click", function () { setEditing(false); });
    suggest.addEventListener("click", function (e) { var b = e.target.closest("[data-url]"); if (!b) return; e.preventDefault(); setEditing(false); navigate(b.getAttribute("data-url"), true); });
    reload.addEventListener("click", function () { if (st.loading) stopLoad(); else reload(); });
    back.addEventListener("click", function () { go(-1); });
    fwd.addEventListener("click", function () { go(1); });
    tabsBtn.addEventListener("click", function () { toggleOverview(true); });

    /* tile art for a site: a rounded square with its letter on a calm gradient */
    function tileArt(label, size) {
      var hue = 0, i; for (i = 0; i < label.length; i++) hue = (hue * 31 + label.charCodeAt(i)) % 360;
      return '<span class="sf-tile" style="width:' + px(size) + ';height:' + px(size) + ';border-radius:' + px(size * .24) + ';background:linear-gradient(160deg,hsl(' + hue + ',52%,58%),hsl(' + ((hue + 40) % 360) + ',58%,38%))"><span style="font-size:' + px(size * .42) + '">' + esc((label || "?").charAt(0).toUpperCase()) + '</span></span>';
    }

    /* ---------- navigation of the active tab ---------- */
    function navigate(url, push) {
      var t = S.active;
      if (push !== false && t.url) { t.back.push(t.url); t.fwd = []; }
      show(url);
    }
    function go(dir) {
      var t = S.active, from = dir < 0 ? t.back : t.fwd, to = dir < 0 ? t.fwd : t.back;
      if (!from.length) return;
      var u = from.pop(); to.push(t.url);
      show(u);
    }
    function show(url) {
      var t = S.active;
      t.url = url; t.title = ""; t.recipe = null; t.mode = url ? "web" : "start";
      st.checked = null; st.probe = null;
      persist();
      draw();
    }
    function reload() { var t = S.active; if (!t.url) { draw(); return; } st.checked = null; st.probe = null; draw(); }
    function stopLoad() { st.loading = false; if (st.frame) { try { st.frame.src = "about:blank"; } catch (e) {} } draw(true); }

    /* ---------- views: the start page, a web page, a blocked site, a recipe ---------- */
    function clearViews() {
      if (st.frame) { try { st.frame.src = "about:blank"; } catch (e) {} st.frame = null; }
      views.innerHTML = ""; st.view = null;
    }
    function draw(keepFrame) {
      var t = S.active;
      syncBar();
      if (st.cook) return;   // Start Cooking covers the page
      if (!keepFrame) clearViews();
      if (t.recipe && t.mode === "reader") { drawRecipe(t.recipe); return; }
      if (!t.url) { drawStart(); return; }
      drawWeb();
    }
    function drawStart() {
      var v = RW.el("div", "sf-start" + (dark() ? " dark" : "")), saved = M.recipeStore.favorites(), fv = favs(), hs = hist();
      function site(s) { return '<button type="button" class="sf-site" data-url="' + esc(s.url) + '">' + tileArt(s.label || labelOf(s.url), m * .082) + '<span class="sf-site-label">' + esc(s.label || labelOf(s.url)) + '</span></button>'; }
      function recipeTile(r) { return '<button type="button" class="sf-site" data-recipe="' + esc(K.key(r)) + '">' + tileArt(r.title, m * .082) + '<span class="sf-site-label">' + esc(r.title) + '</span></button>'; }
      v.innerHTML =
        '<div class="sf-start-scroll">' +
          '<h1 class="sf-start-title">' + esc(tr("Start Page")) + '</h1>' +
          '<form class="sf-import" data-import="1"><input type="url" name="url" required placeholder="' + esc(tr("Paste recipe link")) + '" aria-label="' + esc(tr("Paste recipe link")) + '"><button type="submit" class="sf-import-btn">' + icon("checkmark", Math.round(m * .022)) + '<span>' + esc(tr("Import")) + '</span></button></form>' +
          (st.importing ? '<p class="sf-import-note" role="status">' + esc(st.importing) + '</p>' : '') +
          (fv.length ? '<h2 class="sf-start-h">' + esc(tr("Favourites")) + '</h2><div class="sf-fav-grid">' + fv.slice(0, 12).map(site).join("") + '</div>' : '') +
          '<h2 class="sf-start-h">' + esc(tr("Recipes")) + '</h2><div class="sf-fav-grid">' + saved.filter(function(r){return r.url !== K.DEMO_URL;}).slice(0, 12).map(recipeTile).join("") + '</div>' +
          (hs.length ? '<h2 class="sf-start-h">' + esc(tr("Recent")) + '</h2><div class="sf-list-rows">' + hs.slice(0, 6).map(function (s) { return '<button type="button" class="sf-row" data-url="' + esc(s.url) + '">' + tileArt(s.label || labelOf(s.url), m * .036) + '<span class="sf-row-main"><span>' + esc(s.label || labelOf(s.url)) + '</span><small>' + esc(hostOf(s.url)) + '</small></span>' + icon("chevron.right", Math.round(m * .018)) + '</button>'; }).join("") + '</div>' : '') +
        '</div>';
      views.appendChild(v); st.view = v;
    }
    function drawWeb() {
      var t = S.active, url = t.url;
      var v = RW.el("div", "sf-web");
      views.appendChild(v); st.view = v;
      var known = st.checked;
      if (known === false) { drawBlocked(v, url, st.probe && st.probe.reason); st.loading = false; syncBar(); return; }
      if (known === null) {
        // ask the add-on once whether the site allows framing; meanwhile the frame starts loading
        st.loading = true; st.loadT = Date.now(); syncBar();
        var fr = RW.el("iframe", "sf-frame");
        fr.setAttribute("src", url); fr.setAttribute("referrerpolicy", "no-referrer");
        fr.setAttribute("sandbox", "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox");
        fr.setAttribute("title", tr("Web page"));
        v.appendChild(fr); st.frame = fr;
        var settled = false;
        fr.addEventListener("load", function () {
          if (settled) return; settled = true;
          st.loading = false;
          try { var d = fr.contentDocument; if (d && d.documentElement) { t.title = d.title || ""; var r = K.parse(d.documentElement.outerHTML, url); if (r) { t.recipe = r; } } } catch (e) {}
          remember(url, t.title);
          persist(); syncBar();
        });
        frameCheck(url, function (ok) {
          if (layer.closing || S.active !== t || t.url !== url) return;
          if (ok === false) {
            st.checked = false; st.probe = { reason: "frame" };
            try { fr.src = "about:blank"; } catch (e) {}
            settled = true; st.loading = false;
            drawBlocked(v, url, "frame"); syncBar();
          } else { st.checked = true; }
        });
        setTimeout(function () { if (!settled && !layer.closing && S.active === t && t.url === url) { st.loading = false; syncBar(); v.classList.add("slow"); } }, 15000);
        return;
      }
      // known framable: load it
      st.loading = true; st.loadT = Date.now(); syncBar();
      var fr2 = RW.el("iframe", "sf-frame");
      fr2.setAttribute("src", url); fr2.setAttribute("referrerpolicy", "no-referrer");
      fr2.setAttribute("sandbox", "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox");
      fr2.setAttribute("title", tr("Web page"));
      v.appendChild(fr2); st.frame = fr2;
      fr2.addEventListener("load", function () {
        st.loading = false;
        try { var d = fr2.contentDocument; if (d && d.documentElement) { t.title = d.title || ""; var r = K.parse(d.documentElement.outerHTML, url); if (r) t.recipe = r; } } catch (e) {}
        remember(url, t.title); persist(); syncBar();
      });
    }
    /** A site that refuses to be framed: say so, and offer the system browser. */
    function drawBlocked(host, url, reason) {
      host.innerHTML = '<div class="sf-blocked"><div class="sf-blocked-art">' + icon("xmark.circle", m * .09) + '</div>' +
        '<h2>' + esc(tr("This page can’t be shown here")) + '</h2>' +
        '<p>' + esc(tr(hostOf(url)) + " " + tr("doesn’t allow being shown inside another app. You can open it in your browser.")) + '</p>' +
        '<a class="sf-primary" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(tr("Open in Browser")) + '</a>' +
        '<button type="button" class="sf-secondary" data-retry>' + esc(tr("Try again")) + '</button></div>';
    }
    function drawRecipe(r) {
      var t = S.active, v = RW.el("div", "sf-reader" + (dark() ? " dark" : ""));
      var meta = [r.source, r.author, r.totalTime, r.yields ? tr("Serves ") + r.yields : null].filter(Boolean).join(" · ");
      v.innerHTML = '<div class="sf-reader-scroll">' + (r.image ? '<div class="sf-reader-hero" style="background-image:url(' + esc(RW.safeURL(r.image)) + ')"></div>' : '') +
        '<div class="sf-reader-body"><h1>' + esc(r.title) + '</h1><p class="sf-reader-meta">' + esc(meta) + (r.url ? ' · <a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(tr("Original recipe")) + '</a>' : "") + '</p>' +
        (r.nutrition ? '<p class="sf-reader-meta">' + Object.keys(r.nutrition).map(function (k) { return esc(r.nutrition[k]); }).join(" · ") + '</p>' : '') +
        '<h2>' + esc(tr("Ingredients")) + '</h2><ul>' + r.ingredients.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + '</ul>' +
        '<h2>' + esc(tr("Method")) + '</h2><ol>' + r.steps.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + '</ol></div></div>';
      t.title = r.title; t.mode = "reader";
      views.appendChild(v); st.view = v; st.loading = false;
      syncBar();
    }
    /** Reads the recipe at an address through the add-on (same guards as recipe import) and shows it here. */
    function readRecipe(url) {
      st.importing = tr("Reading the recipe…"); closeMenu();
      M.importRecipe(url).then(function (r) {
        st.importing = null; if (layer.closing) return;
        var t = S.active; t.recipe = r; t.url = url; t.title = r.title; t.mode = "reader";
        M.recipeStore.save(r); remember(url, r.title); persist();
        draw();
      }, function (err) {
        st.importing = null; if (layer.closing) return;
        showNotice((err && err.message) || tr("The page could not be read."));
      });
    }
    function showNotice(text) {
      var n = RW.el("div", "sf-notice", esc(text)); root.appendChild(n);
      setTimeout(function () { n.classList.add("show"); }, 20);
      setTimeout(function () { n.classList.remove("show"); setTimeout(function () { if (n.parentNode) n.parentNode.removeChild(n); }, 300); }, 3200);
    }
    views.addEventListener("submit", function (e) {
      var form = e.target.closest ? e.target.closest("[data-import]") : null; if (!form) return;
      e.preventDefault();
      var u = (form.elements.url.value || "").replace(/^\s+|\s+$/g, "");
      if (!/^https?:\/\//i.test(u)) { st.importing = tr("Enter a full recipe web address."); drawStart(); return; }
      readRecipe(u);
    });
    views.addEventListener("click", function (e) {
      var retry = e.target.closest("[data-retry]"), site = e.target.closest("[data-url]"), rec = e.target.closest("[data-recipe]"), org = e.target.closest("a[target=_blank]");
      if (retry) { st.checked = null; st.probe = null; draw(); return; }
      if (rec) { var r = M.recipeStore.favorites().filter(function (x) { return K.key(x) === rec.getAttribute("data-recipe"); })[0]; if (r) { var t = S.active; t.recipe = r; t.url = r.url || null; t.title = r.title; t.mode = "reader"; draw(); } return; }
      if (site) { navigate(site.getAttribute("data-url"), true); return; }
      if (org) e.stopPropagation();
    });

    /* ---------- the aA menu: what this page can do ---------- */
    function menuHTML() {
      var t = S.active, url = t.url, isFav = url && favs().some(function (s) { return s.url === url; });
      var h = '<div class="sf-sheet-title">' + esc(url ? labelOf(url) : tr("Start Page")) + '</div>';
      if (url && t.mode !== "reader") h += '<button type="button" class="sf-row" data-act="read">' + icon("book.fill", Math.round(m * .022)) + '<span>' + esc(tr("Read Recipe")) + '</span></button>';
      if (t.recipe || t.mode === "reader") h += '<button type="button" class="sf-row" data-act="cook">' + icon("frying.pan.fill", Math.round(m * .022)) + '<span>' + esc(tr("Start Cooking")) + '</span></button>';
      if (url) h += '<button type="button" class="sf-row" data-act="fav">' + icon(isFav ? "checkmark.circle.fill" : "plus", Math.round(m * .022)) + '<span>' + esc(isFav ? tr("Remove from Favourites") : tr("Add to Favourites")) + '</span></button>';
      if (url && t.mode !== "reader") h += '<button type="button" class="sf-row" data-act="open">' + icon("arrow.up.right", Math.round(m * .022)) + '<span>' + esc(tr("Open in Browser")) + '</span></button>';
      if (url) h += '<button type="button" class="sf-row" data-act="newtab">' + icon("plus", Math.round(m * .022)) + '<span>' + esc(tr("New Tab")) + '</span></button>';
      h += '<button type="button" class="sf-row" data-act="reload">' + icon("arrow.clockwise", Math.round(m * .022)) + '<span>' + esc(tr("Reload")) + '</span></button>';
      return h;
    }
    function openMenu() { sheet.innerHTML = menuHTML(); sheet.classList.add("show"); menuBack.classList.add("show"); aa.setAttribute("aria-expanded", "true"); }
    function closeMenu() { sheet.classList.remove("show"); menuBack.classList.remove("show"); aa.setAttribute("aria-expanded", "false"); }
    aa.addEventListener("click", function () { if (sheet.classList.contains("show")) closeMenu(); else openMenu(); });
    menuBack.addEventListener("click", closeMenu);
    sheet.addEventListener("click", function (e) {
      var r = e.target.closest("[data-act]"); if (!r) return;
      var act = r.getAttribute("data-act"), t = S.active;
      if (act === "read" && t.url) readRecipe(t.url); else closeMenu();
      if (act === "cook" && (t.recipe || t.mode === "reader")) startCooking(t.recipe);
      if (act === "fav" && t.url) { var f = favs(), has = f.some(function (s) { return s.url === t.url; }); f = f.filter(function (s) { return s.url !== t.url; }); if (!has) f.push({ url: t.url, label: t.title || labelOf(t.url) }); RW.save("safari.favorites", f.slice(0, 24)); showNotice(has ? tr("Removed from Favourites") : tr("Added to Favourites")); }
      if (act === "open" && t.url) window.open(t.url, "_blank", "noopener");
      if (act === "newtab") { closeMenu(); S.newTab(null); draw(); }
      if (act === "reload") { closeMenu(); reload(); }
    });

    /* ---------- the tab overview ---------- */
    function drawOverview() {
      var h = '<div class="sf-ov-head"><h1>' + esc(tr(S.tabs.length + (S.tabs.length === 1 ? " Tab" : " Tabs"))) + '</h1><button type="button" class="sf-ov-done">' + esc(tr("Done")) + '</button></div><div class="sf-ov-grid">';
      S.tabs.forEach(function (t, i) {
        var label = t.title || (t.url ? labelOf(t.url) : tr("Start Page"));
        h += '<div class="sf-ov-card' + (t === S.active ? " active" : "") + '" data-tab="' + t.id + '" role="button" tabindex="0" aria-label="' + esc(label) + '">' +
          '<button type="button" class="sf-ov-close" data-close="' + t.id + '" aria-label="' + esc(tr("Close Tab")) + '">' + icon("xmark", Math.round(m * .02)) + '</button>' +
          '<div class="sf-ov-preview">' + tileArt(label, m * .11) + '</div><div class="sf-ov-label">' + esc(label) + '</div><small>' + esc(t.url ? hostOf(t.url) : tr("Start Page")) + '</small></div>';
      });
      h += '<button type="button" class="sf-ov-new" aria-label="' + esc(tr("New Tab")) + '">' + icon("plus", Math.round(m * .05)) + '</button></div>';
      overview.innerHTML = h;
    }
    function toggleOverview(on) {
      st.overview = on; if (on) drawOverview();
      overview.classList.toggle("show", on); root.classList.toggle("in-overview", on);
      if (on) { try { overview.querySelector(".sf-ov-done").focus(); } catch (e) {} }
    }
    overview.addEventListener("click", function (e) {
      var c = e.target.closest("[data-close]"), card = e.target.closest("[data-tab]"), done = e.target.closest(".sf-ov-done"), nt = e.target.closest(".sf-ov-new");
      if (c) { var t = S.tabs.filter(function (x) { return String(x.id) === c.getAttribute("data-close"); })[0]; if (t) { S.closeTab(t); if (!S.tabs.length) S.newTab(null); drawOverview(); draw(); } return; }
      if (done) { toggleOverview(false); return; }
      if (nt) { S.newTab(null); toggleOverview(false); draw(); return; }
      if (card) { var tab = S.tabs.filter(function (x) { return String(x.id) === card.getAttribute("data-tab"); })[0]; if (tab) { S.active = tab; persist(); toggleOverview(false); draw(); } }
    });

    /* ---------- Start Cooking (from app-media.js) ---------- */
    function startCooking(r) { if (st.cook || !r || !K.cookingView) return; closeMenu(); st.cook = K.cookingView(inner, layer, r, function () { st.cook = null; }); }

    /* ---------- keys ---------- */
    function onKey(e) {
      if (layer.closing || st.cook) return;
      var mod = e.metaKey || e.ctrlKey;
      if (mod && (e.key === "l" || e.key === "L")) { e.preventDefault(); setEditing(true); return; }
      if (mod && (e.key === "t" || e.key === "T")) { e.preventDefault(); S.newTab(null); draw(); return; }
      if (mod && (e.key === "w" || e.key === "W")) { e.preventDefault(); S.closeTab(S.active); draw(); return; }
      if (mod && (e.key === "r" || e.key === "R") || e.key === "F5") { e.preventDefault(); reload(); return; }
      if (e.altKey && e.key === "ArrowLeft") { e.preventDefault(); go(-1); return; }
      if (e.altKey && e.key === "ArrowRight") { e.preventDefault(); go(1); return; }
      if (e.key === "Escape") {
        e.preventDefault();
        if (st.editing) { setEditing(false); return; }
        if (sheet.classList.contains("show")) { closeMenu(); return; }
        if (st.overview) { toggleOverview(false); return; }
        if (layer.close) layer.close();
      }
    }
    document.addEventListener("keydown", onKey);

    /* a swipe from the leading edge goes back, as on a phone */
    layer.down = function (p) {
      if (st.cook) return st.cook.down(p);
      if (st.overview || st.editing) return null;
      var sx = p.x, moved = false;
      return { claimed: false, move: function (q) { if (!moved && q.x - sx > 90 && Math.abs(q.y - p.y) < 60) { moved = true; this.claimed = true; go(-1); } }, up: function () {}, cancel: function () {} };
    };
    layer.willClose = function () { document.removeEventListener("keydown", onKey); if (st.cook) st.cook.stopTimers(); if (st.frame) { try { st.frame.src = "about:blank"; } catch (e) {} } };
    layer.relayout = function () { var t = S.active; layer.closing = true; App.pop(layer); App.openScreen("safari", null); };
    layer.startCooking = function () { if (S.active.recipe) startCooking(S.active.recipe); return st.cook; };
    layer.importRecipe = readRecipe;
    layer.safari = S;
    layer.openUrl = function (u) { navigate(u, true); };

    S.restoredOnce = true;
    draw();
  }
  App.screens.safari = [safariPage, "rgb(249,249,251)", false];
  RW.registerApp("safari", { open: function (r) { App.openScreen("safari", r || null); } });
  RW.harnessHooks = RW.harnessHooks || [];
  RW.harnessHooks.push({ when: function (p) { return p.mediaapp === "safari"; }, run: function (p) { App.openScreen("safari", null); if (p.url) setTimeout(function () { var l = M.layer("safari"); if (l && l.openUrl) l.openUrl(p.url); }, 600); } });
})();
