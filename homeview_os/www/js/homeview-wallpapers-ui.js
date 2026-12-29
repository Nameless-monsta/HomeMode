/* One settings page, also opened from the launcher edit bubble or face editor. */
(function(){
  "use strict";
  var RW=window.RW,W=RW.Wallpapers,esc=RW.esc;
  function button(label,attr,selected,cls){return '<button type="button" class="'+(cls||"hv-wp-chip")+(selected?" selected":"")+'" '+attr+(selected===null?"":' aria-pressed="'+!!selected+'"')+'>'+esc(label)+'</button>';}
  function faceLabel(id){var k=id.split("~")[0],list=W.faceIds().filter(function(x){return x.split("~")[0]===k;});return (k==="homeModularPlus"?"Home Modular Plus":"Home Modular")+(list.length>1?" "+(list.indexOf(id)+1):"");}
  function init(st){
    var p=st.ext.wallpaper;
    if(W.pending||!p.ready){var target=W.pending?W.pending.target:null;W.pending=null;p.ready=true;p.target=target;p.value=W.valueFor(target);p.expanded={};p.status="";p.requested=false;}
    return p;
  }
  function tile(v,p,name,src){
    var a=W.parse(v),b=W.parse(p.value),on=a&&b?a.id===b.id:v===p.value;
    return '<button type="button" class="hv-wp-thumb'+(on?' selected':'')+'" data-wp-pick="'+esc(String(v))+'" aria-pressed="'+!!on+'"><span class="hv-wp-image"><img loading="lazy" src="'+esc(src||W.src(v,true))+'" alt="">'+(on?'<span class="hv-wp-check" aria-hidden="true">✓</span>':'')+'</span><span>'+esc(name)+'</span></button>';
  }
  function build(st){
    var p=init(st),v=p.value,sel=W.parse(v),mode=sel?sel.tone:"auto",target=p.target;
    if(!p.requested&&RW.Photos){p.requested=true;RW.Photos.list().then(function(){if(st.page==="wallpaper"&&st.redraw)st.redraw();},function(){});}
    var out='<div class="hv-wp"><div class="hv-wp-hero"><div class="hv-wp-preview"><img src="'+esc(W.src(v))+'" alt="'+esc(W.name(v))+' wallpaper preview"></div><div class="hv-wp-options"><h2>'+esc(W.name(v))+'</h2><span class="hv-wp-muted">'+(v===W.valueFor(target)?"Current selection":"Preview")+RW.tr('</span><div class="hv-wp-label">Appearance</div><div class="hv-wp-chips">')+["auto","light","dark"].map(function(t){return button(t==="auto"?RW.tr("Automatic"):t==="light"?RW.tr("Light"):RW.tr("Dark"),'data-wp-tone="'+t+'"'+(!sel?' disabled':''),mode===t);}).join("")+RW.tr('</div><div class="hv-wp-label">Apply to</div><div class="hv-wp-chips">')+button(RW.tr("All wallpaper faces"),'data-wp-target="shared"',!target)+W.faceIds().map(function(id){return button(faceLabel(id),'data-wp-target="'+esc(id)+'"',target===id);}).join("")+'</div><div class="hv-wp-actions">'+button(RW.tr("Apply wallpaper"),'data-wp-apply',null,"hv-wp-apply")+(target?button(RW.tr("Use shared"),'data-wp-shared',null):"")+'</div><span class="hv-wp-status" role="status">'+esc(p.status||"")+'</span></div></div>';
    W.groups.forEach(function(g){
      var expanded=!!p.expanded[g.id];
      out+='<section class="hv-wp-section"><div class="hv-wp-section-head"><h3>'+esc(g.title)+'</h3>'+button(expanded?RW.tr("Show less"):"Show all ("+g.items.length+")",'data-wp-show="'+g.id+'"',null,"hv-wp-more")+'</div><div class="hv-wp-strip'+(expanded?" expanded":"")+'">'+g.items.map(function(a){return tile("pack:"+a.id+":"+mode,p,a.name);}).join("")+'</div></section>';
    });
    var photos=RW.Photos&&RW.Photos.localPhotos?RW.Photos.localPhotos():[];
    out+=RW.tr('<section class="hv-wp-section"><div class="hv-wp-section-head"><h3>Your photos</h3></div><div class="hv-wp-strip"><button class="hv-wp-thumb hv-wp-add" type="button" data-wp-import><span class="hv-wp-image">＋</span><span>Add photo</span></button>')+photos.filter(function(ph){return W.photoName("photo:"+ph.name);}).map(function(ph){return tile("photo:"+ph.name,p,"Photo",ph.thumb||ph.url);}).join("")+'</div></section>';
    out+='<section class="hv-wp-section hv-wp-other">'+button(RW.tr("Face & widget settings"),'data-page="faces"',null,"hv-wp-chip")+'</section></div>';
    return out;
  }
  function click(e,st,redraw){
    var t=e.target.closest&&e.target.closest("button");if(!t)return false;
    var p=init(st),a=function(k){return t.getAttribute(k);},has=function(k){return t.hasAttribute(k);};
    if(has("data-wp-pick")){var v=a("data-wp-pick");if(W.valid(v)){p.value=v;p.status="";}return true;}
    if(has("data-wp-tone")){var x=W.parse(p.value),tone=a("data-wp-tone");if(x&&["auto","light","dark"].indexOf(tone)>=0)p.value="pack:"+x.id+":"+tone;p.status="";return true;}
    if(has("data-wp-target")){var id=a("data-wp-target");p.target=W.compatible(id)?id:null;p.status="";return true;}
    if(has("data-wp-apply")){p.status=W.apply(p.value,p.target,!p.target)?"Wallpaper applied.":"Unable to apply wallpaper.";return true;}
    if(has("data-wp-shared")){W.useShared(p.target);p.value=W.global();p.status="Shared wallpaper restored.";return true;}
    if(has("data-wp-show")){var g=a("data-wp-show");p.expanded[g]=!p.expanded[g];return true;}
    if(has("data-wp-import")){
      if(!RW.Photos||!RW.Photos.canUpload||!RW.Photos.canUpload()){RW.Settings.open("photos");return true;}
      p.status="";RW.Photos.pick().then(function(r){p.status=r.error||((r.added||0)+" photo(s) added.");if(st.page==="wallpaper")redraw();},function(){p.status="Unable to import photos.";redraw();});return true;
    }return false;
  }
  RW.registerSettingsPage({id:"wallpaper",title:RW.tr("Wallpaper"),symbol:"photo.on.rectangle",tint:"#397c9b",after:"appearance",keywords:"background pictures images photos clock faces theme gradient",build:build,onClick:click});
})();
