# Slop-Ball

Flipper im Browser mit Phaser 3, auf drei Tischen: einem klassischen Tisch im Stil von **Starbugs** mit Käfern, einem klassischen Tisch im Stil von **Chroma Chute** mit Kristallen und einer **Weltraum-Szene** ohne Tisch, in der die Flipperfinger frei am Rand hängen und ein schwarzes Loch die Planeten anzieht.

Name, Grafik, Musik, Tische und Regeln sind eigenständig. Grafik und Ton entstehen komplett im Code (Canvas 2D bzw. WebAudio), es gibt keine Bilddateien außer den App-Symbolen. Die Physik ist eigener Code ohne Phaser (`src/logic/physics.js`) und rechnet in festen Schritten von 1/960 s, so dass auch eine schnelle Kugel nicht durch Wände oder Flipper schlüpft.

Aufbau, Sprachen, Level, Steuerung und Bestenliste folgen Starbugs und Chroma Chute: Online-Bestenliste mit Prüfung auf dem Server, lokale Bestenlisten (aller Zeiten und letzte 24 Stunden), Controller-Unterstützung samt Namenseingabe am Automaten, Touch-Bedienung, Sprachwahl (de/en/fr), Ton-Freigabe auf iOS, Build und Tests.

## Spielregeln

Neun Level, die Tische wechseln sich ab: Käfer, Kristalle, Weltraum, dann dasselbe noch zweimal mit schwereren Zielen. Man beginnt mit drei Kugeln; nach jeder Runde aus drei Leveln gibt es eine Kugel dazu (höchstens fünf). In den ersten Sekunden nach dem Abschuss bringt der **Ball-Retter** eine verlorene Kugel zurück.

- **Käfer-Tisch:** Die Bahnen B-U-G oben erhöhen den Multiplikator (bis ×5). Drei Käfernester als Bumper, eine Reihe aus vier Maden als Fallziele (alle vier abgeräumt: Bankbonus und das Nest leuchtet), die Kakerlake läuft ihre Bahn ab, Mücken schwirren über den Tisch, über die Rampe kommt die Kugel zum linken Flipper zurück. Mit leuchtendem Nest startet das Loch den **Schwarm-Multiball** (bis zu drei Kugeln). Ziel: Käfer erwischen (Maden, Kakerlake, Mücken); in Level 7 sitzt die **Käferkönigin** in der Mitte und muss so lange getroffen werden, bis sie aufgibt.
- **Kristall-Tisch:** Sechs Kristalle im Ring um den Reaktor sammeln Punkte – durch eigene Treffer, durch die Bahn ihrer Farbe oben in der Rutsche und (der weiße) durch die Prisma-Ziele rechts. Ist ein Kristall voll geladen, **leuchtet er** für den Rest des Levels. Der Reaktor in der Mitte hält die Kugel kurz fest und lädt alle Kristalle; sind alle drei Prisma-Ziele an, gibt er eine zweite Kugel frei. Ziel: eine bestimmte Zahl Kristalle zum Leuchten bringen.
- **Weltraum:** Kein Tisch, nur der Weltraum. Die Planeten sind die Kugeln, oft fliegen mehrere gleichzeitig. Das **schwarze Loch** unter den Flippern zieht sie an; was es verschluckt, ist weg. Ein Planet, der knapp vorbeifliegt, schwingt herum und kommt wieder hoch, wo die Flipper ihn zurückschießen können. Verloren ist die Kugel erst, wenn kein Planet mehr übrig ist. Oben: Asteroiden als Bumper, Sterne zum Einsammeln (jeder dritte erhöht den Multiplikator), ein Komet, der einen neuen Planeten bringt, und ein Wurmloch hinter einem Mond. Ziel: Sterne sammeln, in Level 9 Planeten durchs Wurmloch schicken.

Punkte gibt es für jedes Ereignis mal Multiplikator, dazu für ein geschafftes Level 5000 + 2500 × Level und ohne verlorene Kugel noch einmal 5000. Werte, Ziele und Level stehen in `src/logic/scoring.js` und `src/logic/levels.js`.

## Steuerung

| | Tastatur | Maus | Controller | Touch |
|---|---|---|---|---|
| Linker Flipper | ← / A / linke Umschalt- oder Strg-Taste | linke Taste | LB, LT, Steuerkreuz ◀, Stick nach links | linke Bildschirmhälfte |
| Rechter Flipper | → / D / rechte Umschalt- oder Strg-Taste | rechte Taste | RB, RT, Steuerkreuz ▶, Stick nach rechts | rechte Bildschirmhälfte |
| Abschuss (halten, loslassen) | Leertaste, ↓ / S, Enter | mittlere Taste; jede Taste, solange die Kugel wartet | A / ✕ (Switch: A rechts), Steuerkreuz ▼ | irgendwo tippen und halten, solange die Kugel wartet |
| Pause | P, Esc | | Start / Menu / Options / + | Pause-Knopf |
| Ton | M | | Select / View / Share / − | Ton-Knopf |

