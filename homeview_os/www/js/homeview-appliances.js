/* Original, capability-driven appliance dashboards. No simulated data or device actions. */
(function(RW){
  "use strict";
  var H=RW.Home,A=RW.AccessoryControls,esc=RW.esc;
  function raw(id){return H.states[id]||{};}
  function at(id){return raw(id).attributes||{};}
  function name(id){return at(id).friendly_name||id;}
  function domain(id){return id.split(".")[0];}
  function available(id){return raw(id).state!=null&&!/^(unknown|unavailable)$/.test(raw(id).state);}
  function pretty(v){return RW.tr(String(v||"Unavailable").replace(/_/g," ").replace(/^./,function(c){return c.toUpperCase();}));}
  function washerSensor(k){return /^sensor\./.test(k)&&/washer|washing[_ ]?machine|laundry|lavadora|waschmaschine|lavatrice|lave[_ ]?linge/i.test(k+" "+name(k))&&/_(machine_state|job_state|operation_state|run_state|status|progress|progress_percent|remaining_time)$/.test(k);}
  function handles(a){return !!a&&(domain(a.id)==="vacuum"||a.sensorType==="washer"||washerSensor(a.id)||(RW.load("manualWasherDevices",[])||[]).includes(a.id));}
  function same(id,k){var d=H.areas&&H.areas.device||{};if(d[id]&&d[k])return d[id]===d[k];
    var prefix=id.replace(/^sensor\./,"").replace(/_(machine_state|progress_percent|progress|completion_time|remaining_time|job_state)$/,"");
    return domain(id)==="sensor"&&/washer|washing_machine|laundry/.test(prefix)&&k.split(".")[1].indexOf(prefix+"_")===0;}
  function manualIds(id){var v=RW.load("applianceBindings:"+id,[]);return Array.isArray(v)?v.filter(function(k){return H.states[k]&&/^(sensor|binary_sensor|number|select|switch|button)\./.test(k);}):[];}
  function associated(id){var manual=manualIds(id);return Object.keys(H.states||{}).filter(function(k){return k===id||manual.indexOf(k)>=0||same(id,k)&&!(H.areas&&H.areas.hidden&&H.areas.hidden[k]);});}
  var W_FABRICS=["Cotton","Jeans","Shirts","Synthetics","Activewear","Wool","Delicates","Towels","Bedding"];
  function washerRecipe(fabs,colour,soil){
    var has=function(k){return fabs.indexOf(k)>=0;};
    var del=has("Wool")||has("Delicates"),heavy=has("Towels")||has("Bedding")||soil==="Heavy";
    return {
      cycle:del?"Delicates":heavy?"Cotton":has("Synthetics")?"Synthetics":"Daily",
      temp:colour==="Whites"&&heavy?"60":del||has("Jeans")||has("Activewear")||colour==="Darks"||soil==="Light"?"30":"40",
      spin:del?"400":heavy?"1200":"1000",
      rinse:soil==="Heavy"?"3":"2",
      dry:del?"off":"cupboard",
      note:del?"Gentle low-spin wash recommended for wool/delicates.":heavy?"Higher rinse & spin recommended for heavy loads.":"Balanced everyday cycle recommended."
    };
  }
  function findOption(opts,target){
    var t=String(target||"").toLowerCase();
    for(var i=0;i<opts.length;i++){if(String(opts[i]).toLowerCase().indexOf(t)>=0)return opts[i];}
    return null;
  }
  function measurements(id){var vac=domain(id)==="vacuum",out=[],keys=associated(id);
    function add(k,v,key){if(v!=null&&v!==""&&!/^(unknown|unavailable)$/.test(String(v)))out.push({key:key||k,label:k,value:String(v).replace(/_/g," ")});}
    if(vac){var a=at(id);add(RW.tr("Battery"),a.battery_level!=null?a.battery_level+"%":null);add(RW.tr("Cleaning speed"),a.fan_speed);add(RW.tr("Status"),raw(id).state);}
    keys.forEach(function(k){if(!available(k)||!/^(sensor|binary_sensor)\./.test(k))return;
      var n=name(k),suffix=k.split(".")[1],v=raw(k).state,u=at(k).unit_of_measurement||"";
      if(manualIds(id).indexOf(k)<0&&!/battery|cleaning_time|cleaning_area|cleaned_area|duration|progress|remaining|completion|machine_state|job_state|program|cycle|water|temperature|dirty_tank|dirty.water|lifetime|total_clean|dock|refill|mop|consumable/i.test(suffix+" "+n))return;
      if(/progress_percent$/.test(suffix)&&!u)u="%";
      if(/completion_time|end_time/.test(suffix)){var t=new Date(v);if(!isNaN(t.getTime()))v=t.toLocaleTimeString(RW.locale||[],{hour:"2-digit",minute:"2-digit"});}
      add(n,v+(u?" "+u:""),k);
    });return out;}
  function rows(id){var vac=domain(id)==="vacuum",out=vac?A.controls(id):[];
    associated(id).forEach(function(k){if(k===id||!available(k))return;var n=name(k),s=raw(k).state,x=at(k),d=domain(k);
      if(manualIds(id).indexOf(k)<0&&!(vac?/mop|suction|fan_speed|water|cleaning_mode|carpet|drying|wash|empty|dock|refill/i:/program|cycle|wash|rinse|spin|temperature|remote_start|start|pause|stop/i).test(k+" "+n))return;
      var r={id:k,key:"appliance:"+k,label:n,value:s};
      if(d==="select"&&Array.isArray(x.options)&&x.options.length){r.type="select";r.options=x.options;r.service="select_option";r.field="option";}
      else if(d==="number"&&isFinite(+x.min)&&isFinite(+x.max)&&+x.max>+x.min&&isFinite(+s)){r.type="range";r.min=+x.min;r.max=+x.max;r.step=+x.step||1;r.unit=x.unit_of_measurement||"";r.service="set_value";r.field="value";}
      else if(d==="button"){r.type="button";r.service="press";r.data={};}
      else if(d==="switch"&&(manualIds(id).indexOf(k)>=0||vac&&/mop|carpet|drying|empty|dock|refill/.test(k))){r.type="button";r.label=n+" · "+(s==="on"?"Turn off":"Turn on");r.service=s==="on"?"turn_off":"turn_on";}
      else return;out.push(r);});return out;}
  function status(id){if(domain(id)==="vacuum")return String(raw(id).state||"Unavailable");if((RW.load("manualWasherDevices",[])||[]).includes(id))return String(raw(id).state||"Unavailable").replace(/_/g," ");var k=associated(id).filter(function(x){return /_(machine_state|job_state)$/.test(x)&&available(x);}).sort((a,b)=>Number(b.endsWith("_machine_state"))-Number(a.endsWith("_machine_state")))[0];return String(raw(k||id).state||"Unavailable").replace(/_/g," ");}
  function devices(kind){
    var keys=Object.keys(H.states||{}), ids=keys.filter(function(k){return kind==="vacuum"?domain(k)==="vacuum":washerSensor(k);});
    (H.accessories||[]).forEach(function(a){if(handles(a)&&(kind==="vacuum")===(domain(a.id)==="vacuum")&&ids.indexOf(a.id)<0)ids.push(a.id);});
    if(kind==="vacuum")return ids;
    (RW.load("manualWasherDevices",[])||[]).forEach(function(k){if(H.states[k]&&/^sensor\./.test(k)&&!ids.includes(k))ids.unshift(k);});
    ids.sort(function(a,b){function score(x){return /machine_state$/.test(x)?0:/job_state|operation_state$/.test(x)?1:2;}return score(a)-score(b);});
    return ids.filter(function(k,i){return !ids.slice(0,i).some(function(x){return same(x,k)||same(k,x);});});
  }

  function robot(active){return '<span class="hf-bot'+(active?' working':'')+'"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 134" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M3 34a87 32 0 1 0 174 0A87 32 0 1 0 3 34M67 23a23 10 0 1 0 46 0 23 10 0 1 0-46 0M72 23a18 6 0 1 0 36 0 18 6 0 1 0-36 0M56 48a8 4 0 1 0 16 0 8 4 0 1 0-16 0M82 51a8 4 0 1 0 16 0 8 4 0 1 0-16 0M108 48a8 4 0 1 0 16 0 8 4 0 1 0-16 0"/><path d="M1 46C23 81 157 81 179 46V70C179 117 1 117 1 70Z"/><path d="M45 130L90 105L135 130" stroke="currentColor" stroke-width="5" stroke-linecap="round" fill="none"/></svg></span>';}
  function widget(root,a,title){
    const vac=domain(a.id)==="vacuum",s=status(a.id);
    root.insertAdjacentHTML("beforeend",'<div class="hv-ap-widget">'+(vac?robot(s==="cleaning"):RW.icon("washer.fill",34))+'<strong data-role="title">'+esc(title||a.name)+'</strong><span>'+esc(pretty(s))+'</span></div>');
  }
  function minutes(id){
    const keys=associated(id).filter(available),k=keys.find(x=>/remaining_time|time_remaining/.test(x));
    if(k){
      const v=String(raw(k).state),u=at(k).unit_of_measurement;
      if(/^\d+(\.\d+)?$/.test(v))return Math.ceil(+v*(u==="s"?1/60:u==="h"?60:1));
      if(/^\d+:\d\d(:\d\d)?$/.test(v)){let [h,m,s]=v.split(":").map(Number);return 60*h+m+(s?1:0);}
    }
    const end=keys.find(x=>/completion_time|end_time/.test(x)),ms=end&&Date.parse(raw(end).state)-Date.now();
    return ms>0?Math.ceil(ms/60000):null;
  }
  function mount(inner,layer,id,faceMode,preview,ref){
    const vac=domain(id)=="vacuum",titles=vac?["Vacuum","Controls","Status"]:["Status","Load","Adjust"];
    const shell=A.deviceFrame(inner,layer,id,"appliance",ref),frame=shell.frame;
    frame.classList.add("hf-panel",vac?"hf-vac":"hf-wash");
    const own=ref&&RW.Alias?RW.Alias.get(ref.layout,ref.tile):null;   // this tile's name (homeview-tile-alias.js)
    shell.title.textContent=own!=null?own:(vac?name(id):RW.tr("Washer"));
    const bat=RW.el("span","hf-bat"),scroll=RW.el("div","rw-scroll hf-scroll"),body=RW.el("div","hv-ap-body"),feedback=RW.el("div","hf-message"),nav=RW.el("nav","hf-nav");
    feedback.setAttribute("role","status");scroll.appendChild(body);frame.append(bat,scroll,feedback,nav);
    nav.innerHTML=titles.map(t=>'<button type="button" data-ap-tab="'+t.toLowerCase()+'">'+esc(RW.tr(t))+'</button>').join("");
    let notice; const show=msg=>{feedback.textContent=msg;clearTimeout(notice);notice=setTimeout(()=>{feedback.textContent=""},2800);};
    let tab=titles[0].toLowerCase(),current=[],busy=false,last="",closed=false,wLoad={fabrics:[],colour:"Colours",soil:"Normal",note:""},wDraft={};
    function go(next){
      if(!next||busy||tab===next)return;
      const prev=titles.findIndex(x=>x.toLowerCase()===tab);
      tab=next;scroll.scrollTop=0;draw(true);
      if(body.animate&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&!document.documentElement.classList.contains("reduce"))
        body.animate([{opacity:.45,transform:"translateX("+(prev<+nav.dataset.page?12:-12)+"%)"},{opacity:1,transform:"none"}],{duration:240,easing:"ease-out"});
    }
    nav.onclick=e=>{const t=e.target.closest("[data-ap-tab]");if(t)go(t.dataset.apTab);};
    let start;
    scroll.addEventListener("touchstart",e=>{start=e.touches.length===1&&!e.target.closest("input,.hf-options")?e.touches[0]:null;},{passive:true});
    scroll.addEventListener("touchend",e=>{if(!start)return;const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;start=null;
      if(Math.abs(dx)>Math.max(48,Math.abs(dy)*1.5))go(titles[+nav.dataset.page+(dx<0?1:-1)]?.toLowerCase());},{passive:true});
    function control(r,i,label){
      const key=' data-ap-row="'+i+'"',title=esc(label||r.label);
      if(r.type==="button")return '<button type="button" class="hv-ap-action"'+key+'>'+title+'</button>';
      const heading='<h3>'+title+'</h3>';
      if(r.type==="select")return heading+'<div class="hf-group"><div class="hf-options">'+r.options.map((v,k)=>'<button type="button"'+key+' data-ap-option="'+k+'" aria-pressed="'+(r.value===v)+'">'+esc(pretty(v))+'</button>').join("")+'</div></div>';
      return heading+'<div class="hf-group"><input aria-label="'+title+'" type="range"'+key+' min="'+r.min+'" max="'+r.max+'" step="'+r.step+'" value="'+r.value+'"><output>'+esc(r.value+" "+(r.unit||""))+'</output></div>';
    }
    function draw(force){
      if(closed||busy||!force&&body.contains(document.activeElement)&&document.activeElement.matches("input"))return;
      const s=status(id),m=measurements(id),rs=rows(id),left=vac?null:minutes(id),sig=JSON.stringify([s,m,rs,tab,left]);
      if(!force&&sig===last)return;last=sig;current=rs;
      const y=scroll.scrollTop,active=vac?s==="cleaning":/^(run|running|washing|wash|spin|spinning|rinse|rinsing|drying|in progress)$/i.test(s);
      const find=re=>m.find(x=>re.test(x.key+" "+x.label)),battery=find(/battery/i);
      bat.textContent=vac&&battery?battery.value:"";
      nav.dataset.page=titles.findIndex(t=>t.toLowerCase()===tab);
      nav.style.setProperty("--page",nav.dataset.page);
      nav.querySelectorAll("button").forEach(t=>t.setAttribute("aria-pressed",String(t.dataset.apTab===tab)));
      frame.setAttribute("data-ap-active-tab",tab);inner.setAttribute("data-ap-active-tab",tab);
      const primary=rs.filter(r=>r.type==="button"&&(vac?/^(start|pause|stop|return_to_base)$/.test(r.service):/start|resume|pause|stop/.test(r.id)));
      let html="";
      if(vac){
        const metrics=[[/last.*area|cleaned_area|cleaning_area/i,"Last Area"],[/last.*duration|cleaning_time|cleaning_duration/i,"Last Time"],[/water_remaining|water remaining/i,"Water"]];
        const metric=re=>m.find(v=>!/total|lifetime/i.test(v.key+" "+v.label)&&re.test(v.key+" "+v.label));
        const val=x=>/time|duration/i.test(x.key)&&/^[\d.]+ s$/.test(x.value)?Math.round(parseFloat(x.value)/60)+" min":x.value.replace(/ %$/,"%");
        const main=primary.find(r=>r.service===(active?"pause":"start"));
        if(tab==="vacuum"){
          html='<div class="hf-overview"><strong class="hf-state" data-state="'+esc(s)+'">'+esc(pretty(s))+'</strong>'+robot(active)+'<div class="hf-metrics">'+metrics.map(([re,l])=>{const x=metric(re);return x?'<div><b>'+esc(val(x))+'</b><small>'+esc(RW.tr(l))+'</small></div>':"";}).join("")+'</div><div class="hv-ap-primary">'+(main?control(main,rs.indexOf(main),RW.tr(active?"Pause":"Start Cleaning")):"")+'<button data-ap-jump="controls" class="hv-ap-action">'+esc(RW.tr("Controls"))+'</button></div></div>';
        }else if(tab==="controls"){
          const labels={start:"Start",pause:"Pause",stop:"Stop",return_to_base:"Dock"};
          html=primary.length?'<div class="hf-group hf-commands">'+primary.map(r=>control(r,rs.indexOf(r),RW.tr(labels[r.service]))).join("")+'</div>':"";
          html+=rs.map((r,i)=>primary.includes(r)?"":control(r,i,r.label.replace(name(id),"").trim()||r.label)).join("");
          if(!html)html='<p>'+esc(RW.tr("No supported controls available."))+'</p>';
        }else{
          const groups=[[],[],[]];
          m.forEach(v=>{let key=v.key+" "+v.label,index=/total|lifetime|consumable/i.test(key)?2:/water|battery|dock|tank|refill|mop/i.test(key)?1:0;
            const label=v.label.replace(name(id),"").trim()||v.label;
            const bar=/water.remaining/i.test(key)&&v.value.includes("%")&&isFinite(parseFloat(v.value))?'<meter min="0" max="100" value="'+Math.min(100,Math.max(0,parseFloat(v.value)))+'"></meter>':"";
            groups[index].push('<div><span>'+esc(label)+'</span><b>'+esc(val(v))+'</b>'+bar+'</div>');});
          html=groups.map((g,i)=>g.length?'<h3>'+esc(RW.tr(["Cleaning","Water & dock","Lifetime totals"][i]))+'</h3><section class="hf-stats">'+g.join("")+'</section>':"").join("");
        }
          }else if(!vac&&tab==="load"){
            html+='<p class="hv-w-sec" style="padding-top:2px">'+esc(RW.tr("Fabrics"))+'</p><div class="hv-w-card"><div class="hv-w-fabgrid">'+
              W_FABRICS.map(function(f){return '<button type="button" class="hv-w-fab" data-w-fab="'+esc(f)+'" aria-pressed="'+(wLoad.fabrics.indexOf(f)>=0)+'">'+esc(RW.tr(f))+'</button>';}).join("")+
              '</div></div><div class="hv-w-note">'+esc(RW.tr("Choose one or more fabrics."))+'</div>'+
              '<p class="hv-w-sec">'+esc(RW.tr("Colour"))+'</p><div class="hv-w-card hv-w-segwrap"><div class="hv-w-seg">'+
              ["Whites","Colours","Darks"].map(function(c){return '<button type="button" data-w-col="'+esc(c)+'" aria-pressed="'+(wLoad.colour===c)+'">'+esc(RW.tr(c))+'</button>';}).join("")+
              '</div></div>'+
              '<p class="hv-w-sec">'+esc(RW.tr("Soil level"))+'</p><div class="hv-w-card hv-w-segwrap"><div class="hv-w-seg">'+
              ["Light","Normal","Heavy"].map(function(s){return '<button type="button" data-w-soil="'+esc(s)+'" aria-pressed="'+(wLoad.soil===s)+'">'+esc(RW.tr(s))+'</button>';}).join("")+
              '</div></div>'+
              '<button type="button" class="hv-w-cta" data-w-suggest'+(wLoad.fabrics.length?'':' disabled')+'>'+esc(RW.tr("Suggest a wash"))+'</button>';
          }else if(!vac&&tab==="adjust"){
            var stepRows=rs.filter(function(r){return r.type==="select"||r.type==="range";});
            var remoteRow=associated(id).filter(function(k){return /^(binary_sensor|switch)\./.test(k)&&/remote_start|smart_control/i.test(k)&&available(k);})[0]||null;
            var remoteLocked=remoteRow&&/^(off|false|unavailable)$/i.test(String(raw(remoteRow).state));
            html+=(wLoad.note?'<div class="hv-w-note" style="margin-bottom:6px">'+esc(wLoad.note)+'</div>':'')+
              (stepRows.length?'<div class="hv-w-card">'+stepRows.map(function(r){
                var idx=rs.indexOf(r),cur=wDraft[r.id]!=null?wDraft[r.id]:r.value;
                return '<div class="hv-w-adjrow"><span class="hv-w-adjlbl">'+esc(r.label)+'</span><span class="hv-w-adjright"><span class="hv-w-adjval">'+esc(String(cur==null?"—":cur).replace(/_/g," "))+'</span><span class="hv-w-stepper"><button type="button" data-w-step="'+idx+':-1" aria-label="Previous '+esc(r.label)+'">−</button><span class="div"></span><button type="button" data-w-step="'+idx+':1" aria-label="Next '+esc(r.label)+'">+</button></span></span></div>';
              }).join("")+'</div>':'<div class="hv-w-note">'+esc(RW.tr("No adjustable wash selectors exposed by Home Assistant."))+'</div>')+
              (remoteRow?'<div class="hv-w-card"><div class="hv-w-adjrow"><span class="hv-w-adjlbl">'+esc(RW.tr("Smart Control"))+'</span><button type="button" class="hv-w-sw" aria-checked="'+(!remoteLocked)+'"'+(domain(remoteRow)==="switch"?' data-w-remote="'+esc(remoteRow)+'"':' disabled')+'></button></div></div>'+(remoteLocked?'<div class="hv-w-warn">'+esc(RW.tr("Enable Smart Control on the machine to send commands."))+'</div>':''):'')+
              (Object.keys(wDraft).length?'<button type="button" class="hv-w-cta" data-w-send'+(remoteLocked?' disabled':'')+'>'+esc(RW.tr("Send changes"))+'</button>':'')+
              (primary.length?'<div class="hv-ap-primary" style="margin-top:8px">'+primary.map(function(r){return control(r,rs.indexOf(r));}).join("")+'</div>':'');
          }else if(!vac&&tab==="status"){

            var progObj=find(/progress_percent/i)||m.find(x=>/progress/i.test(x.label)&&x.value.includes("%")),remObj=left!==null&&(active||/paused/i.test(s))?{value:String(left)}:null,stateLabel=pretty(s);
            var progNum=progObj?Math.max(0,Math.min(100,parseFloat(progObj.value)||0)):0;
            var dash=578.05,offset=(dash*(1-progNum/100)).toFixed(2);
            var metaParts=Array.from(new Set(rs.filter(r=>r.type==="select"&&/program|cycle|temp|spin|rinse/.test(r.id)&&r.value).map(r=>pretty(r.value)).concat(m.filter(v=>/program|cycle|temp|spin/i.test(v.label)).map(v=>v.value)))).slice(0,3);
            var startBtn=primary.find(function(r){return active?/pause|stop/i.test(r.id+r.service):/start|resume/i.test(r.id+r.service);});
            html+='<section class="hv-washer-os27-wrap"><div class="hv-w-drum'+(active?'':' is-paused')+'"><div class="hv-w-glass"><div class="hv-w-swirl"></div><div class="hv-w-swirl s2"></div></div>'+
              '<svg class="hv-w-ring" viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="hvWPg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#64D2FF"/><stop offset="100%" stop-color="#007AFF"/></linearGradient></defs><circle cx="100" cy="100" r="92" fill="none" stroke="var(--ap-fill,rgba(118,118,128,.14))" stroke-width="6.5"/><circle cx="100" cy="100" r="92" fill="none" stroke="url(#hvWPg)" stroke-width="6.5" stroke-linecap="round" stroke-dasharray="'+dash+'" stroke-dashoffset="'+offset+'"/></svg>'+
              '<div class="hv-w-readout"><div class="hv-w-mins">'+esc(remObj?remObj.value.replace(/\s*min.*$/i,""):stateLabel)+'</div><div class="hv-w-sub">'+esc(remObj?RW.tr("min left"):"")+'</div></div></div>'+
              (metaParts.length?'<div class="hv-w-meta">'+esc(metaParts.join(" · "))+'</div>':'')+
              '<div class="hv-ap-primary">'+(startBtn?control(startBtn,rs.indexOf(startBtn),RW.tr(/pause/i.test(startBtn.id)?"Pause":/stop/i.test(startBtn.id)?"Stop":"Start")):'')+'<button type="button" class="hv-ap-action" data-ap-jump="adjust">'+esc(RW.tr("Adjust"))+'</button></div></section>';
          }
          body.innerHTML=html;scroll.scrollTop=y;
      }
      function run(row,value){if(preview||busy||!row||faceMode&&(RW.App.layers.length||RW.App.face()?.el!==inner))return;
        if(!vac&&row.type==="button"&&!confirm(row.label+"?"))return;
        var cmd=A.toCommand(row,value);if(!cmd)return;busy=true;feedback.textContent=RW.tr("Sending to Home Assistant…");A.send(cmd).then(function(){show(RW.tr("Command sent"));},function(e){feedback.textContent="Command failed: "+(e.message||"Unavailable");}).then(function(){busy=false;draw(true);});
      }
      body.onclick=function(e){if(preview||busy||faceMode&&RW.App.layers.length)return;var t=e.target.closest("button");if(!t)return;if(t.hasAttribute("data-w-fab")){var f=t.getAttribute("data-w-fab"),ix=wLoad.fabrics.indexOf(f);if(ix>=0)wLoad.fabrics.splice(ix,1);else wLoad.fabrics.push(f);draw(true);return;}
      if(t.hasAttribute("data-w-col")){wLoad.colour=t.getAttribute("data-w-col");draw(true);return;}
      if(t.hasAttribute("data-w-soil")){wLoad.soil=t.getAttribute("data-w-soil");draw(true);return;}
      if(t.hasAttribute("data-w-suggest")){
        var rec=washerRecipe(wLoad.fabrics,wLoad.colour,wLoad.soil);wLoad.note=rec.note;wDraft={};
        current.forEach(function(r){
          if(r.type!=="select")return;var k=(r.id+" "+r.label).toLowerCase(),pick=null;
          if(/program|cycle/.test(k))pick=findOption(r.options,rec.cycle);
          else if(/temp/.test(k))pick=findOption(r.options,rec.temp);
          else if(/spin/.test(k))pick=findOption(r.options,rec.spin);
          else if(/rinse/.test(k))pick=findOption(r.options,rec.rinse);
          else if(/dry/.test(k))pick=findOption(r.options,rec.dry);
          if(pick!=null)wDraft[r.id]=pick;
        });
        tab="adjust";scroll.scrollTop=0;draw(true);return;
      }
      if(t.hasAttribute("data-w-step")){
        var sp=t.getAttribute("data-w-step").split(":"),r=current[+sp[0]],delta=+sp[1];if(!r)return;
        if(r.type==="select"){var cur=wDraft[r.id]!=null?wDraft[r.id]:r.value,j=r.options.indexOf(cur);if(j<0)j=0;j=Math.max(0,Math.min(r.options.length-1,j+delta));wDraft[r.id]=r.options[j];}
        else if(r.type==="range"){var v=Number(wDraft[r.id]!=null?wDraft[r.id]:r.value)+delta*r.step;wDraft[r.id]=Math.max(r.min,Math.min(r.max,v));}
        draw(true);return;
      }
      if(t.hasAttribute("data-w-send")){
        var cmds=current.filter(function(r){return wDraft[r.id]!=null;}).map(function(r){return A.toCommand(r,wDraft[r.id]);}).filter(Boolean);
        if(!cmds.length)return;busy=true;feedback.textContent=RW.tr("Sending to Home Assistant…");
        cmds.reduce(function(p,c){return p.then(function(){return A.send(c);});},Promise.resolve()).then(function(){wDraft={};show(RW.tr("Changes sent"));tab="status";},function(e){feedback.textContent="Command failed: "+(e.message||"Unavailable");}).then(function(){busy=false;draw(true);});
        return;
      }
      if(t.hasAttribute("data-w-remote")){
        var rk=t.getAttribute("data-w-remote"),on=raw(rk).state==="on";
        busy=true;A.send({id:rk,domain:"switch",service:on?"turn_off":"turn_on",data:{}}).then(function(){show(RW.tr("Command sent"));},function(e){feedback.textContent="Command failed: "+(e.message||"Unavailable");}).then(function(){busy=false;draw(true);});
        return;
      }

      if(t.hasAttribute("data-ap-jump")){go(t.getAttribute("data-ap-jump"));return;}
      if(t.hasAttribute("data-ap-row")){var row=current[+t.getAttribute("data-ap-row")];run(row,t.hasAttribute("data-ap-option")?row.options[+t.getAttribute("data-ap-option")]:undefined);}};
      body.oninput=function(e){if(e.target.type==="range"&&e.target.nextElementSibling)e.target.nextElementSibling.textContent=e.target.value;};

      body.onchange=e=>{const t=e.target;if(t.hasAttribute("data-ap-row"))run(current[+t.dataset.apRow],t.value);};
      layer.update=()=>draw(false);layer.resizeContent=()=>draw(true);
      const timer=setInterval(()=>draw(false),30000);
      layer.willClose=()=>{closed=true;clearInterval(timer);clearTimeout(notice);};draw(true);
  }
  function open(id,from,ref){
    var item=H.byId(id)||(H.states[id]?{id:id}:null);if(!handles(item))return;
    var l=RW.App.morph(from,"#1C1C1E",true,function(inner,layer){layer.name="appliances";mount(inner,layer,id,false,false,ref);});l.open();
  }
  RW.Appliances={handles,associated,measurements,rows,widget,open,devices,mount,name,robot,mapFor:()=>null,mapSrc:()=>null};
})(window.RW);
