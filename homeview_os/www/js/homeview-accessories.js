/* HomeMode: capability-driven accessory controls. Independent layout, HA state and explicit service targets.
   Quick-action routing is shared by the clock face and the Home app; the latter also has separate detail targets. */
(function () {
  "use strict";
  var RW = window.RW, Home = RW.Home, esc = RW.esc;
  function raw(id) { return Home.states[id] || {}; }
  function attrs(id) { return raw(id).attributes || {}; }
  function domain(id) { return String(id).split(".")[0]; }
  function available(id) { var s=raw(id).state; return !!Home.connected && s != null && s !== "unavailable" && s !== "unknown"; }
  function num(v) { return v != null && v !== "" && isFinite(+v); }
  function clamp(v,lo,hi) { return Math.max(lo, Math.min(hi, v)); }
  function flag(a,n) { return !!((a.supported_features || 0) & n); }
  function list(v) { return Array.isArray(v) ? v.filter(function(x){return typeof x==="string";}) : []; }
  function command(id,service,data) { return {id:id,domain:domain(id),service:service,data:data||{}}; }
  // A native HA WebSocket request preserves failures instead of the older facade swallowing them.
  function send(c) {
    if (!c || !available(c.id) || !Home.ha) return Promise.reject(new Error("Accessory unavailable"));
    return Home.ha.send({type:"call_service",domain:c.domain,service:c.service,target:{entity_id:c.id},service_data:c.data});
  }
  function mediaPower(a) { return flag(a,128) && flag(a,256); }
  function quickPlan(a) {
    if (!a || !a.id || a.reachable === false) return {mode:"none"};
    var id=a.id,d=domain(id),s=raw(id).state,at=attrs(id);
    if (a.kind==="camera" || a.kind==="doorbell") return {mode:"camera"};
    if (a.kind==="thermostat" || a.kind==="sensor" || a.kind==="other") return {mode:"detail"};
    if (d==="light" || d==="switch" || d==="input_boolean" || d==="fan") return {mode:"service",label:a.isOn?RW.tr("Turn off"):RW.tr("Turn on"),cmd:command(id,a.isOn?"turn_off":"turn_on")};
    if (d==="cover") return {mode:"service",label:a.isOn?RW.tr("Close"):RW.tr("Open"),cmd:command(id,a.isOn?"close_cover":"open_cover")};
    if (d==="lock") return {mode:"service",label:a.isOn?RW.tr("Unlock"):RW.tr("Lock"),cmd:command(id,a.isOn?"unlock":"lock")};
    if (d==="vacuum" || a.sensorType==="washer") return {mode:"detail"};
    if (d==="media_player") {
      if (mediaPower(at) && /^(tv|receiver)$/.test(at.device_class||"")) {
        var on=s!=="off" && s!=="standby";
        return {mode:"service",label:on?RW.tr("Turn off"):RW.tr("Turn on"),cmd:command(id,on?"turn_off":"turn_on")};
      }
      if (s==="playing" && flag(at,1)) return {mode:"service",label:RW.tr("Pause"),cmd:command(id,"media_pause")};
      if (s!=="playing" && flag(at,16384)) return {mode:"service",label:RW.tr("Play"),cmd:command(id,"media_play")};
      if (mediaPower(at)) { var active=s!=="off" && s!=="standby";return {mode:"service",label:active?RW.tr("Turn off"):RW.tr("Turn on"),cmd:command(id,active?"turn_off":"turn_on")}; }
    }
    return {mode:"detail"};
  }
  function quick(a,rect,onDetail,ref) {
    var p=quickPlan(a), id=a&&a.id;
    if (p.mode==="camera") { if(RW.LiveCamera) RW.LiveCamera.open(id); else if(onDetail) onDetail(id,rect); return; }
    if (p.mode==="detail") { (onDetail||RW.App.openDetail)(id,rect,ref); return; }
    if (p.mode==="service") {
      // Keep the existing optimistic feedback for the original supported accessory types; use real state for TV power.
      if (a.kind==="media") send(p.cmd).catch(function(){if(Home.emit) Home.emit("all");});
      else Home.toggle(a);
    }
  }
  function tileLevelTracker(start,a,element,action,isClosed,allowDrag) {
    var moved=false,held=false,done=false,drag=false,value=0,fill=null,origin=0,base=0;
    var row=findRow(controls(a.id),a.kind==="light"?"brightness":a.kind==="fan"?"speed":a.kind==="blinds"?"position":"");
    if(!allowDrag||!row||!RW.supportsLevel(a))return trackTile(start,"quick",action,isClosed);
    var tr={claimed:false};
    var hold=setTimeout(function(){if(!moved&&!done&&!isClosed()){held=true;tr.claimed=true;action("detail");}},500);
    function paint(q){
      var r=element.getBoundingClientRect(), step=row.step||1;
      value=clamp(Math.round((base-(q.y-origin)*RW.S/Math.max(55,r.height)*100)/step)*step,0,100);
      if(fill)fill.set(value);
    }
    function cleanup(){if(fill&&fill.parentNode)fill.parentNode.removeChild(fill);}
    tr.move=function(q){if(held||done)return;var dx=q.x-start.x,dy=q.y-start.y;
      if(Math.hypot(dx,dy)>10){moved=true;clearTimeout(hold);}
      if(!drag&&Math.abs(dy)>12&&Math.abs(dy)>1.5*Math.abs(dx)){drag=true;tr.claimed=true;base=row.value;origin=start.y;var r=element.getBoundingClientRect();fill=RW.levelFill(r.width/RW.S,r.height/RW.S,a.kind,RW.symbol(a));element.appendChild(fill);}
      if(drag)paint(q);
    };
    tr.up=function(q){clearTimeout(hold);if(q&&drag)paint(q);done=true;cleanup();if(isClosed()||held)return;if(drag){var cmd=toCommand(row,value);if(cmd)send(cmd).catch(function(){if(Home.emit)Home.emit("all");});}else if(!moved)action("quick");};
    tr.cancel=function(){done=true;clearTimeout(hold);cleanup();};return tr;
  }
  function trackTile(start,zone,action,isClosed) {
    var released=false,moved=false,held=false;
    function run(which) { if(!released && !isClosed()) action(which); }
    var hold=setTimeout(function(){if(!moved && !released && !isClosed()){held=true;run("detail");}},500);
    return {claimed:false,move:function(q){if(Math.hypot(q.x-start.x,q.y-start.y)>10){moved=true;clearTimeout(hold);}},
      up:function(q){clearTimeout(hold); if(q && Math.hypot(q.x-start.x,q.y-start.y)>10)moved=true; if(!held&&!moved)run(zone);released=true;},
      cancel:function(){released=true;clearTimeout(hold);}};
  }
  function rgbHex(rgb) {
    if(!Array.isArray(rgb)||rgb.length<3)return "#ffffff";
    return "#"+rgb.slice(0,3).map(function(x){return ("0"+Math.round(clamp(+x||0,0,255)).toString(16)).slice(-2);}).join("");
  }
  function hexRgb(v) { return /^#[0-9a-f]{6}$/i.test(v) ? [parseInt(v.slice(1,3),16),parseInt(v.slice(3,5),16),parseInt(v.slice(5,7),16)] : null; }
  function controls(id) {
    var at=attrs(id),a=Home.byId(id),d=domain(id),s=raw(id).state,out=[];
    if(!a || !available(id)) return out;
    function add(key,type,label,val,service,field,extra) {
      var row={key:key,type:type,label:label,value:val,id:id,service:service,field:field};
      if(extra)Object.keys(extra).forEach(function(k){row[k]=extra[k];});out.push(row);return row;
    }
    function range(key,label,val,min,max,step,service,field,unit,extra) {
      if(!num(min)||!num(max)||+max<=+min)return;
      add(key,"range",label,clamp(num(val)?+val:+min,+min,+max),service,field,{min:+min,max:+max,step:num(step)&&+step>0?+step:1,unit:unit||"",advanced:!!extra});
    }
    function choice(key,label,val,options,service,field,advanced) {
      options=list(options); if(options.length) add(key,"select",label,options.indexOf(String(val))>=0?String(val):"",service,field,{options:options,advanced:!!advanced});
    }
    function action(key,label,service,data,advanced) { add(key,"button",label,null,service,null,{data:data||{},advanced:!!advanced}); }
    var qp=quickPlan(a);
    if(qp.mode==="service" && d!=="cover" && d!=="vacuum") action("power",qp.label,qp.cmd.service,qp.cmd.data);
    if(d==="light") {
      var modes=list(at.supported_color_modes);
      if(modes.some(function(x){return x!=="onoff"&&x!=="on_off"&&x!=="unknown";}) || num(at.brightness)) range("brightness","Brightness",a.isOn?(num(at.brightness)?Math.round(at.brightness*100/255):a.level):0,0,100,1,"turn_on","brightness_pct","%");
      if(modes.some(function(x){return ["hs","rgb","rgbw","rgbww","xy"].indexOf(x)>=0;})) add("color","color","Colour",rgbHex(at.rgb_color),"turn_on","rgb_color");
      var min=at.min_color_temp_kelvin,max=at.max_color_temp_kelvin;
      if(!num(min)&&num(at.max_mireds)&&at.max_mireds>0)min=Math.round(1e6/at.max_mireds);
      if(!num(max)&&num(at.min_mireds)&&at.min_mireds>0)max=Math.round(1e6/at.min_mireds);
      if(modes.indexOf("color_temp")>=0 || (num(min)&&num(max))) range("temperature","White temperature",at.color_temp_kelvin,min,max,1,"turn_on","color_temp_kelvin"," K");
      choice("effect","Lighting effect",at.effect,at.effect_list,"turn_on","effect");
    }
    if(d==="fan") {
      if(flag(at,1)||num(at.percentage))range("speed","Fan speed",a.isOn?at.percentage:0,0,100,num(at.percentage_step)?at.percentage_step:1,"set_percentage","percentage","%");
      choice("preset","Preset",at.preset_mode,at.preset_modes,"set_preset_mode","preset_mode");
      if(flag(at,2)||typeof at.oscillating==="boolean")action("oscillation",at.oscillating?"Stop oscillation":"Start oscillation","oscillate",{oscillating:!at.oscillating});
      if(flag(at,4))choice("direction","Direction",at.direction,["forward","reverse"],"set_direction","direction",true);
    }
    if(d==="cover") {
      if(flag(at,1))action("open","Open","open_cover");
      if(flag(at,8))action("stop",RW.tr("Stop"),"stop_cover");
      if(flag(at,2))action("close","Close","close_cover");
      if(flag(at,4))range("position","Open position",at.current_position,0,100,1,"set_cover_position","position","%");
    }
    if(d==="climate") {
      choice("hvac","Mode",s,at.hvac_modes,"set_hvac_mode","hvac_mode");
      if(num(at.temperature))range("target","Target temperature",at.temperature,at.min_temp,at.max_temp,at.target_temp_step||(Home.unitF?1:0.5),"set_temperature","temperature","°");
      if(num(at.target_temp_low)&&num(at.target_temp_high)){
        range("targetLow","Minimum target",at.target_temp_low,at.min_temp,at.target_temp_high,at.target_temp_step||(Home.unitF?1:0.5),"set_temperature","target_temp_low","°");
        range("targetHigh","Maximum target",at.target_temp_high,at.target_temp_low,at.max_temp,at.target_temp_step||(Home.unitF?1:0.5),"set_temperature","target_temp_high","°");
      }
      choice("fanMode","Fan mode",at.fan_mode,at.fan_modes,"set_fan_mode","fan_mode",true);
      choice("preset","Preset",at.preset_mode,at.preset_modes,"set_preset_mode","preset_mode",true);
      choice("swing","Swing",at.swing_mode,at.swing_modes,"set_swing_mode","swing_mode",true);
    }
    if(d==="media_player"){
      if(mediaPower(at)&&!(qp.cmd&&/turn_on|turn_off/.test(qp.cmd.service)))action("powerDevice",s==="off"||s==="standby"?"Turn on":"Turn off",s==="off"||s==="standby"?"turn_on":"turn_off");
      if(flag(at,4)&&num(at.volume_level))range("volume","Volume",Math.round(at.volume_level*100),0,100,1,"volume_set","volume_level","%");
      if(flag(at,8)&&typeof at.is_volume_muted==="boolean")action("mute",at.is_volume_muted?"Unmute":"Mute","volume_mute",{is_volume_muted:!at.is_volume_muted});
      if(flag(at,2048))choice("input","Input / source",at.source,at.source_list,"select_source","source");
    }
    if(d==="vacuum"){
      if(flag(at,8192))action("start",RW.tr("Start cleaning"),"start");
      if(flag(at,4))action("pause",RW.tr("Pause"),"pause");if(flag(at,8))action("stop",RW.tr("Stop"),"stop");
      if(flag(at,16))action("dock",RW.tr("Return to dock"),"return_to_base");if(flag(at,32))choice("vacSpeed",RW.tr("Cleaning speed"),at.fan_speed,at.fan_speed_list,"set_fan_speed","fan_speed");
    }
    return out;
  }
  // In the advanced section only, expose relevant same-device controls the integration actually publishes.
  // Do not expose arbitrary settings for unrelated entities, alarm panels, or other rooms.
  function related(id) {
    var dev=Home.areas && Home.areas.device && Home.areas.device[id],out=[];
    if(!dev||["fan","light","climate","media_player","cover"].indexOf(domain(id))<0)return out;
    Object.keys(Home.states).sort().forEach(function(k){
      if(k===id || Home.areas.device[k]!==dev || (Home.areas.hidden&&Home.areas.hidden[k]) || !available(k))return;
      var a=attrs(k),d=domain(k),s=raw(k).state,name=a.friendly_name||k;
      if(!/oscillat|angle|airflow|direction|sleep|night|monitor|preset|effect|wind|swing/i.test(k+" "+name))return;
      var row={key:"related:"+k,id:k,label:name,advanced:true,value:s};
      if(d==="number"&&num(a.min)&&num(a.max)&&+a.max>+a.min&&num(s)){row.type="range";row.min=+a.min;row.max=+a.max;row.step=num(a.step)&&a.step>0?+a.step:1;row.unit=a.unit_of_measurement?" "+a.unit_of_measurement:"";row.service="set_value";row.field="value";}
      else if(d==="select"&&list(a.options).length){row.type="select";row.options=list(a.options);row.service="select_option";row.field="option";}
      else if(d==="switch"){row.type="button";row.label=name+" · "+(s==="on"?"Turn off":"Turn on");row.service=s==="on"?"turn_off":"turn_on";row.data={};}
      else return;
      out.push(row);
    });return out;
  }
  function all(id){return controls(id).concat(related(id));}
  function toCommand(row,value) {
    if(!row || !available(row.id))return null;
    var d=domain(row.id),data={},v=value;
    if(row.type==="button")return command(row.id,row.service,row.data||{});
    if(row.type==="range"){if(!num(v))return null;v=clamp(+v,row.min,row.max);if(row.key==="brightness"&&v===0)return command(row.id,"turn_off");if(row.key==="volume")v=v/100;}
    else if(row.type==="select"){if(row.options.indexOf(v)<0)return null;}
    else if(row.type==="color"){v=hexRgb(v);if(!v)return null;}
    data[row.field]=v;
    if(d==="climate" && (row.field==="target_temp_low" || row.field==="target_temp_high")){
      var at=attrs(row.id);data.target_temp_low=row.field==="target_temp_low"?v:at.target_temp_low;data.target_temp_high=row.field==="target_temp_high"?v:at.target_temp_high;
      if(!num(data.target_temp_low)||!num(data.target_temp_high)||data.target_temp_low>data.target_temp_high)return null;
    }
    return command(row.id,row.service,data);
  }
  // Expanded control surfaces. The light's complete coloured field is the gesture target,
  // not a separate range input. Commands are committed on release; state echoes are reconciled.
  function brightnessAt(y,top,height){return Math.round(clamp(100*(1-(y-top)/Math.max(1,height)),0,100));}
  function stepTarget(row,dir){return +clamp(Math.round((row.value-row.min)/row.step+dir)*row.step+row.min,row.min,row.max).toFixed(3);}
  function findRow(rows,key){return rows.filter(function(r){return r.key===key;})[0];}
  function colorForLight(id){
    var a=attrs(id);
    if(Array.isArray(a.rgb_color))return rgbHex(a.rgb_color);
    if(num(a.color_temp_kelvin)){var t=clamp((+a.color_temp_kelvin-2200)/4300,0,1);return rgbHex([255-35*t,166+78*t,70+185*t]);}
    return "#efb458";
  }
  function deviceFrame(inner,layer,id,kind,ref){
    inner.classList.add("hv-full-control","hv-"+kind+"-full");
    var frame=RW.el("div","hv-device-surface"),header=RW.el("div","hv-device-header"),close=RW.el("button","hv-device-close",RW.icon("xmark",24)),title=RW.el("div","hv-device-title"),time=RW.el("div","hv-device-clock num");
    close.type="button";close.setAttribute("aria-label",RW.tr("Close"));close.onclick=function(){layer.close();};if(RW.Alias)RW.Alias.mount(title,id,ref);   // from a tile: tappable to rename (homeview-tile-alias.js)
    time.setAttribute("data-clock","1");time.textContent=RW.clock(new Date());
    header.appendChild(close);header.appendChild(title);header.appendChild(time);frame.appendChild(header);inner.appendChild(frame);
    return {frame:frame,title:title,time:time};
  }
  function fullControls(inner,layer,id,kind,ref){
    var fan=kind==="fan",keyLevel=fan?"speed":"brightness";
    function snap(v){var r=get(keyLevel);return fan&&r?Math.round(clamp(Math.round(v/r.step)*r.step,0,100)):v;}
    var shell=deviceFrame(inner,layer,id,fan?"light":kind,ref),frame=shell.frame,title=shell.title,time=shell.time;
    var field=RW.el("div","hv-device-field"),status=RW.el("div","hv-device-status"),options=RW.el("button","hv-device-options"),panel=RW.el("div","hv-device-panel");
    status.setAttribute("role","status");options.type="button";panel.hidden=true;
    frame.appendChild(field);frame.appendChild(status);frame.appendChild(options);frame.appendChild(panel);
    var active=false,closed=false,busy=false,hold=0,queued=[],defer=null,rows=[],level=0,color="",changeValue={},panelOpen=false;
    function feedback(message){status.textContent=message||"";}
    function submit(cmd,draining){
      if(!cmd||(closed&&!draining))return;
      if(busy){queued.push(cmd);return;}
      busy=true;hold=Date.now()+1000;feedback("");
      send(cmd).then(function(){},function(){feedback("Change not applied. Check Home Assistant.");queued=[];hold=0;changeValue={};}).then(function(){
        busy=false;
        if(queued.length){submit(queued.shift(),true);return;}
        if(closed)return;
        clearTimeout(defer);defer=setTimeout(function(){hold=0;changeValue={};refresh();},Math.max(80,hold-Date.now()));
      });
    }
    function currentRows(){return controls(id);}
    function get(k){return findRow(rows,k);}
    function panelRows(){return rows.filter(function(r){return kind==="light"?["color","temperature","effect"].indexOf(r.key)>=0:r.type==="select";});}
    function showOptions(){
      panelOpen=!panelOpen;panel.hidden=!panelOpen;options.setAttribute("aria-expanded",String(panelOpen));
      if(panelOpen)renderPanel();
    }
    options.onclick=fan?function(){var r=options.getBoundingClientRect();RW.FanPanel.open(id,{x:r.left/RW.S,y:r.top/RW.S,w:r.width/RW.S,h:r.height/RW.S});}:showOptions;
    function renderPanel(){
      panel.innerHTML='<div class="hv-device-panel-title">'+(kind==="light"?"Light colour":"Climate settings")+'</div>'+panelRows().map(function(r){
        var key=esc(r.key),h='<label><span>'+esc(r.label)+'</span>';
        if(r.type==="select")h+='<select data-device-choice="'+key+'">'+(r.value===""?RW.tr('<option value="" selected disabled>Choose…</option>'):"")+r.options.map(function(v){return '<option value="'+esc(v)+'"'+(r.value===v?' selected':'')+'>'+esc(v)+'</option>';}).join("")+'</select>';
        else if(r.type==="color")h+='<input type="color" data-device-choice="'+key+'" value="'+esc(color||r.value)+'">';
        else if(r.type==="range")h+='<input type="number" inputmode="numeric" data-device-choice="'+key+'" min="'+r.min+'" max="'+r.max+'" step="'+r.step+'" value="'+r.value+'">';
        return h+'</label>';
      }).join("")+RW.tr('<button type="button" class="hv-device-panel-done">Done</button>');
      panel.querySelector(".hv-device-panel-done").onclick=showOptions;
    }
    panel.addEventListener("change",function(e){
      var k=e.target.getAttribute("data-device-choice"),r=get(k);if(!r)return;
      var v=e.target.value,cmd=toCommand(r,v);if(!cmd)return;
      if(k==="color"){color=v;paintLight();}else if(k==="hvac"){changeValue.hvac=v;paintClimate();}
      // Preserve the chosen brightness; choosing a colour is not a hidden brightness adjustment.
      if(kind==="light"&&level>0&&cmd.service==="turn_on")cmd.data.brightness_pct=level;
      submit(cmd);
    });
    var fill,readout,iconEl,contrast,contrastReadout;
    function paintLight(){
      if(!fill)return;
      fill.style.height=level+"%";fill.style.background=color||"#efb458";
      frame.style.setProperty("--hv-device-color",color||"#efb458");
      if(!fan)options.style.backgroundColor=color||"#efb458";
      readout.textContent=level+"%";contrastReadout.textContent=level+"%";
      field.setAttribute("aria-valuenow",String(level));field.setAttribute("aria-valuetext",level+" percent");
      var rgb=hexRgb(color)||[239,180,88],light=(rgb[0]*.299+rgb[1]*.587+rgb[2]*.114)>145;
      field.style.color="#fff";contrast.style.color=light?"#17212a":"#fff";contrast.style.clipPath=contrast.style.webkitClipPath="inset("+(100-level)+"% 0 0 0)";
    }
    function lightInit(){
      field.classList.add("hv-brightness-field");
      field.tabIndex=0;field.setAttribute("role","slider");field.setAttribute("aria-label",RW.tr(fan?"Fan speed":"Brightness"));field.setAttribute("aria-orientation","vertical");field.setAttribute("aria-valuemin","0");field.setAttribute("aria-valuemax","100");
      fill=RW.el("div","hv-device-fill");field.appendChild(fill);
      var display=RW.el("div","hv-light-readout");iconEl=RW.el("div","hv-light-icon",RW.icon(fan?"fan.fill":"lightbulb.fill",64));readout=RW.el("div","hv-light-percent num");
      display.appendChild(iconEl);display.appendChild(readout);field.appendChild(display);contrast=display.cloneNode(true);contrast.setAttribute("aria-hidden","true");contrastReadout=contrast.querySelector(".hv-light-percent");field.appendChild(contrast);
      if(fan){options.innerHTML=RW.icon("gearshape.fill",30);options.setAttribute("aria-label",RW.tr("Fan settings"));}
      else {options.classList.add("hv-light-colour");options.setAttribute("aria-label","Choose light colour");}
      function commit(){var r=get(keyLevel);if(r){changeValue[keyLevel]=level;submit(fan&&level===0?command(id,"turn_off"):toCommand(r,level));}}
      function fromPoint(q){var rect=field.getBoundingClientRect();level=snap(brightnessAt(q.y*RW.S,rect.top,rect.height));paintLight();}
      layer.down=function(p,target){
        if(panelOpen||closed||!available(id)||!get(keyLevel)||!field.contains(target))return null;
        active=true;var original=level; fromPoint(p);
        return {claimed:true,move:fromPoint,up:function(q){fromPoint(q);active=false;commit();},cancel:function(){active=false;level=original;paintLight();refresh();}};
      };
      field.addEventListener("keydown",function(e){var k=e.key,v=level,delta=fan&&get(keyLevel)?get(keyLevel).step:1;if(k==="ArrowUp"||k==="ArrowRight")v+=delta;else if(k==="ArrowDown"||k==="ArrowLeft")v-=delta;else if(k==="Home")v=0;else if(k==="End")v=100;else return;if(!available(id)||!get(keyLevel))return;e.preventDefault();level=snap(clamp(v,0,100));paintLight();commit();});
    }
    function paintClimate(){
      var a=attrs(id),mode=changeValue.hvac||raw(id).state,targets=rows.filter(function(r){return ["target","targetLow","targetHigh"].indexOf(r.key)>=0;});
      var range=mode==="heat_cool"||(!get("target")&&get("targetLow")&&get("targetHigh"));
      targets=targets.filter(function(r){return range?r.key!=="target":r.key==="target";});
      var modeName=String(mode||"").replace(/_/g," "),caption=mode==="heat"?"Heat to":mode==="cool"?"Cool to":mode==="off"?"Off":range?"Target range":"Set temperature";
      frame.setAttribute("data-hvac",mode||"off");
      var unit=Home.unitF?"°F":"°C";
      var suffix=typeof unit==="string"&&/^[°]?[CF]$/.test(unit)?(unit.charAt(0)==="°"?unit:"°"+unit):"°";
      field.innerHTML='<div class="hv-climate-caption">'+esc(caption)+'</div><div class="hv-climate-targets'+(range?' paired':'')+'">'+targets.map(function(r){
        var value=Object.prototype.hasOwnProperty.call(changeValue,r.key)?changeValue[r.key]:r.value;
        return '<div class="hv-climate-target">'+(range?'<small>'+esc(r.label)+'</small>':'')+'<div class="hv-climate-line"><button type="button" data-step="'+esc(r.key)+'" data-dir="-1" aria-label="Decrease '+esc(r.label)+'"'+(value<=r.min?' disabled':'')+'>'+RW.icon("chevron.down",38)+'</button><span class="num">'+esc(value)+'<small>'+esc(suffix)+'</small></span><button type="button" data-step="'+esc(r.key)+'" data-dir="1" aria-label="Increase '+esc(r.label)+'"'+(value>=r.max?' disabled':'')+'>'+RW.icon("chevron.up",38)+'</button></div></div>';
      }).join("")+'</div>'+(num(a.current_temperature)?'<div class="hv-climate-current">'+RW.icon("thermometer",22)+' '+esc(a.current_temperature)+esc(suffix)+' current</div>':'')+(!targets.length?'<div class="hv-climate-current">'+(available(id)?"No adjustable target exposed":"Accessory unavailable")+'</div>':'');
      options.innerHTML=RW.icon("thermometer",24)+'<span>'+esc(modeName)+'</span>';
    }
    function climateInit(){
      field.classList.add("hv-climate-field");
      options.classList.add("hv-climate-options");options.setAttribute("aria-label","Climate mode and settings");
      field.addEventListener("click",function(e){
        var b=e.target.closest&&e.target.closest("[data-step]");if(!b||b.disabled||!available(id))return;
        var r=get(b.getAttribute("data-step"));if(!r)return;
        var copy={};Object.keys(r).forEach(function(k){copy[k]=r[k];});
        if(Object.prototype.hasOwnProperty.call(changeValue,r.key))copy.value=changeValue[r.key];
        var v=stepTarget(copy,+b.getAttribute("data-dir")),cmd=toCommand(r,v);if(!cmd)return;
        if(r.key==="targetLow"||r.key==="targetHigh"){
          if(r.key==="targetLow"&&num(changeValue.targetHigh))cmd.data.target_temp_high=changeValue.targetHigh;
          if(r.key==="targetHigh"&&num(changeValue.targetLow))cmd.data.target_temp_low=changeValue.targetLow;
          if(cmd.data.target_temp_low>cmd.data.target_temp_high)return;
        }
        changeValue[r.key]=v;paintClimate();submit(cmd);
      });
    }
    function refresh(){
      if(closed||active||busy||Date.now()<hold)return;
      var a=Home.byId(id);if(RW.Alias)RW.Alias.setText(title,id,ref);else title.textContent=a?a.name:id;rows=currentRows();
      options.hidden=!fan&&!panelRows().length;field.setAttribute("aria-disabled",String(!available(id)));
      if(fan||kind==="light"){var r=get(keyLevel);level=r?r.value:0;color=fan?"#74d3ff":colorForLight(id);paintLight();}
      else paintClimate();
      if(!available(id))feedback("Accessory unavailable");
      if(panelOpen&&!panel.contains(document.activeElement))renderPanel();
    }
    if(fan||kind==="light")lightInit();else climateInit();
    layer.update=refresh;layer.resizeContent=function(){refresh();};layer.willClose=function(){closed=true;clearTimeout(defer);};
    refresh();
  }

  function open(id,from,ref) {
    if(!Home.byId(id))return;
    if(RW.FanPanel&&RW.FanPanel.handles(id)&&!findRow(controls(id),"speed")){RW.FanPanel.open(id,from,ref);return;}
    var l=RW.App.morph(from,"#252b36",true,function(inner,layer){layer.name="accessoryControls";var d=domain(id);if(d==="fan")fullControls(inner,layer,id,"fan",ref);else if(d==="light"&&findRow(controls(id),"brightness"))fullControls(inner,layer,id,"light",ref);else if(d==="climate")fullControls(inner,layer,id,"climate",ref);else page(inner,layer,id,ref);});l.open();
  }
  function page(inner,layer,id,ref) {
    inner.classList.add("hv-ac-page");
    var header=RW.el("div","hv-ac-header"),back=RW.el("button","hv-ac-back",RW.icon("chevron.left",22)),head=RW.el("div","hv-ac-heading");
    back.type="button";back.setAttribute("aria-label",RW.tr("Back"));back.addEventListener("click",function(){layer.close();});if(RW.Alias)RW.Alias.mount(head,id,ref);header.appendChild(back);header.appendChild(head);inner.appendChild(header);
    var scroll=RW.el("div","rw-scroll hv-ac-scroll"),body=RW.el("div","hv-ac-body");scroll.appendChild(body);inner.appendChild(scroll);
    var feedback=RW.el("div","hv-ac-feedback");feedback.setAttribute("role","status");inner.appendChild(feedback);
    var advanced=false,active=false,busy=false,serial=0,current=[],defer=null;
    function readout(row,value){return (row.type==="color"?String(value).toUpperCase():String(Math.round(+value*100)/100)+(row.unit||""));}
    function html(row,i){
      var label=esc(row.label),key=String(i);
      if(row.type==="button")return '<button class="hv-ac-action" type="button" data-hv-action="'+key+'">'+label+'</button>';
      var h='<label class="hv-ac-control"><span class="hv-ac-caption">'+label;
      if(row.type==="range"||row.type==="color")h+='<output>'+esc(readout(row,row.value))+'</output>';
      h+='</span>';
      if(row.type==="range")h+='<input type="range" data-hv-input="'+key+'" min="'+row.min+'" max="'+row.max+'" step="'+row.step+'" value="'+row.value+'">';
      if(row.type==="color")h+='<input type="color" data-hv-input="'+key+'" value="'+esc(row.value)+'">';
      if(row.type==="select")h+='<select data-hv-input="'+key+'">'+(row.value===""?RW.tr('<option value="" disabled selected>Choose…</option>'):"")+row.options.map(function(v){return '<option value="'+esc(v)+'"'+(v===row.value?' selected':'')+'>'+esc(v)+'</option>';}).join("")+'</select>';
      return h+'</label>';
    }
    function render() {
      if(layer.closing||active||busy)return;
      var a=Home.byId(id),at=attrs(id);if(!a)return;
      var y=scroll.scrollTop;if(RW.Alias)RW.Alias.setText(head,id,ref);else head.textContent=a.name;
      current=all(id);
      var state=available(id)?RW.stateText(a):"Unavailable",sub=esc(a.room||"");
      var hero='<section class="hv-ac-hero"><div class="hv-ac-symbol'+(a.isOn&&available(id)?" active":"")+'">'+RW.icon(RW.symbol(a),42)+'</div><div class="hv-ac-identity"><div class="hv-ac-room">'+sub+'</div><div class="hv-ac-state">'+esc(state)+'</div>';
      if(num(at.current_temperature))hero+='<div class="hv-ac-room">Current '+esc(at.current_temperature)+'°'+(num(at.current_humidity)?' · '+esc(at.current_humidity)+'% humidity':'')+'</div>';
      hero+='</div></section>';
      var primary=[],extra=[];current.forEach(function(r,i){(r.advanced?extra:primary).push(html(r,i));});
      body.innerHTML=hero+(primary.length?'<section class="hv-ac-card">'+primary.join("")+'</section>':'<section class="hv-ac-card hv-ac-readonly">'+(available(id)?"No adjustments exposed by this entity.":"Check the device connection in Home Assistant.")+'</section>')+
        '<button type="button" class="hv-ac-settings" data-hv-settings="1" aria-expanded="'+advanced+'">'+RW.icon("gearshape.fill",19)+'<span>Device settings</span><span>'+ (advanced?"−":"+") +'</span></button>'+
        (advanced?'<section class="hv-ac-card">'+extra.join("")+'<div class="hv-ac-meta"><span>Home Assistant entity</span><code>'+esc(id)+'</code></div></section>':"");
      scroll.scrollTop=y;
    }
    function perform(index,value) {
      if(busy)return;var row=current[index],cmd=toCommand(row,value);if(!cmd)return;
      busy=true;active=false;var seq=++serial;
      feedback.textContent="Sending…";body.classList.add("hv-ac-busy");
      send(cmd).then(function(){if(seq!==serial||layer.closing)return;feedback.textContent="Sent to Home Assistant";},function(){if(seq!==serial||layer.closing)return;feedback.textContent="Could not apply this change. Check the entity in Home Assistant.";}).then(function(){
        if(seq!==serial||layer.closing)return;busy=false;body.classList.remove("hv-ac-busy");render();clearTimeout(defer);defer=setTimeout(render,900);
      });
    }
    body.addEventListener("click",function(e){var t=e.target.closest&&e.target.closest("[data-hv-action], [data-hv-settings]");if(!t)return;if(t.hasAttribute("data-hv-settings")){advanced=!advanced;render();return;}perform(+t.getAttribute("data-hv-action"));});
    body.addEventListener("input",function(e){var t=e.target;if(!t.hasAttribute("data-hv-input"))return;active=true;var r=current[+t.getAttribute("data-hv-input")],o=t.parentNode.querySelector("output");if(r&&o)o.textContent=readout(r,t.value);});
    body.addEventListener("change",function(e){var t=e.target;if(!t.hasAttribute("data-hv-input"))return;active=false;perform(+t.getAttribute("data-hv-input"),t.value);});
    body.addEventListener("touchcancel",function(){active=false;render();});
    body.addEventListener("focusout",function(){if(active&&!busy){active=false;render();}});
    layer.update=function(){if(!active&&!busy){clearTimeout(defer);defer=setTimeout(render,80);}};
    layer.resizeContent=render;layer.willClose=function(){clearTimeout(defer);serial++;};
    render();
  }
  RW.AccessoryControls={deviceFrame:deviceFrame,quickPlan:quickPlan,quick:quick,trackTile:trackTile,tileLevelTracker:tileLevelTracker,send:send,controls:controls,related:related,toCommand:toCommand,brightnessAt:brightnessAt,stepTarget:stepTarget,open:open};
})();
