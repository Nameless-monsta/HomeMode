/* HomeMode: appearance preference, per browser/display. */
(function () {
  "use strict";
  var RW = window.RW, mq = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)");
  var pref = "system";
  try { pref = localStorage.getItem("homeview.appearance") || "system"; } catch (e) {}
  if (["light", "dark", "system"].indexOf(pref) < 0) pref = "system";
  var palette = [
    {id:"ocean",name:"Ocean",light:"#0064c9",dark:"#79baff"},
    {id:"teal",name:"Teal",light:"#087c79",dark:"#63d7cb"},
    {id:"iris",name:"Iris",light:"#6451b5",dark:"#c2b2ff"},
    {id:"rose",name:"Rose",light:"#bc396a",dark:"#ff99bd"},
    {id:"amber",name:"Amber",light:"#a75b12",dark:"#ffc480"},
    {id:"slate",name:"Slate",light:"#526779",dark:"#a9c6df"}
  ];
  var accent = "ocean";
  try { accent = localStorage.getItem("homeview.accent") || "ocean"; } catch (e) {}
  function findAccent(id){return palette.filter(function(c){return c.id===id;})[0];}
  if(!findAccent(accent))accent="ocean";
  var A = RW.Appearance = {
    colors: palette,
    accent:function(){return accent;},
    setAccent:function(id){if(!findAccent(id))return;accent=id;try{localStorage.setItem("homeview.accent",id);}catch(e){}A.apply();},
    get: function () { return pref; },
    dark: function () { return pref === "dark" || (pref === "system" && !!(mq && mq.matches)); },
    label: function () { return pref.charAt(0).toUpperCase() + pref.slice(1); },
    apply: function () {
      var dark = A.dark(), c=findAccent(accent);
      if(document.documentElement.style && document.documentElement.style.setProperty) document.documentElement.style.setProperty("--hv-accent",dark?c.dark:c.light);
      RW.toggleClass(document.documentElement, "hv-dark", dark);
      document.documentElement.setAttribute("data-appearance", dark ? "dark" : "light");
      var marks = document.querySelectorAll(".rw-wordmark");
      for (var i = 0; i < marks.length; i++) {
        marks[i].src = "img/brand/wordmark-" + (dark ? "white" : "slate") + ".png?v=100";
      }
      var l = RW.Settings && RW.Settings.layer && RW.Settings.layer();
      if (l && l.refresh) l.refresh();
    },
    set: function (v) {
      if (["light", "dark", "system"].indexOf(v) < 0) return;
      pref = v;
      try { localStorage.setItem("homeview.appearance", v); } catch (e) {}
      A.apply();
    }
  };
  A.apply();
  if (mq) {
    if (mq.addEventListener) mq.addEventListener("change", function () { if (pref === "system") A.apply(); });
    else if (mq.addListener) mq.addListener(function () { if (pref === "system") A.apply(); });
  }
})();

