/* HomeMode: Depth Effect (the Photos face): the subject of a photo, found on this device.
   js/depth-worker.js runs U²-Netp (a salient-object model: people, pets, objects) with ONNX Runtime Web on WebAssembly, off
   the main thread, offline: the picture never leaves the device. This module prepares one photo per request (letterboxed to
   320 x 320 for the inference, a small grey copy to refine edges against), turns the alpha that comes back into a mask
   picture the face draws in front of its clock (faces-extra.js, the same layer the shipped masks use), and caches it.
   Cache: by image identity (the photo entry's id) + model version + processing parameters; a small in-memory list of
   object URLs and IndexedDB records, both bounded, purged when photos are removed. One photo at a time; a request may
   be cancelled (its mask is still kept, it is just not delivered); a runtime that fails to load marks the device as
   unable until the next launch. The worker is closed after a quiet time (the runtime holds tens of MB), so a wall
   display keeps its memory. Nothing here runs on a device without WebAssembly or workers: the normal Photos face still
   works. ES5 (the worker's own runtime file needs a newer browser; that is the compatibility line). */
(function () {
  "use strict";
  var RW = window.RW; if (!RW || RW.Depth) return;
  var VERSION = "u2netp@rembg-v0.0.0|guide-r4-e2e3|edge12|640|1";   // weights + processing: any change makes old masks stale
  var INPUT = 320, SIDE = 640, MEM_MAX = 8, IDB_MAX = 150, IDLE_MS = 3 * 60 * 1000, GRACE_MS = 24 * 3600 * 1000;
  var DB = "hvDepth", STORE = "masks";
  var worker = null, ready = false, fail = null, busy = null, queue = [], idleT = null, mem = [], hits = { mem: 0, idb: 0, run: 0 }, last = null, jobs = 0;
  var dbp = null;

  function keyOf(ph) { return String(ph.id) + "|" + VERSION; }
  function now() { return Date.now(); }
  function memGet(key) {
    for (var i = 0; i < mem.length; i++) if (mem[i].key === key) { var e = mem.splice(i, 1)[0]; e.at = now(); mem.push(e); return e; }
    return null;
  }
  function memPut(e) { e.at = now(); mem.push(e); while (mem.length > MEM_MAX) revoke(mem.shift()); }
  function revoke(e) {
    if (e && e.url) { try { URL.revokeObjectURL(e.url); } catch (x) {} }
    if (e && e.url && RW.maskGridForget) { try { RW.maskGridForget(e.url); } catch (x2) {} }   // faces-extra.js: the grid cache goes with the mask
  }

  /* ---------- IndexedDB (optional: without it the memory list alone serves) ---------- */
  function db() {
    if (dbp) return dbp;
    try {
      var req = indexedDB.open(DB, 1);
      req.onupgradeneeded = function () { var d = req.result; if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE, { keyPath: "key" }); };
      dbp = new Promise(function (res, rej) { req.onsuccess = function () { res(req.result); }; req.onerror = function () { rej(req.error || new Error("no IndexedDB")); }; req.onblocked = function () { rej(new Error("blocked")); }; });
      dbp.catch(function () { dbp = null; });
    } catch (e) { dbp = null; }
    return dbp;
  }
  function tx(mode, fn) {
    var p = db(); if (!p) return Promise.resolve(null);
    return p.then(function (d) {
      return new Promise(function (res, rej) { var t = d.transaction(STORE, mode), st = t.objectStore(STORE), r = fn(st); t.oncomplete = function () { res(r && r.result !== undefined ? r.result : null); }; t.onerror = function () { rej(t.error); }; t.onabort = function () { rej(t.error || new Error("aborted")); }; });
    }).catch(function () { return null; });
  }
  function idbGet(key) { return tx("readonly", function (st) { return st.get(key); }); }
  function idbPut(rec) { return tx("readwrite", function (st) { st.put(rec); }); }
  function idbDel(key) { return tx("readwrite", function (st) { st.delete(key); }); }
  function record(e) { return { key: e.key, id: e.id, blob: e.blob, w: e.w, h: e.h, stats: e.stats, at: e.at }; }
  function entry(rec) { return { key: rec.key, id: rec.id, url: URL.createObjectURL(rec.blob), blob: rec.blob, w: rec.w, h: rec.h, stats: rec.stats, at: now() }; }

  /* ---------- the worker ---------- */
  function reason() { if (typeof WebAssembly === "undefined") return "nowasm"; if (!window.Worker) return "noworker"; return fail || null; }
  var pending = [];   // callbacks waiting for the one boot of the worker
  function flushPending(ok) { var l = pending; pending = []; l.forEach(function (cb) { cb(ok); }); }
  function ensureWorker(cb) {
    if (fail) { cb(false); return; }
    if (worker && ready) { cb(true); return; }
    pending.push(cb);
    if (pending.length > 1) return;   // one boot serves every request that came while it starts
    try { worker = new Worker("js/depth-worker.js"); } catch (e) { fail = "noworker"; flushPending(false); return; }
    var w = worker, settled = false, timer = setTimeout(function () { if (!settled) { settled = true; stop(); fail = "runtime"; flushPending(false); } }, 20000);
    w.onerror = function (ev) { settled = true; clearTimeout(timer); stop(); fail = "runtime"; console.warn("[depth] the runtime did not load:", ev && (ev.message || ev)); flushPending(false); };
    w.onmessage = function (ev) {
      var m = ev.data || {};
      if (m.type === "boot") { w.onerror = function (e2) { failed("runtime", e2 && e2.message); }; if (settled) return; settled = true; clearTimeout(timer); ready = true; flushPending(true); return; }
      if (m.type === "result") { done(m); return; }
      if (m.type === "error") { failed(/memory|alloc|out of/i.test(m.message || "") ? "error" : "model", m.message); }
    };
  }
  /** A job or the worker itself failed. Runtime/weights failures mark the device until the next launch; anything else is that photo's. */
  function failed(kind, message) {
    console.warn("[depth] " + kind, message || "");
    if (kind === "runtime" || kind === "model") { fail = kind; stop(); flushAll({ ok: false, reason: kind, message: message || "" }); return; }
    if (busy) finishJob(busy, { ok: false, reason: /memory|alloc|out of/i.test(message || "") ? "memory" : "error", message: message || "" });
  }
  function stop() { if (worker) { try { worker.terminate(); } catch (e) {} } worker = null; ready = false; clearTimeout(idleT); idleT = null; }
  function flushAll(res) { var q = queue.splice(0); q.forEach(function (it) { if (!it.h.cancelled) it.cb(res); }); if (busy) { var b = busy; busy = null; if (!b.cancelled) b.cb(res); } }

  /* ---------- requests ---------- */
  /** Asks for a photo's mask. cb(result) once: { ok, url, w, h, stats, cached } or { ok: false, reason, message }.
      The handle may be cancelled: the mask is still made and kept, it is just not delivered. */
  function request(ph, cb) {
    var h = { id: ph && ph.id, cancelled: false, cancel: function () { h.cancelled = true; } };
    if (!ph || !ph.id || !ph.url) { setTimeout(function () { cb({ ok: false, reason: "nophoto" }); }, 0); return h; }
    if (reason()) { setTimeout(function () { cb({ ok: false, reason: reason() }); }, 0); return h; }
    delete gone[ph.id];   // a photo that comes back (re-imported) is segmentable again: the delete only holds while it is gone
    var key = keyOf(ph), hit = memGet(key);
    if (hit) { hits.mem++; var e0 = hit; setTimeout(function () { if (!h.cancelled) cb(deliver(e0, "mem")); }, 0); return h; }
    idbGet(key).then(function (rec) {
      if (rec && rec.blob) {
        hits.idb++; var e = entry(rec); memPut(e); if (!h.cancelled) cb(deliver(e, "idb"));
        if (now() - (rec.at || 0) > GRACE_MS) { rec.at = now(); idbPut(rec); }
        return;
      }
      if (h.cancelled) return;
      queue.push({ ph: ph, key: key, h: h, cb: cb }); pump();
    });
    return h;
  }
  function deliver(e, cached) { last = { id: e.id, stats: e.stats, cached: cached }; return { ok: true, url: e.url, w: e.w, h: e.h, stats: e.stats, cached: cached }; }
  function pump() {
    if (busy || fail || document.hidden) return;
    for (var i = queue.length - 1; i >= 0; i--) if (queue[i].h.cancelled) queue.splice(i, 1);   // stale requests are dropped before they start
    if (!queue.length) return;
    // the job is reserved before the worker is waited for (one boot serves several requests; one job runs at a time), the
    // newest first: a face that moved on to another photo is served before the one before it
    var it = queue.pop(); busy = it;
    ensureWorker(function (ok) {
      if (!ok) { if (busy === it) { busy = null; if (!it.h.cancelled) it.cb({ ok: false, reason: reason() || "runtime" }); } return; }   // the boot failed: that photo is told
      clearTimeout(idleT); jobs++; hits.run++;
      prepare(it.ph.url, function (p) { if (!p) { finishJob(it, { ok: false, reason: "decode" }); return; } worker.postMessage({ type: "run", id: it.key, cw: p.cw, ch: p.ch, ox: p.ox, oy: p.oy, gw: p.gw, gh: p.gh, rgba: p.rgba, guide: p.guide }, [p.rgba.buffer, p.guide.buffer]); });
    });
  }
  function done(m) {
    var it = busy; busy = null;
    if (!it) { pump(); return; }
    if (it.h.cancelled || gone[it.ph.id]) { finishJob(it, { ok: false, reason: "deleted" }); return; }   // the photo went while it processed
    if (!m.ok) { finishJob(it, { ok: false, reason: (m.stats && m.stats.reason) || "nosubject", stats: m.stats }); return; }
    var n = m.w * m.h, c = document.createElement("canvas"), ctx, img, d, a = m.alpha, i;
    c.width = m.w; c.height = m.h; ctx = c.getContext("2d"); img = ctx.createImageData(m.w, m.h); d = img.data;
    for (i = 0; i < n; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255; d[i * 4 + 3] = a[i]; }
    ctx.putImageData(img, 0, 0);
    if (!c.toBlob) { finishJob(it, { ok: false, reason: "encode" }); return; }
    c.toBlob(function (blob) {
      if (!blob) { finishJob(it, { ok: false, reason: "encode" }); return; }
      var e = { key: it.key, id: it.ph.id, url: URL.createObjectURL(blob), blob: blob, w: m.w, h: m.h, stats: m.stats, at: now() };
      memPut(e); idbPut(record(e)).then(function () { purge(knownIds()); });
      finishJob(it, deliver(e, null));
    }, "image/png");
  }
  function finishJob(it, res) {
    if (busy === it) busy = null;   // one completion routine for the owning job: a decode, memory or suspend failure releases it
    if (!it.h.cancelled) { try { it.cb(res); } catch (e) { console.warn(e); } }
    idleT = setTimeout(stop, IDLE_MS); pump();
  }
  /** The inference copy (320 x 320, letterboxed, as RGBA) and the grey guide at the mask size. Null when the picture
      cannot be read here (a cross-origin one, a broken file). */
  function prepare(url, cb) {
    var img = new Image();
    img.onload = function () {
      try {
        var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height; if (!iw || !ih) { cb(null); return; }
        var k = Math.min(INPUT / iw, INPUT / ih), cw = Math.max(1, Math.round(iw * k)), ch = Math.max(1, Math.round(ih * k));
        var ox = (INPUT - cw) >> 1, oy = (INPUT - ch) >> 1;   // whole pixels, and the same in the worker's crop
        var c = document.createElement("canvas"); c.width = INPUT; c.height = INPUT; var x = c.getContext("2d");
        try { x.imageSmoothingQuality = "high"; } catch (e) {}
        x.drawImage(img, ox, oy, cw, ch);
        var rgba = new Uint8ClampedArray(x.getImageData(0, 0, INPUT, INPUT).data);
        var k2 = Math.min(1, SIDE / Math.max(iw, ih)), gw = Math.max(1, Math.round(iw * k2)), gh = Math.max(1, Math.round(ih * k2));
        var g = document.createElement("canvas"); g.width = gw; g.height = gh; var gx = g.getContext("2d");
        try { gx.imageSmoothingQuality = "medium"; } catch (e) {}
        gx.drawImage(img, 0, 0, gw, gh);
        var gd = gx.getImageData(0, 0, gw, gh).data, guide = new Uint8Array(gw * gh), i, j;
        for (i = 0, j = 0; i < gd.length; i += 4, j++) guide[j] = (gd[i] * 77 + gd[i + 1] * 150 + gd[i + 2] * 29) >> 8;
        cb({ cw: cw, ch: ch, ox: ox, oy: oy, gw: gw, gh: gh, rgba: rgba, guide: guide });
      } catch (e) { cb(null); }
    };
    img.onerror = function () { cb(null); };
    img.src = url;
  }

  /* ---------- housekeeping ---------- */
  var gone = {};   // photos deleted while a mask was in flight: their late results are discarded, never stored
  function cancelJobsFor(id) {
    for (var i = queue.length - 1; i >= 0; i--) if (queue[i].ph.id === id) queue.splice(i, 1)[0].h.cancelled = true;
    if (busy && busy.ph.id === id) busy.h.cancelled = true;   // done() checks it before committing the result
  }
  /** The masks of a photo are dropped with it (RW.Photos.remove / deleteLocal). */
  function forget(id) {
    gone[id] = true;
    cancelJobsFor(id);
    var pre = String(id) + "|";
    for (var i = mem.length - 1; i >= 0; i--) if (mem[i].id === id || String(mem[i].key).indexOf(pre) === 0) revoke(mem.splice(i, 1)[0]);
    var p = db(); if (!p) return Promise.resolve(0);
    return p.then(function (d) {
      return new Promise(function (res) { var n = 0, t = d.transaction(STORE, "readwrite"), st = t.objectStore(STORE), rq = st.openCursor(); rq.onsuccess = function () { var c = rq.result; if (!c) return; if (c.value && c.value.id === id) { c.delete(); n++; } c.continue(); }; t.oncomplete = function () { res(n); }; t.onerror = function () { res(n); }; });
    }).catch(function () { return 0; });
  }
  /** IndexedDB stays bounded and holds only photos that still exist: a record goes when its photo is gone for a day
      (media in a folder not listed right now get that day) or when the store is over its limit (oldest first). */
  function purge(ids) {
    var p = db(); if (!p) return Promise.resolve(0);
    var set = {}, cut = now() - GRACE_MS, hasList = !!(ids && ids.length);
    (ids || []).forEach(function (id) { set[id] = 1; });
    return p.then(function (d) {
      return new Promise(function (res) {
        var n = 0, all = [], t = d.transaction(STORE, "readwrite"), st = t.objectStore(STORE), rq = st.openCursor();
        rq.onsuccess = function () {
          var c = rq.result; if (!c) return;
          var r = c.value;
          if (r) { if (hasList && !set[r.id] && (r.at || 0) < cut) { c.delete(); n++; } else all.push({ key: r.key, at: r.at || 0 }); }
          c.continue();
        };
        t.oncomplete = function () { if (n) console.log("[depth] dropped " + n + " masks of removed photos"); if (all.length > IDB_MAX) all.sort(function (a, b) { return a.at - b.at; }).slice(0, all.length - IDB_MAX).forEach(function (x) { idbDel(x.key); }); res(n); };
        t.onerror = function () { res(0); };
      });
    }).catch(function () { return 0; });
  }
  function recordCount() {
    var p = db(); if (!p) return Promise.resolve(-1);
    return p.then(function (d) { return new Promise(function (res) { var n = 0, t = d.transaction(STORE, "readonly"), rq = t.objectStore(STORE).openCursor(); rq.onsuccess = function () { var c = rq.result; if (!c) return; n++; c.continue(); }; t.oncomplete = function () { res(n); }; t.onerror = function () { res(-1); }; }); }).catch(function () { return -1; });
  }
  function knownIds() {
    var P = RW.Photos;
    if (!P) return null;
    var out = [];
    try {
      (P.now ? P.now() : []).forEach(function (x) { out.push(x.id); });
      (P.localNow ? P.localNow() : []).forEach(function (x) { out.push(x.id); });
      Object.keys(RW.App.faceObjs || {}).forEach(function (k) { var f = RW.App.faceObjs[k], l = f && f.st && f.st.list; if (l) l.forEach(function (x) { out.push(x.id); }); });
      return out;
    } catch (e) { return out; }
  }
  function hookPhotos() {
    var P = RW.Photos; if (!P || P._hvDepthHooked) return; P._hvDepthHooked = true;
    ["remove", "deleteLocal"].forEach(function (n) { var f = P[n]; if (typeof f !== "function") return; P[n] = function (name) { return f.apply(this, arguments).then(function (r) { forget("local:" + name); return r; }, function (e) { throw e; }); }; });
    if (P.on) P.on(function () { setTimeout(function () { purge(knownIds()); }, 4000); });
  }

  var D = {
    VERSION: VERSION, INPUT: INPUT, SIDE: SIDE,
    request: request, forget: forget, purge: purge,
    /** Whether the segmentation can run here; null when it can, else a reason code (nowasm, noworker, runtime, model). */
    supported: function () { return reason(); },
    state: function () { return { supported: !reason(), reason: reason(), ready: ready, busy: !!busy, queued: queue.length, cached: mem.length, hits: hits, jobs: jobs, last: last, idb: !!dbp }; },
    /** Closes the worker now (memory; the page going away). */
    release: function () { stop(); },
    _test: { forget: forget, memCount: function () { return mem.length; }, purgeNow: function () { return purge(knownIds()); }, recordCount: recordCount, clearMemory: function () { while (mem.length) revoke(mem.shift()); } }
  };
  RW.Depth = D;
  window.addEventListener("pagehide", function () {
    if (busy) { var it = busy; finishJob(it, { ok: false, reason: "suspend" }); }   // the queue survives; pump() restarts it on return
    stop();
  });
  document.addEventListener("visibilitychange", function () { if (document.hidden) { if (!busy && worker) stop(); } else pump(); });
  (function wait() { if (RW.Photos) hookPhotos(); else setTimeout(wait, 500); })();
})();
