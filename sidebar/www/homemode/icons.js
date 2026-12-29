/* HomeMode logo in HA's 24-unit icon grid. Winding reverses inside the bezel. */
(function (win) {
  "use strict";
  var path = "M5.5 1H18.5A4 4 0 0 1 22.5 5V17.5A4 4 0 0 1 18.5 21.5H16.5V23A1 1 0 0 1 15.5 24H8.5A1 1 0 0 1 7.5 23V21.5H5.5A4 4 0 0 1 1.5 17.5V5A4 4 0 0 1 5.5 1Z M5.5 3A2 2 0 0 0 3.5 5V17.5A2 2 0 0 0 5.5 19.5H18.5A2 2 0 0 0 20.5 17.5V5A2 2 0 0 0 18.5 3Z";
  function getIcon(name) {
    return Promise.resolve(name === "logo" ? {path:path,viewBox:"0 0 24 24"} : null);
  }
  var icons = win.customIcons = win.customIcons || {};
  var legacy = win.customIconsets = win.customIconsets || {};
  icons.homemode = {
    getIcon:getIcon,
    getIconList:function () { return Promise.resolve([{name:"logo",keywords:["HomeMode"]}]); }
  };
  legacy.homemode = getIcon;
  // Match the panel row even when HA has already resolved the icon to an empty path.
  if (!win.document) return;
  var svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="'+path+'"/></svg>';
  var mask='url("data:image/svg+xml,'+encodeURIComponent(svg)+'") center / contain no-repeat';
  function paint(icon){
    if(!icon || !icon.style) return;
    icon.style.webkitMask=mask;
    icon.style.mask=mask;
    icon.style.backgroundColor="currentColor";
    icon.style.display="inline-flex";
    icon.style.width=icon.style.height="24px";
    icon.style.flex="0 0 24px";
    icon.style.visibility="visible";
  }
  function refresh(root){
    Array.prototype.forEach.call(root.querySelectorAll('ha-icon,ha-svg-icon,[id^="sidebar-panel-"]'),function(node){
      if(node.icon==="homemode:logo" || node.getAttribute("icon")==="homemode:logo") paint(node);
      if(!node.id || node.id.indexOf("sidebar-panel-")!==0) return;
      var label=node.querySelector(".item-text");
      if(!/[-_]homeview_os$/.test(node.id) && !(label && label.textContent.trim()==="HomeMode")) return;
      var slot=node.querySelector('[slot="start"]');
      if(!slot){
        slot=win.document.createElement("span");
        slot.setAttribute("slot","start");
        slot.setAttribute("aria-hidden","true");
        node.prepend(slot);
      }
      paint(slot);
    });
  }
  var watching=null;
  function locate(){
    var shell=win.document.querySelector("home-assistant");
    var main=shell && shell.shadowRoot && shell.shadowRoot.querySelector("home-assistant-main");
    var sidebar=main && main.shadowRoot && main.shadowRoot.querySelector("ha-sidebar");
    var root=sidebar && (sidebar.shadowRoot || sidebar);
    if(!root || root===watching) return;
    watching=root;
    refresh(root);
    if(win.MutationObserver){
      if(win.__hmPanelWatch) win.__hmPanelWatch.disconnect();
      win.__hmPanelWatch=new win.MutationObserver(function(){refresh(root);});
      win.__hmPanelWatch.observe(root,{childList:true,subtree:true});
    }
  }
  [0,400,1500,4000,10000,20000].forEach(function(delay){win.setTimeout(locate,delay);});
  if(win.addEventListener) win.addEventListener("location-changed",locate);
})(function(){
  // When opened inside same-origin HA ingress, also register on the host for this session.
  try {
    if(window.parent && window.parent!==window && window.parent.document.querySelector("home-assistant")) return window.parent;
  } catch(ignore) {}
  return window;
}());
