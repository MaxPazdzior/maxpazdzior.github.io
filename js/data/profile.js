export const profile = {
  name: "Max",
  alias: "DropzZ",
  age: 27,
  city: "Gelsenkirchen",
  codingSince: 2021,
  career: "Fachinformatiker AE",
  goal: "Backend",
  goalLong: "Backend-Entwicklung",
  relationshipStart: "2020-09-29",
  stack: ["Python", "TS", "Rust"],
  skills: ["Python", "SQL", "PHP", "TypeScript", "JavaScript", "Rust", "GDScript"],
  hobbies: ["Coden", "Musik", "Gaming"],
  allHobbies: "zocken, sport, lego, rätsel, backen, kochen,\nmusik, filme und natürlich programmieren",
  currentClasses: "Python, SQL, MariaDB, phpMyAdmin, PHP, HTML",
  music: { favoriteGenre: "Deutschrap", favoriteArtist: "Gzuz" },
  rainbowSix: { platforms: "PC und PS", highestRank: "Champion", mains: "IQ & Ela" },
  projects: ["dropzz-bot", "dropzzster", "game-library", "retalhos", "minecraft-server"],
};

export const accounts = {
  discord: "vdropzz",
  // Die Discord-User-ID für den Live-Status steht in worker/wrangler.toml (DISCORD_USER_ID).
  discordInvite: "discord.gg/6SBat4xr5S",
  // Adresse des eigenen Cloudflare Workers aus worker/ (trägt "npm run setup" automatisch ein).
  // Über ihn laufen Gästebuch, Besucherzähler, Discord-Status, Wetter und Bilder. Leer = Live-Funktionen aus.
  workerUrl: "https://dropzz-gaestebuch.restless-limit-5548.workers.dev",
  github: "maxpazdzior",
  linkedin: "max-pazdzior",
  spotify: "rs_dropzz",
  steam: "therealdropzz",
  twitch: "therealdropzz",
};

export const heroProfile = {
  name: profile.name,
  alias: profile.alias,
  alter: profile.age,
  ort: profile.city,
  codetSeit: profile.codingSince,
  weg: profile.career,
  stack: profile.stack,
  hobbys: profile.hobbies,
  ziel: profile.goal,
};
