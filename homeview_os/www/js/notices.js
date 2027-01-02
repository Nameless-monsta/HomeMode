(function(RW){
 "use strict";
 var N=RW.Notices={},H=RW.Home,items=new Map(),bell,card,selected=null,seq=0,dirty=true,visible=false;
 function permitted(){return RW.Access.ready&&!RW.Access.restricted()&&RW.Display.prefs().notify&&(!RW.SoundPrefs||RW.SoundPrefs.get().notifications);}
 function ids(){return Array.from(items.keys()).filter(function(k){return !items.get(k).hidden;}).reverse();}
 N.present=function(){return items.size>0&&permitted()&&ids().length>0;};
 function put(k,title,body,image,kind){
   title=String(title||"Home Assistant");body=String(body||"");
   var old=items.get(k);
   if(old&&old.title===title&&old.body===body&&old.image===image)return;
   items.delete(k);
   var reboot=kind!=="Home Assistant"&&/(?:restart|reboot|power cycle) (?:is )?(?:required|requested|needed)|requires? (?:a )?(?:restart|reboot)|please (?:restart|reboot)/i.test(title+" "+body);
   items.set(k,{title:title,body:body,image:image,kind:reboot?"Restart required":kind||"Home Assistant"});
 }
 function picture(box,url,alt){
   var img=document.createElement("img");img.alt=alt||"Image";img.referrerPolicy="no-referrer";
   function fail(){if(img.parentNode)img.replaceWith(document.createTextNode(RW.tr("Image unavailable")));}
   img.onerror=fail;box.appendChild(img);
   var qr=/^\/api\/homekit\/pairingqr\?([a-zA-Z0-9_]{1,64}-[a-f0-9]{64})$/.exec(url);
   if(qr){
     img.className="qr10";
     fetch("api/notification-qr",{method:"POST",headers:{"X-HomeView-Nonce":H.ha.gatewayNonce},body:qr[1]}).then(function(r){if(!r.ok)throw Error();return r.json();}).then(function(v){if(img.isConnected)img.src=v.src;}).catch(fail);
   }else if(/^\/api\/(?:camera_proxy|image_proxy|image\/serve|media_player_proxy|media_player_artwork)\/[a-zA-Z0-9_.\/-]+(?:\?[^\s]*)?$/.test(url)&&url.indexOf("..")<0){
     img.src=RW.haImage(url)+(url.indexOf("?")<0?"?":"&")+"display="+encodeURIComponent(RW.Access.display);
   }else if(/^\/local\/[a-zA-Z0-9_./-]+\.(?:webp|gif|png|jpe?g)$/i.test(url)&&!url.includes(".."))img.src=url;
   else if(/^https:\/\//i.test(url)&&!url.includes("pairingqr"))img.src=url;
   else fail();
 }
 // Adapted from the supplied enhanced build. Render media separately from escaped text.
 function detail(item){
   var box=card.querySelector("article");box.textContent="";
   card.querySelector("h2").textContent=item.title;card.querySelector("header span").textContent=RW.tr(item.kind);
   var re=/!\[([^\]]*)\]\(([^)]+)\)|^#{1,6}[ \t]*([^\n]+)/gm,m,pos=0,seen=[];
   function plain(t){
     var p=document.createElement("span");
     p.innerHTML=RW.esc(t.replace(/^---+\s*$/gm,"").replace(/`([^`]+)`/g,"$1").replace(/\[([^\]]+)\]\([^)]+\)/g,"$1")).replace(/\*\*([^*]+)\*\*/g,"<b>$1</b>");
     box.appendChild(p);
   }
   while((m=re.exec(item.body))){
     plain(item.body.slice(pos,m.index));pos=re.lastIndex;
     if(m[3]){var h=document.createElement("strong");h.textContent=m[3];box.appendChild(h);}
     else if(seen.length<4){seen.push(m[2]);picture(box,m[2],m[1]);}
   }
   plain(item.body.slice(pos));
   if(typeof item.image==="string"&&item.image&&!seen.includes(item.image))picture(box,item.image);
   card.scrollTop=0;
 }
 function next(dir){var keys=ids();selected=keys[(keys.indexOf(selected)+dir+keys.length)%keys.length];dirty=true;N.layout();}
 function close(){selected=null;dirty=true;N.layout();}
 function mount(){
   bell=RW.el("button","notice10","<span>"+RW.icon("bell.fill",15)+"</span>");
   card=RW.el("section","card10 rw-scroll",'<header>'+RW.icon("bell.fill",15)+'<span></span><button aria-label="'+RW.esc(RW.tr("Close"))+'">×</button></header><h2></h2><article dir="auto"></article><footer><button aria-label="'+RW.esc(RW.tr("Previous"))+'">‹</button><span></span><button aria-label="'+RW.esc(RW.tr("Next"))+'">›</button></footer>');
   [bell,card].forEach(function(el){
     el.hidden=true;RW.App.stage.appendChild(el);
     ["mousedown","mouseup","pointerdown","touchstart","touchmove","touchend","click"].forEach(function(t){el.addEventListener(t,function(e){e.stopPropagation();});});
   });
   bell.onclick=function(){
     if(RW.Island.expanded)RW.Island.collapse();
     var keys=ids();selected=keys.find(function(k){return !items.get(k).read;})||keys[0];dirty=true;N.layout();
     if(selected)card.querySelector("header button").focus({preventScroll:true});
   };
   card.querySelector("header button").onclick=function(){close();bell.focus();};
   card.querySelector("footer button").onclick=function(){next(-1);};
   card.querySelector("footer button:last-child").onclick=function(){next(1);};
   var start;
   card.addEventListener("touchstart",function(e){start=e.touches[0];},{passive:true});
   card.addEventListener("touchend",function(e){var p=e.changedTouches[0];if(start&&start.clientY-p.clientY>55&&Math.abs(p.clientX-start.clientX)<32&&card.scrollHeight<=card.clientHeight+1){
     if(selected&&items.has(selected)){items.get(selected).hidden=true;selected=null;changed();}
   }else if(start&&Math.abs(p.clientY-start.clientY)<30&&Math.abs(p.clientX-start.clientX)>45){
     if(p.clientX-start.clientX>0)next(-1);else next(1);
   }start=null;});
   document.addEventListener("pointerdown",function(e){if(selected&&!card.contains(e.target))close();},true);
   document.addEventListener("keydown",function(e){if(selected&&e.key==="Escape"){e.stopPropagation();close();bell.focus();}},true);
   window.addEventListener("resize",N.layout);
 }
 N.layout=function(){
   var i=RW.Island;
   if(!visible&&!items.size)return;
   var show=i&&i.available()&&RW.App.stage&&N.present()&&!RW.Display.asleep;
   if(!show){
     if(bell){bell.hidden=card.hidden=true;card.querySelector("article").textContent="";card.querySelector("h2").textContent="";}
     if(i&&i.el){i.el.style.marginLeft="";i.el.style.visibility="";}
     visible=false;selected=null;return;
   }
   visible=true;if(!bell)mount();
   if(!items.has(selected))selected=null;
   var w=i.open?i.el.offsetWidth:0,wrap=w+44>RW.App.stage.clientWidth;
   if(i.el){i.el.style.marginLeft=w&&!wrap?"-18.5px":"";i.el.style.visibility=selected?"hidden":"";}
   bell.style.left="calc(50% + "+(w&&!wrap?w/2-18.5:-22)+"px)";
   bell.style.marginTop=wrap?i.el.offsetHeight+"px":"0px";
   bell.hidden=!!selected;card.hidden=!selected;
   if(!dirty)return;
   dirty=false;
   var keys=ids();
   if(selected){
     var item=items.get(selected);item.read=true;detail(item);
     card.querySelector("footer").hidden=keys.length<2;
     card.querySelector("footer span").textContent=(keys.indexOf(selected)+1)+" / "+keys.length;
   }else{card.querySelector("article").textContent="";card.querySelector("h2").textContent="";}
   bell.classList.toggle("unread",keys.some(function(k){return !items.get(k).read;}));
   bell.setAttribute("aria-label",RW.tr("Notifications")+" ("+keys.length+")");
 };
 function changed(){dirty=true;if(RW.Island&&RW.App.stage)RW.Island.refresh();else N.layout();}
 N.reset=function(){items.clear();selected=null;dirty=true;N.layout();};
 N.batch=function(kind,list){
   if(RW.Access.restricted())return N.reset();
   if(kind==="current")items.forEach(function(_,k){if(k[0]==="p"&&!Object.prototype.hasOwnProperty.call(list,k.slice(1)))items.delete(k);});
   Object.keys(list).forEach(function(id){var n=list[id]||{};if(kind==="removed")items.delete("p"+id);else put("p"+id,n.title,n.message,n.image);});changed();
 };
 N.event=function(n){if(!permitted())return;put("e"+(++seq),n.title,n.full||n.body,n.image);items.delete("e"+(seq-20));changed();};
 function state(id){
   var s=H.states[id],a=s&&s.attributes||{},title=a.friendly_name||id;
   if(id.startsWith("update.")){
     if(s&&s.state==="on"&&!a.in_progress)put("u"+id,title,(a.installed_version||"—")+" → "+(a.latest_version||RW.tr("Update"))+"\n"+(a.release_summary||""),a.entity_picture,"Update available");
     else items.delete("u"+id);
   }
   if(s&&(a.restart_required===true||a.reboot_required===true||/^(restart_required|reboot_required|pending_restart|pending_reboot)$/.test(s.state)||(/(?:restart|reboot)_(?:required|needed|pending)|pending_(?:restart|reboot)/.test(id)&&s.state==="on")))
     put("r"+id,title,RW.tr("Restart required"),null,"Home Assistant");
   else items.delete("r"+id);
 }
 H.on(function(w){
   if(RW.Access.restricted())return N.reset();
   if(w==="all"&&H.connected){
     items.forEach(function(_,k){if(/^[ur]/.test(k)&&!H.states[k.slice(1)])items.delete(k);});
     Object.keys(H.states).forEach(state);
   }else if(w&&w.id){
     var s=H.states[w.id],a=s&&s.attributes||{};
     if(!/^update\.|restart|reboot/.test(w.id)&&!items.has("r"+w.id)&&!a.restart_required&&!a.reboot_required&&!/restart|reboot/.test(s&&s.state))return;
     state(w.id);
   }else return;
   changed();
 });
})(window.RW);
