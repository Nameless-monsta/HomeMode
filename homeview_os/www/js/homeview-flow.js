/* HomeMode — renders the user's supplied Flow SVG kit in the local dashboard.
   Geometry is imported unchanged. The lighting, layout and controls are HomeMode's. */
(function(root,factory){
  var art=factory(typeof module==="object"&&module.exports?require("./homeview-flow-kit.js"):root.RW.FlowKit);
  if(typeof module==="object"&&module.exports)module.exports=art;else root.RW.FlowArt=art;
})(typeof window!=="undefined"?window:this,function(kit){
  "use strict";
  var glyphs=kit.glyphs, themes=kit.themes, white=[248,253,255], dark=[7,10,19];
  Object.assign(themes,{"smoke": {"name": "Smoke", "a": "#685556", "b": "#aa9e9a", "bg": "#998f8f"}, "blush": {"name": "Blush", "a": "#a05562", "b": "#e5c4ba", "bg": "#a88081"}, "eucalyptus": {"name": "Eucalyptus", "a": "#416b55", "b": "#a6c5a5", "bg": "#779982"}, "celadon": {"name": "Celadon", "a": "#3f666a", "b": "#b4ceca", "bg": "#7faead"}, "sienna": {"name": "Sienna", "a": "#893f30", "b": "#e9a473", "bg": "#be7653"}, "linen": {"name": "Linen", "a": "#84694e", "b": "#ebd8b9", "bg": "#ab987f"}});
  function mix(a,b,k){return a.map(function(v,i){return Math.round(v*(1-k)+b[i]*k);});}
  function rgb(a){return "rgb("+a.join(",")+")";}
  function hex(s){return [parseInt(s.slice(1,3),16),parseInt(s.slice(3,5),16),parseInt(s.slice(5,7),16)];}
  function num(n){return (+n.toFixed(4)).toString();}
  function lum(a){return a.reduce(function(v,x,i){x/=255;return v+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4));},0);}
  function brighten(a,bg,ratio){for(var i=0;i<18&&(lum(a)+.05)/(lum(bg)+.05)<ratio;i++)a=mix(a,white,.13);return a;}
  function themeKey(tint){return typeof tint==="string"&&tint.indexOf("kit:")===0&&Object.prototype.hasOwnProperty.call(themes,tint.slice(4))?tint.slice(4):null;}
  function palette(tint){
    var theme=themes[themeKey(tint)]||(!tint?themes.indigo:null);
    var pair=tint&&Array.isArray(tint[0]),a=theme?hex(theme.a):pair?tint[0]:tint||hex(themes.indigo.a),
      b=theme?hex(theme.b):pair?tint[1]:mix(a,white,.36),field=theme?hex(theme.bg):mix(dark,a,.30),mid=mix(dark,a,.30);
    return {field:field,mid:mid,a:a,b:b,light:brighten(mix(b,white,.27),mid,4.5),
      core:brighten(mix(b,white,.10),mid,3.5),deep:brighten(mix(a,b,.25),mid,2.7),edge:mix(b,white,.72),low:mix(a,white,.32)};
  }
  function options(o){
    o=o||{};return {font:["sculpted","linear","rounded"].indexOf(o.font)>=0?o.font:"sculpted",material:o.material==="flat"?"flat":"glass",rim:[0.75,1.5,2.25].indexOf(o.rim)>=0?o.rim:1.5,
      background:o.background==="dark"?"dark":"ambient",motion:o.motion!==false,illumination:o.illumination==null?0.65:Math.max(0,Math.min(1,+o.illumination||0))};
  }
  function layout(W,H,font){
    if(font==="linear"){var space=13,extra=32,bw=400+space*3+extra,bh=130,k=Math.min(W*.88/bw,H*.80/bh);return {k:k,x:(W-bw*k)/2,y:(H-bh*k)/2,w:bw*k,h:bh*k,gap:space,rowGap:0,extra:extra};}
    // Uniform cells with breathing room for the diagonal original SVG components.
    var gap=13,rowGap=12,bw=200+gap,bh=260+rowGap,k=Math.min(W*.86/bw,H*.88/bh);
    return {k:k,x:(W-bw*k)/2,y:(H-bh*k)/2,w:bw*k,h:bh*k,gap:gap,rowGap:rowGap};
  }
  function stop(at,color,opacity){return '<stop offset="'+at+'" stop-color="'+rgb(color)+'"'+(opacity==null?"":' stop-opacity="'+opacity+'"')+'/>';}
  // Small rasterisable colour fields. Asymmetric lobes overlap and stretch;
  // the stationary hue field and moving lobes give the impression of convection, without a
  // rotating spotlight, frame timers, animated blur or viewport-sized filters.
  function wave(t,i){return "M -0.3 "+num(.18+i*.31)+" C .12 "+num(-.02+i*.31)+" .68 "+num(.44+i*.31)+" 1.3 "+num(.26+i*.31);}
  function uri(svg){return "data:image/svg+xml,"+encodeURIComponent(svg).replace(/'/g,"%27");}
  function fieldTextures(c,night,intensity){
    intensity=intensity==null?.65:intensity;
    var base=night?mix(dark,c.a,.15):mix(c.field,c.a,.39),
      a=night?mix(base,c.a,.40):mix(c.a,c.b,.12),
      b=night?mix(base,c.b,.42):c.b,
      bright=night?mix(base,c.b,.13+intensity*.30):mix(c.b,white,.06+intensity*.32),
      shadow=night?mix(base,dark,.60):mix(c.a,dark,.43);
    var start='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" width="320" height="320" preserveAspectRatio="none">';
    function lobe(id,color,opacity){
      return '<radialGradient id="'+id+'">'+stop("0%",color,opacity)+stop("38%",color,opacity)+stop("65%",color,opacity*.82)+stop("86%",color,opacity*.26)+stop("100%",color,0)+'</radialGradient>';
    }
    function ellipse(id,x,y,rx,ry,angle){
      return '<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" transform="rotate('+angle+' '+x+' '+y+')" fill="url(#'+id+')"/>';
    }
    var opaque=start+'<defs>'+lobe("a",a,.98)+lobe("b",b,.96)+lobe("s",shadow,.88)+'</defs><rect width="320" height="320" fill="'+rgb(base)+'"/>'+
      ellipse("a",90,88,150,76,-42)+ellipse("b",215,177,138,103,35)+ellipse("s",90,228,111,65,-25)+ellipse("a",270,276,102,65,-47)+'</svg>';
    var fluid=start+'<defs>'+lobe("p",bright,night?.43:.78)+lobe("h",a,night?.38:.86)+lobe("s",shadow,night?.27:.62)+'</defs>'+
      ellipse("p",114,116,91,53,48)+ellipse("p",151,156,63,36,31)+ellipse("h",245,229,125,68,-57)+ellipse("s",222,75,102,49,-13)+ellipse("h",42,255,81,48,70)+'</svg>';
    return {base:rgb(base),textures:[uri(opaque),uri(fluid)]};
  }
  function fieldBounds(W,H){
    // Any rotated square covers the rectangular viewport when its side is at
    // least the diagonal. Extra 35% covers both drift and non-uniform scaling.
    var side=Math.sqrt(W*W+H*H)*1.35;
    return {width:100*side/W,height:100*side/H,left:50-50*side/W,top:50-50*side/H};
  }
  function render(W,H,hh,mm,t,tint,id,o){
    W=Math.max(1,+W||1);H=Math.max(1,+H||1);hh=("0"+hh).slice(-2);mm=("0"+mm).slice(-2);
    if(!/^\d{2}$/.test(hh))hh="00";if(!/^\d{2}$/.test(mm))mm="00";
    id="hvf-"+String(id||"clock").replace(/[^a-zA-Z0-9_-]/g,"");
    var opts=options(o),l=layout(W,H,opts.font),c=palette(tint),defs="",body="",q=hh+mm,flat=opts.material==="flat";
    var night=opts.background==="dark", moving=opts.motion&&!flat, paint=fieldTextures(c,night,opts.illumination), bounds=fieldBounds(W,H);
    defs+='<linearGradient id="'+id+'-rim" x1="0" y1="0" x2=".72" y2="1">'+stop("0%",white,.94)+stop("24%",c.edge,.86)+stop("62%",c.b,.44)+stop("100%",c.edge,.82)+'</linearGradient>';
    defs+='<linearGradient id="'+id+'-spec" x1="0" y1="0" x2=".4" y2="1">'+stop("0%",white,.40)+stop("28%",white,.08)+stop("72%",c.a,.04)+stop("100%",c.b,.16)+'</linearGradient>';
    function field(){
      return paint.textures.map(function(texture,i){
        var animateLayer=moving&&i===1,phase=animateLayer?-(Math.max(0,+t||0)%24):0;
        var geom=i===0?{left:0,top:0,width:100,height:100}:bounds;
        return '<div class="hv-flow-field hv-flow-field-'+i+(animateLayer?' hv-flow-moving':'')+'" data-hv-flow-field="'+i+'" style="left:'+num(geom.left)+'%;top:'+num(geom.top)+'%;width:'+num(geom.width)+'%;height:'+num(geom.height)+'%;background-image:url(&quot;'+texture+'&quot;);-webkit-animation-delay:'+num(phase)+'s;animation-delay:'+num(phase)+'s"></div>';
      }).join("");
    }
    // Build a single mask in face coordinates, with the user's exact supplied geometry.
    var mask="",faces="",rims="";
    for(var i=0;i<4;i++){
      var n=q[i],linear=opts.font==="linear",x=l.x+(linear?i*(100+l.gap)+(i>=2?l.extra:0):(i%2)*(100+l.gap))*l.k,y=l.y+(linear?0:Math.floor(i/2)*(130+l.rowGap)*l.k),
        pieces=opts.font==="rounded"?['<text x="50" y="106" font-family="Arial Rounded MT Bold,Arial,sans-serif" font-weight="800" font-size="126" text-anchor="middle" textLength="88" lengthAdjust="spacingAndGlyphs">'+n+'</text>']:glyphs[n].shapes,
        shapes=pieces.join(""),tr='translate('+num(x)+' '+num(y)+') scale('+num(l.k)+')';
      mask+=pieces.map(function(shape){if(shape.indexOf("<text ")===0)return shape.replace("<text ",'<text transform="'+tr+'" ');return shape.indexOf(' transform="')>=0?shape.replace(' transform="',' transform="'+tr+' '):shape.replace('/>',' transform="'+tr+'"/>');}).join("");
      faces+='<g data-flow-digit="'+n+'" transform="'+tr+'" fill="'+(flat?rgb(c.light):rgb(c.b))+'" fill-opacity="'+(flat?1:.09)+'">'+shapes+'</g>';
      rims+='<g transform="'+tr+'" fill="none" stroke="url(#'+id+'-rim)" stroke-width="'+opts.rim+'" stroke-linejoin="round">'+shapes+'</g>';
    }
    if(opts.font==="linear"){
      var cx=l.x+(200+l.gap*1.5+l.extra*.5)*l.k, cy=l.y+65*l.k;
      [cy-17*l.k,cy+17*l.k].forEach(function(y){var dots='<circle cx="'+num(cx)+'" cy="'+num(y)+'" r="'+num(6*l.k)+'"';mask+=dots+'/>';faces+=dots+' fill="'+rgb(c.light)+'" fill-opacity="'+(flat?1:.45)+'"/>';rims+=dots+' fill="none" stroke="url(#'+id+'-rim)" stroke-width="'+num(opts.rim*l.k)+'"/>';});
    }
    defs+='<clipPath id="'+id+'-glass" clipPathUnits="userSpaceOnUse">'+mask+'</clipPath>';
    var layers='<div class="hv-flow-background" style="background-color:'+paint.base+'">'+field()+'</div>';
    if(flat)body+=faces;
    else {
      // The live field is visible through transparent digits. Keep the
      // refraction highlight in the same SVG, rather than compositing a
      // second oversize animated texture through a CSS mask on older iPads.
      // This halves animated surfaces and avoids texture/mask synchronization.
      body+='<g data-hv-flow-refraction="1" clip-path="url(#'+id+'-glass)"><rect width="'+W+'" height="'+H+'" fill="'+rgb(c.b)+'" opacity=".16"/><rect width="'+W+'" height="'+H+'" fill="url(#'+id+'-spec)"/></g>'+faces+rims;
      body+='<g opacity=".25" transform="translate(0 '+num(l.k*.65)+')">'+rims+'</g>';
    }
    return layers+'<svg class="hv-flow-geometry" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+hh+':'+mm+'"><defs>'+defs+'</defs>'+body+'</svg>';
  }
  // Compatibility hook: frame animation lives in CSS, no DOM writes here.
  function animate(host,t){}
  return {render:render,animate:animate,layout:layout,glyphs:glyphs,themes:themes,themeKey:themeKey,palette:palette,options:options,wave:wave,fieldBounds:fieldBounds,fieldTextures:fieldTextures};
});
