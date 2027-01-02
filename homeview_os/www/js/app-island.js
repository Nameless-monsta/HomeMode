/* HomeMode activity pill. One visible-page watchdog, coalesced updates, stable controls. */
(function () {
  "use strict";
  var RW = window.RW, App = RW.App, Home = RW.Home;
  if (RW.Island) return;
  var I = RW.Island = {open:false, expanded:false, activity:null, el:null};
  var enabled=RW.load("islandEnabled",true);
  var last = "", dismissed = "", until = 0, frame = 0, watch = null, start, suppress = 0;
  function allowed(kind) {
    if (!RW.Access || !RW.Access.restricted()) return true;
    if (kind === "timer") return RW.Access.app("timers") || RW.Access.app("clock");
    return kind === "media" && RW.Access.can("media");
  }
  var shield,snapshot,mediaDirty=true,pinned="",deadline=0,hold,dragging=false;
  function identity(a){return a?JSON.stringify([a.kind,a.id]):"";}
  function activities(){
    var list=[],t=RW.Timers;
    if(t&&allowed("timer"))t.items.forEach(function(x){
      var left=t.left(x);
      if(left>0&&!x.ringing)list.push({kind:"timer",id:x.id,title:x.label||RW.tr("Timer"),remaining:left,total:x.total,paused:x.endsAt==null});
    });
    list.sort(function(a,b){return a.remaining-b.remaining;});
    if(Home.connected!==false){
      if(allowed("charging")&&RW.Tesla&&(RW.load("teslaVehicles",[])||[]).length){
        var car=RW.Tesla.current(),s=car&&RW.Tesla.snapshot(car);
        if(s&&s.isCharging&&!s.stale)list.push({kind:"charging",id:s.id,title:RW.tr("Charging"),battery:s.battery});
      }
      if(allowed("media")&&RW.Music){
        if(mediaDirty){snapshot=RW.Music.now();mediaDirty=false;}
        var n=snapshot;
        if(n&&n.title&&!(n.player&&/^(idle|off|standby|unavailable|unknown)$/.test(n.player.status))){
          var playing=n.isPlaying!=null?n.isPlaying:n.playing!==false;
          if(playing||!n.positionAt||Date.now()-n.positionAt<=30000)
            list.push({kind:"media",id:(n.speaker&&n.speaker.id)||(n.player&&n.player.id)||"music",title:n.title,artist:n.artist,art:n.artwork,covers:n.covers,playing:playing,can:n.can||{},duration:isFinite(n.duration)?+n.duration:0,speaker:n.speaker&&n.speaker.name});
        }
      }else{snapshot=null;mediaDirty=true;}
    }else{snapshot=null;mediaDirty=true;}
    if(Date.now()<until)list=list.filter(function(item){return key(item)!==dismissed;});
    var idx=list.findIndex(function(a){return identity(a)===pinned;});
    if(idx<0){
      pinned="";
      if(list.length>1&&list[0].kind==="timer"&&!(RW.Notices&&RW.Notices.present())){
        var music=list.findIndex(function(x){return x.kind==="media"&&x.playing;});
        if(music>0)list.unshift(list.splice(music,1)[0]);
      }
    }
    return idx>0?list.slice(idx).concat(list.slice(0,idx)):list;
  }
  function current(){return activities()[0];}
  function key(a) { return a ? JSON.stringify([a.kind,a.id,a.kind==="media" ? a.title : ""]) : ""; }
  function busy() {
    return document.hidden || (App.layers.length && !(App.layers.length===1 && App.layers[0].name==="homeScreen")) ||
      (RW.HomeScreen && RW.HomeScreen.editing) || (document.activeElement && !(I.el && I.el.contains(document.activeElement)) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
  }
  function hide() {if(shield)shield.style.display='none';
    cancel();
    if(I.open){I.el.style.display="none";I.el.textContent="";}
    I.open=I.expanded=false;I.activity=null;last="";
  }
  function cancel(){
    clearTimeout(hold);start=null;dragging=false;
    if(I.el)I.el.style.transform="translateX(-50%)";
  }
  function expand(on){
    I.expanded=on;deadline=Date.now()+10000;
    if(on)pinned=identity(I.activity);
    render();
  }
  function act(op,value){
    if(!enabled||busy()||(RW.Assistant&&RW.Assistant.layer)||!I.activity)return;
    mediaDirty=true;
    var list=activities(),a=list[0];
    if(!a||key(a)!==key(I.activity)||!allowed(a.kind))return render();
    deadline=Date.now()+10000;
    if(op==="toggle")return expand(!I.expanded);
    if(op==="cycle"&&list.length>1){pinned=identity(list[1]);I.activity=list[1];return render();}
    if(a.kind==="timer"){
      if(op==="cancel")return RW.Timers.cancel(a.id);
      if(op==="timer")RW.Timers.toggle(a.id);
      if(op==="extend")RW.Timers.extend(a.id,60);
      if(op==="open"&&(!RW.Access||!RW.Access.restricted()||RW.Access.app("timers")))RW.Timers.open(a.id);
    }else if(a.kind==="media"){
      if(op==="open"||op==="output"){
        if(RW.MusicApp&&(!RW.Access||!RW.Access.restricted()||RW.Access.app("music"))){
          if(op==="output"&&a.can.changeSpeaker)RW.MusicApp.chooseSpeaker();
          else RW.MusicApp.open(null);
        }
      }else if(op==="seek"&&a.can.seek&&a.duration>0&&isFinite(value)){
        RW.Music.seek(Math.min(a.duration,Math.max(0,value)));
      }else if(["previous","next","playPause"].indexOf(op)>=0&&a.can[op])RW.Music[op]();
    }
    render();
  }
  function mount(){
    var el=I.el=RW.el("div","hv-island");
    shield=RW.el("div","hi-dismiss");shield.style.display="none";(App.stage||document.body).appendChild(shield);
    ["touchstart","touchmove","touchend","mousedown","pointerdown"].forEach(function(k){shield.addEventListener(k,function(e){e.stopPropagation();});});
    shield.addEventListener("click",function(e){e.stopPropagation();expand(false);});
    el.addEventListener("mousedown",function(e){e.stopPropagation();});
    (App.stage||document.body).appendChild(el);
    ["touchstart","touchmove","touchend","touchcancel"].forEach(function(type){
      el.addEventListener(type,function(e){e.stopPropagation();},{passive:true});
    });
    el.addEventListener("contextmenu",function(e){e.preventDefault();});
    el.addEventListener("pointerdown",function(e){
      e.stopPropagation();
      if(!e.isPrimary||e.button!==0)return;
      deadline=Date.now()+10000;suppress=0;
      if(e.target.tagName==="INPUT"){dragging=true;return;}
      if(!e.target.closest('[data-is="toggle"]'))return;
      start={time:e.timeStamp,x:e.clientX,y:e.clientY,k:key(I.activity),id:e.pointerId};
      var button=e.target.closest("button");
      if(button.setPointerCapture)button.setPointerCapture(e.pointerId);
      if(I.activity.kind!=="charging")hold=setTimeout(function(){
        if(!start||start.k!==key(I.activity))return;
        cancel();suppress=Date.now()+600;act("open");
      },550);
    });
    el.addEventListener("pointermove",function(e){
      if(!start||start.id!==e.pointerId)return;
      var dx=e.clientX-start.x,dy=e.clientY-start.y;
      if(Math.abs(dx)+Math.abs(dy)>8){start.moved=true;clearTimeout(hold);}
      if(!document.documentElement.classList.contains("reduce")&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
        el.style.transform="translateX(-50%) translate("+Math.max(-14,Math.min(14,dx*.24))+"px,"+Math.max(-5,Math.min(18,dy*.32))+"px)";
    });
    el.addEventListener("pointercancel",cancel);
    el.addEventListener("pointerup",function(e){
      if(dragging){dragging=false;return;}
      if(!start||start.id!==e.pointerId)return;
      var dx=e.clientX-start.x,dy=e.clientY-start.y,same=start.k===key(I.activity);
      if(same&&!start.moved&&e.timeStamp-start.time>=550&&I.activity.kind!=="charging"){cancel();suppress=Date.now()+600;act("open");return;}
      cancel();
      if(Math.max(Math.abs(dx),Math.abs(dy))<18&&same)return;
      suppress=Date.now()+400;
      if(!same)return;
      if(Math.abs(dx)>Math.abs(dy)){
        if(Math.abs(dx)>30)act(I.activity.kind==="media"?(dx<0?"next":"previous"):"cycle");
      }else{
        if(dy<0&&!I.expanded){dismissed=key(I.activity);until=Date.now()+300000;}
        expand(dy>0);
      }
    });
    el.addEventListener("click",function(e){
      e.stopPropagation();
      var b=e.target.closest("button");
      if(b&&Date.now()>=suppress)act(I.expanded&&b.getAttribute("data-is")==="toggle"&&e.target.closest(".hm-disc")?"open":b.getAttribute("data-is"));
    });
    el.addEventListener("input",function(e){deadline=Date.now()+10000;paintSeek(e.target,+e.target.value);});
    el.addEventListener("change",function(e){dragging=false;act("seek",+e.target.value);});
    el.addEventListener("error",function(e){if(e.target.tagName==="IMG"&&!e.target.onerror)e.target.remove();},true);
    document.addEventListener("keydown",function(e){if(e.key==="Escape"&&I.expanded)expand(false);});
  }
  function clock(v){
    var s=Math.max(0,Math.floor(v)||0);
    return (s>=3600?Math.floor(s/3600)+":"+("0"+Math.floor(s/60)%60).slice(-2):Math.floor(s/60))+":"+("0"+s%60).slice(-2);
  }
  function paintSeek(input,pos){
    if(!input||!input.max)return;
    input.value=pos;
    input.style.setProperty("--played",100*pos/input.max+"%");
    input.setAttribute("aria-valuetext",clock(pos));
    var row=input.parentNode;row.firstChild.textContent=clock(pos);row.lastChild.textContent="−"+clock(input.max-pos);
  }
  function art(a){
    return '<span class="hm-disc">'+(RW.playerIcon||RW.icon)("music.note",15)+(a.art?'<img alt="" data-cover="1">':'')+'</span>';
  }
  function btn(op,label,body){
    return '<button type="button" data-is="'+op+'" aria-label="'+RW.esc(RW.tr(label))+'">'+body+'</button>';
  }
  I.collapse=function(){expand(false);};I.available=function(){return enabled&&!busy()&&!(RW.Assistant&&RW.Assistant.layer);};
  function render(){try{return refreshPill();}finally{if(RW.Notices)RW.Notices.layout();}}
  function refreshPill(){
    if(!enabled||busy()||(RW.Assistant&&RW.Assistant.layer))return hide();
    var list=activities(),a=list[0],side=list[1];
    if(!a)return hide();
    if(identity(I.activity)!==identity(a)){I.expanded=false;cancel();}
    if(I.expanded&&Date.now()>deadline&&!dragging&&!start&&!(document.activeElement&&I.el.contains(document.activeElement)&&document.activeElement.matches(":focus-visible")))I.expanded=false;
    I.activity=a;
    if(!I.el)mount();
    var el=I.el,big=I.expanded,timer=a.kind==="timer",media=a.kind==="media";
    shield.style.display=big?"block":"none";
    if(!big&&RW.Notices&&RW.Notices.present())side=null;
    var sig=JSON.stringify([key(a),big,a.title,a.artist,a.art,a.speaker,a.duration,a.playing,a.can,a.paused,a.battery,key(side),side&&side.title,side&&side.art]);
    if(sig!==last){
      var was=document.activeElement,focus=was&&el.contains(was)&&was.getAttribute("data-is"),morph=last&&el.firstChild.classList&&el.firstChild.classList.contains("wide")!==big;
      last=sig;I.open=true;el.style.display="block";
      var tools="",seek="",label="",badge="",sub="",icon=RW.playerIcon||RW.icon;
      if(media){
        var meta=a.artist||a.speaker||RW.tr("Music");
        badge=art(a);
        sub='<span class="hm-meter'+(a.playing?' playing':'')+'"><i></i><i></i><i></i><i></i><i></i></span>';
        if(big){
          label='<span class="hi-text"><strong dir="auto">'+RW.esc(a.title)+'</strong><small dir="auto">'+RW.esc(meta)+'</small></span>';
          if(a.can.previous)tools+=btn("previous","Previous",icon("backward.fill",32));
          if(a.can.playPause)tools+=btn("playPause",a.playing?"Pause":"Play",icon(a.playing?"pause.fill":"play.fill",33));
          if(a.can.next)tools+=btn("next","Next",icon("forward.fill",32));
          if(a.can.changeSpeaker&&(!RW.Access||!RW.Access.restricted()||RW.Access.app("music")))tools+=btn("output","Speaker",icon("speaker.wave.2.fill",18));
          if(a.duration>0)seek='<div class="hi-time"><span></span><input aria-label="'+RW.esc(RW.tr("Playback position"))+'" type="range" min="0" max="'+a.duration+'" step="1"'+(a.can.seek?'':' disabled')+'><span></span></div>';
        }
      }else if(timer){
        badge='<span class="hi-ring">'+icon("timer",15)+'</span>';
        label=(big?'<span class="hi-text"><small>'+RW.esc(a.title)+'</small>':'')+'<strong class="num"></strong>'+(big?'</span>':'');
        if(!big&&a.paused)sub=icon("pause.fill",12);
        if(big){
          tools=btn("timer",a.paused?"Play":"Pause",icon(a.paused?"play.fill":"pause.fill",20))+btn("cancel","Cancel",icon("xmark",24))+btn("extend","+1 min","+1 min");
          if(!RW.Access||!RW.Access.restricted()||RW.Access.app("timers"))tools+=btn("open","Open",RW.esc(RW.tr("Open")));
        }
      }else label=RW.esc(a.title)+" "+(a.battery==null?"—":Math.round(a.battery)+"%");
      var secondary=side?btn("cycle",side.title,side.kind==="media"?art(side):side.kind==="timer"?'<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="#ffad0a" stroke-width="2.3" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="8"/><path d="M10 3v4"/></svg>':icon("bolt.fill",17)):"";
      el.innerHTML='<div class="hi-wrap'+(big?' wide':'')+' '+a.kind+'"><div class="hi-body">'+
        '<button type="button" data-is="toggle" aria-label="'+RW.esc(a.title)+'" aria-expanded="'+big+'">'+badge+label+sub+'</button>'+seek+
        (tools?'<div class="hi-tools">'+tools+'</div>':'')+'</div>'+secondary+'</div>';
      if(RW.coverImage&&el.querySelectorAll)el.querySelectorAll("img[data-cover]").forEach(function(img){var item=img.closest("[data-is=cycle]")?side:a; RW.coverImage(img,item.covers||[item.art]);});
      if(focus){var target=el.querySelector('[data-is="'+focus+'"]')||el.querySelector("button");if(target)target.focus();}
      if(morph&&el.firstChild.animate&&!document.documentElement.classList.contains("reduce")&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
        el.firstChild.animate([{transform:"scale(.83,.74)",opacity:.75},{transform:"scale(1.018,1.018)",offset:.72},{transform:"scale(1)"}],{duration:220,easing:"ease-out"});
    }
    if(timer){
      var num=el.querySelector(".num"),text=clock(Math.ceil(a.remaining));
      if(num&&num.textContent!==text)num.textContent=text;
      if(el.style.setProperty){
        el.style.setProperty("--left",Math.min(100,100*a.remaining/(a.total||a.remaining))+"%");
        el.style.setProperty("--accent",a.remaining<=10&&!a.paused?"#ff544c":"#ffae39");
      }
    }else if(big&&media&&a.duration>0&&!dragging)paintSeek(el.querySelector("input"),RW.Music.position(snapshot)||0);
  }
  function queue(){ if (enabled && !frame && !document.hidden) frame=requestAnimationFrame(function(){frame=0;render();}); }
  function visibility(){
    mediaDirty=true; clearInterval(watch); watch=null;
    if(!enabled || document.hidden){snapshot=null; if(frame) cancelAnimationFrame(frame); frame=0; hide(); if(RW.Notices)RW.Notices.layout(); return; }
    watch=setInterval(queue,1000); queue();
  }
  Home.on(function(w){
    if (!w || !w.id || /^media_player\./.test(w.id)) { mediaDirty=true; queue(); }
    else if (I.activity && I.activity.kind==="charging" && /^sensor\./.test(w.id)) queue();
  });
  if (RW.Timers && RW.Timers.on) RW.Timers.on(function(w){if(w!=="tick") queue();});
  I.refresh=function(){snapshot=null; mediaDirty=true;render();}; I.current=current;
  document.addEventListener("visibilitychange",visibility);
  I.sync=function(){enabled=RW.load("islandEnabled",true);visibility();};
  visibility();
})();
