/* News. Scope saved content to the current display and guest state. */
(function(){
  "use strict";
  var R=window.RW,A=R.App,tr=R.tr,esc=R.esc,N=R.News={sources:[],cache:null};
  var pending=null, epoch=0;
  function guest(){return R.Access && R.Access.restricted();}
  function key(k){return (guest()?"guest.":"")+k;}
  function get(k){var a=R.load(key(k),[]);return Array.isArray(a)?a:[];}
  function put(k,v){R.save(key(k),v);return JSON.stringify(R.load(key(k),null))===JSON.stringify(v);}
  N.allowed=function(){return !guest() || R.Access.can("news");};
  N.selectedIds=function(){return get("newsSources");};
  N.savedIds=function(){return get("newsSaved");};
  N.forget=function(){epoch++;pending=null;N.cache=null;N.sources=[];};
  N.saveSelection=function(ids){
    if(!N.allowed() || !put("newsSources",ids.slice()))return false;
    put("newsPicked",true);epoch++;pending=null;N.cache=null;return true;
  };
  N.loadCatalog=function(cb){
    var e=epoch;
    if(N.sources.length)return cb(N.sources);
    R.xhrGet("news/catalog",function(o){
      if(epoch!==e||!N.allowed())return;
      N.sources=o&&o.sources||[];cb(N.sources);
    });
  };
  function savedItems(items){
    var index=Object.create(null);
    get("newsClips").concat(items).forEach(function(s){index[s.id]=s;});
    return N.savedIds().map(function(id){return index[id];}).filter(Boolean);
  }
  function bookmark(s,items){
    var ids=N.savedIds(),i=ids.indexOf(s.id),clips=savedItems(items).filter(function(x){return x.id!==s.id;});
    if(i<0){ids.unshift(s.id);clips.unshift(s);}else ids.splice(i,1);
    var old=get("newsClips");
    if(!put("newsClips",clips.slice(0,200)))return false;
    if(!put("newsSaved",ids.slice(0,200))){put("newsClips",old);return false;}
    return true;
  }
  N.stories=function(cb,force){
    if(!N.allowed())return;
    var ids=N.selectedIds(),k=key(ids.join(",")),e=epoch;
    function serve(data,offline){
      if(e!==epoch||!N.allowed()||k!==key(N.selectedIds().join(",")))return;
      var ha=R.M&&R.M.newsStories?R.M.newsStories().map(function(s){
        return {id:"ha:"+(s.link||s.title),title:s.title,summary:s.summary,publisher:s.source,link:s.link,ha:true,published:s.date?s.date.getTime()/1000:null};
      }):[];
      var seen=Object.create(null),items=(data.items||[]).concat(ha).filter(function(x){
        var id=(x.link||x.title||"").toLowerCase();if(!id||seen[id])return false;seen[id]=true;return true;
      }).sort(function(a,b){return (b.published||0)-(a.published||0);});
      var sources=data.sources||{},stale=offline||Object.keys(sources).some(function(id){return sources[id].stale||!sources[id].ok;});
      cb(items,{stale:stale});
    }
    if(!ids.length||!R.newsCatalogue)return serve({});
    if(!force&&N.cache&&N.cache.key===k&&Date.now()-N.cache.time<300000)return serve(N.cache.data);
    if(pending&&pending.key===k){pending.wait.push(serve);return;}
    var req=pending={key:k,wait:[serve]};
    R.xhrGet("news/stories?sources="+encodeURIComponent(ids.join(","))+(force?"&refresh=1":""),function(data){
      if(pending!==req||e!==epoch)return;
      pending=null;
      var fail=!data||!Array.isArray(data.items);
      if(!fail)N.cache={key:k,time:Date.now(),data:data};
      req.wait.forEach(function(fn){fn(N.cache&&N.cache.key===k?N.cache.data:{},fail);});
    });
  };
  var paths={close:"M6 6L18 18M18 6L6 18",back:"M15 5L8 12L15 19",save:"M6 4Q6 3 7 3H17Q18 3 18 4V21L12 17L6 21Z",refresh:"M20 10A8 8 0 1 0 19 16M20 4V10H14",plus:"M5 12H19M12 5V19",check:"M4 12L10 18L20 6",next:"M9 5L16 12L9 19"};
  function icon(k){return '<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[k]+'"/></svg>';}
  function btn(id,label,glyph){return '<button type="button" data-do="'+id+'" aria-label="'+esc(tr(label))+'">'+(glyph?icon(glyph):esc(tr(label)))+'</button>';}
  function pic(s){
    if(!s.image||!/^\/?news\/image\?u=/.test(s.image))return "";
    return '<img loading="lazy" decoding="async" alt="" src="'+esc(s.image.replace(/^\//,"")+"&display="+encodeURIComponent(R.Access?R.Access.display:""))+'">';
  }
  function stamp(s){
    if(!s.published)return "";
    var minutes=Math.max(0,Math.floor((Date.now()/1000-s.published)/60));
    return " · "+(minutes<1?tr("Just now"):minutes<60?minutes+" "+tr("min ago"):minutes<1440?Math.floor(minutes/60)+" "+tr("h ago"):new Date(s.published*1000).toLocaleDateString(R.locale,{month:"short",day:"numeric"}));
  }
  function page(inner,layer){
    var root=R.el("section","hn"+(R.Appearance&&R.Appearance.dark()?" dark":""));
    inner.appendChild(root);layer.down=function(){return null;};
    var tab="today",list=[],items=[],meta={},scope="",draft,active=-1,oldScroll=0,closed=false,seq=0;
    layer.didClose=function(){closed=true;};
    function find(q){return root.querySelector(q);}
    function bar(left,middle,right){
      root.innerHTML='<header>'+left+'<div>'+middle+'</div><aside>'+right+'</aside></header><div class="hn-message" role="status"></div><div class="hn-body"></div>';
    }
    function msg(t){find(".hn-message").textContent=t?tr(t):"";}
    function pick(){
      seq++; draft=N.selectedIds().slice();
      bar(btn("cancel","Cancel"),esc(tr("Choose Publishers")),btn("done","Done"));
      var box=find(".hn-body");box.classList.add("hn-pick");
      box.innerHTML='<div class="hn-filters"><input type="search" placeholder="'+esc(tr("Search publishers"))+'"><select aria-label="'+esc(tr("Languages"))+'"></select><select aria-label="'+esc(tr("Regions"))+'"></select><select aria-label="'+esc(tr("Category"))+'"></select></div><div class="hn-count"></div><div class="hn-options"></div>';
      find('[data-do=done]').disabled=true;
      msg("Loading…");
      N.loadCatalog(function(sources){
        if(closed||!draft)return;
        msg(sources.length?"":"Unable to load publishers");
        find('[data-do=done]').disabled=!sources.length;
        var input=find("input"),selects=root.querySelectorAll("select"),fields=["language","region","category"];
        function draw(){
          var q=input.value.toLowerCase().trim();
          var visible=sources.filter(function(s){
            return ((s.name+" "+s.publisher+" "+tr(s.category||"")).toLowerCase().indexOf(q)>=0)&&fields.every(function(f,i){return !selects[i].value||s[f]===selects[i].value;});
          });
          find(".hn-count").textContent=draft.length+" "+tr("selected");
          find(".hn-options").innerHTML=visible.map(function(s){
            var on=draft.indexOf(s.id)>=0;
            return '<button type="button" data-src="'+esc(s.id)+'" aria-pressed="'+on+'"><span><b dir="auto">'+esc(s.name)+'</b><small>'+esc([tr(s.category||""),(s.language||"").toUpperCase(),tr(s.region||"")].filter(Boolean).join(" · "))+'</small></span>'+icon(on?"check":"plus")+'</button>';
          }).join("")||'<p>'+esc(tr("No publishers match"))+'</p>';
        }
        fields.forEach(function(f,i){
          var a=selects[i];a.add(new Option(a.getAttribute("aria-label"),""));
          sources.forEach(function(s){if(s[f]&&!Array.prototype.some.call(a.options,function(o){return o.value===s[f];}))a.add(new Option(i?tr(s[f]):s[f].toUpperCase(),s[f]));});
          a.onchange=draw;
        });
        input.oninput=draw;draw();
      });
    }
    function load(force){
      var job=++seq;
      draft=null;active=-1;scope="";
      draw();msg("Loading…");
      N.stories(function(data,m){if(closed||job!==seq)return;if(active>=0)return;items=data;meta=m;draw();if(N.target){var k=list.findIndex(function(s){return s.id===N.target;});N.target=null;if(k>=0)read(k);}},force);
    }
    function saveBtn(s,i){
      var on=N.savedIds().indexOf(s.id)>=0;
      return '<button type="button" class="hn-mark" data-save="'+i+'" aria-label="'+esc(tr("Save story"))+'" aria-pressed="'+on+'">'+icon("save")+'</button>';
    }
    function row(s,i){
      return '<article class="'+(s.image?"":"plain")+'"><button type="button" data-story="'+i+'">'+pic(s)+'<div class="hn-copy"><strong>'+esc(s.publisher||"")+'</strong><h2 dir="auto">'+esc(s.title)+'</h2>'+(s.summary?'<p dir="auto">'+esc(s.summary)+'</p>':'')+'<small>'+esc(stamp(s).slice(3))+'</small></div></button>'+saveBtn(s,i)+'</article>';
    }
    function draw(){
      var tabs=[["today","Today"],["following","Following"],["saved","Saved"]].map(function(t){return '<button type="button" data-tab="'+t[0]+'" aria-pressed="'+(tab===t[0])+'">'+esc(tr(t[1]))+'</button>';}).join("");
      bar(btn("close","Close","close"),tabs,btn("refresh","Refresh","refresh")+btn("pick","Manage Sources","plus"));
      var b=find(".hn-body");b.classList.add("hn-scroll");
      var title=tab==="today"?"News":tab==="saved"?"Saved":"Following";
      var date=new Date().toLocaleDateString(R.locale,{weekday:"long",month:"long",day:"numeric"});
      var h='<div class="hn-wrap"><div class="hn-title"><h1>'+esc(tr(title))+'</h1><span>'+esc(date)+'</span></div>';
      var ids=N.selectedIds();
      if(tab==="following"){
        h+='<div class="hn-strip">'+btn("pick","Manage Sources")+[""].concat(ids).map(function(id){
          var src=N.sources.filter(function(s){return s.id===id;})[0];
          return '<button data-channel="'+esc(id)+'" aria-pressed="'+(scope===id)+'">'+esc(id?(src?src.name+" · "+tr(src.category||src.region||""):id):tr("All"))+'</button>';
        }).join("")+'</div>';
      }
      list=tab==="saved"?savedItems(items):tab==="following"?items.filter(function(s){return !s.ha&&(!scope||s.source===scope);}):items.slice();
      if(tab==="today"){
        var hero=list.slice(0,6).findIndex(function(s){return s.image;});
        if(hero>0)list.unshift(list.splice(hero,1)[0]);
      }
      if(list.length){
        h+='<div class="hn-grid"></div>';
        if(list.length>18)h+=btn("more","Show More");
      }else h+='<div class="hn-empty">'+esc(tr(tab==="saved"?"No saved stories":"No headlines yet. Choose publishers in Manage Sources."))+(tab==="saved"?"":btn("pick","Manage Sources"))+'</div>';
      b.innerHTML=h+'</div>';
      if(list.length)more();
      if(meta.stale&&tab!=="saved")msg("Showing the last headlines fetched — a publisher or the connection is unavailable.");
    }
    function more(){
      var grid=find(".hn-grid"),offset=grid.children.length;
      grid.insertAdjacentHTML("beforeend",list.slice(offset,offset+18).map(function(s,i){return row(s,offset+i);}).join(""));
      if(grid.children.length>=list.length&&find('[data-do=more]'))find('[data-do=more]').remove();
    }
    function read(i){
      active=i;var s=list[i];
      bar(btn("back","Back","back"),esc(s.publisher||""),saveBtn(s,i));
      var url=/^https?:\/\//i.test(s.link||"")?s.link:null;
      find(".hn-body").innerHTML='<div class="hn-scroll"><div class="hn-reader"><strong>'+esc(s.publisher||"")+esc(stamp(s))+'</strong><h1 dir="auto">'+esc(s.title)+'</h1>'+pic(s)+'<p dir="auto">'+esc(s.summary||"")+'</p>'+(url?'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(tr("Read full story"))+' ↗</a>':"")+'<footer>'+(i?btn("prev","Previous","back"):"")+(i+1<list.length?btn("next","Next","next"):"")+'</footer></div></div>';
    }
    function back(){
      var n=active;active=-1;draw();
      while(find('[data-do=more]')&&find('.hn-grid').children.length<=n)more();
      find(".hn-scroll").scrollTop=oldScroll;
    }
    root.addEventListener("error",function(e){if(e.target.tagName==="IMG"){var a=e.target.closest("article");if(a)a.classList.add("plain");e.target.remove();}},true);
    root.addEventListener("click",function(e){
      var b=e.target.closest("button");if(!b||!N.allowed())return;
      e.stopPropagation();
      var op=b.dataset.do;
      if(b.hasAttribute("data-src")){
        var id=b.dataset.src,i=draft.indexOf(id);
        if(i<0)draft.push(id);else draft.splice(i,1);
        b.setAttribute("aria-pressed",String(i<0));b.querySelector("svg").outerHTML=icon(i<0?"check":"plus");
        find(".hn-count").textContent=draft.length+" "+tr("selected");return;
      }
      if(b.dataset.tab){tab=b.dataset.tab;scope="";draw();return;}
      if(b.hasAttribute("data-channel")){scope=b.dataset.channel;draw();return;}
      if(b.dataset.save!=null){
        var idx=+b.dataset.save;
        if(!bookmark(list[idx],items)){msg("Could not save changes");return;}
        if(active<0&&tab==="saved")draw();else b.setAttribute("aria-pressed",String(b.getAttribute("aria-pressed")!=="true"));
        return;
      }
      if(b.dataset.story!=null){oldScroll=find(".hn-scroll").scrollTop;read(+b.dataset.story);return;}
      if(op==="close")layer.close();
      if(op==="pick")pick();
      if(op==="cancel"){draft=null;load(false);}
      if(op==="done"){
        if(!N.saveSelection(draft)){msg("Could not save changes");return;}
        items=[];meta={};tab="today";load(false);
      }
      if(op==="refresh")load(true);
      if(op==="more")more();
      if(op==="back")back();
      if(op==="next")read(active+1);
      if(op==="prev")read(active-1);
    });
    var x,y;
    root.addEventListener("touchstart",function(e){x=e.touches[0].clientX;y=e.touches[0].clientY;},{passive:true});
    root.addEventListener("touchend",function(e){
      if(active<0||!e.changedTouches.length)return;
      var dx=e.changedTouches[0].clientX-x,dy=e.changedTouches[0].clientY-y;
      if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*2){
        if(dx<0&&active+1<list.length)read(active+1);else if(dx>0&&active)read(active-1);
      }
    },{passive:true});
    if(R.newsCatalogue&&!N.selectedIds().length&&!R.load(key("newsPicked"),false))pick();
    else {load(false);if(R.newsCatalogue)N.loadCatalog(function(){if(!closed&&!draft&&active<0&&tab==="following")draw();});}
  }
  A.screens.news=[page,"#151517",false];
  R.registerApp("news",{open:function(r){if(N.allowed())A.openScreen("news",r||null);else R.Access.deny("news");}});
  R.registerWidget("news", {
    title: R.tr("News"),
    draw: function (el) {
      var m = Math.min(R.W, R.H);
      el.innerHTML = '<div style="height:100%;display:flex;flex-direction:column;justify-content:center;padding:0 ' + R.px(m * 0.03) + ';background:rgb(18,18,18);color:#fff;border-radius:' + R.px(m * 0.02) + '"><div class="ell" style="font-size:' + R.px(m * 0.016) + ';color:rgb(255,115,115);font-weight:700">' + R.tr("News") + '</div><div class="mx-clamp" id="hv-news-w" style="font-size:' + R.px(m * 0.02) + ';font-weight:600;-webkit-line-clamp:3;margin-top:' + R.px(m * 0.008) + '">' + R.tr("Choose publishers in the News app.") + '</div></div>';
      if (!N.allowed()) return;
      N.stories(function (items) {
        var w = el.querySelector("#hv-news-w");
        if (w && items.length) w.textContent = items[0].title;
      });
    },
    open: function () { if (N.allowed()) R.openApp("news", null); }
  });
})();
