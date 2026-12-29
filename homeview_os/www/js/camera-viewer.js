(function(RW){
 "use strict";
 function ignore(){}
 function dispose(s){if(s)s.getTracks().forEach(function(t){t.stop();});}
 function peer(ha,id,video,ready,failed){
   var pc,sub,subs,closed=false,sid,local=[],remote=[],answer=false,audio,twoWay=false;
   var media=document.createElement(video?"video":"audio");
   media.muted=true;media.autoplay=true;media.playsInline=true;
   media.setAttribute("playsinline","");media.className="lc-live";
   function send(type,data){
     if(closed)return Promise.reject(Error("closed"));
     var msg=data||{};msg.type="camera/"+type;msg.entity_id=id;return ha.send(msg);
   }
   function fail(){if(!closed){close();failed();}}
   function close(){
     if(closed)return;
     closed=true;clearTimeout(deadline);
     if(sub!=null&&ha.subs===subs){delete subs[sub];ha.send({type:"unsubscribe_events",subscription:sub}).catch(ignore);}
     media.onplaying=media.onerror=null;media.srcObject=null;
     if(pc){pc.ontrack=pc.onicecandidate=pc.oniceconnectionstatechange=null;pc.close();}
     if(media.parentNode)media.parentNode.removeChild(media);
   }
   var deadline=setTimeout(fail,9000);
   function push(c){
     if(!sid){local.push(c);return;}
     send("webrtc/candidate",{session_id:sid,candidate:{candidate:c.candidate,sdpMid:c.sdpMid,sdpMLineIndex:c.sdpMLineIndex}}).catch(ignore);
   }
   function add(c){pc.addIceCandidate(c).catch(ignore);}
   function event(e){
     if(closed)return;
     if(e.type==="session"){sid=e.session_id;local.splice(0).forEach(push);}
     if(e.type==="candidate"){if(answer)add(e.candidate);else remote.push(e.candidate);}
     if(e.type==="error")fail();
     if(e.type==="answer")pc.setRemoteDescription({type:"answer",sdp:e.answer}).then(function(){
       if(closed)return;
       answer=true;remote.splice(0).forEach(add);check();
     }).catch(fail);
   }
   function check(){
     if(closed||!answer)return;
     var state=pc.iceConnectionState;
     if(/^(failed|closed|disconnected)$/.test(state))return fail();
     if(!/^(connected|completed)$/.test(state)||video&&(!media.videoWidth||media.paused))return;
     var dir=audio.currentDirection,listen=/^(recvonly|sendrecv)$/.test(dir)&&media.srcObject.getAudioTracks().some(function(t){return t.readyState==="live";});
     var tx=twoWay&&/^(sendonly|sendrecv)$/.test(dir)&&audio.sender.replaceTrack?audio.sender:null;
     if(!video&&!listen&&!tx)return fail();
     clearTimeout(deadline);media.style.opacity=1;ready(media,listen,tx);
   }
   send("capabilities").then(function(c){
     if(!c||!c.frontend_stream_types||!c.frontend_stream_types.some(function(t){return /^web_?rtc$/.test(t);}))throw Error("No WebRTC");
     twoWay=c.two_way_audio===true;return send("webrtc/get_client_config");
   }).then(function(config){
     if(closed)return;
     pc=new RTCPeerConnection(config&&config.configuration||{});
     media.srcObject=new MediaStream();media.onplaying=check;media.onerror=fail;
     pc.oniceconnectionstatechange=check;
     pc.onicecandidate=function(e){if(e.candidate&&e.candidate.candidate)push(e.candidate);};
     pc.ontrack=function(e){media.srcObject.addTrack(e.track);e.track.onended=fail;e.track.onunmute=check;media.play().catch(ignore);};
     if(config&&config.dataChannel)pc.createDataChannel(config.dataChannel);
     audio=pc.addTransceiver("audio",{direction:twoWay?"sendrecv":"recvonly"});
     if(video)pc.addTransceiver("video",{direction:"recvonly"});
     return pc.createOffer().then(function(o){if(!closed)return pc.setLocalDescription(o);}).then(function(){
       if(closed)return;
       sub=ha.nextId;subs=ha.subs;subs[sub]=event;
       return send("webrtc/offer",{offer:pc.localDescription.sdp});
     });
   }).catch(fail);
   return {media:media,close:close};
 }
 RW.cameraViewer=function(layer,pic,buttons,fake){
   var root=layer.el,cam=layer.cam,ha=RW.Home.ha,mic=buttons["mic.fill"],label=root.querySelector(".lc-title").lastElementChild;
   var m=Math.min(RW.W,RW.H),d=m*.15,cy=RW.H-m*.12,closed=false,active=false,primary,secondary,stream,sender,output,pressed=false,token=0,limit;
   var image,timer,poll,retryTimer,base="",noteTimer,menu,key="camera.audio."+cam.id;
   var mapped=RW.load(key,"")||"",canRTC=!!(window.RTCPeerConnection&&window.MediaStream&&ha&&ha.send&&ha.subs);
   var cams=RW.Home.cameras||[],target=cams.filter(function(c){return c.id===mapped;})[0];
   function button(name,cls){
     var b=document.createElement("button");b.type="button";b.className=cls;b.textContent=name;b.setAttribute("aria-label",name);root.appendChild(b);return b;
   }
   var sound=button("Listen","lc-btn glass lc-audio"),retry=button("Retry","lc-retry"),settings=button("Audio source","lc-source");
   var hint=RW.el("div","lc-hint");root.appendChild(hint);label.setAttribute("role","status");
   function status(text){base=text;if(!pressed)label.textContent=text;}
   function notify(text){clearTimeout(noteTimer);label.textContent=text;noteTimer=setTimeout(function(){if(!pressed)label.textContent=base;},3500);}
   function volume(){
     var muted=!output||output.muted;
     sound.innerHTML=RW.icon(muted?"speaker.slash.fill":"speaker.fill",RW.n(d*.34));
     sound.setAttribute("aria-label",muted?"Listen":"Mute");sound.setAttribute("aria-pressed",String(!muted));
   }
   function release(){
     token++;pressed=false;clearTimeout(limit);
     if(stream){dispose(stream);stream=null;if(sender)sender.replaceTrack(null).catch(ignore);}
     layer.talking=false;mic.classList.remove("on");mic.setAttribute("aria-pressed","false");label.textContent=base;
   }
   function controls(media,listen,tx){
     if(sender!==tx)release();
     output=media;sender=tx;
     var talk=!!(sender&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia&&window.isSecureContext!==false&&window.PointerEvent);
     mic.style.display=talk?"flex":"none";sound.style.display=listen?"flex":"none";
     RW.box(mic,RW.W/2-d/2+(listen?d*.61:0),cy-d/2,d,d);
     RW.box(sound,RW.W/2-d/2-(talk?d*.61:0),cy-d/2,d,d);
     hint.textContent=(mapped?"Audio · "+(target?target.name:"Unavailable")+(talk?" · ":""):"")+(talk?"Hold to talk":"");
     hint.style.bottom=RW.px(m*.21);volume();
   }
   function hold(e){
     if(!sender||pressed||!active||document.hidden||e.button>0||menu)return;
     e.preventDefault();clearTimeout(noteTimer);
     if(e.pointerId!=null){try{mic.setPointerCapture(e.pointerId);}catch(err){return;}}
     var current=++token,tx=sender;
     pressed=true;label.textContent="Opening microphone…";limit=setTimeout(release,30000);
     navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false}).then(function(s){
       if(current!==token||document.hidden){dispose(s);return;}
       var track=s.getAudioTracks()[0];stream=s;track.onended=function(){if(token===current)release();};
       return tx.replaceTrack(track).then(function(){
         if(current!==token)return;
         layer.talking=true;mic.classList.add("on");mic.setAttribute("aria-pressed","true");label.textContent="Talking · "+(target||cam).name;
       });
     }).catch(function(err){if(current===token){release();notify(err.name==="NotAllowedError"?"Microphone permission denied":"Microphone unavailable");}});
   }
   function lift(){if(pressed)release();}
   mic.style.touchAction="none";mic.onpointerdown=hold;mic.onlostpointercapture=lift;
   mic.oncontextmenu=function(e){e.preventDefault();};
   mic.onkeydown=function(e){if(!e.repeat&&(e.key===" "||e.key==="Enter"))hold(e);};
   mic.onkeyup=mic.onblur=lift;
   sound.onclick=function(){
     if(!output)return;
     var audio=output;audio.muted=!audio.muted;volume();
     if(!audio.muted)audio.play().catch(function(){if(audio===output){audio.muted=true;volume();notify("Audio unavailable");}});
   };
   function clearImage(){
     clearTimeout(timer);clearInterval(poll);
     if(image){image.onload=image.onerror=null;image.src="data:image/gif;base64,R0lGODlhAQABAAAAACw=";if(image.parentNode)pic.removeChild(image);image=null;}
   }
   function pictures(live){
     clearImage();if(!active)return;
     var im=image=new Image(),ok=false;
     im.className="lc-live";pic.appendChild(im);
     function failed(){
       if(image!==im)return;
       if(live){status("Loading snapshot…");return pictures(false);}
       clearImage();status("Offline");retry.style.display="block";retryTimer=setTimeout(start,15000);
     }
     function loaded(){
       if(image!==im||!im.naturalWidth||ok)return;
       ok=true;clearTimeout(timer);clearInterval(poll);im.style.opacity=1;
       if(RW.classic){var scale=Math.max(RW.W/im.naturalWidth,RW.H/im.naturalHeight);RW.box(im,(RW.W-im.naturalWidth*scale)/2,(RW.H-im.naturalHeight*scale)/2,im.naturalWidth*scale,im.naturalHeight*scale);}
       status(live?"Live · MJPEG":"Snapshot · 5s");
       if(!live)timer=setTimeout(function(){ok=false;load();},5000);
     }
     function load(){
       timer=setTimeout(failed,8000);
       im.src="ha/api/camera_proxy"+(live?"_stream":"")+"/"+encodeURIComponent(cam.id)+"?t="+Date.now()+(live?"&multipart=1":"");
     }
     im.onerror=failed;im.onload=loaded;if(live)poll=setInterval(loaded,250);load();
   }
   function stop(){
     active=false;clearTimeout(retryTimer);clearTimeout(noteTimer);release();controls(null,false,null);
     if(primary)primary.close();if(secondary)secondary.close();primary=secondary=null;clearImage();
   }
   function start(){
     stop();if(closed||document.hidden)return;
     retry.style.display="none";active=true;
     if(fake){status("Preview");return;}
     status("Connecting…");
     if(!canRTC)return pictures(true);
     if(mapped&&target){
       secondary=peer(ha,mapped,false,controls,function(){controls(null,false,null);hint.textContent="Mapped audio unavailable";});
       pic.appendChild(secondary.media);
     }
     primary=peer(ha,cam.id,true,function(media,listen,tx){
       status("Live · WebRTC");if(!mapped)controls(media,listen,tx);
     },function(){if(!mapped)controls(null,false,null);pictures(true);});
     pic.appendChild(primary.media);
   }
   settings.style.display=!fake&&canRTC&&(cams.length>1||mapped)?"block":"none";
   settings.onclick=function(){
     release();if(menu){root.removeChild(menu);menu=null;return;}
     menu=RW.el("div","lc-menu rw-scroll");root.appendChild(menu);
     var heading=document.createElement("strong");heading.textContent="Listen and talk through";menu.appendChild(heading);
     cams.forEach(function(c){
       var b=document.createElement("button"),value=c.id===cam.id?"":c.id;
       b.textContent=(value===mapped?"✓ ":"")+c.name+(value?"":" · This camera");
       b.onclick=function(){mapped=value;target=value?c:null;RW.save(key,value);settings.onclick();start();};
       menu.appendChild(b);
     });
   };
   retry.onclick=start;
   function visibility(){if(document.hidden)stop();else if(!active)start();}
   var events={pointerup:lift,pointercancel:lift,blur:lift,pagehide:stop,pageshow:visibility};
   Object.keys(events).forEach(function(k){window.addEventListener(k,events[k],true);});
   document.addEventListener("visibilitychange",visibility);
   return (start(),{close:function(){
     closed=true;stop();Object.keys(events).forEach(function(k){window.removeEventListener(k,events[k],true);});
     document.removeEventListener("visibilitychange",visibility);
   }});
 };
})(window.RW);
