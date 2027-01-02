/* HomeMode: a tile's display name (alias), kept on this display and never sent to Home Assistant.
   One store, hv.tileAliases = { "<face id>|<tile id>": text }: keyed by the face instance and the tile instance (never by the
   entity id alone, so two tiles of one entity can differ, a move keeps the name, and a replacement tile gets a new id), so a
   name survives reordering and reloads, and is dropped with its tile. One inline editor serves both paths: the settings popup's
   title (tap it) and the tile's own title in the layout editor (Edit mode). Return or Done confirms, Escape or a tap outside
   cancels without any device action, "Use original name" (or a confirmed blank) resets to the live Home Assistant name.
   User text is rendered with textContent only and never translated. ES5. */
(function () {
  "use strict";
  var RW = window.RW, App = RW.App;
  if (!RW || RW.Alias) return;
  var KEY = "tileAliases", MAX = 60;
  var listeners = [], mounts = [], active = null, swallowClick = false, swallowAt = 0;
  var KINDS = { accessory: 1, thermostat: 1 };
  function read() { var v = RW.load(KEY, null); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function write(v) { RW.save(KEY, v); }
  function keyOf(layout, tile) { return String(layout) + "|" + String(tile); }
  function clean(s) { return String(s == null ? "" : s).replace(/^\s+|\s+$/g, "").replace(/[\u0000-\u001f\u007f]/g, "").slice(0, MAX); }
  function grid() { return RW.Grid && RW.Grid.store; }
  /** Whether the tile still exists, bound to the same entity (the name belongs to that binding). */
  function validRef(ref) {
    if (!ref) return false;
    var st = grid(); if (!st || !st.raw) return false;
    var items = st.raw(ref.layout) || [], i;
    for (i = 0; i < items.length; i++) if (items[i] && items[i].id === ref.tile) return !ref.entity || items[i].param === ref.entity;
    return false;
  }
  function redraw(entityId) {
    if (!entityId || !App) return;
    for (var k in App.faceObjs) { var f = App.faceObjs[k]; if (f && f.refresh) f.refresh(entityId); }
  }
  function refreshMounts() {
    for (var i = mounts.length - 1; i >= 0; i--) {
      var el = mounts[i];
      if (!el || !el.parentNode) { mounts.splice(i, 1); continue; }
      if (active && el === active.host) continue;   // a draft is open over it: the editor owns it
      var m = el._hvAlias; if (m) A.setText(el, m.id, m.ref);
    }
  }
  var A = {
    MAX: MAX, kinds: KINDS,
    get: function (layout, tile) { var v = read()[keyOf(layout, tile)]; return typeof v === "string" && v ? v : null; },
    /** Sets, or resets when the text is blank. */
    set: function (layout, tile, text, entityId) {
      var v = read(), k = keyOf(layout, tile); text = clean(text);
      if (text) v[k] = text; else delete v[k];
      write(v);
      listeners.slice().forEach(function (fn) { try { fn(layout, tile, text || null, entityId); } catch (e) { console.warn(e); } });
      refreshMounts(); redraw(entityId); return text || null;
    },
    remove: function (layout, tile, entityId) { return A.set(layout, tile, "", entityId); },
    onChange: function (fn) { listeners.push(fn); return function () { var i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; },
    /** The display name of a tile context ({ face, it }), or null when it shows Home Assistant's name. */
    title: function (c) { return c && c.face && c.it ? A.get(c.face.id, c.it.id) : null; },
    /** A tile reference for a face's tile: { layout, tile, entity } (what the popup receives). */
    ref: function (face, t) {
      if (!face || !t || !t.it || !t.it.param) return null;
      return { layout: face.id, tile: t.id, entity: t.it.param };
    },
    /** Whether a tile can be named here (an entity tile of a kind this covers). */
    can: function (it) { return !!(it && it.param && KINDS[it.kind]); },
    /** Drops the names of a layout's tiles that no longer exist (a removal that was not undone, a reset). */
    sweep: function (layout) {
      var v = read(), st = grid(); if (!st || !st.raw) return 0;
      var items = st.raw(layout) || [], ids = {}, n = 0, k;
      items.forEach(function (it) { if (it && it.id) ids[it.id] = 1; });
      for (k in v) if (k.indexOf(layout + "|") === 0 && !ids[k.slice(layout.length + 1)]) { delete v[k]; n++; }
      if (n) write(v);
      return n;
    },
    /** The settings popup's title: tappable to rename when it was opened from a tile. */
    mount: function (el, entityId, ref) {
      if (!el) return;
      el._hvAlias = { id: entityId, ref: ref || null };
      if (ref) { el.setAttribute("role", "button"); el.tabIndex = 0; RW.toggleClass(el, "hv-renameable", true); }
      if (mounts.indexOf(el) < 0) { if (mounts.length > 24) mounts.shift(); mounts.push(el); }
      A.setText(el, entityId, ref);
    },
    /** The popup's title text: the tile's name when it has one, Home Assistant's own otherwise. */
    setText: function (el, entityId, ref) {
      if (active && el === active.host) return;   // never under the open field
      var a = RW.Home && RW.Home.byId ? RW.Home.byId(entityId) : null, name = a ? a.name : entityId, al = ref ? A.get(ref.layout, ref.tile) : null;
      el.textContent = al != null ? al : name;
      if (ref) el.setAttribute("aria-label", RW.tr("Rename ") + (al != null ? al : name));
    },
    editing: function () { return !!active; },
    /** The one editor: over a title host (the popup's, or the tile's). onClose runs after it leaves. */
    inline: function (host, entityId, ref, onClose) {
      if (!host || !ref) return null;
      A.cancel();   // the previous editor leaves first (its onClose may redraw titles; a stale editor never lingers)
      var cur = A.get(ref.layout, ref.tile), a = RW.Home.byId(entityId), orig = a ? a.name : entityId;
      var cs = getComputedStyle(host), wide = host.classList.contains("hv-alias-wide"), colour = wide ? "#fff" : cs.color, ed = { host: host, ref: ref, id: entityId, orig: orig, closed: false, onClose: onClose };
      active = ed;
      var inp = document.createElement("input");
      inp.type = "text"; inp.className = "hv-alias-input"; inp.maxLength = MAX; inp.value = cur != null ? cur : orig;
      inp.setAttribute("autocomplete", "off"); inp.setAttribute("autocorrect", "off"); inp.setAttribute("spellcheck", "false"); inp.setAttribute("enterkeyhint", "done");
      inp.setAttribute("aria-label", RW.tr("Tile name")); inp.setAttribute("data-alias-input", "1");
      inp.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;box-sizing:border-box;margin:0;border:0;padding:0 44px 0 0;background:" + (wide ? "rgba(28,28,30,.94)" : "rgba(127,127,127,.18)") + ";border-radius:inherit;outline:2px solid var(--hv-accent, #0a84ff);outline-offset:-2px;color:" + colour + ";font:inherit;font-size:" + cs.fontSize + ";font-weight:" + cs.fontWeight + ";font-family:" + cs.fontFamily + ";line-height:" + cs.lineHeight + ";letter-spacing:" + cs.letterSpacing + ";text-align:" + cs.textAlign;
      var clr = RW.el("button", "hv-alias-clear", RW.icon("xmark.circle.fill", 20)); clr.type = "button"; clr.setAttribute("aria-label", RW.tr("Clear")); clr.setAttribute("data-alias-ui", "1");
      var use = RW.el("button", "hv-alias-original", RW.esc(RW.tr("Use original name"))); use.type = "button"; use.setAttribute("data-alias-ui", "1"); use.setAttribute("aria-label", RW.tr("Use original name"));
      RW.toggleClass(host, "hv-alias-editing", true); host.style.color = "transparent";
      host.appendChild(inp); host.appendChild(clr); host.appendChild(use);
      function close(commit) {
        if (ed.closed) return; ed.closed = true;
        if (inp.parentNode) inp.parentNode.removeChild(inp); if (clr.parentNode) clr.parentNode.removeChild(clr); if (use.parentNode) use.parentNode.removeChild(use);
        RW.toggleClass(host, "hv-alias-editing", false); host.style.color = "";
        if (active === ed) active = null; A.setText(host, entityId, ref); refreshMounts(); if (ed.onClose) ed.onClose(!!commit);
      }
      ed.commit = function () { var v = clean(inp.value); if (!v || v === clean(orig)) A.remove(ref.layout, ref.tile, entityId); else A.set(ref.layout, ref.tile, v, entityId); close(true); };
      ed.cancel = function () { close(false); };
      inp.addEventListener("keydown", function (e) {
        var k = e.key || e.keyCode;
        if (k === "Enter" || k === 13) { if (e.keyCode === 229 || e.isComposing) return; e.preventDefault(); e.stopPropagation(); ed.commit(); }
        else if (k === "Escape" || k === 27) { e.preventDefault(); e.stopPropagation(); ed.cancel(); }
        else if (k === "Tab") { e.preventDefault(); e.stopPropagation(); ed.commit(); }   // Done, like iOS's keyboard Done bar
        else e.stopPropagation();   // typing is not a pager shortcut
      });
      inp.addEventListener("blur", function () { setTimeout(function () { if (active === ed && document.activeElement !== inp && document.activeElement !== clr && document.activeElement !== use) ed.cancel(); }, 120); });
      clr.addEventListener("click", function (e) { e.stopPropagation(); inp.value = ""; inp.focus(); try { inp.select(); } catch (err) {} });
      clr.addEventListener("mousedown", function (e) { e.preventDefault(); });   // keeps the keyboard up (no blur)
      use.addEventListener("click", function (e) { e.stopPropagation(); A.remove(ref.layout, ref.tile, entityId); close(true); });
      use.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " " || e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (e.key === "Escape") ed.cancel(); else { A.remove(ref.layout, ref.tile, entityId); close(true); } } });
      inp.focus(); try { inp.select(); } catch (err) {}
      return ed;
    },
    /** Closes the open editor, keeping nothing of the draft (Escape, a tap outside, a new editor over it). */
    cancel: function () { if (active) active.cancel(); },
    /** Edit mode: the tile's own title becomes the field; the tile is not redrawn meanwhile. */
    inlineTile: function (face, t, host) {
      var ref = A.ref(face, t); if (!ref || !host || !face.tiles[t.id]) return false;
      if (active) {   // a tap on the title of the tile being renamed (or another): the old editor closes, and its onClose redraws
        A.cancel();
        if (!host.parentNode) host = t.c.querySelector('[data-role="title"]') || host;   // that title was replaced: the new one
      }
      var a = t.it && t.res && t.res.hero && t.res.hero.t ? t.res.hero.t : null;
      if (t.it.kind === "thermostat" && a) ref = { layout: face.id, tile: t.id, entity: a.id };
      // the field is never narrower than a name can be read in: a small tile opens its clip while the field is over it
      var floating = host.classList.contains("hv-alias-float"), w = t.c.clientWidth || 0, wide = Math.max(w, 300);
      var root = t.c.closest(".tile") || t.c;   // the .tile round the content box (t.c is the content box)
      RW.toggleClass(root, "hv-alias-open", true); RW.toggleClass(t.c, "hv-alias-open", true);
      if (!floating && w < wide) { host.style.boxSizing = "border-box"; host.style.width = wide + "px"; host.style.marginLeft = ((w - wide) / 2).toFixed(1) + "px"; host.style.borderRadius = "8px"; RW.toggleClass(host, "hv-alias-wide", true); }
      t.renaming = true; face.renamingID = t.id;
      A.inline(host, ref.entity, ref, function () { t.renaming = false; face.renamingID = null; RW.toggleClass(root, "hv-alias-open", false); RW.toggleClass(t.c, "hv-alias-open", false); if (face.tiles[t.id] === t) { t.stale = false; face.drawTile(t, face.rectOf(t)); } });
      return true;
    },
    /** A tap elsewhere while the field is up cancels the draft and is swallowed (no control under it fires). */
    outside: function (e) {
      if (!active) return false;
      var t = e.target, inside = t && t.closest && (t.closest("[data-alias-input],[data-alias-ui]"));
      if (inside) { if (e.stopPropagation) e.stopPropagation(); return false; }   // the field's own: nothing under it starts a gesture
      if (!t || !t.closest) return false;
      if (e.cancelable) e.preventDefault(); e.stopPropagation();
      swallowClick = e.type === "touchstart" ? "touch" : e.type === "mousedown" ? "mouse" : false;   // the flag belongs to THIS gesture only
      swallowAt = Date.now(); active.cancel(); return true;
    },
    click: function (e) {
      if (swallowClick) {
        var fresh = Date.now() - swallowAt < 600;   // the synthetic click of the suppressed gesture follows within ~0.6 s
        swallowClick = false;
        if (fresh) { if (e.cancelable) e.preventDefault(); e.stopPropagation(); return true; }
      }
      var t = e.target.closest && e.target.closest(".hv-renameable");
      if (t && t._hvAlias && t._hvAlias.ref && !active) { e.stopPropagation(); A.inline(t, t._hvAlias.id, t._hvAlias.ref, null); if (e.cancelable) e.preventDefault(); return true; }
      return false;
    }
  };
  RW.Alias = A;
  document.addEventListener("touchstart", function (e) { A.outside(e); }, { capture: true, passive: false });
  document.addEventListener("mousedown", function (e) { A.outside(e); }, true);
  document.addEventListener("click", function (e) { A.click(e); }, true);
  // Escape while the field is up: the draft goes and nothing else hears it (face rearranging has its own Escape: picker.js)
  window.addEventListener("keydown", function (e) {
    if (!active) return; var k = e.key || e.keyCode;
    if (k === "Escape" || k === 27) { e.preventDefault(); e.stopPropagation(); active.cancel(); }
  }, true);
  document.addEventListener("keydown", function (e) {
    var t = e.target, k = e.key || e.keyCode;
    if (t && t.closest && t.closest(".hv-renameable") && !active && (k === "Enter" || k === " " || k === 13 || k === 32)) { e.preventDefault(); e.stopPropagation(); var m = t.closest(".hv-renameable"); A.inline(m, m._hvAlias.id, m._hvAlias.ref, null); }
  }, true);
})();
