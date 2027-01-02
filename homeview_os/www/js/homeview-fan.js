/* Capability-first fan and purifier detail panel. All commands target explicit HA entities. */
(function(RW){
"use strict";
const H=RW.Home,A=RW.AccessoryControls,esc=RW.esc,tr=RW.tr;
const raw=id=>H.states[id]||{},at=id=>raw(id).attributes||{},dom=id=>String(id||"").split(".")[0],valid=id=>!!id&&raw(id).state!=null&&!["unknown","unavailable"].includes(raw(id).state),num=v=>v!==null&&v!==""&&isFinite(+v),fmt=v=>String(v??"").replace(/_/g," ").replace(/^./,x=>x.toUpperCase());
const schema={
 night:["switch",/night.mode|quiet.mode/],timer:["number",/sleep.timer|off.timer/],angle:["number",/oscillation.angle|sweep.angle/],center:["number",/oscillation.center.angle|sweep.center/],oscPreset:["select",/oscillation|sweep.mode/],
 quality:["sensor",/air.quality.category|air.quality.state/],temperature:["sensor",/temperature/],humidity:["sensor",/humidity/],pm25:["sensor",/pm2[_. ]?5/],pm10:["sensor",/pm10/],hcho:["sensor",/hcho|formaldehyde/],voc:["sensor",/\bvoc\b|_voc$|tvoc/],no2:["sensor",/no2|nitrogen.dioxide/],aqi:["sensor",/air.quality.index|_aqi$/],filter:["sensor",/filter.life|filter.remaining/],monitor:["switch",/continuous.monitor/]
};
const labels={night:"Night mode",timer:"Sleep timer",angle:"Oscillation sweep",center:"Oscillation center",oscPreset:"Oscillation preset",quality:"Air quality category",temperature:"Temperature",humidity:"Humidity",pm25:"PM2.5",pm10:"PM10",hcho:"HCHO",voc:"VOC",no2:"NO₂",aqi:"AQI",filter:"Filter life",monitor:"Continuous monitoring"};
function same(id,k){let d=H.areas?.device||{};if(d[id]&&d[k])return d[id]===d[k];return k.split(".")[1]?.startsWith(id.split(".")[1]+"_");}
function matching(id,key){const [domain,re]=schema[key];return Object.keys(H.states).filter(k=>dom(k)===domain&&same(id,k)&&re.test(k+" "+(at(k).friendly_name||"").toLowerCase())&&!(H.areas?.hidden?.[k]));}
function mapped(id){const obj=RW.load("fanMapping:"+id,{})||{},out={};for(const k of Object.keys(schema)){const v=obj[k];out[k]=v==="none"?null:v&&dom(v)===schema[k][0]&&H.states[v]?v:matching(id,k)[0]||null;}return out;}
function range(id){const a=at(id);return valid(id)&&num(a.min)&&num(a.max)&&+a.max>+a.min&&num(raw(id).state)?{id,min:+a.min,max:+a.max,step:num(a.step)&&+a.step>0?+a.step:1,value:Math.max(+a.min,Math.min(+a.max,+raw(id).state)),unit:a.unit_of_measurement||""}:null;}
function quant(r,v){return Math.max(r.min,Math.min(r.max,+(r.min+Math.round((v-r.min)/r.step)*r.step).toFixed(5)));}
function model(id){let m=mapped(id),rows=A.controls(id),get=k=>rows.find(r=>r.key===k),pr=get("preset"),p=pr?.options||[],auto=p.find(v=>/^auto(?:matic)?$/i.test(v)),manual=p.find(v=>/^(manual|normal|off|none)$/i.test(v)),on=raw(id).state==="on",sr=get("speed"),dir=get("direction"),osc=get("oscillation");return {m,on,reached:valid(id)&&H.connected,power:get("power"),speed:sr,preset:pr,auto,manual,autoOn:!!auto&&at(id).preset_mode===auto,dir,osc,angle:range(m.angle),center:range(m.center),timer:range(m.timer),night:valid(m.night),quality:valid(m.quality)?fmt(raw(m.quality).state):null,monitor:valid(m.monitor)};}
function command(id,service,data){return {id,domain:dom(id),service,data:data||{}};}
function setNum(r,v){return r&&command(r.id,"set_value",{value:quant(r,v)});}
function mount(inner,layer,id,ref){
 const {frame,title,time}=A.deviceFrame(inner,layer,id,"fan",ref);frame.classList.add("hf-panel");
 const body=RW.el("div","hv-shared-fan-body rw-scroll"),feedback=RW.el("div","hv-shared-fan-feedback");
 feedback.setAttribute("role","status");frame.append(body,feedback);
 let bindings=null,tab="controls",closed=false,busy=false,drag=false,mapping=false,signature="",actions=[],history=null,historySeq=0;
 const friendly=k=>at(k).friendly_name||k;
 const option=(v,l,selected)=>'<option value="'+esc(v)+'"'+(selected?' selected':'')+'>'+esc(tr(l))+'</option>';
 const action=(fn)=>{actions.push(fn);return actions.length-1;};
 const glyphs={power:"M12 2v10 M6 5a10 10 0 1 0 12 0","arrow.left.arrow.right":"M2 9Q12 1 22 9M2 4v5h5M22 4v5h-5M12 11v8M8 21h8","arrow.triangle.2.circlepath":"M4 11a8 8 0 0 1 14-5l2 2M20 3v5h-5M20 13a8 8 0 0 1-14 5l-2-2M4 21v-5h5"};
 const button=(label,icon,active,fn,disabled=false)=>'<button type="button" class="hv-fan-button" aria-pressed="'+!!active+'" data-fan-action="'+action(fn)+'"'+(disabled?' disabled':'')+'>'+('<svg width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyphs[icon]+'"/></svg>')+'<span>'+esc(tr(label))+'</span></button>';
 const toggle=(label,on,fn,disabled=false)=>'<button type="button" class="hv-fan-switch-row" role="switch" aria-checked="'+!!on+'" data-fan-action="'+action(fn)+'"'+(disabled?' disabled':'')+'><span>'+esc(tr(label))+'</span><i aria-hidden="true"></i></button>';
 const select=(label,opts,value,fn,disabled=false)=>'<h3>'+esc(tr(label))+'</h3><div class="hf-group"><div class="hf-options">'+opts.map(v=>'<button type="button" aria-pressed="'+(v===value)+'" data-fan-action="'+action(()=>fn(v))+'"'+(disabled?' disabled':'')+'>'+esc(fmt(v))+'</button>').join("")+'</div></div>';
 const slider=(label,r,fn,disabled=false)=>r?'<label class="hv-fan-setting hv-fan-range"><span>'+esc(tr(label))+'</span><output>'+esc(r.value+" "+(r.unit||""))+'</output><input type="range" min="'+r.min+'" max="'+r.max+'" step="'+r.step+'" value="'+r.value+'" data-fan-range="'+action(fn)+'"'+(disabled?' disabled':'')+'></label>':'';
 async function execute(c){
   if(closed||busy||!c)return;busy=true;feedback.textContent=tr("Sending to Home Assistant…");
   try{await A.send(c);if(!closed)feedback.textContent=tr("Command sent");}catch(e){if(!closed)feedback.textContent=tr("Command failed")+": "+(e.message||tr("Unavailable"));}
   finally{busy=false;if(!closed)render(true);}
 }
 function mapHTML(s){
   const cfg=bindings||(bindings={...(RW.load("fanMapping:"+id,{})||{})});
   return '<div class="hv-fan-mapping">'+Object.entries(schema).map(([key,[d]])=>{
     const opts=["","none",...Object.keys(H.states).filter(k=>dom(k)===d).sort((a,b)=>friendly(a).localeCompare(friendly(b)))];
     const value=cfg[key]||"";
     const step=delta=>action(()=>{cfg[key]=opts[(Math.max(0,opts.indexOf(value))+delta+opts.length)%opts.length];render(true);});
     return '<div class="hv-fan-setting"><span>'+esc(tr(labels[key]))+'</span><span>'+esc(value==="none"?tr("Not used"):value?friendly(value):tr("Automatic"))+'</span><button aria-label="Previous" data-fan-action="'+step(-1)+'">−</button><button aria-label="Next" data-fan-action="'+step(1)+'">+</button></div>';
   }).join("")+'<button type="button" class="hv-fan-map-link" data-fan-save>'+esc(tr("Save mapping"))+'</button></div>';
 }
 function render(force){
   if(closed||busy||drag||(!force&&body.contains(document.activeElement)&&document.activeElement.matches("input,select")))return;
   const s=model(id),a=at(id),n=H.byId(id),disabled=!s.reached,off=disabled||!s.on,sig=JSON.stringify([s,a.direction,a.oscillating,a.preset_mode,Object.values(s.m).map(k=>raw(k).state),mapping,history,tab]);
   if(RW.Alias)RW.Alias.setText(title,id,ref);else title.textContent=n?.name||friendly(id);time.textContent=RW.clock(new Date());
   if(!force&&sig===signature)return;signature=sig;actions=[];
   const scroll=body.scrollTop,p=s.speed?.value||0;
   const status=s.reached?(s.on?(s.autoOn?tr("Auto"):s.speed?Math.round(p)+"%":tr("On")):tr("Off")):tr("Unavailable");
   const speed="";
   let buttons=s.power?button(s.on?"Turn off":"Turn on","power",s.on,()=>execute(A.toCommand(s.power)),disabled):"";
   if(s.auto&&(!s.autoOn||s.manual))buttons+=button("Auto","arrow.triangle.2.circlepath",s.autoOn,()=>execute(A.toCommand(s.preset,s.autoOn?s.manual:s.auto)),off);
   if(s.osc)buttons+=button("Oscillation","arrow.left.arrow.right",!!a.oscillating,()=>execute(A.toCommand(s.osc)),off);
   let controls=s.preset?select("Mode",s.preset.options,a.preset_mode,v=>execute(A.toCommand(s.preset,v)),off):"";
   if(s.dir)controls+=toggle("Reverse airflow",a.direction==="reverse",()=>execute(A.toCommand(s.dir,a.direction==="reverse"?"forward":"reverse")),off);
   if(s.night)controls+=toggle("Night mode",raw(s.m.night).state==="on",()=>execute(command(s.m.night,raw(s.m.night).state==="on"?"turn_off":"turn_on")),disabled);
   if(s.monitor)controls+=toggle("Continuous monitoring",raw(s.m.monitor).state==="on",()=>execute(command(s.m.monitor,raw(s.m.monitor).state==="on"?"turn_off":"turn_on")),disabled);
   if(valid(s.m.oscPreset))controls+=select("Oscillation preset",at(s.m.oscPreset).options||[],raw(s.m.oscPreset).state,v=>execute(command(s.m.oscPreset,"select_option",{option:v})),off);
   controls+=slider("Oscillation sweep",s.angle,v=>execute(setNum(s.angle,+v)),off)+slider("Oscillation center",s.center,v=>execute(setNum(s.center,+v)),off)+slider("Sleep timer",s.timer,v=>execute(setNum(s.timer,+v)),disabled);
   let sensors=Object.entries(s.m).filter(([k,v])=>schema[k][0]==="sensor"&&valid(v)).map(([k,v])=>'<button type="button" class="hv-fan-reading" data-fan-history="'+esc(k)+'"><span>'+esc(tr(labels[k]))+'</span><strong>'+esc(fmt(raw(v).state)+(at(v).unit_of_measurement?" "+at(v).unit_of_measurement:""))+'</strong></button>').join("");
   body.innerHTML='<div class="hv-fan-primary">'+speed+'<div class="hv-fan-controls"><div class="hv-fan-buttons">'+buttons+'</div>'+controls+'</div></div>'+(sensors?'<section class="hv-fan-sensors"><h3>'+esc(tr("Readings"))+'</h3><div>'+sensors+'</div></section>':'')+(history?'<section class="hv-fan-history"><h3>'+esc(history.label)+'</h3><p>'+esc(history.text)+'</p></section>':'')+(mapping?mapHTML(s):"");
   const existing=frame.querySelector(".hv-fan-tabs"),nav=existing||RW.el("div","hv-fan-tabs");
   const tabs=sensors?["controls","readings","entities"]:["controls","entities"];
   if(!tabs.includes(tab))tab="controls";
   nav.innerHTML=tabs.map(k=>'<button type="button" data-fan-tab="'+k+'" aria-pressed="'+(tab===k)+'">'+esc(tr(k[0].toUpperCase()+k.slice(1)))+'</button>').join("");
   Array.from(body.children||[]).forEach(el=>{el.hidden=tab!==(el.classList.contains("hv-fan-primary")?"controls":el.matches(".hv-fan-sensors,.hv-fan-history")?"readings":"entities");});
   if(!existing)frame.appendChild(nav);
   nav.onclick=body.onclick;nav.style.setProperty("--count",tabs.length);nav.style.setProperty("--page",tabs.indexOf(tab));
   body.scrollTop=scroll;
 }
 body.onclick=e=>{const t=e.target.closest("button");if(!t||busy)return;
   if(t.dataset.fanTab){bindings=null;tab=t.dataset.fanTab;mapping=tab==="entities";body.scrollTop=0;render(true);return;}if(t.dataset.fanAction!=null){actions[+t.dataset.fanAction]?.();return;}
   if(t.hasAttribute("data-fan-config")){mapping=!mapping;render(true);return;}
   if(t.hasAttribute("data-fan-save")){RW.save("fanMapping:"+id,Object.fromEntries(Object.entries(bindings||{}).filter(x=>x[1])));bindings=null;mapping=false;tab="controls";render(true);return;}
   if(t.dataset.fanHistory){const k=t.dataset.fanHistory,v=model(id).m[k],seq=++historySeq;history={label:tr(labels[k]),text:tr("Loading history…")};render(true);
     const end=new Date(),start=new Date(+end-86400000);H.ha.send({type:"history/history_during_period",start_time:start.toISOString(),end_time:end.toISOString(),entity_ids:[v],minimal_response:true,no_attributes:true}).then(result=>{if(closed||seq!==historySeq)return;const a=(result[v]||[]).map(x=>+x.s).filter(Number.isFinite);history.text=a.length?tr("24-hour range")+": "+Math.min(...a)+" – "+Math.max(...a)+(at(v).unit_of_measurement?" "+at(v).unit_of_measurement:""):tr("No numeric history available");render(true);}).catch(()=>{if(!closed&&seq===historySeq){history.text=tr("History unavailable");render(true);}});}
 };
 let firstTouch;
 body.addEventListener("touchstart",e=>{firstTouch=e.target.closest("input,.hf-options")?null:e.touches[0];},{passive:true});
 body.addEventListener("touchend",e=>{if(!firstTouch)return;
   const dx=e.changedTouches[0].clientX-firstTouch.clientX,dy=e.changedTouches[0].clientY-firstTouch.clientY;firstTouch=null;
   if(Math.abs(dx)>Math.max(48,1.5*Math.abs(dy))){
     const pages=Array.from(frame.querySelectorAll("[data-fan-tab]"));
     pages[pages.findIndex(x=>x.dataset.fanTab===tab)+(dx<0?1:-1)]?.click();
   }
 },{passive:true});
 body.oninput=e=>{const t=e.target;if(t.dataset.fanRange!=null){drag=true;t.parentNode.querySelector("output").textContent=t.value;}};
 body.onchange=e=>{const t=e.target,k=t.dataset.fanRange??t.dataset.fanChoice;if(k!=null){drag=false;actions[+k]?.(t.value);}};
 body.onpointercancel=()=>{drag=false;render(true);};
 layer.update=()=>render(false);layer.minute=()=>{time.textContent=RW.clock(new Date());};layer.resizeContent=()=>render(false);layer.willClose=()=>{closed=true;historySeq++;};render(true);
}
function open(id,from,ref){if(!H.states[id])return;const layer=RW.App.morph(from,"#252b36",true,(inner,l)=>{l.name="accessoryControls";mount(inner,l,id,ref);});layer.open();}
RW.FanPanel={open,mount,mapped,model,handles:id=>dom(id)==="fan"};
})(window.RW);
