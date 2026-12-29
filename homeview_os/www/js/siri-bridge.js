/* HomeMode adapter for Luke Vink's unmodified Voice Satellite companion. */
(function(RW){
  "use strict";
  RW.siriSession=function(){
    var host=document.getElementById("voice-satellite-ui");
    var bar=host.querySelector(".vs-rainbow-bar"), closed=false, phase="";
    function set(mode){
      if(closed)return;
      var next=mode==="thinking"?"processing":mode==="listening"?"listening reactive":mode==="speaking"?"speaking":"";
      if(phase===mode)return;
      phase=mode;
      bar.style.setProperty("--vs-audio-level","0");
      bar.className="vs-rainbow-bar visible"+(next?" "+next:"");
    }
    function sample(pcm){
      if(closed||phase!=="listening"||!pcm.length)return;
      var sum=0;
      for(var i=0;i<pcm.length;i+=4)sum+=pcm[i]*pcm[i];
      var level=Math.max(0,Math.min(1,(Math.sqrt(sum/Math.ceil(pcm.length/4))-.006)*9));
      bar.style.setProperty("--vs-audio-level",String(level));
    }
    function size(width){
      if(!closed)host.style.setProperty("--siri-island-width",width+"px");
    }
    function stop(){
      if(closed)return;
      closed=true;
      bar.style.setProperty("--vs-audio-level","0");
      bar.className="vs-rainbow-bar";
    }
    return {set:set,sample:sample,size:size,stop:stop};
  };
})(window.RW);
