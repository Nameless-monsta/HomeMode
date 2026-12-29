/* HomeMode Web: the oldest iPads. Loaded first. Fills in what Safari on iOS 5–10 lacks (Promise, requestAnimationFrame,
   performance.now, Element.closest, Math.hypot / trunc, Function.bind, classList.toggle's second argument) and decides
   "classic" mode: iOS 10 and older (the original iPad on 5.1.1, iPad 2 / 3 / mini on 9.3.5, iPad 4 on 10.3.3), or any browser
   missing the basics. Classic mode keeps the look and swaps the costly parts: flat glass, pictures baked in advance, motion run
   by the compositor (CSS transitions) instead of script, Home Assistant over plain HTTP where websockets are too old. */
(function () {
  "use strict";
  var W = window;

  /* ---------- Promise (enough of Promises/A+ for this app: then, catch, resolve, reject, all) ---------- */
  if (typeof W.Promise !== "function") {
    var later = function (f) { setTimeout(f, 0); };
    var P = function (exec) {
      var self = this; self._s = 0; self._v = undefined; self._q = [];
      function settle(s, v) {
        if (self._s) return;
        if (s === 1 && v && (typeof v === "object" || typeof v === "function")) {
          var then; try { then = v.then; } catch (e) { settle(2, e); return; }
          if (typeof then === "function") { var done = false; try { then.call(v, function (x) { if (!done) { done = true; settle(1, x); } }, function (x) { if (!done) { done = true; settle(2, x); } }); } catch (e2) { if (!done) { done = true; settle(2, e2); } } return; }
        }
        self._s = s; self._v = v; var q = self._q; self._q = [];
        for (var i = 0; i < q.length; i++) run(q[i]);
      }
      function run(h) {
        later(function () {
          var f = self._s === 1 ? h.ok : h.no;
          if (typeof f !== "function") { (self._s === 1 ? h.res : h.rej)(self._v); return; }
          var r; try { r = f(self._v); } catch (e) { h.rej(e); return; }
          h.res(r);
        });
      }
      self._run = run;
      try { exec(function (v) { settle(1, v); }, function (v) { settle(2, v); }); } catch (e) { settle(2, e); }
    };
    P.prototype.then = function (ok, no) {
      var self = this;
      return new P(function (res, rej) { var h = { ok: ok, no: no, res: res, rej: rej }; if (self._s) self._run(h); else self._q.push(h); });
    };
    P.prototype["catch"] = function (no) { return this.then(null, no); };
    P.resolve = function (v) { return v instanceof P ? v : new P(function (r) { r(v); }); };
    P.reject = function (v) { return new P(function (r, j) { j(v); }); };
    P.all = function (list) {
      return new P(function (res, rej) {
        var out = [], left = list.length; if (!left) { res(out); return; }
        list.forEach(function (p, i) { P.resolve(p).then(function (v) { out[i] = v; if (--left === 0) res(out); }, rej); });
      });
    };
    W.Promise = P;
  }

  /* ---------- timing ---------- */
  var perf = W.performance || (W.performance = {});
  if (typeof perf.now !== "function") { var t0 = Date.now(); perf.now = function () { return Date.now() - t0; }; }
  if (!W.requestAnimationFrame) W.requestAnimationFrame = W.webkitRequestAnimationFrame || function (f) { var t = perf.now(), wait = Math.max(0, 16 - (t % 16.667)); return setTimeout(function () { f(perf.now()); }, wait); };
  if (!W.cancelAnimationFrame) W.cancelAnimationFrame = W.webkitCancelAnimationFrame || W.webkitCancelRequestAnimationFrame || function (id) { clearTimeout(id); };

  /* ---------- language ---------- */
  if (!Math.hypot) Math.hypot = function (a, b) { return Math.sqrt(a * a + b * b); };
  if (!Math.trunc) Math.trunc = function (v) { return v < 0 ? Math.ceil(v) : Math.floor(v); };
  if (!Function.prototype.bind) Function.prototype.bind = function (ctx) { var f = this, pre = Array.prototype.slice.call(arguments, 1); return function () { return f.apply(ctx, pre.concat(Array.prototype.slice.call(arguments))); }; };
  if (!Date.now) Date.now = function () { return new Date().getTime(); };

  /* ---------- DOM ---------- */
  var EP = W.Element && W.Element.prototype;
  if (EP && !EP.matches) EP.matches = EP.webkitMatchesSelector || EP.msMatchesSelector || function (s) { var all = (this.ownerDocument || document).querySelectorAll(s); for (var i = 0; i < all.length; i++) if (all[i] === this) return true; return false; };
  if (EP && !EP.closest) EP.closest = function (s) { var n = this; while (n && n.nodeType === 1) { if (n.matches(s)) return n; n = n.parentNode; } return null; };

  /* ---------- what kind of iPad ---------- */
  var RW = W.RW = W.RW || {};
  var q = {}; (location.search || "").replace(/^\?/, "").split("&").forEach(function (p) { if (p) { var kv = p.split("="); q[decodeURIComponent(kv[0])] = kv.length > 1 ? decodeURIComponent(kv[1]) : "1"; } });
  var m = navigator.userAgent.match(/OS (\d+)_\d+(?:_\d+)? like Mac OS X/);
  RW.ios = m ? +m[1] : null;
  var probe = document.createElement("div"); probe.style.display = "flex";
  var modernFlex = probe.style.display === "flex";
  RW.classic = q.classic === "1" || (q.classic !== "0" && ((RW.ios != null && RW.ios < 11) || typeof W.WebSocket === "undefined" || !modernFlex));
  RW.oldFlex = q.oldflex === "1" || !modernFlex;                         // iOS 5–8: only the 2009 box model (-webkit-box)
  // iOS 5 Safari speaks a draft websocket protocol that Home Assistant (and its ingress proxy) refuse: plain HTTP instead
  RW.transport = q.transport || ((RW.ios != null && RW.ios < 6) || typeof W.WebSocket === "undefined" ? "poll" : "ws");
  var root = document.documentElement;
  // iOS 8+ blend exactly (color-dodge) even in classic mode; iOS 5–7 can't, and take the wallpaper-tinted flat glass
  RW.blendOK = q.blend === "1" || (q.blend !== "0" && "mixBlendMode" in probe.style && !(RW.ios != null && RW.ios < 8));
  if (RW.blendOK) root.className += " blendok";
  if (RW.classic) root.className += " classic flat";
  if (RW.oldFlex) root.className += " oldflex";

  /** classList.toggle(name, on) (iOS 5–6 ignore the second argument). */
  RW.toggleClass = function (el, name, on) { if (on) el.classList.add(name); else el.classList.remove(name); };

  /** ISO 8601 times as Home Assistant sends them ("2026-11-06T07:00:00.123+00:00", "2026-11-06"), read without the browser's
      parser (old Safari reads offsets and dates without times inconsistently). Dates without a time are local midnight. */
  RW.date = function (s) {
    if (s instanceof Date) return s;
    if (typeof s === "number") return new Date(s);
    var r = /^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d)(?:\.(\d+))?)?\s*(Z|[+-]\d\d:?\d\d)?)?$/.exec(String(s || ""));
    if (!r) return new Date(s);
    if (r[4] == null) return new Date(+r[1], +r[2] - 1, +r[3]);
    var ms = r[7] ? +(r[7] + "00").slice(0, 3) : 0;
    if (!r[8]) return new Date(+r[1], +r[2] - 1, +r[3], +r[4], +r[5], +(r[6] || 0), ms);
    var t = Date.UTC(+r[1], +r[2] - 1, +r[3], +r[4], +r[5], +(r[6] || 0), ms);
    if (r[8] !== "Z") { var sign = r[8][0] === "-" ? -1 : 1, hh = +r[8].substr(1, 2), mm = +r[8].replace(":", "").substr(3, 2); t -= sign * (hh * 60 + mm) * 60000; }
    return new Date(t);
  };
})();
