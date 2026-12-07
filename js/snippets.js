window.SNIPPETS = [
  {
    id: "vault",
    file: "vault.rs",
    lang: "rust",
    icon: "fa-brands fa-rust",
    info: `
<div class="pj"><span>Retalhos de Portugal</span>Rust · Tauri</div>
<h3>Der Datentresor</h3>
<p>Alle Daten von Retalhos de Portugal liegen verschlüsselt auf der Festplatte. Aus dem Passwort wird mit Argon2id ein Schlüssel abgeleitet, der nur einen zufälligen Datenschlüssel aufschließt. Mit dem wird dann jeder Datensatz einzeln versiegelt.</p>
<ul>
  <li><code>seal()</code> setzt vor jedes Ergebnis eine frische 12-Byte-Nonce, damit gleicher Inhalt nie gleich aussieht.</li>
  <li>Über <code>aad</code> hängt jeder Datensatz an seiner Sammlung und ID. Vertauschte oder manipulierte Daten fallen beim <code>open()</code> sofort auf.</li>
  <li>Ein Passwortwechsel verschlüsselt nur den Datenschlüssel neu, nicht alle Daten.</li>
</ul>
`,
    code: String.raw`
//! Schlüsselkette:
//!   Passwort ──Argon2id(64 MiB, 3 Runden)──▶ Passwort-Schlüssel (KEK)
//!   KEK ──AES-256-GCM──▶ entschlüsselt den zufälligen Datenschlüssel (DEK)
//!   DEK ──AES-256-GCM──▶ jeder Datensatz und jede Mediendatei einzeln

pub fn seal(key: &[u8; 32], plain: &[u8], aad: &[u8]) -> Result<Vec<u8>, String> {
    let nonce = random::<12>();
    let ct = Aes256Gcm::new(key.into())
        .encrypt(Nonce::from_slice(&nonce), Payload { msg: plain, aad })
        .map_err(|_| "Verschlüsselung fehlgeschlagen".to_string())?;
    let mut out = Vec::with_capacity(12 + ct.len());
    out.extend_from_slice(&nonce);
    out.extend_from_slice(&ct);
    Ok(out)
}

pub fn open(key: &[u8; 32], sealed: &[u8], aad: &[u8]) -> Result<Vec<u8>, String> {
    if sealed.len() < 28 {
        return Err("Daten beschädigt".into());
    }
    Aes256Gcm::new(key.into())
        .decrypt(Nonce::from_slice(&sealed[..12]), Payload { msg: &sealed[12..], aad })
        .map_err(|_| "Daten beschädigt oder falscher Schlüssel".to_string())
}
`
  },
  {
    id: "vdf",
    file: "scanner.gd",
    lang: "python",
    icon: "fa-solid fa-cube",
    info: `
<div class="pj"><span>Game Library</span>GDScript · Godot 4</div>
<h3>Steam-Dateien selbst lesen</h3>
<p>Steam merkt sich installierte Spiele in VDF-Dateien, einem Format ähnlich wie JSON. Godot kann das nicht von Haus aus lesen, also habe ich einen kleinen eigenen Parser geschrieben.</p>
<ul>
  <li>Ein Stack merkt sich, wie tief man gerade in den geschweiften Klammern steckt.</li>
  <li>Texte in Anführungszeichen wechseln sich ab: erst Schlüssel, dann Wert.</li>
  <li>Damit liest die App <code>libraryfolders.vdf</code> und jede <code>appmanifest_*.acf</code> und findet Spiele auf allen Laufwerken.</li>
</ul>
`,
    code: String.raw`
static func parse_vdf(text: String) -> Dictionary:
	var root := {}
	var stack: Array = [root]
	var key = null
	var i := 0
	var n := text.length()
	while i < n:
		var c := text[i]
		if c == '"':
			var j := i + 1
			var s := ""
			while j < n and text[j] != '"':
				if text[j] == "\\" and j + 1 < n:
					s += text[j + 1]
					j += 2
					continue
				s += text[j]
				j += 1
			i = j + 1
			if key == null:
				key = s
			else:
				stack.back()[key] = s
				key = null
		elif c == "{":
			var d := {}
			if key != null:
				stack.back()[key] = d
			stack.append(d)
			key = null
			i += 1
		elif c == "}":
			if stack.size() > 1:
				stack.pop_back()
			key = null
			i += 1
		else:
			i += 1
	return root
`
  },
  {
    id: "cards",
    file: "dropzzster_cards.py",
    lang: "python",
    icon: "fa-brands fa-python",
    info: `
<div class="pj"><span>DropzZster</span>Python · Pillow</div>
<h3>Eine Farbe pro Jahrzehnt</h3>
<p>Jede Song-Karte im Musik-Quiz bekommt die Farbe ihres Jahrzehnts. Statt einer festen Farbliste rechnet eine Formel den Farbton aus, so passt jede Epoche automatisch.</p>
<ul>
  <li>Pro Jahrzehnt wandert der Farbton ein Stück weiter über den Farbkreis.</li>
  <li><code>_fit()</code> kürzt zu lange Songtitel Buchstabe für Buchstabe und setzt ein … ans Ende.</li>
</ul>
<p class="short">Live mit derselben Formel gerechnet:</p>
<div class="sw"></div>
`,
    code: String.raw`
def decade_color(year: int) -> tuple[int, int, int]:
    """Jedes Jahrzehnt bekommt eine eigene, kräftige Kartenfarbe."""
    hue = ((year - 1900) / 10 * 0.083 + 0.55) % 1.0
    r, g, b = colorsys.hsv_to_rgb(hue, 0.68, 0.66)
    return int(r * 255), int(g * 255), int(b * 255)


def _fit(draw: ImageDraw.ImageDraw, text: str, font, width: int) -> str:
    if draw.textlength(text, font=font) <= width:
        return text
    while text and draw.textlength(text + "…", font=font) > width:
        text = text[:-1]
    return text.rstrip() + "…"
`
  },
  {
    id: "paper",
    file: "server_manager.pyw",
    lang: "python",
    icon: "fa-brands fa-python",
    info: `
<div class="pj"><span>Minecraft Server Control</span>Python</div>
<h3>Paper-Server in einem Klick</h3>
<p>Für einen Paper-Server fragt das Tool die PaperMC-API nach allen Builds der gewählten Minecraft-Version und lädt den ersten stabilen herunter.</p>
<ul>
  <li><code>next()</code> mit einem Generator nimmt den ersten passenden Build, ohne die ganze Liste durchzugehen.</li>
  <li>Gibt es keinen stabilen Build, kommt eine verständliche Fehlermeldung statt eines kaputten Servers.</li>
  <li>Zum Schluss schreibt das Tool die Startdatei mit 2 bis 4 GB Arbeitsspeicher.</li>
</ul>
`,
    code: String.raw`
elif software == "Paper":
    builds = request_json(f"https://fill.papermc.io/v3/projects/paper/versions/{urllib.parse.quote(version)}/builds")
    stable = next((b for b in builds if b.get("channel") == "STABLE" and b.get("downloads", {}).get("server:default", {}).get("url")), None)
    if not stable:
        raise RuntimeError("Paper hat für diese Minecraft-Version keinen stabilen Build.")
    download(stable["downloads"]["server:default"]["url"], d / "server.jar")
    self._write_launch("java -Xms2G -Xmx4G -jar server.jar nogui")
`
  },
  {
    id: "walk",
    file: "popup.js",
    lang: "javascript",
    icon: "fa-brands fa-js",
    info: `
<div class="pj"><span>Website Cheats</span>JavaScript</div>
<h3>Spielwerte aufspüren</h3>
<p>Die Erweiterung durchsucht die JavaScript-Objekte einer Seite nach Werten wie Geld, Leben oder Punkten, damit man sie in Singleplayer-Browserspielen ändern kann.</p>
<ul>
  <li>Ein <code>WeakSet</code> verhindert Endlosschleifen, wenn Objekte sich gegenseitig referenzieren.</li>
  <li>Typische Namen wie <code>money</code>, <code>player</code> oder <code>save</code> werden zuerst durchsucht.</li>
  <li>Höchstens 3500 Treffer und 5 Ebenen Tiefe, damit der Browser nicht einfriert.</li>
</ul>
<p class="short">Gekürzt, die Schleife geht im Original weiter.</p>
`,
    code: String.raw`
function walk(object, path, depth) {
  if (!object || (typeof object !== "object" && typeof object !== "function")) return;
  if (seen.has(object) || output.length >= maxEntries) return;
  seen.add(object);
  let names;
  try { names = Object.getOwnPropertyNames(object); } catch { return; }
  const priority = (key) => {
    if (path.length === 0) return key === "App" ? 0 : key === "Game" ? 1 : key === "player" ? 2 : key === "saveData" ? 3 : 10;
    return /^(game|player|party|money|currency|attack|click|stat|save|multiplier|items?|pok[eé]balls?)$/i.test(key) ? 0 : 1;
  };
  names.sort((a, b) => priority(a) - priority(b));
  for (const key of names) {
    if (output.length >= maxEntries) break;
    if (key === "__proto__" || key === "prototype" || key === "constructor") continue;
    if (path.length === 0 && blocked.has(key)) continue;
    // … Wert auslesen, Zahlen, Texte und Schalter merken, tiefer suchen
  }
}
`
  }
];
