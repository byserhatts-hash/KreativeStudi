# Technischer Prüfbericht

## Projektbasis

KreativeStudio ist eine statische HTML-/CSS-/JavaScript-Anwendung mit Canvas und Browser-APIs. Der Quellcode im Repository liegt im Projekt-Root (`index.html`, `styles.css`, `app.js`); zusätzliche npm-Abhängigkeiten werden nicht benötigt.

## Gefundene und behobene Fehler

- `package.json` enthielt zwei verkettete JSON-Dokumente und war nicht parsebar; dadurch startete kein npm-Skript.
- Das HTML enthielt zwei vollständige Dokumente und lud `js/app.js` doppelt aus einem nicht vorhandenen Pfad.
- `static-check.js` enthielt eine zweite App-Kopie anstelle eines Static-Checks.
- Undo/Redo-Buttons hatten keine Click-Handler.
- Das Anzeigen der Dokument-/Ebenen-Tabs war durch ein zusätzliches `hidden`-Attribut blockiert.
- Resize von Linien/Pfaden veränderte nicht zuverlässig deren Endpunkte; die erste Bounds-Berechnung stürzte bei Linien ohne `points` ab.
- Projektimporte prüften erforderliche Koordinaten, Pfadpunkte und Farben nicht vollständig; SVG-Export escapte Attributwerte nicht durchgängig. SVG-Importobjekte wurden außerdem nicht als unterstützte Projektbilder gespeichert. Beim Ersetzen von Bildern fehlten Typ-, Größen- und Dekodierungsprüfungen.
- README verwies auf nicht vorhandene `docs/`-Unterordner.

## Tatsächlich ausgeführte Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `npm test` (JavaScript-Syntax und Static-Check) | Bestanden |
| `node --check static-check.js` | Bestanden |
| `git diff --check` | Bestanden |
| `npm start` und HTTP-Antwort von `index.html` | Bestanden |
| Release-ZIP: Integrität und `npm test` im entpackten Paket | Bestanden |
| Static-Check: Dokumentrahmen, lokale Ressourcen, IDs und Funktionsduplikate | Bestanden (72 eindeutige IDs) |
| Browser-Smoke-Test in Playwright | Bestanden: Start, Einfügen/Duplizieren, Undo/Redo, Tabs, Raster, Seiten, Autospeicherung und Exportmenü |
| Browser-Konsole nach Korrekturen | Keine Fehler oder Warnungen beim Start |
| Linien-Resize und Projektimport-Validierung | Bestanden; Endpunkt und Koordinaten werden geprüft, fehlerhafte Linien/Pfade werden abgewiesen |
| SVG-Import und Projektvalidierung | Bestanden; bereinigte SVG wird als PNG eingebettet und bleibt wieder ladbar |
| PNG-Export | Download im Browser bestätigt |

## Nicht durchgeführte Prüfungen und offene Grenzen

- Safari, Firefox und Edge sowie echte macOS-/Windows-Geräte wurden nicht getestet.
- PDF-/DOCX-Import mit extern geladenen PDF.js-/Mammoth-Bibliotheken und Roundtrips für alle Exportformate wurden nicht vollständig geprüft.
- Penetrationstest, vollständige CSP-/SRI-Konfiguration und unabhängiges Audit der externen CDN-Lieferkette wurden nicht durchgeführt.
- Strukturtreuer Office-Export, fortgeschrittene Vektorpfad-Bearbeitung, Bildretusche, Farbmanagement und Preflight sind weiterhin nicht implementiert.
- KI-Funktionen sind nicht angebunden.

## Freigabestatus

**Teilweise freigegeben als lokale Kreativ-Anwendung und Entwicklungsstand.** Die ausgeführten lokalen Prüfungen belegen keine vollständige Browser-/Gerätekompatibilität und keinen bestandenen Penetrationstest. Für vertrauliche oder geschäftskritische Dokumente sind die offenen Prüfungen vor dem produktiven Einsatz zu schließen.


## Nachtrag: Mehrfachauswahl und Zwischenablage (27.12.2026)