/* Independent launcher and accessory-tile material. Face palettes, HA state and wallpaper are untouched. */
(function(){
  "use strict";
  var RW=window.RW,root=document.documentElement;
  var modes=["default","dark","clear","tinted"],tones=["light","dark","auto"];
  function bounded(v,lo,hi,fallback){v=Number(v);return isFinite(v)?Math.max(lo,Math.min(hi,v)):fallback;}
  function normalize(p){p=p||{};return {mode:modes.indexOf(p.mode)>=0?p.mode:"default",hue:bounded(p.hue,0,360,188),strength:bounded(p.strength,0,100,65),schedule:p.schedule==="auto"?"auto":"always",tone:tones.indexOf(p.tone)>=0?p.tone:"auto"};}
  function get(){return normalize(RW.load("surfaceAppearance",null));}
  function apply(p){
    p=normalize(p||get());var dark=p.tone==="dark"||(p.tone==="auto"&&RW.Appearance.dark()), sat=p.strength*.75;
    var active=p.schedule==="auto"&&!RW.Appearance.dark()?"default":p.mode;
    root.setAttribute("data-hv-surface",active);root.setAttribute("data-hv-surface-tone",dark?"dark":"light");
    if(root.style&&root.style.setProperty){
      root.style.setProperty("--hv-tile-hue",p.hue+"deg");root.style.setProperty("--hv-surface-active","hsl("+p.hue+","+sat+"%,"+(dark?68:87)+"%)");
      root.style.setProperty("--hv-surface-idle","hsl("+p.hue+","+(sat*.64)+"%,"+(dark?17:29)+"%)");
      root.style.setProperty("--hv-surface-filter","grayscale(1) sepia("+(p.strength/100)+") saturate("+(1+p.strength/30)+") hue-rotate("+(p.hue-45)+"deg)");
    }
    return p;
  }
  function set(patch){var p=get();Object.keys(patch).forEach(function(k){p[k]=patch[k];});p=normalize(p);RW.save("surfaceAppearance",p);return apply(p);}
  function html(){
    var p=get();
    return '<div class="hv-surface-panel"><div class="hv-surface-samples">'+modes.map(function(m){
      return '<button type="button" data-surface-mode="'+m+'" aria-pressed="'+(m===p.mode)+'"><span class="hv-surface-sample '+m+'"><span class="hv-sample-weather">'+RW.icon("cloud.sun.fill",34)+'</span></span>'+RW.esc(RW.tr(m.charAt(0).toUpperCase()+m.slice(1)))+'</button>';
    }).join("")+'</div><div class="hm-schedule">'+["always","auto"].map(function(k){return '<button type="button" data-schedule="'+k+'" aria-pressed="'+(p.schedule===k)+'">'+RW.esc(RW.tr(k==="auto"?"Auto":"Always"))+'</button>';}).join("")+'</div><div class="hv-surface-tint"'+(p.mode==="tinted"?"":" hidden")+RW.tr('><label>Hue <output data-hue-value>')+p.hue+RW.tr('°</output><input aria-label="Hue" type="range" min="0" max="360" value="')+p.hue+RW.tr('" data-surface-range="hue"></label><label>Intensity <output data-strength-value>')+p.strength+RW.tr('%</output><input aria-label="Tint intensity" type="range" min="0" max="100" value="')+p.strength+'" data-surface-range="strength"></label><div class="hv-surface-tones">'+tones.map(function(t){return '<button type="button" data-surface-tone="'+t+'" aria-pressed="'+(t===p.tone)+'">'+t.charAt(0).toUpperCase()+t.slice(1)+'</button>';}).join("")+'</div></div></div>';
  }
  function handle(e,container){var t=e.target,c=function(sel){return t.closest&&t.closest(sel);},m=c("[data-surface-mode]"),tone=c("[data-surface-tone]"),range=c("[data-surface-range]"),p;
    var schedule=c("[data-schedule]");
    if(e.type==="click"&&schedule){
      p=set({schedule:schedule.getAttribute("data-schedule")});
      Array.prototype.forEach.call(container.querySelectorAll("[data-schedule]"),function(b){b.setAttribute("aria-pressed",b.getAttribute("data-schedule")===p.schedule);});
      e.stopPropagation();return true;
    }
    if(e.type==="click"&&(m||tone)){p=set(m?{mode:m.getAttribute("data-surface-mode")}:{tone:tone.getAttribute("data-surface-tone")});Array.prototype.forEach.call(container.querySelectorAll("[data-surface-mode],[data-surface-tone]"),function(b){b.setAttribute("aria-pressed",b.getAttribute("data-surface-mode")===p.mode||b.getAttribute("data-surface-tone")===p.tone);});var area=container.querySelector(".hv-surface-tint");if(area)area.hidden=p.mode!=="tinted";e.stopPropagation();return true;}
    if(range&&(e.type==="input"||e.type==="change")){var id=range.getAttribute("data-surface-range"),patch={};patch[id]=+range.value;p=set(patch);var out=container.querySelector(id==="hue"?"[data-hue-value]":"[data-strength-value]");if(out)out.textContent=p[id]+(id==="hue"?"°":"%");return true;}
    return false;
  }
  RW.SurfaceStyle={get:get,set:set,apply:apply,html:html,handle:handle,normalize:normalize};apply();
  var original=RW.Appearance.apply;RW.Appearance.apply=function(){original();apply();if(RW.Wallpapers)RW.Wallpapers.refreshTone();};if(RW.Wallpapers)RW.Wallpapers.refreshTone();
})();
