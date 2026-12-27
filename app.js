const $ = (id) => document.getElementById(id);
const canvas = $("design-canvas"), ctx = canvas.getContext("2d");
const wrap = $("page-wrap"), scroll = $("canvas-scroll");
const state = {
  page: {name:"A4", w:794, h:1123, mmW:210, mmH:297, bg:"#ffffff", bleed:3},
  pages: [], pageIndex:0, objects:[], selected:null, selectedIds:[], tool:"select",
  fill:"#0d9488", stroke:"#0f172a", strokeWidth:2, opacity:1,
  zoom:1, grid:true, guides:false, history:[], future:[],
  drag:null, pathPoints:[], editingText:null, saveTimer:null
};
const mmToPx = mm => mm * 96 / 25.4;
const uid = () => "o" + Math.random().toString(36).slice(2,10);
const clone = x => JSON.parse(JSON.stringify(x));
function currentPage(){return state.pages[state.pageIndex];}
function snapshot(){return {page:clone(state.page),pages:clone(state.pages),pageIndex:state.pageIndex,objects:clone(state.objects)};}
function pushHistory(){state.history.push(snapshot());if(state.history.length>80)state.history.shift();state.future=[];updateUndoButtons();}
function restore(s){state.page=clone(s.page);state.pages=clone(s.pages);state.pageIndex=s.pageIndex;state.objects=clone(s.objects);state.selected=null;state.selectedIds=[];resizeCanvas();render();renderLayers();showProperties();updateUndoButtons();}
function undo(){if(!state.history.length)return;state.future.push(snapshot());restore(state.history.pop());}
function redo(){if(!state.future.length)return;state.history.push(snapshot());restore(state.future.pop());}
function updateUndoButtons(){$("undo-btn").disabled=!state.history.length;$("redo-btn").disabled=!state.future.length;}
$("undo-btn").addEventListener("click",undo);
$("redo-btn").addEventListener("click",redo);
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.remove("hidden");clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.add("hidden"),2400);}
function markSaved(){ $("save-status").textContent="Gespeichert"; }
function scheduleSave(){ $("save-status").textContent="Änderungen…";clearTimeout(state.saveTimer);state.saveTimer=setTimeout(()=>{commitCurrentPage();localStorage.setItem("kreativestudio-project",JSON.stringify({version:3,name:$("project-name").value,page:state.page,pages:state.pages,pageIndex:state.pageIndex,objects:state.objects}));markSaved();},500);}
function resizeCanvas(){canvas.width=state.page.w;canvas.height=state.page.h;canvas.style.width=(state.page.w*state.zoom)+"px";canvas.style.height=(state.page.h*state.zoom)+"px";wrap.style.width=(state.page.w*state.zoom)+"px";wrap.style.height=(state.page.h*state.zoom)+"px";$("page-label").textContent=`Seite ${state.pageIndex+1} · ${state.page.name}`; $("zoom-select").value=String(Math.round(state.zoom*100));}
function addObject(o){pushHistory();const obj={id:uid(),name:o.name||o.type,visible:true,locked:false,opacity:state.opacity,fill:state.fill,stroke:state.stroke,strokeWidth:state.strokeWidth,rotation:0,...o};state.objects.push(obj);state.selected=obj.id;state.selectedIds=[obj.id];render();renderLayers();showProperties();scheduleSave();return obj;}
function getSelected(){return state.objects.find(o=>o.id===state.selected)||null;}
function objBounds(o){
 if(o.type==="line")return{x:Math.min(o.x1,o.x2),y:Math.min(o.y1,o.y2),w:Math.max(1,Math.abs(o.x2-o.x1)),h:Math.max(1,Math.abs(o.y2-o.y1))};
 if(o.type==="path"||o.type==="pen"){const points=o.points||[];if(!points.length)return{x:o.x||0,y:o.y||0,w:o.w||1,h:o.h||1};const xs=points.map(p=>p.x),ys=points.map(p=>p.y);return{x:Math.min(...xs),y:Math.min(...ys),w:Math.max(1,Math.max(...xs)-Math.min(...xs)),h:Math.max(1,Math.max(...ys)-Math.min(...ys))};}
 return{x:o.x||0,y:o.y||0,w:Math.max(1,o.w||1),h:Math.max(1,o.h||1)};
}
function drawObject(c,o){
 if(o.visible===false)return;c.save();c.globalAlpha=o.opacity??1;
 const b=objBounds(o),cx=b.x+b.w/2,cy=b.y+b.h/2;c.translate(cx,cy);c.rotate((o.rotation||0)*Math.PI/180);c.translate(-cx,-cy);
 c.lineWidth=o.strokeWidth??2;c.strokeStyle=o.stroke||"#0f172a";c.fillStyle=o.fill||"#0d9488";c.lineCap="round";c.lineJoin="round";
 if(o.type==="rect"){c.fillRect(o.x,o.y,o.w,o.h);if(o.strokeWidth)c.strokeRect(o.x,o.y,o.w,o.h);}
 else if(o.type==="ellipse"){c.beginPath();c.ellipse(o.x+o.w/2,o.y+o.h/2,Math.abs(o.w/2),Math.abs(o.h/2),0,0,Math.PI*2);c.fill();if(o.strokeWidth)c.stroke();}
 else if(o.type==="line"){c.beginPath();c.moveTo(o.x1,o.y1);c.lineTo(o.x2,o.y2);c.stroke();}
 else if(o.type==="text"){c.fillStyle=o.color||o.fill||"#0f172a";c.font=`${o.italic?"italic ":""}${o.bold?"700 ":""}${o.fontSize||32}px "${o.font||"Arial"}"`;c.textAlign=o.align||"left";c.textBaseline="top";const lines=String(o.text||"Text").split("\n");lines.forEach((line,i)=>c.fillText(line,o.x,o.y+i*(o.fontSize||32)*1.25));}
 else if(o.type==="pen"||o.type==="path"){c.beginPath();if(o.points?.length){c.moveTo(o.points[0].x,o.points[0].y);o.points.slice(1).forEach(p=>c.lineTo(p.x,p.y));if(o.closed)c.closePath();}if(o.type==="path"&&o.closed){c.fill();}c.stroke();}
 else if(o.type==="image"&&o.src){const im=imageCache.get(o.id);if(im?.complete)c.drawImage(im,o.x,o.y,o.w,o.h);else loadImageObject(o);}
 else if(o.type==="comment"){c.fillStyle="#f59e0b";c.beginPath();c.arc(o.x+13,o.y+13,13,0,Math.PI*2);c.fill();c.fillStyle="#fff";c.font="bold 15px Arial";c.textAlign="center";c.fillText("!",o.x+13,o.y+7);}
 c.restore();
}
const imageCache=new Map();
function loadImageObject(o){if(imageCache.has(o.id))return;const im=new Image();im.onload=()=>render();im.src=o.src;imageCache.set(o.id,im);}
function render(){
 ctx.clearRect(0,0,canvas.width,canvas.height);ctx.fillStyle=state.page.bg;ctx.fillRect(0,0,canvas.width,canvas.height);
 state.objects.forEach(o=>drawObject(ctx,o));
 if(state.grid){ctx.save();ctx.strokeStyle="#cbd5e155";ctx.lineWidth=1;const g=Number($("grid-size").value)||20;for(let x=0;x<canvas.width;x+=g){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,canvas.height);ctx.stroke();}for(let y=0;y<canvas.height;y+=g){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(canvas.width,y);ctx.stroke();}ctx.restore();}
 if(state.guides){ctx.save();ctx.strokeStyle="#0d9488";ctx.setLineDash([6,5]);ctx.lineWidth=1;[canvas.width/2,canvas.width*.1,canvas.width*.9].forEach(x=>{ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,canvas.height);ctx.stroke();});[canvas.height/2,canvas.height*.1,canvas.height*.9].forEach(y=>{ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(canvas.width,y);ctx.stroke();});ctx.restore();}
 const selectedIds=state.selectedIds?.length?state.selectedIds:(state.selected?[state.selected]:[]);
 selectedIds.forEach((id,index)=>{const o=state.objects.find(item=>item.id===id);if(!o)return;const b=objBounds(o);ctx.save();ctx.strokeStyle=index===selectedIds.length-1?"#0d9488":"#64748b";ctx.lineWidth=1.5;ctx.setLineDash([5,4]);ctx.strokeRect(b.x-4,b.y-4,b.w+8,b.h+8);ctx.setLineDash([]);if(id===state.selected){[[b.x-4,b.y-4],[b.x+b.w+4,b.y-4],[b.x-4,b.y+b.h+4],[b.x+b.w+4,b.y+b.h+4]].forEach(([x,y])=>{ctx.fillStyle="#fff";ctx.strokeStyle="#0d9488";ctx.fillRect(x-4,y-4,8,8);ctx.strokeRect(x-4,y-4,8,8);});}ctx.restore();});
 if(state.drag?.kind==="marquee"){const r=state.drag.rect;ctx.save();ctx.fillStyle="rgba(13,148,136,.10)";ctx.strokeStyle="#0d9488";ctx.lineWidth=1;ctx.setLineDash([5,4]);ctx.fillRect(r.x,r.y,r.w,r.h);ctx.strokeRect(r.x,r.y,r.w,r.h);ctx.restore();}
}
function canvasPoint(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)/state.zoom,y:(e.clientY-r.top)/state.zoom};}
function hitTest(p){for(let i=state.objects.length-1;i>=0;i--){const o=state.objects[i];if(o.visible===false||o.locked)continue;const b=objBounds(o);if(p.x>=b.x-5&&p.x<=b.x+b.w+5&&p.y>=b.y-5&&p.y<=b.y+b.h+5)return o;}return null;}
function setTool(t){state.tool=t;document.querySelectorAll(".tool").forEach(b=>b.classList.toggle("active",b.dataset.tool===t));canvas.style.cursor=t==="hand"?"grab":t==="select"?"default":t==="text"?"text":"crosshair";if(t==="bezier")state.pathPoints=[];}
// Werkzeugleiste: jedes sichtbare Werkzeug erhält eine echte Aktion.
$("tool-grid").addEventListener("click", e => {
  const button = e.target.closest("button[data-tool]");
  if (!button) return;
  setTool(button.dataset.tool);
  toast(`Werkzeug aktiviert: ${button.querySelector("span")?.textContent || button.dataset.tool}`);
});
function pointerDown(e){
 if(e.button!==0)return;const p=canvasPoint(e),tool=state.tool;
 if(tool==="eyedropper"){const d=ctx.getImageData(Math.max(0,Math.min(canvas.width-1,Math.floor(p.x))),Math.max(0,Math.min(canvas.height-1,Math.floor(p.y))),1,1).data;const col="#"+[...d.slice(0,3)].map(v=>v.toString(16).padStart(2,"0")).join("");state.fill=col;$("fill-color").value=col;const o=getSelected();if(o){pushHistory();o.fill=col;o.color=col;render();scheduleSave();}toast(`Farbe aufgenommen: ${col}`);return;}
 if(tool==="eraser"){const o=hitTest(p);if(o){pushHistory();state.objects=state.objects.filter(x=>x.id!==o.id);state.selected=null;render();renderLayers();showProperties();scheduleSave();}return;}
 if(tool==="text"){const o=addObject({type:"text",name:"Text",x:p.x,y:p.y,w:250,h:60,text:"Doppelklick oder Eigenschaften zum Bearbeiten",fontSize:32,fill:"#0f172a",color:"#0f172a",strokeWidth:0});return;}
 if(tool==="bezier"){state.pathPoints.push(p);renderPathPreview();if(e.detail===2&&state.pathPoints.length>1){addObject({type:"path",name:"Pfad",points:clone(state.pathPoints),closed:false,fill:"transparent",stroke:state.stroke,strokeWidth:state.strokeWidth});state.pathPoints=[];}return;}
 if(tool==="comment"){const text=prompt("Kommentar eingeben:","Bitte hier prüfen");if(text)addObject({type:"comment",name:"Kommentar",x:p.x-13,y:p.y-13,w:26,h:26,text,fill:"#f59e0b",strokeWidth:0});return;}
 if(tool==="hand"){state.drag={kind:"pan",sx:e.clientX,sy:e.clientY,sl:scroll.scrollLeft,st:scroll.scrollTop};canvas.setPointerCapture(e.pointerId);return;}
 if(tool==="select"){const hit=hitTest(p);state.selected=hit?.id||null;if(hit){pushHistory();state.drag={kind:"move",id:hit.id,start:p,orig:{x:hit.x,y:hit.y,x1:hit.x1,y1:hit.y1,x2:hit.x2,y2:hit.y2},points:hit.points?clone(hit.points):null};canvas.setPointerCapture(e.pointerId);}render();renderLayers();showProperties();return;}
 if(["rect","ellipse","line","pen"].includes(tool)){pushHistory();state.drag={kind:"draw",tool,start:p,last:p,points:[p]};canvas.setPointerCapture(e.pointerId);}
}
function renderPathPreview(){render();if(state.pathPoints.length){ctx.save();ctx.strokeStyle=state.stroke;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(state.pathPoints[0].x,state.pathPoints[0].y);state.pathPoints.slice(1).forEach(p=>ctx.lineTo(p.x,p.y));ctx.stroke();state.pathPoints.forEach(p=>{ctx.fillStyle="#0d9488";ctx.beginPath();ctx.arc(p.x,p.y,4,0,Math.PI*2);ctx.fill();});ctx.restore();}}
function pointerMove(e){const p=canvasPoint(e);$("pointer-status").textContent=`X: ${Math.round(p.x)} · Y: ${Math.round(p.y)}`;if(!state.drag)return;const d=state.drag;if(d.kind==="pan"){scroll.scrollLeft=d.sl-(e.clientX-d.sx);scroll.scrollTop=d.st-(e.clientY-d.sy);return;}if(d.kind==="move"){const o=state.objects.find(x=>x.id===d.id);if(!o)return;const dx=p.x-d.start.x,dy=p.y-d.start.y;if(o.points){o.points=d.points.map(q=>({x:q.x+dx,y:q.y+dy}));}
else if(o.type==="line"){o.x=d.orig.x+dx;o.y=d.orig.y+dy;o.x1=d.orig.x1+dx;o.y1=d.orig.y1+dy;o.x2=d.orig.x2+dx;o.y2=d.orig.y2+dy;}
else{o.x=d.orig.x+dx;o.y=d.orig.y+dy;}render();showProperties(false);return;}if(d.kind==="draw"){d.last=p;if(d.tool==="pen"){d.points.push(p);}render();const x=Math.min(d.start.x,p.x),y=Math.min(d.start.y,p.y),w=Math.abs(p.x-d.start.x),h=Math.abs(p.y-d.start.y);ctx.save();ctx.strokeStyle=state.stroke;ctx.fillStyle=state.fill;ctx.lineWidth=state.strokeWidth;ctx.globalAlpha=state.opacity;if(d.tool==="rect"){ctx.fillRect(x,y,w,h);ctx.strokeRect(x,y,w,h);}else if(d.tool==="ellipse"){ctx.beginPath();ctx.ellipse(x+w/2,y+h/2,w/2,h/2,0,0,Math.PI*2);ctx.fill();ctx.stroke();}else if(d.tool==="line"){ctx.beginPath();ctx.moveTo(d.start.x,d.start.y);ctx.lineTo(p.x,p.y);ctx.stroke();}else if(d.tool==="pen"){ctx.beginPath();ctx.moveTo(d.points[0].x,d.points[0].y);d.points.slice(1).forEach(q=>ctx.lineTo(q.x,q.y));ctx.stroke();}ctx.restore();}}
function pointerUp(){const d=state.drag;if(!d)return;state.drag=null;if(d.kind==="move"){render();renderLayers();showProperties();scheduleSave();return;}if(d.kind==="draw"){const p=d.last,x=Math.min(d.start.x,p.x),y=Math.min(d.start.y,p.y),w=Math.max(2,Math.abs(p.x-d.start.x)),h=Math.max(2,Math.abs(p.y-d.start.y));let o;if(d.tool==="pen"){o={type:"pen",name:"Pinselstrich",points:d.points,fill:"transparent"};}else if(d.tool==="line"){o={type:"line",name:"Linie",x1:d.start.x,y1:d.start.y,x2:p.x,y2:p.y,x:x,y:y,w:w,h:h,fill:"transparent"};}else{o={type:d.tool,name:d.tool==="rect"?"Rechteck":"Ellipse",x,y,w,h};}const obj={id:uid(),visible:true,locked:false,opacity:state.opacity,fill:state.fill,stroke:state.stroke,strokeWidth:state.strokeWidth,rotation:0,...o};state.objects.push(obj);state.selected=obj.id;state.selectedIds=[obj.id];render();renderLayers();showProperties();scheduleSave();}}
canvas.addEventListener("pointerdown",pointerDown);canvas.addEventListener("pointermove",pointerMove);canvas.addEventListener("pointerup",pointerUp);canvas.addEventListener("pointercancel",pointerUp);
canvas.addEventListener("dblclick",e=>{const p=canvasPoint(e),o=hitTest(p);if(o?.type==="text")editText(o);});
function editText(o){const ed=$("text-editor"),b=objBounds(o);ed.style.left=(o.x*state.zoom)+"px";ed.style.top=(o.y*state.zoom)+"px";ed.style.width=Math.max(140,o.w*state.zoom)+"px";ed.style.font=`${o.fontSize||32}px ${o.font||"Arial"}`;ed.style.color=o.color||o.fill;ed.textContent=o.text;ed.classList.remove("hidden");ed.focus();state.editingText=o.id;const finish=()=>{const t=state.objects.find(x=>x.id===state.editingText);if(t){pushHistory();t.text=ed.innerText;t.h=Math.max(t.fontSize||32,ed.scrollHeight/state.zoom);render();renderLayers();showProperties();scheduleSave();}ed.classList.add("hidden");state.editingText=null;ed.removeEventListener("blur",finish);};ed.addEventListener("blur",finish,{once:true});}
function showProperties(renderFields=true){const o=getSelected();$("no-selection").classList.toggle("hidden",!!o);$("object-properties").classList.toggle("hidden",!o);$("selection-status").textContent=o?`Ausgewählt: ${o.name}`:"Kein Objekt ausgewählt";if(!o)return;if(!renderFields)return;const b=objBounds(o);$("prop-name").value=o.name||o.type;$("prop-x").value=Math.round(b.x);$("prop-y").value=Math.round(b.y);$("prop-w").value=Math.round(b.w);$("prop-h").value=Math.round(b.h);$("prop-rotation").value=o.rotation||0;$("rotation-out").textContent=(o.rotation||0)+"°";$("prop-fill").value=validColor(o.fill)?o.fill:"#ffffff";$("prop-stroke").value=validColor(o.stroke)?o.stroke:"#0f172a";$("prop-stroke-width").value=o.strokeWidth??2;$("text-properties").classList.toggle("hidden",o.type!=="text");if(o.type==="text"){$("prop-text").value=o.text||"";$("prop-font-size").value=o.fontSize||32;$("prop-font").value=o.font||"Arial";}}
function validColor(c){return /^#[0-9a-f]{6}$/i.test(c||"");}
function bindProp(id,key,convert=v=>v){$(id).addEventListener("change",()=>{const o=getSelected();if(!o)return;pushHistory();const value=convert($(id).value);
 if(o.type==="line" && ["x","y","w","h"].includes(key)){
   const b=objBounds(o);
   if(key==="x"){const dx=value-b.x;o.x1+=dx;o.x2+=dx;o.x=value;}
   if(key==="y"){const dy=value-b.y;o.y1+=dy;o.y2+=dy;o.y=value;}
   if(key==="w"){o.x2=o.x1+value;o.w=value;}
   if(key==="h"){o.y2=o.y1+value;o.h=value;}
 } else {o[key]=value;}
 render();renderLayers();showProperties();scheduleSave();});}
bindProp("prop-name","name");bindProp("prop-x","x",Number);bindProp("prop-y","y",Number);bindProp("prop-w","w",Number);bindProp("prop-h","h",Number);bindProp("prop-rotation","rotation",Number);bindProp("prop-fill","fill");bindProp("prop-stroke","stroke");bindProp("prop-stroke-width","strokeWidth",Number);
$("prop-rotation").addEventListener("input",()=>{$("rotation-out").textContent=$("prop-rotation").value+"°";const o=getSelected();if(o){o.rotation=Number($("prop-rotation").value);render();}});
function renderLayers(){const list=$("layers-list");list.innerHTML="";[...state.objects].reverse().forEach(o=>{const row=document.createElement("div");row.className="layer-row"+((o.id===state.selected||state.selectedIds?.includes(o.id))?" selected ks-selected":"");const icon=o.type==="text"?"T":o.type==="image"?"▧":o.type==="ellipse"?"◯":o.type==="pen"?"✎":"□";const label=document.createElement("span");label.textContent=icon+"  "+(o.name||o.type);row.append(label);const vis=document.createElement("button");vis.textContent=o.visible===false?"○":"◉";vis.title="Sichtbarkeit";vis.onclick=e=>{e.stopPropagation();o.visible=o.visible===false;render();renderLayers();scheduleSave();};row.append(vis);row.onclick=()=>{state.selected=o.id;state.selectedIds=[o.id];render();renderLayers();showProperties();};list.append(row);});}
function deleteSelected(){const ids=state.selectedIds?.length?state.selectedIds:(state.selected?[state.selected]:[]);if(!ids.length)return;pushHistory();const remove=new Set(ids);state.objects=state.objects.filter(x=>!remove.has(x.id));state.selected=null;state.selectedIds=[];render();renderLayers();showProperties();scheduleSave();}
$("delete-object").onclick=deleteSelected;
$("layer-up").onclick=()=>moveLayer(1);$("layer-down").onclick=()=>moveLayer(-1);
function moveLayer(dir){const i=state.objects.findIndex(o=>o.id===state.selected);if(i<0)return;pushHistory();const j=Math.max(0,Math.min(state.objects.length-1,i+dir));[state.objects[i],state.objects[j]]=[state.objects[j],state.objects[i]];render();renderLayers();scheduleSave();}
$("layer-duplicate").onclick=()=>{const o=getSelected();if(!o)return;const c=clone(o);c.id=uid();c.name=(c.name||c.type)+" Kopie";if(c.x!==undefined)c.x+=18;if(c.y!==undefined)c.y+=18;if(c.points)c.points=c.points.map(p=>({x:p.x+18,y:p.y+18}));pushHistory();state.objects.push(c);state.selected=c.id;state.selectedIds=[c.id];render();renderLayers();showProperties();scheduleSave();};
$("layer-add").onclick=()=>{const o=addObject({type:"rect",name:"Neue Ebene",x:80,y:80,w:120,h:80});};
function insert(type){if(type==="image"){$("generic-image-upload").click();return;}if(type==="text")addObject({type:"text",name:"Text",x:80,y:80,w:300,h:70,text:"Dein Text",fontSize:36,fill:"#0f172a",color:"#0f172a",strokeWidth:0});if(type==="rect")addObject({type:"rect",name:"Rechteck",x:80,y:80,w:180,h:110});if(type==="ellipse")addObject({type:"ellipse",name:"Ellipse",x:100,y:100,w:130,h:130});}
$("insert-text").onclick=()=>insert("text");$("insert-rect").onclick=()=>insert("rect");$("insert-ellipse").onclick=()=>insert("ellipse");$("insert-image").onclick=()=>insert("image");$("image-upload").onchange=e=>handleImage(e.target.files[0]);$("generic-image-upload").onchange=e=>handleImage(e.target.files[0]);
function handleImage(file, sanitizedSvg=false){
  if(!file)return;
  if((file.type==="image/svg+xml"||/\.svg$/i.test(file.name))&&!sanitizedSvg){toast("SVG bitte über Importieren laden, damit aktive Inhalte entfernt werden.");return;}
  if(file.size>20*1024*1024){toast("Bild zu groß (Maximum: 20 MB).");return;}
  const reader=new FileReader();
  reader.onerror=()=>toast("Bilddatei konnte nicht gelesen werden.");
  reader.onload=()=>{
    const im=new Image();
    im.onload=()=>{
      if(!im.naturalWidth||!im.naturalHeight||im.naturalWidth>12000||im.naturalHeight>12000){toast("Ungültige oder zu große Bildabmessungen.");return;}
      let src=reader.result;
      if(sanitizedSvg){
        const rasterScale=Math.min(1,4096/im.naturalWidth,4096/im.naturalHeight,Math.sqrt(16000000/(im.naturalWidth*im.naturalHeight)));
        const raster=document.createElement("canvas");
        raster.width=Math.max(1,Math.floor(im.naturalWidth*rasterScale));
        raster.height=Math.max(1,Math.floor(im.naturalHeight*rasterScale));
        const rasterContext=raster.getContext("2d");
        if(!rasterContext){toast("SVG konnte nicht in ein unterstütztes Bild umgewandelt werden.");return;}
        try{rasterContext.drawImage(im,0,0,raster.width,raster.height);src=raster.toDataURL("image/png");}
        catch{toast("SVG konnte nicht sicher in ein Bild umgewandelt werden.");return;}
      }
      const maxW=canvas.width*.65,maxH=canvas.height*.65,scale=Math.min(maxW/im.width,maxH/im.height,1);
      addObject({type:"image",name:String(file.name||"Bild").slice(0,160),x:(canvas.width-im.width*scale)/2,y:(canvas.height-im.height*scale)/2,w:im.width*scale,h:im.height*scale,src,fill:"transparent",strokeWidth:0});
    };
    im.onerror=()=>toast("Datei ist kein unterstütztes, lesbares Bild.");im.src=reader.result;
  };
  reader.readAsDataURL(file);
  if($("image-upload"))$("image-upload").value="";
  if($("generic-image-upload"))$("generic-image-upload").value="";
}
function setPaper(name,w,h,mmW,mmH){pushHistory();state.page={...state.page,name,w:Math.round(mmToPx(mmW)),h:Math.round(mmToPx(mmH)),mmW,mmH};resizeCanvas();render();scheduleSave();}
const formats={A0:[841,1189],A1:[594,841],A2:[420,594],A3:[297,420],A4:[210,297],A5:[148,210],A6:[105,148],A7:[74,105]};
$("paper-format").onchange=()=>{const v=$("paper-format").value;if(formats[v]){$("paper-width").value=formats[v][0];$("paper-height").value=formats[v][1];}};
$("orientation").onchange=()=>{const w=$("paper-width"),h=$("paper-height");if($("orientation").value==="landscape"&&Number(w.value)<Number(h.value))[w.value,h.value]=[h.value,w.value];if($("orientation").value==="portrait"&&Number(w.value)>Number(h.value))[w.value,h.value]=[h.value,w.value];};
$("apply-paper").onclick=()=>{let mw=Number($("paper-width").value),mh=Number($("paper-height").value);if(!(mw>0&&mh>0&&mw<=3000&&mh<=3000)){toast("Bitte gültige Papiermaße eingeben.");return;}const f=$("paper-format").value;setPaper(f==="custom"?"Benutzerdefiniert":f,mw===formats[f]?.[0]?mmToPx(mw):mmToPx(mw),mmToPx(mh),mw,mh);state.page.bleed=Number($("bleed").value)||0;toast("Dokumentformat übernommen.");};
$("page-color").oninput=()=>{state.page.bg=$("page-color").value;render();scheduleSave();};
$("fill-color").oninput=()=>{state.fill=$("fill-color").value;const o=getSelected();if(o){pushHistory();o.fill=state.fill;if(o.type==="text")o.color=state.fill;render();scheduleSave();}};
$("stroke-color").oninput=()=>{state.stroke=$("stroke-color").value;const o=getSelected();if(o){pushHistory();o.stroke=state.stroke;render();scheduleSave();}};
$("stroke-width").oninput=()=>{state.strokeWidth=Number($("stroke-width").value);$("stroke-width-out").value=state.strokeWidth;};
$("opacity").oninput=()=>{state.opacity=Number($("opacity").value)/100;$("opacity-out").value=$("opacity").value+"%";};
$("swap-colors").onclick=()=>{const a=$("fill-color").value;$("fill-color").value=$("stroke-color").value;$("stroke-color").value=a;state.fill=$("fill-color").value;state.stroke=$("stroke-color").value;};
$("grid-toggle").onclick=()=>{state.grid=!state.grid;$("grid-toggle").classList.toggle("active",state.grid);$("grid-toggle").setAttribute("aria-pressed",String(state.grid));render();};
$("guides-toggle").onclick=()=>{state.guides=!state.guides;$("guides-toggle").classList.toggle("active",state.guides);$("guides-toggle").setAttribute("aria-pressed",String(state.guides));render();};
$("zoom-select").onchange=()=>setZoom(Number($("zoom-select").value)/100);
function setZoom(z){state.zoom=Math.max(.15,Math.min(3,z));resizeCanvas();render();}
$("fit-btn").onclick=()=>{const avail=scroll.clientWidth-70;setZoom(Math.min(1,avail/state.page.w));};
function commitCurrentPage(){state.pages[state.pageIndex]={...clone(state.page),objects:clone(state.objects)};}
function switchPage(index){if(index<0||index>=state.pages.length)return;commitCurrentPage();state.pageIndex=index;const pg=state.pages[index];state.page={name:pg.name,w:pg.w,h:pg.h,mmW:pg.mmW,mmH:pg.mmH,bg:pg.bg||"#ffffff",bleed:pg.bleed||0};state.objects=clone(pg.objects||[]);state.selected=null;resizeCanvas();render();renderLayers();showProperties();scheduleSave();}
$("add-page").onclick=()=>{commitCurrentPage();const pg={name:state.page.name,w:state.page.w,h:state.page.h,mmW:state.page.mmW,mmH:state.page.mmH,bg:"#ffffff",bleed:state.page.bleed,objects:[]};state.pages.push(pg);switchPage(state.pages.length-1);toast("Neue Seite erstellt.");};
function saveProject(){commitCurrentPage();const data={version:1,name:$("project-name").value,page:state.page,pages:state.pages,pageIndex:state.pageIndex,objects:state.objects};const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});download(blob,(data.name||"kreativestudio")+".kreativestudio");markSaved();}
function download(blob,name){const a=document.createElement("a");const url=URL.createObjectURL(blob);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$("save-btn").onclick=()=>{commitCurrentPage();try{localStorage.setItem("kreativestudio-project",JSON.stringify({version:3,name:$("project-name").value,page:state.page,pages:state.pages,pageIndex:state.pageIndex,objects:state.objects}));}catch(err){toast("Browser-Speicher nicht verfügbar oder voll. Projektdatei wird heruntergeladen.");}saveProject();};
function exportImage(type){const mime={"png":"image/png","jpg":"image/jpeg","webp":"image/webp"}[type];const c=document.createElement("canvas");c.width=canvas.width;c.height=canvas.height;const x=c.getContext("2d");x.fillStyle=state.page.bg;x.fillRect(0,0,c.width,c.height);state.objects.forEach(o=>drawObject(x,o));c.toBlob(b=>download(b,`${$("project-name").value||"design"}.${type}`),mime,.94);}
function exportSVG(){
 const attr=value=>escapeXML(value??"");
 const out=[
  `<svg xmlns="http://www.w3.org/2000/svg" width="${attr(state.page.mmW)}mm" height="${attr(state.page.mmH)}mm" viewBox="0 0 ${canvas.width} ${canvas.height}">`,
  `<rect width="100%" height="100%" fill="${attr(state.page.bg)}"/>`
 ];
 state.objects.forEach(o=>{
  if(o.type==="rect")out.push(`<rect x="${attr(o.x)}" y="${attr(o.y)}" width="${attr(o.w)}" height="${attr(o.h)}" fill="${attr(o.fill)}" stroke="${attr(o.stroke)}" stroke-width="${attr(o.strokeWidth)}"/>`);
  else if(o.type==="ellipse")out.push(`<ellipse cx="${attr(o.x+o.w/2)}" cy="${attr(o.y+o.h/2)}" rx="${attr(o.w/2)}" ry="${attr(o.h/2)}" fill="${attr(o.fill)}" stroke="${attr(o.stroke)}" stroke-width="${attr(o.strokeWidth)}"/>`);
  else if(o.type==="line")out.push(`<line x1="${attr(o.x1)}" y1="${attr(o.y1)}" x2="${attr(o.x2)}" y2="${attr(o.y2)}" stroke="${attr(o.stroke)}" stroke-width="${attr(o.strokeWidth)}"/>`);
  else if(o.type==="text")out.push(`<text x="${attr(o.x)}" y="${attr(o.y+o.fontSize)}" font-family="${attr(o.font||"Arial")}" font-size="${attr(o.fontSize)}" fill="${attr(o.color||o.fill)}">${escapeXML(o.text)}</text>`);
  else if(o.type==="image")out.push(`<image href="${attr(o.src)}" x="${attr(o.x)}" y="${attr(o.y)}" width="${attr(o.w)}" height="${attr(o.h)}"/>`);
 });
 out.push("</svg>");
 download(new Blob([out.join("")],{type:"image/svg+xml"}),"design.svg");
}
function escapeXML(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]));}
function exportPDF(){const w=window.open("","_blank");if(!w){toast("Pop-up blockiert. Bitte Pop-ups erlauben.");return;}const data=canvas.toDataURL("image/png");w.document.write(`<html><head><title>Druck / PDF</title><style>@page{size:${state.page.mmW}mm ${state.page.mmH}mm;margin:0}html,body{margin:0}img{width:100%;height:100%;object-fit:fill;display:block}</style></head><body><img src="${data}" onload="setTimeout(()=>window.print(),300)"></body></html>`);w.document.close();}
function exportHTML(){const html=`<!doctype html><meta charset="utf-8"><title>${escapeXML($("project-name").value)}</title><img style="max-width:100%;height:auto" src="${canvas.toDataURL("image/png")}">`;download(new Blob([html],{type:"text/html"}),"design.html");}
function exportTXT(){download(new Blob([state.objects.filter(o=>o.type==="text").map(o=>o.text).join("\n\n")],{type:"text/plain;charset=utf-8"}),"design.txt");}
function exportRTF(){const txt=state.objects.filter(o=>o.type==="text").map(o=>o.text).join("\n\n").replace(/[\\{}]/g,"\\$&").replace(/\n/g,"\\par ");download(new Blob([`{\\rtf1\\ansi\\deff0 ${txt}}`],{type:"application/rtf"}),"design.rtf");}
function doExport(v){
 if(v==="png"||v==="jpg"||v==="webp")return exportImage(v);
 if(v==="svg")return exportSVG();
 if(v==="pdf")return exportPDF();
 if(v==="html")return exportHTML();
 if(v==="txt")return exportTXT();
 if(v==="rtf")return exportRTF();
 const info=FORMAT_SUPPORT[v];
 toast(info?`${v.toUpperCase()}-Export: ${info.exportNote||"Kein nativer Browser-Export. Bitte in einem externen Programm konvertieren."}`:"Dieses Exportformat ist nicht verfügbar.");
}
$("export-top").onclick=()=>{
 const native=[["PNG-Bild","png"],["JPG-Bild","jpg"],["WebP-Bild","webp"],["SVG-Datei","svg"],["PDF / Drucken","pdf"],["HTML-Datei","html"],["Reiner Text","txt"],["RTF für Pages (Teil-Export)","rtf"]];
 const fallback=Object.entries(FORMAT_SUPPORT)
   .filter(([ext,info])=>info.exportMode==="fallback-only")
   .map(([ext,info])=>[`${ext.toUpperCase()} – Fallback-Hinweis` ,ext]);
 showMenu([...native,...fallback].map(([label,v])=>({label,run:()=>doExport(v)})));
};
function showMenu(items){const p=$("menu-popover");p.innerHTML="";items.forEach(it=>{const b=document.createElement("button");b.textContent=it.label;b.onclick=()=>{p.classList.add("hidden");it.run();};p.append(b);});p.classList.remove("hidden");}
const menuItems={file:[["Neues Design","new"],["Projekt öffnen…","open"],["Projekt speichern","save"],["Bild importieren","image"],["Exportieren…","export"],["Seitenübersicht","pages"]],edit:[["Rückgängig","undo"],["Wiederholen","redo"],["Duplizieren","duplicate"],["Löschen","delete"]],object:[["Nach vorn","up"],["Nach hinten","down"],["Textfeld hinzufügen","text"],["Rechteck hinzufügen","rect"],["Ellipse hinzufügen","ellipse"]],view:[["Raster ein/aus","grid"],["Hilfslinien ein/aus","guides"],["Ans Seite anpassen","fit"]]};
document.querySelectorAll("[data-menu]").forEach(b=>b.onclick=()=>{const key=b.dataset.menu;showMenu(menuItems[key].map(([label,action])=>({label,run:()=>menuAction(action)})));});
function menuAction(a){if(a==="new"){if(confirm("Neues Design beginnen? Nicht gespeicherte Änderungen gehen verloren.")){pushHistory();state.objects=[];state.selected=null;render();renderLayers();showProperties();}}if(a==="open")$("project-upload").click();if(a==="save")saveProject();if(a==="image")insert("image");if(a==="export")$("export-top").click();if(a==="pages"){commitCurrentPage();const choice=prompt("Zu welcher Seite wechseln?\n"+state.pages.map((p,i)=>`${i+1}: ${p.name}`).join("\n"),String(state.pageIndex+1));if(choice!==null)switchPage(Number(choice)-1);}if(a==="undo")undo();if(a==="redo")redo();if(a==="duplicate")$("layer-duplicate").click();if(a==="delete")deleteSelected();if(a==="up")moveLayer(1);if(a==="down")moveLayer(-1);if(a==="text")insert("text");if(a==="rect")insert("rect");if(a==="ellipse")insert("ellipse");if(a==="grid")$("grid-toggle").click();if(a==="guides")$("guides-toggle").click();if(a==="fit")$("fit-btn").click();}
$("project-upload").onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{const d=JSON.parse(r.result);state.page=d.page||state.page;state.pages=d.pages||[];state.pageIndex=d.pageIndex||0;state.objects=d.objects||[];$("project-name").value=d.name||f.name;state.selected=null;resizeCanvas();render();renderLayers();showProperties();toast("Projekt geöffnet.");}catch{toast("Die Projektdatei konnte nicht gelesen werden.");}};r.readAsText(f);};
document.querySelectorAll(".right-tab").forEach(b=>b.onclick=()=>{
  document.querySelectorAll(".right-tab").forEach(tab=>{
    tab.classList.toggle("active",tab===b);
    tab.setAttribute("aria-selected",String(tab===b));
  });
  ["properties","layers","document"].forEach(tab=>{
    $(tab+"-tab").classList.toggle("hidden",tab!==b.dataset.tab);
  });
});
$("text-bold").onclick=()=>formatText("bold");$("text-italic").onclick=()=>formatText("italic");$("text-align").onclick=()=>{const o=getSelected();if(o?.type==="text"){pushHistory();o.align=o.align==="center"?"left":"center";render();scheduleSave();}};
function formatText(k){const o=getSelected();if(o?.type==="text"){pushHistory();o[k]=!o[k];render();showProperties();scheduleSave();}}
$("prop-text").addEventListener("focus",()=>{if(getSelected()?.type==="text")pushHistory();});
$("prop-text").addEventListener("input",()=>{const o=getSelected();if(o?.type==="text"){o.text=$("prop-text").value;render();scheduleSave();}});
$("prop-font-size").addEventListener("change",()=>{const o=getSelected();if(o?.type==="text"){pushHistory();o.fontSize=Number($("prop-font-size").value);render();scheduleSave();}});
$("prop-font").addEventListener("change",()=>{const o=getSelected();if(o?.type==="text"){pushHistory();o.font=$("prop-font").value;render();scheduleSave();}});
$("prop-font-size").addEventListener("input",()=>{const o=getSelected();if(o?.type==="text"){o.fontSize=Number($("prop-font-size").value);render();scheduleSave();}});
$("project-name").addEventListener("input",scheduleSave);
$("canvas-area").addEventListener("dragover",e=>{e.preventDefault();$("canvas-area").classList.add("dragover");});
$("canvas-area").addEventListener("dragleave",()=>$("canvas-area").classList.remove("dragover"));
$("canvas-area").addEventListener("drop",e=>{e.preventDefault();$("canvas-area").classList.remove("dragover");});
document.addEventListener("keydown",e=>{if(e.target.matches("input,textarea,[contenteditable=true],select"))return;const k=e.key.toLowerCase(),mod=e.metaKey||e.ctrlKey;if(mod&&k==="z"){e.preventDefault();e.shiftKey?redo():undo();return;}if(mod&&k==="y"){e.preventDefault();redo();return;}if(mod&&k==="s"){e.preventDefault();saveProject();return;}if(mod&&k==="d"){e.preventDefault();$("layer-duplicate").click();return;}if(k==="delete"||k==="backspace"){deleteSelected();return;}const map={v:"select",h:"hand",t:"text",r:"rect",o:"ellipse",l:"line",p:"pen",b:"bezier",i:"eyedropper",e:"eraser",c:"comment"};if(!mod&&map[k])setTool(map[k]);if(!mod&&k==="x")$("swap-colors").click();if(!mod&&k==="d"){state.fill="#000000";state.stroke="#ffffff";$("fill-color").value=state.fill;$("stroke-color").value=state.stroke;}});
document.addEventListener("click",e=>{if(!e.target.closest(".main-menu"))$("menu-popover").classList.add("hidden");});
function init(){state.pages=[{name:"A4",w:794,h:1123,mmW:210,mmH:297,bg:"#ffffff",bleed:3,objects:[]}];const saved=localStorage.getItem("kreativestudio-project")||localStorage.getItem("agentenstudio-project");if(saved){try{const d=validateProjectData(JSON.parse(saved));state.page=clone(d.page);state.pages=clone(d.pages);state.pageIndex=d.pageIndex;state.objects=clone(d.objects);state.history=d.history;state.future=d.future;markSaved();}catch{toast("Gespeichertes Projekt konnte nicht sicher wiederhergestellt werden.");}}
 resizeCanvas();render();renderLayers();showProperties();updateUndoButtons();setTool("select");$("page-color").value=state.page.bg;$("paper-width").value=state.page.mmW;$("paper-height").value=state.page.mmH;$("bleed").value=state.page.bleed||3;
}
init();


