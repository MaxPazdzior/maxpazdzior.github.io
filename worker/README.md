# Gästebuch-Worker

Kleines Backend für die Willkommenskarte auf der Website: Besucherzähler und Gästebuch.
Läuft kostenlos als [Cloudflare Worker](https://developers.cloudflare.com/workers/) mit einer D1-Datenbank.

## Einrichten

Du brauchst nur ein kostenloses Cloudflare-Konto. Dann im Ordner `worker/`:

```bash
npm install
npm run setup
```

Das Skript öffnet einmal den Browser zum Anmelden („Allow“ klicken). Alles andere erledigt es selbst:
Datenbank anlegen, Worker hochladen, Admin-Passwort erzeugen und die Adresse in `js/data/profile.js` eintragen.
Am Ende zeigt es dir das Passwort an. Danach nur noch committen und pushen.

Man kann `npm run setup` gefahrlos noch einmal ausführen, schon Erledigtes wird übersprungen.

## Nachrichten freigeben

1. `https://maxpazdzior.github.io/#admin` öffnen und das Passwort eingeben (der Browser merkt es sich).
2. In der Karte stehen die wartenden Nachrichten mit gelbem Rahmen: **Freigeben** oder **Löschen**.
3. Freigegebene Nachrichten haben einen kleinen Papierkorb, falls doch etwas durchgerutscht ist.

Neues Passwort: `npm run passwort`

Optional kann der Worker dir bei jeder neuen Nachricht einen Hinweis in einen Discord-Kanal schicken:
In Discord unter Kanal bearbeiten → Integrationen → Webhooks einen Webhook anlegen, die URL kopieren und
`npx wrangler secret put DISCORD_WEBHOOK_URL` ausführen.

## Was der Worker macht

| Anfrage | Zweck |
| --- | --- |
| `POST /api/visit` | zählt einen Seitenaufruf (jeder Aufruf und jedes Neuladen) |
| `GET /api/guestbook` | Gesamtzahl und freigegebene Nachrichten, die Karte fragt alle 15 Sekunden |
| `POST /api/messages` | neue Nachricht, wartet auf Freigabe |
| `GET /api/admin/messages` | offene Nachrichten (nur mit Passwort) |
| `POST /api/admin/messages/:id` | freigeben (nur mit Passwort) |
| `DELETE /api/admin/messages/:id` | löschen (nur mit Passwort) |

Schutz gegen Spam: höchstens 3 Nachrichten pro Stunde und IP (nur als Hash gespeichert, nach einer Stunde gelöscht),
höchstens 30 offene Nachrichten gleichzeitig, ein verstecktes Feld gegen Bots und maximal 500 Zeichen.

## Lokal testen

```bash
npm run db:local
echo ADMIN_PASSWORD=test > .dev.vars
npm run dev                # läuft auf http://localhost:8787
```

Die Website dann über einen lokalen Server auf Port 5500 öffnen (z. B. Live Server) mit
`?gaestebuch=http://localhost:8787`. Der Parameter wirkt nur auf `localhost`, nicht auf der echten Seite.
