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
};

const imageCache = new Map();
const mmToPx = mm => mm * 96 / 25.4;
const uid = prefix => prefix + Math.random().toString(36).slice(2, 10);
const clone = value => JSON.parse(JSON.stringify(value));
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function toast(message) {
  const element = $("toast");
  element.textContent = message;
  element.classList.remove("hidden");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => element.classList.add("hidden"), 2600);
}

function markSaved() {
  $("save-status").textContent = "Gespeichert";
}

function snapshot() {
  return clone({
    page: state.page,
    pages: state.pages,
    pageIndex: state.pageIndex,
    objects: state.objects,
    layers: state.layers,
    activeLayerId: state.activeLayerId,
    selectedIds: state.selectedIds
  });
}

function pushHistory() {
  const next = snapshot();
  const previous = state.history.at(-1);
  if (previous && JSON.stringify(previous) === JSON.stringify(next)) return false;
  state.history.push(next);
  if (state.history.length > 100) state.history.shift();
  state.future = [];
  updateUndoButtons();
  return true;
}

function restore(saved) {
  state.page = clone(saved.page);
  state.pages = clone(saved.pages || []);
  state.pageIndex = Number(saved.pageIndex) || 0;
  state.objects = clone(saved.objects || []);
  state.layers = clone(saved.layers || []);
  ensureDefaultLayer();
  state.activeLayerId = saved.activeLayerId && state.layers.some(layer => layer.id === saved.activeLayerId)
    ? saved.activeLayerId
    : state.layers[0]?.id || null;
  state.selectedIds = Array.isArray(saved.selectedIds) ? saved.selectedIds : [];
  state.selected = state.selectedIds[0] || null;
  state.selectionMask = null;
  state.selectionBox = null;
  resizeCanvas();
  render();
  renderLayers();
  showProperties();
  updateUndoButtons();
  scheduleSave();
}

function undo() {
  if (!state.history.length) return;
  state.future.push(snapshot());
  restore(state.history.pop());
  toast("Rückgängig");
}

function redo() {
  if (!state.future.length) return;
  state.history.push(snapshot());
  restore(state.future.pop());
  toast("Wiederholt");
}

function updateUndoButtons() {
  $("undo-btn").disabled = state.history.length === 0;
  $("redo-btn").disabled = state.future.length === 0;
}

$("undo-btn").addEventListener("click", undo);
$("redo-btn").addEventListener("click", redo);

function ensureDefaultLayer() {
  if (!state.layers.length) {
    state.layers = [{ id: uid("layer"), name: "Ebene 1", visible: true, locked: false, opacity: 1 }];
  }
  state.objects.forEach(object => {
    if (!object.layerId) object.layerId = state.layers[0].id;
  });
  if (!state.activeLayerId) state.activeLayerId = state.layers[0].id;
}

function commitCurrentPage() {
  if (!state.pages.length) return;
  state.pages[state.pageIndex] = {
    ...clone(state.page),
    objects: clone(state.objects),
    layers: clone(state.layers),
    activeLayerId: state.activeLayerId
  };
}

function scheduleSave() {
  $("save-status").textContent = "Änderungen…";
  clearTimeout(state.saveTimer);
  state.saveTimer = setTimeout(() => {
    commitCurrentPage();
    const payload = {
      version: 4,
      name: $("project-name").value,
      page: state.page,
      pages: state.pages,
      pageIndex: state.pageIndex,
      objects: state.objects,
      layers: state.layers,
      activeLayerId: state.activeLayerId
    };
    try {
      localStorage.setItem("kreativestudio-project", JSON.stringify(payload));
      markSaved();
    } catch {
      $("save-status").textContent = "Speicher voll";
    }
  }, 650);
}

function resizeCanvas() {
  canvas.width = state.page.w;
  canvas.height = state.page.h;
  canvas.style.width = `${state.page.w * state.zoom}px`;
  canvas.style.height = `${state.page.h * state.zoom}px`;
  wrap.style.width = `${state.page.w * state.zoom}px`;
  wrap.style.height = `${state.page.h * state.zoom}px`;
  $("page-label").textContent = `Seite ${state.pageIndex + 1} · ${state.page.name}`;
  $("zoom-select").value = String(Math.round(state.zoom * 100));
  state.selectionMask = null;
  state.selectionBox = null;
  state.selectionPoints = null;
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: clamp((event.clientX - rect.left) / state.zoom, 0, canvas.width),
    y: clamp((event.clientY - rect.top) / state.zoom, 0, canvas.height)
  };
}

function capturePointer(event) {
  try {
    if (canvas.hasPointerCapture?.(event.pointerId)) return;
    capturePointer(event);
  } catch {
    // Synthetic PointerEvents and some browsers may not support capture.
  }
}

function getLayer(id) {
  return state.layers.find(layer => layer.id === id) || null;
}

function getSelectedObjects() {
  return state.objects.filter(object => state.selectedIds.includes(object.id));
}

function getSelected() {
  return state.objects.find(object => object.id === state.selected) || null;
}

function validColor(value) {
  return /^#[0-9a-f]{6}$/i.test(value || "") || value === "transparent";
}

function objBounds(object) {
  if (object.type === "line") {
    return {
      x: Math.min(object.x1, object.x2),
      y: Math.min(object.y1, object.y2),
      w: Math.max(1, Math.abs(object.x2 - object.x1)),
      h: Math.max(1, Math.abs(object.y2 - object.y1))
    };
  }
  if (object.type === "pen" || object.type === "path" || object.type === "polygon" || object.type === "triangle") {
    if (object.points?.length) {
      const xs = object.points.map(point => point.x);
      const ys = object.points.map(point => point.y);
      return {
        x: Math.min(...xs),
        y: Math.min(...ys),
        w: Math.max(1, Math.max(...xs) - Math.min(...xs)),
        h: Math.max(1, Math.max(...ys) - Math.min(...ys))
      };
    }
  }
  return {
    x: Number(object.x) || 0,
    y: Number(object.y) || 0,
    w: Math.max(1, Number(object.w) || 1),
    h: Math.max(1, Number(object.h) || 1)
  };
}

function drawObject(target, object) {
  if (!object.visible) return;
  const layer = getLayer(object.layerId);
  if (layer?.visible === false) return;
  target.save();
  target.globalAlpha = clamp((object.opacity ?? 1) * (layer?.opacity ?? 1), 0, 1);
  target.lineCap = "round";
  target.lineJoin = "round";
  const bounds = objBounds(object);
  const centerX = bounds.x + bounds.w / 2;
  const centerY = bounds.y + bounds.h / 2;
  target.translate(centerX, centerY);
  target.rotate((object.rotation || 0) * Math.PI / 180);
  target.translate(-centerX, -centerY);
  target.lineWidth = object.strokeWidth ?? 2;
  target.strokeStyle = object.stroke || "#0f172a";
  target.fillStyle = object.fill || "#0d9488";

  if (object.type === "rect") {
    if (object.fill !== "transparent") target.fillRect(object.x, object.y, object.w, object.h);
    if (object.strokeWidth) target.strokeRect(object.x, object.y, object.w, object.h);
  } else if (object.type === "ellipse") {
    target.beginPath();
    target.ellipse(object.x + object.w / 2, object.y + object.h / 2, Math.abs(object.w / 2), Math.abs(object.h / 2), 0, 0, Math.PI * 2);
    if (object.fill !== "transparent") target.fill();
    if (object.strokeWidth) target.stroke();
  } else if (object.type === "line") {
    target.beginPath();
    target.moveTo(object.x1, object.y1);
    target.lineTo(object.x2, object.y2);
    target.stroke();
  } else if (object.type === "text") {
    target.fillStyle = object.color || object.fill || "#0f172a";
    target.font = `${object.italic ? "italic " : ""}${object.bold ? "700 " : ""}${object.fontSize || 32}px "${object.font || "Arial"}"`;
    target.textAlign = object.align || "left";
    target.textBaseline = "top";
    String(object.text || "").split("\n").forEach((line, index) => {
      target.fillText(line, object.x, object.y + index * (object.fontSize || 32) * 1.25);
    });
  } else if (object.type === "pen" || object.type === "path" || object.type === "polygon") {
    if (object.points?.length) {
      target.beginPath();
      target.moveTo(object.points[0].x, object.points[0].y);
      object.points.slice(1).forEach(point => target.lineTo(point.x, point.y));
      if (object.closed) target.closePath();
      if (object.closed && object.fill !== "transparent") target.fill();
      if (object.strokeWidth) target.stroke();
    }
  } else if (object.type === "triangle") {
    const points = object.points?.length === 3 ? object.points : [
      { x: object.x + object.w / 2, y: object.y },
      { x: object.x + object.w, y: object.y + object.h },
      { x: object.x, y: object.y + object.h }
    ];
    target.beginPath();
    target.moveTo(points[0].x, points[0].y);
    target.lineTo(points[1].x, points[1].y);
    target.lineTo(points[2].x, points[2].y);
    target.closePath();
    if (object.fill !== "transparent") target.fill();
    if (object.strokeWidth) target.stroke();
  } else if (object.type === "gradient") {
    const gradient = target.createLinearGradient(object.x, object.y, object.x + object.w, object.y + object.h);
    gradient.addColorStop(0, object.color1 || "#ffffff");
    gradient.addColorStop(1, object.color2 || "#0d9488");
    target.fillStyle = gradient;
    target.fillRect(object.x, object.y, object.w, object.h);
  } else if (object.type === "image" && object.src) {
    const image = imageCache.get(object.id);
    if (image?.complete) target.drawImage(image, object.x, object.y, object.w, object.h);
    else loadImageObject(object);
  } else if (object.type === "comment") {
    target.fillStyle = "#f59e0b";
    target.beginPath();
    target.arc(object.x + 13, object.y + 13, 13, 0, Math.PI * 2);
    target.fill();
    target.fillStyle = "#fff";
    target.font = "bold 15px Arial";
    target.textAlign = "center";
    target.fillText("!", object.x + 13, object.y + 21);
  }
  target.restore();
}

function loadImageObject(object) {
  if (imageCache.has(object.id)) return;
  const image = new Image();
  image.onload = render;
  image.onerror = () => toast(`Bild konnte nicht geladen werden: ${object.name || "Unbenannt"}`);
  image.src = object.src;
  imageCache.set(object.id, image);
}

function drawSelectionOverlay() {
  if (state.selectionMask) {
    const overlayCanvas = document.createElement("canvas");
    overlayCanvas.width = canvas.width;
    overlayCanvas.height = canvas.height;
    const overlayContext = overlayCanvas.getContext("2d");
    const overlay = overlayContext.createImageData(canvas.width, canvas.height);
    const mask = state.selectionMask;
    for (let index = 0; index < mask.length; index++) {
      if (!mask[index]) continue;
      const offset = index * 4;
      overlay.data[offset] = 13;
      overlay.data[offset + 1] = 148;
      overlay.data[offset + 2] = 136;
      overlay.data[offset + 3] = 46;
    }
    overlayContext.putImageData(overlay, 0, 0);
    ctx.drawImage(overlayCanvas, 0, 0);
  }
  if (state.selectionBox) {
    ctx.save();
    ctx.strokeStyle = "#0d9488";
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(state.selectionBox.x, state.selectionBox.y, state.selectionBox.w, state.selectionBox.h);
    ctx.restore();
  }
  if (state.selectionPoints?.length) {
    ctx.save();
    ctx.strokeStyle = "#0d9488";
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(state.selectionPoints[0].x, state.selectionPoints[0].y);
    state.selectionPoints.slice(1).forEach(point => ctx.lineTo(point.x, point.y));
    ctx.stroke();
    ctx.restore();
  }
  if (state.selectedIds.length === 1) {
    const object = state.objects.find(item => item.id === state.selectedIds[0]);
    if (object && !object.locked) drawObjectHandles(object);
  }
}

