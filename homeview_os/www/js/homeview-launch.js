/* Display the launch wordmark once per document load, even on a cached reload. */
(function () {
  "use strict";
  var el = document.getElementById("hv-launch"), finishing = false;
  if (!el) return;
  var painted = false, ready = false, paintedAt = 0, frame = window.requestAnimationFrame || function(fn){setTimeout(fn,16);};
  var fallback = setTimeout(function(){ ready = true; finish(); }, 5000);
  function finish() {
    ready = true;
    if (!painted || finishing) return;
    finishing = true; clearTimeout(fallback);
    setTimeout(function () {
      el.classList.add("hv-launch-leave");
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 260);
    }, Math.max(0, 1400 - (Date.now() - paintedAt)));
  }
  window.HVLaunch = {finish: finish};
  frame(function(){ frame(function(){ painted = true; paintedAt = Date.now(); if (ready) finish(); }); });
})();