/* AgentenStudio Erweiterungen: zentraler Verlauf, Transformationsgriffe und Import */
const __baseRender = render;
const __baseSnapshot = snapshot;
const __baseRestore = restore;
objBounds = function(o){
  if(o.type==="line") return {x:Math.min(o.x1,o.x2),y:Math.min(o.y1,o.y2),w:Math.max(1,Math.abs(o.x2-o.x1)),h:Math.max(1,Math.abs(o.y2-o.y1))};
  if(o.type==="path"||o.type==="pen"){
    const pts=o.points||[];
    if(!pts.length) return {x:o.x||0,y:o.y||0,w:o.w||1,h:o.h||1};
    const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);
    return {x:Math.min(...xs),y:Math.min(...ys),w:Math.max(1,Math.max(...xs)-Math.min(...xs)),h:Math.max(1,Math.max(...ys)-Math.min(...ys))};
  }
  return {x:o.x||0,y:o.y||0,w:Math.max(1,o.w||1),h:Math.max(1,o.h||1)};
};
snapshot = function(){return {...__baseSnapshot(),selectedIds:[...(state.selectedIds||[])],historyVersion:2};};
restore = function(s){
  state.page=clone(s.page);state.pages=clone(s.pages||[]);state.pageIndex=s.pageIndex||0;state.objects=clone(s.objects||[]);
  state.selected=s.selected||null;state.selectedIds=Array.isArray(s.selectedIds)?[...s.selectedIds]:[];
  resizeCanvas();render();renderLayers();showProperties();updateUndoButtons();scheduleSave();
};
function __drawSelection(){
  const ids=state.selectedIds?.length?state.selectedIds:(state.selected?[state.selected]:[]);
  if(ids.length!==1)return;
  const o=state.objects.find(x=>x.id===ids[0]);if(!o||o.locked)return;
  const b=objBounds(o),x=b.x,y=b.y,w=b.w,h=b.h;
  ctx.save();ctx.strokeStyle="#0d9488";ctx.fillStyle="#fff";ctx.lineWidth=1.5;ctx.setLineDash([5,4]);ctx.strokeRect(x,y,w,h);ctx.setLineDash([]);
  const pts=[[x,y,"nw"],[x+w/2,y,"n"],[x+w,y,"ne"],[x+w,y+h/2,"e"],[x+w,y+h,"se"],[x+w/2,y+h,"s"],[x,y+h,"sw"],[x,y+h/2,"w"]];
  pts.forEach(([px,py])=>{ctx.beginPath();ctx.rect(px-5,py-5,10,10);ctx.fill();ctx.stroke();});
  ctx.beginPath();ctx.moveTo(x+w/2,y);ctx.lineTo(x+w/2,y-25);ctx.strokeStyle="#0d9488";ctx.stroke();
  ctx.beginPath();ctx.arc(x+w/2,y-30,5,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.restore();
}
render = function(){__baseRender();__drawSelection();};
function __hitHandle(p,o){
  const b=objBounds(o),x=b.x,y=b.y,w=b.w,h=b.h,eps=10/state.zoom;
  const handles=[["nw",x,y],["n",x+w/2,y],["ne",x+w,y],["e",x+w,y+h/2],["se",x+w,y+h],["s",x+w/2,y+h],["sw",x,y+h],["w",x,y+h/2]];
  for(const [name,hx,hy] of handles)if(Math.hypot(p.x-hx,p.y-hy)<=eps)return name;
  if(Math.hypot(p.x-(x+w/2),p.y-(y-30))<=eps)return "rotate";
  return null;
}
function __enhancedDown(e){
  if(e.button!==0)return;
  const p=canvasPoint(e);
  if(state.tool==="hand"){state.drag={kind:"pan",sx:e.clientX,sy:e.clientY,sl:scroll.scrollLeft,st:scroll.scrollTop};canvas.setPointerCapture(e.pointerId);return;}
  if(state.tool==="select"){
    const current=state.objects.find(o=>o.id===state.selected);
    if(current&&!e.shiftKey){
      const handle=__hitHandle(p,current);
      if(handle){
        pushHistory();
        if(handle==="rotate"){
          const b=objBounds(current);state.drag={kind:"rotate",id:current.id,cx:b.x+b.w/2,cy:b.y+b.h/2,startAngle:Math.atan2(p.y-(b.y+b.h/2),p.x-(b.x+b.w/2)),orig:current.rotation||0};
        }else{
          const bounds=objBounds(current);
          state.drag={kind:"resize",id:current.id,handle,orig:{...current,x:bounds.x,y:bounds.y,w:bounds.w,h:bounds.h,points:current.points?clone(current.points):undefined},start:p,ratio:bounds.w/(bounds.h||1)};
        }
        canvas.setPointerCapture(e.pointerId);return;
      }
    }
    const hit=hitTest(p);
    if(hit){
      if(!e.shiftKey && state.selectedIds?.length>1 && state.selectedIds.includes(hit.id)){
        const originals=state.objects.filter(o=>state.selectedIds.includes(o.id)).map(o=>({id:o.id,x:o.x,y:o.y,x1:o.x1,y1:o.y1,x2:o.x2,y2:o.y2,points:o.points?clone(o.points):null}));
        pushHistory();state.drag={kind:"multimove",ids:[...state.selectedIds],start:p,originals};canvas.setPointerCapture(e.pointerId);
      }else if(e.shiftKey){
        state.selectedIds=state.selectedIds||[];
        if(state.selectedIds.includes(hit.id))state.selectedIds=state.selectedIds.filter(id=>id!==hit.id);
        else state.selectedIds.push(hit.id);
        state.selected=state.selectedIds.at(-1)||null;
      }else{
        state.selected=hit.id;state.selectedIds=[hit.id];
        const b=objBounds(hit);pushHistory();
        state.drag={kind:"move",id:hit.id,start:p,orig:{...hit,x:hit.x??b.x,y:hit.y??b.y},points:hit.points?clone(hit.points):null};
        canvas.setPointerCapture(e.pointerId);
      }
    }else{
      if(!e.shiftKey){state.selected=null;state.selectedIds=[];}
      state.drag={kind:"marquee",start:p,rect:{x:p.x,y:p.y,w:0,h:0},additive:!!e.shiftKey,baseIds:e.shiftKey?[...(state.selectedIds||[])]:[]};
      canvas.setPointerCapture(e.pointerId);
    }
    render();renderLayers();showProperties();return;
  }
  pointerDown(e);
}
function __enhancedMove(e){
  const p=canvasPoint(e);$("pointer-status").textContent=`X: ${Math.round(p.x)} · Y: ${Math.round(p.y)}`;
  const d=state.drag;if(!d){return;}
  if(d.kind==="marquee"){
    const x=Math.min(d.start.x,p.x),y=Math.min(d.start.y,p.y),w=Math.abs(p.x-d.start.x),h=Math.abs(p.y-d.start.y);
    d.rect={x,y,w,h};render();return;
  }
  if(d.kind==="pan"){scroll.scrollLeft=d.sl-(e.clientX-d.sx);scroll.scrollTop=d.st-(e.clientY-d.sy);return;}
  if(d.kind==="resize"){
    const o=state.objects.find(x=>x.id===d.id);if(!o)return;
    const dx=p.x-d.start.x,dy=p.y-d.start.y,h=d.handle;
    let x=d.orig.x,y=d.orig.y,w=d.orig.w,hh=d.orig.h;
    if(h.includes("e"))w=Math.max(2,d.orig.w+dx);if(h.includes("w")){w=Math.max(2,d.orig.w-dx);x=d.orig.x+d.orig.w-w;}
    if(h.includes("s"))hh=Math.max(2,d.orig.h+dy);if(h.includes("n")){hh=Math.max(2,d.orig.h-dy);y=d.orig.y+d.orig.h-hh;}
    if((e.shiftKey||o.lockAspectRatio||__ratio.checked)&&o.type==="image"){const ratio=d.ratio;if(Math.abs(dx)>Math.abs(dy))hh=w/ratio;else w=hh*ratio;if(h.includes("w"))x=d.orig.x+d.orig.w-w;if(h.includes("n"))y=d.orig.y+d.orig.h-hh;}
    const originalBounds=objBounds(d.orig);
    const scaleX=w/originalBounds.w,scaleY=hh/originalBounds.h;
    const mapX=value=>x+(value-originalBounds.x)*scaleX;
    const mapY=value=>y+(value-originalBounds.y)*scaleY;
    if(o.type==="line"){
      o.x1=mapX(d.orig.x1);o.y1=mapY(d.orig.y1);
      o.x2=mapX(d.orig.x2);o.y2=mapY(d.orig.y2);
    }else if((o.type==="path"||o.type==="pen")&&d.orig.points){
      o.points=d.orig.points.map(point=>({x:mapX(point.x),y:mapY(point.y)}));
    }
    o.x=x;o.y=y;o.w=w;o.h=hh;render();showProperties(false);return;
  }
  if(d.kind==="rotate"){
    const o=state.objects.find(x=>x.id===d.id);if(!o)return;
    o.rotation=d.orig+(Math.atan2(p.y-d.cy,p.x-d.cx)-d.startAngle)*180/Math.PI;render();showProperties(false);return;
  }
  if(d.kind==="multimove"){
    const dx=p.x-d.start.x,dy=p.y-d.start.y;
    d.originals.forEach(a=>{const o=state.objects.find(x=>x.id===a.id);if(!o)return;
      if(a.points)o.points=a.points.map(q=>({x:q.x+dx,y:q.y+dy}));
      else if(o.type==="line"){o.x1=a.x1+dx;o.y1=a.y1+dy;o.x2=a.x2+dx;o.y2=a.y2+dy;}
      else{o.x=a.x+dx;o.y=a.y+dy;}
    });render();return;
  }
  if(d.kind==="move"){
    const o=state.objects.find(x=>x.id===d.id);if(!o)return;
    const dx=p.x-d.start.x,dy=p.y-d.start.y;
    if(d.points)o.points=d.points.map(q=>({x:q.x+dx,y:q.y+dy}));
    else if(o.type==="line"){o.x1=d.orig.x1+dx;o.y1=d.orig.y1+dy;o.x2=d.orig.x2+dx;o.y2=d.orig.y2+dy;}
    else{o.x=d.orig.x+dx;o.y=d.orig.y+dy;}
    render();showProperties(false);return;
  }
  pointerMove(e);
}
function __enhancedUp(e){
  const d=state.drag;if(!d)return;
  if(d.kind==="marquee"){
    const r=d.rect,ids=state.objects.filter(o=>o.visible!==false&&!o.locked).filter(o=>{const b=objBounds(o);return b.x<=r.x+r.w&&b.x+b.w>=r.x&&b.y<=r.y+r.h&&b.y+b.h>=r.y;}).map(o=>o.id);
    state.selectedIds=[...new Set([...(d.baseIds||[]),...ids])];state.selected=state.selectedIds.at(-1)||null;
    state.drag=null;render();renderLayers();showProperties();return;
  }
  if(["resize","rotate","multimove","move"].includes(d.kind)){
    state.drag=null;render();renderLayers();showProperties();scheduleSave();return;
  }
  pointerUp(e);
}
canvas.removeEventListener("pointerdown",pointerDown);canvas.removeEventListener("pointermove",pointerMove);
canvas.removeEventListener("pointerup",pointerUp);canvas.removeEventListener("pointercancel",pointerUp);
canvas.addEventListener("pointerdown",__enhancedDown);canvas.addEventListener("pointermove",__enhancedMove);
canvas.addEventListener("pointerup",__enhancedUp);canvas.addEventListener("pointercancel",__enhancedUp);

/* Zusätzliche Tastaturbefehle und verlaufsfähige Projektwiederherstellung */
function __isTextEntryTarget(target){
  return !!target?.closest?.('input,textarea,select,[contenteditable="true"]');
}
function initSelectionAndClipboard({
  getStageEl, getTool, getObjects, getSelectedIds, setSelectedIds,
  cloneObject, addObjects, removeObjects, commitHistory, onClipboardNotice=toast
}){
  let internalClipboard=null,pasteCount=0;
  const notice=message=>{if(typeof onClipboardNotice==="function")onClipboardNotice(message);};
  const selectedObjects=()=>{const ids=getSelectedIds();return getObjects().filter(o=>ids.includes(o.id));};
  const writeSystemClipboard=()=>{
    try{
      const payload=JSON.stringify({kind:"KreativeStudioClipboard",version:1,objects:internalClipboard});
      if(navigator.clipboard?.writeText)navigator.clipboard.writeText(payload).catch(()=>{});
    }catch(_){}
  };
  function pasteClipboard(){
    if(!internalClipboard?.length)return false;
    const offset=20*(++pasteCount);
    const created=internalClipboard.map(raw=>cloneObject(raw,{dx:offset,dy:offset}));
    if(!created.length)return false;
    commitHistory();addObjects(created);setSelectedIds(created.map(o=>o.id));
    notice(created.length===1?"Objekt eingefügt.":`${created.length} Objekte eingefügt.`);
    return true;
  }
  const onKeyDown=e=>{
    if(!getStageEl())return;
    const activeTool=getTool();
    const mod=e.metaKey||e.ctrlKey,k=e.key.toLowerCase(),textTarget=__isTextEntryTarget(e.target);
    if(!mod||textTarget||!["a","c","v","x"].includes(k))return;
    void activeTool;
    e.preventDefault();
    if(k==="a"){
      const ids=getObjects().filter(o=>o.visible!==false&&!o.locked).map(o=>o.id);
      setSelectedIds(ids);return;
    }
    if(k==="c"){
      const selected=selectedObjects();
      if(!selected.length){internalClipboard=null;pasteCount=0;return;}
      internalClipboard=selected.map(o=>clone(o));pasteCount=0;writeSystemClipboard();
      notice(selected.length===1?"Objekt kopiert.":`${selected.length} Objekte kopiert.`);return;
    }
    if(k==="x"){
      const selected=selectedObjects();if(!selected.length)return;
      internalClipboard=selected.map(o=>clone(o));pasteCount=0;commitHistory();
      removeObjects(selected.map(o=>o.id));setSelectedIds([]);writeSystemClipboard();
      notice(selected.length===1?"Objekt ausgeschnitten.":`${selected.length} Objekte ausgeschnitten.`);return;
    }
    if(k==="v"){pasteClipboard();}
  };
  document.addEventListener("keydown",onKeyDown);
  return {destroy(){document.removeEventListener("keydown",onKeyDown);internalClipboard=null;pasteCount=0;}};
}
const __selectionClipboardController=initSelectionAndClipboard({
  getStageEl:()=>canvas,
  getTool:()=>state.tool,
  getObjects:()=>state.objects,
  getSelectedIds:()=>state.selectedIds?.length?state.selectedIds:(state.selected?[state.selected]:[]),
  setSelectedIds(ids){state.selectedIds=[...ids];state.selected=state.selectedIds.at(-1)||null;render();renderLayers();showProperties();},
  cloneObject,
  addObjects(objects){state.objects.push(...objects);render();renderLayers();showProperties();scheduleSave();},
  removeObjects(ids){const remove=new Set(ids);state.objects=state.objects.filter(o=>!remove.has(o.id));},
  commitHistory:pushHistory,
  onClipboardNotice:toast
});

const __originalSaveProject=saveProject;
saveProject=function(){
  commitCurrentPage();
  const data={version:2,name:$("project-name").value,page:state.page,pages:state.pages,pageIndex:state.pageIndex,objects:state.objects,
    history:state.history,future:state.future};
  download(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),(data.name||"kreativestudio")+".kreativestudio");
  markSaved();
};
$("save-btn").onclick=()=>{
  commitCurrentPage();
  const data={version:2,name:$("project-name").value,page:state.page,pages:state.pages,pageIndex:state.pageIndex,objects:state.objects,history:state.history,future:state.future};
  try{localStorage.setItem("kreativestudio-project",JSON.stringify(data));markSaved();toast("Projekt lokal gespeichert.");}
  catch(err){toast("Lokaler Speicher ist voll. Bitte Projektdatei herunterladen.");}
  saveProject();
};

