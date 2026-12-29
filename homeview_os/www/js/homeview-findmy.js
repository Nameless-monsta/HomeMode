/* HomeMode Find My — adapted from the user-supplied redesign
 * Drop-in replacement implementing the exact app-media.js Find My contract:
 *   RW.FindMy.page(inner, layer, deps)
 *
 * Integration points with app-media.js (replace findMyPage body with:
 *   return RW.FindMy.page(inner, layer, {
 *     nativeFindMap: nativeFindMap,
 *     findRows: M.findRows,
 *     findGroup: M.findGroup,
 *     statesOf: statesOf,
 *     coord: coord,
 *     zoneName: zoneName,
 *     distText: distText,
 *     homeAt: homeAt,
 *     nameOf: nameOf,
 *     initials: initials,
 *     pic: pic,
 *     ago: ago,
 *     watch: watch,
 *     edgeClose: edgeClose,
 *     onApple: onApple,
 *     handoff: handoff,
 *     appleURL: APPLE.findMy
 *   });
 * )
 *
 * Zero fabricated data on live Home Assistant.
 * Uses real person.*, device_tracker.*, and zone.* entities, real nativeFindMap,
 * and persists tracker classification directly via RW.save("findmy.groups", groups).
 */
(function () {
  "use strict";

  var RW = window.RW || (window.RW = {});
  var LABELS = ["People", "Devices", "Items"];
  var GROUP_NAMES = { "0": "Automatic", "1": "Device", "2": "Item", "-1": "Hidden" };

  var ICONS = {
    plus: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    close: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>',
    search: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
    people: '<svg width="21" height="21" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="8.5" r="3.3"/><path d="M2.8 18.2c0-3 2.8-5.1 6.2-5.1s6.2 2.1 6.2 5.1c0 .5-.4.8-.9.8H3.7c-.5 0-.9-.3-.9-.8z"/><circle cx="16.5" cy="9.5" r="2.6" opacity=".88"/><path d="M16.2 13.7c2.7 0 5 1.7 5 4.2 0 .5-.4.8-.9.8h-3.6c.2-.5.3-1.1.3-1.7 0-1.3-.4-2.5-.8-3.3z" opacity=".88"/></svg>',
    devices: '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5.5" width="13" height="9.5" rx="1.8"/><path d="M1.8 17.2h11.2"/><rect x="15.8" y="9" width="5.2" height="9.5" rx="1.3" fill="currentColor" stroke="none"/></svg>',
    items: '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="3.2" fill="currentColor"/></svg>',
    collapse: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
    expand: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    locate: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M20.5 3.5L3.5 11.2l7.1 2.2 2.2 7.1 7.7-17z"/></svg>',
    device: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="6" y="2.5" width="12" height="19" rx="2.6"/><path d="M10.5 18.5h3"/></svg>',
    item: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/></svg>'
  };

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function tr(s) {
    return (RW.tr ? RW.tr(s) : s);
  }

  function reportOf(s) {
    var a = (s && s.attributes) || {};
    var v = a.last_seen || a.last_reported || a.last_location_update || (s && (s.last_updated || s.last_changed));
    if (!v) return null;
    var d = typeof v === "number" ? new Date(v < 1e12 ? v * 1000 : v) : new Date(v);
    return isFinite(d.getTime()) ? d : null;
  }

  function safePicture(r, picFn) {
    var a = (r && r.s && r.s.attributes) || {};
    var raw = (r && r.picture) || (a.entity_picture && picFn ? picFn(a.entity_picture) : "");
    var u = raw && RW.safeURL ? RW.safeURL(raw) : raw;
    if (!u) return "";
    try { return new URL(u, document.baseURI).href; } catch (e) { return ""; }
  }

  function statusHint(s, p, distance) {
    if (!p) return tr("No GPS");
    if (distance) return distance;
    var a = s.attributes || {};
    var b = a.battery_level != null ? a.battery_level : a.battery;
    if (b != null && isFinite(+b) && +b >= 0 && +b <= 100) return Math.round(+b) + "%";
    return "";
  }

  function findMyPage(inner, layer, deps) {
    var d = deps || {};
    var W = RW.W || window.innerWidth;
    var H = RW.H || window.innerHeight;
    var land = W > H && W >= 560;
    var compact = H < 460 || W < 740;
    var groups = (RW.load ? RW.load("findmy.groups", {}) : {}) || {};

    var st = {
      tab: Math.max(0, Math.min(2, +((RW.params && RW.params.findtab) || 0) || 0)),
      sel: null,
      configure: false,
      editEntity: null,
      query: "",
      collapsed: false
    };

    var map = RW.el ? RW.el("div", "hf-find-map") : document.createElement("div");
    map.className = "hf-find-map" + (land ? " is-land" : " is-portrait");
    var overlay = RW.el ? RW.el("div", "hf-find-surface" + (land ? " is-land" : " is-portrait")) : document.createElement("div");
    overlay.className = "hf-find-surface" + (land ? " is-land" : " is-portrait") + (compact ? " is-compact" : "");
    overlay.style.cssText="position:absolute;top:0;left:0;right:0;bottom:0;z-index:20;pointer-events:none;";
    var panel = document.createElement("div");
    panel.className = "hf-find-panel";
    var tools = document.createElement("div");
    tools.className = "hf-find-float";

    inner.style.background = "#dfe6e4";
    if (RW.box) RW.box(map, 0, 0, W, H);
    else { map.style.position = "absolute"; map.style.inset = "0"; }

    inner.appendChild(map);
    inner.appendChild(overlay);
    overlay.appendChild(panel);
    overlay.appendChild(tools);
    // Independent exit works even when glass effects are unavailable.
    var exit=document.createElement("button");
    exit.type="button";exit.className="hf-find-exit";exit.setAttribute("aria-label",tr("Close Find My"));
    exit.setAttribute("data-find","close");exit.innerHTML=ICONS.close;
    exit.style.cssText="position:absolute;right:12px;top:12px;z-index:100;display:flex;align-items:center;justify-content:center;width:46px;height:46px;pointer-events:auto;border:1px solid #889997;border-radius:16px;background:#f4f8f6;color:#193d3c;cursor:pointer;";
    overlay.appendChild(exit);
    exit.addEventListener("click",function(e){e.stopPropagation();if(layer&&layer.close)layer.close();});

    var renderMap = d.nativeFindMap ? d.nativeFindMap(map, layer, overlay) : function () {};

    function reportAge(dt) {
      if (!dt) return esc(tr("No report"));
      var days = Math.floor((Date.now() - dt.getTime()) / 86400000);
      if (days >= 2) return esc(days + " " + tr("days ago"));
      return esc(d.ago ? d.ago(dt) : tr("Now"));
    }

    function darkMode() {
      return !!(RW.Appearance && RW.Appearance.dark && RW.Appearance.dark());
    }

    function btn(act, html, label, extra) {
      return '<button type="button" data-find="' + act + '" aria-label="' + esc(tr(label)) + '" ' + (extra || "") + ">" + html + "</button>";
    }

    function avatarHTML(r) {
      var u = safePicture(r, d.pic);
      var glyph = r.person
        ? esc(d.initials ? d.initials(r.name) : (r.name || "?").charAt(0).toUpperCase())
        : (st.tab === 2 ? ICONS.item : ICONS.device);
      return '<span class="hf-find-avatar' + (r.person ? " person" : "") + '"><span>' + glyph + "</span>" +
        (u ? '<img src="' + esc(u) + '" alt="" referrerpolicy="no-referrer">' : "") + "</span>";
    }

    function detailHTML(r) {
      var a = (r.s && r.s.attributes) || {};
      var p = d.coord ? d.coord(r.s) : null;
      var dt = reportOf(r.s);
      var hours = dt ? Math.max(0, (Date.now() - dt.getTime()) / 3600000) : null;
      var battery = a.battery_level != null ? a.battery_level : a.battery;
      var validBattery = battery != null && isFinite(+battery) && +battery >= 0 && +battery <= 100;
      var zName = p ? (d.zoneName ? d.zoneName(r.s.state) : r.s.state) : "No GPS location";

      return (
        '<div class="hf-find-detail80">' +
          '<div class="hf-find-detail-title">' +
            "<strong>" + esc(tr(zName)) + "</strong>" +
            btn("clear", ICONS.close, "Clear selection") +
          "</div>" +
          '<div class="hf-find-facts">' +
            "<div><small>" + esc(tr("Last report")) + "</small><b>" + reportAge(dt) + "</b></div>" +
            (validBattery ? "<div><small>" + esc(tr("Battery")) + "</small><b>" + Math.round(+battery) + "%</b></div>" : "") +
            (p && a.gps_accuracy != null && isFinite(+a.gps_accuracy) && +a.gps_accuracy >= 0
              ? "<div><small>" + esc(tr("Accuracy")) + "</small><b>±" + Math.round(+a.gps_accuracy) + " m</b></div>" : "") +
          "</div>" +
          (dt ? "<time>" + esc(dt.toLocaleString()) + "</time>" : "") +
          (hours !== null && hours >= 24 ? "<p>" + esc(tr("Location report is over 24 hours old.")) + "</p>" : "") +
          (p ? '<div class="hf-find-coordinates">' + esc(p[0].toFixed(5) + ", " + p[1].toFixed(5)) + "</div>" : "") +
        "</div>"
      );
    }

    function settingsHTML() {
      var trackers = d.statesOf ? d.statesOf("device_tracker") : [];
      if (st.editEntity) {
        var target = trackers.filter(function (s) { return s.entity_id === st.editEntity; })[0];
        var tName = target && d.nameOf ? d.nameOf(target) : st.editEntity;
        var hasCustom = Object.prototype.hasOwnProperty.call(groups, st.editEntity);
        var curVal = hasCustom ? String(groups[st.editEntity]) : "0";
        var opts = [["0", "Automatic"], ["1", "Device"], ["2", "Item"], ["-1", "Hidden"]];
        return (
          '<div class="hf-find-hig-nav">' +
            btn("back-trackers", "‹ " + esc(tr("Trackers")), "Back", 'class="hf-find-hig-btn"') +
            '<span class="hf-find-hig-title">' + esc(tName) + "</span>" +
            btn("done", esc(tr("Done")), "Done", 'class="hf-find-hig-btn done"') +
          "</div>" +
          '<div class="hf-find-body">' +
            '<div class="hf-find-hig-group">' +
              '<div class="hf-find-hig-gh">' + esc(tr("Classification")) + "</div>" +
              '<div class="hf-find-hig-card">' +
                opts.map(function (o) {
                  return '<button type="button" class="hf-find-hig-row" data-set-track="' + esc(o[0]) + '">' +
                    '<span class="hf-find-hig-lbl">' + esc(tr(o[1])) + "</span>" +
                    (curVal === o[0] ? '<span class="hf-find-hig-check">✓</span>' : "") +
                  "</button>";
                }).join("") +
              "</div>" +
              '<div class="hf-find-hig-gf">' + esc(tr("Entity ID: ")) + esc(st.editEntity) + "</div>" +
            "</div>" +
          "</div>"
        );
      }

      return (
        '<div class="hf-find-hig-nav">' +
          "<span></span>" +
          '<span class="hf-find-hig-title">' + esc(tr("Trackers")) + "</span>" +
          btn("done", esc(tr("Done")), "Done", 'class="hf-find-hig-btn done"') +
        "</div>" +
        '<div class="hf-find-body">' +
          '<div class="hf-find-hig-group">' +
            '<div class="hf-find-hig-gh">' + esc(tr("Home Assistant Trackers")) + "</div>" +
            '<div class="hf-find-hig-card">' +
              (trackers.length
                ? trackers.map(function (s) {
                    var hasCustom = Object.prototype.hasOwnProperty.call(groups, s.entity_id);
                    var val = hasCustom ? String(groups[s.entity_id]) : "0";
                    var gps = d.coord && d.coord(s);
                    var tName = d.nameOf ? d.nameOf(s) : s.entity_id;
                    return '<button type="button" class="hf-find-hig-row" data-edit-track="' + esc(s.entity_id) + '">' +
                      '<span class="hf-find-hig-lbl"><strong>' + esc(tName) + "</strong><small>" + esc(tr(gps ? "GPS available" : "No GPS")) + "</small></span>" +
                      '<span class="hf-find-hig-val">' + esc(tr(GROUP_NAMES[val] || "Automatic")) + "</span>" +
                      '<span class="hf-find-hig-chev">›</span>' +
                    "</button>";
                  }).join("")
                : '<div class="hf-find-hig-row"><span class="hf-find-hig-val">' + esc(tr("No device_tracker entities found")) + "</span></div>") +
            "</div>" +
            '<div class="hf-find-hig-gf">' + esc(tr("Choose where each Home Assistant tracker appears inside Find My.")) + "</div>" +
          "</div>" +
        "</div>"
      );
    }

    function drawTools() {
      tools.innerHTML =
        btn("collapse", st.collapsed ? ICONS.expand : ICONS.collapse, st.collapsed ? "Show tracker panel" : "Hide tracker panel", 'aria-pressed="'+st.collapsed+'"') +
        btn("fit", ICONS.locate, "Fit tracker locations");
      overlay.classList.toggle("is-collapsed", st.collapsed);
    }

    function draw(force) {
      overlay.classList.toggle("is-dark", darkMode());
      map.classList.toggle("is-dark",darkMode());
      overlay.classList.toggle("is-configuring",st.configure);
      drawTools();

      var all = d.findRows ? d.findRows(st.tab) : [];
      var q = st.query.toLowerCase();
      var rows = all.filter(function (r) { return !q || (r.name || "").toLowerCase().indexOf(q) >= 0; });
      if (!rows.some(function (r) { return r.id === st.sel; })) st.sel = null;
      var selected = rows.filter(function (r) { return r.id === st.sel; })[0];
      var oldBody = panel.querySelector(".hf-find-body");
      var scroll = oldBody ? oldBody.scrollTop : 0;

      if (st.configure) {
        panel.innerHTML = settingsHTML();
      } else {
        var heading =
          '<header class="hf-find-header">' +
            "<div><h1>" + esc(tr(LABELS[st.tab])) + "</h1></div>" +
            btn("config", ICONS.plus, "Manage trackers", 'class="hf-find-manage"') +
          "</header>";

        var search =
          '<label class="hf-find-search">' + ICONS.search +
            '<input type="search" data-find-search placeholder="' + esc(tr("Search")) + '" aria-label="' + esc(tr("Search trackers")) + '" value="' + esc(st.query) + '">' +
          "</label>";

        var listHtml = '<div class="hf-find-body"><div class="hf-find-list" role="list">';
        if (!rows.length) {
          listHtml += '<div class="hf-find-empty">' + esc(tr(st.query ? "No matches" : st.tab === 0 ? "No people in Home Assistant" : st.tab === 1 ? "No tracked devices" : "No item trackers")) + "</div>";
        }
        rows.forEach(function (r) {
          var s = r.s;
          var p = d.coord ? d.coord(s) : null;
          var age = reportAge(reportOf(s));
          var dist = d.distText ? d.distText(s, d.homeAt ? d.homeAt() : null, p) : "";
          var z = d.zoneName ? d.zoneName(s.state) : s.state;
          var trail = statusHint(s, p, dist);

          listHtml +=
            '<button type="button" class="hf-find-row' + (st.sel === r.id ? " selected" : "") + '" data-who="' + esc(r.id) + '" aria-pressed="' + (st.sel === r.id) + '">' +
              avatarHTML(r) +
              '<span class="hf-find-row-copy"><strong>' + esc(r.name) + "</strong><small>" + esc(z) + " · " + age + "</small></span>" +
              '<span class="hf-find-trailing">' + (trail ? "<small>" + esc(trail) + "</small>" : "") + "</span>" +
            "</button>";
        });
        listHtml += "</div>" + (selected ? detailHTML(selected) : "") +
          (d.onApple && d.onApple() ? '<button type="button" class="hf-find-native-link" data-who="apple">' + esc(tr("Open Apple Find My")) + "</button>" : "") +
          "</div>";

        var tabs =
          '<nav class="hf-find-nav" aria-label="' + esc(tr("Tracker groups")) + '">' +
            LABELS.map(function (label, i) {
              var svg = [ICONS.people, ICONS.devices, ICONS.items][i];
              return '<button type="button" data-tab="' + i + '" aria-pressed="' + (st.tab === i) + '" class="' + (st.tab === i ? "on" : "") + '">' +
                svg + "<span>" + esc(tr(label)) + "</span></button>";
            }).join("") +
          "</nav>";

        panel.innerHTML = heading + search + listHtml + tabs;
      }

      var newBody = panel.querySelector(".hf-find-body");
      if (newBody) newBody.scrollTop = scroll;

      // Sync real Home Assistant map pins (never fabricate non-GPS pins)
      var live = rows.filter(function (r) { return d.coord && !!d.coord(r.s); });
      var focus = !!(selected && d.coord && d.coord(selected.s));
      var ids = (focus ? [selected] : live).map(function (r) { return r.id; });
      if (!ids.length && d.coord && d.homeZone && d.coord(d.homeZone())) {
        ids = ["zone.home"];
      }
      renderMap(ids, focus, !!force);
    }

    function near(t,a){while(t&&t!==overlay){if(t.hasAttribute&&t.hasAttribute(a))return t;t=t.parentNode;}return null;}
    function onClick(e) {
      var target = e.target;
      var action = near(target,"data-find");
      var tab = near(target,"data-tab");
      var who = near(target,"data-who");
      var editTrack = near(target,"data-edit-track");
      var setTrack = near(target,"data-set-track");

      if (editTrack) {
        e.stopPropagation();
        st.editEntity = editTrack.getAttribute("data-edit-track");
        draw();
        return;
      }
      if (setTrack && st.editEntity) {
        e.stopPropagation();
        var g = +setTrack.getAttribute("data-set-track");
        if ([0,1,2,-1].indexOf(g)<0) return;
        if (g === 0) delete groups[st.editEntity];
        else groups[st.editEntity] = g;
        if (RW.save) RW.save("findmy.groups", groups);
        st.editEntity = null;
        draw();
        return;
      }
      if (action) {
        e.stopPropagation();
        var act = action.getAttribute("data-find");
        if (act === "close") { if (layer && layer.close) layer.close(); return; }
        if (act === "collapse") { st.collapsed = !st.collapsed; drawTools(); return; }
        if (act === "fit") { st.sel = null; draw(true); return; }
        if (act === "config") { st.configure = true; st.editEntity = null; }
        if (act === "back-trackers") { st.editEntity = null; }
        if (act === "done") { st.configure = false; st.editEntity = null; }
        if (act === "clear") { st.sel = null; }
        draw();
        return;
      }
      if (tab) {
        e.stopPropagation();
        st.tab = +tab.getAttribute("data-tab");
        st.query = "";
        st.sel = null;
        st.configure = false;
        st.editEntity = null;
        draw();
        var b = panel.querySelector(".hf-find-body");
        if (b) b.scrollTop = 0;
        return;
      }
      if (who) {
        e.stopPropagation();
        var id = who.getAttribute("data-who");
        if (id === "apple" && d.handoff && d.appleURL) { d.handoff(d.appleURL); return; }
        st.sel = st.sel === id ? null : id;
        draw();
        if (st.sel) {
          var info = panel.querySelector(".hf-find-detail80");
          if (info && info.scrollIntoView) {
            try { info.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (err) {}
          }
        }
      }
    }

    overlay.addEventListener("click", onClick);
    overlay.addEventListener("error", function (e) {
      if (e.target && e.target.tagName === "IMG") e.target.style.display = "none";
    }, true);

    panel.addEventListener("input", function (e) {
      if (!e.target.hasAttribute("data-find-search")) return;
      st.query = e.target.value;
      st.sel = null;
      draw();
      var input = panel.querySelector("[data-find-search]");
      if (input) {
        input.focus();
        try { input.setSelectionRange(st.query.length, st.query.length); } catch (err) {}
      }
    });

    function refresh() {
      var active = panel.ownerDocument && panel.ownerDocument.activeElement;
      if (!st.configure && !(active && active.hasAttribute && active.hasAttribute("data-find-search"))) draw();
    }

    draw();
    layer.update = function (what) { if (what === "all") refresh(); };
    layer.minute = refresh;
    if (d.watch) d.watch(layer, function (id) { return /^(person|device_tracker|zone)\./.test(id); }, refresh);
    if (d.edgeClose) layer.down = d.edgeClose(layer);
    layer.setTab = function (i) {
      st.tab = Math.max(0, Math.min(2, i));
      st.sel = null;
      st.query = "";
      st.configure = false;
      st.editEntity = null;
      draw();
    };
  }

  RW.FindMy = { page: findMyPage };
})();