/* HomeMode Web: "Add to Home Screen" hint. The first time HomeMode opens in Safari (not from a Home Screen icon, and not inside Home
   Assistant's sidebar), a small bubble points at Safari's Share button: "Tap Share, then Add to Home Screen". Shown once, one tap
   to dismiss, and gone by itself after 25 s. It waits for the welcome screens to close. Also step 2 of the hosted (website) flow.
   ?a2hs=1 shows it whatever was seen before (screenshots). */
(function () {
  "use strict";
  var RW = window.RW, px = RW.px, icon = RW.icon;
  var KEY = "a2hs.seen";

  function standalone() {
    if (navigator.standalone === true) return true;
    try { if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) return true; } catch (e) {}
    try { if (window.matchMedia && window.matchMedia("(display-mode: fullscreen)").matches) return true; } catch (e2) {}
    return false;
  }
  function inFrame() { try { return window.top !== window.self; } catch (e) { return true; } }
  var ua = navigator.userAgent || "", phone = /iPhone|iPod/.test(ua);
  // iPadOS 13 and later says "Macintosh" but has touch
  var iPad = /iPad/.test(ua) || (/Macintosh/.test(ua) && (navigator.maxTouchPoints || 0) > 1);
  var apple = phone || iPad, safari = apple && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua), safariVer = +((ua.match(/Version\/(\d+)/) || [])[1] || 0);

  /** Where Share is: iPhone at the bottom; iPad on iOS 5–6 left of the address bar; iPad on iOS 7 and later at the top right. */
  function place() {
    if (phone) return "bottom";
    if (RW.ios && RW.ios < 7) return "topleft";
    return "topright";
  }
  function show(force) {
    // not in test and screenshot runs (?demo=1), only where a person opens the page
    // inside Home Assistant's sidebar Add to Home Screen would save Home Assistant, not HomeMode: offer the way to full screen instead
    if (!force && inFrame() && apple && !RW.load(KEY + ".ha", false) && !(RW.params && RW.params.demo) && !(RW.Home && RW.Home.ha && RW.Home.ha.fake)) { fullScreenTip(); return; }
    if (!force && (RW.load(KEY, false) || standalone() || inFrame() || !apple || (RW.params && RW.params.demo))) return;
    if (document.querySelector(".a2hs")) return;
    var where = place(), el = RW.el("div", "a2hs " + where);
    var text = safari ? window.RW.tr("Tap ") + icon("square.and.arrow.up", RW.n(26)) + window.RW.tr(" Share, then <b>Add to Home Screen</b>") : window.RW.tr("Open this page in Safari, then tap Share → <b>Add to Home Screen</b>");
    if (safari && safariVer >= 26) text += '<div class="a2hs-sub" style="font-size:' + px(17) + window.RW.tr('">If you don\'t see Share, tap ⋯ first.</div>');
    el.innerHTML = '<div class="a2hs-box" style="font-size:' + px(19) + ';padding:' + px(12) + ' ' + px(46) + ' ' + px(12) + ' ' + px(16) + ';border-radius:' + px(16) + ';max-width:' + px(380) + '">' +
      '<div class="a2hs-t">' + text + '</div><div class="a2hs-x" data-a2hs-close="1" style="width:' + px(40) + ';height:' + px(40) + ';right:' + px(6) + ';top:' + px(6) + '">' + icon("xmark", RW.n(16)) + '</div></div>' +
      '<div class="a2hs-arrow" style="border-width:' + px(14) + '"></div>';
    // top right: the box sits left of the welcome's Skip button, its arrow up toward Safari's Share (about 120 px from the right edge)
    var right = where === "topright" ? Math.max(170 / RW.S, 170) : 0;
    // never off the screen's edge (a 375 px phone put it 33 points past the left edge)
    var bw = Math.min(400, RW.W - 24), bx = where === "topleft" ? RW.W * 0.12 : where === "topright" ? RW.W - right - bw : RW.W / 2 - bw / 2;
    bx = Math.max(12, Math.min(bx, RW.W - bw - 12));
    RW.box(el, bx, where === "bottom" ? RW.H - 130 : 12, bw);
    document.getElementById("stage").appendChild(el);
    RW.save(KEY, true);   // shown once, even if it isn't dismissed
    var gone = false;
    function close() { if (gone) return; gone = true; el.style.opacity = 0; setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 300); }
    el.addEventListener("click", function (e) { e.stopPropagation(); close(); });
    // it stays while the welcome is open (both screens, and through Skip), then 12 s more
    // and never over a page's title: it goes as soon as a page or Settings opens
    var other = function () { var L = (RW.App && RW.App.layers) || []; for (var i = 0; i < L.length; i++) if (L[i].name !== "setup") return true; return false; };
    (function later() { setTimeout(function () { if (gone) return; if (other()) { close(); return; } if (RW.Setup && RW.Setup.layer) { later(); return; } setTimeout(close, 12000); (function watch() { setTimeout(function () { if (gone) return; if (other()) close(); else watch(); }, 700); })(); }, 700); })();
    RW.A2HS.close = close;
  }
  /** In Home Assistant's sidebar: "Use HomeMode full screen" opens Settings → Use on Another iPad → This iPad. Once per browser. */
  function fullScreenTip() {
    if (document.querySelector(".a2hs")) return;
    var el = RW.el("div", "a2hs bottom");
    el.innerHTML = '<div class="a2hs-box" style="font-size:' + px(20) + ';padding:' + px(14) + ' ' + px(46) + ' ' + px(14) + ' ' + px(18) + ';border-radius:' + px(16) + ';max-width:' + px(460) + '">' +
      window.RW.tr('<div class="a2hs-t"><b>Put HomeMode on This iPad\u2019s Home Screen</b>: full screen, on its own icon. Tap here.</div><div class="a2hs-x" style="width:') + px(40) + ';height:' + px(40) + ';right:' + px(6) + ';top:' + px(6) + '">' + icon("xmark", RW.n(16)) + '</div></div>';
    RW.box(el, RW.W / 2 - 240, RW.H - 140, 480);
    document.getElementById("stage").appendChild(el);
    RW.save(KEY + ".ha", true);
    var gone = false;
    function close() { if (gone) return; gone = true; el.style.opacity = 0; setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 300); }
    el.addEventListener("click", function (e) { e.stopPropagation(); var x = e.target.closest ? e.target.closest(".a2hs-x") : null; close(); if (!x && RW.Settings) RW.Settings.open("oldipad"); });
    setTimeout(close, 20000);
  }
  RW.A2HS = { show: show, standalone: standalone, close: function () {} };

  // from the moment the page opens, over the welcome screens too (it sits above every layer)
  setTimeout(function () { show(!!(RW.params && RW.params.a2hs)); }, 600);
})();