/* Zentrale, transparente Format-Matrix.
   importMode/exportMode: native | converted | fallback-only */
const FORMAT_SUPPORT = Object.freeze({
  eps:{category:"vector",importMode:"fallback-only",exportMode:"fallback-only",importNote:"EPS benötigt einen spezialisierten PostScript-Konverter.",exportNote:"EPS-Export benötigt einen externen Vektor-/PostScript-Konverter."},
  svg:{category:"vector",importMode:"native",exportMode:"native",importNote:"Bereinigter SVG-Import als Rasterobjekt.",exportNote:"SVG-Vektorexport verfügbar."},
  cdr:{category:"vector",importMode:"fallback-only",exportMode:"fallback-only",importNote:"CorelDRAW-Datei benötigt CorelDRAW oder einen Konverter.",exportNote:"CDR-Export benötigt CorelDRAW oder einen Konverter."},
  wmf:{category:"vector",importMode:"fallback-only",exportMode:"fallback-only",importNote:"WMF benötigt einen Metafile-Konverter.",exportNote:"WMF-Export benötigt einen Metafile-Konverter."},
  emf:{category:"vector",importMode:"fallback-only",exportMode:"fallback-only",importNote:"EMF benötigt einen Metafile-Konverter.",exportNote:"EMF-Export benötigt einen Metafile-Konverter."},
  jpg:{category:"raster",importMode:"native",exportMode:"native"},jpeg:{category:"raster",importMode:"native",exportMode:"native"},
  png:{category:"raster",importMode:"native",exportMode:"native"},gif:{category:"raster",importMode:"native",exportMode:"fallback-only",exportNote:"GIF-Export benötigt einen GIF-Encoder; Import ist nativ."},
  webp:{category:"raster",importMode:"native",exportMode:"native"},
  tif:{category:"raster",importMode:"fallback-only",exportMode:"fallback-only",importNote:"TIFF benötigt einen TIFF-Decoder.",exportNote:"TIFF-Export benötigt einen TIFF-Encoder."},
  tiff:{category:"raster",importMode:"fallback-only",exportMode:"fallback-only",importNote:"TIFF benötigt einen TIFF-Decoder.",exportNote:"TIFF-Export benötigt einen TIFF-Encoder."},
  bmp:{category:"raster",importMode:"converted",exportMode:"fallback-only",importNote:"Importversuch über Browser-Bilddecoder; abhängig vom Browser.",exportNote:"BMP-Export benötigt einen Encoder."},
  ico:{category:"raster",importMode:"converted",exportMode:"fallback-only",importNote:"Importversuch über Browser-Bilddecoder; abhängig vom Browser.",exportNote:"ICO-Export benötigt einen Icon-Encoder."},
  avif:{category:"raster",importMode:"converted",exportMode:"fallback-only",importNote:"Importversuch über Browser-Bilddecoder; abhängig von Browser/Codec.",exportNote:"AVIF-Export benötigt einen unterstützten Encoder."},
  heic:{category:"raster",importMode:"converted",exportMode:"fallback-only",importNote:"Importversuch über Browser-Bilddecoder; HEIC wird häufig nicht unterstützt.",exportNote:"HEIC-Export benötigt einen HEIF-Encoder."},
  heif:{category:"raster",importMode:"converted",exportMode:"fallback-only",importNote:"Importversuch über Browser-Bilddecoder; HEIF wird häufig nicht unterstützt.",exportNote:"HEIF-Export benötigt einen HEIF-Encoder."},
  tga:{category:"raster",importMode:"fallback-only",exportMode:"fallback-only",importNote:"TGA benötigt einen spezialisierten Bilddecoder.",exportNote:"TGA-Export benötigt einen Encoder."},
  pcx:{category:"raster",importMode:"fallback-only",exportMode:"fallback-only",importNote:"PCX benötigt einen spezialisierten Bilddecoder.",exportNote:"PCX-Export benötigt einen Encoder."},
  jp2:{category:"raster",importMode:"fallback-only",exportMode:"fallback-only",importNote:"JPEG 2000 benötigt einen passenden Codec.",exportNote:"JPEG 2000-Export benötigt einen passenden Codec."},
  j2k:{category:"raster",importMode:"fallback-only",exportMode:"fallback-only",importNote:"JPEG 2000 benötigt einen passenden Codec.",exportNote:"JPEG 2000-Export benötigt einen passenden Codec."},
  dng:{category:"raw",importMode:"fallback-only",exportMode:"fallback-only",importNote:"RAW-Entwicklung benötigt einen Kamera-RAW-Konverter.",exportNote:"RAW-Export ist kein Browser-Workflow."},
  cr2:{category:"raw",importMode:"fallback-only",exportMode:"fallback-only",importNote:"Canon-RAW benötigt einen Kamera-RAW-Konverter.",exportNote:"RAW-Export ist kein Browser-Workflow."},
  cr3:{category:"raw",importMode:"fallback-only",exportMode:"fallback-only",importNote:"Canon-RAW benötigt einen Kamera-RAW-Konverter.",exportNote:"RAW-Export ist kein Browser-Workflow."},
  nef:{category:"raw",importMode:"fallback-only",exportMode:"fallback-only",importNote:"Nikon-RAW benötigt einen Kamera-RAW-Konverter.",exportNote:"RAW-Export ist kein Browser-Workflow."},
  arw:{category:"raw",importMode:"fallback-only",exportMode:"fallback-only",importNote:"Sony-RAW benötigt einen Kamera-RAW-Konverter.",exportNote:"RAW-Export ist kein Browser-Workflow."},
  orf:{category:"raw",importMode:"fallback-only",exportMode:"fallback-only",importNote:"Olympus-RAW benötigt einen Kamera-RAW-Konverter.",exportNote:"RAW-Export ist kein Browser-Workflow."},
  rw2:{category:"raw",importMode:"fallback-only",exportMode:"fallback-only",importNote:"Panasonic-RAW benötigt einen Kamera-RAW-Konverter.",exportNote:"RAW-Export ist kein Browser-Workflow."},
  raf:{category:"raw",importMode:"fallback-only",exportMode:"fallback-only",importNote:"Fujifilm-RAW benötigt einen Kamera-RAW-Konverter.",exportNote:"RAW-Export ist kein Browser-Workflow."},
  ppt:{category:"presentation",importMode:"fallback-only",exportMode:"fallback-only",importNote:"PPT benötigt PowerPoint-/LibreOffice-Konvertierung.",exportNote:"PPT-Export benötigt eine Präsentations-Engine."},
  pptx:{category:"presentation",importMode:"fallback-only",exportMode:"fallback-only",importNote:"PPTX benötigt eine Folien-Engine; bitte als PDF exportieren.",exportNote:"PPTX-Export benötigt eine Präsentations-Engine."},
  key:{category:"presentation",importMode:"fallback-only",exportMode:"fallback-only",importNote:"KEY benötigt Apple Keynote oder eine Konvertierung.",exportNote:"KEY-Export benötigt Apple Keynote."},
  odp:{category:"presentation",importMode:"fallback-only",exportMode:"fallback-only",importNote:"ODP benötigt eine Präsentations-Engine.",exportNote:"ODP-Export benötigt eine Präsentations-Engine."},
  doc:{category:"document",importMode:"fallback-only",exportMode:"fallback-only",importNote:"DOC benötigt eine Office-/LibreOffice-Konvertierung.",exportNote:"DOC-Export benötigt eine Textverarbeitungs-Engine."},
  docx:{category:"document",importMode:"converted",exportMode:"fallback-only",importNote:"Textextraktion möglich; Formatierung/Medien gehen teilweise verloren.",exportNote:"DOCX-Export benötigt eine Dokument-Engine."},
  rtf:{category:"document",importMode:"converted",exportMode:"converted",importNote:"Einfache Textextraktion; Formatierung wird reduziert.",exportNote:"RTF-Export enthält Text, keine vollständige Layoutübernahme."},
  txt:{category:"document",importMode:"native",exportMode:"native"},
  pdf:{category:"document",importMode:"converted",exportMode:"converted",importNote:"PDF-Seiten werden als Rasterbilder importiert.",exportNote:"PDF-Ausgabe über den Browser-Druckdialog."}
});
window.KS_FORMAT_SUPPORT = FORMAT_SUPPORT;