function drawObjectHandles(object) {
  const bounds = objBounds(object);
  ctx.save();
  ctx.strokeStyle = "#0d9488";
  ctx.fillStyle = "#fff";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 4]);
  ctx.strokeRect(bounds.x, bounds.y, bounds.w, bounds.h);
  ctx.setLineDash([]);
  const handles = [
    [bounds.x, bounds.y], [bounds.x + bounds.w / 2, bounds.y], [bounds.x + bounds.w, bounds.y],
    [bounds.x + bounds.w, bounds.y + bounds.h / 2], [bounds.x + bounds.w, bounds.y + bounds.h],
    [bounds.x + bounds.w / 2, bounds.y + bounds.h], [bounds.x, bounds.y + bounds.h], [bounds.x, bounds.y + bounds.h / 2]
  ];
  handles.forEach(([x, y]) => {
    ctx.beginPath();
    ctx.rect(x - 5, y - 5, 10, 10);
    ctx.fill();
    ctx.stroke();
  });
  ctx.beginPath();
  ctx.moveTo(bounds.x + bounds.w / 2, bounds.y);
  ctx.lineTo(bounds.x + bounds.w / 2, bounds.y - 25);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(bounds.x + bounds.w / 2, bounds.y - 30, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = state.page.bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  state.objects.forEach(object => drawObject(ctx, object));
  if (state.grid) {
    ctx.save();
    ctx.strokeStyle = "#cbd5e155";
    ctx.lineWidth = 1;
    const grid = Number($("grid-size").value) || 20;
    for (let x = 0; x < canvas.width; x += grid) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += grid) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (state.guides) {
    ctx.save();
    ctx.strokeStyle = "#0d9488";
    ctx.setLineDash([6, 5]);
    [canvas.width / 2, canvas.width * 0.1, canvas.width * 0.9].forEach(x => {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    });
    [canvas.height / 2, canvas.height * 0.1, canvas.height * 0.9].forEach(y => {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    });
    ctx.restore();
  }
  drawSelectionOverlay();
}

function hitTest(point) {
  for (let index = state.objects.length - 1; index >= 0; index--) {
    const object = state.objects[index];
    if (!object.visible || object.locked) continue;
    const layer = getLayer(object.layerId);
    if (layer?.visible === false || layer?.locked) continue;
    const bounds = objBounds(object);
    if (point.x >= bounds.x - 5 && point.x <= bounds.x + bounds.w + 5 &&
        point.y >= bounds.y - 5 && point.y <= bounds.y + bounds.h + 5) return object;
  }
  return null;
}

function hitHandle(point, object) {
  if (!object) return null;
  const bounds = objBounds(object);
  const epsilon = 10 / state.zoom;
  const handles = [
    ["nw", bounds.x, bounds.y],
    ["n", bounds.x + bounds.w / 2, bounds.y],
    ["ne", bounds.x + bounds.w, bounds.y],
    ["e", bounds.x + bounds.w, bounds.y + bounds.h / 2],
    ["se", bounds.x + bounds.w, bounds.y + bounds.h],
    ["s", bounds.x + bounds.w / 2, bounds.y + bounds.h],
    ["sw", bounds.x, bounds.y + bounds.h],
    ["w", bounds.x, bounds.y + bounds.h / 2]
  ];
  for (const [name, x, y] of handles) {
    if (Math.hypot(point.x - x, point.y - y) <= epsilon) return name;
  }
  if (Math.hypot(point.x - (bounds.x + bounds.w / 2), point.y - (bounds.y - 30)) <= epsilon) return "rotate";
  return null;
}

function setTool(tool) {
  state.tool = tool;
  state.selectionBox = null;
  state.selectionPoints = null;
  state.polygonPoints = [];
  document.querySelectorAll(".tool").forEach(button => button.classList.toggle("active", button.dataset.tool === tool));
  const cursors = {
    hand: "grab", text: "text", eyedropper: "copy",
    pen: "crosshair", pencil: "crosshair", eraser: "crosshair",
    bucket: "crosshair", gradient: "crosshair", rectSelect: "crosshair",
    ellipseSelect: "crosshair", lasso: "crosshair", polygonLasso: "crosshair",
    magicWand: "crosshair", crop: "crosshair", rect: "crosshair",
    ellipse: "crosshair", line: "crosshair", triangle: "crosshair",
    polygon: "crosshair", freeShape: "crosshair"
  };
  canvas.style.cursor = cursors[tool] || (tool === "move" ? "move" : tool === "select" ? "default" : "crosshair");
  toast(`Werkzeug: ${toolName(tool)}`);
}

function toolName(tool) {
  return ({
    select: "Auswahl", rectSelect: "Rechteckauswahl", ellipseSelect: "Ellipsenauswahl",
    lasso: "Lasso", polygonLasso: "Polygon-Lasso", magicWand: "Zauberstab",
    move: "Verschieben", crop: "Zuschneiden", pen: "Pinsel", pencil: "Bleistift",
    eraser: "Radierer", bucket: "Farbeimer", gradient: "Farbverlauf",
    eyedropper: "Pipette", hand: "Hand", text: "Text", rect: "Rechteck",
    ellipse: "Ellipse", line: "Linie", triangle: "Dreieck", polygon: "Polygon",
    freeShape: "Freie Form", bezier: "Pfad"
  })[tool] || tool;
}

function addObject(object) {
  pushHistory();
  const result = {
    id: uid("object"),
    name: object.name || object.type,
    visible: true,
    locked: false,
    opacity: state.opacity,
    fill: state.fill,
    stroke: state.stroke,
    strokeWidth: state.strokeWidth,
    rotation: 0,
    layerId: state.activeLayerId,
    ...object
  };
  state.objects.push(result);
  state.selectedIds = [result.id];
  state.selected = result.id;
  render();
  renderLayers();
  showProperties();
  scheduleSave();
  return result;
}

function setSelectionFromBounds(box, elliptic = false) {
  const mask = new Uint8Array(canvas.width * canvas.height);
  for (let y = Math.max(0, Math.floor(box.y)); y < Math.min(canvas.height, Math.ceil(box.y + box.h)); y++) {
    for (let x = Math.max(0, Math.floor(box.x)); x < Math.min(canvas.width, Math.ceil(box.x + box.w)); x++) {
      if (elliptic) {
        const dx = (x - (box.x + box.w / 2)) / Math.max(1, box.w / 2);
        const dy = (y - (box.y + box.h / 2)) / Math.max(1, box.h / 2);
        if (dx * dx + dy * dy <= 1) mask[y * canvas.width + x] = 1;
      } else {
        mask[y * canvas.width + x] = 1;
      }
    }
  }
  state.selectionMask = mask;
  selectObjectsInsideMask();
  render();
  showProperties();
}

function selectObjectsInsideMask() {
  const selected = [];
  state.objects.forEach(object => {
    const bounds = objBounds(object);
    const cx = Math.floor(bounds.x + bounds.w / 2);
    const cy = Math.floor(bounds.y + bounds.h / 2);
    if (cx >= 0 && cx < canvas.width && cy >= 0 && cy < canvas.height &&
        state.selectionMask[cy * canvas.width + cx]) selected.push(object.id);
  });
  state.selectedIds = selected;
  state.selected = selected[0] || null;
  renderLayers();
  showProperties();
}

function magicWand(point) {
  const x = Math.floor(point.x);
  const y = Math.floor(point.y);
  if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) return;
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const index = (y * canvas.width + x) * 4;
  const target = [data[index], data[index + 1], data[index + 2], data[index + 3]];
  const tolerance = 24;
  const mask = new Uint8Array(canvas.width * canvas.height);
  const visited = new Uint8Array(canvas.width * canvas.height);
  const queue = [y * canvas.width + x];
  visited[y * canvas.width + x] = 1;
  while (queue.length) {
    const pixel = queue.pop();
    const py = Math.floor(pixel / canvas.width);
    const px = pixel - py * canvas.width;
    const offset = pixel * 4;
    const distance =
      Math.abs(data[offset] - target[0]) +
      Math.abs(data[offset + 1] - target[1]) +
      Math.abs(data[offset + 2] - target[2]) +
      Math.abs(data[offset + 3] - target[3]);
    if (distance > tolerance * 4) continue;
    mask[pixel] = 1;
    if (px > 0 && !visited[pixel - 1]) { visited[pixel - 1] = 1; queue.push(pixel - 1); }
    if (px + 1 < canvas.width && !visited[pixel + 1]) { visited[pixel + 1] = 1; queue.push(pixel + 1); }
    if (py > 0 && !visited[pixel - canvas.width]) { visited[pixel - canvas.width] = 1; queue.push(pixel - canvas.width); }
    if (py + 1 < canvas.height && !visited[pixel + canvas.width]) { visited[pixel + canvas.width] = 1; queue.push(pixel + canvas.width); }
  }
  state.selectionMask = mask;
  selectObjectsInsideMask();
  render();
}

function pointerDown(event) {
  if (event.button !== 0) return;
  const point = canvasPoint(event);
  const tool = state.tool;

  if (tool === "hand") {
    state.drag = { kind: "pan", sx: event.clientX, sy: event.clientY, left: scroll.scrollLeft, top: scroll.scrollTop };
    capturePointer(event);
    return;
  }
  if (tool === "eyedropper") {
    const pixel = ctx.getImageData(clamp(Math.floor(point.x), 0, canvas.width - 1), clamp(Math.floor(point.y), 0, canvas.height - 1), 1, 1).data;
    const color = "#" + [...pixel.slice(0, 3)].map(value => value.toString(16).padStart(2, "0")).join("");
    state.fill = color;
    $("fill-color").value = color;
    toast(`Farbe aufgenommen: ${color}`);
    return;
  }
  if (tool === "bucket") {
    const hit = hitTest(point);
    pushHistory();
    if (hit) {
      hit.fill = state.fill;
    } else {
      state.page.bg = state.fill;
      $("page-color").value = state.fill;
    }
    render();
    scheduleSave();
    return;
  }
  if (tool === "eraser") {
    const hit = hitTest(point);
    if (hit) {
      pushHistory();
      state.objects = state.objects.filter(object => object.id !== hit.id);
      state.selectedIds = [];
      state.selected = null;
      render();
      renderLayers();
      showProperties();
      scheduleSave();
    }
    return;
  }
  if (tool === "text") {
    addObject({
      type: "text",
      name: "Text",
      x: point.x,
      y: point.y,
      w: 250,
      h: 60,
      text: "Dein Text",
      fontSize: 32,
      fill: "#0f172a",
      color: "#0f172a",
      strokeWidth: 0
    });
    return;
  }
  if (tool === "magicWand") {
    magicWand(point);
    return;
  }
  if (tool === "rectSelect" || tool === "ellipseSelect") {
    state.selectionElliptical = tool === "ellipseSelect";
    state.selectionBox = { x: point.x, y: point.y, w: 0, h: 0 };
    state.drag = { kind: "selection", start: point };
    capturePointer(event);
    return;
  }
  if (tool === "lasso") {
    state.selectionPoints = [point];
    state.drag = { kind: "lasso", points: [point] };
    capturePointer(event);
    return;
  }
  if (tool === "polygonLasso") {
    state.selectionPoints ||= [];
    state.selectionPoints.push(point);
    if (event.detail === 2 && state.selectionPoints.length > 2) {
      const mask = new Uint8Array(canvas.width * canvas.height);
      const points = state.selectionPoints;
      for (let y = 0; y < canvas.height; y++) {
        for (let x = 0; x < canvas.width; x++) {
          let inside = false;
          for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
            const a = points[i], b = points[j];
            if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside;
          }
          if (inside) mask[y * canvas.width + x] = 1;
        }
      }
      state.selectionMask = mask;
      selectObjectsInsideMask();
      state.selectionPoints = null;
    }
    render();
    return;
  }
  if (tool === "crop") {
    state.selectionBox = { x: point.x, y: point.y, w: 0, h: 0 };
    state.drag = { kind: "crop", start: point };
    capturePointer(event);
    return;
  }
  if (tool === "gradient") {
    state.drag = { kind: "gradient", start: point };
    capturePointer(event);
    return;
  }
  if (tool === "move") {
    const hit = hitTest(point);
    if (hit) {
      if (!state.selectedIds.includes(hit.id)) {
        state.selectedIds = [hit.id];
        state.selected = hit.id;
        render();
        renderLayers();
        showProperties();
      }
      pushHistory();
      state.drag = {
        kind: "move",
        ids: [...state.selectedIds],
        start: point,
        originals: state.objects.filter(object => state.selectedIds.includes(object.id)).map(object => clone(object))
      };
      capturePointer(event);
    }
    return;
  }
  if (tool === "comment") {
    const text = prompt("Kommentar eingeben:", "Bitte hier prüfen");
    if (text) addObject({ type: "comment", name: "Kommentar", x: point.x - 13, y: point.y - 13, w: 26, h: 26, text, fill: "#f59e0b", strokeWidth: 0 });
    return;
  }
  if (tool === "select") {
    const hit = hitTest(point);
    if (!event.shiftKey && hit) {
      const handle = hitHandle(point, hit);
      if (handle) {
        pushHistory();
        if (handle === "rotate") {
          const bounds = objBounds(hit);
          state.drag = {
            kind: "rotate",
            id: hit.id,
            cx: bounds.x + bounds.w / 2,
            cy: bounds.y + bounds.h / 2,
            startAngle: Math.atan2(point.y - (bounds.y + bounds.h / 2), point.x - (bounds.x + bounds.w / 2)),
            original: hit.rotation || 0
          };
        } else {
          const bounds = objBounds(hit);
          state.drag = { kind: "resize", id: hit.id, handle, start: point, original: clone(hit), bounds };
        }
        capturePointer(event);
        return;
      }
    }
    if (event.shiftKey && hit) {
      state.selectedIds = state.selectedIds.includes(hit.id)
        ? state.selectedIds.filter(id => id !== hit.id)
        : [...state.selectedIds, hit.id];
      state.selected = state.selectedIds[0] || null;
    } else {
      state.selectedIds = hit ? [hit.id] : [];
      state.selected = hit?.id || null;
    }
    if (hit) {
      pushHistory();
      state.drag = {
        kind: "move",
        ids: [...state.selectedIds],
        start: point,
        originals: state.objects.filter(object => state.selectedIds.includes(object.id)).map(object => clone(object))
      };
      capturePointer(event);
    }
    render();
    renderLayers();
    showProperties();
    return;
  }
  if (["pen", "pencil", "rect", "ellipse", "line", "triangle", "polygon", "freeShape", "bezier"].includes(tool)) {
    if (tool === "polygon") {
      state.polygonPoints ||= [];
      state.polygonPoints.push(point);
      if (event.detail === 2 && state.polygonPoints.length >= 3) {
        addObject({ type: "polygon", name: "Polygon", points: clone(state.polygonPoints), closed: true, strokeWidth: state.strokeWidth, fill: state.fill });
        state.polygonPoints = [];
      }
      render();
      return;
    }
    state.drag = {
      kind: "draw",
      tool,
      start: point,
      last: point,
      points: [point]
    };
    capturePointer(event);
  }
}

