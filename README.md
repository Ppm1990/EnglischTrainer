# EnglischTrainer

Vokabel-Lernapp fürs iPhone (PWA) mit Sprachausgabe — aktuell mit dem Modul **Vokabeln** (weitere Module wie Grammatik sind vorbereitet).

## Funktionen

- **Wortschatz**: Vokabeln mit englischem Wort, deutscher Übersetzung und Beispielsatz; Suchen, Bearbeiten, Löschen, Anhören (🔊)
- **Quiz** mit 8 Variationen:
  1. Deutsches Wort → englisches Wort schreiben
  2. Englisches Wort hören → Deutsch aus 3 Optionen wählen
  3. Englisches Wort → deutsches Wort schreiben
  4. Englisches Wort → Deutsch aus 3 Optionen wählen
  5. Deutsches Wort → Englisch aus 3 Optionen wählen
  6. Englisches Wort hören → auf Englisch aufschreiben
  7. Lückensatz → fehlendes englisches Wort einsetzen
  8. Aussprache selbst prüfen (anhören + ehrlich selbst bewerten)
- **Ranking** nach Leitner-System: Box 1–5 (richtig → Box +1, falsch → Box 1), Zähler für richtig/falsch, „gemeistert" ab Box 5
- **Settings**: Quiz-Auswahl (alle / neue / schwache Box 1–2 / starke Box 4–5), **jede der 8 Quiz-Variationen einzeln an-/abhakbar** (die Schreib-Typen sind standardmäßig aus — auf dem Handy nur Anklicken), Modus (nur Wörter oder ganze Sätze), Fragen pro Runde, TTS-Stimme (US/UK) und Sprechgeschwindigkeit, Hell/Dunkel
- **Statistik**: Vokabeln gesamt, gemeisterte, heute geübt, Trefferquote, Box-Verteilung, letzte Sessions
- **Import/Export** des Wortschatzes (JSON oder CSV), alles lokal im Browser (localStorage) — kein Konto, kein Server nötig
- **Offline & iPhone**: PWA mit Service Worker, „Zum Home-Bildschirm hinzufügen", Sprachausgabe über die Web Speech API

## Schnellstart ohne Docker

Beliebigen statischen Datei-Server im Projektverzeichnis starten, z. B.:

```bash
python3 -m http.server 8022
```

Dann im Browser `http://localhost:8022` öffnen.

## Docker (Installationsdateien im Repo)

```bash
docker build -t englisch-trainer .
docker run -p 8022:80 englisch-trainer
```

oder mit Compose:

```bash
docker compose up --build
```

Die App liegt dann unter `http://localhost:8022`.
Nur lokal erreichbar (kein LAN-Zugriff) erreicht man über die Port-Angabe `127.0.0.1:8022:80` in der `docker-compose.yml`.

## Nutzung auf dem iPhone

1. Docker-Container läuft auf deinem Rechner (Mac/PC), iPhone im **gleichen WLAN**
2. Auf dem iPhone Safari öffnen: `http://<IP-deines-Rechners>:8022` (IP z. B. via `ipconfig` / `ip addr` herausfinden)
3. Teilen-Menü → **„Zum Home-Bildschirm hinzufügen"** — die App verhält sich danach wie eine native App (Vollbild, offline nutzbar, eigenes Icon)

## Import-Formate

- **JSON**: `{"vocab": [{"en": "house", "de": "das Haus", "sentence": "The house is big."}]}` (oder direkt ein Array)
- **CSV**: eine Vokabel pro Zeile, getrennt mit `;`: `englisch;deutsch;beispielsatz`

Bestehende Einträge (gleiches englisches Wort) werden aktualisiert, neue werden angelegt.

## Technik

- Reines HTML/CSS/Vanilla-JS, kein Build-Schritt, keine externen Abhängigkeiten
- Persistenz: `localStorage` (pro Gerät/Browser)
- Ranking: Leitner-Boxen (1–5) + Zähler + Session-Statistik
- Sprachausgabe: Web Speech API (`speechSynthesis`), Stimme/Tempo in den Settings wählbar
- PWA: `manifest.webmanifest` + `sw.js` (Cache-first, offline)
- Docker: `nginx:alpine` serviert die statischen Dateien (siehe `Dockerfile`, `nginx.conf`, `docker-compose.yml`)

## Ausblick

Die App ist modular aufgebaut (aktuell Modul „Vokabeln"); weitere Module (z. B. Grammatik) lassen sich als weitere Tabs ergänzen.