/* Zentraler Dateiimport. Nicht unterstützte Strukturen werden ausdrücklich gemeldet. */
const __fileInput=document.createElement("input");
__fileInput.type="file";__fileInput.multiple=true;
__fileInput.accept=".eps,.svg,.cdr,.wmf,.emf,.jpg,.jpeg,.png,.tif,.tiff,.gif,.webp,.bmp,.heic,.heif,.tga,.pcx,.ico,.avif,.jp2,.j2k,.dng,.cr2,.cr3,.nef,.arw,.orf,.rw2,.raf,.ppt,.pptx,.key,.odp,.doc,.docx,.rtf,.txt,.pdf";
__fileInput.hidden=true;document.body.append(__fileInput);
function __loadScript(url){return new Promise((resolve,reject)=>{const s=document.createElement("script");s.src=url;s.onload=resolve;s.onerror=reject;document.head.append(s);});}
function __addImportedText(text,name){
  const lines=String(text||"").replace(/\r/g,"").split("\n");
  const block=lines.slice(0,120).join("\n");
  addObject({type:"text",name:name||"Importierter Text",x:55,y:55,w:Math.min(state.page.w-110,620),h:Math.max(50,lines.length*30),text:block,fontSize:22,fill:"#0f172a",color:"#0f172a",strokeWidth:0});
}
async function __importConvertedRaster(file){
  if(typeof createImageBitmap!=="function")throw Error("Dieser Browser kann das Bildformat nicht direkt dekodieren.");
  let bitmap;
  try{bitmap=await createImageBitmap(file);}catch{throw Error("Browser unterstützt den benötigten Bild-Codec nicht. Bitte als PNG oder JPEG konvertieren.");}
  try{
    if(!bitmap.width||!bitmap.height||bitmap.width>12000||bitmap.height>12000)throw Error("Ungültige oder zu große Bildabmessungen.");
    const c=document.createElement("canvas");c.width=bitmap.width;c.height=bitmap.height;
    const cctx=c.getContext("2d");if(!cctx)throw Error("Canvas-Kontext nicht verfügbar.");
    cctx.drawImage(bitmap,0,0);
    const src=c.toDataURL("image/png");
    const maxW=canvas.width*.65,maxH=canvas.height*.65,scale=Math.min(maxW/c.width,maxH/c.height,1);
    addObject({type:"image",name:String(file.name).slice(0,160),x:(canvas.width-c.width*scale)/2,y:(canvas.height-c.height*scale)/2,w:c.width*scale,h:c.height*scale,src,fill:"transparent",strokeWidth:0});
    toast(`${file.name}: als PNG-Vorschau importiert; Originalformat wird nicht beibehalten.`);
  }finally{bitmap.close?.();}
}
async function __importFile(file){
  if(!file||file.size>25*1024*1024)throw Error("Datei fehlt oder überschreitet 25 MB");
  const ext=file.name.split(".").pop().toLowerCase();
  const format=FORMAT_SUPPORT[ext];
  if(!format){toast(`${file.name}: Dateiendung .${ext} ist nicht in der Format-Matrix hinterlegt.`);return;}
  if(format.importMode==="fallback-only"){
    const detail=format.importNote||"Für dieses Format ist ein externer Konverter erforderlich.";
    toast(`${file.name} – Fallback: ${detail}`);
    return;
  }
  if(["png","jpg","jpeg","webp","gif"].includes(ext)){handleImage(file);return;}
  if(format.importMode==="converted"&&["bmp","ico","avif","heic","heif"].includes(ext)){await __importConvertedRaster(file);return;}
  if(ext==="svg"){
    if(file.size>5*1024*1024)throw Error("SVG-Datei zu groß (Maximum: 5 MB)");
    const raw=await file.text();
    const parsed=new DOMParser().parseFromString(raw,"image/svg+xml");
    if(parsed.querySelector("parsererror")||parsed.documentElement.localName!=="svg")throw Error("Ungültige SVG-Datei");
    parsed.querySelectorAll("script,style,link,foreignObject,iframe,object,embed,audio,video,animate,animateTransform,animateMotion,set").forEach(n=>n.remove());
    parsed.querySelectorAll("*").forEach(el=>[...el.attributes].forEach(a=>{
      const n=a.name.toLowerCase(),v=a.value.trim();
      if(n.startsWith("on")||n==="xml:base"||((n==="href"||n.endsWith(":href"))&&!v.startsWith("#"))||/url\s*\(/i.test(v))el.removeAttribute(a.name);
    }));
    const safe=new XMLSerializer().serializeToString(parsed.documentElement);
    const blob=new Blob([safe],{type:"image/svg+xml"});handleImage(new File([blob],file.name,{type:"image/svg+xml"}),true);
    toast("SVG bereinigt importiert. Einzelne SVG-Pfade sind nicht separat editierbar.");return;
  }
  if(ext==="txt"||ext==="rtf"){
    let t=await file.text();if(ext==="rtf")t=t.replace(/\\par[d]?/g,"\n").replace(/\\'[0-9a-f]{2}/gi,"").replace(/\\[a-z]+-?\d* ?/gi,"").replace(/[{}]/g,"");
    __addImportedText(t,file.name);return;
  }
  if(ext==="pdf"){
    try{
      if(!window.pdfjsLib)await __loadScript("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js");
      pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
      const pdf=await pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise;
      for(let n=1;n<=Math.min(pdf.numPages,30);n++){
        const page=await pdf.getPage(n),vp=page.getViewport({scale:1.35}),c=document.createElement("canvas");c.width=vp.width;c.height=vp.height;
        await page.render({canvasContext:c.getContext("2d"),viewport:vp}).promise;
        const src=c.toDataURL("image/png");const im=new Image();im.src=src;await im.decode();
        const scale=Math.min((state.page.w-80)/im.width,(state.page.h-80)/im.height,1);
        addObject({type:"image",name:`PDF Seite ${n}`,x:40,y:40,w:im.width*scale,h:im.height*scale,src,fill:"transparent",strokeWidth:0});
        if(n<pdf.numPages){commitCurrentPage();const pg={...clone(state.page),objects:[]};state.pages.push(pg);state.pageIndex=state.pages.length-1;state.objects=[];}
      }
      toast(`PDF importiert: ${pdf.numPages} Seite(n), maximal 30. Seiteninhalt liegt als Bild vor.`);
    }catch(err){toast("PDF-Import nicht möglich: "+err.message);}
    return;
  }
  if(ext==="docx"){
    try{
      if(!window.mammoth)await __loadScript("https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.8.0/mammoth.browser.min.js");
      const result=await mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()});
      __addImportedText(result.value,file.name);
      toast("DOCX-Text importiert. Komplexe Formatierung, Tabellen und eingebettete Medien werden nicht vollständig übernommen.");
    }catch(err){toast("DOCX-Import nicht möglich: "+err.message);}
    return;
  }
  if(ext==="pptx"){toast("PPTX wird derzeit nicht strukturerhaltend importiert. Bitte Folien zunächst als PDF exportieren; diese werden seitenweise als Bild importiert.");return;}
  toast(`${file.name}: Für dieses Format ist kein nativer Browser-Import verfügbar.`);
}
__fileInput.addEventListener("change",async e=>{for(const f of e.target.files){try{await __importFile(f);}catch(err){toast(`${f.name}: ${err.message}`);}}e.target.value="";});
document.addEventListener("dragover",e=>{if(e.dataTransfer?.types?.includes("Files"))e.preventDefault();});
document.addEventListener("drop",e=>{
  if(!e.dataTransfer?.files?.length)return;
  if(e.target.closest("#canvas-area")){e.preventDefault();for(const f of e.dataTransfer.files)__importFile(f);}
});
const __importButton=document.createElement("button");
__importButton.type="button";__importButton.textContent="Importieren";
__importButton.className="button-like";__importButton.title="Dateien importieren – unterstützte und eingeschränkt unterstützte Formate";
__importButton.addEventListener("click",()=>__fileInput.click());
document.querySelector(".context-actions")?.append(__importButton);

