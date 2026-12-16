# maxpazdzior.github.io

Persönliche Portfolio-Website von **Max Pazdzior (DropzZ)**, angehender Fachinformatiker für Anwendungsentwicklung.

**Live:** [maxpazdzior.github.io](https://maxpazdzior.github.io)

![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)
![GitHub Pages](https://img.shields.io/badge/GitHub_Pages-222222?logo=github&logoColor=white)

---

## Über das Projekt

Die Seite stellt mich, meine Umschulung und meine Softwareprojekte vor. Gestaltet ist sie wie ein Code-Editor: Das Profil steht als Code-Objekt im Editor, daneben läuft ein Terminal, in das Besucher selbst Befehle eingeben können.

Die Website ist bewusst ohne Framework und ohne Build-Schritt umgesetzt: HTML, CSS und JavaScript sind sauber in eigene Dateien getrennt.

## Funktionen

- **Interaktives Terminal:** Befehle wie `help`, `whoami`, `projekte` oder `umschulung` liefern Antworten direkt auf der Seite.
- **Befehlspalette:** Mit <kbd>Strg</kbd> + <kbd>K</kbd> springt man zu jedem Abschnitt, öffnet Code-Beispiele oder Bildergalerien.
- **Projektübersicht mit Filter:** Projekte lassen sich nach Technologie filtern (Python, Web, Rust, Godot).
- **Bildergalerien:** Screenshots der Projekte öffnen sich in einer Lightbox, bedienbar per Maus, Tastatur oder Wischgeste.
- **Code-Beispiele:** Auszüge aus echten Projekten mit Syntax-Highlighting.
- **Live-Fortschritt der Umschulung:** Zeitleiste und Kennzahlen werden anhand des aktuellen Datums berechnet.
- **Discord-Live-Status:** Zeigt über [Lanyard](https://github.com/Phineas/lanyard) alle gleichzeitigen Aktivitäten, z. B. Spotify und VS Code. Ein Klick auf die Kachel öffnet eine Großansicht mit allen Details.
- **Live-Wetter in der Ortszeit-Kachel:** Temperaturen in Gelsenkirchen und Hamburg, dazu ein animierter Hintergrund wie in Wetter-Apps (Sonne, Mond mit echter Mondphase, Sterne, Wolken, Regen, Schnee, Nebel, Gewitter, Dämmerung). Vorschau: `?wetter=61,nacht`.
- **Winter- und Weihnachtsdeko:** Von Dezember bis Februar gibt es Schnee, eine bunte Lichterkette und ein Winterdorf mit Dampflok am Seitenende, bis zum 6. Januar dazu Tannengirlande, Adventskranz, Schneekugel, Weihnachtsbaum und Geschenke zum Auspacken. Alles ist im Code gezeichnet, ohne Bilddateien. Vorschau: `?winter=an`.
- **Besucherzähler und Gästebuch:** Live-Zähler und Nachrichten an mich, die ich vorher über `#admin` freigebe.
- **Datenschutz:** Schriften, Icons und Skripte liegen lokal, Live-Daten laufen über einen eigenen Cloudflare Worker (`worker/`).
  Besucher verbinden sich mit keinem fremden Dienst, eine Content Security Policy erlaubt nur eigene Skripte.
- **Responsive und barrierearm:** Optimiert für Desktop und Smartphone, vollständig per Tastatur bedienbar, Animationen werden bei aktivierter Einstellung „Bewegung reduzieren“ abgeschaltet.

## Technik

| Bereich | Umsetzung |
| --- | --- |
| Struktur | HTML5, semantisches Markup |
| Gestaltung | CSS3 (Grid, Flexbox, Custom Properties, `clamp()`) |
| Logik | Vanilla JavaScript (ES2020) als ES-Module, keine Frameworks |
| Animationen | CSS-Transitions, `IntersectionObserver`, `requestAnimationFrame` |
| Externe Ressourcen | [Google Fonts](https://fonts.google.com), [Font Awesome](https://fontawesome.com), [highlight.js](https://highlightjs.org) |
| Hosting | GitHub Pages |

## Aufbau

| Pfad | Inhalt |
| --- | --- |
| `index.html` | Struktur, Inhalte und Vorschau-Infos für geteilte Links |
| `datenschutz.html` | Datenschutzerklärung (Stil in `css/legal.css`) |
| `css/base.css` | Farben, Schriften, Grundstile und gemeinsame Animationen |
| `css/layout.css` | Seitenraster, Navigation, Hintergrund und Footer |
| `css/components.css` | Wiederverwendbare Bausteine: Buttons, Chips, Editor-Fenster, Screenshots, Toast |
| `css/hero.css` … `css/contact.css` | Je eine Datei pro Bereich der Seite |
| `css/overlays.css` | Befehlspalette und Lightbox |
| `js/main.js` | Einstiegspunkt, startet alle Module |
| `js/modules/` | Ein Modul pro Funktion: Terminal, Profil-Editor, Zeitstrahl, LEK-Tracker, Projekte, Code-Schnipsel, Lightbox, Befehlspalette, Effekte |
| `js/utils/` | Hilfsfunktionen für DOM, Datumsangaben, Toast und Zwischenablage |
| `js/data/profile.js` | Persönliche Angaben und Accounts, die an mehreren Stellen genutzt werden |
| `js/data/leks.js` | Daten für den LEK-Tracker |
| `js/data/snippets.js` | Code-Beispiele mit Erklärungen |
| `js/data/galleries.js` | Bilder und Bildunterschriften der Galerien |
| `js/data/gifts.js` | Texte und Farben der Geschenke unter dem Weihnachtsbaum |
| `img/` | Logo, Vorschaubild `og-image.png` und Screenshots der Projekte |
| `vendor/` | Lokale Kopien von Schriften (Inter, Space Grotesk, JetBrains Mono), Font Awesome und highlight.js |
| `worker/` | Cloudflare Worker für Gästebuch, Besucherzähler und Live-Daten, Einrichtung siehe `worker/README.md` |

Die Termine der Umschulung stehen nur im Zeitstrahl in `index.html` (`data-date`). Fortschritt, Countdown und Terminal lesen sie von dort.

## Lokal ansehen

Das JavaScript ist in ES-Module aufgeteilt. Browser laden Module nicht über `file://`, deshalb braucht die Seite einen lokalen Webserver:

```bash
git clone https://github.com/MaxPazdzior/maxpazdzior.github.io.git
cd maxpazdzior.github.io
python -m http.server 8000
```

Anschließend ist die Seite unter `http://localhost:8000` erreichbar.

Formatiert wird mit [Prettier](https://prettier.io) (Einstellungen in `.prettierrc.json`) und `.editorconfig`.

## Vorgestellte Projekte

| Projekt | Beschreibung | Technik |
| --- | --- | --- |
| DropzZ Bot | Discord-Bot mit Desktop-App: Musik, Moderation und das Musik-Quiz DropzZster | Python, discord.py |
| Game Library | Zeigt alle installierten Spiele als Spielhüllen in einem 3D-Gaming-Zimmer | Godot 4, GDScript |
| Retalhos de Portugal | Verschlüsselte Offline-Vereinsverwaltung für eine Folkloregruppe | Tauri 2, Rust, React |
| Minecraft Server Control | Desktop-Verwaltung für Minecraft-Java-Server | Python |

## Datenschutz

Personenbezogene Daten in den Screenshots, etwa Namen von Vereinsmitgliedern, wurden vor der Veröffentlichung unkenntlich gemacht. Die Seite setzt keine Cookies und verwendet kein Tracking. Schriftarten, Icons und das Syntax-Highlighting werden von externen Anbietern (Google Fonts, cdnjs) geladen.

## Kontakt

- GitHub: [@MaxPazdzior](https://github.com/MaxPazdzior)
- Discord: `vdropzz`, [Server beitreten](https://discord.gg/6SBat4xr5S)
- Instagram: [@vdropzz](https://www.instagram.com/vdropzz/)

---

© 2026 Max Pazdzior. Alle Rechte vorbehalten.
