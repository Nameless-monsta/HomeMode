/* HomeMode Web: Assist, and the native assistant overlay (AssistantUI.swift).
   - RW.Assist.listen: push to talk to Home Assistant's Assist pipeline (assist_pipeline/run, speech in, speech out), where the
     browser has a microphone (getUserMedia: a secure page, iPadOS 13.4+ in a home-screen app). Audio goes as 16 kHz 16-bit mono
     PCM frames over the same websocket, each frame prefixed with the pipeline's binary handler id, then one empty frame to finish.
   - RW.Assist.ask: a typed request. RW.Brain (js/assistant-connect.js, the add-on's AI connection) answers when a provider is
     set there; otherwise Home Assistant's conversation/process does, with RW.Brain's chosen agent if any.
   - RW.Assistant: the overlay. Over a face a droplet falls from the top edge and becomes the glass orb; "Searching" while it
     works; every answer opens the white answer page with the compact glass orb, which swipes away sideways like a face.
     Native summons it with the voice ("Hey HomeMode"). A browser has no wake word of its own, so here a touch and hold at the top
     of a face (on the wallpaper, not a tile) summons it, listening while the finger stays down where there is a microphone,
     typing everywhere else. MOTION-SPEC §6 and §21.2–21.4 for the timings.
   Plain ES5 for old Safari. */