function pointInSelection(point) {
  if (state.selectionMask) {
    const x = Math.floor(point.x), y = Math.floor(point.y);
    return x >= 0 && y >= 0 && x < canvas.width && y < canvas.height &&
      state.selectionMask[y * canvas.width + x] === 1;
  }
  return true;
}

function pointerMove(event) {
  const point = canvasPoint(event);
  $("pointer-status").textContent = `X: ${Math.round(point.x)} · Y: ${Math.round(point.y)}`;
  const drag = state.drag;
  if (!drag) return;

  if (drag.kind === "pan") {
    scroll.scrollLeft = drag.left - (event.clientX - drag.sx);
    scroll.scrollTop = drag.top - (event.clientY - drag.sy);
    return;
  }
  if (drag.kind === "move") {
    const dx = point.x - drag.start.x;
    const dy = point.y - drag.start.y;
    drag.originals.forEach(original => {
      const object = state.objects.find(item => item.id === original.id);
      if (!object) return;
      if (object.points) {
        object.points = original.points.map(p => ({ x: p.x + dx, y: p.y + dy }));
      } else if (object.type === "line") {
        object.x1 = original.x1 + dx;
        object.y1 = original.y1 + dy;
        object.x2 = original.x2 + dx;
        object.y2 = original.y2 + dy;
      }
      object.x = (original.x || 0) + dx;
      object.y = (original.y || 0) + dy;
    });
    render();
    showProperties(false);
    return;
  }
  if (drag.kind === "resize") {
    const object = state.objects.find(item => item.id === drag.id);
    if (!object) return;
    let x = drag.bounds.x;
    let y = drag.bounds.y;
    let w = drag.bounds.w;
    let h = drag.bounds.h;
    const dx = point.x - drag.start.x;
    const dy = point.y - drag.start.y;
    if (drag.handle.includes("e")) w = Math.max(2, drag.bounds.w + dx);
    if (drag.handle.includes("w")) {
      w = Math.max(2, drag.bounds.w - dx);
      x = drag.bounds.x + drag.bounds.w - w;
    }
    if (drag.handle.includes("s")) h = Math.max(2, drag.bounds.h + dy);
    if (drag.handle.includes("n")) {
      h = Math.max(2, drag.bounds.h - dy);
      y = drag.bounds.y + drag.bounds.h - h;
    }
    if (event.shiftKey && drag.original.type === "image") {
      const ratio = drag.bounds.w / drag.bounds.h;
      if (Math.abs(dx) > Math.abs(dy)) h = w / ratio;
      else w = h * ratio;
    }
    const sx = w / drag.bounds.w;
    const sy = h / drag.bounds.h;
    const mapX = value => x + (value - drag.bounds.x) * sx;
    const mapY = value => y + (value - drag.bounds.y) * sy;
    if (object.type === "line") {
      object.x1 = mapX(drag.original.x1);
      object.y1 = mapY(drag.original.y1);
      object.x2 = mapX(drag.original.x2);
      object.y2 = mapY(drag.original.y2);
    } else if (object.points) {
      object.points = drag.original.points.map(p => ({ x: mapX(p.x), y: mapY(p.y) }));
    }
    object.x = x;
    object.y = y;
    object.w = w;
    object.h = h;
    render();
    showProperties(false);
    return;
  }
  if (drag.kind === "rotate") {
    const object = state.objects.find(item => item.id === drag.id);
    if (!object) return;
    const angle = drag.original + (Math.atan2(point.y - drag.cy, point.x - drag.cx) - drag.startAngle) * 180 / Math.PI;
    object.rotation = angle;
    $("rotation-out").textContent = `${Math.round(angle)}°`;
    render();
    return;
  }
  if (drag.kind === "selection") {
    const x = Math.min(drag.start.x, point.x);
    const y = Math.min(drag.start.y, point.y);
    state.selectionBox = { x, y, w: Math.abs(point.x - drag.start.x), h: Math.abs(point.y - drag.start.y) };
    render();
    return;
  }
  if (drag.kind === "lasso") {
    drag.points.push(point);
    state.selectionPoints = drag.points;
    render();
    return;
  }
  if (drag.kind === "crop") {
    const x = Math.min(drag.start.x, point.x);
    const y = Math.min(drag.start.y, point.y);
    state.selectionBox = { x, y, w: Math.abs(point.x - drag.start.x), h: Math.abs(point.y - drag.start.y) };
    render();
    return;
  }
  if (drag.kind === "gradient") {
    drag.last = point;
    render();
    const gradient = ctx.createLinearGradient(drag.start.x, drag.start.y, point.x, point.y);
    gradient.addColorStop(0, state.fill);
    gradient.addColorStop(1, state.stroke);
    ctx.save();
    ctx.fillStyle = gradient;
    ctx.fillRect(Math.min(drag.start.x, point.x), Math.min(drag.start.y, point.y), Math.abs(point.x - drag.start.x), Math.abs(point.y - drag.start.y));
    ctx.restore();
    return;
  }
  if (drag.kind === "draw") {
    drag.last = point;
    if (drag.tool === "pen" || drag.tool === "pencil" || drag.tool === "freeShape") {
      drag.points.push(point);
    }
    render();
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = state.stroke;
    ctx.fillStyle = state.fill;
    ctx.lineWidth = drag.tool === "pencil" ? 1 : state.strokeWidth;
    ctx.globalAlpha = state.opacity;
    if (drag.tool === "rect") {
      const x = Math.min(drag.start.x, point.x);
      const y = Math.min(drag.start.y, point.y);
      const w = Math.abs(point.x - drag.start.x);
      const h = Math.abs(point.y - drag.start.y);
      ctx.fillRect(x, y, w, h);
      if (state.strokeWidth) ctx.strokeRect(x, y, w, h);
    } else if (drag.tool === "ellipse") {
      ctx.beginPath();
      ctx.ellipse((drag.start.x + point.x) / 2, (drag.start.y + point.y) / 2, Math.abs(point.x - drag.start.x) / 2, Math.abs(point.y - drag.start.y) / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      if (state.strokeWidth) ctx.stroke();
    } else if (drag.tool === "line") {
      ctx.beginPath();
      ctx.moveTo(drag.start.x, drag.start.y);
      ctx.lineTo(point.x, point.y);
      ctx.stroke();
    } else if (drag.tool === "triangle") {
      ctx.beginPath();
      ctx.moveTo((drag.start.x + point.x) / 2, drag.start.y);
      ctx.lineTo(point.x, point.y);
      ctx.lineTo(drag.start.x, point.y);
      ctx.closePath();
      ctx.fill();
      if (state.strokeWidth) ctx.stroke();
    } else if (drag.tool === "bezier" || drag.tool === "freeShape" || drag.tool === "pen" || drag.tool === "pencil") {
      ctx.beginPath();
      ctx.moveTo(drag.points[0].x, drag.points[0].y);
      drag.points.slice(1).forEach(p => ctx.lineTo(p.x, p.y));
      ctx.stroke();
    }
    ctx.restore();
  }
}

function pointerUp(event) {
  const drag = state.drag;
  if (!drag) return;
  const point = canvasPoint(event);
  state.drag = null;

  if (drag.kind === "selection") {
    setSelectionFromBounds(state.selectionBox, state.selectionElliptical);
    return;
  }
  if (drag.kind === "lasso") {
    if (drag.points.length > 2) {
      const mask = new Uint8Array(canvas.width * canvas.height);
      const points = drag.points;
      for (let y = 0; y < canvas.height; y++) {
        for (let x = 0; x < canvas.width; x++) {
          let inside = false;
          for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
            const a = points[i], b = points[j];
            if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside;
          }
          if (inside) mask[y * canvas.width + x] = 1;
        }
      }
      state.selectionMask = mask;
      selectObjectsInsideMask();
    }
    state.selectionPoints = null;
    render();
    return;
  }
  if (drag.kind === "crop") {
    const box = state.selectionBox;
    if (box && box.w >= 20 && box.h >= 20) {
      pushHistory();
      const x = Math.max(0, Math.round(box.x));
      const y = Math.max(0, Math.round(box.y));
      const w = Math.max(1, Math.round(box.w));
      const h = Math.max(1, Math.round(box.h));
      state.objects.forEach(object => {
        if (object.points) {
          object.points = object.points.map(p => ({ x: p.x - x, y: p.y - y }));
        } else if (object.type === "line") {
          object.x1 -= x; object.y1 -= y; object.x2 -= x; object.y2 -= y;
        } else {
          object.x = (object.x || 0) - x;
          object.y = (object.y || 0) - y;
        }
      });
      state.page.w = w;
      state.page.h = h;
      state.page.mmW = w * 25.4 / 96;
      state.page.mmH = h * 25.4 / 96;
      state.selectionBox = null;
      resizeCanvas();
      render();
      scheduleSave();
      toast("Zeichenfläche zugeschnitten");
    } else {
      state.selectionBox = null;
      render();
    }
    return;
  }
  if (drag.kind === "gradient") {
    const x = Math.min(drag.start.x, drag.last?.x ?? drag.start.x);
    const y = Math.min(drag.start.y, drag.last?.y ?? drag.start.y);
    const w = Math.max(2, Math.abs((drag.last?.x ?? drag.start.x) - drag.start.x));
    const h = Math.max(2, Math.abs((drag.last?.y ?? drag.start.y) - drag.start.y));
    addObject({ type: "gradient", name: "Farbverlauf", x, y, w, h, color1: state.fill, color2: state.stroke, fill: "transparent", strokeWidth: 0 });
    return;
  }
  if (drag.kind === "move" || drag.kind === "resize" || drag.kind === "rotate") {
    render();
    renderLayers();
    showProperties();
    scheduleSave();
    return;
  }
  if (drag.kind !== "draw") return;

  const end = drag.last || point;
  const x = Math.min(drag.start.x, end.x);
  const y = Math.min(drag.start.y, end.y);
  const w = Math.max(2, Math.abs(end.x - drag.start.x));
  const h = Math.max(2, Math.abs(end.y - drag.start.y));
  let object;
  if (drag.tool === "pen" || drag.tool === "pencil" || drag.tool === "freeShape") {
    object = {
      type: "pen",
      name: drag.tool === "pencil" ? "Bleistiftstrich" : drag.tool === "freeShape" ? "Freie Form" : "Pinselstrich",
      points: drag.points,
      closed: drag.tool === "freeShape",
      fill: drag.tool === "freeShape" ? state.fill : "transparent",
      strokeWidth: drag.tool === "pencil" ? 1 : state.strokeWidth
    };
  } else if (drag.tool === "line") {
    object = {
      type: "line", name: "Linie",
      x1: drag.start.x, y1: drag.start.y, x2: end.x, y2: end.y,
      x, y, w, h, fill: "transparent"
    };
  } else if (drag.tool === "triangle") {
    const points = [
      { x: (drag.start.x + end.x) / 2, y: drag.start.y },
      { x: end.x, y: end.y },
      { x: drag.start.x, y: end.y }
    ];
    object = { type: "triangle", name: "Dreieck", points, closed: true, fill: state.fill, strokeWidth: state.strokeWidth };
  } else if (drag.tool === "bezier") {
    object = { type: "path", name: "Pfad", points: drag.points, closed: false, fill: "transparent", strokeWidth: state.strokeWidth };
  } else {
    object = { type: drag.tool, name: drag.tool === "rect" ? "Rechteck" : "Ellipse", x, y, w, h };
  }
  addObject(object);
  state.drag = null;
}

