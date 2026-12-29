/* Shared profile: stored by the local HA app, never in browser storage. */
(function(){
  "use strict";
  var RW=window.RW, current={name:"Home display",photo:null,initialized:false}, listeners=[], tail=Promise.resolve(), pending=null;
  function request(method,path,data,nonce){
    return new Promise(function(resolve,reject){
      var x=new XMLHttpRequest();x.open(method,path,true);x.timeout=12000;
      if(method==="POST"){x.setRequestHeader("Content-Type","application/json");x.setRequestHeader("X-HomeView-Nonce",nonce);}
      x.onload=function(){var r;try{r=JSON.parse(x.responseText);}catch(e){reject(new Error("Home Assistant profile is unavailable."));return;}
        if(x.status>=200&&x.status<300)resolve(r);else reject(new Error(r.error||"Home Assistant profile is unavailable."));};
      x.onerror=x.ontimeout=function(){reject(new Error("Could not reach Home Assistant profile storage."));};
      x.send(data?JSON.stringify(data):null);
    });
  }
  function apply(p){
    if(!p||typeof p.name!=="string")throw new Error("Invalid profile response.");
    var n={name:p.name,photo:typeof p.photo==="string"&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.photo)?p.photo:null,initialized:!!p.initialized};
    var changed=JSON.stringify(current)!==JSON.stringify(n);current=n;
    if(changed)listeners.slice().forEach(function(fn){try{fn(n);}catch(e){console.warn(e);}});
    return n;
  }
  function write(patch){return request("GET","config.json").then(function(cfg){return request("POST","profile",patch,cfg.gateway_nonce);}).then(function(r){return apply(r.profile);});}
  function queue(fn){var task=tail.then(fn);tail=task.catch(function(){});return task;}
  RW.Profile={
    get:function(){return current;},
    subscribe:function(fn){listeners.push(fn);return function(){var i=listeners.indexOf(fn);if(i>=0)listeners.splice(i,1);};},
    refresh:function(){
      if(pending)return pending;
      pending=queue(function(){return request("GET","profile").then(function(r){
        var p=apply(r.profile),old=RW.load("displayProfile",null);
        if(!old)return p;
        if(p.initialized){RW.save("displayProfile",null);return p;}
        var name=typeof old.name==="string"&&old.name.trim()?old.name.trim().slice(0,40):"Home display";
        var patch={name:name,if_unset:true};if(typeof old.photo==="string"&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(old.photo))patch.photo=old.photo;
        return write(patch).then(function(saved){RW.save("displayProfile",null);return saved;});
      });});
      pending.then(function(){pending=null;},function(){pending=null;});return pending;
    },
    save:function(patch){return queue(function(){return write(patch);});},
    avatar:function(size){return current.photo?'<img class="hv-shared-avatar-img" alt="" src="'+RW.esc(current.photo)+'">':RW.icon("person.fill",RW.n(size));}
  };
})();