### Änderungen
- `app.js`: plattformübergreifende Tastaturkürzel mit `e.metaKey || e.ctrlKey` für macOS sowie Windows/Linux.
- `Cmd/Ctrl+A`: wählt alle sichtbaren, nicht gesperrten Objekte aus.
- `Cmd/Ctrl+C`, `Cmd/Ctrl+X`, `Cmd/Ctrl+V`: kopiert, schneidet aus und fügt ein einzelnes oder mehrere ausgewählte Objekte ein.
- Interner Clipboard-Speicher bleibt als zuverlässiger Fallback erhalten; ein zusätzlicher Schreibversuch in die System-Zwischenablage wird ohne Abhängigkeit davon ausgeführt.
- Einfügen vergibt neue Objekt-IDs, versetzt jede Einfügeoperation um 20 Canvas-Pixel und legt nur bei tatsächlich erzeugten Objekten einen Undo-Verlaufseintrag an.
- Leere Auswahl setzt den Einfügezähler beim Kopieren zurück.
- Rechteckige Marquee-Auswahl, Shift-Mehrfachauswahl und gemeinsames Verschieben mehrerer Objekte ergänzt.
- Tastenkürzel werden in `input`, `textarea`, `select` und `contenteditable` nicht abgefangen.
- `destroy()` des Zwischenablage-Controllers entfernt dessen Tastatur-Listener.
- `styles.css`: `.ks-marquee` und `.ks-selected` ergänzt.
- `index.html`, vorhandene Werkzeug-IDs und Projektkonfiguration wurden nicht geändert.

### Für diesen Nachtrag ausgeführte Prüfungen
| Prüfung | Ergebnis |
|---|---|
| `node --check app.js` | Bestanden |
| `node --check static-check.js` | Bestanden |
| `npm test` (Syntax + Static-Check) | Bestanden |
| Static-Check: HTML-Dokument, lokale Ressourcen, IDs und Kernfunktionen | Bestanden: 72 eindeutige IDs |
| Zusätzliche Datei-/Inhaltsprüfung | Bestanden |
| `git diff --check` | Nicht ausführbar: ZIP enthält kein Git-Repository |
| Interaktiver Browser-/Gerätetest | Nicht ausgeführt: Playwright, Puppeteer und jsdom sind im Projekt nicht installiert |

### Grenzen
- Der interne Clipboard-Fallback funktioniert innerhalb derselben laufenden KreativeStudio-Sitzung. Ein vollständiges Einlesen beliebiger externer System-Zwischenablageinhalte ist nicht implementiert.
- Der Browser-Schreibzugriff auf die System-Zwischenablage kann je nach Browser, Berechtigung und sicherem Kontext eingeschränkt sein; die interne Zwischenablage bleibt davon unabhängig.
- Marquee-Hit-Testing basiert auf den Objektbegrenzungsrahmen (Bounding Boxes), nicht auf pixelgenauer Konturprüfung.
- Die Tastatur- und Auswahlfunktionen wurden statisch geprüft, aber noch nicht in Safari, Chrome, Firefox, Edge sowie auf realen macOS-/Windows-/Linux-Geräten interaktiv getestet.


## Format-Matrix und Import-/Export-Erweiterung (27.12.2026)

### Umsetzung
- Zentrale `FORMAT_SUPPORT`-Matrix in `app.js` ergänzt.
- Alle angefragten Dateiendungen in den dynamischen Datei-Auswahldialog aufgenommen.
- Die beiden vorhandenen Bild-Dateiauswahlen in `index.html` um weitere Browser-Bildtypen ergänzt.
- Drag-and-Drop nutzt jetzt den zentralen Importpfad, damit Bilddateien nicht doppelt importiert werden.
- SVG, PNG, JPG/JPEG, WebP, GIF und TXT sind als native Importpfade ausgewiesen.
- PDF, DOCX und RTF sind als konvertierte/teilweise Importpfade gekennzeichnet.
- BMP, ICO, AVIF und HEIC/HEIF werden per Browser-Bilddecoder versucht und als PNG-Vorschau eingebettet.
- Nicht nativ verarbeitbare Formate werden mit einer konkreten Fallback-Meldung quittiert.
- Export-Menü listet native/konvertierte Exporte und kennzeichnet übrige Formate als Fallback.

### Prüfungen
- `node --check app.js`: bestanden.
- `node static-check.js`: Formatmatrix, Dateiendungen, Ressourcen und IDs geprüft.
- `npm test`: bestanden.

### Grenzen
- Ein Dateiauswahldialog kann Dateitypen anbieten, ohne dass ein Browser sie dekodieren kann.
- HEIC/HEIF und AVIF hängen von Browser, Betriebssystem und installierten Codecs ab.
- PDF-Import bleibt rasterbasiert; DOCX/RTF-Import übernimmt keine vollständige Originalformatierung.
- EPS, CDR, WMF/EMF, TIFF, TGA, PCX, JP2/J2K, RAW, PPT/PPTX, KEY, ODP und DOC benötigen externe Decoder/Office-Engines.
- GIF-Export und die meisten Spezialformate besitzen keinen nativen Exportpfad.
- Es wurde kein echter Browser-Kompatibilitätstest mit Beispieldateien aller Formate durchgeführt.