canvas.addEventListener("pointerdown", pointerDown);
canvas.addEventListener("pointermove", pointerMove);
canvas.addEventListener("pointerup", pointerUp);
canvas.addEventListener("pointercancel", pointerUp);

canvas.addEventListener("dblclick", event => {
  const point = canvasPoint(event);
  const object = hitTest(point);
  if (object?.type === "text") editText(object);
  if (state.tool === "polygon" && state.polygonPoints.length >= 3) {
    addObject({ type: "polygon", name: "Polygon", points: clone(state.polygonPoints), closed: true, fill: state.fill, strokeWidth: state.strokeWidth });
    state.polygonPoints = [];
  }
  if (state.tool === "polygonLasso" && state.selectionPoints?.length >= 3) {
    const mask = new Uint8Array(canvas.width * canvas.height);
    const points = state.selectionPoints;
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        let inside = false;
        for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
          const a = points[i], b = points[j];
          if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside;
        }
        if (inside) mask[y * canvas.width + x] = 1;
      }
    }
    state.selectionMask = mask;
    selectObjectsInsideMask();
    state.selectionPoints = null;
    render();
  }
});

function editText(object) {
  const editor = $("text-editor");
  editor.textContent = object.text || "";
  editor.style.left = `${object.x * state.zoom}px`;
  editor.style.top = `${object.y * state.zoom}px`;
  editor.style.width = `${Math.max(140, object.w * state.zoom)}px`;
  editor.style.font = `${object.fontSize || 32}px ${object.font || "Arial"}`;
  editor.style.color = object.color || object.fill || "#0f172a";
  editor.classList.remove("hidden");
  editor.focus();
  state.editingText = object.id;
  const finish = () => {
    if (state.editingText !== object.id) return;
    pushHistory();
    object.text = editor.innerText;
    object.h = Math.max(object.fontSize || 32, editor.scrollHeight / state.zoom);
    editor.classList.add("hidden");
    state.editingText = null;
    editor.removeEventListener("blur", finish);
    render();
    renderLayers();
    showProperties();
    scheduleSave();
  };
  editor.addEventListener("blur", finish, { once: true });
}

function showProperties(renderFields = true) {
  const object = getSelected();
  $("no-selection").classList.toggle("hidden", !!object);
  $("object-properties").classList.toggle("hidden", !object);
  $("selection-status").textContent = object
    ? `Ausgewählt: ${object.name || object.type}${state.selectedIds.length > 1 ? ` (${state.selectedIds.length})` : ""}`
    : "Kein Objekt ausgewählt";
  if (!object || !renderFields) return;
  const bounds = objBounds(object);
  $("prop-name").value = object.name || object.type;
  $("prop-x").value = Math.round(bounds.x);
  $("prop-y").value = Math.round(bounds.y);
  $("prop-w").value = Math.round(bounds.w);
  $("prop-h").value = Math.round(bounds.h);
  $("prop-rotation").value = object.rotation || 0;
  $("rotation-out").textContent = `${Math.round(object.rotation || 0)}°`;
  $("prop-fill").value = validColor(object.fill) && object.fill !== "transparent" ? object.fill : "#ffffff";
  $("prop-stroke").value = validColor(object.stroke) && object.stroke !== "transparent" ? object.stroke : "#0f172a";
  $("prop-stroke-width").value = object.strokeWidth ?? 2;
  $("text-properties").classList.toggle("hidden", object.type !== "text");
  if (object.type === "text") {
    $("prop-text").value = object.text || "";
    $("prop-font-size").value = object.fontSize || 32;
    $("prop-font").value = object.font || "Arial";
  }
}

function bindProperty(id, key, convert = value => value) {
  $(id).addEventListener("change", () => {
    const objects = getSelectedObjects();
    if (!objects.length) return;
    pushHistory();
    const value = convert($(id).value);
    objects.forEach(object => {
      if (key === "rotation") object.rotation = value;
      else object[key] = value;
    });
    render();
    renderLayers();
    showProperties();
    scheduleSave();
  });
}

bindProperty("prop-name", "name");
bindProperty("prop-fill", "fill");
bindProperty("prop-stroke", "stroke");
bindProperty("prop-stroke-width", "strokeWidth", Number);
bindProperty("prop-text", "text");
bindProperty("prop-font-size", "fontSize", Number);
bindProperty("prop-font", "font");

["prop-x", "prop-y", "prop-w", "prop-h"].forEach(id => {
  $(id).addEventListener("change", () => {
    const objects = getSelectedObjects();
    if (!objects.length) return;
    pushHistory();
    objects.forEach(object => {
      const bounds = objBounds(object);
      if (id === "prop-x") {
        const dx = Number($(id).value) - bounds.x;
        if (object.points) object.points = object.points.map(point => ({ x: point.x + dx, y: point.y }));
        else if (object.type === "line") { object.x1 += dx; object.x2 += dx; }
        else object.x = (object.x || 0) + dx;
      }
      if (id === "prop-y") {
        const dy = Number($(id).value) - bounds.y;
        if (object.points) object.points = object.points.map(point => ({ x: point.x, y: point.y + dy }));
        else if (object.type === "line") { object.y1 += dy; object.y2 += dy; }
        else object.y = (object.y || 0) + dy;
      }
      if (id === "prop-w") {
        const width = clamp(Number($(id).value), 1, 100000);
        object.w = width;
        if (object.type === "line") object.x2 = object.x1 + width;
      }
      if (id === "prop-h") {
        const height = clamp(Number($(id).value), 1, 100000);
        object.h = height;
        if (object.type === "line") object.y2 = object.y1 + height;
      }
    });
    render();
    renderLayers();
    showProperties();
    scheduleSave();
  });
});

$("prop-rotation").addEventListener("input", () => {
  const object = getSelected();
  if (!object) return;
  object.rotation = Number($("prop-rotation").value);
  $("rotation-out").textContent = `${object.rotation}°`;
  render();
});
$("prop-rotation").addEventListener("change", () => scheduleSave());

$("prop-text").addEventListener("input", () => {
  const object = getSelected();
  if (object?.type === "text") {
    object.text = $("prop-text").value;
    render();
    scheduleSave();
  }
});

$("text-bold").onclick = () => toggleTextProperty("bold");
$("text-italic").onclick = () => toggleTextProperty("italic");
$("text-align").onclick = () => {
  const object = getSelected();
  if (object?.type !== "text") return;
  pushHistory();
  object.align = object.align === "center" ? "left" : "center";
  render();
  scheduleSave();
};

function toggleTextProperty(property) {
  const object = getSelected();
  if (object?.type !== "text") return;
  pushHistory();
  object[property] = !object[property];
  render();
  showProperties();
  scheduleSave();
}

function renderLayers() {
  const list = $("layers-list");
  list.innerHTML = "";
  [...state.layers].reverse().forEach(layer => {
    const row = document.createElement("div");
    row.className = `layer-row${layer.id === state.activeLayerId ? " selected" : ""}`;
    const icon = document.createElement("span");
    icon.textContent = layer.visible ? "◉" : "○";
    icon.title = layer.visible ? "Ebene ausblenden" : "Ebene einblenden";
    icon.style.cursor = "pointer";
    icon.onclick = event => {
      event.stopPropagation();
      pushHistory();
      layer.visible = !layer.visible;
      render();
      renderLayers();
      scheduleSave();
    };
    const label = document.createElement("span");
    label.textContent = layer.name;
    label.style.flex = "1";
    row.append(icon, label);
    row.onclick = () => {
      state.activeLayerId = layer.id;
      state.selectedIds = [];
      state.selected = null;
      render();
      renderLayers();
      showProperties();
    };
    list.append(row);
  });
  const active = getLayer(state.activeLayerId);
  $("layer-opacity").value = Math.round((active?.opacity ?? 1) * 100);
  $("layer-opacity").disabled = !active;
}

$("layer-add").onclick = () => {
  pushHistory();
  const layer = { id: uid("layer"), name: `Ebene ${state.layers.length + 1}`, visible: true, locked: false, opacity: 1 };
  state.layers.push(layer);
  state.activeLayerId = layer.id;
  state.selectedIds = [];
  state.selected = null;
  render();
  renderLayers();
  showProperties();
  scheduleSave();
  toast("Neue Ebene erstellt");
};

$("layer-rename").onclick = () => {
  const layer = getLayer(state.activeLayerId);
  if (!layer) return;
  const name = prompt("Ebenenname:", layer.name);
  if (name?.trim()) {
    pushHistory();
    layer.name = name.trim().slice(0, 80);
    renderLayers();
    scheduleSave();
  }
};

$("layer-delete").onclick = () => {
  const layer = getLayer(state.activeLayerId);
  if (!layer) return;
  if (state.layers.length === 1) {
    pushHistory();
    state.objects = [];
    state.selectedIds = [];
    state.selected = null;
  } else {
    pushHistory();
    state.objects = state.objects.filter(object => object.layerId !== layer.id);
    state.layers = state.layers.filter(item => item.id !== layer.id);
    state.activeLayerId = state.layers[0].id;
    state.selectedIds = [];
    state.selected = null;
  }
  render();
  renderLayers();
  showProperties();
  scheduleSave();
  toast("Ebene gelöscht");
};

