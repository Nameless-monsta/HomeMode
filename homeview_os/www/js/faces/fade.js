/* HomeMode Fade: relief marks stay fixed while a second-synchronised light
   travels around the dial. The live loop writes only transforms and opacity. */
(function(RW){
  "use strict";
  var P=RW.FacePrefs, reliefSequence=0, modes={narrow:60,sweep:90,wide:120,full:180};
  var choices={fadeDial:[["numbers","Numerals"],["ticks","Hour markers"]],fadeStyle:[["narrow","Narrow sweep"],["sweep","Half sweep"],["wide","Wide sweep"],["full","Full dial"]]};
  function selected(key){var v=P.get(key,key==="fadeStyle"?"sweep":"numbers");return choices[key].some(function(c){return c[0]===v;})?v:key==="fadeStyle"?"sweep":"numbers";}
  function opacity(degrees,second,style){
    if(style==="full")return 1;
    var d=Math.abs(((degrees-second+540)%360+360)%360-180), span=modes[style]||90;
    var x=Math.min(1,d/span);
    // A broad shoulder and a faint, still-visible edge at +/-90 degrees.
    var edge=d<=span?.075:.012+.063*Math.max(0,1-(d-span)/25);
    return Math.min(1,edge+Math.pow(Math.max(0,Math.cos(x*Math.PI/2)),.65)*.925);
  }
  var themes=[["Mist","#a8b9b7","#344849","#cbea9d"],["Petal","#d3b4bc","#6b3544","#f8d59d"],["Dune","#d2c3a8","#584b37","#a7f1dc"],["Glacier","#94b8d0","#24475c","#f1e0a4"],["Lilac","#b5afd2","#40365e","#bcefdc"],["Graphite","#818e97","#24303a","#f0ba83"],["Pearl","#e2e0d9","#3b4146","#d2ae57"],["Sage","#a9bfa0","#344f42","#e8cb78"],["Clay","#c58d76","#582e27","#f5d9ad"],["Ink","#9c9ea8","#24232f","#9de3ed"],["Ocean","#80a5aa","#1e434b","#e5bca0"],["Amethyst","#c0a3cb","#553752","#d4edbc"]];
  var solidStart=themes.length;
  [["Snow","#f1f2f3","#43484e","#858b92"],["Silver","#c6c9ce","#41464d","#82868b"],["Stone","#999da2","#303339","#686c73"],["Charcoal","#676b72","#e1e3e7","#a5a8ae"],["Midnight","#3b414b","#dce0e8","#a8adb6"],["Cerulean","#8abce6","#24496a","#6084aa"],["Indigo","#777ab5","#302f60","#a3a5cd"],["Orchid","#bc9bcf","#5f3b75","#9f7cb8"],["Rose","#db9baa","#773a4c","#b67080"],["Coral","#e2a58b","#763d29","#bd7f68"],["Amber","#e5c16e","#684b19","#b08a3e"],["Olive","#abb581","#465329","#77854b"],["Mint","#9ecdbd","#315c4c","#6f9e8d"],["Jade","#77b6a0","#225c4d","#579585"]].forEach(function(t){themes.push(t);});
  [["Ember","#d77545","#6e2e20","#e4b07c"],["Apricot","#edbc94","#75412d","#ca8d6d"],["Sea glass","#8ac4b3","#2b6053","#70a58d"],["Mulberry","#bd8fa9","#5d304c","#e0b6ca"],["Butter","#ead791","#6e582e","#bda160"],["Fog blue","#b8cbdb","#3c566b","#91a9bc"]].forEach(function(t){themes.push(t);});
  function validColor(v,d){return /^#[0-9a-f]{6}$/i.test(v||"")?v:d;}
  function rgb(h){return [1,3,5].map(function(i){return parseInt(h.slice(i,i+2),16);});}
  function mix(a,b,k){return a.map(function(v,i){return Math.round(v*(1-k)+b[i]*k);});}
  function css(a){return "rgb("+a.join(",")+")";}
  function read(){
    var n=+P.get("fadePalette",0), t=themes[n]||themes[0], raw=P.get("fadeCustom",{})||{}, dark=RW.FaceAppearance.dark(P.inst);
    var base=rgb(validColor(raw.background,t[1])), hand=rgb(validColor(raw.hands,t[2])), sec=rgb(validColor(raw.seconds,t[3]));
    var savedIntensity=P.get("fadeIllumination",65),intensity=savedIntensity==null||!isFinite(+savedIntensity)?.65:Math.max(0,Math.min(100,+savedIntensity))/100;
    var solid=n>=solidStart,light=dark?mix(base,solid?[12,12,12]:[9,15,22],.76):mix(base,[255,255,255],.10);
    var ink=dark?mix(hand,[240,247,250],.70):hand;
    if(solid){var lum=light[0]*.2126+light[1]*.7152+light[2]*.0722;if(lum<95)ink=mix(base,[255,255,255],.72);else ink=mix(base,[0,0,0],.76);}
    return {style:selected("fadeStyle"),dial:selected("fadeDial"),base:css(light),hand:ink,seconds:sec,
      shade:css(mix(light,[0,0,0],.28+intensity*.24)),highlight:css(mix(light,[255,255,255],dark?.10+intensity*.22:.14+intensity*.23)),cavity:css(mix(light,[0,0,0],.035+intensity*.035)),color:css(light)};
  }
  function relief(o,angle,small){
    var s="",uid="hv-fade-groove-"+(++reliefSequence),depth=small?.48:.14,dx=depth*.80,dy=depth;
    for(var i=0;i<12;i++){
      var a=i*30,r=a*Math.PI/180,x=50+41*Math.sin(r),y=50-41*Math.cos(r),clip=uid+"-c"+i,mask=uid+"-m"+i;
      var body=o.dial==="ticks"?'<rect x="-.85" y="-4.1" width="1.7" height="8.2" rx=".85"/>':'<text x="0" y="0" dy=".34em" text-anchor="middle">'+(i||12)+'</text>';
      // Carve the relief inside a single silhouette. The dark leading groove,
      // muted floor and opposing reflected edge cannot spill outside the glyph.
      // Static vector masks avoid blur or a continuously animated filter.
      s+='<g class="hv-fade-mark" data-fade-angle="'+a+'" opacity="'+opacity(a,angle,o.style).toFixed(3)+'" transform="translate('+x.toFixed(3)+' '+y.toFixed(3)+')'+(' rotate('+((a>90&&a<270)?a-180:a===270?-90:a)+')')+'"><defs><clipPath id="'+clip+'">'+body+'</clipPath><mask id="'+mask+'" maskUnits="userSpaceOnUse" x="-16" y="-12" width="32" height="24" style="mask-type:luminance"><g fill="white">'+body+'</g><g fill="black" transform="translate('+(-dx)+' '+(-dy)+')">'+body+'</g></mask></defs><g clip-path="url(#'+clip+')"><g fill="'+o.shade+'">'+body+'</g><g fill="'+o.cavity+'" transform="translate('+dx+' '+dy+')">'+body+'</g><g fill="'+o.highlight+'" mask="url(#'+mask+')">'+body+'</g></g></g>';
    }
    return s;
  }
  // Static, palette-accurate thumbnails share the main face's marks, falloff and
  // hand paths. They never create an extra face or run an animation loop.
  function thumbnail(key,value){
    var o=read();
    if(key==="fadeDial"){o.dial=value;o.style="full";}
    if(key==="fadeStyle")o.style=value;
    var h=css(o.hand),sec=css(o.seconds),a=[304.75,57,180];
    return '<svg class="hv-fade-thumb" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><rect width="100" height="100" rx="15" fill="'+o.base+'"/>'+relief(o,a[2],true)+
      '<g transform="translate(50 50) scale(100)"><g fill="'+h+'"><g transform="rotate('+a[0]+')"><path d="'+RW.clockHandPath(.030,.25)+'"/></g><g transform="rotate('+a[1]+')"><path d="'+RW.clockHandPath(.024,.40)+'"/></g></g><g transform="rotate('+a[2]+')"><rect x="-.0019" y="-.48" width=".0038" height=".52" rx=".0019" fill="'+sec+'"/></g><circle r=".012" fill="'+h+'" stroke="'+sec+'" stroke-width=".0038"/></g></svg>';
  }
  // A fixed light direction offsets a soft, layered cast shadow beneath the
  // slender seconds hand. The angle is updated by the existing face clock.
  function secondShadow(){return '<svg class="hf-fade-second-shadow" viewBox="-0.5 -0.5 1 1" aria-hidden="true"><g transform="translate(.009 .014)"><g data-fade-second-shadow="1" fill="none" stroke-linecap="round" stroke="#10161a"><path d="M 0 .04 L 0 -.475" stroke-width=".018" opacity=".065"/><path d="M 0 .04 L 0 -.475" stroke-width=".010" opacity=".15"/><path d="M 0 .04 L 0 -.475" stroke-width=".0055" opacity=".20"/></g></g></svg>';}
  function build(f,el,W,H){
    var o=read(),d=Math.min(W,H),dial=RW.el("div","hv-fade-dial");
    el.style.background=o.base;RW.box(dial,(W-d)/2,(H-d)/2,d,d);
    el.appendChild(dial);
    dial.innerHTML='<svg class="hv-fade-relief" viewBox="0 0 100 100" aria-hidden="true">'+relief(o,180)+'</svg>'+secondShadow()+'<div class="xf-hand-layer">'+RW.analogHandsHTML(d,{hand:o.hand,second:o.seconds,hourW:.030,minW:.024,hourLen:.25,minLen:.40,secW:.0038},o.hand,true)+'</div>';
    var marks=dial.querySelectorAll("[data-fade-angle]"), hands=dial.querySelectorAll(".xf-hands g.hh,.xf-hands g.hm,.xf-hands g.hs"), raf=null,last=0,shadow=dial.querySelector("[data-fade-second-shadow]");
    function light(angle){if(shadow)shadow.setAttribute("transform","rotate("+angle.toFixed(3)+")");for(var j=0;j<marks.length;j++)marks[j].style.opacity=Math.min(1,opacity(+marks[j].getAttribute("data-fade-angle"),angle,o.style)).toFixed(3);}
    function draw(dt){var a=RW.previewHandAngles(dt);for(var j=0;j<hands.length;j++)hands[j].setAttribute("transform","rotate("+a[j].toFixed(3)+")");light(a[2]);}
    function frame(ts){if(!f.live||f.preview||f.thumb||!f.st.fade){raf=null;return;}if(!document.hidden&&ts-last>=(document.documentElement.classList.contains("reduce")?1000:32)){draw(new Date());last=ts;}raf=requestAnimationFrame(frame);}
    el._hvFadeAngle=light;
    f.st.fade={draw:draw,start:function(){if(raf===null&&!f.preview&&!f.thumb){draw(new Date());raf=requestAnimationFrame(frame);}},stop:function(){if(raf!==null)cancelAnimationFrame(raf);raf=null;}};
    draw(RW.faceTime(f));
  }
  RW.Fade={opacity:opacity,themes:themes,solidStart:solidStart,read:read,choices:choices,selected:selected,thumbnail:thumbnail};
  RW.FaceImpl.fade={build:build,live:function(f,on){if(f.st.fade){if(on)f.st.fade.start();else f.st.fade.stop();}},stop:function(f){if(f.st.fade)f.st.fade.stop();}};
})(window.RW);
