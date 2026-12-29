/* HomeMode TV. Original browser-native provider catalog and personal media adapters.
   No third-party streams, metadata services, accounts, or bundled channel lists. */
(function () {
  "use strict";
  var RW = window.RW, T = RW.TV = {};
  var catalog = [
    ["apple","Apple TV","https://tv.apple.com/","#4b4c50","global"],
    ["youtube","YouTube","https://www.youtube.com/","#d7272e","global"],
    ["netflix","Netflix","https://www.netflix.com/","#b20d23","global"],
    ["prime","Prime Video","https://www.primevideo.com/","#17669d","global"],
    ["disney","Disney+","https://www.disneyplus.com/","#25358b","global"],
    ["plex","Plex","https://app.plex.tv/","#88651e","global"],
    ["shahid","Shahid","https://shahid.mbc.net/","#17655c","mena"],
    ["osn","OSN+","https://www.osnplus.com/","#6446a0","mena"],
    ["starz","STARZPLAY","https://starzplay.com/","#5b3f85","mena"],
    ["tod","TOD","https://www.tod.tv/","#343c6e","mena"],
    ["ad","ADtv","https://adtv.ae/","#3f5c84","mena"],
    ["awaan","Awaan","https://www.awaan.ae/","#237787","mena"],
    ["bbc","BBC iPlayer","https://www.bbc.co.uk/iplayer","#b12671","uk"],
    ["itv","ITVX","https://www.itv.com/","#33666a","uk"],
    ["channel4","Channel 4","https://www.channel4.com/","#3f5963","uk"],
    ["five","5","https://www.channel5.com/","#265c7b","uk"],
    ["now","NOW","https://www.nowtv.com/","#317c65","uk"],
    ["hulu","Hulu","https://www.hulu.com/","#216b4b","us"],
    ["peacock","Peacock","https://www.peacocktv.com/","#4a4967","us"],
    ["paramount","Paramount+","https://www.paramountplus.com/","#234eba","us,uk,ca,au"],
    ["hbo","HBO Max","https://www.max.com/","#514ca1","us,es,fr"],
    ["tubi","Tubi","https://tubitv.com/","#6f5279","us,ca,au,uk"],
    ["france","france.tv","https://www.france.tv/","#445d79","fr"],
    ["tf1","TF1+","https://www.tf1.fr/","#38599f","fr"],
    ["m6","M6+","https://www.m6.fr/","#8d548c","fr"],
    ["canal","CANAL+","https://www.canalplus.com/","#4c4c52","fr"],
    ["arte","ARTE","https://www.arte.tv/","#a95834","fr,de"],
    ["ard","ARD Mediathek","https://www.ardmediathek.de/","#31598e","de"],
    ["zdf","ZDF","https://www.zdf.de/","#a96130","de"],
    ["rtl","RTL+","https://plus.rtl.de/","#78546d","de"],
    ["joyn","Joyn","https://www.joyn.de/","#277d7c","de"],
    ["rtve","RTVE Play","https://www.rtve.es/play/","#b66834","es"],
    ["atres","Atresplayer","https://www.atresplayer.com/","#7952ad","es"],
    ["movistar","Movistar Plus+","https://www.movistarplus.es/","#1c719c","es"],
    ["hotstar","JioHotstar","https://www.hotstar.com/","#6848a5","in"],
    ["sony","Sony LIV","https://www.sonyliv.com/","#79506b","in"],
    ["zee","ZEE5","https://www.zee5.com/","#615984","in"],
    ["cbc","CBC Gem","https://gem.cbc.ca/","#ab3b4e","ca"],
    ["crave","Crave","https://www.crave.ca/","#286688","ca"],
    ["abc","ABC iview","https://iview.abc.net.au/","#45648d","au"],
    ["sbs","SBS On Demand","https://www.sbs.com.au/ondemand/","#397a74","au"],
    ["stan","Stan","https://www.stan.com.au/","#285eaa","au"]
  ].map(function (r) { return {id:r[0],name:r[1],url:r[2],color:r[3],regions:r[4].split(",")}; });
  T.regions = [["global","International"],["mena","Middle East & North Africa"],["uk","United Kingdom"],["us","United States"],["fr","France"],["de","Germany"],["es","Spain"],["in","India"],["ca","Canada"],["au","Australia"],["all","All regions"]];
  T.types = [["website","Website / custom provider"],["jellyfin","Jellyfin"],["emby","Emby"],["plex","Plex"],["playlist","M3U playlist"],["stream","Direct video or live stream"]];
  function trim(s) {return String(s == null ? "" : s).replace(/^\s+|\s+$/g,"");}
  /* Only explicit HTTP(S) URLs. Avoid userinfo, protocol-relative, script/data URLs and embedded controls. */
  T.url = function (s, base) {
    s=trim(s); if(!s || s.length>4096 || /[\x00-\x20\x7f\\]/.test(s) || (!base && !/^https?:\/\//i.test(s))) return null;
    try {
      if(typeof URL==="function"){var u=base?new URL(s,base):new URL(s);return /^https?:$/.test(u.protocol)&&u.hostname&&!u.username&&!u.password?u.href:null;}
      // Legacy kiosk browsers can still launch explicit web addresses and direct streams.
      if(!/^https?:\/\//i.test(s)||/^https?:\/\/[^/?#]*@/i.test(s))return null;
      var a=document.createElement("a");a.href=s;return /^https?:$/.test(a.protocol)&&a.hostname?a.href:null;
    } catch(e){return null;}
  };
  function automaticRegion() {
    var z=""; try {z=Intl.DateTimeFormat().resolvedOptions().timeZone||"";}catch(e){}
    if(/^(Asia\/(Dubai|Muscat|Riyadh|Qatar|Bahrain|Kuwait|Amman|Beirut|Damascus|Baghdad|Jerusalem)|Africa\/(Cairo|Casablanca|Tunis|Algiers))$/.test(z))return "mena";
    var l=(navigator.language||"").split("-").pop().toLowerCase();
    return {gb:"uk",us:"us",fr:"fr",de:"de",es:"es",in:"in",ca:"ca",au:"au",ae:"mena",sa:"mena"}[l]||"global";
  }
  function regionOK(r){return T.regions.some(function(x){return x[0]===r;});}
  T.prefs = function () {
    var p=RW.load("tv.prefs",{})||{};
    return {region:regionOK(p.region)?p.region:automaticRegion(),hidden:Array.isArray(p.hidden)?p.hidden:[],favorites:Array.isArray(p.favorites)?p.favorites:[],order:Array.isArray(p.order)?p.order:[],output:typeof p.output==="string"?p.output:"",watchlist:Array.isArray(p.watchlist)?p.watchlist.filter(function(w){return w&&w.id&&w.title;}):[],sources:Array.isArray(p.sources)?p.sources.filter(function(s){return s&&s.id&&s.name&&T.types.some(function(t){return t[0]===s.type;})&&T.url(s.url);}):[]};
  };
  T.save=function(p){RW.save("tv.prefs",p);};
  T.providers=function(p,all){return catalog.filter(function(a){return (p.region==="all"||a.regions.indexOf("global")>=0||a.regions.indexOf(p.region)>=0)&&(all||p.hidden.indexOf(a.id)<0);}).sort(function(a,b){var order=p.order||[],ai=order.indexOf(a.id),bi=order.indexOf(b.id);if(ai>=0||bi>=0)return (ai<0?999:ai)-(bi<0?999:bi);var f=p.favorites;return (f.indexOf(b.id)>=0?1:0)-(f.indexOf(a.id)>=0?1:0);});};
  T.catalog=catalog;
  T.switchFlag=function(p,key,id){var list=p[key],i=list.indexOf(id);if(i>=0)list.splice(i,1);else list.push(id);T.save(p);};
  T.source=function(name,type,url,id) {
    name=trim(name).slice(0,80);url=T.url(url);if(!name||!url||!T.types.some(function(t){return t[0]===type;}))return null;
    if(/^(jellyfin|emby|plex)$/.test(type)){if(/[?#]/.test(url))return null;url=url.replace(/\/+$/,"");if(type==="plex")url=url.replace(/\/web(?:\/index\.html)?$/i,"");}
    return {id:id||RW.uuid(),name:name,type:type,url:url};
  };
  /* A playlist can reference only user-supplied URLs. HLS manifests are a single video, not channel lists. */
  T.parsePlaylist=function(body,base){
    if(typeof body!=="string"||body.length>4000000)throw Error("Playlist is too large.");
    if(/#EXT-X-(?:STREAM-INF|TARGETDURATION|MEDIA-SEQUENCE|PLAYLIST-TYPE)/i.test(body)){var stream=T.url(base);if(!stream)throw Error("Use the HLS manifest URL.");return [{title:"Live stream",group:"Live TV",url:stream}];}
    var rows=[],meta=null;
    body.replace(/^\uFEFF/,"").split(/\r?\n/).forEach(function(line){
      line=trim(line);if(!line)return;
      if(/^#EXTINF:/i.test(line)){
        var q=false,i;for(i=8;i<line.length;i++){if(line.charAt(i)==='"')q=!q;else if(line.charAt(i)===","&&!q)break;}
        var a=line.slice(0,i),g=/group-title="([^"]*)"/i.exec(a);
        var logo=/tvg-logo="([^"]*)"/i.exec(a);meta={title:trim(line.slice(i+1))||"Channel",group:g?trim(g[1])||"Other":"Other",logo:logo?T.url(logo[1],base):null};
      }else if(line.charAt(0)!=="#"){var url=T.url(line,base);if(url&&rows.length<2500){var row={title:(meta&&meta.title)||"Channel "+(rows.length+1),group:(meta&&meta.group)||"Other",url:url};if(meta&&meta.logo)row.logo=meta.logo;rows.push(row);}meta=null;}
    });return rows;
  };
  /* Requests run on the display and use only the explicitly chosen server/playlist.
     Credentials stay in memory; no gateway fetch or arbitrary network proxy. */
  T.request=function(url,headers){
    url=T.url(url);if(!url)return Promise.reject(Error("Invalid server address."));
    if(location.protocol==="https:"&&/^http:/.test(url))return Promise.reject(Error("This HTTPS dashboard needs an HTTPS media server."));
    if(!window.fetch)return Promise.reject(Error("This browser cannot browse remote libraries. Open the server web app."));
    var c=typeof AbortController!=="undefined"?new AbortController():null,timer=c?setTimeout(function(){c.abort();},12000):0;
    return fetch(url,{method:"GET",headers:headers||{},credentials:"omit",redirect:"error",cache:"no-store",referrerPolicy:"no-referrer",signal:c?c.signal:undefined}).then(function(r){
      if(!r.ok)throw Error("Server returned "+r.status+". Check your address and access token.");
      if(+(r.headers.get("content-length")||0)>4000000)throw Error("Server response is too large.");
      return r.text();
    }).then(function(s){if(s.length>4000000)throw Error("Server response is too large.");return s;}).then(function(s){clearTimeout(timer);return s;},function(e){clearTimeout(timer);throw e;});
  };
  function enc(s){return encodeURIComponent(String(s));}
  function auth(s,key){return s.type==="plex"?{"Accept":"application/json","X-Plex-Token":key}:{"Accept":"application/json","X-Emby-Token":key};}
  function idOK(v){return /^[A-Za-z0-9_-]{1,128}$/.test(String(v||""));}
  function baseURL(s){return s.url.replace(/\/+$/,"");}
  function safePath(s,path,prefix){if(typeof path!=="string"||path.indexOf(prefix)!==0||/[?#\\]/.test(path)||path.indexOf("..")>=0)return null;return T.url(baseURL(s)+path);}
  function tokenURL(url,s,key){return url+(url.indexOf("?")>=0?"&":"?")+(s.type==="plex"?"X-Plex-Token":"api_key")+"="+enc(key);}
  T.webURL=function(s){return /^(jellyfin|emby|plex)$/.test(s.type)?baseURL(s)+(s.type==="plex"?"/web/":"/web/index.html"):s.url;};
  T.serverItems=function(s,key,user,parent,start){
    if(!key||key.length>512)return Promise.reject(Error("Enter a server access token."));
    if(s.type!=="plex"&&!idOK(user))return Promise.reject(Error("Enter the media server user ID."));
    start=Math.max(0,Math.floor(Number(start)||0));var page=60,url;
    if(s.type==="plex"){
      if(!parent)url=baseURL(s)+"/library/sections";
      else if(parent.section&&idOK(parent.id))url=baseURL(s)+"/library/sections/"+enc(parent.id)+"/all?X-Plex-Container-Start="+start+"&X-Plex-Container-Size="+page;
      else if(idOK(parent.id))url=baseURL(s)+"/library/metadata/"+enc(parent.id)+"/children?X-Plex-Container-Start="+start+"&X-Plex-Container-Size="+page;
    }else{
      url=baseURL(s)+"/Users/"+enc(user)+(parent&&idOK(parent.id)?"/Items?ParentId="+enc(parent.id)+"&StartIndex="+start+"&Limit="+page+"&Fields=Overview&SortBy=SortName":"/Views");
    }
    if(!url)return Promise.reject(Error("Invalid library."));
    return T.request(url,auth(s,key)).then(function(raw){
      var d=JSON.parse(raw),list,total;
      if(s.type==="plex"){
        var c=d.MediaContainer||{};list=(c.Directory||[]).concat(c.Metadata||[]);total=Number(c.totalSize||c.size||list.length);
        list=list.filter(function(x){return !(!parent&&["movie","show"].indexOf(x.type)<0);}).map(function(x){
          var id=String(x.ratingKey||x.key||""),part=x.Media&&x.Media[0]&&x.Media[0].Part&&x.Media[0].Part[0],path=part&&safePath(s,part.key,"/library/parts/"),thumb=safePath(s,x.thumb,"/library/metadata/"),backdrop=safePath(s,x.art,"/library/metadata/");
          return {id:id,title:x.title||"Untitled",sub:x.year||x.type||"",overview:x.summary||"",mediaKind:x.type||"",duration:Number(x.duration)||0,position:Number(x.viewOffset)||0,added:(Number(x.addedAt)||0)*1000,rating:Number(x.audienceRating||x.userRating||0)||0,backdrop:backdrop?tokenURL(backdrop,s,key):"",folder:!parent||/^(show|season|collection)$/.test(x.type),section:!parent,thumb:thumb?tokenURL(thumb,s,key):"",url:path?tokenURL(path,s,key):""};
        }).filter(function(x){return idOK(x.id)&&(x.folder||x.url);});
      }else{
        list=d.Items||[];total=Number(d.TotalRecordCount||list.length);
        list=list.filter(function(x){return idOK(x.Id)&&(x.IsFolder||/^(Movie|Episode|Video|Trailer|MusicVideo)$/.test(x.Type));}).map(function(x){return {id:x.Id,title:x.Name||"Untitled",sub:x.ProductionYear||x.Type||"",overview:x.Overview||"",mediaKind:x.Type||"",duration:Number(x.RunTimeTicks||0)/10000,position:Number(x.UserData&&x.UserData.PlaybackPositionTicks||0)/10000,added:Date.parse(x.DateCreated||"")||0,rating:Number(x.CommunityRating||(x.UserData&&x.UserData.Rating)||0)||0,backdrop:x.BackdropImageTags&&x.BackdropImageTags.length?tokenURL(baseURL(s)+"/Items/"+enc(x.Id)+"/Images/Backdrop/0?maxWidth=1280",s,key):"",folder:!!x.IsFolder,thumb:x.ImageTags&&x.ImageTags.Primary?tokenURL(baseURL(s)+"/Items/"+enc(x.Id)+"/Images/Primary?maxWidth=720",s,key):"",url:!x.IsFolder?tokenURL(baseURL(s)+"/Videos/"+enc(x.Id)+"/stream?static=true",s,key):""};});
      }
      return {items:list,next:parent&&total>start+page?start+page:null};
    });
  };
})();
/* The Apple TV screen: a quiet header (the TV identity, the time), Continue Watching as a two-column grid of
   landscape cards with progress, ranked Top 10 grids of shows and movies, Recently Added, your libraries, watchlist
   and providers, all from the home's real media. A show opens an episodes sheet; playback runs in-app with the
   VideoChrome player (10 s skips, scrubber, elapsed and remaining), on a Home Assistant media player, or the sheet
   becomes an Apple TV remote. Settings are inset groups. Isolated from the shared navigation and other media apps. */
(function(){
 "use strict";
 var RW=window.RW,T=RW.TV, sessions={}, imports=[], recent={};
 T.page=function(inner,layer,H){
  var esc=RW.esc,tr=RW.tr,px=RW.px,st={tab:"home",p:T.prefs(),video:null,source:null,channels:[],items:[],path:[],seq:0,status:"",group:"",query:"",limit:60,ha:[],haPath:[],busy:false,settingsEdit:null,reorder:false,detail:null,search:"",sheet:null,sheetData:null,clockT:0,test:null};
  var homeItems=[],homeHA=[],homeVideos=[],homeFolders=[],searchItems=[],failedArt=Object.create(null),lastVideoSignature="",appearance=RW.load("tv.appearance",{theme:"auto",glass:"liquid"})||{};
  var S=RW.el("div","tv-scroll"), head=RW.el("header","tv-head"), tabs=RW.el("nav","tv-tabs"), sheet=RW.el("div","tv-sheet"), dim=RW.el("div","tv-sheet-dim"), remote=null;
  inner.classList.add("tv-root");
  function applyAppearance(){
    var light=appearance.theme==="light"||(appearance.theme==="auto"&&!(RW.Appearance&&RW.Appearance.dark&&RW.Appearance.dark()));
    inner.classList.toggle("tv-light",light);inner.classList.toggle("tv-solid",appearance.glass==="solid");inner.classList.toggle("tv-compact",RW.W<900||RW.H<520);
  }
  applyAppearance();
  inner.appendChild(S);inner.appendChild(head);inner.appendChild(tabs);inner.appendChild(dim);inner.appendChild(sheet);
  dim.addEventListener("click",function(){closeSheet();});
  function txt(s){return esc(tr(s));}
  function glyph(name,size,fallback){return RW.icon(RW.hasSymbol&&!RW.hasSymbol(name)?(fallback||"film.fill"):name,size);}
  function artURL(it,wide){var u=it&&(wide?(it.backdrop||it.thumb):it.thumb);u=u&&H.safeThumb(u);return u&&!failedArt[u]?u:"";}
  function duration(it){var m=Math.floor((+it.duration||0)/60000);return m?m>=60?Math.floor(m/60)+"h "+(m%60?m%60+"m":""):m+"m":"";}
  function remaining(it){var m=Math.floor(((+it.duration||0)-(+it.position||0))/60000);return m>0?(m>=60?Math.floor(m/60)+"h "+(m%60?m%60+"m":""):m+"m"):"";}
  function progress(it){return it.duration>0&&it.position>0?Math.max(0,Math.min(100,it.position/it.duration*100)):0;}
  function image(it,wide,cls){var u=artURL(it,wide);return u?'<img class="'+(cls||"")+'" data-tv-art src="'+esc(u)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':"";}
  function btn(act,label,extra,cls){return '<button type="button" class="tv-btn '+(cls||"")+'" data-tv-act="'+act+'" '+(extra||"")+'>'+txt(label)+'</button>';}
  function findSource(id){return st.p.sources.filter(function(s){return s.id===id;})[0];}
  function kind(s){var k=T.types.filter(function(r){return r[0]===s.type;})[0];return k?k[1]:s.type;}
  function openURL(u){u=T.url(u);if(!u)return;RW.Media.lastHandoff=u;if(!RW.Media.dryRun){var a=document.createElement("a");a.href=u;a.rel="noopener noreferrer";a.target="_blank";a.click();}}
  function save(){T.save(st.p);}
  function isShow(it){return /episode|show|series|season/i.test(it.mediaKind||it.type||"");}
  /* videos, and the folders that are shows (they open the episodes sheet); other folders are libraries */
  function browsable(it){return !it.folder||/^(show|series|season)$/.test(it.mediaKind||it.type||"");}
  function isMovie(it){return /movie/i.test(it.mediaKind||it.type||"");}
  /* ---------- header, tabs, clock ---------- */
  function drawHead(){
    var scrolled=S.scrollTop>40;
    head.innerHTML='<div class="tv-brand">TV</div><div class="tv-time num" data-clock="1">'+esc(RW.clock(new Date()))+'</div>';
    head.classList.toggle("scrolled",scrolled);
  }
  function drawTabs(){
    var list=[["home","house.fill","Home"],["movies","film.fill","Movies"],["shows","tv.fill","TV Shows"],["live","antenna.radiowaves.left.and.right","Live TV"],["library","folder.fill","Library"],["search","magnifyingglass","Search"],["settings","gearshape.fill","Settings"]];
    tabs.innerHTML='<div class="tv-tabs-pill">'+list.map(function(x){var on=st.tab===x[0];return '<button type="button" class="tv-tab'+(on?" on":"")+'" data-tv-act="tab" data-id="'+x[0]+'" aria-pressed="'+on+'"><span>'+txt(x[2])+'</span></button>';}).join("")+'</div>'+
      (st.remoteTargets().length?'<button type="button" class="tv-remote-btn" data-tv-act="remote" aria-label="'+txt("Apple TV Remote")+'">'+glyph("tv.fill",18,"tv.fill")+'<span>'+txt("Remote")+'</span></button>':"");
  }
  st.remoteTargets=function(){return (RW.Home&&RW.Home.states?Object.keys(RW.Home.states).filter(function(id){return id.indexOf("remote.")===0;}):[]);};
  function tick(){if(layer.closing)return;var c=head.querySelector("[data-clock]");if(c)c.textContent=RW.clock(new Date());st.clockT=setTimeout(tick,30000);}
  function back(){
    if(st.sheet){closeSheet();return;}
    if(st.video){st.video.close();return;}
    if(st.tab==="settings"&&st.settingsEdit){st.settingsEdit=null;st.test=null;render();return;}
    if(st.source){if(st.path.length){st.path.pop();loadServer(st.path.length?st.path[st.path.length-1]:null,0);return;}tab(st.tab);return;}
    if(st.haPath.length){st.haPath.pop();loadHA(false);return;}
    if(st.tab!=="home"){tab("home");return;}layer.close();
  }
  function tab(name){st.detail=null;st.reorder=false;st.seq++;st.tab=name;st.search="";st.source=null;st.path=[];st.haPath=[];st.ha=[];st.status="";st.settingsEdit=null;st.busy=false;st.group="";st.query="";st.limit=60;S.scrollTop=0;render();if(name==="library"&&!st.haPath.length)loadHA(false);}
  /* ---------- the data the sections are built from ---------- */
  function allVideos(){
    var out=[],seen=Object.create(null);st.p.sources.forEach(function(s){if(sessions[s.id]&&recent[s.id])recent[s.id].forEach(function(i){var k="server:"+s.id+":"+i.id;if(browsable(i)&&!seen[k]){seen[k]=true;out.push({it:i,kind:"server"});}});});
    homeVideos.forEach(function(i){var k="ha:"+(i.player||"")+":"+i.id;if(browsable(i)&&!seen[k]){seen[k]=true;out.push({it:i,kind:"ha"});}});return out;
  }
  function mergeVideos(old,items,max){var list=old.slice();items.forEach(function(it){var k=(it.player||"")+":"+it.id,i=-1;for(var ix=0;ix<list.length;ix++){if((list[ix].player||"")+":"+list[ix].id===k){i=ix;break;}};if(i>=0)list[i]=it;else list.push(it);});return list.slice(0,max);}
  function rememberHA(items){homeVideos=mergeVideos(homeVideos,items.filter(browsable),100);}
  function ranked(rows){return rows.slice().sort(function(a,b){var ra=+(a.row.it.rating||0),rb=+(b.row.it.rating||0);if(ra!==rb)return rb-ra;return (+b.row.it.added||0)-(+a.row.it.added||0);});}
  /* ---------- cards ---------- */
  function cwCard(row,i){
    var it=row.it,a=image(it,true,"tv-cw-art"),pct=progress(it),meta=[it.sub,duration(it)].filter(Boolean).join(" · ");
    return '<button type="button" class="tv-cw'+(a?"":" no-art")+'" data-tv-act="homeVideo" data-id="'+i+'" aria-label="'+esc(it.title)+'">'+
      '<div class="tv-cw-frame"><div class="tv-cw-artwrap">'+(a||'<div class="tv-art-fallback">'+glyph(isShow(it)?"tv.fill":"film.fill",36,"film.fill")+'</div>')+'</div>'+
      '<div class="tv-cw-overlay"><span class="tv-play">'+glyph("play.fill",16,"play.fill")+'</span><span class="tv-progress"><i style="width:'+pct.toFixed(1)+'%"></i></span><span class="tv-cw-meta">'+esc(meta||"")+'</span><span class="tv-cw-left">'+esc(remaining(it))+'</span></div></div>'+
      '<div class="tv-cw-title">'+esc(it.title)+'</div></button>';
  }
  function rankCard(row,i,rank){
    var it=row.it,a=image(it,false,"tv-poster-art");
    return '<button type="button" class="tv-rank" data-tv-act="homeVideo" data-id="'+i+'" aria-label="'+esc(rank+". "+it.title)+'"><span class="tv-rank-n" aria-hidden="true">'+rank+'</span>'+
      '<span class="tv-poster'+(a?"":" no-art")+'">'+(a||'<span class="tv-art-fallback">'+glyph("film.fill",30,"tv.fill")+'</span>')+'</span><span class="tv-rank-title">'+esc(it.title)+'</span></button>';
  }
  function posterCard(row,i,action){
    var it=row.it,a=image(it,false,"tv-poster-art");
    return '<button type="button" class="tv-poster-card" data-tv-act="'+(action||"homeVideo")+'" data-id="'+i+'" aria-label="'+esc(it.title)+'"><span class="tv-poster'+(a?"":" no-art")+'">'+(a||'<span class="tv-art-fallback">'+glyph("film.fill",30,"tv.fill")+'</span>')+(progress(it)>0&&progress(it)<99?'<span class="tv-progress"><i style="width:'+progress(it).toFixed(1)+'%"></i></span>':"")+'</span><span class="tv-rank-title">'+esc(it.title)+'</span><small>'+esc([it.sub,duration(it)].filter(Boolean).join(" · "))+'</small></button>';
  }
  function section(t,more,cls){return '<section class="tv-section '+(cls||"")+'"><h2>'+txt(t)+(more||"")+'</h2>';}
  function nowCard(now){
    var a=image(now,true,"tv-cw-art");
    return '<div class="tv-now"><div class="tv-now-art">'+(a||'<div class="tv-art-fallback">'+glyph("tv.fill",36,"film.fill")+'</div>')+'</div><div class="tv-now-body"><small>'+txt("Now playing")+(now.sub?" · "+esc(now.sub):"")+'</small><h3>'+esc(now.title||"")+'</h3>'+
      (now.duration>0?'<span class="tv-progress big"><i style="width:'+progress(now).toFixed(1)+'%"></i></span><p>'+esc(Math.floor(now.position/60000)+" / "+Math.floor(now.duration/60000)+" min")+'</p>':"")+
      '<div class="tv-now-actions"><button type="button" class="tv-round" data-tv-act="currentToggle" aria-label="'+txt(now.playing?"Pause":"Play")+'">'+glyph(now.playing?"pause.fill":"play.fill",20,"play.fill")+'</button></div></div></div>';
  }
  function home(){
    var now=H.currentVideo?H.currentVideo():null,rows=homeItems=allVideos(),p=st.p,a=T.providers(p,false);
    lastVideoSignature=videoSignature(now);
    var indexed=rows.map(function(row,i){return {row:row,id:i};});
    var cont=indexed.filter(function(x){var pct=progress(x.row.it);return pct>0&&pct<99;});
    var shows=ranked(indexed.filter(function(x){return isShow(x.row.it)&&!(progress(x.row.it)>0&&progress(x.row.it)<99);})).slice(0,10),movies=ranked(indexed.filter(function(x){return isMovie(x.row.it)&&!(progress(x.row.it)>0&&progress(x.row.it)<99);})).slice(0,10);
    var recentRows=indexed.filter(function(x){return x.row.it.added;}).sort(function(a,b){return (+b.row.it.added)-(+a.row.it.added);}).slice(0,12);
    var h='';
    if(now)h+='<section class="tv-section">'+nowCard(now)+'</section>';
    if(cont.length)h+=section("Continue Watching",'<button type="button" class="tv-more" data-tv-act="tab" data-id="library">'+txt("See all")+'</button>')+'<div class="tv-cw-grid">'+cont.slice(0,8).map(function(x){return cwCard(x.row,x.id);}).join("")+'</div></section>';
    if(!rows.length&&!now)h+='<section class="tv-empty"><h1>'+txt(p.sources.length?"Your library":"Connect a library")+'</h1><p>'+txt(p.sources.length?"Choose a source to start watching.":"Plex, Jellyfin, Emby or your own video link.")+'</p>'+btn("tab","Browse Library",'data-id="library"',"primary")+'</section>';
    if(shows.length)h+=section("Top 10 TV Shows",'<button type="button" class="tv-more" data-tv-act="tab" data-id="shows">'+txt("See all")+'</button>')+'<div class="tv-rank-grid">'+shows.map(function(x,i){return rankCard(x.row,x.id,i+1);}).join("")+'</div></section>';
    if(movies.length)h+=section("Top 10 Movies",'<button type="button" class="tv-more" data-tv-act="tab" data-id="movies">'+txt("See all")+'</button>')+'<div class="tv-rank-grid">'+movies.map(function(x,i){return rankCard(x.row,x.id,i+1);}).join("")+'</div></section>';
    if(recentRows.length)h+=section("Recently Added",'<button type="button" class="tv-more" data-tv-act="tab" data-id="library">'+txt("See all")+'</button>')+'<div class="tv-poster-grid">'+recentRows.map(function(x){return posterCard(x.row,x.id);}).join("")+'</div></section>';
    if(p.watchlist.length)h+=section("Watchlist")+'<div class="tv-poster-grid">'+watchCards()+'</div></section>';
    if(homeFolders.length||p.sources.length)h+=section("Your libraries",'<button type="button" class="tv-more" data-tv-act="tab" data-id="library">'+txt("See all")+'</button>')+'<div class="tv-lib-rail">'+homeFolders.slice(0,6).map(function(it,i){return '<button type="button" class="tv-lib" data-tv-act="homeFolder" data-id="'+i+'"><span class="tv-lib-ic">'+glyph("folder.fill",22,"film.fill")+'</span><span><strong>'+esc(it.title)+'</strong><small>'+txt("Home Assistant")+'</small></span></button>';}).join("")+p.sources.slice(0,6).map(sourceCard).join("")+'</div></section>';
    if(a.length)h+=section("Watch on")+'<div class="tv-prov-rail">'+a.slice(0,12).map(function(x){return '<button type="button" class="tv-prov" data-tv-act="provider" data-id="'+esc(x.id)+'" style="--tv-service:'+esc(x.color)+'"><span>'+esc(x.name)+'</span></button>';}).join("")+'</div></section>';
    if(!cont.length&&!shows.length&&!movies.length&&!recentRows.length&&rows.length)h+=section("Your videos")+'<div class="tv-poster-grid">'+indexed.slice(0,12).map(function(x){return posterCard(x.row,x.id);}).join("")+'</div></section>';
    return h;
  }
  function sourceCard(s){return '<button type="button" class="tv-lib" data-tv-act="source" data-id="'+esc(s.id)+'"><span class="tv-lib-ic">'+glyph(s.type==="playlist"||s.type==="stream"?"tv.fill":s.type==="website"?"globe":"film.fill",22,"globe")+'</span><span><strong>'+esc(s.name)+'</strong><small>'+txt(kind(s))+'</small></span></button>';}
  function watchCards(){return st.p.watchlist.slice(0,20).map(function(w,i){return posterCard({it:{title:w.title,sub:w.sub,thumb:w.thumb,backdrop:w.backdrop,duration:w.duration,position:w.position,mediaKind:w.kind||"movie"}},i,"watchDetail");}).join("");}
  function simpleGrid(rows){return rows.length?'<div class="tv-poster-grid">'+rows.map(function(x){return posterCard(x.row,x.id);}).join("")+'</div>':msg(tr("Nothing here yet. Connect a library or add a personal source."));}
  function moviesPage(){return '<div class="tv-page-title"><h1>'+txt("Movies")+'</h1><p>'+txt("Your movie libraries across every connected source.")+'</p></div>'+simpleGrid(allVideos().map(function(row,i){return {row:row,id:i};}).filter(function(x){return isMovie(x.row.it);}));}
  function showsPage(){return '<div class="tv-page-title"><h1>'+txt("TV Shows")+'</h1><p>'+txt("Series and episodes in your libraries.")+'</p></div>'+simpleGrid(allVideos().map(function(row,i){return {row:row,id:i};}).filter(function(x){return isShow(x.row.it);}));}
  function searchPage(){
    searchItems=homeItems=allVideos();var q=st.search.toLowerCase(),rows=searchItems.map(function(row,i){return {row:row,id:i};}).filter(function(x){return (x.row.it.title+" "+(x.row.it.sub||"")).toLowerCase().indexOf(q)>=0;}),providers=T.providers(st.p,false).filter(function(x){return x.name.toLowerCase().indexOf(q)>=0;});
    return '<div class="tv-page-title"><h1>'+txt("Search")+'</h1></div><input type="search" class="tv-search" data-tv-search-page placeholder="'+txt("Search your library or providers")+'" value="'+esc(st.search)+'" aria-label="'+txt("Search")+'">'+
      (rows.length?section("Your library")+'<div class="tv-poster-grid">'+rows.map(function(x){return posterCard(x.row,x.id,"searchVideo");}).join("")+'</div></section>':"")+(providers.length?section("Providers")+'<div class="tv-prov-rail">'+providers.map(function(x){return '<button type="button" class="tv-prov" data-tv-act="provider" data-id="'+esc(x.id)+'" style="--tv-service:'+esc(x.color)+'"><span>'+esc(x.name)+'</span></button>';}).join("")+'</div></section>':q&&!rows.length?msg(tr("No matching items in loaded libraries.")):"");
  }
  function msg(t){return '<div class="tv-note" role="status">'+esc(t)+'</div>';}
  function livePage(){
    if(st.source)return channelPage();
    var a=sourcesOf(true),h='<div class="tv-page-title"><h1>'+txt("Live TV")+'</h1><p>'+txt("Your channels and playlists.")+'</p></div><div class="tv-actions">'+btn("add","Add source",'',"primary")+btn("import","Import M3U")+btn("link","Play a link")+'<input type="file" data-tv-file accept=".m3u,.m3u8,text/plain" style="display:none"></div>';
    if(imports.length)h+=section("Imported playlist")+btn("imported","Browse imported channels");
    return h+(a.length?section("Your live sources")+'<div class="tv-lib-list">'+a.map(sourceCard).join("")+'</div>':msg(tr("Add a playlist URL or an authorised live stream, or import a playlist file.")));
  }
  function channelPage(){
    var groups=[""],list=st.channels.filter(function(c){if(groups.indexOf(c.group)<0)groups.push(c.group);return (!st.group||st.group===c.group)&&(!st.query||(c.title+" "+c.group).toLowerCase().indexOf(st.query)>=0);});
    return '<div class="tv-page-title"><h1>'+esc(st.source.name)+'</h1></div><div class="tv-actions">'+btn("back","Back")+btn("reload","Refresh")+'</div>'+(st.busy?msg(tr("Loading…")):st.status?msg(st.status):"")+
      (st.channels.length?'<div class="tv-actions"><select data-tv-group aria-label="'+txt("Channel group")+'">'+groups.map(function(g){return '<option value="'+esc(g)+'" '+(g===st.group?"selected":"")+'>'+esc(g||tr("All channels"))+'</option>';}).join("")+'</select><input type="search" data-tv-filter data-tv-channel-search value="'+esc(st.query)+'" placeholder="'+txt("Search channels")+'" aria-label="'+txt("Search channels")+'"></div><div class="tv-poster-grid tv-channels">'+list.slice(0,st.limit).map(function(c,i){return '<button type="button" class="tv-lib" data-tv-act="channel" data-id="'+i+'">'+(c.logo?'<span class="tv-lib-ic"><img src="'+esc(c.logo)+'" alt="" loading="lazy" referrerpolicy="no-referrer"></span>':'<span class="tv-lib-ic">'+glyph("tv.fill",22,"film.fill")+'</span>')+'<span><strong>'+esc(c.title)+'</strong><small>'+esc(c.group||"")+'</small></span></button>';}).join("")+'</div>'+(st.channels.length>st.limit?btn("morechannels","Show more"):""):"");
  }
  function libraryPage(){
    if(st.source)return serverPage();
    var a=sourcesOf(false),h='<div class="tv-page-title"><h1>'+esc(st.haPath.length?st.haPath[st.haPath.length-1].title:"Library")+'</h1><p>'+txt(st.haPath.length?"":"Browse personal media servers and Home Assistant media.")+'</p></div>';
    if(st.haPath.length)h+=btn("back","Back");
    else {
      h+='<div class="tv-actions">'+btn("add","Add server",'',"primary")+btn("settings","Settings")+'</div>'+(a.length?section("Personal servers")+'<div class="tv-lib-list">'+a.map(sourceCard).join("")+'</div>':"");
      var haPlayers=H.libraries();
      if(haPlayers.length)h+=section("Media player libraries")+'<div class="tv-lib-list">'+haPlayers.map(function(x){return '<button type="button" class="tv-lib" data-tv-act="halibrary" data-id="'+esc(x.id)+'"><span class="tv-lib-ic">'+glyph("film.fill",22,"tv.fill")+'</span><span><strong>'+esc(x.name)+'</strong><small>Home Assistant</small></span></button>';}).join("")+'</div>';
    }
    if(st.busy)h+=msg(tr("Loading…"));else if(st.status)h+=msg(st.status);
    if(st.ha.length)h+=itemGrid(st.ha,"haItem");
    else if(!st.busy&&!st.status&&!st.haPath.length)h+=section("Streaming providers")+'<div class="tv-prov-rail">'+T.providers(st.p,false).slice(0,12).map(function(x){return '<button type="button" class="tv-prov" data-tv-act="provider" data-id="'+esc(x.id)+'" style="--tv-service:'+esc(x.color)+'"><span>'+esc(x.name)+'</span></button>';}).join("")+'</div>';
    return h;
  }
  function itemGrid(items,action){
    var folders=[],videos=[];items.forEach(function(it,i){(it.folder?folders:videos).push({it:it,i:i});});
    return (folders.length?'<div class="tv-lib-list">'+folders.map(function(x){return '<button type="button" class="tv-lib" data-tv-act="'+action+'" data-id="'+x.i+'"><span class="tv-lib-ic">'+glyph("folder.fill",22,"film.fill")+'</span><span><strong>'+esc(x.it.title)+'</strong><small>'+txt("Library")+'</small></span></button>';}).join("")+'</div>':"")+(videos.length?'<div class="tv-poster-grid">'+videos.map(function(x){var row={it:x.it};return posterCard(row,x.i,action);}).join("")+'</div>':"");
  }
  function serverPage(){
    var s=st.source,c=sessions[s.id],p=st.path.length?st.path[st.path.length-1].title:s.name;
    var h='<div class="tv-page-title"><h1>'+esc(p)+'</h1></div><div class="tv-actions">'+btn("back","Back")+btn("serverweb","Open server website")+(c?btn("disconnect","Disconnect"):"")+'</div>';
    if(!c)h+='<form class="tv-form" data-tv-form="connect"><p>'+txt("Connect directly using a server access token. Credentials stay in memory until this page reloads.")+'</p>'+(s.type==="plex"?"":'<label>'+txt("User ID")+'<input name="userid" autocomplete="off" required placeholder="User ID"></label>')+'<label>'+txt("Access token")+'<input name="token" type="password" autocomplete="off" required maxlength="512"></label><button type="submit" class="tv-btn primary">'+txt("Connect")+'</button></form>';
    if(st.status)h+=msg(st.status);if(st.busy)h+=msg(tr("Loading…"));
    if(c&&st.items.length)h+=itemGrid(st.items,"serverItem");
    if(c&&!st.busy&&!st.status&&!st.items.length)h+=msg(tr("No video items in this library."));
    if(c&&st.next!=null&&!st.busy)h+=btn("moreitems","Load more");
    return h;
  }
  /* ---------- settings: inset groups ---------- */
  function group(rows,foot){return '<div class="tv-group">'+rows+'</div>'+(foot?'<p class="tv-group-foot">'+txt(foot)+'</p>':"");}
  function row(label,value,attrs,act){return '<button type="button" class="tv-row" '+(act?'data-tv-act="'+act+'" ':"")+(attrs||"")+'><span>'+txt(label)+'</span><span class="tv-val">'+esc(value||"")+'</span></button>';}
  function rowStatic(label,inner){return '<div class="tv-row static"><span>'+txt(label)+'</span><span class="tv-val">'+inner+'</span></div>';}
  function settingsPage(){
    if(st.settingsEdit)return editPage(st.settingsEdit);
    var p=st.p,players=H.outputs(),regionName=T.regions.filter(function(r){return r[0]===p.region;})[0][1];
    return '<div class="tv-page-title"><h1>'+txt("TV Settings")+'</h1></div>'+
      group(rowStatic("Appearance",'<span class="tv-seg">'+["dark","light","auto"].map(function(x){return '<button type="button" class="'+((appearance.theme||"auto")===x?"on":"")+'" data-tv-act="theme" data-id="'+x+'" aria-pressed="'+((appearance.theme||"auto")===x)+'">'+txt(x==="auto"?"System":x==="dark"?"Dark":"Light")+'</button>';}).join("")+'</span>'),"Dark or light, or follow the display.")+
      group(rowStatic("Country or Region",'<select data-tv-region aria-label="'+txt("Country or Region")+'"><option value="auto" '+(p.region==="auto"?"selected":"")+'>'+txt("Automatic")+'</option>'+T.regions.map(function(r){return '<option value="'+r[0]+'" '+(p.region===r[0]?"selected":"")+'>'+txt(r[1])+'</option>';}).join("")+'</select>'),"Automatic follows this display's language and time zone. Providers are filtered by region.")+
      group(row("Preferred Content Provider",T.providers(p,false)[0]?T.providers(p,false)[0].name:txt("Automatic"),'data-id="priority"',"priority"),"The provider that opens first from your library.")+
      group(row("Metadata Provider",txt("Library metadata"),'data-id="metadata"',"metadata"),"HomeMode reads titles, artwork and ratings from your own libraries only. No metadata service is contacted.")+
      group(rowStatic("Default Playback Device",'<select data-tv-output aria-label="'+txt("Default Playback Device")+'"><option value="">'+txt("Choose when playing")+'</option>'+players.map(function(x){return '<option value="'+esc(x.id)+'" '+(x.id===p.output?"selected":"")+'>'+esc(x.name)+'</option>';}).join("")+'</select>'),"In-app playback is always available for direct streams.")+
      group(row("Private Media Servers",p.sources.length?p.sources.length+"":"",'data-id="servers"',"servers"),"Plex, Jellyfin, Emby, playlists and direct streams. Credentials stay in memory.")+
      group(row("Provider Priority",T.providers(p,false).length+"",'data-id="priority"',"priority"),"The order providers appear in, and the fallback when a region has no provider.")+
      group(rowStatic("Glass",'<span class="tv-seg">'+["liquid","solid"].map(function(x){return '<button type="button" class="'+((appearance.glass||"liquid")===x?"on":"")+'" data-tv-act="glass" data-id="'+x+'" aria-pressed="'+((appearance.glass||"liquid")===x)+'">'+txt(x==="liquid"?"Liquid Glass":"Flat")+'</button>';}).join("")+'</span>'),"Liquid Glass only where it helps.");
  }
  function serversPage(){
    var p=st.p;
    return '<div class="tv-page-title"><h1>'+txt("Private Media Servers")+'</h1></div>'+btn("add","Add Server",'',"primary")+(p.sources.length?'<div class="tv-group">'+p.sources.map(function(s){var c=sessions[s.id];return '<button type="button" class="tv-row" data-tv-act="edit" data-id="'+esc(s.id)+'"><span><strong>'+esc(s.name)+'</strong><small>'+txt(kind(s))+' · '+esc(s.url)+'</small></span><span class="tv-val">'+(c?txt("Connected"):txt("Not connected"))+glyph("chevron.right",14,"play.fill")+'</span></button>';}).join("")+'</div>':msg(tr("No personal servers yet.")))+
      '<p class="tv-group-foot">'+txt("Tap a server to change its address or token, test the connection and choose its libraries.")+'</p>';
  }
  function editPage(s){
    var c=s.id?sessions[s.id]:null,test=st.test;
    return '<div class="tv-page-title"><h1>'+txt(s.id?"Edit Server":"Add Server")+'</h1></div>'+btn("back","Back")+'<form class="tv-form" data-tv-form="source"><label>'+txt("Name")+'<input name="name" required maxlength="80" value="'+esc(s.name||"")+'" placeholder="My server"></label><label>'+txt("Source type")+'<select name="kind">'+T.types.map(function(t){return '<option value="'+t[0]+'" '+(t[0]===s.type?"selected":"")+'>'+txt(t[1])+'</option>';}).join("")+'</select></label><label>'+txt("Server URL")+'<input name="url" type="url" required maxlength="2048" value="'+esc(s.url||"")+'" placeholder="https://"></label><button type="submit" class="tv-btn primary">'+txt("Save")+'</button></form>'+
      (s.id?'<div class="tv-group">'+(c?'<button type="button" class="tv-row static"><span>'+txt("Status")+'</span><span class="tv-val ok">'+txt("Connected")+'</span></button>':row("Connect","Enter token",'data-id="'+esc(s.id)+'"',"connect"))+row("Test Connection",test?test.ok?txt("OK"):txt("Failed"):"",'data-id="'+esc(s.id)+'"',"test")+(c&&c.sections?'<div class="tv-row static"><span>'+txt("Libraries")+'</span><span class="tv-val libs">'+c.sections.map(function(x,i){return '<label class="tv-check"><input type="checkbox" data-tv-lib="'+i+'" '+(c.libraries&&c.libraries.indexOf(x.id)<0?"":"checked")+'>'+esc(x.title)+'</label>';}).join("")+'</span></div>':"")+'</div>':"");
  }
  function priorityPage(){
    var a=T.providers(st.p,true);
    return '<div class="tv-page-title"><h1>'+txt("Provider Priority")+'</h1><p>'+txt("The first provider opens first. Use the arrows to change the order.")+'</p></div><div class="tv-group">'+a.map(function(x,i){return '<div class="tv-row static"><span><strong>'+esc(x.name)+'</strong><small>'+esc(x.regions.indexOf("global")>=0?"International":"Regional")+'</small></span><span class="tv-val"><button type="button" class="tv-mini" data-tv-act="moveUp" data-id="'+esc(x.id)+'" aria-label="'+txt("Move up")+'">↑</button><button type="button" class="tv-mini" data-tv-act="moveDown" data-id="'+esc(x.id)+'" aria-label="'+txt("Move down")+'">↓</button><button type="button" class="tv-switch'+(st.p.hidden.indexOf(x.id)<0?" on":"")+'" data-tv-act="hide" data-id="'+x.id+'" role="switch" aria-checked="'+(st.p.hidden.indexOf(x.id)<0)+'"><i></i></button></span></div>';}).join("")+'</div>';
  }
  function metadataPage(){return '<div class="tv-page-title"><h1>'+txt("Metadata Provider")+'</h1></div>'+group(rowStatic("Source",txt("Library metadata")),"HomeMode shows the titles, artwork, descriptions and ratings that your media servers and Home Assistant already hold. It never contacts a metadata service, so nothing leaves your home.");}
  function serversEdit(id){st.seq++;st.tab="settings";st.settingsEdit=id?findSource(id):{type:"website"};st.test=null;S.scrollTop=0;render();}
  /* ---------- sheets: episodes, remote, server connect ---------- */
  function openSheet(kind,data){st.sheet=kind;st.sheetData=data||null;sheet.className="tv-sheet show "+kind;dim.className="tv-sheet-dim show";drawSheet();if(kind==="episodes")loadEpisodes();}
  function closeSheet(){st.sheet=null;st.sheetData=null;sheet.className="tv-sheet";dim.className="tv-sheet-dim";}
  function loadEpisodes(){
    var d=st.sheetData;if(!d||!d.it.folder||d.episodes)return;
    function got(list){if(st.sheetData!==d)return;if(list&&list.length)d.episodes=list;drawSheet();}
    if(d.kind==="server"&&st.source){var c=sessions[st.source.id];if(c&&d.it.id){T.serverItems(st.source,c.key,c.user,{id:d.it.id,section:d.it.section},0).then(function(r){got((r.items||[]).map(function(x){return x.folder?{title:x.title,sub:x.sub||"",id:x.id,folder:true,it:x}:{title:x.title,sub:x.sub||"",id:x.id,url:x.url,position:x.position||0,duration:x.duration||0,thumb:x.thumb||""};}));},function(){got(null);});return;}}
    if(d.kind==="ha"&&H.haBrowse){H.haBrowse({id:d.it.id,type:d.it.type,player:d.it.player},false).then(function(kids){got((kids||[]).map(function(k){return k.folder?{title:k.title,sub:k.sub||"",id:k.id,folder:true,it:k}:{title:k.title,sub:k.sub||"",id:k.id,url:k.url,position:k.position||0,duration:k.duration||0,thumb:k.thumb||""};}));},function(){got(null);});return;}
    got(null);
  }
  function drawSheet(){
    var d=st.sheetData;
    if(st.sheet==="episodes"&&d){
      var it=d.it,a=image(it,false,"tv-sh-art");
      sheet.innerHTML='<div class="tv-sheet-head"><button type="button" class="tv-round" data-tv-act="sheetBack" aria-label="'+txt("Back")+'">'+glyph("chevron.left",18,"chevron.left")+'</button><h2>'+esc(it.title)+'</h2><button type="button" class="tv-round" data-tv-act="sheetClose" aria-label="'+txt("Close")+'">'+glyph("xmark",18,"close")+'</button></div>'+
        '<div class="tv-sheet-sub">'+esc([it.sub,duration(it)].filter(Boolean).join(" · "))+'</div>'+
        (d.episodes?d.episodes.map(function(ep,i){var pct=ep.duration>0&&ep.position>0?Math.min(100,ep.position/ep.duration*100):0;return '<button type="button" class="tv-ep" data-tv-act="'+(ep.folder?"season":"episode")+'" data-id="'+i+'"><span class="tv-ep-art">'+(ep.thumb?'<img src="'+esc(H.safeThumb(ep.thumb)||"")+'" alt="" loading="lazy" referrerpolicy="no-referrer">':glyph("play.fill",16,"play.fill"))+'</span><span class="tv-ep-body"><strong>'+esc(ep.title)+'</strong><small>'+glyph("play.fill",10,"play.fill")+' '+esc(duration(ep)||"")+'</small></span>'+(pct>=90?'<span class="tv-ep-seen">'+glyph("checkmark",16,"checkmark")+'</span>':pct>0?'<span class="tv-progress"><i style="width:'+pct.toFixed(0)+'%"></i></span>':"")+'</button>';}).join("")+'<div class="tv-sheet-sec">'+txt("Bonus Content")+'</div>'+msg(tr("Trailers and extras appear here when the library provides them.")):(d.loading?msg(tr("Loading…")):msg(tr("No episodes yet. Open the server to load this show."))));
    }
    else if(st.sheet==="remote"&&d){
      var target=d.entity||st.remoteTargets()[0]||"";
      sheet.innerHTML='<div class="tv-sheet-head"><button type="button" class="tv-round" data-tv-act="sheetClose" aria-label="'+txt("Close")+'">'+glyph("xmark",18,"close")+'</button><h2>'+txt("Apple TV Remote")+'</h2><span class="tv-sheet-spacer"></span></div>'+
        '<div class="tv-remote-target"><select data-tv-remote-target aria-label="'+txt("Apple TV")+'">'+st.remoteTargets().map(function(id){return '<option value="'+esc(id)+'" '+(id===target?" selected":"")+'>'+esc(entityName(id))+'</option>';}).join("")+'</select><small>'+esc(remoteState(target))+'</small></div>'+
        '<div class="tv-pad"><button type="button" class="tv-pad-btn up" data-tv-cmd="up" aria-label="'+txt("Up")+'">▲</button><button type="button" class="tv-pad-btn left" data-tv-cmd="left" aria-label="'+txt("Left")+'">◀</button><button type="button" class="tv-pad-btn select" data-tv-cmd="select" aria-label="'+txt("Select")+'"></button><button type="button" class="tv-pad-btn right" data-tv-cmd="right" aria-label="'+txt("Right")+'">▶</button><button type="button" class="tv-pad-btn down" data-tv-cmd="down" aria-label="'+txt("Down")+'">▼</button></div>'+
        '<div class="tv-remote-row">'+[["menu","Menu"],["back","Back"],["play_pause","Play / Pause"],["home","Home"]].map(function(c){return '<button type="button" class="tv-btn ghost" data-tv-cmd="'+c[0]+'">'+txt(c[1])+'</button>';}).join("")+'</div>'+
        '<div class="tv-remote-row">'+[["volume_up","Volume Up"],["volume_down","Volume Down"]].map(function(c){return '<button type="button" class="tv-btn ghost" data-tv-cmd="'+c[0]+'">'+txt(c[1])+'</button>';}).join("")+'</div>'+
        '<p class="tv-group-foot">'+txt("Controls the Apple TV through Home Assistant. Commands go to the device you choose above.")+'</p>';
    }
    else if(st.sheet==="output"&&d){
      var players=H.outputs();
      sheet.innerHTML='<div class="tv-sheet-head"><button type="button" class="tv-round" data-tv-act="sheetClose" aria-label="'+txt("Close")+'">'+glyph("xmark",18,"close")+'</button><h2>'+txt("Playback output")+'</h2><span class="tv-sheet-spacer"></span></div>'+
        (d.reason?'<p class="tv-group-foot">'+esc(d.reason)+'</p>':"")+'<div class="tv-group">'+(d.it&&d.it.url&&T.url(d.it.url)?'<button type="button" class="tv-row" data-tv-act="outputPick" data-id=""><span>'+txt("This display")+'</span><span class="tv-val"></span></button>':"")+
        (players.length?players.map(function(x){return '<button type="button" class="tv-row" data-tv-act="outputPick" data-id="'+esc(x.id)+'"><span>'+esc(x.name)+'</span><span class="tv-val">'+glyph("airplay.audio",16,"tv.fill")+'</span></button>';}).join(""):'<div class="tv-row static"><span>'+txt("No compatible Home Assistant media player is available.")+'</span></div>')+'</div>';
    }
    else if(st.sheet==="connect"&&d){
      var s=d.source;
      sheet.innerHTML='<div class="tv-sheet-head"><button type="button" class="tv-round" data-tv-act="sheetBack" aria-label="'+txt("Back")+'">'+glyph("chevron.left",18,"chevron.left")+'</button><h2>'+esc(s.name)+'</h2><button type="button" class="tv-round" data-tv-act="sheetClose" aria-label="'+txt("Close")+'">'+glyph("xmark",18,"close")+'</button></div>'+
        '<form class="tv-form" data-tv-form="connect">'+(s.type==="plex"?"":'<label>'+txt("User ID")+'<input name="userid" autocomplete="off" required placeholder="User ID"></label>')+'<label>'+txt("Access token")+'<input name="token" type="password" autocomplete="off" required maxlength="512"></label><button type="submit" class="tv-btn primary">'+txt("Connect")+'</button></form>'+
        '<p class="tv-group-foot">'+txt("The token stays in memory until this page reloads.")+'</p>'+(st.status?msg(st.status):"");
    }
    else sheet.innerHTML='';
  }
  function automaticRegion(){var z="";try{z=Intl.DateTimeFormat().resolvedOptions().timeZone||"";}catch(e){}if(/^(Asia\/(Dubai|Muscat|Riyadh|Qatar|Bahrain|Kuwait|Amman|Beirut|Damascus|Baghdad|Jerusalem)|Africa\/(Cairo|Casablanca|Tunis|Algiers))$/.test(z))return "mena";var l=(navigator.language||"").split("-").pop().toLowerCase();return {gb:"uk",us:"us",fr:"fr",de:"de",es:"es",in:"in",ca:"ca",au:"au",ae:"mena",sa:"mena"}[l]||"global";}
  function entityName(id){var s=RW.Home&&RW.Home.states&&RW.Home.states[id];return s&&s.attributes&&s.attributes.friendly_name||id;}
  function remoteState(id){var s=RW.Home&&RW.Home.states&&RW.Home.states[id];return s?(s.state==="on"?"On":"Off")+(s.attributes&&s.attributes.active_app?" · "+s.attributes.active_app:""):"";}
  function sendRemote(cmd,hold){var d=st.sheetData;if(!d||!d.entity)return;try{RW.Home.ha.send({type:"call_service",domain:"remote",service:"send_command",target:{entity_id:d.entity},service_data:hold?{key:cmd}:{command:[cmd]}});}catch(e){}}
  /* ---------- playback ---------- */
  function play(url,name,resume,it){url=T.url(url);if(!url)return;if(location.protocol==="https:"&&/^http:/.test(url)){st.status=tr("This HTTPS dashboard needs an HTTPS stream.");alert(st.status);return;}
    if(/\.m3u8(?:[?#]|$)/i.test(url)){
      var probe=document.createElement("video");
      if(probe.canPlayType&&!probe.canPlayType("application/vnd.apple.mpegurl")&&!probe.canPlayType("application/x-mpegURL")){haPlay({id:url,type:"video",title:name},tr("This browser does not support HLS. Choose a Home Assistant media player."));return;}
    }
    if(st.video)st.video.close();
    st.video=H.videoChrome(inner,url,name||tr("Video"),function(){st.video=null;if(!layer.closing)render();});
    if(st.video.video){var v=st.video.video;if(resume>0)v.addEventListener("loadedmetadata",function(){try{if(isFinite(v.duration)&&resume<v.duration)v.currentTime=resume;}catch(e){}},{once:true});}
    closeSheet();
  }
  function haPlay(it,reason){var p=st.p.output||it.player,players=H.outputs();if(reason||!players.some(function(x){return p===x.id;})){
    openSheet("output",{it:it,reason:reason||""});return;
   }H.haPlay(p,it);showTarget(p,it);}
  function showTarget(playerId,it){var name=(H.outputs().filter(function(x){return x.id===playerId;})[0]||{}).name||playerId;st.target={player:playerId,name:name,title:it.title||""};render();}
  function playWatch(w){if(w.kind==="ha")haPlay({id:w.id,type:w.type,title:w.title,player:w.player});else if(w.url)play(w.url,w.title,w.position/1000,w);}
  /* ---------- the main render ---------- */
  function render(){
    if(layer.closing)return;
    var top=S.scrollTop;drawHead();drawTabs();
    var h=st.source?serverPage():st.tab==="home"?home():st.tab==="live"?livePage():st.tab==="library"?libraryPage():st.tab==="search"?searchPage():st.tab==="movies"?moviesPage():st.tab==="shows"?showsPage():st.tab==="settings"?settingsPage():st.tab==="servers"?serversPage():st.tab==="priority"?priorityPage():st.tab==="metadata"?metadataPage():"";
    S.innerHTML=h;S.scrollTop=top;
    if(st.sheet)drawSheet();
  }
  function videoSignature(now){return now?JSON.stringify([now.title,now.sub,now.thumb,now.playing,Math.floor((now.position||0)/10000)]):"";}
  /* ---------- events ---------- */
  S.addEventListener("click",click);head.addEventListener("click",click);tabs.addEventListener("click",click);sheet.addEventListener("click",click);
  sheet.addEventListener("change",function(e){if(e.target.hasAttribute("data-tv-remote-target")){if(st.sheetData)st.sheetData.entity=e.target.value;drawSheet();}});
  S.addEventListener("change",function(e){var t=e.target;
    if(t.hasAttribute("data-tv-region")){st.p.region=t.value==="auto"?automaticRegion():t.value;save();render();}
    else if(t.hasAttribute("data-tv-output")){st.p.output=t.value;save();}
    else if(t.hasAttribute("data-tv-group")){st.group=t.value;st.limit=60;render();}
    else if(t.hasAttribute("data-tv-file")&&t.files&&t.files[0]){var file=t.files[0],n=++st.seq;if(file.size>4000000){alert(tr("Playlist is too large."));return;}var r=new FileReader();r.onload=function(){if(n!==st.seq||layer.closing)return;try{imports=T.parsePlaylist(String(r.result),null);if(!imports.length)throw Error();source({id:"import",name:tr("Imported playlist"),type:"playlist"});}catch(err){alert(tr("Could not read that playlist."));}};r.readAsText(file);}
    else if(t.hasAttribute("data-tv-lib")&&st.settingsEdit){var c=sessions[st.settingsEdit.id];if(c){var i=+t.getAttribute("data-tv-lib"),id=c.sections[i]&&c.sections[i].id;if(id){c.libraries=c.libraries||[];var k=c.libraries.indexOf(id);if(t.checked&&k<0)c.libraries.push(id);if(!t.checked&&k>=0)c.libraries.splice(k,1);}}}
  });
  S.addEventListener("input",function(e){if(e.target.hasAttribute("data-tv-search-page")){var v=e.target.value;st.search=v;render();var input=S.querySelector("[data-tv-search-page]");if(input){input.focus();try{input.setSelectionRange(v.length,v.length);}catch(e){}}return;}
    if(e.target.hasAttribute("data-tv-channel-search")){var pos=e.target.selectionStart;st.query=e.target.value;st.limit=60;render();var field=S.querySelector("[data-tv-channel-search]");if(field){field.focus();try{field.setSelectionRange(pos,pos);}catch(e){}}return;}});
  S.addEventListener("submit",function(e){var f=e.target,kind=f.getAttribute("data-tv-form");if(!kind)return;e.preventDefault();
    if(kind==="source"){var val=T.source(f.elements.namedItem("name").value,f.elements.kind.value,f.elements.url.value,st.settingsEdit.id);if(!val){st.status=tr("Enter a valid name and HTTP or HTTPS URL.");st.settingsEdit={id:st.settingsEdit.id,name:f.elements.namedItem("name").value,type:f.elements.kind.value,url:f.elements.url.value};render();return;}
      st.p.sources=st.p.sources.filter(function(s){return s.id!==val.id;}).concat([val]);delete sessions[val.id];delete recent[val.id];save();st.settingsEdit=null;st.status="";tab("servers");return;}
    if(kind==="connect"){sessions[st.source.id]={key:f.elements.token.value.trim(),user:f.elements.userid?f.elements.userid.value.trim():""};loadServer(null,0);}
  });
  sheet.addEventListener("submit",function(e){var f=e.target;if(f.getAttribute("data-tv-form")!=="connect")return;e.preventDefault();var s=st.sheetData&&st.sheetData.source;if(!s)return;sessions[s.id]={key:f.elements.token.value.trim(),user:f.elements.userid?f.elements.userid.value.trim():"",sections:null,libraries:[]};st.status="";loadSections(s);});
  function loadSections(s){
    var c=sessions[s.id];st.busy=true;drawSheet();
    T.serverItems(s,c.key,c.user,null,0).then(function(r){if(layer.closing)return;st.busy=false;c.sections=(r.items||[]).filter(function(x){return x.folder;}).map(function(x){return {id:x.id,title:x.title};});c.libraries=c.sections.map(function(x){return x.id;});closeSheet();st.tab="servers";render();},function(){st.busy=false;st.status=tr("Could not connect. Check the address and token.");drawSheet();});
  }
  S.addEventListener("error",function(e){var img=e.target;if(!img||!img.hasAttribute||!img.hasAttribute("data-tv-art"))return;failedArt[img.getAttribute("src")]=true;img.style.display="none";var holder=img.parentNode;if(holder&&holder.classList)holder.classList.add("art-failed");},true);
  inner.addEventListener("keydown",function(e){
    if(e.key==="Escape"){e.preventDefault();e.stopPropagation();back();return;}
  });
  function click(e){
    var cmd=e.target.closest&&e.target.closest("[data-tv-cmd]");if(cmd){e.stopPropagation();sendRemote(cmd.getAttribute("data-tv-cmd"));return;}
    var t=e.target.closest&&e.target.closest("[data-tv-act]");if(!t)return;e.stopPropagation();var act=t.getAttribute("data-tv-act"),id=t.getAttribute("data-id"),p=st.p,s;
    if(act==="close"){layer.close();return;}
    else if(act==="tab"){if(id==="providers"){tab("settings");return;}if(id==="servers"||id==="priority"||id==="metadata"){tab(id);return;}tab(id);}
    else if(act==="theme"||act==="glass"){if(act==="theme"&&["dark","light","auto"].indexOf(id)>=0)appearance.theme=id;if(act==="glass"&&["liquid","solid"].indexOf(id)>=0)appearance.glass=id;RW.save("tv.appearance",appearance);applyAppearance();render();}
    else if(act==="provider"){var a=T.catalog.filter(function(a){return a.id===id;})[0];if(a)openURL(a.url);}
    else if(act==="moveUp"||act==="moveDown"){var ids=T.providers(p,false).map(function(x){return x.id;}),from=ids.indexOf(id),to=from+(act==="moveUp"?-1:1);if(from>=0&&to>=0&&to<ids.length){ids.splice(to,0,ids.splice(from,1)[0]);setOrder(ids);render();}}
    else if(act==="hide"){T.switchFlag(p,"hidden",id);render();}
    else if(act==="currentToggle"&&H.toggleCurrent){H.toggleCurrent();}
    else if(act==="sheetBack"){if(st.sheet==="episodes"){closeSheet();}else{closeSheet();}}
    else if(act==="sheetClose"){closeSheet();}
    else if(act==="homeHA"){var ha=homeHA[+id];if(ha){if(ha.folder){tab("library");st.haPath=[ha];loadHA(false);}else openSheet("episodes",{it:ha,kind:"ha",episodes:null,loading:true});}}
    else if(act==="homeVideo"||act==="searchVideo"){var row=(act==="homeVideo"?homeItems:searchItems)[+id];if(row){if(row.it.folder)openSheet("episodes",{it:row.it,kind:row.kind,episodes:null,loading:true});else openItem(row.it,row.kind);}}
    else if(act==="homeFolder"){var folder=homeFolders[+id];if(folder){tab("library");st.haPath=[folder];loadHA(false);}
    }
    else if(act==="watch"&&st.sheetData){var d=st.sheetData;watchToggle(d.it,d.kind);drawSheet();}
    else if(act==="watchDetail"){var w=p.watchlist[+id];if(w)openItem({id:w.id,title:w.title,sub:w.sub,thumb:w.thumb,backdrop:w.backdrop,overview:w.overview,url:w.url,player:w.player,type:w.type,mediaKind:w.kind,duration:w.duration,position:w.position,folder:false},w.kind);}
    else if(act==="episode"&&st.sheetData&&st.sheetData.episodes){var ep=st.sheetData.episodes[+id];if(ep){if(ep.url)play(ep.url,ep.title,0);else if(ep.id)haPlay({id:ep.id,type:ep.type||"video",title:ep.title,player:ep.player||""});}}
    else if(act==="source")source(findSource(id));
    else if(act==="add"){serversEdit(null);}
    else if(act==="edit"){serversEdit(id);}
    else if(act==="remove"){s=findSource(id);if(s&&window.confirm(tr("Remove source")+" "+s.name+"?")){p.sources=p.sources.filter(function(v){return v.id!==id;});delete sessions[id];delete recent[id];save();render();}}
    else if(act==="link")askLink();
    else if(act==="import"){var f=S.querySelector("[data-tv-file]");if(f)f.click();}
    else if(act==="imported")source({id:"import",name:tr("Imported playlist"),type:"playlist"});
    else if(act==="reload")loadChannels();
    else if(act==="channel"){var c=st.channels[+id];if(c)play(c.url,c.title);}
    else if(act==="morechannels"){st.limit+=60;render();}
    else if(act==="servers"||act==="priority"||act==="metadata"){tab(id);}
    else if(act==="serverweb"&&st.source)openURL(T.webURL(st.source));
    else if(act==="disconnect"&&st.source){delete sessions[st.source.id];delete recent[st.source.id];st.seq++;st.items=[];st.next=null;st.path=[];st.busy=false;st.status="";render();}
    else if(act==="serverItem"){var i=st.items[+id];if(i){if(i.folder&&/show|season/i.test(i.mediaKind||""))openSheet("episodes",{it:i,kind:"server",episodes:null,loading:true});else if(i.folder){st.path.push(i);loadServer(i,0);}else if(i.url)openItem(i,"server");}}
    else if(act==="moreitems"){loadServer(st.path.length?st.path[st.path.length-1]:null,st.next);}
    else if(act==="halibrary"){var ha=H.libraries().filter(function(x){return x.id===id;})[0];if(ha){st.haPath=[{title:ha.name,player:ha.id,id:null}];loadHA(false);}}
    else if(act==="refreshha")loadHA(true);
    else if(act==="haItem"){var it=st.ha[+id];if(it){if(it.folder){st.haPath.push(it);loadHA(false);}else openItem(it,"ha");}}
    else if(act==="remote"){openSheet("remote",{entity:st.remoteTargets()[0]||""});}
    else if(act==="connect"){openSheet("connect",{source:findSource(id)});}
    else if(act==="outputPick"&&st.sheetData){var out=id,d=st.sheetData;closeSheet();if(!out){play(d.it.url,d.it.title,0,d.it);}else{H.haPlay(out,d.it);showTarget(out,d.it);}}
    else if(act==="season"&&st.sheetData&&st.sheetData.episodes){var se=st.sheetData.episodes[+id];if(se)openSheet("episodes",{it:se.it||se,kind:st.sheetData.kind,episodes:null,loading:true});}
    else if(act==="test"){var src=findSource(id),cs=sessions[id];if(src&&cs){st.test={ok:false};T.serverItems(src,cs.key,cs.user,null,0).then(function(){if(!layer.closing){st.test={ok:true};render();}},function(){if(!layer.closing){st.test={ok:false};render();}});}else if(src){openSheet("connect",{source:src});}else render();}
  }
  function openItem(it,kind){
    if(kind==="ha"){haPlay(it);return;}
    if(it.url)play(it.url,it.title,progress(it)<99&&progress(it)>0?it.position/1000:0,it);
  }
  function watchToggle(it,kind){
    var k=(kind||it.kind||"")+":"+(it.player||"")+":"+it.id,i=-1,j;
    for(j=0;j<st.p.watchlist.length;j++)if(st.p.watchlist[j].key===k){i=j;break;}
    if(i>=0)st.p.watchlist.splice(i,1);else st.p.watchlist.push({key:k,id:it.id,title:it.title,sub:it.sub||"",thumb:it.thumb||"",backdrop:it.backdrop||"",overview:it.overview||"",url:it.url||"",player:it.player||"",type:it.type||"video",kind:kind||it.kind||"",duration:it.duration||0,position:it.position||0});
    save();RW.haptic();
  }
  function setOrder(ids){var all=(st.p.order||[]).filter(function(id){return ids.indexOf(id)<0;});st.p.order=ids.concat(all);save();}
  function askLink(){
    if(inner.querySelector(".tv-link"))return;var box=RW.el("div","tv-link");box.innerHTML='<form class="tv-form"><h2>'+txt("Play a link")+'</h2><label>'+txt("Video or HLS URL")+'<input type="url" name="url" required placeholder="https://"></label><p>'+txt("Use a direct media URL. Subscription services open in their own website.")+'</p><button type="submit" class="tv-btn primary">'+txt("Play")+'</button></form><button type="button" class="tv-link-bg" data-tv-act="cancelLink" aria-label="'+txt("Cancel")+'"></button>';
    inner.appendChild(box);box.addEventListener("click",function(e){if(e.target===box||e.target.closest("[data-tv-act=cancelLink]"))box.remove();});
    box.querySelector("form").addEventListener("submit",function(e){e.preventDefault();var u=T.url(e.target.elements.url.value);if(!u)return;box.remove();play(u,tr("Video"));});
  }
  function loadChannels(){
    st.status="";st.group="";st.query="";st.limit=60;st.channels=[];var s=st.source,n=++st.seq;
    if(s.id==="import"){st.channels=imports;render();return;}
    st.busy=true;render();T.request(s.url).then(function(raw){if(n!==st.seq||layer.closing)return;st.channels=T.parsePlaylist(raw,s.url);st.busy=false;if(!st.channels.length)st.status=tr("No playable channel URLs found.");render();}).catch(function(){if(n!==st.seq||layer.closing)return;st.busy=false;st.status=tr("Could not load the playlist.");render();});
  }
  function sourcesOf(live){return st.p.sources.filter(function(s){return live?/^(playlist|stream)$/.test(s.type):!/^(playlist|stream)$/.test(s.type);});}
  function source(s){
    if(!s)return;if(s.type==="website"){openURL(s.url);return;}if(s.type==="stream"){play(s.url,s.name);return;}
    st.seq++;st.source=s;st.tab=s.type==="playlist"?"live":"library";st.status="";st.path=[];st.items=[];st.channels=[];st.query="";st.next=null;st.busy=false;S.scrollTop=0;
    if(s.type==="playlist")loadChannels();else if(sessions[s.id])loadServer(null,0);else openSheet("connect",{source:s});
  }
  function loadServer(parent,start){
    var s=st.source,c=sessions[s.id],n=++st.seq;if(!c){render();return;}
    st.busy=true;st.status="";if(!start){st.items=[];st.next=null;}render();
    T.serverItems(s,c.key,c.user,parent,start).then(function(r){if(n!==st.seq||layer.closing)return;st.items=start?st.items.concat(r.items):r.items;if(st.items.some(browsable))recent[s.id]=mergeVideos(recent[s.id]||[],st.items.filter(browsable),80);st.next=r.next;st.busy=false;render();},function(e){if(n!==st.seq||layer.closing)return;st.busy=false;st.status=(e&&e.message)||tr("Could not load this library.");render();});
  }
  function loadHA(refresh){
    var n=++st.seq,top=st.haPath.length?st.haPath[st.haPath.length-1]:null;st.busy=true;st.status="";st.ha=[];render();
    H.haBrowse(top,refresh).then(function(items){if(n!==st.seq||layer.closing)return;st.ha=items;rememberHA(items);st.busy=false;render();},function(){if(n!==st.seq||layer.closing)return;st.busy=false;st.status=tr("Home Assistant media is unavailable.");render();});
  }
  function seedHA(){
    H.haBrowse(null,false).then(function(items){if(layer.closing)return;homeHA=items||[];homeFolders=homeHA.filter(function(i){return i.folder&&!/music|audio|image|photo|camera|radio|podcast/i.test(i.sub+" "+i.title);});rememberHA(homeHA);
      if(st.tab==="home"&&!st.sheet&&!st.video)render();
      var queue=homeFolders.filter(function(i){return !/music|audio|image|photo|camera|radio|podcast/i.test(i.sub+" "+i.title);}).slice(0,4).map(function(i){return {it:i,depth:1};}),visited=Object.create(null),budget=6;
      function next(){if(layer.closing)return;if(!queue.length||budget<=0){if(st.tab==="home"&&!st.sheet&&!st.video)render();return;}var row=queue.shift(),key=(row.it.player||"")+":"+row.it.id;if(visited[key])return next();visited[key]=true;budget--;
        H.haBrowse(row.it,false).then(function(children){if(layer.closing)return;children=children||[];rememberHA(children);if(row.depth<2)children.filter(function(i){return i.folder&&!/music|audio|image|photo|camera|radio|podcast/i.test(i.sub+" "+i.title);}).slice(0,2).forEach(function(i){queue.push({it:i,depth:row.depth+1});});next();},function(){next();});
      }next();
    },function(){});
  }
  S.addEventListener("scroll",function(){if(!st.scrollT){st.scrollT=setTimeout(function(){st.scrollT=0;drawHead();},80);}} ,{passive:true});
  layer.down=function(p,t){if(st.video||inner.querySelector(".tv-link")||st.sheet)return null;return H.edgeClose(layer)(p,t);};
  layer.willClose=function(){st.seq++;clearTimeout(st.clockT);if(st.video)st.video.close();};
  layer.update=function(){if(st.tab==="home"&&!st.sheet&&!st.video&&videoSignature(H.currentVideo?H.currentVideo():null)!==lastVideoSignature)render();};
  layer.askLink=askLink;layer.play=function(u){play(u,tr("Video"));};layer.tvState=st;
  render();tick();seedHA();
 };
})();
