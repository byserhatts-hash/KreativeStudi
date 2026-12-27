const fs = require("node:fs");
const path = require("node:path");

const root = __dirname;
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const html = read("index.html");
const js = read("app.js");
const css = read("styles.css");
const packageJson = JSON.parse(read("package.json"));
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id);
const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);

if (duplicates.length) {
  throw new Error(`Doppelte HTML-IDs: ${[...new Set(duplicates)].join(", ")}`);
}

if ((html.match(/<!doctype\s+html/gi) || []).length !== 1) {
  throw new Error("index.html muss genau ein HTML-Dokument enthalten.");
}
if ((html.match(/<html\b/gi) || []).length !== 1 || (html.match(/<\/html>/gi) || []).length !== 1) {
  throw new Error("index.html enthält doppelte oder unvollständige Dokumentrahmen.");
}

for (const [, file] of html.matchAll(/(?:src|href)="([^"]+\.(?:js|css|svg))"/g)) {
  if (/^(https?:)?\/\//i.test(file)) continue;
  if (!fs.existsSync(path.resolve(root, file))) {
    throw new Error(`Fehlende lokale Ressource: ${file}`);
  }
}

const dynamicIds = new Set(["prop-opacity", "ratio-lock", "replace-image"]);
const referencedIds = new Set([
  ...[...js.matchAll(/\$\("([^"]+)"\)/g)].map(([, id]) => id),
  ...[...js.matchAll(/getElementById\("([^"]+)"\)/g)].map(([, id]) => id)
]);
const missingIds = [...referencedIds].filter(id => !ids.includes(id) && !dynamicIds.has(id));
if (missingIds.length) {
  throw new Error(`JavaScript referenziert fehlende HTML-IDs: ${missingIds.join(", ")}`);
}

const functionNames = [...js.matchAll(/\bfunction\s+([\w$]+)\s*\(/g)].map(([, name]) => name);
const duplicateFunctions = functionNames.filter((name, index) => functionNames.indexOf(name) !== index);
if (duplicateFunctions.length) {
  throw new Error(`Doppelte Funktionsdefinitionen: ${[...new Set(duplicateFunctions)].join(", ")}`);
}

for (const required of [
  "function validateProjectData",
  "function saveProject",
  "function doExport",
  "function switchPage",
  "function undo",
  "function redo"
]) {
  if (!js.includes(required)) throw new Error(`Erforderliche Funktion fehlt: ${required}`);
}

if (!packageJson.scripts?.test || !packageJson.scripts?.["check:syntax"]) {
  throw new Error("npm-Test- und Syntaxprüfungen sind nicht konfiguriert.");
}
if (!css.trim() || !js.trim()) {
  throw new Error("CSS oder JavaScript ist leer.");
}

console.log(`Static checks passed: ${ids.length} eindeutige IDs, lokale Ressourcen und Kernfunktionen vorhanden.`);
if (missingIds.length) {
  throw new Error(`JavaScript referenziert fehlende HTML-IDs: ${missingIds.join(", ")}`);
}

const functionNames = [...js.matchAll(/\bfunction\s+([\w$]+)\s*\(/g)].map(([, name]) => name);
const duplicateFunctions = functionNames.filter((name, index) => functionNames.indexOf(name) !== index);
if (duplicateFunctions.length) {
  throw new Error(`Doppelte Funktionsdefinitionen: ${[...new Set(duplicateFunctions)].join(", ")}`);
}

const requiredTools = [
  "select","rectSelect","ellipseSelect","lasso","polygonLasso","magicWand",
  "move","crop","hand","text","rect","ellipse","line","triangle","polygon",
  "freeShape","pen","pencil","bezier","eyedropper","eraser","bucket","gradient"
];
const toolIds = [...html.matchAll(/\bdata-tool="([^"]+)"/g)].map(([, id]) => id);
const missingTools = requiredTools.filter(tool => !toolIds.includes(tool));
if (missingTools.length) {
  throw new Error(`Fehlende Werkzeugbuttons: ${missingTools.join(", ")}`);
}

for (const required of [
  "function validateProjectData",
  "function saveProject",
  "function doExport",
  "function createExportCanvas",
  "function createImagePdf",
  "function exportImage",
  "function exportPDF",
  "function download",
  "function switchPage",
  "function openAutosavedProject",
  "function undo",
  "function redo",
  "function renderLayers",
  "function capturePointer"
]) {
  if (!js.includes(required)) throw new Error(`Erforderliche Funktion fehlt: ${required}`);
}

if (!packageJson.scripts?.test || !packageJson.scripts?.["check:syntax"]) {
  throw new Error("npm-Test- und Syntaxprüfungen sind nicht konfiguriert.");
}
if (!css.trim() || !js.trim()) {
  throw new Error("CSS oder JavaScript ist leer.");
}

console.log(`Static checks passed: ${ids.length} eindeutige IDs, lokale Ressourcen und Kernfunktionen vorhanden.`);
const $ = (id) => document.getElementById(id);
const canvas = $("design-canvas"), ctx = canvas.getContext("2d");
const wrap = $("page-wrap"), scroll = $("canvas-scroll");
const state = {
  page: {name:"A4", w:794, h:1123, mmW:210, mmH:297, bg:"#ffffff", bleed:3},
  pages: [], pageIndex:0, objects:[], selected:null, tool:"select",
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
function restore(s){state.page=clone(s.page);state.pages=clone(s.pages);state.pageIndex=s.pageIndex;state.objects=clone(s.objects);state.selected=null;resizeCanvas();render();renderLayers();showProperties();updateUndoButtons();}
function undo(){if(!state.history.length)return;state.future.push(snapshot());restore(state.history.pop());}
function redo(){if(!state.future.length)return;state.history.push(snapshot());restore(state.future.pop());}
function updateUndoButtons(){$("undo-btn").disabled=!state.history.length;$("redo-btn").disabled=!state.future.length;}
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.remove("hidden");clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.add("hidden"),2400);}
function markSaved(){ $("save-status").textContent="Gespeichert"; }
function scheduleSave(){ $("save-status").textContent="Änderungen…";clearTimeout(state.saveTimer);state.saveTimer=setTimeout(()=>{commitCurrentPage();localStorage.setItem("kreativestudio-project",JSON.stringify({version:3,name:$("project-name").value,page:state.page,pages:state.pages,pageIndex:state.pageIndex,objects:state.objects}));markSaved();},500);}
function resizeCanvas(){canvas.width=state.page.w;canvas.height=state.page.h;canvas.style.width=(state.page.w*state.zoom)+"px";canvas.style.height=(state.page.h*state.zoom)+"px";wrap.style.width=(state.page.w*state.zoom)+"px";wrap.style.height=(state.page.h*state.zoom)+"px";$("page-label").textContent=`Seite ${state.pageIndex+1} · ${state.page.name}`; $("zoom-select").value=String(Math.round(state.zoom*100));}
function addObject(o){pushHistory();const obj={id:uid(),name:o.name||o.type,visible:true,locked:false,opacity:state.opacity,fill:state.fill,stroke:state.stroke,strokeWidth:state.strokeWidth,rotation:0,...o};state.objects.push(obj);state.selected=obj.id;render();renderLayers();showProperties();scheduleSave();return obj;}
function getSelected(){return state.objects.find(o=>o.id===state.selected)||null;}
function objBounds(o){if(o.type==="line"||o.type==="path"||o.type==="pen"){const xs=o.points.map(p=>p.x),ys=o.points.map(p=>p.y);return{x:Math.min(...xs),y:Math.min(...ys),w:Math.max(1,Math.max(...xs)-Math.min(...xs)),h:Math.max(1,Math.max(...ys)-Math.min(...ys))};}return{x:o.x,y:o.y,w:o.w,h:o.h};}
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
 const o=getSelected();if(o){const b=objBounds(o);ctx.save();ctx.strokeStyle="#0d9488";ctx.lineWidth=1.5;ctx.setLineDash([5,4]);ctx.strokeRect(b.x-4,b.y-4,b.w+8,b.h+8);ctx.setLineDash([]);[[b.x-4,b.y-4],[b.x+b.w+4,b.y-4],[b.x-4,b.y+b.h+4],[b.x+b.w+4,b.y+b.h+4]].forEach(([x,y])=>{ctx.fillStyle="#fff";ctx.strokeStyle="#0d9488";ctx.fillRect(x-4,y-4,8,8);ctx.strokeRect(x-4,y-4,8,8);});ctx.restore();}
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
function pointerUp(){const d=state.drag;if(!d)return;state.drag=null;if(d.kind==="move"){render();renderLayers();showProperties();scheduleSave();return;}if(d.kind==="draw"){const p=d.last,x=Math.min(d.start.x,p.x),y=Math.min(d.start.y,p.y),w=Math.max(2,Math.abs(p.x-d.start.x)),h=Math.max(2,Math.abs(p.y-d.start.y));let o;if(d.tool==="pen"){o={type:"pen",name:"Pinselstrich",points:d.points,fill:"transparent"};}else if(d.tool==="line"){o={type:"line",name:"Linie",x1:d.start.x,y1:d.start.y,x2:p.x,y2:p.y,x:x,y:y,w:w,h:h,fill:"transparent"};}else{o={type:d.tool,name:d.tool==="rect"?"Rechteck":"Ellipse",x,y,w,h};}const obj={id:uid(),visible:true,locked:false,opacity:state.opacity,fill:state.fill,stroke:state.stroke,strokeWidth:state.strokeWidth,rotation:0,...o};state.objects.push(obj);state.selected=obj.id;render();renderLayers();showProperties();scheduleSave();}}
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
function renderLayers(){const list=$("layers-list");list.innerHTML="";[...state.objects].reverse().forEach(o=>{const row=document.createElement("div");row.className="layer-row"+(o.id===state.selected?" selected":"");const icon=o.type==="text"?"T":o.type==="image"?"▧":o.type==="ellipse"?"◯":o.type==="pen"?"✎":"□";const label=document.createElement("span");label.textContent=icon+"  "+(o.name||o.type);row.append(label);const vis=document.createElement("button");vis.textContent=o.visible===false?"○":"◉";vis.title="Sichtbarkeit";vis.onclick=e=>{e.stopPropagation();o.visible=o.visible===false;render();renderLayers();scheduleSave();};row.append(vis);row.onclick=()=>{state.selected=o.id;render();renderLayers();showProperties();};list.append(row);});}
function deleteSelected(){const o=getSelected();if(!o)return;pushHistory();state.objects=state.objects.filter(x=>x.id!==o.id);state.selected=null;render();renderLayers();showProperties();scheduleSave();}
$("delete-object").onclick=deleteSelected;
$("layer-up").onclick=()=>moveLayer(1);$("layer-down").onclick=()=>moveLayer(-1);
function moveLayer(dir){const i=state.objects.findIndex(o=>o.id===state.selected);if(i<0)return;pushHistory();const j=Math.max(0,Math.min(state.objects.length-1,i+dir));[state.objects[i],state.objects[j]]=[state.objects[j],state.objects[i]];render();renderLayers();scheduleSave();}
$("layer-duplicate").onclick=()=>{const o=getSelected();if(!o)return;const c=clone(o);c.id=uid();c.name=(c.name||c.type)+" Kopie";if(c.x!==undefined)c.x+=18;if(c.y!==undefined)c.y+=18;if(c.points)c.points=c.points.map(p=>({x:p.x+18,y:p.y+18}));pushHistory();state.objects.push(c);state.selected=c.id;render();renderLayers();showProperties();scheduleSave();};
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
    im.onload=()=>{if(!im.naturalWidth||!im.naturalHeight||im.naturalWidth>12000||im.naturalHeight>12000){toast("Ungültige oder zu große Bildabmessungen.");return;}const maxW=canvas.width*.65,maxH=canvas.height*.65,scale=Math.min(maxW/im.width,maxH/im.height,1);addObject({type:"image",name:String(file.name||"Bild").slice(0,160),x:(canvas.width-im.width*scale)/2,y:(canvas.height-im.height*scale)/2,w:im.width*scale,h:im.height*scale,src:reader.result,fill:"transparent",strokeWidth:0});};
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
const fs = require("node:fs");
const path = require("node:path");
const root = __dirname;
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const html = read("index.html");
const js = read("app.js");
const css = read("styles.css");
const packageJson = JSON.parse(read("package.json"));
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id);
const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
if (duplicates.length) {
  throw new Error(`Doppelte HTML-IDs: ${[...new Set(duplicates)].join(", ")}`);
}
if ((html.match(/<!doctype\s+html/gi) || []).length !== 1) {
  throw new Error("index.html muss genau ein HTML-Dokument enthalten.");
}
if ((html.match(/<html\b/gi) || []).length !== 1 || (html.match(/<\/html>/gi) || []).length !== 1) {
  throw new Error("index.html enthält doppelte oder unvollständige Dokumentrahmen.");
}
for (const [, file] of html.matchAll(/(?:src|href)="([^"]+\.(?:js|css|svg))"/g)) {
  if (/^(https?:)?\/\//i.test(file)) continue;
  if (!fs.existsSync(path.resolve(root, file))) {
    throw new Error(`Fehlende lokale Ressource: ${file}`);
  }
}
const dynamicIds = new Set(["prop-opacity", "ratio-lock", "replace-image"]);
const referencedIds = new Set([
  ...[...js.matchAll(/\$\("([^"]+)"\)/g)].map(([, id]) => id),
  ...[...js.matchAll(/getElementById\("([^"]+)"\)/g)].map(([, id]) => id)
]);
const missingIds = [...referencedIds].filter(id => !ids.includes(id) && !dynamicIds.has(id));
if (missingIds.length) {
  throw new Error(`JavaScript referenziert fehlende HTML-IDs: ${missingIds.join(", ")}`);
}
const functionNames = [...js.matchAll(/\bfunction\s+([\w$]+)\s*\(/g)].map(([, name]) => name);
const duplicateFunctions = functionNames.filter((name, index) => functionNames.indexOf(name) !== index);
if (duplicateFunctions.length) {
  throw new Error(`Doppelte Funktionsdefinitionen: ${[...new Set(duplicateFunctions)].join(", ")}`);
}
for (const required of [
  "function validateProjectData",
  "function saveProject",
  "function doExport",
  "function switchPage",
  "function undo",
  "function redo"
]) {
  if (!js.includes(required)) throw new Error(`Erforderliche Funktion fehlt: ${required}`);
}
if (!packageJson.scripts?.test || !packageJson.scripts?.["check:syntax"]) {
  throw new Error("npm-Test- und Syntaxprüfungen sind nicht konfiguriert.");
}
if (!css.trim() || !js.trim()) {
  throw new Error("CSS oder JavaScript ist leer.");
}
console.log(`Static checks passed: ${ids.length} eindeutige IDs, lokale Ressourcen und Kernfunktionen vorhanden.`);
