/* HomeMode Web: your own photos (RW.Photos). They live in Home Assistant's own media folder, in HomeMode (the add-on maps it,
   rehome/rehome_photos.py serves it), so they stay in the home and show in Home Assistant's Media browser too. The Photos face
   can show them, or any album Home Assistant's media sources have (its media folders, Google Photos with that integration).

   RW.Photos.list()      -> Promise of [{ url, thumb, name, w, h, album, id, cover, sample }], for the Photos face's source;
                            with the sample home's photos (RW.demoPhotoCount() of them) after your own when the home is the sample (Home.ha.fake)
   RW.Photos.now()       -> the same list, at once (the last one loaded; it starts loading on first use)
   RW.Photos.on(fn)      -> fn(list) whenever the list changes; returns a function that stops it
   RW.Photos.pick()      -> opens the file picker, shrinks the photos here (2400 px, JPEG 0.85) and uploads them; Promise of
                            { added, failed }. iOS 5 Safari can't choose files: RW.Photos.canUpload() is false there
   RW.Photos.wantsPrompt() -> true when a real home has no photos of its own and no Home Assistant album is chosen: the Photos
                            face and the photo tile then show "Add Photo Here" (RW.Photos.on fires when this changes)
   RW.Photos.prompt(rect)  -> opens Settings → Photos at its add choices (from that rectangle, if given)
   RW.Photos.canStore()  -> false when the server has nowhere to keep photos; RW.Photos.reason() then says why and what to do
   RW.Photos.fromPhone() -> a sheet with a QR code of the add-on's own upload page (www/upload.html), through Home Assistant
   RW.Photos.remove(name)-> Promise; deletes one of your photos (not a sample)
   Settings → Photos (RW.registerSettingsPage): the add choices (From This iPad, From Your Phone, From a Home Assistant Album),
   the face's source, and the grid with delete.
   Also loaded by upload.html (the phone page) for shrink() and upload(): the parts that need the app check for it.
   Plain ES5 for old Safari. */
