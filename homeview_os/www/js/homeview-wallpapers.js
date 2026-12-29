/* Local wallpaper catalogue and per-face preferences. No network dependencies. */
(function () {
  "use strict";
  var RW=window.RW, W=RW.Wallpapers={}, groups=[
    {id:"gradient",title:"Gradients",names:["Glacier","Moss","Rose","Sand","Indigo","Amber","Orchid","Pearl"]},
    {id:"environment",title:"Architecture",names:["Copper","Violet","Lagoon","Dune"]},
    {id:"material",title:"Materials",names:["Silver","Graphite","Blush","Champagne"]},
    {id:"illustrative",title:"Illustrations",names:["Bloom","Sunburst","Ocean","Moonlight"]}
  ], records={};
  W.groups=groups; W.defaultValue="pack:gradient-1:auto";
  groups.forEach(function(g){g.items=g.names.map(function(n,i){var a={id:g.id+"-"+(i+1),name:n};records[a.id]=a;return a;});});
  W.compatible=function(id){return /^homeModular(?:Plus)?(?:~|$)/.test(String(id||""));};
  W.parse=function(v){var m=/^pack:([a-z]+-[0-9]+):(auto|light|dark)$/.exec(String(v));return m&&records[m[1]]?{id:m[1],tone:m[2]}:null;};
  W.photoName=function(v){var m=/^photo:(photo-[a-f0-9]{32}\.jpg)$/.exec(String(v));return m?m[1]:null;};
  W.valid=function(v){return !!(W.parse(v)||W.photoName(v)||v===0||v===1||v===2);};
  W.normalize=function(v){return W.valid(v)?v:W.defaultValue;};
  W.global=function(){return W.normalize(RW.load("wallpaper",null));};
  W.valueFor=function(id){
    if(W.compatible(id)){
      var own=RW.load("wallpaperFace."+id,null),legacy=RW.load("wallpaper@"+id,null);
      if(own!==null)return W.normalize(own);
      if(id.indexOf("~")>=0&&legacy!==null)return W.normalize(legacy);
    }
    return W.global();
  };
  W.tone=function(v){var p=W.parse(v);return p&&p.tone!=="auto"?p.tone:RW.Appearance&&RW.Appearance.dark()?"dark":"light";};
  W.src=function(v,thumb){
    v=W.normalize(v);
    var p=W.parse(v),photo=W.photoName(v);
    if(p)return "img/wallpapers/"+(thumb?"thumb/":"")+p.id+"-"+W.tone(v)+".jpg";
    if(photo)return "photos/file/"+photo;
    return "img/wall"+v+(RW.portrait?"_p":"")+".jpg";
  };
  W.name=function(v){var p=W.parse(v);return p?records[p.id].name:W.photoName(v)?"Your photo":"Previous wallpaper";};
  W.faceIds=function(){return ((RW.App&&RW.App.faces)||[]).filter(W.compatible);};
  W.refresh=function(){
    var a=RW.App,p=RW.FacePrefs,previous=p&&p.inst;
    if(a){Object.keys(a.faceObjs||{}).forEach(function(id){var f=a.faceObjs[id];if(W.compatible(id)&&f.el){if(f.el.parentNode)f.build();else f.builtKey=null;}});if(a.pageUnder)(a.faces||[]).forEach(function(id,i){a.pageUnder(i);});}
    if(p)p.inst=previous;
    if(RW.HomeScreen&&RW.HomeScreen.refreshWallpaper)RW.HomeScreen.refreshWallpaper();
  };
  W.apply=function(v,id,all){
    if(!W.valid(v))return false;
    if(!all&&W.compatible(id))RW.save("wallpaperFace."+id,v);
    else {RW.save("wallpaper",v);W.faceIds().forEach(function(k){RW.save("wallpaperFace."+k,null);RW.save("wallpaper@"+k,null);});}
    W.refresh();return true;
  };
  W.useShared=function(id){if(!W.compatible(id))return;RW.save("wallpaperFace."+id,null);RW.save("wallpaper@"+id,null);W.refresh();};
  W.removePhoto=function(name){var v="photo:"+name;if(!W.photoName(v))return;
    if(RW.load("wallpaper",null)===v)RW.save("wallpaper",W.defaultValue);
    W.faceIds().forEach(function(id){["wallpaperFace.","wallpaper@"].forEach(function(k){if(RW.load(k+id,null)===v)RW.save(k+id,null);});});
    W.refresh();
  };
  var tone;
  W.refreshTone=function(){var next=RW.Appearance&&RW.Appearance.dark()?"dark":"light";if(tone&&tone!==next)W.refresh();tone=next;};
  W.open=function(id){W.pending={target:W.compatible(id)?id:null};if(RW.Settings&&RW.Settings.open)RW.Settings.open("wallpaper",null);};
})();