$("layer-duplicate").onclick = () => {
  const source = getLayer(state.activeLayerId);
  if (!source) return;
  pushHistory();
  const copy = { ...clone(source), id: uid("layer"), name: `${source.name} Kopie` };
  const sourceObjects = state.objects.filter(object => object.layerId === source.id);
  const duplicatedIds = [];
  sourceObjects.forEach(object => {
    const duplicate = clone(object);
    duplicate.id = uid("object");
    duplicate.name = `${duplicate.name || duplicate.type} Kopie`;
    duplicate.layerId = copy.id;
    duplicate.x = (duplicate.x || 0) + 18;
    duplicate.y = (duplicate.y || 0) + 18;
    if (duplicate.points) duplicate.points = duplicate.points.map(point => ({ x: point.x + 18, y: point.y + 18 }));
    if (duplicate.type === "line") {
      duplicate.x1 += 18; duplicate.y1 += 18; duplicate.x2 += 18; duplicate.y2 += 18;
    }
    state.objects.push(duplicate);
    duplicatedIds.push(duplicate.id);
  });
  const sourceIndex = state.layers.findIndex(layer => layer.id === source.id);
  state.layers.splice(sourceIndex + 1, 0, copy);
  state.activeLayerId = copy.id;
  state.selectedIds = duplicatedIds;
  state.selected = state.selectedIds[0] || null;
  render();
  renderLayers();
  showProperties();
  scheduleSave();
};

function moveActiveLayer(direction) {
  const index = state.layers.findIndex(layer => layer.id === state.activeLayerId);
  if (index < 0) return;
  const next = index + direction;
  if (next < 0 || next >= state.layers.length) return;
  pushHistory();
  [state.layers[index], state.layers[next]] = [state.layers[next], state.layers[index]];
  render();
  renderLayers();
  scheduleSave();
}

$("layer-up").onclick = () => moveActiveLayer(1);
$("layer-down").onclick = () => moveActiveLayer(-1);

$("layer-opacity").addEventListener("input", () => {
  const layer = getLayer(state.activeLayerId);
  if (!layer) return;
  layer.opacity = Number($("layer-opacity").value) / 100;
  render();
});
$("layer-opacity").addEventListener("change", () => {
  pushHistory();
  scheduleSave();
});

function deleteSelected() {
  const objects = getSelectedObjects();
  if (!objects.length) return;
  pushHistory();
  const ids = new Set(objects.map(object => object.id));
  state.objects = state.objects.filter(object => !ids.has(object.id));
  state.selectedIds = [];
  state.selected = null;
  render();
  renderLayers();
  showProperties();
  scheduleSave();
}

$("delete-object").onclick = deleteSelected;

function insert(type) {
  if (type === "image") {
    $("generic-image-upload").click();
    return;
  }
  if (type === "text") {
    addObject({ type: "text", name: "Text", x: 80, y: 80, w: 300, h: 70, text: "Dein Text", fontSize: 36, fill: "#0f172a", color: "#0f172a", strokeWidth: 0 });
  } else if (type === "rect") {
    addObject({ type: "rect", name: "Rechteck", x: 80, y: 80, w: 180, h: 110 });
  } else if (type === "ellipse") {
    addObject({ type: "ellipse", name: "Ellipse", x: 100, y: 100, w: 130, h: 130 });
  } else if (type === "triangle") {
    addObject({
      type: "triangle",
      name: "Dreieck",
      points: [{ x: 160, y: 80 }, { x: 220, y: 200 }, { x: 100, y: 200 }],
      closed: true
    });
  }
}

$("insert-text").onclick = () => insert("text");
$("insert-rect").onclick = () => insert("rect");
$("insert-ellipse").onclick = () => insert("ellipse");
$("insert-image").onclick = () => insert("image");

function handleImage(file, sanitizedSvg = false) {
  if (!file) return;
  if (file.size > 20 * 1024 * 1024) {
    toast("Bild zu groß (Maximum: 20 MB).");
    return;
  }
  if ((file.type === "image/svg+xml" || /\.svg$/i.test(file.name)) && !sanitizedSvg) {
    toast("SVG bitte über Importieren laden, damit aktive Inhalte entfernt werden.");
    return;
  }
  const reader = new FileReader();
  reader.onerror = () => toast("Bilddatei konnte nicht gelesen werden.");
  reader.onload = () => {
    const image = new Image();
    image.onerror = () => toast("Datei ist kein unterstütztes, lesbares Bild.");
    image.onload = () => {
      if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth > 12000 || image.naturalHeight > 12000) {
        toast("Ungültige oder zu große Bildabmessungen.");
        return;
      }
      let src = reader.result;
      if (sanitizedSvg) {
        const scale = Math.min(1, 4096 / image.naturalWidth, 4096 / image.naturalHeight);
        const raster = document.createElement("canvas");
        raster.width = Math.max(1, Math.floor(image.naturalWidth * scale));
        raster.height = Math.max(1, Math.floor(image.naturalHeight * scale));
        const rasterContext = raster.getContext("2d");
        if (!rasterContext) {
          toast("SVG konnte nicht gerastert werden.");
          return;
        }
        rasterContext.drawImage(image, 0, 0, raster.width, raster.height);
        src = raster.toDataURL("image/png");
      }
      const maxW = canvas.width * 0.65;
      const maxH = canvas.height * 0.65;
      const scale = Math.min(maxW / image.naturalWidth, maxH / image.naturalHeight, 1);
      addObject({
        type: "image",
        name: String(file.name || "Bild").slice(0, 160),
        x: (canvas.width - image.naturalWidth * scale) / 2,
        y: (canvas.height - image.naturalHeight * scale) / 2,
        w: image.naturalWidth * scale,
        h: image.naturalHeight * scale,
        src,
        fill: "transparent",
        strokeWidth: 0
      });
    };
    image.src = reader.result;
  };
  reader.readAsDataURL(file);
  if ($("image-upload")) $("image-upload").value = "";
  if ($("generic-image-upload")) $("generic-image-upload").value = "";
}

$("image-upload").onchange = event => handleImage(event.target.files[0]);
$("generic-image-upload").onchange = event => handleImage(event.target.files[0]);

$("fill-color").oninput = () => {
  state.fill = $("fill-color").value;
  const objects = getSelectedObjects();
  if (objects.length) {
    pushHistory();
    objects.forEach(object => {
      object.fill = state.fill;
      if (object.type === "text") object.color = state.fill;
    });
    render();
    scheduleSave();
  }
};
$("stroke-color").oninput = () => {
  state.stroke = $("stroke-color").value;
  const objects = getSelectedObjects();
  if (objects.length) {
    pushHistory();
    objects.forEach(object => object.stroke = state.stroke);
    render();
    scheduleSave();
  }
};
$("stroke-width").oninput = () => {
  state.strokeWidth = Number($("stroke-width").value);
  $("stroke-width-out").value = state.strokeWidth;
};
$("opacity").oninput = () => {
  state.opacity = Number($("opacity").value) / 100;
  $("opacity-out").value = `${$("opacity").value}%`;
};
$("swap-colors").onclick = () => {
  const fill = $("fill-color").value;
  $("fill-color").value = $("stroke-color").value;
  $("stroke-color").value = fill;
  state.fill = $("fill-color").value;
  state.stroke = $("stroke-color").value;
};
$("grid-toggle").onclick = () => {
  state.grid = !state.grid;
  $("grid-toggle").classList.toggle("active", state.grid);
  $("grid-toggle").setAttribute("aria-pressed", String(state.grid));
  render();
};
$("guides-toggle").onclick = () => {
  state.guides = !state.guides;
  $("guides-toggle").classList.toggle("active", state.guides);
  $("guides-toggle").setAttribute("aria-pressed", String(state.guides));
  render();
};

function setZoom(zoom) {
  state.zoom = clamp(zoom, 0.15, 3);
  resizeCanvas();
  render();
}
$("zoom-select").onchange = () => setZoom(Number($("zoom-select").value) / 100);
$("fit-btn").onclick = () => setZoom(Math.min(1, (scroll.clientWidth - 70) / state.page.w));
if ($("zoom-out")) $("zoom-out").onclick = () => setZoom(state.zoom - 0.25);
if ($("zoom-in")) $("zoom-in").onclick = () => setZoom(state.zoom + 0.25);

const formats = {
  A0: [841, 1189], A1: [594, 841], A2: [420, 594],
  A3: [297, 420], A4: [210, 297], A5: [148, 210],
  A6: [105, 148], A7: [74, 105]
};

$("paper-format").onchange = () => {
  const format = $("paper-format").value;
  if (formats[format]) {
    $("paper-width").value = formats[format][0];
    $("paper-height").value = formats[format][1];
  }
};
$("orientation").onchange = () => {
  const width = $("paper-width");
  const height = $("paper-height");
  if ($("orientation").value === "landscape" && Number(width.value) < Number(height.value)) {
    [width.value, height.value] = [height.value, width.value];
  }
  if ($("orientation").value === "portrait" && Number(width.value) > Number(height.value)) {
    [width.value, height.value] = [height.value, width.value];
  }
};

function setPaper(name, mmW, mmH) {
  pushHistory();
  state.page = {
    ...state.page,
    name,
    w: Math.round(mmToPx(mmW)),
    h: Math.round(mmToPx(mmH)),
    mmW,
    mmH
  };
  resizeCanvas();
  render();
  scheduleSave();
}

$("apply-paper").onclick = () => {
  const width = Number($("paper-width").value);
  const height = Number($("paper-height").value);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0 || width > 3000 || height > 3000) {
    toast("Bitte gültige Papiermaße eingeben.");
    return;
  }
  const format = $("paper-format").value;
  setPaper(format === "custom" ? "Benutzerdefiniert" : format, width, height);
  state.page.bleed = Number($("bleed").value) || 0;
  toast("Dokumentformat übernommen.");
};
$("page-color").oninput = () => {
  state.page.bg = $("page-color").value;
  render();
  scheduleSave();
};

$("add-page").onclick = () => {
  commitCurrentPage();
  const page = {
    name: state.page.name,
    w: state.page.w,
    h: state.page.h,
    mmW: state.page.mmW,
    mmH: state.page.mmH,
    bg: state.page.bg,
    bleed: state.page.bleed,
    objects: [],
    layers: [{ id: uid("layer"), name: "Ebene 1", visible: true, locked: false, opacity: 1 }],
    activeLayerId: null
  };
  page.activeLayerId = page.layers[0].id;
  state.pages.push(page);
  switchPage(state.pages.length - 1);
  toast("Neue Seite erstellt.");
};

function switchPage(index) {
  if (index < 0 || index >= state.pages.length) return;
  commitCurrentPage();
  state.pageIndex = index;
  const page = state.pages[index];
  state.page = clone({
    name: page.name,
    w: page.w,
    h: page.h,
    mmW: page.mmW,
    mmH: page.mmH,
    bg: page.bg || "#ffffff",
    bleed: page.bleed || 0
  });
  state.objects = clone(page.objects || []);
  state.layers = clone(page.layers || []);
  ensureDefaultLayer();
  state.activeLayerId = page.activeLayerId && state.layers.some(layer => layer.id === page.activeLayerId)
    ? page.activeLayerId
    : state.layers[0].id;
  state.selectedIds = [];
  state.selected = null;
  imageCache.clear();
  resizeCanvas();
  render();
  renderLayers();
  showProperties();
  scheduleSave();
}

function exportFilename(extension) {
  const name = $("project-name").value.trim()
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_")
    .replace(/[. ]+$/, "")
    .replace(/^\.+/, "") || "design";
  return `${name}.${extension}`;
}

function pageDimensionsMm() {
  const width = Number(state.page.mmW);
  const height = Number(state.page.mmH);
  return {
    width: Number.isFinite(width) && width > 0 && width <= 3000 ? width : state.page.w * 25.4 / 96,
    height: Number.isFinite(height) && height > 0 && height <= 3000 ? height : state.page.h * 25.4 / 96
  };
}

