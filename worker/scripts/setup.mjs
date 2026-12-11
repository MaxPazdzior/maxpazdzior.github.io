// Richtet alles mit einem Befehl ein: npm run setup
//
// 1. Bei Cloudflare anmelden (öffnet einmal den Browser)
// 2. Datenbank anlegen (fest in der EU) und in wrangler.toml eintragen
// 3. Tabellen anlegen
// 4. Worker hochladen
// 5. Admin-Passwort und geheimes IP-Salz erzeugen (nur beim ersten Mal, neues Passwort: npm run passwort)
// 6. Adresse des Workers in js/data/profile.js eintragen
//
// Man kann es beliebig oft ausführen, schon Erledigtes wird übersprungen.

import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const WORKER_DIR = fileURLToPath(new URL("..", import.meta.url));
const CONFIG = new URL("../wrangler.toml", import.meta.url);
const PROFILE = new URL("../../js/data/profile.js", import.meta.url);
const DB_NAME = "gaestebuch";
const PLACEHOLDER_ID = "00000000-0000-0000-0000-000000000000";
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

const onlyPassword = process.argv.includes("--passwort");

function step(text) {
  console.log(`\n\x1b[36m▶ ${text}\x1b[0m`);
}

function fail(text) {
  console.error(`\n\x1b[31m✖ ${text}\x1b[0m`);
  process.exit(1);
}

/** wrangler ausführen und die Ausgabe zurückgeben. */
function wrangler(args, options = {}) {
  const result = spawnSync("npx", ["wrangler", ...args], {
    cwd: WORKER_DIR,
    shell: true,
    encoding: "utf8",
    ...options,
  });
  return { ok: result.status === 0, output: `${result.stdout || ""}${result.stderr || ""}` };
}

/** wrangler mit sichtbarer Ausgabe und Eingabe (für Login und Deploy, die nachfragen können). */
function wranglerLive(args) {
  return new Promise((resolve) => {
    const child = spawn("npx", ["wrangler", ...args], { cwd: WORKER_DIR, shell: true, stdio: ["inherit", "pipe", "inherit"] });
    let output = "";
    child.stdout.on("data", (chunk) => {
      output += chunk;
      process.stdout.write(chunk);
    });
    child.on("close", (code) => resolve({ ok: code === 0, output }));
  });
}

function setSecret(name, value) {
  const result = wrangler(["secret", "put", name], { input: value });
  if (!result.ok) fail(`${name} konnte nicht gesetzt werden:\n${result.output}`);
  return value;
}

function setPassword() {
  return setSecret("ADMIN_PASSWORD", randomBytes(18).toString("base64url"));
}

/* ---------- Nur neues Passwort ---------- */

if (onlyPassword) {
  step("Neues Admin-Passwort");
  const password = setPassword();
  console.log(`\nDein neues Passwort: \x1b[33m${password}\x1b[0m`);
  process.exit(0);
}

/* ---------- 1. Anmelden ---------- */

step("Cloudflare-Anmeldung prüfen");
if (/not authenticated/i.test(wrangler(["whoami"]).output)) {
  console.log("Gleich öffnet sich der Browser: dort einloggen (oder kostenlos registrieren) und auf „Allow“ klicken.");
  if (!(await wranglerLive(["login"])).ok) fail("Anmeldung hat nicht geklappt.");
} else {
  console.log("Schon angemeldet.");
}

/* ---------- 2. Datenbank ---------- */

step("Datenbank");
let config = readFileSync(CONFIG, "utf8");
if (config.includes(PLACEHOLDER_ID)) {
  let id = UUID.exec(wrangler(["d1", "create", DB_NAME, "--jurisdiction=eu"]).output)?.[0];
  if (!id) {
    // Gibt es schon (z. B. bei einem zweiten Versuch)? Dann deren ID nehmen.
    const list = wrangler(["d1", "list", "--json"]).output;
    try {
      id = JSON.parse(list.slice(list.indexOf("["))).find((db) => db.name === DB_NAME)?.uuid;
    } catch {
      // unten abbrechen
    }
  }
  if (!id) fail("Datenbank konnte nicht angelegt werden.");
  config = config.replace(PLACEHOLDER_ID, id);
  writeFileSync(CONFIG, config);
  console.log(`Angelegt: ${id}`);
} else {
  console.log("Schon eingetragen.");
}

/* ---------- 3. Tabellen ---------- */

step("Tabellen anlegen");
const schema = wrangler(["d1", "execute", DB_NAME, "--remote", "--file=schema.sql", "--yes"]);
if (!schema.ok) fail(`Tabellen konnten nicht angelegt werden:\n${schema.output}`);
console.log("Fertig.");

/* ---------- 4. Hochladen ---------- */

step("Worker hochladen");
const deploy = await wranglerLive(["deploy"]);
const url = /https:\/\/[\w.-]+\.workers\.dev/.exec(deploy.output)?.[0];
if (/register a workers\.dev subdomain/i.test(deploy.output)) {
  const link = /https:\/\/dash\.cloudflare\.com\/\S+\/workers\/onboarding/.exec(deploy.output)?.[0] || "https://dash.cloudflare.com";
  fail(`Cloudflare braucht einmalig eine workers.dev-Subdomain (Teil der Adresse, z. B. "dropzz").
  Hier aussuchen: ${link}
  Danach einfach nochmal: npm run setup`);
}
if (!deploy.ok || !url) fail("Hochladen hat nicht geklappt.");

/* ---------- 5. Passwort ---------- */

step("Admin-Passwort und IP-Salz");
const secrets = wrangler(["secret", "list"]).output;
let password = "";
if (secrets.includes("ADMIN_PASSWORD")) {
  console.log("Passwort ist schon gesetzt. Ein neues gibt es mit: npm run passwort");
} else {
  password = setPassword();
}
if (!secrets.includes("IP_SALT")) setSecret("IP_SALT", randomBytes(32).toString("base64url"));

/* ---------- 6. Website verbinden ---------- */

step("Adresse in js/data/profile.js eintragen");
const profile = readFileSync(PROFILE, "utf8");
writeFileSync(PROFILE, profile.replace(/workerUrl: "[^"]*"/, `workerUrl: "${url}"`));
console.log(url);

console.log(`
\x1b[32m✔ Alles eingerichtet!\x1b[0m
${password ? `\nDein Admin-Passwort: \x1b[33m${password}\x1b[0m  (gut aufheben)\n` : ""}
So geht es weiter:
  • Änderungen committen und pushen, dann erscheint die Karte auf der Website.
  • Nachrichten freigeben: https://maxpazdzior.github.io/#admin öffnen und das Passwort eingeben.
`);
