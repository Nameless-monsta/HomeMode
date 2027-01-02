/* HomeMode: Depth Effect worker (js/homeview-depth.js sends it one photo at a time).
   Runs U²-Netp (salient object detection: people, pets, objects) with ONNX Runtime Web on WebAssembly, off the main
   thread, entirely on this device: nothing leaves it. Input: the photo letterboxed to 320 x 320 and normalised as
   U-2-Net's own data loader does (ImageNet mean and deviation). Output: the model's probability map, min-max
   normalised over the photo, cropped back from the letterbox, enlarged to the mask size, refined against the photo
   itself (a guided filter: edges follow the picture's edges), small specks dropped, a soft edge kept. The main thread
   turns the alpha it returns into a mask picture and caches it.
   Vendor files and licences: www/vendor/ort-1.18.0 (MIT, Microsoft), www/vendor/u2netp (Apache-2.0, U-2-Net).
   The worker's own code is ES5; the runtime file it loads needs Safari 13.1 / Chrome 80 or newer (homeview-depth.js
   keeps every other part of HomeMode independent of it). */
"use strict";
importScripts("../vendor/ort-1.18.0/ort.min.js");   // a runtime file this browser cannot parse ends the worker before anything runs
var ort = self.ort;
ort.env.wasm.numThreads = 1;   // no SharedArrayBuffer and no COOP/COEP headers needed: one core is enough for one photo
ort.env.wasm.wasmPaths = "../vendor/ort-1.18.0/";   // ort-wasm.wasm (every WebAssembly) or ort-wasm-simd.wasm where SIMD exists
var MODEL = "../vendor/u2netp/u2netp.onnx", INPUT = 320, MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
var RADIUS = 4, EPS = 2e-3, EDGE = 12, MIN_AREA = 0.02, MIN_CONF = 0.55, KEEP_SHARE = 0.08, MIN_KEEP = 0.002;
var session = null, loading = null;

function post(o, transfer) { self.postMessage(o, transfer || []); }

/** Box means of a picture over a (2r + 1) square by integral image: one pass per picture, O(1) per pixel. */
function boxMean(src, w, h, r) {
  var iw = w + 1, ih = h + 1, ii = new Float64Array(iw * ih), out = new Float32Array(w * h), x, y, s;
  for (y = 0; y < h; y++) { s = 0; for (x = 0; x < w; x++) { s += src[y * w + x]; ii[(y + 1) * iw + (x + 1)] = ii[y * iw + (x + 1)] + s; } }
  for (y = 0; y < h; y++) {
    var y0 = Math.max(0, y - r), y1 = Math.min(h - 1, y + r);
    for (x = 0; x < w; x++) {
      var x0 = Math.max(0, x - r), x1 = Math.min(w - 1, x + r);
      out[y * w + x] = (ii[(y1 + 1) * iw + (x1 + 1)] - ii[y0 * iw + (x1 + 1)] - ii[(y1 + 1) * iw + x0] + ii[y0 * iw + x0]) / ((x1 - x0 + 1) * (y1 - y0 + 1));
    }
  }
  return out;
}
function product(a, b) { var out = new Float32Array(a.length); for (var i = 0; i < out.length; i++) out[i] = a[i] * b[i]; return out; }
/** Guided filter (He, Sun, Tang 2010): p filtered so that its edges follow the guide I wherever I has edges and stay
    smooth where I is flat. The radius is a few pixels of the mask, so a strand of hair is followed and noise is not. */
function guided(guide, p, w, h) {
  var n = w * h, mI = boxMean(guide, w, h, RADIUS), mp = boxMean(p, w, h, RADIUS);
  var cII = boxMean(product(guide, guide), w, h, RADIUS), cIp = boxMean(product(guide, p), w, h, RADIUS);
  var a = new Float32Array(n), b = new Float32Array(n), q = new Float32Array(n), i;
  for (i = 0; i < n; i++) { a[i] = (cIp[i] - mI[i] * mp[i]) / (Math.max(0, cII[i] - mI[i] * mI[i]) + EPS); b[i] = mp[i] - a[i] * mI[i]; }
  var ma = boxMean(a, w, h, RADIUS), mb = boxMean(b, w, h, RADIUS);
  for (i = 0; i < n; i++) q[i] = Math.min(1.5, Math.max(-0.5, ma[i] * guide[i] + mb[i]));
  return q;
}
/** Bilinear enlargement of src (sw x sh) to w x h. */
function enlarge(src, sw, sh, w, h) {
  var out = new Float32Array(w * h), xr = sw / w, yr = sh / h, x, y;
  for (y = 0; y < h; y++) {
    var sy = Math.min(sh - 1, (y + 0.5) * yr - 0.5), y0 = Math.max(0, Math.floor(sy)), y1 = Math.min(sh - 1, y0 + 1), fy = sy - y0;
    for (x = 0; x < w; x++) {
      var sx = Math.min(sw - 1, (x + 0.5) * xr - 0.5), x0 = Math.max(0, Math.floor(sx)), x1 = Math.min(sw - 1, x0 + 1), fx = sx - x0;
      var i00 = y0 * sw + x0, i01 = y0 * sw + x1, i10 = y1 * sw + x0, i11 = y1 * sw + x1;
      out[y * w + x] = (src[i00] * (1 - fx) + src[i01] * fx) * (1 - fy) + (src[i10] * (1 - fx) + src[i11] * fx) * fy;
    }
  }
  return out;
}
/** The connected components (8 neighbours) of q > 0.5, largest first: arrays of pixel indexes. */
function components(bin, w, h) {
  var seen = new Uint8Array(w * h), stack = new Int32Array(w * h), list = [], n = w * h, i, dy, dx;
  for (i = 0; i < n; i++) {
    if (seen[i] || !bin[i]) continue;
    var top = 0, pxs = []; stack[top++] = i; seen[i] = 1;
    while (top) {
      var p = stack[--top], px = p % w, py = (p / w) | 0; pxs.push(p);
      for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        var nx = px + dx, ny = py + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        var q = ny * w + nx; if (!seen[q] && bin[q]) { seen[q] = 1; stack[top++] = q; }
      }
    }
    list.push(pxs);
  }
  list.sort(function (a, b) { return b.length - a.length; });
  return list;
}