(function () {
  "use strict";
  var RW = window.RW = window.RW || {};
  var inApp = !!(RW.App && RW.el);
  var onUploadPage = /upload\.html$/.test(location.pathname);

  /* ---------- the phone's link lands here: /app/<slug>/upload in Home Assistant's frame, or ?upload=1 on the direct port ---------- */
  if (inApp && !onUploadPage) {
    var goUpload = /(^|[?&])upload=1(&|$)/.test(location.search.slice(1));
    try { if (!goUpload && window.parent !== window && /\/upload\/?$/.test(window.parent.location.pathname)) goUpload = true; } catch (e0) {}
    if (goUpload) { RW.leaving = true; location.replace("upload.html"); }
  }

  var P = RW.Photos = {};
  // 2400 px on the long side (a 12 MP photo comes out about 1/4 the pixels, 500–900 KB), JPEG 0.85, a 360 px thumbnail at 0.8
  var MAX_SIDE = 2400, QUALITY = 0.85, THUMB_SIDE = 360;
  // what the server said last: whether it can keep photos, where (media, data, custom) and, if it can't, why
  var server = { available: true, slug: null, loaded: false };

  /* ================= shrinking (the browser does it: Python's standard library can't) ================= */
  // a 2 × 1 JPEG tagged "rotate 90°": a browser that turns photos by their EXIF tag on its own loads it 1 × 2
  var ORIENT_TEST = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/4QAiRXhpZgAATU0AKgAAAAgAAQESAAMAAAABAAYAAAAAAAD/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2P/wAARCAABAAIDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDFoooryz7w/9k=";
  var autoOrient = null;
  function whenOrientKnown(cb) {
    if (autoOrient !== null) { cb(autoOrient); return; }
    var im = new Image(), done = false;
    function fin(v) { if (done) return; done = true; autoOrient = v; cb(v); }
    im.onload = function () { fin(im.width === 1 && im.height === 2); };
    im.onerror = function () { fin(false); };
    setTimeout(function () { fin(false); }, 1500);
    im.src = ORIENT_TEST;
  }
  /** The EXIF orientation (1–8) from a JPEG's first 128 KB; 1 when there is none. */
  function readOrientation(file, cb) {
    if (!window.FileReader || !file.slice && !file.webkitSlice) { cb(1); return; }
    var r = new FileReader();
    r.onload = function () {
      try {
        var v = new DataView(r.result), n = v.byteLength, i = 2;
        if (v.getUint16(0) !== 0xFFD8) { cb(1); return; }
        while (i + 4 < n) {
          var mk = v.getUint16(i), len = v.getUint16(i + 2);
          if (mk === 0xFFE1 && v.getUint32(i + 4) === 0x45786966) {
            var t = i + 10, le = v.getUint16(t) === 0x4949, ifd = t + v.getUint32(t + 4, le), cnt = v.getUint16(ifd, le);
            for (var k = 0; k < cnt; k++) { var e = ifd + 2 + k * 12; if (v.getUint16(e, le) === 0x0112) { cb(v.getUint16(e + 8, le) || 1); return; } }
            cb(1); return;
          }
          if ((mk & 0xFF00) !== 0xFF00 || mk === 0xFFDA) break;
          i += 2 + len;
        }
      } catch (e) {}
      cb(1);
    };
    r.onerror = function () { cb(1); };
    r.readAsArrayBuffer((file.slice || file.webkitSlice).call(file, 0, 131072));
  }
  function isHEIC(file) { return /^image\/hei[cf]/i.test(file.type || "") || /\.hei[cf]$/i.test(file.name || ""); }
  /** The picture, decoded by the browser. HEIC (an iPhone's own format) goes through the same canvas wherever the browser can
      decode it (Safari on iOS 11 and later, macOS Safari); iOS itself also hands Safari a JPEG when a page asks for image/*. */
  function loadImage(file, cb) {
    var U = window.URL || window.webkitURL, img = new Image(), url = null;
    img.onload = function () { if (url) U.revokeObjectURL(url); cb(null, img); };
    img.onerror = function () {
      if (url) U.revokeObjectURL(url);
      cb(new Error(isHEIC(file) ? window.RW.tr("This browser can't open HEIC photos. Add it from an iPhone or iPad, or save it as a JPEG first.") : window.RW.tr("This photo's format can't be read here. Try a JPEG or PNG.")));
    };
    if (U && U.createObjectURL) { url = U.createObjectURL(file); img.src = url; return; }
    var r = new FileReader(); r.onload = function () { img.src = r.result; }; r.onerror = function () { cb(new Error(window.RW.tr("Could not read the photo."))); }; r.readAsDataURL(file);
  }
  /** Draws img at w × h (as it should look, turned upright), halving first so a big photo doesn't come out jagged. */
  function drawUpright(img, orient, w, h) {
    var swap = orient >= 5 && orient <= 8, dw = swap ? h : w, dh = swap ? w : h;
    var src = img, sw = img.naturalWidth || img.width, sh = img.naturalHeight || img.height;
    while (sw / 2 > dw * 1.2 && sh / 2 > dh * 1.2) {
      var half = document.createElement("canvas"); half.width = Math.round(sw / 2); half.height = Math.round(sh / 2);
      half.getContext("2d").drawImage(src, 0, 0, half.width, half.height);
      src = half; sw = half.width; sh = half.height;
    }
    var c = document.createElement("canvas"); c.width = w; c.height = h;
    var g = c.getContext("2d");
    g.fillStyle = "#000"; g.fillRect(0, 0, w, h);   // a transparent PNG gets a black ground, not JPEG's random one
    var T = { 2: [-1, 0, 0, 1, w, 0], 3: [-1, 0, 0, -1, w, h], 4: [1, 0, 0, -1, 0, h], 5: [0, 1, 1, 0, 0, 0], 6: [0, 1, -1, 0, w, 0], 7: [0, -1, -1, 0, w, h], 8: [0, -1, 1, 0, 0, h] }[orient];
    if (T) g.transform(T[0], T[1], T[2], T[3], T[4], T[5]);
    g.drawImage(src, 0, 0, dw, dh);
    return c;
  }
  function canvasJPEG(c, q, cb) {
    if (c.toBlob) { c.toBlob(function (b) { if (b) cb(b); else cb(dataBytes(c.toDataURL("image/jpeg", q))); }, "image/jpeg", q); return; }
    cb(dataBytes(c.toDataURL("image/jpeg", q)));
  }
  function dataBytes(url) {
    var bin = atob(url.split(",")[1]), u = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    try { return new Blob([u], { type: "image/jpeg" }); } catch (e) { return u.buffer; }
  }
  function sizeOf(b) { return b ? (b.size != null ? b.size : b.byteLength || 0) : 0; }
  /** shrink(file, cb): cb(err, { photo: Blob, thumb: Blob, w, h, ms }). The photo at most 2400 px on its long side, JPEG 0.85.
      Every way in (Settings, the Photos app, the phone page, pick()) goes through here before anything is sent. */
  P.shrink = function (file, cb, maxSide) {
    if (file.type && !/^image\//.test(file.type)) { cb(new Error(window.RW.tr("That isn't a photo."))); return; }
    var t0 = Date.now(), done = cb;
    cb = function (err, r) { if (r) { r.ms = Date.now() - t0; r.from = file.size || 0; } P.shrinks = (P.shrinks || 0) + 1; done(err, r); };
    whenOrientKnown(function (auto) {
      var next = function (orient) {
        loadImage(file, function (err, img) {
          if (err) { cb(err); return; }
          try {
            var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, sw = orient >= 5 && orient <= 8;
            var ow = sw ? ih : iw, oh = sw ? iw : ih, k = Math.min(1, (maxSide || MAX_SIDE) / Math.max(ow, oh));
            var w = Math.max(1, Math.round(ow * k)), h = Math.max(1, Math.round(oh * k)), c = drawUpright(img, orient, w, h);
            var tk = Math.min(1, THUMB_SIDE / Math.max(w, h)), t = drawUpright(c, 1, Math.max(1, Math.round(w * tk)), Math.max(1, Math.round(h * tk)));
            canvasJPEG(c, QUALITY, function (photo) { canvasJPEG(t, 0.8, function (thumb) { cb(null, { photo: photo, thumb: thumb, w: w, h: h }); }); });
          } catch (e) { cb(new Error(window.RW.tr("Could not make the photo smaller."))); }
        });
      };
      if (auto || !/jpe?g$/i.test(file.type || file.name || "")) next(1); else readOrientation(file, next);
    });
  };
  /** POST with the bytes as they go: onBytes(loaded, total) from xhr.upload.onprogress. */
  function post(url, body, ctype, onBytes) {
    return new Promise(function (resolve, reject) {
      var auth = new XMLHttpRequest();
      auth.open("GET", "config.json?_=" + Date.now(), true);
      auth.timeout = 10000;
      auth.onload = function () {
        var cfg; try { cfg = JSON.parse(auth.responseText); } catch (e) {}
        if (auth.status !== 200 || !cfg || !cfg.gateway_nonce) { reject(new Error("HomeMode is not reachable. Reopen the app and try again.")); return; }
        transmit(cfg.gateway_nonce);
      };
      auth.onerror = auth.ontimeout = function () { reject(new Error("HomeMode is not reachable. Reopen the app and try again.")); };
      auth.send();
      function transmit(nonce) {
      var x = new XMLHttpRequest(), total = sizeOf(body);
      x.open("POST", url, true);
      x.timeout = 120000;
      x.setRequestHeader("X-HomeView-Nonce", nonce);
      x.setRequestHeader("Content-Type", ctype);
      if (onBytes && x.upload) x.upload.onprogress = function (e) { onBytes(e.loaded, e.lengthComputable && e.total ? e.total : total); };
      x.onreadystatechange = function () {
        if (x.readyState !== 4) return;
        var o = null; try { o = JSON.parse(x.responseText); } catch (e) {}
        if (x.status === 200 && o) { resolve(o); return; }
        if (x.status === 503 && o && o.reason) { server.available = false; server.reason = o.reason; }
        reject(new Error((o && o.error) || (x.status === 413 ? window.RW.tr("That photo is too large.") : x.status === 403 ? window.RW.tr("Reopen HomeMode from Home Assistant and try again.") :
          x.status === 0 ? window.RW.tr("Home Assistant did not answer. Check your Wi‑Fi and try again.") : x.status === 404 ? window.RW.tr("Photo storage is not available. Update HomeMode and try again.") : window.RW.tr("HomeMode couldn't save the photo."))));
      };
      x.onerror = x.ontimeout = function () { reject(new Error("Photo transfer did not complete. Please try again.")); };
      x.send(body);
      }
    });
  }
  /** Sends a shrunk photo, then its thumbnail. Promise of the photo's entry. */
  function send(r, onBytes) {
    return post("photos/upload", r.photo, "image/jpeg", onBytes).then(function (o) {
      if (!o.photo || !o.photo.name) throw new Error("Photo not saved.");
      return o.photo;
    });
  }
  function shrunk(file) { return new Promise(function (resolve, reject) { P.shrink(file, function (err, r) { if (err) reject(err); else resolve(r); }); }); }
  /** upload(file, onProgress): shrinks one photo and sends it and its thumbnail. Promise of the photo's entry. onProgress(0..1) */
  P.upload = function (file, onProgress) {
    return shrunk(file).then(function (r) { return send(r, onProgress ? function (a, b) { onProgress(b ? a / b : 0); } : null); }).then(function(o){var caption=String(file.name||"").replace(/\.[^.]+$/,"").replace(/[\x00-\x1f\x7f]/g,"").slice(0,120);return caption?P.editMetadata({name:o.name,caption:caption}).then(function(){return o;},function(){return o;}):o;});
  };
  /** Several photos: Promise of { added, failed, error, times }. Each is shrunk here, then sent; the next one is shrunk while the
      one before it is sent. onStep(i, n, fraction, info) as they go: fraction of photo i done (getting it ready is the first
      quarter, sending the rest), info { phase: "ready" | "send", loaded, total } with the bytes sent of this photo. The list is
      refreshed after each photo, so the face, tile and Settings show it at once (RW.Photos.on fires). */
  P.addFiles = function (files, onStep) {
    var list = [], i;
    for (i = 0; i < (files ? files.length : 0); i++) list.push(files[i]);
    var added = 0, failed = 0, lastErr = null, k = 0, n = list.length, ready = {}, times = [];
    function step(idx, f, info) { if (onStep) { try { onStep(idx, n, f, info); } catch (e) {} } }
    function prep(idx) {
      if (!ready[idx]) ready[idx] = shrunk(list[idx]).then(function (r) { return { r: r }; }, function (e) { return { err: e }; });
      return ready[idx];
    }
    function next() {
      if (k >= n) return Promise.resolve({ added: added, failed: failed, error: lastErr, times: times });
      var idx = k++;
      step(idx, 0, { phase: "ready", loaded: 0, total: 0 });
      return prep(idx).then(function (s) {
        delete ready[idx];
        if (idx + 1 < n) prep(idx + 1);       // getting the next one ready while this one goes
        if (s.err) { failed++; lastErr = s.err.message; return; }
        var r = s.r, total = sizeOf(r.photo), t1 = Date.now();
        step(idx, 0.25, { phase: "send", loaded: 0, total: total });
        return send(r, function (a, b) { step(idx, 0.25 + 0.75 * (b ? Math.min(1, a / b) : 0), { phase: "send", loaded: a, total: b || total }); }).then(function () {
          added++;
          times.push({ from: r.from, bytes: total, w: r.w, h: r.h, shrinkMs: r.ms, sendMs: Date.now() - t1 });
          if (inApp) P.refresh();
        }, function (e) { failed++; lastErr = e && e.message; });
      }).then(next);
    }
    return next().then(function (r) { P.lastTimes = times; if (inApp) return P.refresh().then(function () { return r; }, function () { return r; }); return r; });
  };
  /** Whether this browser can choose and shrink files: not iOS 5 Safari (its file inputs are always disabled). */
  P.canUpload = function () {
    if (RW.ios != null && RW.ios < 6) return false;
    var i = document.createElement("input"); i.type = "file";
    if (i.disabled || i.type !== "file") return false;
    var c = document.createElement("canvas");
    return !!(c.getContext && c.toDataURL && (window.FileReader || window.URL)) && typeof XMLHttpRequest !== "undefined";
  };
  if (!inApp) return;   // upload.html needs only the above

  /* ================= the list ================= */
  var Home = RW.Home, px = RW.px, esc = RW.esc;
  var cache = null, localCache = [], listeners = [], loading = null, queued = null, lastKey = "";
  // the sample home, unless ?photoreal=1 asks for a real home's photos (no samples; the add prompt; the server's own folder)
  function fake() { return !!(Home && Home.ha && Home.ha.fake) && RW.params.photoreal !== "1"; }
  function samples() {
    var out = [];
    for (var n = 0; n < RW.demoPhotoCount(); n++) { var u = RW.demoPhoto(n); out.push({ url: u, src: u, thumb: u, name: u.replace(/^.*\//, ""), w: 0, h: 0, album: window.RW.tr("Sample Photos"), id: "demo" + n, cover: true, sample: true }); }
    return out;
  }
  P.source = function () { var s = RW.load("photos.source", null); return s && s.kind === "ha" && s.id ? s : { kind: "rehome" }; };
  P.setSource = function (s) { RW.save("photos.source", s && s.kind === "ha" ? s : null); return P.refresh(); };
  P.server = function () { return server; };
  function getJSON(url) {
    return new Promise(function (resolve, reject) { RW.xhrGet(url + (url.indexOf("?") < 0 ? "?" : "&") + "_=" + Date.now(), function (o) { if (o) resolve(o); else reject(new Error("unavailable")); }); });
  }
  function localList() {
    return getJSON("photos/list").then(function (o) {
      server = { available: !!o.available, slug: o.slug || null, loaded: true, max: o.max_bytes, where: o.where || "media",
        reason: o.available ? null : o.reason || window.RW.tr("Home Assistant's media folder isn't there yet. Update the HomeMode add-on, then restart it.") };
      P.folders = o.folders || [];
      P.folderError = o.folders === null;
      localCache = (o.photos || []).map(function (p) { return { url: p.url, src: p.url, thumb: p.thumb || p.url, name: p.name, w: p.w, h: p.h, album: "This Home", id: "local:" + p.name, cover: true, mtime: p.mtime, favorite: !!p.favorite, caption: p.caption || "" }; });
      return localCache;
    }, function () {
      server = { available: false, slug: null, loaded: true, offline: true,
        reason: "Photo storage is not reachable. Restart HomeMode or reopen the app and try again." };
      return [];
    });
  }
  /* ---------- Home Assistant's media sources (media_source/browse_media, resolve_media), Google Photos included ---------- */
  function haURL(u) {
    if (!u) return u;
    if (/^\/[^\/]/.test(u)) { var b = RW.Music && RW.Music.haBase ? RW.Music.haBase() : ""; return b + u; }
    return u;
  }
  function isImage(c) { return c && !c.can_expand && (c.media_class === "image" || /^image\//.test(c.media_content_type || "")); }
  P.browse = function (id) {
    if (!Home.ha || !Home.ha.send) return Promise.reject(new Error(window.RW.tr("Home Assistant isn't connected.")));
    var m = { type: "media_source/browse_media" }; if (id) m.media_content_id = id;
    return Home.ha.send(m).then(function (r) {
      var kids = (r && r.children) || [];
      return { id: r && r.media_content_id || id || "", title: r && r.title || window.RW.tr("Media"), folders: kids.filter(function (c) { return c.can_expand; }).map(function (c) { return { id: c.media_content_id, title: c.title, thumb: c.thumbnail }; }),
        images: kids.filter(isImage).map(function (c) { return { id: c.media_content_id, title: c.title, thumb: c.thumbnail }; }) };
    });
  };
  function haList(src) {
    return P.browse(src.id).then(function (b) {
      var imgs = b.images.slice(0, 200), out = [], k = 0;
      function one() {
        if (k >= imgs.length) return Promise.resolve();
        var c = imgs[k++];
        return Home.ha.send({ type: "media_source/resolve_media", media_content_id: c.id, expires: 86400 }).then(function (r) {
          var u = haURL(r && r.url);
          if (u) out.push({ url: u, src: u, thumb: c.thumb ? haURL(c.thumb) : u, name: c.title, w: 0, h: 0, album: src.title || b.title, id: c.id, cover: true });
        }, function () {}).then(one);
      }
      return Promise.all([one(), one(), one()]).then(function () { var ord = {}; imgs.forEach(function (c, i) { ord[c.id] = i; }); out.sort(function (a, z) { return ord[a.id] - ord[z.id]; }); return out; });
    }, function () { return []; });
  }
  // Face-local media folders are independent of Settings' global photo source.
  P.localNow = function(){return localCache.slice();};
  var faceFolders=Object.create(null);
  P.faceFolderNow=function(id){var e=faceFolders[id];return e&&e.list||[];};
  P.faceFolder=function(id,title){
    var e=faceFolders[id],now=Date.now();
    if(e&&e.pending)return e.pending;
    if(e&&e.time&&now-e.time<600000)return Promise.resolve(e.list);
    e=faceFolders[id]=e||{list:[]};
    e.pending=haList({id:id,title:title}).then(function(list){e.pending=null;e.list=list;e.time=Date.now();return list;},function(){e.pending=null;return e.list;});
    return e.pending;
  };
  function set(list) {
    cache = list;
    // the prompt and whether photos can be kept count as changes too: a real home's first, empty list tells its listeners
    var key = JSON.stringify(P.folders) + list.map(function (p) { return p.id + "|" + p.url; }).join(",") + "#" + localCache.map(function(p){return p.id + "|" + p.favorite + "|" + p.caption;}).join(",") + "#" + P.wantsPrompt() + server.available;
    if (key === lastKey) return;
    lastKey = key;
    listeners.slice().forEach(function (f) { try { f(list); } catch (e) { console.log("[photos] " + e); } });
  }
  /** Loads the list for the face's source. Asked again while a load is under way (an upload just finished), it loads once more
      after that one, so the answer is never older than the question. */
  P.list = P.refresh = function () {
    if (loading) { if (!queued) queued = loading.then(function () { queued = null; return P.refresh(); }); return queued; }
    var src = P.source(), f = fake();
    var p = localList().then(function (own) { return src.kind === "ha" ? haList(src) : (f ? own.concat(samples()) : own); });
    loading = p.then(function (l) { loading = null; if (src.kind === "ha" && !l.length && f) l = samples(); set(l); return l; }, function () { loading = null; return cache || []; });
    return loading;
  };
  P.now = function () {
    if (cache === null) { P.list(); return fake() ? samples() : []; }
    return cache;
  };
  P.on = function (fn) { listeners.push(fn); return function () { var i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; };
  /** For the Photos face and the photo tile: a real home (not the sample one) with no photos of its own and no Home Assistant
      album chosen. False until the server has answered, so nothing flashes on start. */
  P.wantsPrompt = function () {
    if (fake() || P.source().kind === "ha" || !server.loaded) return false;
    return !ownList().length;
  };
  /** Opens Settings → Photos, where the add choices are first (and, when photos can't be kept, the reason and what to do). */
  P.prompt = function (fromRect) {
    state.note = null;
    if (RW.Settings && RW.Settings.open) RW.Settings.open("photos", fromRect || null);
  };
  P.canStore = function () { return !server.loaded || !!server.available; };
  P.reason = function () { return server.available ? null : server.reason || null; };
  P.editMetadata = function(data){return post("photos/metadata", JSON.stringify(data), "application/json");};
  P.editFolder = function (data) {
    return post("photos/folders", JSON.stringify(data), "application/json");
  };
  P.deleteLocal = function (name) {
    if (!localCache.some(function (p) { return p.name === name; })) return Promise.reject(new Error("Photo unavailable."));
    return post("photos/delete", JSON.stringify({name:name}), "application/json").then(function () {
      if (RW.Wall && RW.Wall.removePhoto) RW.Wall.removePhoto(name);
    });
  };
  P.remove = function (name) {
    return post("photos/delete", JSON.stringify({ name: name }), "application/json").then(function () { if (RW.Wall && RW.Wall.removePhoto) RW.Wall.removePhoto(name); return P.refresh(); });
  };
  /** Opens the file picker (from a tap). Settings uses its own file field over the row instead, which works on every iPad. */
  P.pick = function (onStep) {
    return new Promise(function (resolve) {
      if (!P.canUpload()) { resolve({ added: 0, failed: 0, error: window.RW.tr("This iPad can't choose photos. Add photos from your phone or in Home Assistant's Media browser.") }); return; }
      var i = document.createElement("input"); i.type = "file"; i.accept = "image/*"; i.multiple = true;
      i.style.cssText = "position:fixed;left:-1000px;top:0;opacity:0";
      document.body.appendChild(i);
      i.onchange = function () { var fl = i.files; document.body.removeChild(i); P.addFiles(fl, onStep).then(resolve); };
      i.click();
    });
  };
  // the sample home's list is the samples at once; a real one loads when Home Assistant is up, then every 10 minutes
  var lastAll = 0;
  if (Home && Home.on) Home.on(function (what) { if (what === "all" && !loading && Date.now() - lastAll > 300000) { lastAll = Date.now(); P.refresh(); } });
  setInterval(function () { if (cache !== null && !document.hidden) P.refresh(); }, 600000);

  /* ================= the phone's link ================= */
  function ingress() { return /\/api\/hassio_ingress\//.test(location.pathname); }
  /** The address the phone opens: inside Home Assistant (so it signs in there), the add-on's page /app/<slug>/upload, which
      Home Assistant's frontend opens in its frame and this script turns to upload.html. On the direct port, ?upload=1 here. */
  P.phoneURL = function () {
    var origin = location.protocol + "//" + location.host;
    if (ingress()) {
      var slug = null, pp = "";
      try { pp = window.parent !== window ? window.parent.location.pathname : ""; } catch (e) {}
      var m = /^\/app\/([^\/]+)/.exec(pp) || /^\/hassio\/ingress\/([^\/]+)/.exec(pp) || /^\/([a-z0-9]+_[a-z0-9_]+)(\/|$)/.exec(pp);
      slug = m ? m[1] : server.slug;
      return slug ? origin + "/app/" + slug + "/upload" : null;
    }
    return origin + location.pathname.replace(/[^\/]*$/, "") + "?upload=1";
  };

  /* ================= Settings → Photos ================= */
  var UI = function () { return RW.SettingsUI; }, MIST = "#CEDDE6";
  var state = { busy: null, note: null, confirm: null, browse: null, browsing: false, loaded: false, prog: null };
  // The file picker's change, caught here rather than in an inline onchange (the CSP allows no inline script). Settings redraws
  // its page on Home Assistant changes, which can replace the field while the picker is open, and a field no longer in the page
  // sends its change to nobody: so a touch on a field also gives that very element its own handler.
  function isField(t) { return !!(t && /(^|\s)phx-file(\s|$)/.test(t.className || "")); }
  /** One change, handled once (the field's own handler and the page's both hear it), then the field is ready for the next. */
  function picked(t) {
    if (t._phxBusy) return;
    t._phxBusy = true; setTimeout(function () { t._phxBusy = false; }, 0);
    P._picked(t);
    try { t.value = ""; } catch (e) {}
  }
  function bindFile(t) {
    if (!isField(t) || t._phx) return;
    t._phx = true;
    t.addEventListener("change", function () { picked(t); }, false);
  }
  ["touchstart", "mousedown", "focus", "click"].forEach(function (ev) { document.addEventListener(ev, function (e) { bindFile(e.target); }, true); });
  document.addEventListener("change", function (e) { if (isField(e.target)) picked(e.target); }, true);
  function kb(b) { return b >= 1048576 ? (b / 1048576).toFixed(1) + window.RW.tr(" MB") : Math.max(1, Math.round(b / 1024)) + window.RW.tr(" KB"); }
  /** Progress, in words and a bar: which photo of how many, and its bytes as they go. */
  function progText(i, n, f, info) {
    var of = n > 1 ? " " + (i + 1) + " of " + n : "";
    if (!info || info.phase === "ready") return window.RW.tr("Getting photo") + of + window.RW.tr(" ready…");
    return window.RW.tr("Sending photo") + of + " · " + kb(info.loaded || 0) + " of " + kb(info.total || 0);
  }
  /** Updates the progress row in place (a whole redraw per progress event is too much for an old iPad). */
  function showProgress() {
    var el = document.getElementById("photos-busy");
    if (!el) { redraw(); return; }
    var t = el.querySelector(".phx-ptext"), fl = el.querySelector(".phx-pfill");
    if (t) t.textContent = state.busy;
    if (fl) fl.style.width = Math.round((state.prog || 0) * 100) + "%";
  }
  P._picked = function (input) {
    var files = input.files; if (state.busy || !files || !files.length) return;
    var st = state, lastPhase = null;
    st.note = null; st.busy = files.length > 1 ? window.RW.tr("Getting photo 1 of ") + files.length + window.RW.tr(" ready…") : window.RW.tr("Getting the photo ready…"); st.prog = 0; redraw();
    P.addFiles(files, function (i, n, f, info) {
      st.busy = progText(i, n, f, info); st.prog = (i + f) / n;
      var ph = i + ":" + (info && info.phase);
      if (ph !== lastPhase) { lastPhase = ph; showProgress(); } else showProgress();
    }).then(function (r) {
      st.busy = null; st.prog = null;
      st.note = r.failed ? (r.added ? r.added + " added, " + r.failed + window.RW.tr(" couldn't be added. ") : "") + (r.error || window.RW.tr("Couldn't add the photo.")) : (r.added === 1 ? window.RW.tr("1 photo added.") : r.added + window.RW.tr(" photos added."));
      redraw();
    });
  };
  function redraw() { var l = RW.Settings && RW.Settings.layer(); if (l && l.settings && l.settings.page === "photos" && l.settings.redraw) l.settings.redraw(); }
  P.on(function () { redraw(); if (RW.HomeScreen && RW.HomeScreen.refreshWidgets) RW.HomeScreen.refreshWidgets(); });   // a photo added anywhere (the phone, the Photos app) shows in the grid and its count at once
  function ownList() { return localCache.slice(); }
  P.localPhotos = ownList;
  function grid(list, deletable) {
    var S = UI().S, sz = 116, h = '<div class="phx-grid" style="padding:' + px(14) + ' ' + px(S.pad - 6) + ' ' + px(8) + ' 0">';
    list.forEach(function (p) {
      var conf = state.confirm === p.name;
      h += '<div class="phx-tile" style="width:' + px(sz) + ';height:' + px(sz) + ';margin:0 ' + px(10) + ' ' + px(10) + ' 0;border-radius:' + px(10) + '">' +
        '<div class="phx-img"' + (deletable && !p.sample ? ' data-phwall="' + esc(p.name) + '" role="button" aria-label="Use as wallpaper" title="Use as wallpaper"' : '') + ' style="background-image:url(\'' + RW.safeURL(p.thumb || p.url) + '\')"></div>' +
        (deletable && !p.sample && RW.Wall && RW.Wall.currentPhoto && RW.Wall.currentPhoto() === p.name ? '<span class="hv-photo-selected" aria-label="Current wallpaper">' + RW.icon("checkmark", RW.n(17)) + '</span>' : '') +
        (deletable && !p.sample ? (conf ? '<div class="phx-confirm" data-phdelok="' + esc(p.name) + '"><span style="font-size:' + px(17) + ';padding:' + px(6) + ' ' + px(14) + ';border-radius:' + px(16) + window.RW.tr('">Delete</span></div>') :
          '<span class="phx-del" data-phdel="' + esc(p.name) + '" style="width:' + px(30) + ';height:' + px(30) + ';top:' + px(5) + ';right:' + px(5) + '">' + RW.icon("xmark", RW.n(15)) + '</span>') : "") + '</div>';
    });
    return h + '</div>';
  }
  /** One add choice: a full-width button row (76 pt, well over 44), a tinted icon, a title and a line under it, a chevron.
      The iPad's own choice carries a transparent file field over the whole row, so the tap reaches the field natively
      (old Safari ignores a field that is display:none or clicked from script). */
  function choice(id, sym, tint, title, sub, opts) {
    var U = UI(), S = U.S;
    opts = opts || {};
    return '<div class="st-line phx-choice' + (opts.dim ? " phx-dim" : "") + '" data-phchoice="' + id + '"' + (opts.domId ? ' id="' + opts.domId + '"' : "") + ' style="min-height:' + px(76) + ';padding-right:' + px(S.pad) + ';margin-left:-' + px(S.pad) + ';padding-left:' + px(S.pad) + '">' +
      U.squircle(sym, tint, 1.2) +
      '<span class="phx-ct" style="margin-left:' + px(16) + '"><span class="phx-t ell" style="font-size:' + px(S.text) + '">' + esc(title) + '</span>' +
      '<span class="phx-s ell" style="font-size:' + px(16.5) + ';margin-top:' + px(2) + '">' + esc(sub) + '</span></span>' +
      '<span class="phx-chev" style="color:' + S.chevron + ';margin-left:' + px(10) + '">' + RW.icon("chevron.right", RW.n(18)) + '</span>' +
      (opts.file ? '<input class="phx-file" type="file" accept="image/*" multiple aria-label="' + esc(title) + '">' : "") + '</div>';
  }
  function addGroup() {
    var U = UI(), S = U.S, f = fake(), can = P.canUpload(), store = f || !server.loaded || server.available, rows = [], foot;
    // a real home whose server can't keep photos: why, and what to do, above the choices (an album still works)
    var why = !store ? '<div class="st-line phx-why" id="photos-why" style="min-height:' + px(S.row) + ';padding:' + px(12) + ' ' + px(S.pad) + ' ' + px(12) + ' 0">' +
      '<span class="phx-wi" style="color:#FF9500;margin-right:' + px(12) + '">' + RW.icon("exclamationmark.triangle.fill", RW.n(24)) + '</span>' +
      '<span class="phx-wt" style="font-size:' + px(17.5) + '">' + esc(server.reason || window.RW.tr("HomeMode can't keep photos here.")) + '</span></div>' : "";
    if (can) rows.push(choice("ipad", "ipad", S.blue, "From This Device", store ? "Choose photos from your photo library or files" : window.RW.tr("Not available until HomeMode can keep photos"), { file: store, dim: !store, domId: "photos-add" }));
    rows.push(choice("phone", "iphone", S.green, window.RW.tr("From Your Phone"), store ? window.RW.tr("Scan a code with your phone's camera") : window.RW.tr("Not available until HomeMode can keep photos"), { dim: !store, domId: "photos-phone" }));
    rows.push(choice("album", "rectangle.stack.fill", "rgb(3,169,244)", window.RW.tr("From a Home Assistant Album"), window.RW.tr("Its media folders, or Google Photos"), { domId: "photos-album" }));
    var h = (why ? why + U.sep() : "") + rows.join(U.sep(S.icon * 1.2 + 16));
    if (state.busy) h += U.sep() + '<div class="st-line phx-busy" id="photos-busy" style="min-height:' + px(S.row + 10) + ';padding-right:' + px(S.pad) + '"><span class="phx-ct">' +
      '<span class="phx-ptext st-tx ell" style="font-size:' + px(S.footer + 0.5) + ';color:' + S.grey + '">' + esc(state.busy) + '</span>' +
      '<span class="phx-bar" style="height:' + px(6) + ';border-radius:' + px(3) + ';margin-top:' + px(8) + '"><i class="phx-pfill" style="width:' + Math.round((state.prog || 0) * 100) + '%"></i></span></span></div>';
    else if (state.note) h += U.sep() + U.line(U.label(state.note, S.grey), ' id="photos-note"');
    foot = !can ? window.RW.tr("This iPad can't choose photos itself: add them from your phone, or choose an album in Home Assistant.") :
      "Photos are resized on your device to 2400 pixels, then saved locally on Home Assistant.";
    return U.group(window.RW.tr("Add Photos"), h, foot);
  }
  function photosPage(st) {
    var U = UI(), S = U.S, src = P.source(), f = fake(), h = "", own = ownList();
    if (!state.loaded || (server.loaded && !server.available && Date.now() - (state.retryAt || 0) > 15000)) { state.loaded = true; state.retryAt = Date.now(); P.refresh().then(redraw); }
    // first the ways to add photos (where the face's "Add Photo Here" leads), then an album being chosen, the face's source,
    // and the photos themselves
    h += addGroup();
    var choosing = !!(state.browse || state.browsing);
    if (choosing) h += browseGroup();
    var rows = U.row(window.RW.tr("Photos face shows"), U.popUp("phsource", src.kind === "ha" || choosing ? RW.tr("Home Assistant") : "This Home"));
    if (src.kind === "ha") rows += U.sep() + U.row(window.RW.tr("Album"), U.value(src.title || window.RW.tr("Chosen album")) + '<span style="color:' + S.chevron + ';margin-left:' + px(8) + '">' + RW.icon("chevron.right", RW.n(18)) + '</span>', ' data-phalbum="1"');
    var where = server.where === "media" || !server.where ? "the homeview_os folder in Home Assistant Media" : "HomeMode private storage inside Home Assistant";
    h += U.group(null, rows, src.kind === "ha" || choosing ? window.RW.tr("An album from Home Assistant's Media browser: its own media folders, and Google Photos when you've added that integration in Home Assistant.") :
      window.RW.tr("This Home is ") + where + ". Your photos stay in your home.");
    // your photos
    var list = f ? own.concat(samples()) : own, gridH;
    if (server.loaded && !server.available && !f) gridH = U.line(U.label(server.offline ? window.RW.tr("Home Assistant photo storage is not reachable.") : window.RW.tr("HomeMode can't keep photos yet."), S.grey));
    else if (!list.length) gridH = U.line(U.label(server.loaded ? window.RW.tr("No Photos Yet") : window.RW.tr("Loading…"), S.grey));
    else gridH = grid(list, true);
    var count = list.length === 1 ? window.RW.tr("1 photo") : list.length + " photos";
    var foot = f ? window.RW.tr("These are the sample home's photos. Photos you add come first.") : server.loaded && !server.available ? null :
      server.where === "media" || !server.where ? count + " in Home Assistant Media → homeview_os. Tap a thumbnail to use it as the Home Modular wallpaper; tap × to delete." :
      count + " in HomeMode private storage on Home Assistant. Tap a thumbnail to set the wallpaper.";
    h += U.group("This Home", gridH, foot);
    return h;
  }
  function browseGroup() {
    var U = UI(), S = U.S, b = state.browse, rows = "";
    if (state.browsing) return U.group(window.RW.tr("Choose an Album"), U.line(U.label(window.RW.tr("Loading…"), S.grey)), null);
    if (b.error) return U.group(window.RW.tr("Choose an Album"), U.line(U.label(b.error, S.grey)), null);
    if (b.path.length > 1) rows += U.line('<span style="color:' + S.blue + ';margin-right:' + px(6) + '">' + RW.icon("chevron.left", RW.n(18)) + '</span>' + U.label(b.path[b.path.length - 2].title, S.blue), ' data-phup="1"');
    if (b.images.length) rows += (rows ? U.sep() : "") + U.line(U.label(window.RW.tr("Use “") + b.title + "” (" + b.images.length + (b.images.length === 1 ? window.RW.tr(" photo)") : window.RW.tr(" photos)")), S.blue) + (P.source().id === b.id ? '<span style="color:' + S.blue + '">' + RW.icon("checkmark", RW.n(20)) + '</span>' : ""), ' data-phuse="1"');
    b.folders.forEach(function (fo) { rows += (rows ? U.sep() : "") + U.row(fo.title, '<span style="color:' + S.chevron + '">' + RW.icon("chevron.right", RW.n(18)) + '</span>', ' data-phopen="' + esc(fo.id) + '"'); });
    if (!rows) rows = U.line(U.label(window.RW.tr("Nothing here"), S.grey));
    return U.group(window.RW.tr("Choose an Album · ") + b.title, rows, window.RW.tr("Open a folder, then choose Use. Google Photos shows here once its integration is added in Home Assistant."));
  }
  function openFolder(id, title, push) {
    var b = state.browse || { path: [] };
    state.browsing = true; redraw();
    P.browse(id).then(function (r) {
      var path = push ? b.path.concat([{ id: r.id || id, title: title || r.title }]) : b.path;
      state.browse = { id: r.id || id, title: title || r.title, folders: r.folders, images: r.images, path: path.length ? path : [{ id: r.id, title: r.title }] };
      state.browsing = false; redraw();
    }, function (e) { state.browse = { path: b.path, folders: [], images: [], error: (e && e.message) || window.RW.tr("Home Assistant's media isn't available.") }; state.browsing = false; redraw(); });
  }
  function onClick(e, st) {
    var t = e.target, c = function (s) { return t.closest ? t.closest(s) : null; };
    if (c(".phx-file")) return false;                      // the file field opens the picker itself
    var wall = c("[data-phwall]");
    if (wall && !state.confirm && RW.Wall && RW.Wall.selectPhoto) { RW.Wall.selectPhoto(wall.getAttribute("data-phwall")); state.note = "Wallpaper applied to Home Modular and Home Modular Plus."; return true; }
    var d = c("[data-phdel]"); if (d) { state.confirm = d.getAttribute("data-phdel"); return true; }
    var ok = c("[data-phdelok]");
    if (ok) { var nm = ok.getAttribute("data-phdelok"); state.confirm = null; P.remove(nm).then(function () { state.note = window.RW.tr("Photo deleted."); redraw(); }, function (er) { state.note = er.message; redraw(); }); return true; }
    if (state.confirm) { state.confirm = null; if (!c("[data-pop]")) return true; }
    var pop = c('[data-pop="phsource"]');
    if (pop) {
      UI().openMenu(pop, [["This Home", "rehome"], ["Home Assistant", "ha"]], P.source().kind === "ha" ? "Home Assistant" : "This Home", function (v) {
        if (v === "rehome") { P.setSource(null); state.browse = null; redraw(); return; }
        if (P.source().kind !== "ha") { var s0 = RW.load("photos.lastHA", null); if (s0) P.setSource(s0); }
        state.browse = null; openFolder(null, null, true);
      });
      return true;
    }
    if (c("[data-phalbum]")) { if (state.browse) state.browse = null; else openFolder(null, null, true); return true; }
    var op = c("[data-phopen]"); if (op) { openFolder(op.getAttribute("data-phopen"), op.textContent, true); return true; }
    if (c("[data-phup]")) { var b = state.browse; b.path.pop(); var top = b.path[b.path.length - 1]; b.path.pop(); openFolder(top.id || null, top.title, true); return true; }
    if (c("[data-phuse]")) { var bb = state.browse, s = { kind: "ha", id: bb.id, title: bb.title }; RW.save("photos.lastHA", s); P.setSource(s).then(redraw); state.browse = null; return true; }
    var ch = c("[data-phchoice]");
    if (ch) {
      var kind = ch.getAttribute("data-phchoice"), dim = /(^|\s)phx-dim(\s|$)/.test(ch.className);
      // can't keep photos: the reason again, never a picker or a code that can only fail
      if (dim) { state.note = server.reason || window.RW.tr("HomeMode can't keep photos here."); return true; }
      if (kind === "phone") { P.fromPhone(); return true; }
      if (kind === "album") { state.browse = null; openFolder(null, null, true); return true; }
      if (kind === "ipad" && !P.canUpload()) { state.note = window.RW.tr("This iPad can't choose photos itself. Add them from your phone."); return true; }
      return false;
    }
    if (c("[data-phphone]")) { P.fromPhone(); return true; }
    return false;
  }
  if (RW.registerSettingsPage) RW.registerSettingsPage({ id: "photos", title: window.RW.tr("Photos"), symbol: "photo.fill.on.rectangle.fill", tint: "rgb(255,159,10)", after: "faces",
    keywords: "photos pictures import upload add phone album google media folder slideshow face", build: photosPage, onClick: onClick });

  /* ================= From Your Phone: the sheet with the QR code ================= */
  P.fromPhone = function () {
    var sl = RW.Settings && RW.Settings.layer(), host = sl ? sl.inner : (RW.App.layers.length ? RW.App.layers[RW.App.layers.length - 1].inner : RW.App.overlay);
    if (!host || host.querySelector(".phx-sheet")) return;
    var div = function (c, h) { return RW.el("div", c, h); }, f = function (sz) { return "font-size:" + px(sz) + ";"; };
    var back = div("st-sheet-back phx-sheet"), sheet = div("st-sheet"), W = 648, H = Math.min(700, RW.H - 120), navH = 66;
    RW.box(sheet, (RW.W - W) / 2, (RW.H - H) / 2, W, H); sheet.style.borderRadius = px(30);
    back.appendChild(sheet); host.appendChild(back);
    sheet.innerHTML = '<div class="st-nav" style="height:' + px(navH) + '"><div class="st-nav-t" style="' + f(20.4) + 'line-height:' + px(navH) + window.RW.tr('">Add from Your Phone</div><div class="st-done" data-done="1" style="') + f(20) + 'line-height:' + px(navH) + ';padding:0 ' + px(22) + window.RW.tr('">Done</div></div><div class="st-sbody" style="top:') + px(navH) + ';padding:0 ' + px(40) + '"></div>';
    var body = sheet.querySelector(".st-sbody"), link = P.phoneURL(), start = ownList().length, timer = null, closed = false;
    function draw() {
      var now = ownList().length, added = Math.max(0, now - start), h;
      if (!link) {
        h = '<div style="padding-top:' + px(170) + '"><div style="' + f(24) + window.RW.tr('font-weight:600">Open HomeMode from Home Assistant\'s sidebar</div><div style="') + f(20) + 'color:var(--hv-secondary);margin-top:' + px(14) + window.RW.tr('">Then come back here, and the code for your phone appears.</div></div>');
      } else {
        h = '<div class="st-qr" style="width:' + px(300) + ';height:' + px(300) + ';border-radius:' + px(28) + ';margin-top:' + px(30) + '"><div class="st-code" style="left:' + px(30) + ';top:' + px(30) + '">' + RW.QR.svg(link, RW.n(240)) + '</div></div>' +
          '<div style="max-width:' + px(520) + ';margin:' + px(24) + ' auto 0"><div style="' + f(20) + window.RW.tr('">Scan with your phone\'s camera and choose photos there. They appear on this display.</div>') +
          '<div class="phx-wait" style="' + f(17) + 'color:var(--hv-secondary);margin-top:' + px(10) + '">' + (added ? (added === 1 ? window.RW.tr("1 new photo") : added + window.RW.tr(" new photos")) :
            ingress() ? window.RW.tr("Your phone signs in to Home Assistant, as an administrator, on this Wi‑Fi.") : "Your phone needs this Wi‑Fi. The first time, it asks for the add-on's pairing code; then scan again.") + '</div></div>';
      }
      body.innerHTML = h;
    }
    function close() {
      if (closed) return; closed = true; clearInterval(timer);
      back.classList.add("st-anim"); back.style.opacity = 0; sheet.style.webkitTransform = sheet.style.transform = "translate3d(0," + px(RW.H) + ",0)";
      setTimeout(function () { if (back.parentNode) back.parentNode.removeChild(back); }, 380);
      redraw();
    }
    back.addEventListener("click", function (e) { e.stopPropagation(); if (e.target === back || (e.target.closest && e.target.closest("[data-done]"))) close(); });
    var off = P.on(function () { if (!closed) draw(); });
    timer = setInterval(function () { if (closed || !back.parentNode) { clearInterval(timer); off(); return; } P.refresh(); }, 4000);
    if (sl) { var wc = sl.willClose; sl.willClose = function () { close(); off(); if (wc) wc.apply(this, arguments); }; }
    P.phoneSheet = { close: close, link: function () { return link; } };
    draw();
    back.style.opacity = 0; sheet.style.webkitTransform = sheet.style.transform = "translate3d(0," + px(RW.H * 0.6) + ",0)";
    back.offsetWidth;
    back.classList.add("st-anim"); back.style.opacity = 1; sheet.style.webkitTransform = sheet.style.transform = "translate3d(0,0,0)";
    setTimeout(function () { back.classList.remove("st-anim"); }, 420);
  };

})();
