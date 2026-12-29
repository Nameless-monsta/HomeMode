/* HomeMode Web: the phone upload page (upload.html). Moved out of the page so a strict CSP (script-src 'self') allows it. */
(function () {
  "use strict";
  var P = window.RW && window.RW.Photos, $ = function (id) { return document.getElementById(id); };
  var status = $("status"), bar = $("bar"), fill = $("fill"), btn = $("btn"), input = $("file"), grid = $("grid"), busy = false;
  if (!P || !P.canUpload()) {
    btn.style.display = "none";
    $("hint").textContent = window.RW.tr("This browser can't choose photos. Add photos in Home Assistant's Media browser, under homeview_os.");
    return;
  }
  function say(t) { status.textContent = t; }
  function kb(b) { return b >= 1048576 ? (b / 1048576).toFixed(1) + window.RW.tr(" MB") : Math.max(1, Math.round(b / 1024)) + window.RW.tr(" KB"); }
  function go(files) {
    if (busy || !files || !files.length) return;
    busy = true; btn.className = "btn busy"; bar.style.display = "block"; fill.style.width = "0";
    var n = files.length;
    // each photo is made smaller here first (2400 px), then sent: "n of m", and the bytes of this one as they go
    P.addFiles(files, function (i, total, f, info) {
      var of = total > 1 ? " " + (i + 1) + " of " + total : "";
      say(!info || info.phase === "ready" ? window.RW.tr("Getting photo") + of + window.RW.tr(" ready\u2026") : window.RW.tr("Sending photo") + of + " \u00b7 " + kb(info.loaded || 0) + " of " + kb(info.total || 0));
      fill.style.width = Math.round(((i + f) / total) * 100) + "%";
    }).then(function (r) {
      busy = false; btn.className = "btn"; fill.style.width = "100%";
      setTimeout(function () { bar.style.display = "none"; }, 600);
      if (r.added && !r.failed) say(r.added === 1 ? window.RW.tr("1 photo added. It's on your display now.") : r.added + window.RW.tr(" photos added. They're on your display now."));
      else if (r.added) say(r.added + " added, " + r.failed + window.RW.tr(" couldn't be added. ") + (r.error || ""));
      else say(r.error || window.RW.tr("The photos couldn't be added."));
      refresh();
    });
    input.value = "";
  }
  function refresh() {
    var x = new XMLHttpRequest();
    x.open("GET", "photos/list?_=" + Date.now(), true);
    x.onreadystatechange = function () {
      if (x.readyState !== 4) return;
      var o = null; try { o = JSON.parse(x.responseText); } catch (e) {}
      if (!o || !o.photos) return;
      if (o.where && o.where !== "media") {
        // HomeMode on its own (no Home Assistant media folder): the photos are in HomeMode's own folder
        var sub = document.querySelector(".sub"), note = document.querySelector(".note");
        if (sub) sub.textContent = window.RW.tr("They're kept by HomeMode, in its own folder.");
        if (note) note.style.display = "none";
      }
      grid.innerHTML = o.photos.slice(0, 9).map(function (p) { return '<span style="background-image:url(' + p.thumb.replace(/[()'"\\]/g, "") + ')"></span>'; }).join("");
      if (!o.available) { say(o.reason || window.RW.tr("HomeMode can't keep photos yet. Update HomeMode, then restart it.")); btn.className = "btn busy"; input.disabled = true; }
    };
    x.send(null);
  }
  input.addEventListener("change", function () { go(input.files); });
  var drop = $("drop");
  drop.addEventListener("dragover", function (e) { e.preventDefault(); drop.className = "drop over"; });
  drop.addEventListener("dragleave", function () { drop.className = "drop"; });
  drop.addEventListener("drop", function (e) { e.preventDefault(); drop.className = "drop"; go(e.dataTransfer && e.dataTransfer.files); });
  refresh();
})();
