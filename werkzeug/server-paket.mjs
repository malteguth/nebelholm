/* Fasst Engine, Regeln und Bot zu server/spiel.js zusammen, damit Seite und Spielserver dieselben Regeln haben.
   Aufruf:  npx esbuild muss verfügbar sein, dann  node werkzeug/server-paket.mjs */
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const wurzel = new URL('../', import.meta.url);
const quelle = ['engine', 'regeln', 'bot'].map((n) => fs.readFileSync(new URL(`docs/js/kern/${n}.js`, wurzel), 'utf8')).join('\n');
const klein = execFileSync(process.env.ESBUILD || 'npx', process.env.ESBUILD ? ['--minify', '--target=es2022'] : ['--yes', 'esbuild', '--minify', '--target=es2022'], { input: quelle, maxBuffer: 1e8 });
fs.writeFileSync(new URL('server/spiel.js', wurzel), klein);
