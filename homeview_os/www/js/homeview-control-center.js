/* HomeMode Control Center — standalone controller. */
(function () {
  "use strict";
  var RW=window.RW, App=RW.App, Home=RW.Home, px=RW.px;
  /* ================= Control Center ================= */
  var CC = RW.CC = {};
  var system=[["connection","Home Assistant","wifi"],["settings","Settings","gearshape.fill"],["assistant","Assistant","sparkles"],["guest","Guest Mode","person.2"],["motion","Reduce motion","accessibility"],["dim","Dim display","square"],["night","Night mode","moon.fill"],["silent","Silent mode","bell.slash.fill"],["timers","Timers","timer"],["intercom","Intercom","waveform"],["wallpaper","Wallpaper","photo"]];
  var core=[["nowPlaying","Now Playing","music.note"],["brightness","Display brightness","sun.max.fill"],["volume","Media volume","speaker.wave.2.fill"]],coreIds=core.map(function(x){return x[0];});
  /* The default quick controls: Night Mode takes the slot the Dim shortcut held (the brightness slider
     above already dims; Night Mode is the low-light control). "Dim display" stays in the catalog. */
  var initial=["connection","settings","assistant","motion","night"];
  function unique(a,max){return (Array.isArray(a)?a:[]).filter(function(v,i,all){return typeof v==="string"&&v.length<260&&all.indexOf(v)===i;}).slice(0,max);}
  function catalog(){
    var all=core.map(function(x){return {id:x[0],name:RW.tr(x[1]),symbol:x[2],group:"core"};}).concat(system.map(function(x){return {id:x[0],name:RW.tr(x[1]),symbol:x[2],group:"quick"};}));
    (Home.accessories||[]).filter(function(a){return ["light","blinds","fan","switch","thermostat","lock","garage","media","vacuum"].indexOf(a.kind)>=0||a.sensorType==="washer";}).forEach(function(a){all.push({id:a.id,name:a.name,symbol:RW.symbol(a),group:"home",accessory:a});});
    (Home.scenes||[]).forEach(function(a){all.push({id:a.id,name:a.name,symbol:a.symbol||"play.fill",group:"home",scene:a});});
    Object.keys(Home.states||{}).filter(function(k){return k.indexOf("automation.")===0;}).forEach(function(k){var a=Home.states[k];all.push({id:k,name:(a.attributes||{}).friendly_name||k,symbol:"bolt.fill",group:"home",automation:true});});
    return all;
  }
  function defaults(){
    var allowed=["light","blinds","fan","switch","thermostat","lock","garage","media"],ids=[];
    (Home.favorites||[]).concat(Home.accessories||[]).forEach(function(a){if(allowed.indexOf(a.kind)>=0&&ids.indexOf(a.id)<0&&ids.length<4)ids.push(a.id);});
    return {core:coreIds.slice(),quick:initial.slice(),home:ids};
  }
  CC.config=function(){var p=RW.load("controlCenter",null);return p?{core:(Array.isArray(p.core)?unique(p.core,3).filter(function(k){return coreIds.indexOf(k)>=0;}):coreIds.slice()),quick:unique(p.quick,5).filter(function(k){return system.some(function(x){return x[0]===k;});}),home:unique(p.home,4).filter(function(k){return /^[a-z0-9_]+\.[a-z0-9_]+$/.test(k);})}:defaults();};
  CC.catalog=catalog;
  CC.editConfig=function(group,id,action){
    if(group!=="home"&&group!=="quick"&&group!=="core")return false;
    var p=CC.config(),a=p[group],i=a.indexOf(id),item=catalog().filter(function(x){return x.id===id&&x.group===group;})[0];
    if(action==="add"&&item&&i<0&&a.length<(group==="home"?4:group==="core"?3:5))a.push(id);
    else if(action==="remove"&&i>=0)a.splice(i,1);
    else if(action==="up"&&i>0){a.splice(i,1);a.splice(i-1,0,id);}
    else if(action==="down"&&i>=0&&i<a.length-1){a.splice(i,1);a.splice(i+1,0,id);}
    else return false;
    RW.save("controlCenter",p);return true;
  };
  CC.reset=function(){RW.save("controlCenter",null);};
  CC.move=function(draft,group,id,to){
    var a=draft&&draft[group];if(!Array.isArray(a)||!Number.isInteger(to))return false;
    var from=a.indexOf(id);if(from<0||to<0||to>=a.length)return false;
    a.splice(from,1);a.splice(to,0,id);return true;
  };
  CC.edit=function(){return CC.layer||CC.open();};

  CC.open = function (dragging) {
    if (CC.layer) return CC.layer;
    var W = RW.W, H = RW.H, m = Math.min(W, H, Math.max(278/RW.S,W*.25)/.82), portrait = H > W;
    var overApp = App.layers.length > 0, dy = overApp ? 0 : -0.04;
    // upright, as native: the date and time near the top (5.9 % of the height), Now Playing lower (28.6 %)
    var x0 = (W - m) / 2, y0 = portrait ? H * 0.286 - (0.245 + dy) * m : (H - m) / 2;
    y0=(H-m*1.10)/2-dy*m;
    var headY=y0+(.103+dy)*m;
    var el = RW.el("div", "cc"), back = RW.el("div", "cc-back"), body = RW.el("div", "cc-body");
    el.appendChild(back); el.appendChild(body);
    var layer = CC.layer = { el: el, name:"controlCenter", passThrough: false },draft=null,selected=null,gallery=null,draggingTile=false,suppressClick=0;
    function config(){return draft||CC.config();}
    function colX(i) { return 0.09 + i * 0.17; }
    function box(e, x, y, w, h) { RW.box(e, x0 + x * m, y0 + (y + dy) * m, w * m, h * m); body.appendChild(e); return e; }
    var now = new Date();
    var hd = RW.el("div", "cc-head");
    hd.innerHTML = '<div style="font-size:' + px(m * 0.034) + ';font-weight:600;opacity:.58">' + (RW.DAYS[now.getDay()] + ", " + RW.MONTHS[now.getMonth()].slice(0, 3) + " " + now.getDate()).toUpperCase() + '</div><div class="num" data-clock="1" style="font-size:' + px(m * 0.035) + ';font-weight:600;opacity:.85;margin-top:' + px(m * 0.006) + '">' + RW.clock(now) + '</div>';
    RW.box(hd, x0 + 0.115 * m, headY); body.appendChild(hd);
    var profile=RW.Profile.get(),prof = RW.el("button", "ccg cc-profile", '<span class="cc-avatar">'+RW.Profile.avatar(m*.035)+'</span><span class="ell">'+RW.esc(profile.name)+'</span>');
    prof.type="button";prof.setAttribute("aria-label",RW.tr("Display profile"));RW.box(prof, x0 + .62*m, headY, .29*m, Math.max(44/RW.S,.10*m));body.appendChild(prof);
    prof.addEventListener("click",function(e){e.stopPropagation();if(draft||Date.now()<suppressClick)return;CC.close();
      // Guest Mode hub (1.2.0): a guest's profile row is the PIN-protected exit; an owner's offers the quick entry beside the profile page
      if(RW.Access&&RW.Access.restricted()){RW.Access.askExit();return;}
      RW.Settings.open("profile");});
    // Now Playing: the unified NowPlaying (music.js): what the active player plays, and only the controls it supports
    var np = RW.el("div", "ccg np"); np.style.borderRadius = px(m * 0.055); box(np, colX(0), 0.245, 0.48, 0.31);
    var npBar = null;
    function drawNP() {
      var n = RW.Music.now(), has = !!n.title, fake = Home.ha && Home.ha.fake;
      if (!RW.Music.players().length) {
        // a home with no media players: nothing to play on, so no transport and no progress bar (sparse-homes U5)
        np.innerHTML = '<div class="np-art" style="left:' + px(m * 0.025) + ';top:' + px(m * 0.03) + ';width:' + px(m * 0.095) + ';height:' + px(m * 0.095) + ';border-radius:' + px(m * 0.018) + '">' + RW.icon("hifispeaker.fill", RW.n(m * 0.04)) + '</div>' +
          '<div class="np-t" style="left:' + px(m * 0.135) + ';top:' + px(m * 0.03) + ';width:' + px(m * 0.31) + ';height:' + px(m * 0.095) + '"><div class="ell" style="font-size:' + px(m * 0.032) + window.RW.tr(';font-weight:600">Not Playing</div></div>') +
          '<div style="position:absolute;left:' + px(m * 0.025) + ';right:' + px(m * 0.025) + ';top:' + px(m * 0.17) + ';font-size:' + px(Math.max(11/RW.S,m * 0.026)) + window.RW.tr(';line-height:1.25;opacity:.7">No speakers in Home Assistant</div>');
        layer.now = null; npBar = null; return;
      }
      var art = has && fake ? RW.art(2) : n.artwork ? '<img src="' + RW.esc(n.artwork) + '" style="width:100%;height:100%;object-fit:cover">' : RW.icon("hifispeaker.fill", RW.n(m * 0.04));
      var can = [n.can.previous, n.can.playPause, n.can.next];
      np.innerHTML = '<div class="np-art" style="left:' + px(m * 0.025) + ';top:' + px(m * 0.03) + ';width:' + px(m * 0.095) + ';height:' + px(m * 0.095) + ';border-radius:' + px(m * 0.018) + '">' + art + '</div>' +
        '<div class="np-t" style="left:' + px(m * 0.135) + ';top:' + px(m * 0.03) + ';width:' + px(m * 0.225) + ';height:' + px(m * 0.095) + '"><div class="ell" style="font-size:' + px(m * 0.032) + ';font-weight:600">' + RW.esc(has ? n.title : window.RW.tr("Not Playing")) + '</div>' + (has ? '<div class="ell" style="font-size:' + px(m * 0.032) + ';opacity:.7">' + RW.esc(n.artist || (n.speaker ? n.speaker.name : "")) + '</div>' : "") + '</div>' +
        '<div class="np-bar" data-seek="1" style="left:' + px(m * 0.025) + ';top:' + px(m * 0.161) + ';width:' + px(m * 0.425) + ';height:' + px(m * 0.011) + '"><i style="width:0"></i></div>' +
        ['backward.fill', n.isPlaying ? 'pause.fill' : 'play.fill', 'forward.fill'].map(function (s, i) { var x = [0.09, 0.238, 0.388][i], sz = i === 1 ? 0.058 : 0.045; return '<div class="np-b" data-np="' + i + '" style="left:' + px(m * x - m * 0.05) + ';top:' + px(m * 0.242 - m * 0.035) + ';width:' + px(m * 0.1) + ';height:' + px(m * 0.07) + ';opacity:' + (can[i] && (has || i === 1) ? 1 : 0.3) + '">' + RW.icon(s, RW.n(m * sz)) + '</div>'; }).join("");
      // AirPlay, as native: which speaker plays (Music's speaker menu)
      np.innerHTML += '<div class="np-air" data-airplay="1" style="right:' + px(m * 0.02) + ';top:' + px(m * 0.025) + ';width:' + px(m * 0.06) + ';height:' + px(m * 0.06) + '">' + RW.icon("airplay.audio", RW.n(m * 0.034)) + '</div>';
      var cover=np.querySelector(".np-art img");
      if(cover&&!fake&&n.covers)RW.coverImage(cover,n.covers);
      layer.now = n; npBar = np.querySelector(".np-bar i"); tickNP();
    }
    /** The progress bar, interpolated between Home Assistant's position reads while it plays. */
    function tickNP() { var n = layer.now; if (npBar && n) npBar.style.width = (n.duration ? RW.Music.position(n) / n.duration * 100 : 0).toFixed(2) + "%"; }
    drawNP();
    layer.npTimer = setInterval(tickNP, 1000);
    np.addEventListener("click", function (e) {
      var t = e.target, n = layer.now; if (!n||draft) return;
      var sk = t.closest && t.closest("[data-seek]");
      if (sk) { e.stopPropagation(); if (!n.can.seek) return; var r = sk.getBoundingClientRect(), fr = RW.clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1); n.position = fr * n.duration; n.positionAt = Date.now(); tickNP(); RW.Music.seek(fr * n.duration); return; }
      if (t.closest && t.closest("[data-airplay]")) { e.stopPropagation(); CC.close(); if (RW.MusicApp && RW.MusicApp.chooseSpeaker) RW.MusicApp.chooseSpeaker(null); return; }
      var b = t.closest && t.closest("[data-np]"); if (!b) return; e.stopPropagation();
      var i = +b.getAttribute("data-np");
      if (i === 1) RW.Music.playPause(); else if (i === 0) RW.Music.previous(); else RW.Music.next();
    });
    function slider(col, sym, tint, value, change) {
      var s = RW.el("div", "ccg slider"), fill = RW.el("div", "sl-fill"), g = RW.el("div", "sl-g", RW.icon(sym, RW.n(m * 0.05)));
      s.appendChild(fill); s.appendChild(g); s.style.borderRadius = px(m * 0.07);
      box(s, colX(col), 0.245, 0.14, 0.31);
      g.style.bottom = px(m * 0.065 - m * 0.03);
      var hgt = 0.31 * m;
      function set(v) { fill.style.height = (v * 100).toFixed(1) + "%"; g.style.color = v * hgt > m * 0.065 + m * 0.025 ? tint : "#fff"; }
      set(value);
      s.slide = function (p) { var v = RW.clamp(1 - (p.y - (y0 + (0.245 + dy) * m)) / hgt, 0, 1); set(v); change(v); };
      return s;
    }
    var vol = RW.Music.now();
    var bright = slider(3, "sun.max.fill", "rgb(245,212,26)", 1 - RW.load("dim", 0) / 0.7, function (v) { App.setDim((1 - v) * 0.7); });
    var volume = slider(4, "speaker.wave.2.fill", "rgb(61,181,224)", vol.volume != null ? vol.volume : 0.3, function (v) { RW.Music.setVolume(v); });
    if (!vol.can.volume) volume.style.opacity = 0.5;
    if (!RW.Music.players().length) { volume.style.opacity = 0.35; volume.slide = function () {}; volume.querySelector(".sl-fill").style.height = "0%"; }
    var actions={
      connection:function(){CC.close();RW.Settings.open("home");},settings:function(){CC.close();RW.Settings.open();},
      // Guest Mode quick entry (1.2.0): an owner puts this display into Guest Mode with its saved policy, confirmed first;
      // a restricted display never sees this control (the catalog filter in homeview-access.js drops it, and the profile
      // row is the PIN-protected exit instead)
      guest:function(){CC.close();
        if(!(RW.Access&&RW.Access.ready&&!RW.Access.restricted()))return;
        if(confirm(RW.tr("Put this display into Guest Mode?"))){RW.Access.enter(null);}},

      assistant:function(){CC.close();if(RW.Assistant)setTimeout(function(){RW.Assistant.open({typing:true});},300);},
      motion:function(){var r=document.documentElement,on=!r.classList.contains("reduce");RW.save("reduce",on);RW.toggleClass(r,"reduce",on);},
      night:function(){if(RW.NightMode){RW.NightMode.toggle();drawQuick();}},
      dim:function(){App.setDim(RW.load("dim",0)>.3?0:.6);},
      silent:function(){if(RW.SoundPrefs)RW.SoundPrefs.set("silent",!RW.SoundPrefs.get().silent);},
      timers:function(){CC.close();App.openScreen("timers");},
      intercom:function(){CC.close();if(RW.HomeAlerts)RW.HomeAlerts.intercom();},
      wallpaper:function(){CC.close();RW.Settings.open("wallpaper");}
    };
    var toolbar=RW.el("div","hv-cc-toolbar");body.appendChild(toolbar);
    var remove=RW.el("button","hv-cc-remove","");remove.type="button";remove.setAttribute("aria-label",RW.tr("Remove selected control"));
    remove.innerHTML='<span aria-hidden="true">−</span>';body.appendChild(remove);remove.hidden=true;
    var quickEls=[];
    function drawQuick(){
      quickEls.forEach(function(x){if(x.parentNode)x.parentNode.removeChild(x);});quickEls=[];
      var ids=config().quick;
      for(var i=0;i<(draft?5:ids.length);i++)(function(i){
        var id=ids[i],b=system.filter(function(x){return x[0]===id;})[0];
        var e=RW.el("button","ccg round btn"+(!b?" hv-cc-empty":"")+(id==="night"&&RW.NightMode&&RW.NightMode.active()?" on":""),RW.icon(b?b[2]:"plus",RW.n(m*.14*.4)));e.type="button";
        box(e,colX(i),.585,.14,.14);e.setAttribute("aria-label",b?b[1]:RW.tr("Add shortcut"));e.title=b?b[1]:RW.tr("Add shortcut");quickEls.push(e);
        e.setAttribute("data-cc-group","quick");e.setAttribute("data-cc-index",i);if(id)e.setAttribute("data-cc-id",id);
        e.onclick=function(ev){ev.stopPropagation();if(Date.now()<suppressClick||layer.closing)return;if(draft){if(!id)openGallery("quick");else selectControl("quick",id);return;}if(id)actions[id]();};
      })(i);
    }
    var row = RW.el("div", "cc-row"); RW.box(row, x0 + 0.09 * m, y0 + (0.75 + dy) * m); body.appendChild(row);
    function invoke(c,detail){
      if(!c||layer.closing||draft)return;
      if(c.accessory){
        var a=Home.byId(c.id);if(!a||!a.reachable)return;
        if(detail||a.kind==="vacuum"||a.sensorType==="washer"||["light","switch","fan","blinds"].indexOf(a.kind)<0){CC.close();App.openDetail(a.id,null);}
        else RW.AccessoryControls.quick(a,null,function(id){CC.close();App.openDetail(id,null);});
      }else if(c.scene)Home.run(c.scene);else if(c.automation&&Home.ha)Home.ha.call("automation","trigger",c.id,{skip_condition:false});
    }
    function drawRow() {
      var by={};catalog().forEach(function(c){by[c.id]=c;});
      var ids=config().home,tiles=ids.map(function(id){return by[id]||{id:id,name:id,symbol:"exclamationmark.triangle",group:"home"};});
      if(draft)while(tiles.length<4)tiles.push(null);
      row.innerHTML="";
      for(var i=0;i<tiles.length;i+=2){
        var line1=RW.el("div","cc-line");if(i)line1.style.marginTop=px(Math.max(m*.012,6/RW.S));
        tiles.slice(i,i+2).forEach(function(c,j){
          var a=c&&c.accessory,active=a&&a.isOn&&a.reachable,available=c&&(a?a.reachable:!!(c.scene||c.automation));
          var t=RW.el("button","ccg acc"+(active?" on":"")+(!c?" hv-cc-empty":""));t.type="button";t.disabled=!draft&&!available;
          t.style.width=px(m*.395);t.style.height=px(Math.max(m*.106,44/RW.S));t.style.borderRadius=px(m*.027);t.style.padding="0 "+px(m*.025);
          if(j)t.style.marginLeft=px(m*.03);
          t.setAttribute("data-cc-group","home");t.setAttribute("data-cc-index",i+j);if(c)t.setAttribute("data-cc-id",c.id);
          t.innerHTML=c?'<span style="width:'+px(m*.05)+';color:'+(RW.accessoryInk?RW.accessoryInk(a,active,active):"inherit")+'">'+RW.icon(c.symbol,RW.n(m*.039))+'</span><span style="margin-left:'+px(m*.015)+';min-width:0;text-align:left"><div class="ell" style="font-size:'+px(Math.max(12/RW.S,m*.03))+';font-weight:600">'+RW.esc(c.name)+'</div><div class="ell" style="font-size:'+px(Math.max(11/RW.S,m*.026))+';opacity:.7">'+RW.esc(!available?RW.tr("Unavailable"):a?a.statusText||(a.isOn?"On":"Off"):c.automation?RW.tr("Run automation"):RW.tr("Run"))+'</div></span>':RW.icon("plus",RW.n(m*.04))+' Add control';
          t.onclick=function(e){e.stopPropagation();if(Date.now()<suppressClick)return;if(draft){if(c)selectControl("home",c.id);else openGallery("home");return;}invoke(c,false);};
          line1.appendChild(t);
        });row.appendChild(line1);
      }
    }
    var coreEls={nowPlaying:np,brightness:bright,volume:volume},coreEmpty=null;
    function drawCore(){
      if(coreEmpty){coreEmpty.remove();coreEmpty=null;}
      coreIds.forEach(function(k){var e=coreEls[k];e.style.display="none";e.removeAttribute("data-cc-group");e.removeAttribute("data-cc-id");e.removeAttribute("data-cc-index");});
      var ids=config().core,x=.09,remaining=coreIds.filter(function(k){return ids.indexOf(k)<0;});
      ids.forEach(function(k,i){var e=coreEls[k],w=k==="nowPlaying"?.48:.14;e.style.display="";e.setAttribute("data-cc-group","core");e.setAttribute("data-cc-id",k);e.setAttribute("data-cc-index",i);RW.box(e,x0+x*m,y0+(.245+dy)*m,w*m,.31*m);x+=w+.03;});
      if(draft&&remaining.length){var width=Math.max(.14,.91-x);coreEmpty=RW.el("button","ccg hv-cc-empty hv-cc-core-add",RW.icon("plus",RW.n(m*.04))+RW.tr("<span>Add</span>"));coreEmpty.type="button";RW.box(coreEmpty,x0+x*m,y0+(.245+dy)*m,width*m,.31*m);coreEmpty.onclick=function(e){e.stopPropagation();openGallery("core");};body.appendChild(coreEmpty);}
    }
    function clearSelection(){selected=null;remove.hidden=true;Array.prototype.forEach.call(body.querySelectorAll(".hv-cc-selected"),function(e){e.classList.remove("hv-cc-selected");});}
    function selectControl(group,id){
      clearSelection();selected={group:group,id:id};
      var tile=Array.prototype.find.call(body.querySelectorAll("[data-cc-id]"),function(e){return e.getAttribute("data-cc-id")===id&&e.getAttribute("data-cc-group")===group;});
      if(!tile)return;tile.classList.add("hv-cc-selected");var r=tile.getBoundingClientRect(),b=body.getBoundingClientRect(),d=Math.max(30,Math.min(42,m*RW.S*.065));
      remove.style.cssText="left:"+(r.left-b.left-d*.28)+"px;top:"+(r.top-b.top-d*.28)+"px;width:"+d+"px;height:"+d+"px;";remove.hidden=false;
    }
    function rerender(){drawCore();drawQuick();drawRow();if(selected)selectControl(selected.group,selected.id);}
    function closeGallery(){if(gallery){gallery.remove();gallery=null;}}
    function openGallery(group){
      closeGallery();gallery=RW.el("section","hv-cc-gallery rw-scroll");
      var source=catalog().filter(function(c){return c.group===group&&draft[group].indexOf(c.id)<0;});
      gallery.innerHTML='<header><strong>'+ (group==="quick"?"Add shortcut":group==="core"?"Add system control":"Add home control")+RW.tr('</strong><button data-cc-close-gallery type="button" aria-label="Close">×</button></header><input type="search" placeholder="Search controls" aria-label="Search controls"><div class="hv-cc-catalog"></div>');
      body.appendChild(gallery);var grid=gallery.querySelector(".hv-cc-catalog");
      function render(q){grid.innerHTML="";source.filter(function(c){return c.name.toLowerCase().indexOf(q.toLowerCase())>=0;}).forEach(function(c){var t=RW.el("button","hv-cc-candidate",RW.icon(c.symbol,26)+'<span>'+RW.esc(c.name)+'</span>');t.type="button";t.onclick=function(){if(draft[group].length<(group==="quick"?5:group==="core"?3:4)){draft[group].push(c.id);closeGallery();rerender();selectControl(group,c.id);}};grid.appendChild(t);});if(!grid.children.length)grid.textContent=RW.tr("No additional controls available.");}
      gallery.querySelector("input").oninput=function(){render(this.value);};gallery.querySelector("[data-cc-close-gallery]").onclick=closeGallery;render("");
    }
    function endEdit(save){
      if(!draft)return;if(save)RW.save("controlCenter",draft);
      draft=null;closeGallery();clearSelection();body.classList.remove("hv-cc-editing");toolbar.innerHTML="";rerender();
    }
    layer.beginEdit=function(){
      if(draft||layer.closing)return;var p=CC.config();draft={core:p.core.slice(),quick:p.quick.slice(),home:p.home.slice()};
      body.classList.add("hv-cc-editing");
      toolbar.innerHTML=RW.tr('<button type="button" data-cc-cancel>Cancel</button><span>Arrange controls</span><button type="button" data-cc-done>Done</button>');
      toolbar.querySelector("[data-cc-cancel]").onclick=function(){endEdit(false);};toolbar.querySelector("[data-cc-done]").onclick=function(){endEdit(true);};rerender();
    };
    remove.onclick=function(e){e.stopPropagation();if(!draft||!selected)return;var a=draft[selected.group],i=a.indexOf(selected.id);if(i>=0)a.splice(i,1);clearSelection();rerender();};
    drawCore();drawQuick();drawRow();
    layer.update = function () { if(!draft&&!draggingTile){drawNP();drawRow();drawQuick();} };
    layer.down = function (p, target) {
      var t=target&&target.closest&&target.closest("[data-cc-group]");
      if(draft){
        if(!t||gallery||!t.getAttribute("data-cc-id"))return null;
        var group=t.getAttribute("data-cc-group"),id=t.getAttribute("data-cc-id"),moved=false,ghost=null,slots=[],last=-1,original=draft[group].slice(),origin=t.getBoundingClientRect();
        Array.prototype.forEach.call(body.querySelectorAll("[data-cc-group]"),function(e){if(e.getAttribute("data-cc-group")===group){var r=e.getBoundingClientRect();slots.push({i:+e.getAttribute("data-cc-index"),x:r.left+r.width/2,y:r.top+r.height/2});}});
        function show(){Array.prototype.forEach.call(body.querySelectorAll("[data-cc-id]"),function(e){if(e!==ghost&&e.getAttribute("data-cc-id")===id)e.classList.add("hv-cc-placeholder");});}
        return {claimed:true,move:function(q){var dx=q.x-p.x,dy=q.y-p.y;if(!moved&&Math.hypot(dx,dy)<9)return;
          if(!moved){moved=true;clearSelection();var br=body.getBoundingClientRect();ghost=t.cloneNode(true);ghost.removeAttribute("data-cc-id");ghost.removeAttribute("data-cc-group");ghost.removeAttribute("data-cc-index");ghost.setAttribute("aria-hidden","true");ghost.classList.add("hv-cc-drag");ghost.style.cssText="position:absolute;left:"+(origin.left-br.left)+"px;top:"+(origin.top-br.top)+"px;width:"+origin.width+"px;height:"+origin.height+"px;border-radius:"+getComputedStyle(t).borderRadius;body.appendChild(ghost);show();}
          ghost.style.transform="translate("+px(dx)+","+px(dy)+") scale(1.06)";
          var best=last,dist=Infinity;slots.forEach(function(s){var dd=Math.hypot(s.x-q.x*RW.S,s.y-q.y*RW.S);if(dd<dist){dist=dd;best=s.i;}});
          best=Math.min(original.length-1,best);if(best<0||best===last)return;last=best;
          var before={};Array.prototype.forEach.call(body.querySelectorAll("[data-cc-id]"),function(e){if(e!==ghost)before[e.getAttribute("data-cc-id")]=e.getBoundingClientRect();});
          draft[group]=original.slice();CC.move(draft,group,id,best);rerender();show();
          Array.prototype.forEach.call(body.querySelectorAll("[data-cc-id]"),function(e){var k=e.getAttribute("data-cc-id"),old=before[k];if(e===ghost||k===id||!old||!e.animate)return;var r=e.getBoundingClientRect();e.animate([{transform:"translate("+(old.left-r.left)+"px,"+(old.top-r.top)+"px)"},{transform:"translate(0,0)"}],{duration:180,easing:"cubic-bezier(.2,.8,.2,1)"});});
        },up:function(){if(ghost)ghost.remove();if(moved){suppressClick=Date.now()+450;rerender();}selectControl(group,id);},cancel:function(){if(ghost)ghost.remove();draft[group]=original;rerender();selectControl(group,id);}};
      }
      var sl = target && target.closest && target.closest(".slider");
      if (sl) { var s2 = sl === bright ? bright : volume; var moved=false,held=false,timer=setTimeout(function(){held=true;layer.beginEdit();selectControl("core",s2===bright?"brightness":"volume");},550);return {claimed:true,move:function(q){if(held)return;if(Math.hypot(q.x-p.x,q.y-p.y)>8){clearTimeout(timer);moved=true;s2.classList.add("touch");s2.slide(q);}},up:function(q){clearTimeout(timer);if(!held&&!moved)s2.slide(q||p);s2.classList.remove("touch");},cancel:function(){clearTimeout(timer);s2.classList.remove("touch");}}; }
      if(t&&t.getAttribute("data-cc-group")==="home"){
        var a=Home.byId(t.getAttribute("data-cc-id")),c=catalog().filter(function(x){return x.id===t.getAttribute("data-cc-id");})[0];
        if(a&&RW.AccessoryControls){draggingTile=true;
          var tr=RW.AccessoryControls.tileLevelTracker(p,a,t,function(which){suppressClick=Date.now()+450;if(which==="detail"){layer.beginEdit();selectControl("home",c.id);}else invoke(c,false);},function(){return !!layer.closing;},true),up=tr.up,can=tr.cancel;
          tr.up=function(q){up(q);draggingTile=false;suppressClick=Date.now()+450;};tr.cancel=function(){can();draggingTile=false;};return tr;}
      }
      var st = p,held=false,hold=null;
      hold=setTimeout(function(){held=true;suppressClick=Date.now()+600;layer.beginEdit();if(t&&t.getAttribute("data-cc-id"))selectControl(t.getAttribute("data-cc-group"),t.getAttribute("data-cc-id"));},550);
      return {claimed:true,move:function(q){if(Math.abs(q.x-st.x)+Math.abs(q.y-st.y)>10)clearTimeout(hold);},up:function(q){clearTimeout(hold);if(held)return;if(q.y-st.y < -70 || (Math.abs(q.y-st.y)<10&&!target.closest(".ccg, .cc-head")))CC.close();},cancel:function(){clearTimeout(hold);}};
    };
    layer.close = function () { CC.close(); };
    App.push(layer);
    document.documentElement.classList.add("ccopen");
    function reveal(q){q=RW.clamp(q,0,1);layer.progress=q;back.style.opacity=q;body.style.opacity=Math.min(1,q*1.4);body.style.webkitTransform=body.style.transform="translate3d(0,"+px(-H*.50*(1-q))+",0)";}
    layer.reveal=reveal;reveal(0);
    layer.finish=function(){var from=layer.progress;RW.tween(.24,"out",function(q){if(!layer.closing)reveal(from+(1-from)*q);});};
    if(!dragging)layer.finish();
    return layer;
  };
  CC.raise=function(start){
    var l=CC.open(true);
    if(!l)return {claimed:true,move:function(){},up:function(){},cancel:function(){}};
    return {claimed:true,move:function(p){l.reveal((p.y-start.y)/(RW.H*.42));},up:function(p){if(l.progress>.28||(p.y-start.y)>110/RW.S)l.finish();else CC.close();},cancel:function(){CC.close();}};
  };
  CC.close = function () {
    var layer = CC.layer; if (!layer || layer.closing) return; layer.closing = true; clearInterval(layer.npTimer);
    var back = layer.el.querySelector(".cc-back"), body = layer.el.querySelector(".cc-body"), H = RW.H;
    document.documentElement.classList.remove("ccopen");
    var from=layer.progress==null?1:layer.progress;
    RW.tween(.18,"out",function(q){if(layer.reveal)layer.reveal(from*(1-q));},function(){App.pop(layer);CC.layer=null;});
  };
})();