Je länger der Abschuss gehalten wird, desto stärker fliegt die Kugel. Mit zwei Fingern lassen sich beide Flipper gleichzeitig bewegen. Xbox-, PlayStation- und Switch-Controller funktionieren ohne Einstellungen und vibrieren, wo der Browser es kann, bei Bumpern, großen Treffern und verlorenen Kugeln. Bei Game Over gibt man den Namen wie am Spielautomaten ein: ▲▼ Buchstabe, ◀▶ Stelle, A nächste Stelle, B löschen, Start eintragen.

Auf dem Handy passt sich das Layout an: Im Hochformat stehen die Anzeigen und Knöpfe oben, der Tisch füllt den Rest. Als Web-App vom Startbildschirm läuft das Spiel im Vollbild (`manifest.webmanifest`).

Auf **games.dobital.com** haben angemeldete Spieler keine Sprachauswahl (die Sprache kommt vom Portal) und können ein neues Spiel in jedem Level beginnen, das sie schon geschafft haben.

## Starten

Es gibt keinen Build-Schritt. Phaser 3.80.1 liegt fertig in `vendor/phaser.min.js`, dieselbe Version wie in Starbugs und Chroma Chute. Lokal reicht ein statischer Webserver:

```bash
npm start
```

Dann `http://localhost:8050` öffnen. Ist der Port belegt, geht ein anderer mit `PORT=8060 npm start`. Ohne PHP bleibt die Bestenliste lokal im Browser.

## Veröffentlichen

```bash
npm run build    # erzeugt dist/
npm start dist   # Build lokal ansehen
```

Der Build bündelt das Spiel in eine verkleinerte `game.js` ohne Entwickler-Schalter und legt die PHP-API mit frisch erzeugten Spieldaten (`api/gamedata.json`) dazu.

**Im Portal games.dobital.com:** `php bin/import-game.php slop-ball ../slop-ball/dist` im Portal-Verzeichnis. Das Spiel ist dort eingetragen (`games/slop-ball/game.php`) und startet in der Stufe für Tester; für alle freigeschaltet wird es in der Verwaltung unter „Spiele“.

**Allein auf einem Webspace** (PHP ab 7.4 mit PDO-MySQL):

1. Eine MySQL/MariaDB-Datenbank anlegen.
2. `npm run build` und den **Inhalt von `dist/`** hochladen.
3. Auf dem Server `api/config.sample.php` als `api/config.php` kopieren, Zugangsdaten und eine lange zufällige Zeichenkette (`salt`) eintragen.
4. Die Tabellen (`sp_runs`, `sp_run_levels`, `sp_scores`) legen sich beim ersten Spiel selbst an (oder `api/schema.sql` ausführen).
5. Prüfen: `…/api/scores.php` liefert `{"ok":true,"scores":[…],"day":[…]}`, `…/api/gamedata.json` muss gesperrt sein (403). Von außen: `npm run test:api -- --url=https://deine-seite.de --readonly`.

Die Sperren stehen in `api/.htaccess` (Apache). Auf nginx müssen sie in der Server-Konfiguration nachgebaut werden.

### Schutz der Bestenliste

Das Spiel läuft im Browser. Der Server sieht pro Spiel nur: Anmeldung beim Start, eine Meldung je geschafftem Level, die Einsendung am Ende. Gemeldet werden die Ereignisse eines Levels (z. B. `bumperx3`: Bumper bei ×3) und die verlorenen Kugeln. Der Server

- **rechnet die Punkte selbst** mit derselben Formel wie `src/logic/scoring.js`, die Werte kommen über `tools/gamedata.mjs`,
- nimmt nur Ereignisse an, die es auf dem Tisch des Levels gibt,
- misst die **echte Zeit**: Jedes Ereignis braucht eine Mindestzeit je Kugel im Spiel; wie viele Kugeln gleichzeitig unterwegs sein konnten, folgt aus den gemeldeten Multibällen und Kometen. Ziele, die erst nach einer Weile wiederkommen (Kakerlake, Mücken, Sterne, Komet), können nicht öfter getroffen worden sein,
- prüft, dass der Multiplikator nur so hoch war, wie er erhöht wurde, dass ein Bankbonus vier Maden braucht, dass es die Königin nur in ihrem Level gibt und nach genug Treffern, dass höchstens sechs Kristalle leuchten und dass ein geschafftes Level sein Ziel erreicht hat,
- lässt jedes Spiel nur einmal eintragen und begrenzt neue Spiele pro IP-Adresse (gespeichert nur als Hash).

