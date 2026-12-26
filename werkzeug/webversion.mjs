/* Ergänzt docs/index.html um das, was nur die eigenständige Webversion braucht.
   Aufruf nach jeder Übernahme neuer Spieldateien:  node werkzeug/webversion.mjs */
import fs from 'node:fs';
const datei = new URL('../docs/index.html', import.meta.url);
let html = fs.readFileSync(datei, 'utf8');
const vor = '<script src="js/ui/netz.js"></script>';
if (!html.includes(vor)) throw new Error('netz.js fehlt in index.html');
if (!html.includes('js/server.js')) html = html.replace(vor, `<script src="js/realtime.js"></script>\n<script src="js/server.js"></script>\n${vor}`);
html = html.replace('name="claude:search"', 'name="description"');
fs.writeFileSync(datei, html);
