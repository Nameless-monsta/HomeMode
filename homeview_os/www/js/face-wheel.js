/* HomeMode shared selection wheel. Native overflow works on legacy WebKit;
   the fixed focus window is never a child of the scrolling content. */
(function(root,factory){var api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RW.FaceWheel=api;})(typeof window!=='undefined'?window:this,function(){
  'use strict';
  function clamp(i,n){return Math.max(0,Math.min(Math.max(0,n-1),i));}
  function indexAt(top,pitch,n){return clamp(Math.round(top/Math.max(1,pitch)),n);}
  function reduced(){return document.documentElement.classList.contains('reduce')||!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);}
  function mount(box,selector,o){
    o=o||{};var nodes=Array.prototype.slice.call(box.querySelectorAll(selector));if(!nodes.length)return null;
    var extras=o.footer?Array.prototype.slice.call(box.querySelectorAll(o.footer)):[],RW=window.RW;
    // Existing choice DOM/event handlers are preserved, including delegated actions.
    var outer=RW.el('div','hf-wheel '+(o.color?'hf-wheel-color':'hf-wheel-choice')),
      viewport=RW.el('div','hf-wheel-scroll'),track=RW.el('div','hf-wheel-track'),focus=RW.el('div','hf-wheel-focus'),caption=RW.el('div','hf-wheel-caption'),footer=RW.el('div','hf-wheel-footer');
    var start=nodes.findIndex(function(n){return n.getAttribute('aria-pressed')==='true';});
    var selected=start<0?0:start, nearest=-1,pitch=1,dead=false,timeout=null,program=0,dispatch=false,touching=false;
    var size=box.getBoundingClientRect(),width=size.width||parseFloat(box.style.width)||100,height=size.height||parseFloat(box.style.height)||200;
    var row=Math.max(44,Math.min(o.color?60:100,width-12,height*.28)), art=o.color?Math.min(52,row-8):row-6;
    // Text choices have a lower pitch; visual cards retain generous targets.
    if(o.text){row=Math.max(44,Math.min(66,height*.25));art=row-8;}
    pitch=row+8;
    // The visible focus marker follows the actual option geometry plus a small
    // consistent gap: a circle around colour swatches, a tight rounded square
    // around square artwork, a compact pill for text choices. The clickable
    // row keeps its own generous size; only the outline is artwork-sized.
    var GAP=o.color?5:6;
    var focusW,focusH,focusR;
    if(o.color){focusW=focusH=art+2*GAP;focusR='50%';}
    else if(o.text){focusW=Math.max(96,width-16);focusH=row+2*GAP-4;focusR=Math.round(focusH/2)+'px';}
    else{focusW=focusH=art+2*GAP;focusR=(12+GAP)+'px';}
    nodes.forEach(function(n,i){
      n.classList.add('hf-wheel-item');n.style.setProperty('--hf-wheel-row',row+'px');n.style.setProperty('--hf-wheel-art',art+'px');n.style.setProperty('--hf-wheel-pitch',pitch+'px');
      n.setAttribute('data-wheel-index',i);if(n.tagName!=='BUTTON'){n.setAttribute('role','button');}
      n.tabIndex=i===selected?0:-1;track.appendChild(n);
    });
    extras.forEach(function(n){footer.appendChild(n);});box.innerHTML='';box.classList.add('hf-wheel-panel');
    outer.appendChild(viewport);viewport.appendChild(track);outer.appendChild(focus);outer.appendChild(caption);box.appendChild(outer);if(extras.length)box.appendChild(footer);
    outer.style.setProperty('--hf-wheel-row',row+'px');outer.style.setProperty('--hf-wheel-art',art+'px');outer.style.setProperty('--hf-wheel-pitch',pitch+'px');
    outer.style.setProperty('--hf-wheel-focus-w',focusW+'px');outer.style.setProperty('--hf-wheel-focus-h',focusH+'px');outer.style.setProperty('--hf-wheel-focus-r',focusR);
    focus.setAttribute('aria-hidden','true');caption.setAttribute('aria-live','polite');caption.setAttribute('aria-atomic','true');viewport.setAttribute('role','group');viewport.setAttribute('aria-label',o.label||RW.tr('Options'));
    function position(i,animate){var y=i*pitch;program=Date.now()+(animate&&!reduced()?420:100);if(animate&&!reduced()&&viewport.scrollTo){try{viewport.scrollTo({top:y,behavior:'smooth'});return;}catch(e){}}viewport.scrollTop=y;}
    function paint(i, announce){if(nearest!==i){var previous=nearest;nearest=i;for(var j=0;j<nodes.length;j++){if(previous>=0&&Math.abs(j-previous)>1&&Math.abs(j-i)>1)continue;
      var d=Math.abs(j-i),near=d===0;RW.toggleClass(nodes[j],'hf-wheel-near',near);RW.toggleClass(nodes[j],'hf-wheel-neighbor',d===1);nodes[j].tabIndex=near?0:-1;
    }}if(announce)caption.textContent=nodes[i].getAttribute('aria-label')||nodes[i].getAttribute('title')||nodes[i].textContent.trim();}
    function apply(i,animate,focusItem){if(dead)return;clearTimeout(timeout);i=clamp(i,nodes.length);var changed=i!==selected;selected=i;start=i;paint(i,true);position(i,animate);
      if(changed){nodes.forEach(function(n,j){n.setAttribute('aria-pressed',j===i?'true':'false');});dispatch=true;try{nodes[i].dispatchEvent(new MouseEvent("click",{bubbles:true,cancelable:true}));}finally{dispatch=false;}}
      if(focusItem&&!dead){try{nodes[i].focus({preventScroll:true});}catch(e){nodes[i].focus();}}
    }
    function settle(){clearTimeout(timeout);timeout=setTimeout(function(){if(dead||touching)return;if(Date.now()<program){settle();return;}apply(indexAt(viewport.scrollTop,pitch,nodes.length),true,false);},125);}
    function scroll(){if(dead||Date.now()<program)return;paint(indexAt(viewport.scrollTop,pitch,nodes.length),false);if(!touching)settle();}
    function gesture(){program=0;clearTimeout(timeout);}
    viewport.addEventListener('scroll',scroll,{passive:true});
    var drag=null,blockUntil=0;
    function slide(top){
      viewport.scrollTop=Math.max(0,Math.min(top,pitch*(nodes.length-1)));
      paint(indexAt(viewport.scrollTop,pitch,nodes.length),true);
    }
    function stopBubble(e){e.stopPropagation();}
    // Keep the global page swipe recogniser out of the wheel.
    ['mousedown','touchstart','touchmove','touchend','touchcancel'].forEach(function(type){
      viewport.addEventListener(type,stopBubble,{passive:true});
    });
    viewport.addEventListener('wheel',function(e){
      if(e.ctrlKey)return;gesture();if(!e.deltaY)return;
      e.preventDefault();e.stopPropagation();
      var unit=e.deltaMode===1?pitch/3:e.deltaMode===2?viewport.clientHeight:1;
      slide(viewport.scrollTop+e.deltaY*unit);
      settle();
    },{passive:false});
    if(window.PointerEvent){
      viewport.style.touchAction='none';
      viewport.addEventListener('pointerdown',function(e){
        if(dead||drag||e.button!==0)return;
        gesture();blockUntil=0;touching=true;
        drag={id:e.pointerId,y:e.clientY,top:viewport.scrollTop,moved:false};
      });
      viewport.addEventListener('pointermove',function(e){
        if(!drag||drag.id!==e.pointerId)return;
        var dy=drag.y-e.clientY;
        if(!drag.moved){
          if(Math.abs(dy)<4)return;
          drag.moved=true;
          try{viewport.setPointerCapture(drag.id);}catch(ignore){}
        }
        e.preventDefault();
        slide(drag.top+dy);
      });
      function release(e){
        if(!drag||drag.id!==e.pointerId)return;
        var moved=drag.moved;drag=null;touching=false;
        if(moved){
          blockUntil=Date.now()+380;
          apply(indexAt(viewport.scrollTop,pitch,nodes.length),true,false);
        }
      }
      ['pointerup','pointercancel','lostpointercapture'].forEach(function(type){viewport.addEventListener(type,release);});
    }else{
      viewport.addEventListener('touchstart',function(){touching=true;gesture();},{passive:true});
      function endTouch(){touching=false;settle();}
      viewport.addEventListener('touchend',endTouch,{passive:true});
      viewport.addEventListener('touchcancel',endTouch,{passive:true});
    }
    viewport.addEventListener('click',function(e){if(dispatch)return;if(Date.now()<blockUntil&&e.detail!==0){e.preventDefault();e.stopPropagation();return;}var n=e.target.closest&&e.target.closest('[data-wheel-index]');if(!n)return;e.preventDefault();e.stopPropagation();apply(+n.getAttribute('data-wheel-index'),true,e.detail===0);},true);
    viewport.addEventListener('keydown',function(e){var i=nearest,key=e.key;if(Date.now()<program)i=selected;if(key==='ArrowUp'||key==='ArrowLeft')i--;else if(key==='ArrowDown'||key==='ArrowRight')i++;else if(key==='Home')i=0;else if(key==='End')i=nodes.length-1;else if(key==='Enter'||key===' ')i=nearest;else return;e.preventDefault();e.stopPropagation();apply(i,true,true);});
    // The first and last options also reach the exact same fixed center.
    function measure(){if(dead)return;var h=viewport.clientHeight||height;track.style.paddingTop=track.style.paddingBottom=Math.max(0,(h-pitch)/2)+'px';position(selected,false);paint(selected,true);}
    measure();
    return {dispose:function(){dead=true;clearTimeout(timeout);},focus:function(i){apply(i,true,false);},flush:function(){if(!dead&&Date.now()>=program)apply(indexAt(viewport.scrollTop,pitch,nodes.length),false,false);},measure:measure,index:function(){return selected;}};
  }
  return {mount:mount,indexAt:indexAt,direction:function(from,to){return to===from?0:to>from?1:-1;}};
});