function download(blob, name) {
  if (!(blob instanceof Blob) || blob.size === 0) throw new Error("Die Exportdatei ist leer.");
  let url;
  try {
    url = URL.createObjectURL(blob);
  } catch (error) {
    throw new Error(`Dateidownload konnte nicht erstellt werden: ${error.message}`);
  }
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.hidden = true;
  document.body.append(link);
  try {
    link.click();
  } catch (error) {
    URL.revokeObjectURL(url);
    throw new Error(`Dateidownload konnte nicht gestartet werden: ${error.message}`);
  } finally {
    link.remove();
  }
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

async function createExportCanvas() {
  const output = document.createElement("canvas");
  output.width = state.page.w;
  output.height = state.page.h;
  const outputContext = output.getContext("2d");
  if (!outputContext) throw new Error("Die Export-Zeichenfläche konnte nicht erstellt werden.");
  const images = state.objects.filter(object => object.visible !== false && object.type === "image" && object.src);
  await Promise.all(images.map(async object => {
    let image = imageCache.get(object.id);
    if (!image) {
      image = new Image();
      image.src = object.src;
      imageCache.set(object.id, image);
    }
    try {
      await image.decode();
    } catch (error) {
      throw new Error(`Bild „${object.name || "Unbenannt"}“ konnte nicht geladen werden: ${error.message}`);
    }
  }));
  outputContext.fillStyle = state.page.bg;
  outputContext.fillRect(0, 0, output.width, output.height);
  state.objects.forEach(object => drawObject(outputContext, object));
  return output;
}

async function exportImage(type) {
  const mime = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" }[type];
  if (!mime) throw new Error("Dieses Bildformat wird nicht unterstützt.");
  const output = await createExportCanvas();
  const blob = await new Promise((resolve, reject) => {
    try {
      output.toBlob(result => result ? resolve(result) : reject(new Error("Der Browser konnte das Bild nicht codieren.")), mime, type === "png" ? undefined : 0.94);
    } catch (error) {
      reject(error);
    }
  });
  if (blob.type !== mime) throw new Error(`Der Browser unterstützt ${type.toUpperCase()} nicht.`);
  download(blob, exportFilename(type));
  toast(`${type.toUpperCase()}-Export heruntergeladen (${output.width} × ${output.height} px).`);
}

async function exportPDF() {
  const output = await createExportCanvas();
  const jpeg = await new Promise((resolve, reject) => {
    try {
      output.toBlob(blob => blob ? resolve(blob) : reject(new Error("Der Browser konnte das PDF-Bild nicht codieren.")), "image/jpeg", 0.98);
    } catch (error) {
      reject(error);
    }
  });
  if (jpeg.type !== "image/jpeg") throw new Error("Der Browser unterstützt die PDF-Bildcodierung nicht.");
  const dimensions = pageDimensionsMm();
  const pageWidth = dimensions.width * 72 / 25.4;
  const pageHeight = dimensions.height * 72 / 25.4;
  const pdf = await createImagePdf(jpeg, output.width, output.height, pageWidth, pageHeight);
  download(pdf, exportFilename("pdf"));
  toast(`PDF heruntergeladen (${output.width} × ${output.height} px).`);
}

async function createImagePdf(jpeg, width, height, pageWidth, pageHeight) {
  const imageBytes = new Uint8Array(await jpeg.arrayBuffer());
  const encode = text => new TextEncoder().encode(text);
  const concat = parts => {
    const size = parts.reduce((total, part) => total + part.length, 0);
    const result = new Uint8Array(size);
    let offset = 0;
    parts.forEach(part => {
      result.set(part, offset);
      offset += part.length;
    });
    return result;
  };
  const content = encode(`q\n${pageWidth.toFixed(3)} 0 0 ${pageHeight.toFixed(3)} 0 0 cm\n/Im0 Do\nQ`);
  const imageObject = concat([
    encode(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imageBytes.length} >>\nstream\n`),
    imageBytes,
    encode("\nendstream")
  ]);
  const contentObject = concat([
    encode(`<< /Length ${content.length} >>\nstream\n`),
    content,
    encode("\nendstream")
  ]);
  const objects = [
    encode("<< /Type /Catalog /Pages 2 0 R >>"),
    encode("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"),
    encode(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth.toFixed(3)} ${pageHeight.toFixed(3)}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`),
    imageObject,
    contentObject
  ];
  const chunks = [encode("%PDF-1.4\n")];
  const offsets = [0];
  let byteOffset = chunks[0].length;
  objects.forEach((object, index) => {
    offsets.push(byteOffset);
    const prefix = encode(`${index + 1} 0 obj\n`);
    const suffix = encode("\nendobj\n");
    chunks.push(prefix, object, suffix);
    byteOffset += prefix.length + object.length + suffix.length;
  });
  const xrefOffset = byteOffset;
  const xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.slice(1).map(offset => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}`;
  chunks.push(encode(`${xref}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`));
  return new Blob(chunks, { type: "application/pdf" });
}

function saveProject() {
  try {
    commitCurrentPage();
    const data = {
      version: 4,
      name: $("project-name").value,
      page: state.page,
      pages: state.pages,
      pageIndex: state.pageIndex,
      objects: state.objects,
      layers: state.layers,
      activeLayerId: state.activeLayerId
    };
    download(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }), exportFilename("kreativestudio"));
    markSaved();
  } catch (error) {
    toast(`Speichern fehlgeschlagen: ${error.message}`);
  }
}

function exportSVG() {
  const escape = value => String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;"
  })[character]);
  const dimensions = pageDimensionsMm();
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${dimensions.width}mm" height="${dimensions.height}mm" viewBox="0 0 ${canvas.width} ${canvas.height}">`,
    `<rect width="100%" height="100%" fill="${escape(state.page.bg)}"/>`
  ];
  state.objects.forEach(object => {
    if (!object.visible) return;
    if (object.type === "rect") {
      parts.push(`<rect x="${object.x}" y="${object.y}" width="${object.w}" height="${object.h}" fill="${escape(object.fill)}" stroke="${escape(object.stroke)}" stroke-width="${object.strokeWidth || 0}"/>`);
    } else if (object.type === "ellipse") {
      parts.push(`<ellipse cx="${object.x + object.w / 2}" cy="${object.y + object.h / 2}" rx="${object.w / 2}" ry="${object.h / 2}" fill="${escape(object.fill)}" stroke="${escape(object.stroke)}" stroke-width="${object.strokeWidth || 0}"/>`);
    } else if (object.type === "line") {
      parts.push(`<line x1="${object.x1}" y1="${object.y1}" x2="${object.x2}" y2="${object.y2}" stroke="${escape(object.stroke)}" stroke-width="${object.strokeWidth || 0}"/>`);
    } else if (object.type === "text") {
      parts.push(`<text x="${object.x}" y="${object.y + (object.fontSize || 32)}" font-family="${escape(object.font || "Arial")}" font-size="${object.fontSize || 32}" fill="${escape(object.color || object.fill)}">${escape(object.text)}</text>`);
    } else if (object.type === "image") {
      parts.push(`<image href="${escape(object.src)}" x="${object.x}" y="${object.y}" width="${object.w}" height="${object.h}"/>`);
    } else if (object.points?.length) {
      const points = object.points.map(point => `${point.x},${point.y}`).join(" ");
      parts.push(`<polygon points="${points}" fill="${escape(object.fill || "transparent")}" stroke="${escape(object.stroke)}" stroke-width="${object.strokeWidth || 0}"/>`);
    }
  });
  parts.push("</svg>");
  download(new Blob(parts, { type: "image/svg+xml" }), "design.svg");
  toast("SVG heruntergeladen.");
}

async function doExport(format) {
  try {
    if (["png", "jpg", "webp"].includes(format)) await exportImage(format);
    else if (format === "pdf") await exportPDF();
    else if (format === "svg") exportSVG();
    else if (format === "html") {
      const output = await createExportCanvas();
      const html = `<!doctype html><meta charset="utf-8"><title>${escapeXML($("project-name").value)}</title><img style="max-width:100%;height:auto" src="${output.toDataURL("image/png")}">`;
      download(new Blob([html], { type: "text/html" }), "design.html");
    } else if (format === "txt") {
      const text = state.objects.filter(object => object.type === "text").map(object => object.text).join("\n\n");
      download(new Blob([text], { type: "text/plain;charset=utf-8" }), "design.txt");
    } else if (format === "rtf") {
      const text = state.objects.filter(object => object.type === "text").map(object => object.text).join("\n\n")
        .replace(/[\\{}]/g, "\\$&").replace(/\n/g, "\\par ");
      download(new Blob([`{\\rtf1\\ansi\\deff0 ${text}}`], { type: "application/rtf" }), "design.rtf");
    } else {
      throw new Error(`Unbekanntes Exportformat: ${format}`);
    }
  } catch (error) {
    console.error("KreativeStudio-Export fehlgeschlagen:", error);
    toast(`Export fehlgeschlagen: ${error.message || "Unbekannter Fehler"}`);
  }
}

function escapeXML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;"
  })[character]);
}

$("export-top").onclick = () => {
  const menu = [
    ["PNG-Bild", "png"], ["JPG-Bild", "jpg"], ["WebP-Bild", "webp"],
    ["SVG-Datei", "svg"], ["PDF-Datei", "pdf"], ["HTML-Datei", "html"],
    ["Reiner Text", "txt"], ["RTF für Pages", "rtf"]
  ];
  showMenu(menu.map(([label, format]) => ({ label, run: () => doExport(format) })));
};

function showMenu(items) {
  const popover = $("menu-popover");
  popover.innerHTML = "";
  items.forEach(item => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = item.label;
    button.onclick = () => {
      popover.classList.add("hidden");
      item.run();
    };
    popover.append(button);
  });
  popover.classList.remove("hidden");
}

const menuItems = {
  file: [["Neues Design", "new"], ["Projekt öffnen…", "open"], ["Letzte Autosicherung öffnen", "autosave"], ["Projekt speichern", "save"], ["Bild importieren", "image"], ["Exportieren…", "export"], ["Seitenübersicht", "pages"]],
  edit: [["Rückgängig", "undo"], ["Wiederholen", "redo"], ["Duplizieren", "duplicate"], ["Löschen", "delete"]],
  object: [["Nach vorn", "up"], ["Nach hinten", "down"], ["Textfeld hinzufügen", "text"], ["Rechteck hinzufügen", "rect"], ["Ellipse hinzufügen", "ellipse"], ["Dreieck hinzufügen", "triangle"]],
  view: [["Raster ein/aus", "grid"], ["Hilfslinien ein/aus", "guides"], ["Ans Seite anpassen", "fit"]]
};

document.querySelectorAll("[data-menu]").forEach(button => {
  button.onclick = () => {
    showMenu(menuItems[button.dataset.menu].map(([label, action]) => ({
      label,
      run: () => menuAction(action)
    })));
  };
});

function menuAction(action) {
  if (action === "new") {
    if (confirm("Neues Design beginnen? Nicht gespeicherte Änderungen gehen verloren.")) {
      pushHistory();
      state.objects = [];
      state.layers = [{ id: uid("layer"), name: "Ebene 1", visible: true, locked: false, opacity: 1 }];
      state.activeLayerId = state.layers[0].id;
      state.selectedIds = [];
      state.selected = null;
      render();
      renderLayers();
      showProperties();
      scheduleSave();
    }
  } else if (action === "open") $("project-upload").click();
  else if (action === "autosave") openAutosavedProject();
  else if (action === "save") saveProject();
  else if (action === "image") insert("image");
  else if (action === "export") $("export-top").click();
  else if (action === "pages") {
    commitCurrentPage();
    const choice = prompt("Zu welcher Seite wechseln?\n" + state.pages.map((page, index) => `${index + 1}: ${page.name}`).join("\n"), String(state.pageIndex + 1));
    if (choice !== null) switchPage(Number(choice) - 1);
  } else if (action === "undo") undo();
  else if (action === "redo") redo();
  else if (action === "duplicate") duplicateSelected();
  else if (action === "delete") deleteSelected();
  else if (action === "up") moveSelectedLayer(1);
  else if (action === "down") moveSelectedLayer(-1);
  else if (action === "text") insert("text");
  else if (action === "rect") insert("rect");
  else if (action === "ellipse") insert("ellipse");
  else if (action === "triangle") insert("triangle");
  else if (action === "grid") $("grid-toggle").click();
  else if (action === "guides") $("guides-toggle").click();
  else if (action === "fit") $("fit-btn").click();
}

