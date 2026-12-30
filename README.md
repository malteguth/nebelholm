# Nebelholm

Ein eigenständiges Insel-Siedlerspiel für 2 bis 6 Personen im Browser, mit eigener Welt, eigenen Figuren und eigener Grafik. Man spielt gegen den Computer, reihum an einem Gerät oder online mit einem fünfstelligen Code.

- `docs/` ist die Webseite (GitHub Pages)
- `server/` ist der Spielserver, eine Supabase Edge Function namens `nebelholm`
- `docs/js/kern/regeln.js` enthält die Sonderregeln
- `docs/js/ultra/` enthält die Grafikstufe „Ultra“. `docs/js/ui/brett3d.js` lädt diese Dateien erst, wenn jemand die Stufe auswählt
- `werkzeug/` enthält zwei Skripte. `webversion.mjs` ergänzt nach jeder Übernahme neuer Spieldateien die Seite, `server-paket.mjs` fasst die Regeln für den Server zusammen. Danach die Edge Function neu veröffentlichen.
- `docs/klang/` enthält Geräusche und Musik. Bauen, Raubritter und Ernte mischt `python3 werkzeug/klang/aufnahmen.py` aus echten Aufnahmen (Quellen in `docs/klang/quellen.txt`). Die übrigen Klänge berechnet `werkzeug/klang/effekte.py`, die Musik `werkzeug/klang/musik.py` (braucht numpy, scipy und ffmpeg)

Schriften, three.js, Live-Verbindung und Klangaufnahmen stammen von Dritten, siehe `lizenzen/`.