Ganz verhindern lässt sich Schummeln bei einem Browserspiel nicht. Ein umgebauter Client kann aber nur Ergebnisse melden, die in der echten Zeit möglich gewesen wären. Die Mindestzeiten sind mit dem Bot abgestimmt: `npm run sim` zeigt je Level die Auslastung, die bei echten Spielen weit unter der Grenze des Servers bleibt.

## Tests

```bash
npm run check     # Syntaxprüfung aller Quelldateien
npm test          # Unit-Tests: Physik, Punkte, Level, Tischablauf, Bot, Controller, Namenseingabe, Bestenliste, Sprachen, Layout
npm run test:php  # Prüfregeln des Servers mit Spielen, die der Bot im Spielcode durchspielt (PHP, ohne Datenbank)
npm run smoke     # Headless-Durchlauf: Titel, drei Level, Pause, Game Over mit Bestenliste; Screenshots in test-output/
npm run smoke -- --portrait --level=7 --levels=1   # Hochformat ab Level 7
npm run sim       # Bot spielt alle 9 Level ohne Browser: Dauer, Verluste, Punkte, Auslastung (zum Abstimmen)
npm run sim -- --mortal --level=9 --runs=10        # verwundbarer Bot, nur Level 9
```

Für den Smoke-Test einmalig `npm install` und `npx playwright install chromium-headless-shell`. Headless läuft er mit dem Canvas-Renderer, also langsamer als im Browser.

Online-Bestenliste komplett mit Datenbank (Docker, braucht Root-Rechte):

```bash
node tools/gamedata.mjs
sudo docker compose -f tools/docker-compose.yml up -d --build      # MariaDB + PHP auf http://localhost:8080
npm run test:api -- --url=http://localhost:8080                    # Sperren, Fehlerfälle, Fälschungsversuche
npm run smoke -- --url=http://localhost:8080 --online --levels=2   # ganzes Spiel muss angenommen werden
sudo docker compose -f tools/docker-compose.yml down -v
```

### URL-Optionen (nur in der Entwicklung)

- `?level=N` – direkt in Level N (1–9)
- `?selftest` – Bot spielt (unverwundbar, ohne Ton), `&mortal` macht ihn verwundbar, `&speed=3` beschleunigt, `&online` meldet bei der Online-Bestenliste an
- `?canvas` – Canvas- statt WebGL-Renderer
- `?lang=de|en|fr` – Sprache vorgeben
- `?portrait` – Hochformat erzwingen, `?touch` – Touch-Bedienung am Desktop

## Aufbau

- `src/logic/` – Spiellogik ohne Phaser: Physik (`physics.js`), Maße (`field.js`), Ablauf eines Levels mit Kugeln, Abschuss, Ball-Retter und Multiball (`table.js`), die drei Tische (`boards/`: gemeinsamer Rahmen in `classic.js`, `bugs.js`, `chroma.js`, `cosmos.js`), Punkte (`scoring.js`), Level und Ziele (`levels.js`), Bot (`bot.js`), Layout; aus Starbugs: Controller (`pad.js`), Namenseingabe (`namepick.js`), Bestenlisten (`highscores.js`)
- `src/scenes/` – Boot (Schriften, Texturen, Sprache), Backdrop (Hintergrund je Tisch), Titel, Spiel, HUD (Anzeigen, Titelkarte, Pause), Game Over
- `src/gfx/textures.js` – alle Texturen: Kugel, Planeten, Flipper je Tisch, Spielfelder, Wände (einmal als Bild gezeichnet), Käfer, Kristalle (Formen aus Chroma Chute), Asteroiden, Sterne, Komet, Wurmloch, schwarzes Loch, Leuchten, Partikel, Schriftzug, App-Symbol
- `src/audio/` – Soundeffekte, Synthesizer, Songs (Titel, je Tisch einer, Game Over)
- `src/net/online.js`, `api/` – Online-Bestenliste (PHP, Prüfregeln in `api/lib/validate.php`)
- `src/pad.js`, `src/nameinput.js`, `src/viewport.js`, `src/orientation.js`, `src/i18n/` – aus Starbugs und Chroma Chute übernommen und angepasst
- `assets/fonts/` – Orbitron und Exo 2 (SIL Open Font License)
