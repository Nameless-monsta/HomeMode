/* Live HA entity inventory, including entities without a dedicated Home tile. */
(function () {
  "use strict";
  var RW = window.RW, H = RW.Home;
  function state(st) { return st.hvInventory || (st.hvInventory = { query: "", page: 0 }); }
  function listing(st) {
    var v = state(st), q = v.query.toLowerCase(), U = RW.SettingsUI, S = U.S, esc = RW.esc, px = RW.px;
    var ids = Object.keys(H.states || {}).filter(function(id) {
      var a = H.states[id].attributes || {}, area = H.areas.byEntity[id] || "Unassigned";
      return (id + " " + (a.friendly_name || "") + " " + area).toLowerCase().indexOf(q) >= 0;
    }).sort();
    var max = 50, pages = Math.max(1, Math.ceil(ids.length/max));
    v.page = Math.max(0, Math.min(v.page, pages - 1));
    var rows = ids.slice(v.page*max,(v.page+1)*max).map(function(id,i) {
      var e = H.states[id], a = e.attributes || {}, area = H.areas.byEntity[id] || "Unassigned";
      var val = String(e.state) + (a.unit_of_measurement ? " " + a.unit_of_measurement : "");
      return (i ? U.sep() : "") + U.line('<span class="st-tx2 hv-inventory-name"><span style="font-size:'+px(S.text)+';white-space:normal">'+esc(a.friendly_name || id)+'</span><span class="hv-inventory-id" style="font-size:'+px(15)+';color:'+S.grey+';overflow-wrap:anywhere">'+esc(id+" · "+area)+'</span></span><span class="hv-inventory-value" style="font-size:'+px(18)+';color:'+S.grey+'">'+esc(val)+'</span>', "", 68);
    }).join("");
    return U.group(ids.length + " matching entities · page " + (v.page+1) + " of " + pages, rows || U.line(U.label("No matching entities")), null) +
      U.group(null, (v.page>0 ? U.action("Previous page","hv-inventory-prev") : "") + (v.page>0 && v.page+1<pages ? U.sep() : "") + (v.page+1<pages ? U.action("Next page","hv-inventory-next") : ""), null);
  }
  function build(st) {
    var U=RW.SettingsUI,V=state(st);
    return U.group(null, U.line('<input type="search" class="st-input hv-inventory-search" placeholder="Search entities, rooms or devices" aria-label="Search live entities" style="width:100%;font-size:'+RW.px(20)+'" value="'+RW.esc(V.query)+'">'), "Live Home Assistant registry and state. Devices without dedicated controls are shown here as read-only entities.") + '<div class="hv-inventory-results">'+listing(st)+'</div>';
  }
  RW.registerSettingsPage({id:"inventory",title:"Live Entities",symbol:"square.grid.2x2.fill",tint:"#637b99",after:"home",keywords:"devices entities registry sensors live inventory",build:build,onClick:function(e,st){
    var el=e.target.closest && e.target.closest("[data-act]");
    if(!el) return false;
    var a=el.getAttribute("data-act");
    if(a!=="hv-inventory-prev" && a!=="hv-inventory-next")return false;
    state(st).page += a==="hv-inventory-next"?1:-1;
    return true;
  }});
  document.addEventListener("input",function(e){
    if(!e.target.classList || !e.target.classList.contains("hv-inventory-search"))return;
    var layer=RW.Settings.layer();
    if(!layer || !layer.settings)return;
    var st=layer.settings,v=state(st);v.query=e.target.value;v.page=0;
    var list=layer.inner.querySelector(".hv-inventory-results");if(list)list.innerHTML=listing(st);
  });
})();