(function () {
  "use strict";
  var RW = window.RW, px = RW.px, icon = RW.icon, esc = RW.esc;

  /* ================= RW.Brain (js/assistant-connect.js; guarded, it may be missing) =================
     RW.Brain.reply(text) runs the whole flow: the chosen model (Claude or ChatGPT through the add-on) first, then Home Assistant's
     Assist with the picked agent, and never rejects. Without it, Assist alone. */
  function brainAgent() { try { return RW.Brain && RW.Brain.haAgent ? RW.Brain.haAgent() : RW.load("assistant.haAgent", null); } catch (e) { return null; } }

  function speechOf(r) { var s = r && r.response && r.response.speech; return (s && s.plain && s.plain.speech) || (s && s.ssml && s.ssml.speech) || ""; }
  var conv = { id: null, at: 0 };

  /** The model chosen in RW.Brain answers instead of Home Assistant's own agent (the pipeline then only transcribes). */
  function brainSet() { try { var p = RW.Brain && RW.Brain.provider ? RW.Brain.provider() : null; return !!p && p !== "builtIn"; } catch (e) { return false; } }
  function wakeName(id) { return String(id).replace(/[_-]+/g, " ").replace(/\b([a-z])/g, function (m, c) { return c.toUpperCase(); }); }
  var pipeCache = null;
  function preferred() {
    return pipeCache && pipeCache.ha === RW.Home.ha && Date.now()-pipeCache.at < 60000 ? pipeCache.v : null;
  }
  function voiceEnd(brain) {
    var info = preferred();
    return brain ? "stt" : (info && info.tts ? "tts" : "intent");
  }

  /* ================= the microphone: one stream for every run, 16 kHz 16-bit mono PCM ================= */
  var Mic = RW.Mic = { stream: null, ctx: null, src: null, node: null, sink: null, opening: false, waiters: [] };
  /** Opens the microphone once (cb(null) or cb("why not")); every 16 kHz frame then goes to Mic.sink, if any. */
  Mic.open = function (cb) {
    if (Mic.stream) { if (Mic.ctx && Mic.ctx.state === "suspended" && Mic.ctx.resume) Mic.ctx.resume(); cb(null); return; }
    Mic.waiters.push(cb); if (Mic.opening) return;
    if (!RW.Assist.canMic()) { fin(window.isSecureContext === false ? window.RW.tr("The microphone works only on a secure (https) page.") : window.RW.tr("The microphone is not available here.")); return; }
    Mic.opening = true;
    function fin(err) { Mic.opening = false; var w = Mic.waiters; Mic.waiters = []; for (var i = 0; i < w.length; i++) w[i](err); }
    navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(function (stream) {
      var AC = window.AudioContext || window.webkitAudioContext, ctx;
      try { ctx = new AC(); } catch (e) { stream.getTracks().forEach(function (t) { t.stop(); }); fin(window.RW.tr("The microphone is not available here.")); return; }
      Mic.stream = stream; Mic.ctx = ctx; Mic.src = ctx.createMediaStreamSource(stream);
      // resampled by averaging each 1/16000 s window (a box filter, so the drop to 16 kHz doesn't alias much)
      var ratio = ctx.sampleRate / 16000, acc = 0, n = 0, t = 0;
      function feed(inp) {
        if(Mic.meter)Mic.meter(inp);
        var out = new Int16Array(Math.ceil(inp.length / ratio) + 1), o = 0;
        for (var i = 0; i < inp.length; i++) {
          acc += inp[i]; n++; t += 1;
          if (t >= ratio) { var v = acc / n; out[o++] = (v < -1 ? -1 : v > 1 ? 1 : v) * 0x7fff; acc = 0; n = 0; t -= ratio; }
        }
        if (o && Mic.sink) Mic.sink(out.buffer.slice(0, o * 2));
      }
      function script() {
        var p = Mic.node = ctx.createScriptProcessor(4096, 1, 1);
        p.onaudioprocess = function (e) { feed(e.inputBuffer.getChannelData(0)); };
        Mic.src.connect(p); p.connect(ctx.destination); fin(null);
      }
      // an AudioWorklet where there is one (off the main thread's audio clock), else a ScriptProcessor
      if (ctx.audioWorklet && window.AudioWorkletNode && window.Blob && window.URL && URL.createObjectURL) {
        var code = "registerProcessor('rw-pcm', class extends AudioWorkletProcessor { process(i) { var c = i[0] && i[0][0]; if (c) this.port.postMessage(c.slice(0)); return true; } });";
        var url = URL.createObjectURL(new Blob([code], { type: "application/javascript" }));
        ctx.audioWorklet.addModule(url).then(function () {
          var node = Mic.node = new window.AudioWorkletNode(ctx, "rw-pcm");
          node.port.onmessage = function (e) { feed(e.data); };
          Mic.src.connect(node); node.connect(ctx.destination); fin(null);
        }, script);
      } else script();
      if (ctx.state === "suspended" && ctx.resume) ctx.resume();
    }, function (e) { fin(e && e.name === "NotAllowedError" ? window.RW.tr("The microphone is not allowed here.") : window.RW.tr("The microphone is not available here.")); });
  };
  /** Lets the microphone go (the browser's recording light goes off). */
  Mic.close = function () {
    Mic.sink = null;
    if (Mic.node) { try { Mic.node.disconnect(); if (Mic.node.port) Mic.node.port.onmessage = null; } catch (e) {} }
    if (Mic.src) { try { Mic.src.disconnect(); } catch (e) {} }
    if (Mic.ctx && Mic.ctx.close) { try { Mic.ctx.close(); } catch (e) {} }
    if (Mic.stream) Mic.stream.getTracks().forEach(function (t) { t.stop(); });
    Mic.stream = Mic.ctx = Mic.src = Mic.node = null;
  };
  // iOS starts an AudioContext only from a touch: the first touch after a wake-word start lets it run
  document.addEventListener("touchend", function () { if (Mic.ctx && Mic.ctx.state === "suspended" && Mic.ctx.resume) Mic.ctx.resume(); }, true);

  /* ================= one Assist pipeline run over the websocket ================= */
  /** o: { start: "stt" | "wake_word", end: "stt" | "tts" }; on(type, data) gets every pipeline event. Audio frames go to
      run.send (each prefixed with the run's binary handler id); run.finish() sends the empty frame that ends the audio. */
  function pipelineRun(o, on) {
    var ha = RW.Home.ha, ws = ha && ha.ws;
    if (!ws || ws.readyState !== 1) { on("error", { code: "no-connection", message: window.RW.tr("Not connected to Home Assistant.") }); on("run-end", {}); return null; }
    var id = ha.nextId++, handler = null, queue = [], over = false;
    var run = {
      send: function (buf) {
        if (over || run.finished) return;
        if (handler == null) { if (queue.length < 60) queue.push(buf); return; }
        var out = new Uint8Array(buf.byteLength + 1); out[0] = handler; out.set(new Uint8Array(buf), 1);
        if (ws.readyState === 1) ws.send(out.buffer);
      },
      finish: function () { if (run.finished || over) return; run.finished = true; if (handler != null && ws.readyState === 1) ws.send(new Uint8Array([handler]).buffer); },
      end: function () { if (over) return; over = true; delete ha.subs[id]; delete ha.pending[id]; }
    };
    ha.pending[id] = { resolve: function () {}, reject: function (e) { if (over) return; on("error", { code: "rejected", message: window.RW.tr("Assist: ") + ((e && e.message) || window.RW.tr("not available")) }); run.end(); on("run-end", {}); } };
    ha.subs[id] = function (ev) {
      if (over) return;
      var d = ev.data || {};
      if (ev.type === "run-start") {
        handler=d.runner_data && d.runner_data.stt_binary_handler_id;
        var q=queue;queue=[];
        if(handler!=null){
          var finished=run.finished;run.finished=false;q.forEach(run.send);
          if(finished)run.finish();
        }
      }
      on(ev.type, d);
      if (ev.type === "run-end" || ev.type === "error") { run.end(); if (ev.type === "error") on("run-end", {}); }
    };
    var msg = { id: id, type: "assist_pipeline/run", start_stage: o.start, end_stage: o.end, input: { sample_rate: 16000 } };
    if (o.start === "wake_word") msg.input.timeout = 3600;   // seconds of silence before the wake stage gives up (it restarts then)
    ws.send(JSON.stringify(msg));
    return run;
  }
  /** Pipeline events → report(kind, text), the same for push to talk and the wake word. done() once the run is over. */
  function voiceEvents(brain, report, done) {
    var answered = false, finished = false;
    function end() { if (!finished) { finished = true; if (done) done(); } }
    return function (type, d) {
      if (type === "wake_word-end") report("wake", "");
      if (type === "stt-vad-end") report("vad", "");
      if (type === "stt-end") {
        var t = (d.stt_output && d.stt_output.text) || "";
        report("stt", t);
        if (brain) {
          if (!t) { answered = true; report("error", window.RW.tr("Sorry, I didn't catch that.")); }
          else RW.Assist.ask(t, function (r) { answered = true; report(r.error ? "error" : "speech", r.error || r.text); });
        }
      }
      if (type === "intent-end") { answered = true; var sp = d.intent_output && d.intent_output.response && d.intent_output.response.speech; report("speech", (sp && sp.plain && sp.plain.speech) || window.RW.tr("Done.")); }
      if (type === "tts-end" && d.tts_output) RW.Assist.play(d.tts_output);
      if (!answered && type === "error" && d.code !== "wake-word-timeout") { answered = true; report("error", d.message || window.RW.tr("Assist could not understand that.")); }
      if (type === "run-end") end();
    };
  }

  /* ================= "Hey HomeMode": Home Assistant listens for its wake word (start_stage wake_word) =================
     On in Settings → Voice & Assistant, where the page has a microphone and Home Assistant's pipeline has a wake word
     (a wake-word engine such as openWakeWord). The microphone streams to Home Assistant while HomeMode is open and shown; a
     detection drops the orb in and the same run goes on to the question. Paused while push to talk or the overlay has it. */
  var Wake = RW.Wake = { on: false, run: null, paused: false, fails: 0, problem: "", info: null };
  Wake.want = function () { return RW.load("voice.wake", false) && RW.Assist.canMic() && !document.hidden && !!(Wake.info && Wake.info.wake); };
  Wake.update = function () {
    if (!RW.load("voice.wake", false) || !RW.Assist.canMic()) { Wake.stop(); return; }
    RW.Assist.pipelines(function (info) {
      Wake.info = info;
      if (Wake.want()) { if (!Wake.on) Wake.start(); } else Wake.stop();
    });
  };
  Wake.start = function () {
    Wake.on = true; Wake.problem = "";
    Mic.open(function (err) { if (err) { Wake.problem = err; Wake.on = false; return; } Wake.loop(); });
  };
  Wake.loop = function () {
    clearTimeout(Wake.t);
    if (!Wake.on || Wake.paused || Wake.run) return;
    if (A.layer) { Wake.waiting = true; return; }           // after the overlay goes (A.dismiss calls resume)
    var brain = brainSet(), failed = false;
    var handle = voiceEvents(brain, function (kind, text) {
      if (kind === "wake") { RW.haptic(); A.open({ wake: true }); }
      if (A.layer && A.layer.voice) A.layer.voice(kind, text);
    }, function () {
      if (Mic.sink === (Wake.run && Wake.run.send)) Mic.sink = null;
      Wake.run = null;
      Wake.fails = failed ? Math.min(Wake.fails + 1, 6) : 0;
      Wake.t = setTimeout(Wake.loop, failed ? 1000 * Math.pow(2, Wake.fails) : 250);
    });
    Wake.run = pipelineRun({ start: "wake_word", end: voiceEnd(brain) }, function (type, d) {
      if (!answered && type === "error" && d.code !== "wake-word-timeout") failed = true;
      if (type === "stt-vad-end" && Wake.run) Wake.run.finish();
      handle(type, d);
    });
    if (Wake.run) Mic.sink = Wake.run.send;
  };
  /** Push to talk takes the microphone: the wake run ends. */
  Wake.pause = function () { Wake.paused = true; clearTimeout(Wake.t); if (Wake.run) { if (Mic.sink === Wake.run.send) Mic.sink = null; Wake.run.finish(); Wake.run.end(); Wake.run = null; } };
  Wake.resume = function () {
    Wake.paused = false; Wake.waiting = false;
    if (Wake.on && Wake.want()) { clearTimeout(Wake.t); Wake.t = setTimeout(Wake.loop, 300); }
    else if (!Wake.on) setTimeout(function () { if (!Wake.on && !Mic.sink && !Mic.opening) Mic.close(); }, 1500);   // nothing listens: let the microphone go
  };
  Wake.stop = function () { Wake.on = false; Wake.pause(); Wake.paused = false; Mic.close(); };
  document.addEventListener("visibilitychange", function () { if (document.hidden) Wake.stop(); else Wake.update(); });

  RW.Assist = {
    /** Can this page talk? A microphone API, a secure page, a websocket to Home Assistant, and not the sample home. */
    canMic: function () {
      var H = RW.Home;
      return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && window.isSecureContext !== false && !!(H.ha && H.ha.ws) && !(H.ha && H.ha.fake);
    },
    /** Push to talk: one Assist pipeline run from speech (start_stage stt). report(kind, text): "vad" (speech ended), "stt" (what
        was heard), "speech" (the answer), "error". With RW.Brain's model chosen the pipeline only transcribes, and the model answers. */
    listen: function (report) {
      var stopped = false, run = null;
      Wake.pause();
      Mic.open(function (err) {
        if (stopped) { Wake.resume(); return; }
        if (err) { report("error", err); Wake.resume(); return; }
        var brain = brainSet();
        run = pipelineRun({ start: "stt", end: voiceEnd(brain) }, voiceEvents(brain, report, function () { Wake.resume(); }));
        if (run) Mic.sink = run.send; else Wake.resume();
      });
      return { stop: function () { stopped = true; if (run) { if (Mic.sink === run.send) Mic.sink = null; run.finish(); } } };
    },
    /** Home Assistant's preferred pipeline and its wake word: cb({ ok, wake, engine, name, pipeline }) (cached a minute). */
    pipelines: function (cb) {
      var H = RW.Home, now = Date.now();
      if (preferred()) { cb(pipeCache.v); return; }
      if (!H.ha || !H.ha.send || H.ha.fake) { cb({ ok: false, wake: false, engine: false }); return; }
      H.ha.send({ type: "assist_pipeline/pipeline/list" }).then(function (r) {
        var list = (r && r.pipelines) || [], pref = list.filter(function (x) { return x.id === (r && r.preferred_pipeline); })[0] || list[0] || null, engine = false, k;
        for (k in H.states) if (k.indexOf("wake_word.") === 0) engine = true;
        var wid = pref && pref.wake_word_entity && pref.wake_word_id ? pref.wake_word_id : null;
        var v = { ok: !!pref, stt: !!(pref && pref.stt_engine), tts: !!(pref && pref.tts_engine), wake: !!(wid && pref.stt_engine), engine: engine || !!(pref && pref.wake_word_entity), name: wid ? wakeName(wid) : null, pipeline: pref ? pref.name : null };
        pipeCache = { ha: H.ha, at: Date.now(), v: v }; cb(v);
      }, function () { cb({ ok: false, wake: false, engine: false }); });
    },
    /** A typed request: cb({ text, source } or { error }). */
    ask: function (text, cb) {
      var H = RW.Home;
      if (RW.Brain && RW.Brain.reply) {
        RW.Brain.reply(text).then(function (r) { if (r && r.answer) cb({ text: r.answer, source: r.source }); else cb({ error: window.RW.tr("Assist could not understand that.") }); },
          function () { cb({ error: window.RW.tr("Assist is not available.") }); });
        return;
      }
      if (!H.ha || !H.ha.send) { cb({ error: window.RW.tr("Not connected to Home Assistant.") }); return; }
      var msg = { type: "conversation/process", text: text }, agent = brainAgent();
      if (agent) msg.agent_id = agent;
      if (conv.id && Date.now() - conv.at < 300000) msg.conversation_id = conv.id;
      H.ha.send(msg).then(function (r) { conv.id = (r && r.conversation_id) || null; conv.at = Date.now(); cb({ text: speechOf(r) || window.RW.tr("Done.") }); },
        function (e) { cb({ error: window.RW.tr("Assist is not available: ") + ((e && e.message) || "error") }); });
    },
    /** A spoken answer from the pipeline: on the speaker chosen in Settings → Speaker, or in the browser. */
    play: function (out) {
      var H = RW.Home, spk = RW.load("answerSpeaker", null);
      if (spk && H.ha && !H.ha.fake && H.ha.call) {
        var id = out.media_id || out.media_source_id || (out.url ? (RW.Music ? RW.Music.haBase() : "") + out.url : null);
        if (id) { H.ha.call("media_player", "play_media", spk, { media_content_id: id, media_content_type: "music", announce: true }); return; }
      }
      if (out.url) { try { var audio=new Audio(RW.haImage(out.url)),owner=A.layer;
        if(owner){audio.onplaying=function(){owner.playing(true);};audio.onpause=audio.onended=audio.onerror=function(){owner.playing(false);};}
        var task=audio.play();if(task&&task.catch)task.catch(function(){if(owner)owner.playing(false);}); } catch (e) {} }
    },
    /** Which card an answer gets, from the question (AssistantCardView: weather, calendar). */
    cardFor: function (q) {
      q = String(q || "").toLowerCase(); var H = RW.Home;
      if (/\b(weather|forecast|rain|raining|snow|umbrella|sunny|outside)\b/.test(q) && H.weather && H.weather.temp != null) return "weather";
      if (/\b(calendar|schedule|agenda|events?|meetings?|appointments?|plans)\b/.test(q) && H.events && H.events.length) return "calendar";
      return null;
    }
  };



  /* ================= the overlay ================= */
  var A = RW.Assistant = { layer: null, keep: false };
  /** Opens the overlay: o.voice (listen now, while a finger holds), o.typing (the orb alone, tap it to type), o.ask (a question). */
  A.open = function (o) {
    o = o || {};
    if (A.layer) { if (o.ask) A.layer.ask(o.ask); return A.layer; }
    RW.Assist.pipelines(function () {});
    var App = RW.App, H = RW.Home, W = RW.W, HH = RW.H, m = Math.min(W, HH), classic = RW.classic;
    var st = { mode: "idle", heard: "", reply: "", card: null, page: false, field: false, problem: "" };
    var el = RW.el("div", "as" + (classic ? " as-classic" : "")), catcher = RW.el("div", "as-catch"), page = RW.el("div", "as-page"), scroll = RW.el("div", "as-scroll st-scroll"), text = RW.el("div", "as-text"), card = RW.el("div", "as-cardw");
    if(o.launcher)el.classList.add("as-launch");
    scroll.appendChild(text); scroll.appendChild(card); page.appendChild(scroll); el.appendChild(catcher); el.appendChild(page);
    RW.box(scroll, 0, 0, W, HH); scroll.style.padding = "0 " + px(W * 0.06) + " " + px(60); scroll.style.boxSizing = "border-box";
    text.style.marginTop = px(m * 0.115 - m * 0.061 * 0.28); text.style.fontSize = px(m * 0.061); text.style.maxWidth = px(m * 0.85);
    card.style.marginTop = px(26);
    var big=Math.min(116/RW.S,m*.19),orbBox=RW.el("div","as-orbbox");
    orbBox.setAttribute("role","button");orbBox.tabIndex=0;orbBox.setAttribute("aria-label",RW.tr("Assistant"));
    orbBox.onkeydown=function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();orbBox.click();}};
    el.appendChild(orbBox);
    var island=RW.siriSession();Mic.meter=island.sample;
    function layoutIsland(answerPage){
      var diameter=answerPage?m*.095:big;
      island.size(diameter*RW.S/.6);
      RW.box(orbBox,(W-diameter)/2,diameter*.16,diameter,diameter);
      orbBox.style.marginTop="env(safe-area-inset-top,0px)";
      text.style.marginTop="calc("+px(diameter*1.16+22)+" + env(safe-area-inset-top,0px))";
    }
    // the mic-in-use dot, centred at 25 % H on the left edge
    var dot = RW.el("div", "as-mdot"); RW.box(dot,W-24/RW.S,16/RW.S,7/RW.S,7/RW.S);dot.style.marginTop="env(safe-area-inset-top,0px)"; el.appendChild(dot);
    // heard text and the typing row along the bottom (Metrics.margin, 36 up)
    var bottom = RW.el("div", "as-bottom"); bottom.style.left = bottom.style.right = px(48); bottom.style.bottom = px(36);
    var heard = RW.el("div", "as-heard"); heard.style.fontSize = px(26); heard.style.marginBottom = px(14);
    var row = RW.el("div", "as-row"), form = RW.el("form", "as-form", window.RW.tr('<input type="text" placeholder="Ask HomeMode" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="send">'));
    var input = form.firstChild; form.style.height = px(76); form.style.borderRadius = px(38); input.style.fontSize = px(28); input.style.padding = "0 " + px(28);
    var mic = RW.glassCircle("mic.fill", 56, false, function () { toggleMic(); }, "as-mic"), xb = RW.glassCircle("xmark", 56, false, function () { A.dismiss(); }, "as-x");
    mic.style.marginLeft = xb.style.marginLeft = px(12);
    row.appendChild(form); row.appendChild(mic); row.appendChild(xb); bottom.appendChild(heard); bottom.appendChild(row); el.appendChild(bottom);

    var layer = A.layer = { el: el, name: "assistant", passThrough: false, st: st, timers: [] };
    var rec = null, autoT = null, startT = Date.now();
    function later(f, ms) { var t = setTimeout(f, ms); layer.timers.push(t); return t; }

    layer.playing=function(active){
      if(layer!==A.layer||layer.closing||!st.page)return;
      st.speaking=active;island.set(active?"speaking":"idle");
      if(!active&&!A.keep){clearTimeout(autoT);autoT=later(function(){if(A.layer===layer&&st.page&&!layer.dragging&&!st.speaking)A.dismiss();},4000);}
    };
    function render() {
      island.set(st.speaking&&st.page?"speaking":st.mode);
      orbBox.setAttribute("aria-label",RW.tr(st.page?"Close":"Type a request"));
      RW.toggleClass(el, "has-page", st.page);
      RW.toggleClass(el, "listening", st.mode === "listening");
      RW.toggleClass(el, "thinking", st.mode === "thinking");
      RW.toggleClass(dot, "on", st.mode === "listening");
      var h = st.problem || st.heard;
      heard.textContent = !st.page ? h : ""; heard.style.display = h && !st.page ? "block" : "none";
      RW.toggleClass(row, "on", st.field && !st.page);
      layoutIsland(st.page);
    }
    function cardHTML(kind) {
      var w = H.weather;
      if (kind === "weather" && w) {
        return '<div class="as-wcard" style="border-radius:' + px(38) + ';padding:' + px(40) + ' ' + px(30) + '"><div class="as-wrow">' + w.hours.slice(0, 8).map(function (h, i) {
          return '<div style="font-size:' + px(30) + '"><div style="font-weight:600">' + (i ? RW.hourLabel(h.time) : window.RW.tr("Now")) + '</div><div style="height:' + px(68) + ';margin-top:' + px(12) + '">' + RW.weatherIcon(h.cond, h.day, RW.n(56)) + '</div><div style="font-size:' + px(40) + ';font-weight:600;margin-top:' + px(12) + '">' + Math.round(h.temp) + '°</div></div>';
        }).join("") + '</div><div class="as-wsep" style="margin:' + px(22) + ' 0"></div><div class="as-wrow">' + w.days.slice(0, 6).map(function (d, i) {
          return '<div style="font-size:' + px(30) + '"><div style="font-weight:600">' + (i ? RW.DAYS[d.date.getDay()].slice(0, 3) : window.RW.tr("Today")) + '</div><div style="height:' + px(68) + ';margin-top:' + px(10) + '">' + RW.weatherIcon(d.cond, true, RW.n(56)) + '</div><div style="font-weight:500;margin-top:' + px(10) + '">' + Math.round(d.high) + '° / ' + Math.round(d.low) + '°</div></div>';
        }).join("") + '</div></div>';
      }
      if (kind === "calendar") {
        var now = new Date(), list = H.upcoming().slice(0, 4);
        return '<div class="as-agenda"><div style="font-size:' + px(30) + ';font-weight:700;margin-bottom:' + px(12) + '">' + RW.DAYS[now.getDay()] + ", " + RW.MONTHS[now.getMonth()] + " " + now.getDate() + '</div>' + list.map(function (e) {
          var c = e.color || "#FF9500", canceled = /^canceled/i.test(e.title), col = canceled ? "#8E8E93" : c;
          return '<div class="as-ev" style="padding:' + px(16) + ';border-radius:' + px(20) + ';margin-bottom:' + px(12) + ';background:' + (RW.alpha ? RW.alpha(col, 0.17) : "rgba(0,0,0,.06)") + ';color:' + (canceled ? col : (RW.mix ? RW.mix(c, "#000", 0.45) : "#333")) + '"><i style="width:' + px(6) + ';background:' + col + ';border-radius:' + px(3) + ';margin-right:' + px(14) + '"></i><span><span style="display:block;font-size:' + px(28) + ';font-weight:600' + (canceled ? ";text-decoration:line-through" : "") + '">' + esc(e.title) + '</span><span style="display:block;font-size:' + px(22) + ';opacity:.8;margin-top:' + px(3) + '">' + icon(e.allDay ? "calendar" : "clock", RW.n(20)) + ' ' + (e.allDay ? "all-day" : RW.shortTime(e.start) + " – " + RW.shortTime(e.end)) + '</span></span></div>';
        }).join("") + '</div>';
      }
      return "";
    }
    /** The white answer page: the wash (130 ms from +67 ms), the text (130 ms from +233 ms), the card (170 ms from +300 ms). */
    function answer(t, kind) {
      st.reply = t; st.card = kind || null; st.mode = "idle";
      text.innerHTML = esc(t).replace(/\n/g, "<br>"); card.innerHTML = cardHTML(st.card); card.style.display = st.card ? "block" : "none";
      scroll.scrollTop = 0;
      if (!st.page) { st.page = true; void page.offsetWidth; }
      render();
      speak(t);
      clearTimeout(autoT);
      if (!A.keep) autoT = later(function () { if (A.layer === layer && st.reply === t && !st.speaking && !layer.dragging) A.dismiss(); }, st.card ? 9000 : 6000);
    }
    function speak(t) {
      if (st.spokenByPipeline || RW.params.demo || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
      try { window.speechSynthesis.cancel(); var utterance=new window.SpeechSynthesisUtterance(t);
        utterance.onstart=function(){if(st.reply===t)layer.playing(true);};
        utterance.onend=utterance.onerror=function(){if(st.reply===t)layer.playing(false);};
        window.speechSynthesis.speak(utterance); } catch (e) {}
    }
    layer.ask = function (q) {
      q = String(q || "").replace(/^\s+|\s+$/g, ""); if (!q) return;
      st.heard = q; st.problem = ""; st.reply = ""; st.spokenByPipeline = false; st.mode = "thinking";
      if (st.page) { st.page = false; st.speaking=false; }
      stopMic(); render();
      var asked = Date.now();
      RW.Assist.ask(q, function (r) {
        if (A.layer !== layer || st.heard !== q) return;
        // the pill shows at least a moment before it contracts into the orb
        later(function () {
          if (A.layer !== layer || st.heard !== q) return;
          if (r.error) { st.mode = "idle"; answer(r.error, null); return; }
          answer(r.text, r.card || RW.Assist.cardFor(q));
        }, Math.max(0, 450 - (Date.now() - asked)));
      });
    };
    function startMic() {
      if (rec) return;
      if (!RW.Assist.canMic()) {
        st.problem = H.ha && H.ha.fake ? window.RW.tr("The sample home answers typed requests.") : window.isSecureContext === false ? window.RW.tr("Speaking needs a secure (https) address. Type instead.") : window.RW.tr("The microphone is not available here. Type instead.");
        showField(); render(); return;
      }
      var info = preferred();
      if (info && info.ok && !info.stt) {
        st.problem = RW.tr("Choose speech-to-text in Home Assistant’s preferred voice assistant. You can still type here.");
        showField(); return;
      }
      listening();
      rec = RW.Assist.listen(voice);
      RW.toggleClass(mic, "on", true);
    }
    function listening() { st.mode = "listening"; st.problem = ""; st.heard = ""; st.reply = ""; st.page = false; st.speaking=false; st.spokenByPipeline = voiceEnd(brainSet()) === "tts"; render(); }
    /** What the pipeline says, from push to talk or from the wake word. */
    function voice(kind, t) {
      if (A.layer !== layer) return;
      if (kind === "wake") { listening(); }
      if (kind === "vad") { stopMic(); st.mode = "thinking"; render(); }
      if (kind === "stt") { st.heard = t; st.mode = "thinking"; render(); }
      if (kind === "speech") { if (rec) { rec.stop(); rec = null; } RW.toggleClass(mic, "on", false); answer(t, RW.Assist.cardFor(st.heard)); }
      if (kind === "error") { stopMic(); st.mode = "idle"; st.problem = t; st.field = true; render(); }
    }
    layer.voice = voice;
    function stopMic() { var was = !!rec; if (rec) { rec.stop(); rec = null; } RW.toggleClass(mic, "on", false); if (st.mode === "listening") st.mode = was ? "thinking" : "idle"; }
    function toggleMic() { if (rec && st.mode === "listening") { stopMic(); render(); } else startMic(); }
    function showField() { st.field = true; render(); }
    layer.release = function () { if (rec && st.mode === "listening") { stopMic(); render(); } };

    form.addEventListener("submit", function (e) { e.preventDefault(); var q = input.value; input.value = ""; try { input.blur(); } catch (er) {} layer.ask(q); });
    // the orb alone: tapping it brings up the field to type instead of speaking
    orbBox.addEventListener("click", function (e) { e.stopPropagation(); if (st.page) { A.dismiss(); return; } showField(); try { input.focus(); } catch (er) {} });
    catcher.addEventListener("click", function (e) { e.stopPropagation(); if (!st.page) A.dismiss(); });
    page.addEventListener("click", function (e) { e.stopPropagation(); if (!layer.swiped) A.dismiss(); });

    /* ---------- the answer page swipes away sideways like a face, and the face slides in behind it (§21.4) ---------- */
    var pitch = W * 1.025;
    function placeSwipe(x) {
      page.style.webkitTransform = page.style.transform = x ? "translate3d(" + px(x) + ",0,0)" : "";
      orbBox.style.marginLeft = x ? px(x) : "";
      if (!classic && x) { App.moving = true; App.layoutPages(x - (x > 0 ? pitch : -pitch)); }
    }
    layer.down = function (p, target) {
      if (target && target.closest && target.closest(".as-row, .gcircle")) return null;
      if (!st.page) return null;
      var s0 = p, samples = [p], x = 0;
      layer.swiped = false;
      return { claimed: false,
        move: function (q) {
          samples.push(q); while (samples.length > 2 && q.t - samples[0].t > 80) samples.shift();
          var dx = q.x - s0.x, dy = q.y - s0.y;
          if (!this.claimed && Math.abs(dx) > 20 && Math.abs(dx) > Math.abs(dy) * 1.2) { this.claimed = true; layer.dragging = true; layer.swiped = true; if (layer.spring) layer.spring._stop(); }
          if (this.claimed) { x = dx; placeSwipe(x); }
        },
        up: function () {
          if (!this.claimed) return;
          var a = samples[0], b = samples[samples.length - 1], v = b.t - a.t > 12 ? (b.x - a.x) / ((b.t - a.t) / 1000) : 0;
          var predicted = x + v * 0.25, go = Math.abs(predicted) > W * 0.3, target = go ? (predicted > 0 ? pitch : -pitch) : 0;
          setTimeout(function () { layer.swiped = false; }, 0);
          var finish = function () {
            layer.dragging = false;
            if (go) { A.dismiss(true); } else { placeSwipe(0); App.moving = false; App.layoutPages(0); }
          };
          if (classic) { page.classList.add("as-slide"); placeSwipe(target); setTimeout(finish, 320); return; }
          layer.spring = new RW.Spring(x, function (val) { placeSwipe(val); });
          layer.spring.to(target, [0.3, 0.95], v, function (d) { if (d) finish(); });
        },
        cancel: function () { layer.dragging = false; placeSwipe(0); App.moving = false; App.layoutPages(0); } };
    };
    layer.close = function () { A.dismiss(); };
    layer.relayout = function () { A.dismiss(true); };
    layer.cleanup = function () {
      island.stop();if(Mic.meter===island.sample)Mic.meter=null;
      clearTimeout(autoT);
      layer.timers.forEach(clearTimeout); layer.timers = [];
      if (rec) { rec.stop(); rec = null; }
      try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {}
    };
    layer.state = function () { return { mode: st.mode, heard: st.heard, reply: st.reply, card: st.card, page: st.page, field: st.field, problem: st.problem }; };

    App.push(layer);
    // native shows the orb alone until there is something to type into. A browser can't raise the keyboard by itself, so when
    // typing is the way in (no microphone) the field shows at once, and so it does on a page without a touch screen
    st.field = !!o.typing || !("ontouchstart" in window);
    render();
    el.classList.add("in");
    if (o.voice) startMic();
    if (o.wake) listening();
    if (o.ask) layer.ask(o.ask);
    layer.startT = startT;
    return layer;
  };
  /** Fades the overlay out (MOTION: .smooth); `now` after a swipe has already taken the page off. */
  A.dismiss = function (now) {
    var layer = A.layer; if (!layer || layer.closing) return;
    layer.closing = true; A.layer = null; layer.cleanup();
    var App = RW.App;
    function gone() { App.pop(layer); App.moving = false; App.layoutPages(0); Wake.resume(); }
    if (now) { gone(); return; }
    layer.el.classList.add("as-out"); layer.el.style.opacity = 0;
    setTimeout(gone, 260);
  };

  /* ================= the entry: touch and hold the top of a face ================= */
  (function hook() {
    var stage = document.getElementById("stage");
    if (!stage) { document.addEventListener("DOMContentLoaded", hook); return; }
    var timer = null, s = null, held = false, touchAt = 0;
    function eligible(p) {
      var App = RW.App, f = App.face && App.face();
      return p.x <= RW.W*.70 && p.y < 90 && !A.layer && !App.layers.length && !App.editingNow && f && !f.editing && !(f.tileAt && f.tileAt(p)) && !document.querySelector(".su");
    }
    function begin(x, y) {
      clear(); var p = { x: x / RW.S, y: y / RW.S };
      if (!eligible(p)) return;
      s = p;
      timer = setTimeout(function () {
        timer = null; held = true;
        // the face's own touch ends here: the router sees a cancel, the finger now belongs to the assistant
        var ev = document.createEvent("Event"); ev.initEvent("touchcancel", true, true); stage.dispatchEvent(ev);
        RW.haptic();
        A.open({ voice: RW.Assist.canMic(), typing: !RW.Assist.canMic() });
      }, 500);
    }
    function move(x, y) { if (timer && s && Math.abs(x / RW.S - s.x) + Math.abs(y / RW.S - s.y) > 10) clear(); }
    function end() { if (timer) clear(); if (held) { held = false; if (A.layer && A.layer.release) A.layer.release(); } s = null; }
    function clear() { clearTimeout(timer); timer = null; }
    stage.addEventListener("touchstart", function (e) { touchAt = Date.now(); if(e.target.closest&&e.target.closest(".hv-island,.hi-dismiss,.notice10,.card10")){clear();return;} if (e.touches && e.touches.length > 1) { clear(); return; } var t = e.changedTouches && e.changedTouches[0]; if (t) begin(t.clientX, t.clientY); }, true);
    stage.addEventListener("touchmove", function (e) { var t = e.changedTouches && e.changedTouches[0]; if (t) move(t.clientX, t.clientY); }, true);
    stage.addEventListener("touchend", end, true);
    stage.addEventListener("touchcancel",function(){if(!held){clear();s=null;}},true);
    stage.addEventListener("mousedown", function (e) { if (e.button !== 0 || Date.now() - touchAt < 800) return; if(e.target.closest&&e.target.closest(".hv-island,.hi-dismiss,.notice10,.card10")){clear();return;} begin(e.clientX, e.clientY); }, true);
    window.addEventListener("mousemove", function (e) { if (timer) move(e.clientX, e.clientY); }, true);
    window.addEventListener("mouseup", function () { if (timer || held) end(); }, true);
  })();

  // "Hey HomeMode" starts by itself once Home Assistant is connected (when it's on in Settings and possible here)
  (function boot() { var n = 0; (function wait() { if (!RW.Home.connected) { if (n++ < 200) setTimeout(wait, 500); return; } Wake.update(); })(); })();

  // Both entry points open the same HomeMode overlay. Voice is opt-in.
  A.launch=function(){
    if(A.layer || RW.App.editingNow || document.querySelector(".su"))return;
    return A.open({typing:true,launcher:true});
  };
  RW.registerApp("siriAI",{title:"Siri AI",glyph:"sparkles",open:A.launch});

  /* ?assistant=<question>: the overlay over the face with that question answered (kept up, like native -preview) */
  RW.harnessHooks = RW.harnessHooks || [];
  RW.harnessHooks.push({ when: function (p) { return !!p.assistant; }, run: function (p) {
    A.keep = true;
    setTimeout(function () { A.open(p.assistant === "1" ? { typing: true } : { ask: p.assistant }); }, 300);
  } });
})();