function duplicateSelected() {
  const objects = getSelectedObjects();
  if (!objects.length) return;
  pushHistory();
  const duplicates = [];
  objects.forEach(source => {
    const copy = clone(source);
    copy.id = uid("object");
    copy.name = `${source.name || source.type} Kopie`;
    copy.x = (copy.x || 0) + 18;
    copy.y = (copy.y || 0) + 18;
    if (copy.points) copy.points = copy.points.map(point => ({ x: point.x + 18, y: point.y + 18 }));
    if (copy.type === "line") {
      copy.x1 += 18; copy.y1 += 18; copy.x2 += 18; copy.y2 += 18;
    }
    state.objects.push(copy);
    duplicates.push(copy.id);
  });
  state.selectedIds = duplicates;
  state.selected = duplicates[0] || null;
  render();
  renderLayers();
  showProperties();
  scheduleSave();
}

function moveSelectedLayer(direction) {
  const objects = getSelectedObjects();
  if (!objects.length) return;
  pushHistory();
  objects.forEach(object => {
    const index = state.objects.indexOf(object);
    const next = clamp(index + direction, 0, state.objects.length - 1);
    [state.objects[index], state.objects[next]] = [state.objects[next], state.objects[index]];
  });
  render();
  renderLayers();
  scheduleSave();
}

$("tool-grid").addEventListener("click", event => {
  const button = event.target.closest("button[data-tool]");
  if (button) setTool(button.dataset.tool);
});

document.addEventListener("keydown", event => {
  if (event.target.matches("input, textarea, select, [contenteditable=true]")) return;
  const key = event.key.toLowerCase();
  const modifier = event.ctrlKey || event.metaKey;
  if (modifier && key === "z") {
    event.preventDefault();
    event.shiftKey ? redo() : undo();
    return;
  }
  if (modifier && key === "y") {
    event.preventDefault();
    redo();
    return;
  }
  if (modifier && key === "s") {
    event.preventDefault();
    saveProject();
    return;
  }
  if (modifier && key === "d") {
    event.preventDefault();
    duplicateSelected();
    return;
  }
  if (key === "delete" || key === "backspace") {
    event.preventDefault();
    deleteSelected();
    return;
  }
  const shortcuts = {
    v: "select", m: "move", h: "hand", t: "text", r: "rect",
    o: "ellipse", l: "line", p: "pen", b: "bezier", i: "eyedropper",
    e: "eraser", c: "comment"
  };
  if (shortcuts[key]) setTool(shortcuts[key]);
  if (key === "x") $("swap-colors").click();
});

document.addEventListener("click", event => {
  if (!event.target.closest(".main-menu")) $("menu-popover").classList.add("hidden");
});

$("canvas-area").addEventListener("dragover", event => {
  event.preventDefault();
  $("canvas-area").classList.add("dragover");
});
$("canvas-area").addEventListener("dragleave", () => $("canvas-area").classList.remove("dragover"));
$("canvas-area").addEventListener("drop", event => {
  event.preventDefault();
  $("canvas-area").classList.remove("dragover");
  for (const file of event.dataTransfer.files) {
    if (file.type.startsWith("image/")) handleImage(file);
  }
});

document.querySelectorAll(".right-tab").forEach(button => {
  button.onclick = () => {
    document.querySelectorAll(".right-tab").forEach(tab => {
      tab.classList.toggle("active", tab === button);
      tab.setAttribute("aria-selected", String(tab === button));
    });
    ["properties", "layers", "document"].forEach(name => {
      $(name + "-tab").classList.toggle("hidden", name !== button.dataset.tab);
    });
  };
});

$("save-btn").onclick = saveProject;

function validateProjectData(data) {
  if (!data || typeof data !== "object") throw new Error("Ungültige Projektdatei.");
  if (!data.page || !Array.isArray(data.objects)) throw new Error("Ungültige Projektstruktur.");
  if (!Number.isFinite(data.page.w) || !Number.isFinite(data.page.h) ||
      data.page.w < 64 || data.page.h < 64 || data.page.w > 6000 || data.page.h > 6000) {
    throw new Error("Ungültige Seitengröße.");
  }
  if (data.objects.length > 5000) throw new Error("Zu viele Objekte (Maximum 5.000).");
  const allowedTypes = new Set(["rect", "ellipse", "line", "text", "pen", "pencil", "path", "polygon", "triangle", "freeShape", "gradient", "image", "comment"]);
  data.objects.forEach(object => {
    if (!object || !allowedTypes.has(object.type)) throw new Error("Unbekannter Objekttyp.");
    for (const key of ["x", "y", "w", "h", "x1", "y1", "x2", "y2", "rotation", "strokeWidth", "fontSize", "opacity"]) {
      if (object[key] !== undefined && (!Number.isFinite(Number(object[key])) || Math.abs(Number(object[key])) > 100000)) {
        throw new Error("Ungültige Objektkoordinaten.");
      }
    }
    if (object.type === "image") {
      if (typeof object.src !== "string" || !/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(object.src)) {
        throw new Error("Ungültige eingebettete Bildquelle.");
      }
      if (object.src.length > 18_000_000) throw new Error("Eingebettetes Bild ist zu groß.");
    }
  });
  return data;
}

$("project-upload").onchange = event => {
  const file = event.target.files[0];
  if (!file) return;
  if (file.size > 30 * 1024 * 1024) {
    toast("Projektdatei zu groß (Maximum: 30 MB).");
    event.target.value = "";
    return;
  }
  const reader = new FileReader();
  reader.onerror = () => toast("Projektdatei konnte nicht gelesen werden.");
  reader.onload = () => {
    try {
      const data = validateProjectData(JSON.parse(reader.result));
      state.page = clone(data.page);
      state.pages = clone(data.pages?.length ? data.pages : [{ ...clone(data.page), objects: clone(data.objects), layers: clone(data.layers || []) }]);
      state.pageIndex = clamp(Number(data.pageIndex) || 0, 0, state.pages.length - 1);
      state.objects = clone(data.objects);
      state.layers = clone(data.layers?.length ? data.layers : []);
      ensureDefaultLayer();
      state.activeLayerId = data.activeLayerId && state.layers.some(layer => layer.id === data.activeLayerId)
        ? data.activeLayerId
        : state.layers[0].id;
      state.history = Array.isArray(data.history) ? data.history.slice(-100) : [];
      state.future = Array.isArray(data.future) ? data.future.slice(-100) : [];
      state.selectedIds = [];
      state.selected = null;
      $("project-name").value = String(data.name || file.name).slice(0, 160);
      imageCache.clear();
      resizeCanvas();
      render();
      renderLayers();
      showProperties();
      updateUndoButtons();
      scheduleSave();
      toast("Projekt geöffnet.");
    } catch (error) {
      toast(`Projektdatei abgelehnt: ${error.message}`);
    }
  };
  reader.readAsText(file);
  event.target.value = "";
};

function openAutosavedProject() {
  try {
    const saved = localStorage.getItem("kreativestudio-project") || localStorage.getItem("agentenstudio-project");
    if (!saved) {
      toast("Keine Autosicherung gefunden.");
      return;
    }
    const data = validateProjectData(JSON.parse(saved));
    state.page = clone(data.page);
    state.pages = clone(data.pages?.length ? data.pages : [{ ...clone(data.page), objects: clone(data.objects), layers: clone(data.layers || []) }]);
    state.pageIndex = clamp(Number(data.pageIndex) || 0, 0, state.pages.length - 1);
    state.objects = clone(data.objects);
    state.layers = clone(data.layers?.length ? data.layers : []);
    ensureDefaultLayer();
    state.activeLayerId = data.activeLayerId && state.layers.some(layer => layer.id === data.activeLayerId)
      ? data.activeLayerId
      : state.layers[0].id;
    state.selectedIds = [];
    state.selected = null;
    $("project-name").value = String(data.name || "Wiederhergestelltes Design").slice(0, 160);
    imageCache.clear();
    resizeCanvas();
    render();
    renderLayers();
    showProperties();
    markSaved();
    toast("Autosicherung geöffnet.");
  } catch (error) {
    toast(`Autosicherung konnte nicht geöffnet werden: ${error.message}`);
  }
}

const importInput = document.createElement("input");
importInput.type = "file";
importInput.multiple = true;
importInput.accept = ".png,.jpg,.jpeg,.webp,.svg,.pdf,.txt,.rtf,.docx,.pptx";
importInput.hidden = true;
document.body.append(importInput);

function loadExternalScript(url) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = url;
    script.onload = resolve;
    script.onerror = () => reject(new Error("Externe Bibliothek konnte nicht geladen werden."));
    document.head.append(script);
  });
}

