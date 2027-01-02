/* HomeMode connection recovery panel (1.2.0 WIP2, the iPadOS 15 connection investigation; WIP2.1: after prior success too).
   If the display has not gone live roughly 15 seconds after start, this shows a compact panel: which connection stage is stuck,
   a Retry button, and Copy Diagnostics (selectable text when the clipboard is unavailable). It hides itself once the display is
   live — and after a *sustained* outage following earlier success it comes back with a "Connection lost" title and the same
   stage reason (a transient drop is still left to the automatic reconnect and the stale marker; the panel only appears when the
   display has now been without a live connection for the whole window).
   The panel is deliberately standalone: inline styles, no app CSS, no shell, so it still works while the connection code
   itself is the thing that is failing. Diagnostics are stage, timings, retry counts and sanitised status codes only. */
(function () {
  "use strict";
  var RW = window.RW;
  var PANEL_MS = 15000, TICK_MS = 2000;
  var Panel = RW.Recovery = { el: null, shown: false, everLive: false, diag: "", t: null, area: null };

  function ha() { return RW.Home && RW.Home.ha; }
  function live() { var h = ha(); return !!(h && h.live) || !!(RW.Home && RW.Home.connected); }

  function stageReason(h) {
    var stage = h && h.stage, reason = h && h.reason || "";
    if (reason === "http 404" || reason === "no ha") return RW.tr("This display could not reach the HomeMode add-on.");
    if (stage === "config" || reason === "network" || /^http /.test(reason)) return RW.tr("This display could not reach the HomeMode add-on.");
    if (stage === "socket" || reason === "websocket" || reason === "open") return RW.tr("This browser could not open the connection to the add-on.");
    if (stage === "auth" || reason === "auth") return RW.tr("The connection opened, but Home Assistant did not sign in.");
    if (stage === "load" || reason === "rejected" || reason === "silent") return RW.tr("Home Assistant connected, but the first data did not arrive.");
    return RW.tr("The connection is still being retried in the background.");
  }

  /** The sanitised diagnostics line (see HA.prototype.diag in data.js: nothing here carries a URL, token or household data). */
  function diagText() {
    var h = ha(), d = h && h.diag ? h.diag() : null;
    if (!d) return "HomeMode " + (RW.version || "") + " · no connection state";
    return [d.app, d.engine, d.launch].join(" · ") +
      "\nstage " + d.stage + " " + Math.round(d.stageMs / 1000) + "s · boot " + Math.round(d.bootMs / 1000) + "s" +
      "\nattempts " + d.attempts + " (open " + d.failedOpens + ", auth " + d.failedAuths + ", missed " + d.missed + ") · reason " + d.reason +
      "\nlive " + d.live + " · " + d.transport;
  }

  function copy(text, done) {
    function fallback() {   // no clipboard: selectable text on screen, already selected
      Panel.area.style.display = "block";
      try { Panel.area.select(); } catch (e) {}
      done(false);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
    } else if (document.queryCommandSupported && document.queryCommandSupported("copy")) {
      var ta = Panel.area; ta.style.display = "block"; ta.value = text;
      try { ta.select(); ta.setSelectionRange(0, text.length); done(document.execCommand("copy")); } catch (e) { fallback(); }
    } else fallback();
  }

  function build() {
    var el = document.createElement("div");
    el.setAttribute("role", "alertdialog");
    el.setAttribute("aria-label", RW.tr(everLive() ? "Connection lost" : "Can't reach Home Assistant"));
    el.style.cssText = "position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2147483000;max-width:78%;min-width:340px;" +
      "background:rgba(28,28,30,.92);color:#fff;border-radius:18px;padding:22px 26px;font:500 17px -apple-system,'Helvetica Neue',Arial,sans-serif;" +
      "text-align:center;-webkit-backdrop-filter:blur(12px);box-shadow:0 12px 40px rgba(0,0,0,.5)";
    var title = document.createElement("div");
    title.style.cssText = "font-size:20px;font-weight:600;margin-bottom:10px";
    title.textContent = RW.tr(everLive() ? "Connection lost" : "Can't reach Home Assistant");
    var why = document.createElement("div");
    why.style.cssText = "opacity:.85;line-height:1.45;margin-bottom:6px";
    var note = document.createElement("div");
    note.style.cssText = "opacity:.55;font-size:14px;margin-bottom:16px";
    note.textContent = RW.tr("HomeMode keeps retrying in the background.");
    var row = document.createElement("div");
    row.style.cssText = "display:flex;gap:10px;justify-content:center;margin-bottom:6px";
    function btn(label, primary) {
      var b = document.createElement("button");
      b.type = "button"; b.textContent = label;
      b.style.cssText = "min-width:120px;height:44px;border-radius:22px;border:0;font:600 16px -apple-system,'Helvetica Neue',Arial,sans-serif;padding:0 20px;" +
        (primary ? "background:#0a84ff;color:#fff" : "background:rgba(255,255,255,.16);color:#fff");
      return b;
    }
    var retry = btn(RW.tr("Retry"), true);
    retry.addEventListener("click", function () {
      var h = ha();
      if (h && h.resume) h.resume(); else location.reload();
    });
    var copyBtn = btn(RW.tr("Copy Diagnostics"), false);
    copyBtn.addEventListener("click", function () {
      copy(Panel.diag, function (ok) { copyBtn.textContent = ok ? RW.tr("Diagnostics copied") : RW.tr("Diagnostics"); });
    });
    row.appendChild(retry); row.appendChild(copyBtn);
    var area = document.createElement("textarea");
    area.readOnly = true;
    area.style.cssText = "display:none;width:100%;height:110px;margin-top:10px;border-radius:10px;border:1px solid rgba(255,255,255,.25);" +
      "background:rgba(0,0,0,.35);color:rgba(255,255,255,.85);font:12px ui-monospace,Menlo,monospace;box-sizing:border-box";
    var close = document.createElement("div");
    close.textContent = "×";
    close.setAttribute("role", "button");
    close.setAttribute("aria-label", RW.tr("Close"));
    close.style.cssText = "position:absolute;right:12px;top:4px;font-size:22px;opacity:.5;cursor:pointer;padding:2px 8px";
    close.addEventListener("click", function () { Panel.hide(); });
    el.appendChild(close); el.appendChild(title); el.appendChild(why); el.appendChild(note); el.appendChild(row); el.appendChild(area);
    document.body.appendChild(el);
    Panel.el = el; Panel.why = why; Panel.area = area;
  }

  Panel.show = function () {
    if (Panel.shown) return;
    var h = ha();
    if (!h) return;   // no connection code at all: the early-start path in index.html covers that
    if (!Panel.el) build();
    else {   // the title says which case this is: never live, or lost after being live
      var t = Panel.el.querySelector("div");
      if (t) t.textContent = RW.tr(everLive() ? "Connection lost" : "Can't reach Home Assistant");
    }
    Panel.diag = diagText();
    Panel.why.textContent = stageReason(h);
    Panel.area.value = Panel.diag;
    Panel.el.style.display = "block";
    Panel.shown = true;
  };
  Panel.hide = function () {
    Panel.shown = false;
    if (Panel.el) Panel.el.style.display = "none";
  };

  function everLive() { return Panel.everLive || !!(ha() && ha().everLive); }
  function tick() {
    if (live()) { Panel.everLive = true; if (Panel.shown) Panel.hide(); return; }
    // 1.2.0 WIP2.1: a drop after being live shows the same panel with a "Connection lost" title once it too has lasted
    // the window (transient drops — the automatic reconnect covers them well inside 15 s — never get this far).
    Panel.everLive = everLive();   // the poll may have missed the live window: the connection layer did not
    var boot = RW.bootTime || 0;
    if (boot && Date.now() - boot >= PANEL_MS) Panel.show();
    else if (!boot && Date.now() - START >= PANEL_MS) Panel.show();   // even the shell never finished: show it over whatever is on screen
    if (Panel.shown) { Panel.diag = diagText(); Panel.why.textContent = stageReason(ha()); Panel.area.value = Panel.diag; }
  }
  var START = Date.now();
  Panel.t = setInterval(tick, TICK_MS);
})();
