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
  "function createExportCanvas",
  "function createImagePdf",
  "function exportImage",
  "function exportPDF",
  "function download",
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
  "function createExportCanvas",
  "function createImagePdf",
  "function exportImage",
  "function exportPDF",
  "function download",
  "function switchPage",
  "function openAutosavedProject",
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

$ cd /root/KreativeStudio-Pro && npm test && git diff --check

> kreativestudio-professional@1.0.0 test
> npm run check:syntax && npm run check:static


> kreativestudio-professional@1.0.0 check:syntax
> node --check app.js


> kreativestudio-professional@1.0.0 check:static
> node static-check.js

Static checks passed: 77 eindeutige IDs, lokale Ressourcen und Kernfunktionen vorhanden.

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
