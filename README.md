# Nebelholm

Ein eigenständiges Insel-Siedlerspiel für 2 bis 4 Personen im Browser, mit eigener Welt, eigenen Figuren und eigener Grafik. Man spielt gegen den Computer, reihum an einem Gerät oder online mit einem fünfstelligen Code.

- `docs/` ist die Webseite (GitHub Pages)
- `server/` ist der Spielserver, eine Supabase Edge Function namens `nebelholm`
- `docs/js/kern/regeln.js` enthält die Sonderregeln
- `werkzeug/` enthält zwei Skripte. `webversion.mjs` ergänzt nach jeder Übernahme neuer Spieldateien die Seite, `server-paket.mjs` fasst die Regeln für den Server zusammen. Danach die Edge Function neu veröffentlichen.
- `docs/klang/` enthält Geräusche und Musik. Sie werden mit `python3 werkzeug/klang/effekte.py` und `python3 werkzeug/klang/musik.py` berechnet (braucht numpy, scipy und ffmpeg)

Schriften, three.js und Live-Verbindung stammen von Dritten, siehe `lizenzen/`.
