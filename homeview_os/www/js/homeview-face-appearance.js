/* Face-local appearance, separate from automatic face rotation. */
(function(RW){
  "use strict";
  function key(id){return "faceAppearance."+id;}
  function get(id){var v=RW.load(key(id),"auto");return ["auto","dark","light"].indexOf(v)>=0?v:"auto";}
  function set(id,v){if(["auto","dark","light"].indexOf(v)>=0)RW.save(key(id),v);}
  function dark(id){var v=get(id);return v==="dark"||(v==="auto"&&RW.Appearance&&RW.Appearance.dark());}
  RW.FaceAppearance={get:get,set:set,dark:dark,label:function(id){return RW.tr({auto:"Automatic",dark:"Dark",light:"Light"}[get(id)]);}};
  var previous=RW.Appearance.apply;
  RW.Appearance.apply=function(){previous();var a=RW.App;if(!a)return;Object.keys(a.faceObjs||{}).forEach(function(id){var f=a.faceObjs[id];if(f.builtKey&&!a.galleryOpen&&get(id)==="auto"&&(f.kind==="fade"||f.kind==="flow"||f.kind==="analog"||f.kind==="calendar"||f.kind==="clock"||f.kind==="modular"))f.build();});};
})(window.RW);
