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


const requiredFormats = [
  "eps","svg","cdr","wmf","emf","jpg","jpeg","png","tif","tiff","gif","webp",
  "bmp","heic","heif","tga","pcx","ico","avif","jp2","j2k","dng","cr2","cr3",
  "nef","arw","orf","rw2","raf","ppt","pptx","key","odp","doc","docx","rtf","txt"
];
for (const ext of requiredFormats) {
  if (!js.includes(`${ext}:{category:`) || !js.includes(`importMode:`) || !js.includes(`exportMode:`)) {
    throw new Error(`FORMAT_SUPPORT-Eintrag fehlt oder unvollständig: ${ext}`);
  }
  if (!js.includes(`.${ext}`)) throw new Error(`Dateiauswahl akzeptiert .${ext} nicht.`);
}
if (!js.includes('window.KS_FORMAT_SUPPORT = FORMAT_SUPPORT')) {
  throw new Error("FORMAT_SUPPORT ist nicht zur Laufzeit verfügbar.");
}

console.log(`Static checks passed: ${ids.length} eindeutige IDs, lokale Ressourcen und Kernfunktionen und Format-Matrix vorhanden.`);