async function importFile(file) {
  if (!file || file.size > 25 * 1024 * 1024) throw new Error("Datei fehlt oder überschreitet 25 MB.");
  const extension = file.name.split(".").pop().toLowerCase();
  if (["png", "jpg", "jpeg", "webp"].includes(extension)) {
    handleImage(file);
  } else if (extension === "svg") {
    if (file.size > 5 * 1024 * 1024) throw new Error("SVG-Datei ist zu groß.");
    const raw = await file.text();
    const parsed = new DOMParser().parseFromString(raw, "image/svg+xml");
    if (parsed.querySelector("parsererror") || parsed.documentElement.localName !== "svg") throw new Error("Ungültige SVG-Datei.");
    parsed.querySelectorAll("script,foreignObject,iframe,object,embed,audio,video,animate,animateTransform,animateMotion,set").forEach(node => node.remove());
    parsed.querySelectorAll("*").forEach(element => {
      [...element.attributes].forEach(attribute => {
        const name = attribute.name.toLowerCase();
        const value = attribute.value.trim();
        if (name.startsWith("on") || name === "xml:base" ||
            ((name === "href" || name.endsWith(":href")) && !value.startsWith("#")) ||
            /url\s*\(/i.test(value)) element.removeAttribute(attribute.name);
      });
    });
    const safe = new XMLSerializer().serializeToString(parsed.documentElement);
    handleImage(new File([new Blob([safe], { type: "image/svg+xml" })], file.name, { type: "image/svg+xml" }), true);
  } else if (extension === "txt" || extension === "rtf") {
    let text = await file.text();
    if (extension === "rtf") {
      text = text.replace(/\\par[d]?/g, "\n").replace(/\\'[0-9a-f]{2}/gi, "").replace(/\\[a-z]+-?\d* ?/gi, "").replace(/[{}]/g, "");
    }
    addObject({
      type: "text", name: file.name, x: 55, y: 55,
      w: Math.min(state.page.w - 110, 620),
      h: Math.max(50, text.split("\n").length * 30),
      text: text.slice(0, 100000), fontSize: 22,
      fill: "#0f172a", color: "#0f172a", strokeWidth: 0
    });
  } else if (extension === "pdf") {
    try {
      if (!window.pdfjsLib) await loadExternalScript("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js");
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
      const pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
      for (let number = 1; number <= Math.min(pdf.numPages, 30); number++) {
        const page = await pdf.getPage(number);
        const viewport = page.getViewport({ scale: 1.35 });
        const temporaryCanvas = document.createElement("canvas");
        temporaryCanvas.width = viewport.width;
        temporaryCanvas.height = viewport.height;
        await page.render({ canvasContext: temporaryCanvas.getContext("2d"), viewport }).promise;
        const source = temporaryCanvas.toDataURL("image/png");
        const image = new Image();
        image.src = source;
        await image.decode();
        const scale = Math.min((state.page.w - 80) / image.width, (state.page.h - 80) / image.height, 1);
        addObject({ type: "image", name: `PDF Seite ${number}`, x: 40, y: 40, w: image.width * scale, h: image.height * scale, src: source, fill: "transparent", strokeWidth: 0 });
        if (number < Math.min(pdf.numPages, 30)) {
          commitCurrentPage();
          const nextPage = { ...clone(state.page), objects: [], layers: [{ id: uid("layer"), name: "Ebene 1", visible: true, locked: false, opacity: 1 }] };
          nextPage.activeLayerId = nextPage.layers[0].id;
          state.pages.push(nextPage);
          state.pageIndex = state.pages.length - 1;
          state.page = clone(nextPage);
          state.objects = [];
          state.layers = clone(nextPage.layers);
          state.activeLayerId = nextPage.activeLayerId;
          resizeCanvas();
        }
      }
      toast(`PDF importiert: ${pdf.numPages} Seite(n), maximal 30.`);
    } catch (error) {
      toast(`PDF-Import nicht möglich: ${error.message}`);
    }
  } else if (extension === "docx") {
    try {
      if (!window.mammoth) await loadExternalScript("https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.8.0/mammoth.browser.min.js");
      const result = await window.mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
      addObject({ type: "text", name: file.name, x: 55, y: 55, w: Math.min(state.page.w - 110, 620), h: Math.max(50, result.value.split("\n").length * 30), text: result.value.slice(0, 100000), fontSize: 22, fill: "#0f172a", color: "#0f172a", strokeWidth: 0 });
    } catch (error) {
      toast(`DOCX-Import nicht möglich: ${error.message}`);
    }
  } else if (extension === "pptx") {
    toast("PPTX wird nicht strukturerhaltend importiert.");
  } else {
    toast("Dieses Dateiformat wird nicht unterstützt.");
  }
}

importInput.onchange = async event => {
  for (const file of event.target.files) {
    try {
      await importFile(file);
    } catch (error) {
      toast(`${file.name}: ${error.message}`);
    }
  }
  event.target.value = "";
};

const importButton = document.createElement("button");
importButton.type = "button";
importButton.textContent = "Importieren";
importButton.className = "button-like";
importButton.onclick = () => importInput.click();
document.querySelector(".context-actions")?.append(importButton);

function init() {
  const firstLayer = { id: uid("layer"), name: "Ebene 1", visible: true, locked: false, opacity: 1 };
  state.layers = [firstLayer];
  state.activeLayerId = firstLayer.id;
  state.pages = [{
    name: "A4",
    w: 794,
    h: 1123,
    mmW: 210,
    mmH: 297,
    bg: "#ffffff",
    bleed: 3,
    objects: [],
    layers: clone(state.layers),
    activeLayerId: firstLayer.id
  }];
  state.pageIndex = 0;
  state.page = clone({
    name: "A4", w: 794, h: 1123, mmW: 210, mmH: 297, bg: "#ffffff", bleed: 3
  });
  state.objects = [];
  resizeCanvas();
  render();
  renderLayers();
  showProperties();
  updateUndoButtons();
  setTool("select");
  $("page-color").value = state.page.bg;
  $("paper-width").value = state.page.mmW;
  $("paper-height").value = state.page.mmH;
  $("bleed").value = state.page.bleed || 3;
}

init();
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
Worktree ready~/.copilot/repos/…/byserhatts-hash-laughing-telegram

Copilot session started





Copilot Fusion selected GPT-6 Luna because it was the best choice out of the models available in your plan.









Received message General Chat



Renamed branch to "byserhatts-hash-eps-vector-import-d8e"



















View index.html











View static-check.js











View styles.css











Searched**/{AGENTS.md,package.json,*lock*,vite.config.*,webpack.config.*,README*,*.eps,*.svg}











Check worktree state and latest commitgit status --short --branch && git --no-pager log -1 --oneline





















View package.json











View README.md











Inspect file formats, sizes, instructions, and testsfile index.html static-check.js styles.css app.js && wc -l index.html static-check.js styles.css app.js && find . -name AGENTS.md -o -path './test*' -o -path './tests*' | head -80











Searchedeps|svg|import|export|group|ungroup|anchor|bezier



git restore --source=04c77b6 --worktree -- app.js styles.css







Searched**/*.{test,spec}.{js,mjs,cjs,ts}





















Thought for 3s



View app.jsapp.js:1-120






```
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
```
















StartedDec 27, 2026 · 5:56 PM

Duration8ms

Output2.5 KB



















View styles.css











View index.html











View static-check.js











Compare source files and tracked project contentsshasum -a 256 index.html static-check.js styles.css app.js && git --no-pager status --short && git --no-pager ls-files





















## Copilot said: Die angeforderte Bestandsanalyse zeigt ein grundlegendes Integrationshindernis: app.js, styles.css und sogar static-check.js enthalten bytegleich denselben Prüfer-Code, während die HTML-Oberfläche zahlreiche…

Thought for 6s



Die angeforderte Bestandsanalyse zeigt ein grundlegendes Integrationshindernis: `app.js`, `styles.css` und sogar `static-check.js` enthalten bytegleich denselben Prüfer-Code, während die HTML-Oberfläche zahlreiche Funktionen erwartet. Ich prüfe jetzt Projektverlauf, vorhandene Distributionsarchive und den aktuellen Teststand, bevor ich Änderungen vornehme, damit ich keine bestehende Implementierung überschreibe oder Funktionen vortäusche.





Run existing project checksnpm test











Inspect recent source-file historygit --no-pager log --oneline --decorate --all -12 && git --no-pager log --stat --oneline -6 -- app.js styles.css static-check.js index.html











Inspect existing packaged source backupsunzip -l KreativeStudio-Professional.zip | head -80 && printf '\n--- files.zip ---\n' && unzip -l files.zip | head -80











View TESTBERICHT.md











View SECURITY.md





















Thought for 6s



Check whether prior project sources are recoverable from Git historygit ls-tree --name-only 845e1b7 && printf '\n--- app.js first lines at upload commit ---\n' && git show 845e1b7:app.js | head -35 && printf '\n--- styles.css first lines at upload commit ---\n' && git show 845e1b7:styles.css | head -35 && printf '\n--- static-check.js at upload commit ---\n' && git cat-file -e 845e1b7:static-check.js 2>/dev/null; printf 'static-check exists: %s\n' "$?"











Trace when core app files were replacedgit --no-pager log --oneline --reverse -- index.html app.js styles.css static-check.js | tail -25 && printf '\n--- last valid-looking app history ---\n' && git --no-pager log --format='%H %s' -- app.js | head -20





















Thought for 9s



Inspect recoverable original app, style, and test filesfor spec in '04c77b6:app.js' '01606a3:styles.css' '615aaf4:static-check.js'; do printf '\n--- %s (%s bytes) ---\n' "$spec" "$(git cat-file -s "$spec")"; git show "$spec" | head -24; done











Locate source corruption and packaged release artifactsgit --no-pager log --format='%h %s' -S 'const fs = require("node:fs")' -- app.js styles.css static-check.js && printf '\n--- release archive metadata ---\n' && git ls-tree -l HEAD KreativeStudio-Professional.zip files.zip





















Thought for 3s



Read original app implementation from Git historygit show 04c77b6:app.js | head -30





















Thought for 2s



Read original stylesheet from Git historygit show 04c77b6:styles.css | head -40











Read the last known static check from Git historygit show 615aaf4:static-check.js | head -40











Inspect original HTML and core source sizesgit show 04c77b6:index.html | head -35 && printf '\n--- sizes ---\n' && git cat-file -s 04c77b6:app.js && git cat-file -s 04c77b6:styles.css





















Thought for 37s



Map original app import, export, and initialization pointsgit show 04c77b6:app.js | grep -nE 'function (doExport|import|handle|load|render|addObject|init)|addEventListener|showOpenFilePicker|FileReader|type="file"' | head -100











Compare original UI hooks and stylesheet sizegit show 04c77b6:index.html | grep -nE 'project-upload|generic-image-upload|import|export|script|tool-grid|menu-popover' | tail -50 && git show 04c77b6:styles.css | wc -c











Fetch webpageapi.github.com



















Thought for 4s



Inspect original import, export, and file handlinggit show 04c77b6:app.js | sed -n '95,175p'











Inspect original advanced UI and import extensionsgit show 04c77b6:app.js | sed -n '275,410p'











Inspect original object properties, initialization, and compatibility hooksgit show 04c77b6:app.js | sed -n '410,490p'





















## Copilot said: Die Historie bestätigt, dass die eigentliche Editor-Implementierung in älteren Projektständen noch vorhanden ist; die aktuelle Basis hat sie durch Prüfercode…

Thought for 30s



Die Historie bestätigt, dass die eigentliche Editor-Implementierung in älteren Projektständen noch vorhanden ist; die aktuelle Basis hat sie durch Prüfercode in drei unterschiedlichen Dateien ersetzt. Ich stelle gezielt nur Editor-JavaScript und Stylesheet aus diesem dokumentierten Projektstand wieder her, lasse die aktuelle HTML-Oberfläche unangetastet und baue den EPS-Import anschließend als eingeschränkte, sichere Vektorverarbeitung ohne ungeprüften WASM-/AGPL-Laufzeitballast ein.





Restore the editor script and stylesheet from the known-good project revisiongit restore --source=04c77b6 --worktree -- app.js styles.css && git status --short





















Thought for 20s



List canvas capabilitiesTerminal





















Restore the editor script and stylesheet from the approved historical sourcegit restore --source=04c77b6 --worktree -- app.js styles.css && git status --short





















Thought for 15s



Check current JavaScript syntax without running the app
```
node --check app.js && node --check static-check.js
```



```
Permission denied because no interactive user response was available. Retry in an interactive session so the user can approve it, or try an alternative that does not require this permission.
```






StartedDec 27, 2026 · 5:59 PM

Duration18ms

Output190 B



















Run the repository's static check directly
```
node static-check.js
```



```
Permission denied because no interactive user response was available. Retry in an interactive session so the user can approve it, or try an alternative that does not require this permission.
```






StartedDec 27, 2026 · 5:59 PM

Duration17ms

Output190 B



















Confirm no source files changed during the blocked recoverygit --no-pager status --short --branch





















Sent message EPS import automation





















Der EPS-Import wurde nicht implementiert: die benötigte Wiederherstellung von `app.js` und `styles.css` aus Commit `04c77b6` wurde trotz deiner Zustimmung von der nichtinteraktiven Befehlsumgebung verweigert; auch `node`/`npm`-Prüfungen konnten daher nicht ausgeführt werden. Es wurden keine Dateien geändert. Die aktuelle Oberfläche ist bereits durch den bestehenden Zustand blockiert, weil `app.js`, `styles.css` und `static-check.js` bytegleich den Prüfer-Code enthalten. Die Wiederaufnahme erfordert eine interaktive Ausführung der genehmigten Wiederherstellung, danach kann der EPS-Import implementiert und getestet werden.





























Received message General Chat



## Copilot said: Ich stelle die zwei freigegebenen Dateien jetzt per Patch aus dem bekannten Git-Stand wieder her; danach ergänze ich EPS-Import und…

Thought for 11s



Ich stelle die zwei freigegebenen Dateien jetzt per Patch aus dem bekannten Git-Stand wieder her; danach ergänze ich EPS-Import und gezielte Parser-Prüfungen.





Read original app source, part onegit show 04c77b6:app.js | nl -ba | sed -n '1,130p'











Read original app source, part twogit show 04c77b6:app.js | nl -ba | sed -n '131,260p'











Read original app source, part threegit show 04c77b6:app.js | nl -ba | sed -n '261,390p'











Read original app source, part fourgit show 04c77b6:app.js | nl -ba | sed -n '391,520p'











Read original stylesheet from historygit show 04c77b6:styles.css





















Thought for 3s



View 1798390784792-copilot-tool-output-8141-1420c1d6-a49e-4cbf-832c-a3e27c697cae.txt











View index.html





















`apply_patch` kann historische Git-Dateien nicht selbst abrufen; bitte führe im Repository-Terminal genau diesen genehmigten Wiederherstellungsschritt aus: `git restore --source=04c77b6 --worktree -- app.js styles.css`. Danach kann ich mit der EPS-Implementierung fortfahren.





















Copilot Fusion · gpt-6-luna
