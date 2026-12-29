// HomeMode settings routes. Browser preferences are separate from shared HA content.
(function(RW){
  "use strict";
  var U=RW.SettingsUI,H=RW.Home,esc=RW.esc,tr=RW.tr;
  function link(id,label){return U.line(U.label(tr(label))+RW.icon("chevron.right",14),' data-page="'+id+'" role="button" tabindex="0"');}
  function external(label,path){
    var base=RW.Music&&RW.Music.haBase?RW.Music.haBase():null;
    return base?'<a class="hv-settings-deeplink" href="'+esc(base+path)+'" target="_blank" rel="noopener noreferrer">'+esc(tr(label))+RW.icon("arrow.up.right",14)+'</a>':"";
  }
  function register(id,title,sym,build,click,visible){
    RW.registerSettingsPage({id:id,title:tr(title),symbol:sym,tint:sym==="wifi"||sym==="bluetooth"?"#377fc9":sym==="arrow.counterclockwise"?"#bd4f48":"#747c89",keywords:title.toLowerCase(),build:build,onClick:click,visible:visible});
  }
  function setupPending(){try{return localStorage.getItem("homeview.setupPending")==="1";}catch(e){return false;}}
  function resetOwned(storage){
    // Never clear the whole origin, cookies, HA authentication or other dashboards.
    var keys=[],removed=[];
    for(var i=0;i<storage.length;i++){
      var k=storage.key(i);
      if(k&&(/^(hv\.|homeview\.|rwdemo\.)/.test(k)||k==="rw.language"))keys.push(k);
    }
    keys.forEach(function(k){storage.removeItem(k);removed.push(k);});
    storage.setItem("homeview.setupPending","1");
    return removed;
  }
  RW.DisplayReset={clearOwned:resetOwned,pending:setupPending,perform:function(includeProfile){
    var p=includeProfile?RW.Profile.save({name:"Home display",photo:null}):Promise.resolve();
    return p.then(function(){
      resetOwned(localStorage);
      location.replace(location.pathname);
    });
  }};
  register("resetDisplay","Erase all settings","arrow.counterclockwise",function(st){
    var r=st.reset||(st.reset={shared:false,busy:false,error:""});
    return '<div class="hv-reset-hero">'+RW.icon("exclamationmark.triangle.fill",42)+'<h3>'+esc(tr("Reset this display?"))+'</h3><p>'+esc(tr("Faces, widgets, app layout, language, appearance, shortcuts and display preferences will return to their defaults."))+'</p></div>'+
      U.group(null,U.line('<label class="hv-reset-option"><input type="checkbox" data-reset-shared '+(r.shared?'checked':'')+(r.busy?' disabled':'')+'><span>'+esc(tr("Also reset shared profile name and photo"))+'</span></label>'),
      tr("Optional: this changes the shared profile on all authorized displays. Home Assistant devices, automations, integrations and imported photos are not deleted."))+
      '<div class="hv-reset-actions"><button type="button" class="hv-reset-cancel" data-reset-cancel'+(r.busy?' disabled':'')+'>'+esc(tr("Cancel"))+'</button><button type="button" class="hv-reset-danger" data-reset-confirm'+(r.busy?' disabled':'')+'>'+esc(tr(r.busy?"Resetting…":"Erase and restart"))+'</button></div>'+
      (r.error?'<p class="hv-reset-error" role="alert">'+esc(r.error)+'</p>':"");
  },function(e,st,redraw){
    var t=e.target.closest&&e.target.closest("[data-reset-shared],[data-reset-cancel],[data-reset-confirm]");
    if(!t)return false;
    var r=st.reset||(st.reset={shared:false,busy:false,error:""});
    if(r.busy)return true;
    if(t.hasAttribute("data-reset-shared")){r.shared=t.checked;return true;}
    if(t.hasAttribute("data-reset-cancel")){r.shared=false;r.error="";var layer=RW.Settings.layer();if(layer&&layer.back)layer.back();else RW.Settings.open("general");return true;}
    r.busy=true;r.error="";
    RW.DisplayReset.perform(r.shared).catch(function(err){r.busy=false;r.error=tr("Could not reset settings: ")+(err&&err.message||"");redraw();});
    return true;
  });
  /* The grey setup page is gone: the floating setup assistant (homeview-setup.js) owns first-run setup. This page
     only stays reachable while a setup is pending, as the way back into it. */
  register("initialSetup","Set up HomeMode","house.fill",function(){
    return '<div class="hv-setup-hero"><img src="img/icon-180.png" alt=""><h3>'+esc(tr("Welcome to HomeMode"))+'</h3><p>'+esc(tr("Setup is not finished on this display. Continue to choose your language, name the display, pick an appearance and a room."))+'</p></div>'+
      U.group(null,U.line(U.label(tr("Continue Setup"))+RW.icon("chevron.right",14),' data-setup-open role="button" tabindex="0"'),tr("Opens the setup assistant where you left it."));
  },function(e){if(!e.target.closest("[data-setup-open]"))return false;if(RW.SetupFlow&&RW.SetupFlow.open){var layer=RW.Settings.layer();if(layer)layer.close(false);setTimeout(function(){RW.SetupFlow.open(RW.SetupFlow.step);},260);}return true;},setupPending);
  register("restartDisplay","Restart display","arrow.clockwise",function(){
    return U.group(null,'<button type="button" class="hv-settings-action" data-restart-display>'+esc(tr("Restart HomeMode"))+'</button>',tr("Reloads this dashboard without deleting its settings or restarting Home Assistant."));
  },function(e){if(!e.target.closest("[data-restart-display]"))return false;location.reload();return true;});
  register("deviceControls","Device controls","slider.horizontal.3",function(){
    var fans=Object.keys(H.states||{}).filter(function(id){return id.indexOf("fan.")===0;});
    var groups=[["Fans & air purifiers",fans],["Vacuum cleaners",RW.Appliances?RW.Appliances.devices("vacuum"):[]],["Washing machines",RW.Appliances?RW.Appliances.devices("washer"):[]]];
    var html=groups.map(function(g){return U.group(tr(g[0]),g[1].length?g[1].map(function(id){
      var e=H.states[id]||{},a=e.attributes||{},label=a.friendly_name||id;
      return '<button class="hv-setting-device" type="button" data-device-control="'+esc(id)+'"><span>'+esc(label)+'</span><small>'+esc(tr(e.state==="unavailable"?"Unavailable":"Configure"))+'</small>'+RW.icon("chevron.right",13)+'</button>';
    }).join(U.sep(25)):U.line(U.label(tr("No compatible device found"))));}).join("");
    var mapped=RW.load("manualWasherDevices",[])||[];
    var choices=Object.keys(H.states||{}).filter(function(k){return /^sensor\./.test(k)&&mapped.indexOf(k)<0;}).sort();
    if(choices.length)html+=U.group(tr("Manual washer mapping"),'<div class="hv-settings-device-add"><select aria-label="'+esc(tr("Washer status entity"))+'" data-manual-washer><option value="">'+esc(tr("Choose washer status entity"))+'</option>'+choices.map(function(k){return '<option value="'+esc(k)+'">'+esc((H.states[k].attributes||{}).friendly_name||k)+'</option>';}).join("")+'</select><button type="button" data-washer-add>'+esc(tr("Add"))+'</button></div>'+mapped.map(function(k){return '<button class="hv-setting-device" type="button" data-washer-remove="'+esc(k)+'"><span>'+esc((H.states[k]?.attributes||{}).friendly_name||k)+'</span><small>'+esc(tr("Remove"))+'</small></button>';}).join(""),tr("Choose an entity that reports the appliance state. Other controls can be mapped from the device panel."));
    return html;
  },function(e,st){
    var t=e.target.closest("[data-device-control],[data-washer-add],[data-washer-remove]");if(!t)return false;
    if(t.hasAttribute("data-washer-add")){var sel=t.parentNode.querySelector("select"),id=sel.value,ids=RW.load("manualWasherDevices",[])||[];if(H.states[id]&&ids.indexOf(id)<0)RW.save("manualWasherDevices",ids.concat([id]));return true;}
    if(t.hasAttribute("data-washer-remove")){var id=t.dataset.washerRemove;RW.save("manualWasherDevices",(RW.load("manualWasherDevices",[])||[]).filter(function(k){return k!==id;}));return true;}
    var id=t.dataset.deviceControl;if(!H.states[id])return true;
    var r=t.getBoundingClientRect(),from={x:r.left/RW.S,y:r.top/RW.S,w:r.width/RW.S,h:r.height/RW.S};
    if(id.indexOf("fan.")===0&&RW.FanPanel)RW.AccessoryControls.open(id,from);else if(RW.Appliances)RW.Appliances.open(id,from);
    return true;
  });
  register("displayRoom","Room","house.fill",function(){
    var names=(H.areas&&H.areas.names)||{}, cur=RW.load("displayRoom",null), choices=[["",tr("Not configured")]].concat(Object.keys(names).sort(function(a,b){return names[a].localeCompare(names[b]);}).map(function(k){return [k,names[k]];}));
    if(cur&&!Object.prototype.hasOwnProperty.call(names,cur))choices.push([cur,RW.load("displayRoomName",cur)]);
    return U.group(null,U.row(tr("Display room"),'<select class="hv-sys-select" data-display-room aria-label="'+esc(tr("Display room"))+'">'+choices.map(function(o){return '<option value="'+esc(o[0])+'"'+((cur||"")===o[0]?' selected':'')+'>'+esc(o[1])+'</option>';}).join("")+'</select>'),tr("Assign this display to a Home Assistant room. This is a local display preference and does not move devices."));
  });
  document.addEventListener("change",function(e){var t=e.target;if(!t||!t.hasAttribute||!t.hasAttribute("data-display-room"))return;var k=t.value,names=(H.areas&&H.areas.names)||{};if(k&&!Object.prototype.hasOwnProperty.call(names,k))return;RW.save("displayRoom",k||null);RW.save("displayRoomName",k?names[k]:null);});
  register("wifi","Wi-Fi","wifi",function(){
    return U.group(null,U.row(tr("Network connection"),U.value(navigator.onLine===false?tr("Offline"):tr("Online")))+U.sep()+U.row(tr("Home Assistant"),U.value(H.connected?tr("Connected"):tr("Not connected"))),tr("Join or change wireless networks in your device settings. HomeMode uses the existing network."));
  });
  register("bluetooth","Bluetooth","bluetooth",function(){
    return U.group(null,U.row(tr("Bluetooth"),U.value(tr("Managed on device")))+U.sep()+U.line(U.label(tr("Home Assistant integrations"))+RW.icon("chevron.right",13),' data-page="connectivity" role="button" tabindex="0"'),tr("Bluetooth pairing and radios are controlled by your display or Home Assistant. This dashboard does not switch the physical radio."));
  });
  // Discovered integrations only: query the existing read-only HA gateway.
  var mediaDomains=[["apple_tv","Apple TV"],["music_assistant","Music Assistant"],["sonos","Sonos"],["cast","Google Cast"],["homekit","HomeKit Bridge"],["homekit_controller","HomeKit Device"]];
  function fetchMedia(st,redraw){
    var state=st.mediaContinuity||(st.mediaContinuity={loading:false,loaded:false,rows:[],error:false});
    if(state.loading||state.loaded||!H.connected||!H.ha||!H.ha.send)return state;
    state.loading=true;
    Promise.all(mediaDomains.map(function(o){return H.ha.send({type:"config_entries/get",domain:o[0]}).then(function(entries){
      if(!Array.isArray(entries))throw new Error("Invalid response");
      return {domain:o[0],title:o[1],entries:entries};
    }).catch(function(){return {domain:o[0],title:o[1],entries:null};});})).then(function(rows){state.rows=rows;state.loading=false;state.loaded=true;if(st.page==="mediaContinuity"&&st.redraw)st.redraw();});
    return state;
  }
  RW.MediaContinuity={domains:mediaDomains,fetch:fetchMedia};
  register("mediaContinuity","AirPlay & media continuity","airplay",function(st){
    var state=fetchMedia(st), rows=state.rows.filter(function(r){return r.entries&&r.entries.length;}).map(function(r){
      var n=r.entries.length,active=r.entries.filter(function(e){return e.state==="loaded";}).length;
      return U.row(r.title,U.value(active?tr("Connected")+" · "+active+"/"+n:tr("Configured")+" · "+n));
    });
    var unavailable=state.rows.some(function(r){return r.entries===null;});
    if(!rows.length)rows.push(U.line(U.label(tr(state.loading?"Checking integrations…":!H.connected?"Home Assistant not connected":unavailable?"Integration status unavailable":"No supported media integrations detected"))));
    var speakers=RW.Music&&RW.Music.speakerLabels?RW.Music.speakerLabels():[];
    var cur=RW.Music&&RW.Music.prefs?RW.Music.prefs.speaker:null;
    var playerRows=speakers.length?speakers.map(function(p){return U.row(p.label,U.value(p.id===cur?tr("Default speaker"):""));}).join(U.sep()):U.line(U.label(tr("No available speakers")));
    return U.group(tr("Home Assistant integrations"),rows.join(U.sep())+external("Manage integrations","/config/integrations"),tr("AirPlay targets and playback continuity are available only through supported Home Assistant media integrations. This dashboard does not implement Apple system AirPlay or Handoff."))+
      U.group(tr("Available playback devices"),playerRows+U.sep()+link("music","Music")+U.sep()+link("speaker","Speaker"),tr("Music Assistant can transfer its supported playback queues using the existing speaker selector."));
  },function(e,st,redraw){return false;});
  RW.SettingsExternalLink=external;
})(window.RW);
