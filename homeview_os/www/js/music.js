/* HomeMode Web: music (homeview-ipad/docs/MUSIC-ACCOUNTS.md, the spec all three apps follow). Version 1 of the web app plays only
   what Home Assistant already has: its media_player entities, classified by integration, Music Assistant first. The add-on
   stores no music tokens; "Connect" opens the user's own Home Assistant (or Music Assistant), which runs the provider's sign-in,
   and HomeMode notices the new player by itself. Port of HAMusicSource.swift and MusicAccounts.swift. */
(function () {
  "use strict";
  var RW = window.RW, Home = RW.Home;

  // supported_features bits (HA MediaPlayerEntityFeature)
  var PAUSE = 1, SEEK = 2, VOLUME_SET = 4, VOLUME_MUTE = 8, PREVIOUS = 16, NEXT = 32, PLAY_MEDIA = 512, SELECT_SOURCE = 2048, PLAY = 16384, BROWSE = 131072;
  var KINDS = ["musicAssistant", "spotify", "sonos", "appleTV", "cast", "other"];
  var KIND_TITLE = { musicAssistant: "Music Assistant", spotify: "Spotify", sonos: "Sonos", appleTV: "Apple TV", cast: window.RW.tr("Google Cast"), other: "Home Assistant" };
  /** The services, in the spec's order, with their colours and the verbatim how-to lines (§5). */
  var SERVICES = [
    { id: "appleMusic", title: "Apple Music", symbol: "music.note", tint: "rgb(250,45,72)" },
    { id: "spotify", title: "Spotify", symbol: "dot.radiowaves.left.and.right", tint: "rgb(29,185,84)" },
    { id: "tidal", title: window.RW.tr("Tidal"), symbol: "water.waves", tint: "#000", howTo: window.RW.tr("Add Tidal in Music Assistant (Settings → Providers), then it plays here.") },
    { id: "deezer", title: "Deezer", symbol: "waveform", tint: "rgb(162,56,255)", howTo: window.RW.tr("Add Deezer in Music Assistant (Settings → Providers), then it plays here.") },
    { id: "youtubeMusic", title: "YouTube Music", symbol: "play.fill", tint: "rgb(255,0,0)", howTo: window.RW.tr("Add YouTube Music in Music Assistant (Settings → Providers), then it plays here.") },
    { id: "amazonMusic", title: "Amazon Music", symbol: "music.quarternote.3", tint: "rgb(37,209,218)", howTo: window.RW.tr("Play it on an Echo or a Sonos speaker in Home Assistant, or through Music Assistant, then control it here.") }
  ];
  // Apple Music can't be signed in to on the web without shipping a MusicKit private key (§2b): it plays through Music Assistant
  // or a HomePod / Apple TV in Home Assistant, so its row explains that the same way the others do.
  var APPLE_WEB = window.RW.tr("Add Apple Music in Music Assistant (Settings → Providers), or play it on a HomePod or Apple TV in Home Assistant, then control it here.");
  var SUBTITLE = { throughHA: window.RW.tr("Connected through Home Assistant"), throughMusicAssistant: window.RW.tr("Available through Music Assistant"), notConnected: window.RW.tr("Not connected"),
    notInBuild: window.RW.tr("Not set up in this build"), noPublicAPI: window.RW.tr("Use through Music Assistant") };
  var MA_ADDON = "d5369777_music_assistant";

  function platform(id) { return (Home.areas.platform || {})[id]; }
  function attr(s, k) { return s && s.attributes ? s.attributes[k] : undefined; }
  function classify(s) {
    var id = s.entity_id.toLowerCase(), p = platform(s.entity_id);
    if (p === "music_assistant" || p === "mass") return "musicAssistant";
    if (p === "spotify") return "spotify";
    if (p === "sonos") return "sonos";
    if (p === "apple_tv") return "appleTV";
    if (p === "cast") return "cast";
    if (attr(s, "mass_player_type") != null || attr(s, "active_queue") != null || id.indexOf("_mass") >= 0 || id.indexOf("music_assistant") >= 0) return "musicAssistant";
    if (id.indexOf("media_player.spotify") === 0) return "spotify";
    return "other";
  }
  function base(n) {
    var s = String(n || "").toLowerCase().replace(/^\s+|\s+$/g, "");
    [" (ma)", " 2", window.RW.tr(" (music assistant)")].forEach(function (suf) { if (s.length > suf.length && s.slice(-suf.length) === suf) s = s.slice(0, -suf.length); });
    return s;
  }
  function name(s) { return (s.attributes && s.attributes.friendly_name) || s.entity_id.split(".")[1].replace(/_/g, " "); }
  function player(s) {
    var f = +(attr(s, "supported_features") || 0);
    return { id: s.entity_id, state: s, kind: classify(s), name: name(s), status: s.state, playing: s.state === "playing", features: f,
      supports: function (bit) { return (f & bit) !== 0; }, app: attr(s, "app_name") || attr(s, "source") || null };
  }

  /** Every usable player, best first. A speaker Music Assistant also offers is listed once, as the MA player (§3). */
  function players() {
    var list = [], k;
    for (k in Home.states) {
      if (k.indexOf("media_player.") !== 0) continue;
      var s = Home.states[k];
      if (s.state === "unavailable" || Home.areas.hidden[k]) continue;
      list.push(player(s));
    }
    var ma = {}; list.forEach(function (p) { if (p.kind === "musicAssistant") ma[base(p.name)] = 1; });
    list = list.filter(function (p) { return p.kind === "musicAssistant" || p.kind === "spotify" || !ma[base(p.name)]; });
    list.sort(function (a, b) { return (KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind)) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0); });
    return list;
  }
  /** Every player before de-duplication: a Sonos playing Spotify still says Home Assistant provides Spotify. */
  function allPlayers() { var out = []; for (var k in Home.states) if (k.indexOf("media_player.") === 0 && Home.states[k].state !== "unavailable" && !Home.areas.hidden[k]) out.push(player(Home.states[k])); return out; }
  function hasMA() { return players().some(function (p) { return p.kind === "musicAssistant"; }); }
  function maCount() { return players().filter(function (p) { return p.kind === "musicAssistant"; }).length; }
  /** Home Assistant already provides this service (§3). */
  function provides(id) {
    var p = allPlayers();
    if (id === "spotify") return p.some(function (x) { return x.kind === "spotify" || /spotify/i.test(x.app || ""); });
    if (id === "appleMusic") return p.some(function (x) { return x.kind === "appleTV" && (x.app === "Music" || attr(x.state, "app_id") === "com.apple.TVMusic"); });
    return false;
  }
  function haConnected() { return !!Home.connected; }

  /** One row's state in Settings → Music (§5), for the web app (no direct sign-in in v1). */
  function rowState(id) {
    if (!haConnected()) return id === "spotify" ? "notConnected" : "noPublicAPI";
    if (provides(id)) return "throughHA";
    if (hasMA()) return "throughMusicAssistant";
    return id === "spotify" ? "notConnected" : "noPublicAPI";
  }

  /* ---------- the active player and the unified NowPlaying (§4) ---------- */
  var prefs = { source: RW.load("music.source", null), speaker: RW.load("music.speaker", null) };
  function lastChanged(p) { var t = p.state.last_changed; return t ? RW.date(t).getTime() : 0; }
  /** The default speaker while it plays or is paused; then the player already followed, while it plays or is paused (pausing
      never jumps to another room); then whatever plays (MA first, then most recent); then the default speaker; then the most
      recently paused one; then the first (§3, HAMusicSource.current). */
  var followed = null;
  function current() {
    var p = players(), pref = prefs.speaker, i;
    if (!p.length) return null;
    function live(x) { return x.status === "playing" || x.status === "paused"; }
    var pick = null;
    for (i = 0; i < p.length && !pick; i++) if (p[i].id === pref && live(p[i])) pick = p[i];
    for (i = 0; i < p.length && !pick; i++) if (p[i].id === followed && live(p[i])) pick = p[i];
    if (!pick) {
      var playing = p.filter(function (x) { return x.playing; }).sort(function (a, b) { return (KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind)) || (lastChanged(b) - lastChanged(a)); });
      pick = playing[0] || null;
    }
    for (i = 0; i < p.length && !pick; i++) if (p[i].id === pref) pick = p[i];
    if (!pick) pick = p.filter(function (x) { return x.status === "paused"; }).sort(function (a, b) { return lastChanged(b) - lastChanged(a); })[0] || p[0];
    followed = pick.id;
    return pick;
  }
  /** Every speaker for Default Speaker and the speaker menus. The HA Spotify integration's entity is an account, not a speaker:
      its Spotify Connect devices (source_list) are listed instead, as "<entity>|<device>"; picking one sends select_source. */
  function speakers() {
    var out = [];
    players().forEach(function (p) {
      if (p.kind === "spotify") { (attr(p.state, "source_list") || []).forEach(function (d) { out.push({ id: p.id + "|" + d, name: d, detail: window.RW.tr("Spotify Connect"), active: p.playing && attr(p.state, "source") === d }); }); return; }
      out.push({ id: p.id, name: p.name, detail: p.kind === "other" ? null : KIND_TITLE[p.kind], active: p.playing });
    });
    return out;
  }
  /** A speaker's name in a picker: a name two sources share says which it is ("Kitchen (Music Assistant)"). */
  function speakerLabels() {
    var list = speakers(), n = {};
    list.forEach(function (s) { var k = s.name.toLowerCase(); n[k] = (n[k] || 0) + 1; });
    return list.map(function (s) { return { id: s.id, label: n[s.name.toLowerCase()] > 1 && s.detail ? s.name + " (" + (s.detail === "MA" ? "Music Assistant" : s.detail) + ")" : s.name }; });
  }
  // Keep the display identifier on our gateway only. Never send HA credentials to cover providers.
  function covers(pl,a){
    var out=[],id=pl.id,track=[a.media_content_id,a.media_title,a.media_artist,a.media_album_name].join("|"),h=0;
    if(!a.media_title&&!a.media_content_id&&!a.entity_picture)return out;
    for(var i=0;i<track.length;i++)h=(h*31+track.charCodeAt(i))|0;
    function add(u){if(u&&out.indexOf(u)<0)out.push(u);}
    function gateway(path){
      var q=new URLSearchParams(path.search),p=path.pathname;
      if(!/^\/api\/(media_player_proxy|media_player_artwork)\/media_player\.[a-z0-9_]+$/.test(p))return;
      var args=new URLSearchParams();
      if(q.get('token'))args.set('token',q.get('token'));
      args.set('t',q.get('t')||String(h));args.set('display',RW.Access&&RW.Access.display||'');
      add("ha"+p+"?"+args.toString());
    }
    [a.entity_picture,a.media_image_url,a.media_thumbnail,a.thumbnail,a.album_art,a.entity_picture_local].forEach(function(raw){
      if(typeof raw!=="string"||!raw)return;
      try{
        var u=new URL(raw.replace(/^api\//,"/api/"),location.origin);
        if(/^\/api\/media_player_(proxy|artwork)\//.test(u.pathname))gateway(u);
        else if(/^https?:\/\//i.test(raw)&&!u.username&&!u.password)add(u.href);
        else if(/^\/local\//.test(raw)&&u.origin===location.origin)add(u.href);
      }catch(ex){}
    });
    if(/^media_player\.[a-z0-9_]+$/.test(id))gateway(new URL("/api/media_player_proxy/"+id,location.origin));
    var video=String(a.media_content_id||""),match=video.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?.*?v=|shorts\/|embed\/)|youtube:\/\/)([a-zA-Z0-9_-]{11})(?:[?&#/]|$)/);
    if(match||(/youtube/i.test(a.app_name||a.source||"")&&/^[a-zA-Z0-9_-]{11}$/.test(video)))add("https://i.ytimg.com/vi/"+(match?match[1]:video)+"/hqdefault.jpg");
    return out;
  }
  RW.coverImage=function(img,urls){
    var next=0;
    img.referrerPolicy="no-referrer";img.decoding="async";
    img.onload=function(){img.style.visibility="visible";};
    img.onerror=function(){if(next<urls.length)img.src=urls[next++];else{img.onerror=null;img.remove();}};
    img.style.visibility="hidden";img.onerror();
  };
  function now() {
    var pl = current();
    var n = { source: "homeAssistant", sourceDetail: "", title: "", artist: "", album: "", artwork: null, isPlaying: false, position: 0, duration: 0, positionAt: Date.now(),
      volume: null, speaker: null, can: { playPause: false, next: false, previous: false, seek: false, volume: false, search: false, changeSpeaker: false } };
    if (!pl) return n;
    var s = pl.state, a = s.attributes || {};
    n.sourceDetail = pl.kind === "other" ? "" : KIND_TITLE[pl.kind];
    n.title = a.media_title || ""; n.artist = a.media_artist || a.media_album_artist || a.media_series_title || ""; n.album = a.media_album_name || "";
    n.covers=covers(pl,a); n.artwork=n.covers[0]||null;
    n.isPlaying = pl.playing && !(pl.status === "off" || pl.status === "standby" || pl.status === "idle");
    n.duration = +(a.media_duration || 0); n.position = +(a.media_position || 0);
    n.positionAt = a.media_position_updated_at ? RW.date(a.media_position_updated_at).getTime() : Date.now();
    n.volume = a.volume_level != null ? +a.volume_level : null;
    n.muted = !!a.is_volume_muted;
    n.speaker = { id: pl.id, name: pl.name, kind: "haPlayer" };
    n.can = { playPause: pl.supports(PAUSE) || pl.supports(PLAY), next: pl.supports(NEXT), previous: pl.supports(PREVIOUS), seek: pl.supports(SEEK) && n.duration > 0,
      volume: pl.supports(VOLUME_SET), mute: pl.supports(VOLUME_MUTE), search: hasMA(), changeSpeaker: speakers().length > 1 };
    n.player = pl;
    return n;
  }
  /** The position now, interpolated between Home Assistant's reads while it plays. */
  function position(n) { if (!n || !n.duration) return 0; var p = n.position + (n.isPlaying ? (Date.now() - n.positionAt) / 1000 : 0); return Math.max(0, Math.min(n.duration, p)); }

  /* ---------- commands: only to the active player, and only what it supports ---------- */
  function call(svc, data) { var n = now(); if (!n.player) return; Home.ha.call("media_player", svc, n.player.id, data); }
  var volT = null, seekT = null;
  var api = {
    playPause: function () { var n = now(); if (n.can.playPause) call("media_play_pause"); },
    next: function () { if (now().can.next) call("media_next_track"); },
    previous: function () { if (now().can.previous) call("media_previous_track"); },
    seek: function (t) { if (!now().can.seek) return; clearTimeout(seekT); seekT = setTimeout(function () { call("media_seek", { seek_position: Math.round(t) }); }, 150); },
    setVolume: function (v) { if (!now().can.volume) return; v = Math.round(Math.max(0, Math.min(1, v)) * 100) / 100; clearTimeout(volT); volT = setTimeout(function () { call("volume_set", { volume_level: v }); }, 120); },
    setMuted: function (v) { if (!now().can.mute) return; call("volume_mute", { is_volume_muted: !!v }); },
    /** Default speaker; and what plays moves there when Music Assistant can carry its queue (§3 "Change speaker"). */
    setSpeaker: function (id) {
      var from = current(); prefs.speaker = id; RW.save("music.speaker", id);
      if (id && id.indexOf("|") > 0) { var bar = id.indexOf("|"); Home.ha.call("media_player", "select_source", id.slice(0, bar), { source: id.slice(bar + 1) }); Home.emit("music"); return; }
      var to = null; players().forEach(function (p) { if (p.id === id) to = p; });
      if (from && to && from.id !== to.id && from.kind === "musicAssistant" && to.kind === "musicAssistant" && from.playing) Home.ha.call("music_assistant", "transfer_queue", to.id, { source_player: from.id });
      Home.emit("music");
    },
    setSource: function (s) { prefs.source = s; RW.save("music.source", s); Home.emit("music"); },
    /** Music Assistant search (return_response), ten results (§3). Like native, it works whenever any Music Assistant player
        exists, not only when one is the current player. */
    search: function (text) {
      if (!maPlayer()) return Promise.resolve([]);
      return maCall("search", { name: text, limit: 10, media_type: ["track", "album", "playlist", "artist"] }).then(function (resp) {
        var out = [];
        [["tracks", "track"], ["playlists", "playlist"], ["albums", "album"], ["artists", "artist"]].forEach(function (g) { out = out.concat(items(resp[g[0]], g[1])); });
        return out.slice(0, 10);
      });
    },
    /** Recently played tracks and the library's playlists, from Music Assistant's library (get_library). */
    recent: function () { return maPlayer() ? maCall("get_library", { media_type: "track", order_by: "last_played", limit: 10 }).then(function (r) { return items(r.items || r.tracks, "track"); }) : Promise.resolve([]); },
    playlists: function () { return maPlayer() ? maCall("get_library", { media_type: "playlist", order_by: "name", limit: 20 }).then(function (r) { return items(r.items || r.playlists, "playlist"); }) : Promise.resolve([]); },
    /** Plays on the current player when it is a Music Assistant one, else on the Music Assistant speaker HomeMode would pick. */
    play: function (item) {
      var pl = current(); if (!pl) return;
      var ma = pl.kind === "musicAssistant" ? pl : maPlayer();
      // Now Playing follows the speaker the song went to (without changing the saved default speaker)
      if (ma) { followed = ma.id; Home.ha.call("music_assistant", "play_media", ma.id, { media_id: item.id, media_type: item.kind }); Home.emit("music"); }
      else Home.ha.call("media_player", "play_media", pl.id, { media_content_id: item.id, media_content_type: item.kind || "music" });
    }
  };
  /** The Music Assistant player for search and play: the current one if it is MA, else the default speaker if MA, else the first. */
  function maPlayer() {
    var c = current(), list = players().filter(function (p) { return p.kind === "musicAssistant"; });
    if (c && c.kind === "musicAssistant") return c;
    for (var i = 0; i < list.length; i++) if (list[i].id === prefs.speaker) return list[i];
    return list[0] || null;
  }
  function items(list, kind) {
    return (list || []).filter(function (i) { return i.uri && i.name; }).map(function (i) {
      return { id: i.uri, title: i.name, subtitle: (i.artists || []).map(function (a) { return a.name; }).join(", ") || kind, kind: i.media_type || kind, image: i.image || null };
    });
  }
  /** A Music Assistant service with return_response, against its loaded config entry. */
  function maCall(service, data) {
    return Home.ha.send({ type: "config_entries/get", domain: "music_assistant" }).then(function (list) {
      var e = (list || []).filter(function (x) { return x.state === "loaded"; })[0] || (list || [])[0];
      if (!e) return {};
      data.config_entry_id = e.entry_id;
      return Home.ha.send({ type: "call_service", domain: "music_assistant", service: service, return_response: true, service_data: data }).then(function (r) { return (r && r.response) || {}; });
    }).catch(function () { return {}; });
  }

  /* ---------- linking through Home Assistant (§6.2, §6.3) ---------- */
  /** Home Assistant's address as a person's browser reaches it: the page's own origin under ingress, else the address HA reports. */
  function haBase() {
    if (/\/api\/hassio_ingress\//.test(location.pathname)) return location.protocol + "//" + location.host;
    var c = Home.config || {};
    // only an http(s) address with nothing that could end the link: never a javascript: one from HA's settings (review 2, L-5)
    var cands = [c.internal_url, c.external_url, RW.haURLHint];
    for (var i = 0; i < cands.length; i++) if (cands[i] && /^https?:\/\/[^\s"'<>`\\]+$/i.test(String(cands[i]))) return String(cands[i]).replace(/\/+$/, "");
    return location.protocol + "//" + location.hostname + ":8123";
  }
  /** The Home Assistant page that adds the service: Spotify's config flow, or the Music Assistant add-on (its page, or the store). */
  function linkFor(target) {
    var b = haBase();
    if (target === "spotify") return b + "/_my_redirect/config_flow_start?domain=spotify";
    return hasMA() ? b + "/hassio/ingress/" + MA_ADDON : b + "/_my_redirect/supervisor_addon?addon=" + MA_ADDON;
  }

  RW.Music = {
    SERVICES: SERVICES, SUBTITLE: SUBTITLE, APPLE_WEB: APPLE_WEB, KIND_TITLE: KIND_TITLE, FEATURES: { PAUSE: PAUSE, SEEK: SEEK, VOLUME_SET: VOLUME_SET, PREVIOUS: PREVIOUS, NEXT: NEXT, PLAY_MEDIA: PLAY_MEDIA, SELECT_SOURCE: SELECT_SOURCE, PLAY: PLAY, BROWSE: BROWSE },
    classify: classify, players: players, speakers: speakers, speakerLabels: speakerLabels, provides: provides, hasMA: hasMA, maCount: maCount, rowState: rowState, haConnected: haConnected,
    current: current, now: now, position: position, prefs: prefs, haBase: haBase, linkFor: linkFor,
    playPause: api.playPause, next: api.next, previous: api.previous, seek: api.seek, setVolume: api.setVolume, setMuted: api.setMuted, setSpeaker: api.setSpeaker,
    setSource: api.setSource, search: api.search, play: api.play, recent: api.recent, playlists: api.playlists, maPlayer: function () { return maPlayer(); },
    /** The connected sources for Default Source: the web app has one, Home Assistant, when it has players. */
    sources: function () { return haConnected() && players().length ? ["homeAssistant"] : []; },
    /** What the Settings sidebar shows (MusicAccounts.summary). */
    summary: function () { return this.sources().length ? window.RW.tr("Home") : window.RW.tr("Off"); }
  };
})();
