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
  // Discord-User-ID (Zahl) für den Live-Status über Lanyard. Leer = kein Live-Status.
  discordId: "403479435329798145",
  discordInvite: "discord.gg/6SBat4xr5S",
  github: "maxpazdzior",
  linkedin: "max-pazdzior",
  spotify: "rs_dropzz",
  steam: "therealdropzz",
  twitch: "therealdropzz",
};

// WakaTime: Benutzername und die zwei JSON-Share-Links (wakatime.com/share/embed).
// Leer = keine Coding-Zeit-Anzeige.
export const wakatime = {
  user: "",
  activity: "", // "Coding Activity", Format JSON, letzte 7 Tage
  languages: "", // "Languages", Format JSON, letzte 7 Tage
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