function ensureSession() {
  if (session) return Promise.resolve(session);
  if (loading) return loading;
  loading = ort.InferenceSession.create(MODEL, { executionProviders: ["wasm"], graphOptimizationLevel: "all" }).then(function (s) { session = s; return s; }, function (e) { loading = null; throw e; });
  return loading;
}

async function run(m) {
  var t0 = Date.now();
  var s = await ensureSession(), tLoad = Date.now() - t0;
  // the tensor: letterboxed, ImageNet-normalised, the margin at the mean (neutral grey: no synthetic edge)
  // the photo's place in the square (whole pixels: the main thread drew it there, homeview-depth.js prepare())
  var N = INPUT * INPUT, data = new Float32Array(N * 3), rgba = m.rgba, ox = m.ox | 0, oy = m.oy | 0, x, y, c;
  for (y = 0; y < INPUT; y++) for (x = 0; x < INPUT; x++) {
    var inside = x >= ox && y >= oy && x < ox + m.cw && y < oy + m.ch, i = y * INPUT + x;
    for (c = 0; c < 3; c++) data[c * N + i] = inside ? ((rgba[i * 4 + c] / 255) - MEAN[c]) / STD[c] : 0;
  }
  var feeds = {}; feeds[s.inputNames[0]] = new ort.Tensor("float32", data, [1, 3, INPUT, INPUT]);
  var t1 = Date.now();
  var out = await s.run(feeds), pred = out[s.outputNames[0]].data, tInfer = Date.now() - t1;
  // min-max over the photo itself (the letterbox margin is not the photo's), as rembg does
  var ma = -1e9, mi = 1e9, v;
  for (y = 0; y < m.ch; y++) for (x = 0; x < m.cw; x++) { v = pred[(y + oy) * INPUT + x + ox]; if (v > ma) ma = v; if (v < mi) mi = v; }
  var scale = 1 / Math.max(ma - mi, 1e-6), crop = new Float32Array(m.cw * m.ch);
  for (y = 0; y < m.ch; y++) for (x = 0; x < m.cw; x++) crop[y * m.cw + x] = (pred[(y + oy) * INPUT + x + ox] - mi) * scale;
  var up = enlarge(crop, m.cw, m.ch, m.gw, m.gh), n = m.gw * m.gh, guide = new Float32Array(n), k;
  for (k = 0; k < n; k++) guide[k] = m.guide[k] / 255;
  var t2 = Date.now();
  var q = guided(guide, up, m.gw, m.gh), bin = new Uint8Array(n), on = 0;
  for (k = 0; k < n; k++) { bin[k] = q[k] > 0.5 ? 1 : 0; on += bin[k]; }
  var comps = components(bin, m.gw, m.gh), main = comps.length ? comps[0].length : 0, conf = 0, keptN = 0;
  // the main subject and anything comparable with it (two people, a pair of shoes); specks go
  var keep = comps.filter(function (cx) { return cx.length >= main * KEEP_SHARE && cx.length >= n * MIN_KEEP; });
  if (on) { for (k = 0; k < n; k++) if (bin[k]) conf += up[k]; conf /= on; }   // how sure the model is inside what it found
  var ok = main >= n * MIN_AREA && conf >= MIN_CONF, alpha = new Uint8Array(n), kept = 0;
  if (ok) {
    keep.forEach(function (cx) { for (var j = 0; j < cx.length; j++) { var p = cx[j]; alpha[p] = Math.round(255 / (1 + Math.exp(-(q[p] - 0.5) * EDGE))); kept++; } keptN++; });   // a soft edge of a few pixels, no staircase
  }
  var t3 = Date.now();
  post({ type: "result", id: m.id, ok: ok, alpha: alpha, w: m.gw, h: m.gh,
    stats: { area: main / n, kept: kept / n, confidence: conf, components: comps.length, keptComponents: keptN, reason: ok ? null : (main < n * MIN_AREA ? "nosubject" : "lowconfidence"),
      ms: { load: tLoad, prepare: t1 - t0, infer: tInfer, refine: t2 - t1, clean: t3 - t2, total: t3 - t0 }, simd: !!ort.env.wasm.simd } }, [alpha.buffer]);
}

self.onmessage = function (e) {
  var m = e.data || {};
  if (m.type === "ping") { post({ type: "pong", ready: !!session, simd: !!ort.env.wasm.simd }); return; }
  if (m.type !== "run") return;
  run(m).catch(function (err) { post({ type: "error", id: m.id, message: String(err && err.message || err).slice(0, 200) }); });
};
post({ type: "boot" });