/* Persistiert auch den Verlauf, damit Undo/Redo nach erneutem Öffnen erhalten bleibt. */
scheduleSave = function(){
  $("save-status").textContent="Änderungen…";
  clearTimeout(state.saveTimer);
  state.saveTimer=setTimeout(()=>{
    commitCurrentPage();
    const payload={version:2,name:$("project-name").value,page:state.page,pages:state.pages,pageIndex:state.pageIndex,objects:state.objects,history:state.history,future:state.future};
    try{localStorage.setItem("kreativestudio-project",JSON.stringify(payload));markSaved();}
    catch(err){$("save-status").textContent="Speicher voll – Projekt herunterladen";}
  },650);
};
function validateProjectData(d){
  const allowedTypes=new Set(["rect","ellipse","line","text","pen","path","image","comment"]);
  const validColorValue=value=>typeof value==="string"&&(/^(#[0-9a-f]{6}|transparent)$/i.test(value));
  if(!d||typeof d!=="object"||!d.page||!Array.isArray(d.objects))throw new Error("Ungültige Projektstruktur");
  const validPage=p=>p&&Number.isFinite(p.w)&&Number.isFinite(p.h)&&p.w>=64&&p.h>=64&&p.w<=6000&&p.h<=6000&&validColorValue(p.bg);
  if(!validPage(d.page))throw new Error("Ungültige Seitengröße");
  if(d.objects.length>5000)throw new Error("Zu viele Objekte (Maximum: 5.000)");
  const checkObjects=arr=>arr.map(o=>{
    if(!o||typeof o!=="object"||!allowedTypes.has(o.type))throw new Error("Unbekannter Objekttyp in Projektdatei");
    const clean={...o};
    for(const k of ["x","y","w","h","x1","y1","x2","y2","rotation","strokeWidth","fontSize","opacity"]){if(clean[k]!==undefined&&(!Number.isFinite(Number(clean[k]))||Math.abs(Number(clean[k]))>100000))throw new Error("Ungültige Objektkoordinaten");}
    const required=o.type==="line"?["x1","y1","x2","y2"]:["x","y","w","h"];
    if(required.some(key=>!Number.isFinite(Number(clean[key]))))throw new Error("Objekt enthält unvollständige Koordinaten");
    if(["fill","stroke","color"].some(key=>clean[key]!==undefined&&!validColorValue(clean[key])))throw new Error("Ungültige Objektfarbe");
    if(o.type==="path"||o.type==="pen"){
      if(!Array.isArray(clean.points)||clean.points.length===0||clean.points.length>50000)throw new Error("Ungültiger oder zu großer Pfad");
      clean.points=clean.points.map(point=>{
        if(!point||!Number.isFinite(Number(point.x))||!Number.isFinite(Number(point.y))||Math.abs(Number(point.x))>100000||Math.abs(Number(point.y))>100000)throw new Error("Ungültiger Pfadpunkt");
        return{x:Number(point.x),y:Number(point.y)};
      });
    }
    if(clean.type==="image"){
      if(typeof clean.src!=="string"||!/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(clean.src))throw new Error("Bildobjekt enthält keine unterstützte lokale Bilddatei");
      if(clean.src.length>18_000_000)throw new Error("Ein eingebettetes Bild überschreitet die zulässige Größe");
    }
    if(clean.type==="text")clean.text=String(clean.text??"").slice(0,100000);
    clean.name=String(clean.name??clean.type).slice(0,160);
    clean.id=String(clean.id??uid()).slice(0,80);
    return clean;
  });
  const pages=Array.isArray(d.pages)&&d.pages.length?d.pages:[{...d.page,objects:d.objects}];
  if(pages.length>100)throw new Error("Zu viele Seiten (Maximum: 100)");
  pages.forEach(pg=>{if(!validPage(pg)||!Array.isArray(pg.objects)||pg.objects.length>5000)throw new Error("Ungültige Seite oder zu viele Objekte in Projektdatei");});
  return {page:d.page,pages:pages.map(pg=>({...pg,objects:checkObjects(pg.objects)})),pageIndex:Math.max(0,Math.min(Number(d.pageIndex)||0,pages.length-1)),objects:checkObjects(d.objects),name:String(d.name||"KreativeStudio-Projekt").slice(0,160),history:Array.isArray(d.history)?d.history.slice(-80):[],future:Array.isArray(d.future)?d.future.slice(-80):[]};
}
$("project-upload").onchange=e=>{
  const f=e.target.files[0];if(!f)return;
  if(f.size>30*1024*1024){toast("Projektdatei zu groß (Maximum: 30 MB).");e.target.value="";return;}
  const r=new FileReader();
  r.onload=()=>{try{
    const d=validateProjectData(JSON.parse(r.result));
    state.page=clone(d.page);state.pages=clone(d.pages);state.pageIndex=d.pageIndex;state.objects=clone(d.objects);
    state.history=d.history;state.future=d.future;state.selected=null;state.selectedIds=[];
    $("project-name").value=d.name||f.name;imageCache.clear();resizeCanvas();render();renderLayers();showProperties();updateUndoButtons();scheduleSave();toast("Geprüftes Projekt geöffnet.");
  }catch(err){toast("Projektdatei abgelehnt: "+err.message);}};
  r.onerror=()=>toast("Projektdatei konnte nicht gelesen werden.");r.readAsText(f);e.target.value="";
};

/* Bild-/Objektattribute, die in der Ausgangsoberfläche noch fehlten */
const __propBox=$("object-properties");
const __opacityLabel=document.createElement("label");__opacityLabel.textContent="Deckkraft";
const __opacity=document.createElement("input");__opacity.type="range";__opacity.min="0";__opacity.max="100";__opacity.value="100";__opacity.id="prop-opacity";
__opacityLabel.append(__opacity);__propBox.append(__opacityLabel);
const __ratioLabel=document.createElement("label");__ratioLabel.style.display="flex";__ratioLabel.style.alignItems="center";__ratioLabel.style.gap="8px";
const __ratio=document.createElement("input");__ratio.type="checkbox";__ratio.id="ratio-lock";__ratioLabel.append(__ratio,document.createTextNode("Seitenverhältnis sperren"));__propBox.append(__ratioLabel);
const __replace=document.createElement("button");__replace.type="button";__replace.className="button-like";__replace.textContent="Bild ersetzen";__replace.id="replace-image";__propBox.append(__replace);
__replace.addEventListener("click",()=>{
  const o=getSelected();
  if(o?.type!=="image")return;
  const input=document.createElement("input");
  input.type="file";input.accept=".png,.jpg,.jpeg,.webp,.gif,.bmp,.ico,.avif,.heic,.heif,image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif";
  input.onchange=()=>{
    const file=input.files?.[0];
    if(!file)return;
    if(file.size>20*1024*1024){toast("Bild zu groß (Maximum: 20 MB).");return;}
    if(!["image/png","image/jpeg","image/webp","image/gif"].includes(file.type)){toast("Bitte eine PNG-, JPEG-, WebP- oder GIF-Datei auswählen.");return;}
    const reader=new FileReader();
    reader.onerror=()=>toast("Bilddatei konnte nicht gelesen werden.");
    reader.onload=()=>{
      const image=new Image();
      image.onerror=()=>toast("Datei ist kein unterstütztes, lesbares Bild.");
      image.onload=()=>{
        if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth>12000||image.naturalHeight>12000){toast("Ungültige oder zu große Bildabmessungen.");return;}
        pushHistory();o.src=reader.result;imageCache.delete(o.id);render();scheduleSave();
      };
      image.src=reader.result;
    };
    reader.readAsDataURL(file);
  };
  input.click();
});
__opacity.addEventListener("pointerdown",()=>{if(getSelected())pushHistory();});
__opacity.addEventListener("input",()=>{const o=getSelected();if(o){o.opacity=Number(__opacity.value)/100;render();}});
__opacity.addEventListener("change",()=>{const o=getSelected();if(o){scheduleSave();}});
const __oldShowProperties=showProperties;
showProperties=function(renderFields=true){
  __oldShowProperties(renderFields);
  const o=getSelected();__replace.classList.toggle("hidden",o?.type!=="image");
  if(o&&renderFields){__opacity.value=Math.round((o.opacity??1)*100);__ratio.checked=!!o.lockAspectRatio;}
};
__ratio.addEventListener("change",()=>{const o=getSelected();if(o){pushHistory();o.lockAspectRatio=__ratio.checked;scheduleSave();}});
