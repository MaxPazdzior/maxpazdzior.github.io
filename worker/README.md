# Worker für die Website

Kleines Backend für die Website, läuft kostenlos als [Cloudflare Worker](https://developers.cloudflare.com/workers/) mit einer D1-Datenbank:

- **Besucherzähler und Gästebuch** mit Freigabe über `#admin`
- **Datenschutz-Weiterleitung:** Discord-Status (Lanyard), Wetter (Open-Meteo), Server-Zahlen und Bilder von Discord/Spotify
  holt der Worker ab. Die Besucher verbinden sich nur mit dem Worker, ihre IP-Adressen landen bei keinem fremden Dienst.
  Ohne eingerichteten Worker sind diese Live-Funktionen auf der Website aus.

## Einrichten

Du brauchst nur ein kostenloses Cloudflare-Konto. Dann im Ordner `worker/`:

```bash
npm install
npm run setup
```

Das Skript öffnet einmal den Browser zum Anmelden („Allow“ klicken). Alles andere erledigt es selbst:
Datenbank anlegen (fest in der EU), Worker hochladen, Admin-Passwort und geheimes IP-Salz erzeugen und die Adresse
in `js/data/profile.js` eintragen.
Am Ende zeigt es dir das Passwort an. Danach nur noch committen und pushen.

Man kann `npm run setup` gefahrlos noch einmal ausführen, schon Erledigtes wird übersprungen.

## Nachrichten freigeben

1. `https://maxpazdzior.github.io/#admin` öffnen und das Passwort eingeben (der Browser merkt es sich).
2. In der Karte stehen die wartenden Nachrichten mit gelbem Rahmen: **Freigeben** oder **Löschen**.
3. Freigegebene Nachrichten haben einen kleinen Papierkorb, falls doch etwas durchgerutscht ist.

Neues Passwort: `npm run passwort`

Optional kann der Worker dir bei jeder neuen Nachricht einen Hinweis in einen Discord-Kanal schicken:
In Discord unter Kanal bearbeiten → Integrationen → Webhooks einen Webhook anlegen, die URL kopieren und
`npx wrangler secret put DISCORD_WEBHOOK_URL` ausführen. **Dann muss das auch in `datenschutz.html` ergänzt werden**,
weil die Nachrichten dabei an Discord übertragen werden.

## Was der Worker macht

| Anfrage | Zweck |
| --- | --- |
| `POST /api/visit` | zählt einen Seitenaufruf (jeder Aufruf und jedes Neuladen) |
| `GET /api/guestbook` | Gesamtzahl und freigegebene Nachrichten, die Karte fragt alle 15 Sekunden |
| `POST /api/messages` | neue Nachricht, wartet auf Freigabe |
| `GET /api/admin/messages` | offene Nachrichten (nur mit Passwort) |
| `POST /api/admin/messages/:id` | freigeben (nur mit Passwort) |
| `DELETE /api/admin/messages/:id` | löschen (nur mit Passwort) |
| `GET /api/presence` | Discord-Status von Lanyard (5 Sekunden zwischengespeichert) |
| `GET /api/weather` | Wetter in Gelsenkirchen von Open-Meteo (10 Minuten zwischengespeichert) |
| `GET /api/weather/hamburg` | Wetter in Hamburg, sonst wie oben |
| `GET /api/discord-server` | Mitglieder- und Online-Zahl des Discord-Servers |
| `GET /api/img?u=<url>` | Bilder, nur von `cdn.discordapp.com`, `media.discordapp.net` und `i.scdn.co` |

Schutz gegen Missbrauch: höchstens 3 Nachrichten und 30 gezählte Aufrufe pro Stunde und IP (IP nur gesalzen gehasht,
nach einer Stunde gelöscht), höchstens 30 offene Nachrichten gleichzeitig, ein verstecktes Feld gegen Bots und maximal 500 Zeichen.

Discord-ID, Einladungscode und Wetter-Orte stehen in `wrangler.toml`. Wer dort etwas ändert: `npm run deploy`.

## Lokal testen

```bash
npm run db:local
printf 'ADMIN_PASSWORD=test\nIP_SALT=test\n' > .dev.vars
npm run dev                # läuft auf http://localhost:8787
```

Die Website dann über einen lokalen Server auf Port 5500 öffnen (z. B. Live Server) mit
`?worker=http://localhost:8787`. Der Parameter wirkt nur auf `localhost`, nicht auf der echten Seite.
