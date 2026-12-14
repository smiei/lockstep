// Generates ROM-hack game packs from nuzlocke.app's generated data
// (github.com/Bassel-T/nuzlocke.app, a fork of domtronn/nuzlocke.app,
// BSD-3-Clause, "Copyright (c) 2021, Diego Ballesteros" - see
// THIRD_PARTY_NOTICES.md). Pinned to one commit so a rerun is reproducible.
//
//   node scripts/import-nuzlocke-app.mjs            # every hack in HACKS
//   node scripts/import-nuzlocke-app.mjs renegade-platinum
//
// Per hack it writes data/games/<id>/{game,routes,levelcaps}.json, a
// move-overrides.json when the hack changes moves, and
// data/shared/<id>-species.json (game.json speciesData) when it changes
// Pokémon stats or types. What it maps:
// - Routes in the source's play order. A route whose English name matches the
//   base game's pack takes that pack's names in all five languages and its
//   type/postgame flag; anything else is English everywhere.
// - Boss fights (the source's "gym" entries) become level caps; the cap is the
//   highest level in the boss's team (league.json). A boss that exists in the
//   base game takes its names, place, badge and trainer picture from there.
//   The first contiguous run of Elite Four entries is marked as the Elite
//   Four block (location.en "Elite Four").
// - patches.json: stats and types -> species data (merged onto this app's own
//   values, era-adjusted with pokemon-history for the pack's data generation);
//   move power/type/category -> move-overrides.json.
// - patches.json "fakemon": Pokémon only the hack has (Radical Red's Sevii
//   forms, Blazing Emerald's Hoenn forms and new species, Redux's robots) ->
//   data/fakemon.json, one shared file with stable ids from 20001 on (kept by
//   pack + alias across reruns, since runs store them). A variant of a real
//   species is a forme of it (baseId); its family and catch rate follow the
//   species it descends from. Battle states (Megas, Wishiwashi's school) are
//   left out like everywhere else. No sprites: nothing hosts them openly.
// Not in the source and therefore not generated: changed evolutions and catch
// rates. Every generated pack is "unverified".
//
// Existing files are NOT overwritten: most packs were corrected since (route
// lists, level caps, species and moves checked against the games' own data - see
// docs/game-packs.md), and a rerun would silently undo that. A file that
// already exists is written to tmp/nuzlocke-app-import/<path> instead, for
// comparing; `--overwrite` replaces the pack's files (fakemon.json, whose ids
// the script itself keeps stable, is always updated).
import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { composeBossName } from "./trainer-name-parts.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const dataDir = path.join(root, "data");

const SOURCE_REPO = "Bassel-T/nuzlocke.app";
const SOURCE_COMMIT = "2b4f2ec8e0bf4d7112a210b4ac922feedb49662e";
const RAW = `https://raw.githubusercontent.com/${SOURCE_REPO}/${SOURCE_COMMIT}/src/lib/data`;

// The highest national-dex number of each generation, capped at what
// pokemon.json carries.
const GEN_MAX_ID = { 1: 151, 2: 251, 3: 386, 4: 493, 5: 649, 6: 721, 7: 809, 8: 905, 9: 1025 };

// src: the source's game id; routes/league/patch default to it.
// base: our pack the hack is built on (names, places, badges, trainers);
// trainerSet overrides the trainer-picture folder for a hack whose bosses are
// all its own.
const HACKS = [
  { id: "renegade-platinum", src: "renplat", base: "platinum", name: "Renegade Platinum", generation: 4, dataGeneration: 6, dexLimit: 493, spriteSet: "platinum", versionGroup: "platinum", sort: 30 },
  { id: "sacred-gold", src: "sacredgold", league: "sssg", patch: "sssg", base: "heartgold", name: "Sacred Gold", generation: 4, dataGeneration: 4, spriteSet: "heartgold-soulsilver", versionGroup: "heartgold-soulsilver", sort: 31 },
  { id: "storm-silver", src: "stormsilv", league: "sssg", patch: "sssg", base: "soulsilver", name: "Storm Silver", generation: 4, dataGeneration: 4, spriteSet: "heartgold-soulsilver", versionGroup: "heartgold-soulsilver", sort: 32 },
  { id: "blaze-black", src: "blaze", league: "blazevolt", patch: "blazevolt", base: "black", name: "Blaze Black", generation: 5, dataGeneration: 5, spriteSet: "black-white", versionGroup: "black-white", sort: 33 },
  { id: "volt-white", src: "volt", league: "blazevolt", patch: "blazevolt", base: "white", name: "Volt White", generation: 5, dataGeneration: 5, spriteSet: "black-white", versionGroup: "black-white", sort: 34 },
  { id: "blaze-black-2-volt-white-2-redux", src: "blazevolt2", routes: "blazevolt2_n", league: "blazevolt2_n", patch: "blazevolt2", base: "black", name: "Blaze Black 2 / Volt White 2 Redux", generation: 5, dataGeneration: 6, spriteSet: "black-white", versionGroup: "black-white", sort: 35 },
  { id: "emerald-kaizo", src: "emkaizo", base: "emerald", name: "Emerald Kaizo", generation: 3, dataGeneration: 3, spriteSet: "emerald", versionGroup: "emerald", sort: 36 },
  { id: "inclement-emerald", src: "incem", base: "emerald", name: "Inclement Emerald", generation: 3, dataGeneration: 7, spriteSet: "emerald", versionGroup: "emerald", catchEngine: "expansion", sort: 37 },
  // Drayano's 3DS hacks of Omega Ruby/Alpha Sapphire (Gen 6), not GBA ones:
  // ORAS's mechanics, balls, movesets and trainer pictures.
  { id: "rising-ruby", src: "rrss", base: "emerald", trainerSet: "omega-ruby-alpha-sapphire", name: "Rising Ruby", generation: 6, dataGeneration: 6, spriteSet: "modern", versionGroup: "omega-ruby-alpha-sapphire", sort: 38 },
  { id: "sinking-sapphire", src: "ssaph", league: "rrss", patch: "rrss", base: "emerald", trainerSet: "omega-ruby-alpha-sapphire", name: "Sinking Sapphire", generation: 6, dataGeneration: 6, spriteSet: "modern", versionGroup: "omega-ruby-alpha-sapphire", sort: 39 },
  { id: "glazed", src: "glazed", base: "emerald", name: "Glazed", generation: 3, dataGeneration: 6, spriteSet: "emerald", versionGroup: "emerald", sort: 40 },
  { id: "new-generations", src: "newgen", base: "firered", name: "New Generations", generation: 3, dataGeneration: 3, spriteSet: "emerald", versionGroup: "firered-leafgreen", sort: 41 },
  // Modern data on the Gen 3 engine: Pokémon up to Gen 8/9 with regional
  // forms, moves from the synthetic "modern" version group
  // (generate-learnsets.mjs). Unbound plays in its own region, so its places
  // and bosses stay English.
  { id: "radical-red", src: "radred", base: "firered", name: "Radical Red", generation: 3, dataGeneration: 9, spriteSet: "emerald", versionGroup: "modern", catchEngine: "cfru", sort: 42 },
  { id: "unbound", src: "unbound", base: "firered", trainerSet: "unbound", name: "Unbound", generation: 3, dataGeneration: 8, spriteSet: "emerald", versionGroup: "modern", catchEngine: "cfru", sort: 43 },
  { id: "run-and-bun", src: "emrunbun", base: "emerald", name: "Run & Bun", generation: 3, dataGeneration: 8, spriteSet: "emerald", versionGroup: "modern", catchEngine: "expansion", sort: 44 },
  // No catchEngine on purpose: checked in v1.5.1's game data (2026-11-06), its
  // handleballthrow is Emerald's own Gen 3 code, recompiled. The 15 balls it
  // adds (items 226-240: Level, Lure, Moon, Friend, Love, Heavy, Fast, Dusk,
  // Quick, Dream and its own Polka, Lime, Luster, Sun, Battle Ball) get ball
  // ids 12-26, which the multiplier switch (ids 0-9) never reaches: x1, a
  // Poke Ball in another skin. So the Gen 3 list and formula are exact.
  // nuzlocke.app's data is v1.6: since 2026-11-09 "blazing-emerald" is the
  // checked v1.5.1 and data/games/blazing-emerald-v1-6 holds these values
  // (game.json fakemonPack shares this entry's fakemon). An --overwrite run
  // would put v1.6 data into the v1.5.1 pack.
  { id: "blazing-emerald", src: "blazingem", base: "emerald", name: "Blazing Emerald", generation: 3, dataGeneration: 8, spriteSet: "emerald", versionGroup: "modern", sort: 45 },
];

// Official games nuzlocke.app covers and this app had no pack for. Same route
// and boss mapping as the hacks, without patches. A pair whose route and boss
// lists are identical in the source shares one pack (X/Y); a pair that
// differs gets one each (Sword's and Shield's gym leaders differ). `base`
// lends names, places, badges and trainer pictures where the game revisits a
// region we have (ORAS -> Emerald); everything else is named from PokeAPI's
// locations (data/shared/location-names.json, `region`). `dexLimit` is the
// game's national dex reach; `regionalForms` makes Alolan & co. catchable.
const GAME_NAMES = {
  ruby: { de: "Rubin", en: "Ruby", fr: "Rubis", es: "Rubí", it: "Rubino" },
  sapphire: { de: "Saphir", en: "Sapphire", fr: "Saphir", es: "Zafiro", it: "Zaffiro" },
  "diamond-pearl": { de: "Diamant / Perl", en: "Diamond / Pearl", fr: "Diamant / Perle", es: "Diamante / Perla", it: "Diamante / Perla" },
  "black-2-white-2": { de: "Schwarz 2 / Weiß 2", en: "Black 2 / White 2", fr: "Noire 2 / Blanche 2", es: "Negro 2 / Blanco 2", it: "Nero 2 / Bianco 2" },
  "x-y": { de: "X / Y", en: "X / Y", fr: "X / Y", es: "X / Y", it: "X / Y" },
  "omega-ruby": { de: "Omega Rubin", en: "Omega Ruby", fr: "Rubis Oméga", es: "Rubí Omega", it: "Rubino Omega" },
  "alpha-sapphire": { de: "Alpha Saphir", en: "Alpha Sapphire", fr: "Saphir Alpha", es: "Zafiro Alfa", it: "Zaffiro Alpha" },
  sun: { de: "Sonne", en: "Sun", fr: "Soleil", es: "Sol", it: "Sole" },
  moon: { de: "Mond", en: "Moon", fr: "Lune", es: "Luna", it: "Luna" },
  "ultra-sun": { de: "Ultrasonne", en: "Ultra Sun", fr: "Ultra-Soleil", es: "Ultrasol", it: "Ultrasole" },
  "ultra-moon": { de: "Ultramond", en: "Ultra Moon", fr: "Ultra-Lune", es: "Ultraluna", it: "Ultraluna" },
  sword: { de: "Schwert", en: "Sword", fr: "Épée", es: "Espada", it: "Spada" },
  shield: { de: "Schild", en: "Shield", fr: "Bouclier", es: "Escudo", it: "Scudo" },
  "brilliant-diamond-shining-pearl": {
    de: "Strahlender Diamant / Leuchtende Perle",
    en: "Brilliant Diamond / Shining Pearl",
    fr: "Diamant Étincelant / Perle Scintillante",
    es: "Diamante Brillante / Perla Reluciente",
    it: "Diamante Lucente / Perla Splendente",
  },
  "scarlet-violet": { de: "Karmesin / Purpur", en: "Scarlet / Violet", fr: "Écarlate / Violet", es: "Escarlata / Púrpura", it: "Scarlatto / Violetto" },
};
const OFFICIAL = [
  { id: "ruby", src: "ruby", league: "rs", base: "emerald", region: "hoenn", generation: 3, dexLimit: 386, spriteSet: "emerald", versionGroup: "ruby-sapphire", sort: 12 },
  { id: "sapphire", src: "saph", league: "rs", base: "emerald", region: "hoenn", generation: 3, dexLimit: 386, spriteSet: "emerald", versionGroup: "ruby-sapphire", sort: 13 },
  { id: "diamond-pearl", src: "d", league: "dp", base: "platinum", region: "sinnoh", generation: 4, dexLimit: 493, spriteSet: "platinum", versionGroup: "diamond-pearl", sort: 14 },
  { id: "black-2-white-2", src: "bl2n", league: "b2w2", base: "black", trainerSet: "black-2-white-2", region: "unova", generation: 5, dexLimit: 649, spriteSet: "black-white", versionGroup: "black-2-white-2", sort: 15 },
  { id: "x-y", src: "x", league: "xy", region: "kalos", generation: 6, dexLimit: 721, spriteSet: "modern", versionGroup: "x-y", sort: 16 },
  { id: "omega-ruby", src: "or", league: "oras", base: "emerald", trainerSet: "omega-ruby-alpha-sapphire", region: "hoenn", generation: 6, dexLimit: 721, spriteSet: "modern", versionGroup: "omega-ruby-alpha-sapphire", sort: 17 },
  { id: "alpha-sapphire", src: "as", league: "oras", base: "emerald", trainerSet: "omega-ruby-alpha-sapphire", region: "hoenn", generation: 6, dexLimit: 721, spriteSet: "modern", versionGroup: "omega-ruby-alpha-sapphire", sort: 18 },
  { id: "sun", src: "sun", league: "sm", trainerSet: "sun-moon", region: "alola", generation: 7, dexLimit: 802, regionalForms: true, spriteSet: "modern", versionGroup: "sun-moon", sort: 19 },
  { id: "moon", src: "moon", league: "sm", trainerSet: "sun-moon", region: "alola", generation: 7, dexLimit: 802, regionalForms: true, spriteSet: "modern", versionGroup: "sun-moon", sort: 20 },
  { id: "ultra-sun", src: "usun", league: "usum", trainerSet: "ultra-sun-ultra-moon", region: "alola", generation: 7, dexLimit: 807, regionalForms: true, spriteSet: "modern", versionGroup: "ultra-sun-ultra-moon", sort: 21 },
  { id: "ultra-moon", src: "umoon", league: "usum", trainerSet: "ultra-sun-ultra-moon", region: "alola", generation: 7, dexLimit: 807, regionalForms: true, spriteSet: "modern", versionGroup: "ultra-sun-ultra-moon", sort: 22 },
  { id: "sword", src: "sw", league: "swsh", trainerSet: "sword-shield", region: "galar", generation: 8, dexLimit: 898, regionalForms: true, spriteSet: "modern", versionGroup: "sword-shield", sort: 23 },
  { id: "shield", src: "sh", league: "swsh", trainerSet: "sword-shield", region: "galar", generation: 8, dexLimit: 898, regionalForms: true, spriteSet: "modern", versionGroup: "sword-shield", sort: 24 },
  { id: "brilliant-diamond-shining-pearl", src: "bd", league: "bdsp", base: "platinum", trainerSet: "brilliant-diamond-shining-pearl", region: "sinnoh", generation: 8, dexLimit: 493, spriteSet: "modern", versionGroup: "brilliant-diamond-and-shining-pearl", sort: 25 },
  { id: "scarlet-violet", src: "sc", league: "sv", trainerSet: "scarlet-violet", region: "paldea", generation: 9, dexLimit: 1025, regionalForms: true, spriteSet: "modern", versionGroup: "scarlet-violet", sort: 26 },
].map((game) => ({ ...game, kind: "official", dataGeneration: game.generation, names: GAME_NAMES[game.id] }));

const STAT_KEYS = { hp: "KP", atk: "Ang.", def: "Vert.", spa: "Sp.-A.", spd: "Sp.-V.", spe: "Init." };
const LANGS = ["de", "en", "fr", "es", "it"];

const slug = (name) =>
  name
    .toLowerCase()
    .replace(/♀/g, "-f")
    .replace(/♂/g, "-m")
    .replace(/[.'’:]/g, "")
    .replace(/é/g, "e")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
const key = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const allLangs = (text) => Object.fromEntries(LANGS.map((lang) => [lang, text]));
const readJson = async (file) => JSON.parse(await readFile(file, "utf-8"));

// The source names a few formes differently from PokeAPI.
const SLUG_ALIASES = {
  "indeedee-f": "indeedee-female",
  "indeedee-m": "indeedee-male",
  "darmanitan-galar": "darmanitan-galar-standard",
  "basculegion-f": "basculegion-female",
  "basculegion-m": "basculegion-male",
  "meowstic-f": "meowstic-female",
  "meowstic-m": "meowstic-male",
  "oinkologne-f": "oinkologne-female",
  "pikachu-rockstar": "pikachu-rock-star",
  typenull: "type-null",
  mrmime: "mr-mime",
  // Typos in the source.
  "mewoth-alola": "meowth-alola",
  magnemtic: "magnemite",
  pelliper: "pelipper",
};

// Source slug -> this app's id: a species, or a forme (Alolan Vulpix is
// PokeAPI's "vulpix-alola", id 10103, and so is ours). A purely cosmetic forme
// pokemon.json leaves out (Pikachu in a costume, Low Key Toxtricity) counts as
// its species - but never a battle state (Mega, Gigantamax, Primal, Totem),
// whose stats would overwrite the species'. A forme only the hack has (Radical
// Red's "-sevii", Blazing Emerald's "-hoenn") resolves to nothing - it is not
// in this app's data. `exact` tells a direct hit from a cosmetic fallback.
const BATTLE_STATE = /-(mega|mega-x|mega-y|gmax|primal|totem|eternamax|school)$|-totem-/;

const FAKEMON_FILE = path.join(dataDir, "fakemon.json");
const FAKEMON_FIRST_ID = 20001;
// Forme labels of the hacks' own regions, like PokeAPI's "Alola-Form".
const REGION_LABELS = {
  sevii: { de: "Sevii-Form", en: "Seviian Form", fr: "Forme de Sevii", es: "Forma de Sevii", it: "Forma di Sevii" },
  hoenn: { de: "Hoenn-Form", en: "Hoennian Form", fr: "Forme de Hoenn", es: "Forma de Hoenn", it: "Forma di Hoenn" },
};
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// How the source spells a place where PokeAPI spells it otherwise: typos,
// Paldea's shortened areas ("South Province (A1)" = "... (Area One)"), a
// leading "The", and one mountain split in two where PokeAPI has it once.
const PLACE_ALIASES = {
  "dalizapa passagea": "Dalizapa Passage",
  "tagree thicket": "Tagtree Thicket",
  "glaseado mountain south": "Glaseado Mountain",
  "glaseado mountain north": "Glaseado Mountain",
  "thrify megamart": "Thrifty Megamart",
  "digletts tunnel": "Diglett’s Tunnel",
  "berry fields": "Alola Berry Fields",
  "tower of mystery": "Tower of Mastery",
  "santlune": "Santalune City",
  "aquacode town": "Aquacorde Town",
  "turfield": "Turffield",
  "weat province a1": "West Province (Area One)",
};
const AREA_WORDS = ["One", "Two", "Three", "Four", "Five", "Six"];
function placeKey(name) {
  // A gym is named after its town, which is what the older packs show there.
  const town = name.replace(/\s+Gym$/i, "");
  const alias = PLACE_ALIASES[key(town)];
  if (alias) return alias;
  if (town !== name) return placeKey(town);
  return name.replace(/^The\s+/i, "").replace(/\(A([1-6])\)/, (_, n) => `(Area ${AREA_WORDS[n - 1]})`);
}

// One hack's fakemon as pokemon.json-shaped entries (see the header).
function buildFakemon(hack, source, { resolve, species, catchRates, idOf }) {
  const statsOf = (base) => {
    const stats = {};
    for (const [k, v] of Object.entries(STAT_KEYS)) stats[v] = Number(base[k]);
    stats.Summe = Object.values(STAT_KEYS).reduce((sum, k) => sum + stats[k], 0);
    return stats;
  };
  const entries = Object.values(source)
    .filter((f) => !BATTLE_STATE.test(f.alias))
    .map((f) => {
      const cut = f.alias.lastIndexOf("-");
      const base = cut > 0 ? species.get(f.alias.slice(0, cut)) : undefined;
      const suffix = cut > 0 ? f.alias.slice(cut + 1) : "";
      const label = /^[A-Z][a-z]+-[a-z]/.test(f.label) ? f.label.split("-").map(capitalize).join(" ") : f.label;
      return { f, base, suffix, label, id: idOf(hack.id, f.alias) };
    });
  const byAlias = new Map(entries.map((e) => [e.f.alias, e]));
  // The real species a fakemon descends from: its base, else its evolution
  // line's root (the source misspells a few, e.g. "venonant").
  const ancestor = (e) => e.base ?? resolve(e.f.evoline)?.pokemon;
  return entries.map((e) => {
    const { f, base, suffix, label, id } = e;
    const from = ancestor(e) ?? (byAlias.get(f.evoline) !== e ? ancestor(byAlias.get(f.evoline) ?? e) : undefined);
    const familyRoot = from ? undefined : byAlias.get(f.evoline);
    const evolvesTo = (f.evos ?? [])
      .map((alias) => byAlias.get(alias)?.id ?? resolve(alias)?.pokemon?.id)
      .filter((target) => target !== undefined);
    return {
      id,
      pack: hack.id,
      alias: f.alias,
      names: base ? base.names : allLangs(label),
      types: f.types,
      family_id: from?.family_id ?? familyRoot?.id ?? id,
      stats: statsOf(f.baseStats),
      legendary: from?.legendary ?? false,
      catchRate: (from && catchRates.get(from.baseId ?? from.id)) ?? 45,
      ...(base
        ? {
            baseId: base.id,
            formNames: REGION_LABELS[suffix] ?? allLangs(label === base.names.en ? capitalize(suffix) : label),
            ...(REGION_LABELS[suffix] ? { regional: true } : {}),
          }
        : {}),
      ...(evolvesTo.length ? { evolvesTo } : {}),
    };
  });
}

async function slugResolver(pokemon) {
  const res = await fetch("https://pokeapi.co/api/v2/pokemon?limit=2000");
  if (!res.ok) throw new Error(`PokeAPI pokemon list: HTTP ${res.status}`);
  const pokeApiIds = new Map((await res.json()).results.map((r) => [r.name, Number(r.url.split("/").at(-2))]));
  const ours = new Map(pokemon.map((p) => [p.id, p]));
  const species = new Map(pokemon.filter((p) => p.baseId === undefined).map((p) => [slug(p.names.en), p]));
  // The source often drops a name's hyphens ("jangmoo", "tapukoko", "hooh"),
  // so a slug that misses is compared once more without any.
  const compact = (text) => text.replace(/-/g, "");
  const speciesCompact = new Map([...species].map(([s, p]) => [compact(s), p]));
  const pokeApiCompact = new Map([...pokeApiIds.keys()].map((name) => [compact(name), name]));
  return (name) => {
    let s = SLUG_ALIASES[slug(name)] ?? slug(name);
    if (species.has(s)) return { pokemon: species.get(s), exact: true };
    if (!pokeApiIds.has(s)) {
      if (speciesCompact.has(compact(s))) return { pokemon: speciesCompact.get(compact(s)), exact: true };
      s = pokeApiCompact.get(compact(s)) ?? s;
    }
    const id = pokeApiIds.get(s);
    if (id === undefined) return undefined;
    if (ours.has(id)) return { pokemon: ours.get(id), exact: true };
    if (BATTLE_STATE.test(s)) return undefined;
    // A cosmetic forme of PokeAPI's: the longest species slug it starts with.
    for (let cut = s.lastIndexOf("-"); cut > 0; cut = s.lastIndexOf("-", cut - 1)) {
      if (species.has(s.slice(0, cut))) return { pokemon: species.get(s.slice(0, cut)), exact: false };
    }
    return undefined;
  };
}

async function fetchJson(name) {
  const res = await fetch(`${RAW}/${name}.json`);
  if (!res.ok) throw new Error(`${name}.json: HTTP ${res.status}`);
  return res.json();
}

// Inclement Emerald scales trainers to the player ("-3", "+0"): a relative
// level is no fixed cap, so such a fight gets none (null).
function highestLevel(boss) {
  const levels = (boss?.pokemon ?? [])
    .map((p) => String(p.level).trim())
    .filter((level) => /^\d+$/.test(level))
    .map((level) => parseInt(level, 10));
  return levels.length ? Math.min(100, Math.max(...levels)) : null;
}

const OVERWRITE = process.argv.includes("--overwrite");
const COMPARE_DIR = path.join(root, "tmp", "nuzlocke-app-import");
const kept = [];

// Writes a pack file, or - when it exists and --overwrite is not given -
// leaves it alone and puts the generated version under COMPARE_DIR.
async function writePackFile(file, content) {
  let current = null;
  try {
    current = await readFile(file, "utf-8");
  } catch {
    // missing - write it
  }
  if (current === null || OVERWRITE) return writeFile(file, content);
  if (current === content) return;
  const copy = path.join(COMPARE_DIR, path.relative(dataDir, file));
  await mkdir(path.dirname(copy), { recursive: true });
  await writeFile(copy, content);
  kept.push(path.relative(root, file));
}

async function main() {
  // `node scripts/import-nuzlocke-app.mjs` = every hack and official game;
  // a pack id = just that one; `hacks` / `official` = one of the two lists.
  const only = process.argv.slice(2).find((arg) => !arg.startsWith("--"));
  const all = [...HACKS.map((h) => ({ ...h, kind: "romhack" })), ...OFFICIAL];
  const hacks =
    only === "hacks" ? all.filter((g) => g.kind === "romhack")
    : only === "official" ? all.filter((g) => g.kind === "official")
    : only ? all.filter((g) => g.id === only)
    : all;
  if (hacks.length === 0) throw new Error(`unknown pack "${only}"`);
  const locationNames = (await readJson(path.join(dataDir, "shared", "location-names.json"))).regions;
  // Bosses no base pack names: their people's names from PokéWiki
  // (generate-trainer-names.mjs), put together per trainer-name-parts.mjs.
  const trainerNames = (await readJson(path.join(dataDir, "shared", "trainer-names.json"))).names;
  // Badges no base pack has (generate-badge-names.mjs), by region and leader.
  const badgeNames = (await readJson(path.join(dataDir, "shared", "badge-names.json"))).regions;

  const [sourceRoutes, sourceLeague, sourcePatches] = await Promise.all(["routes", "league", "patches"].map(fetchJson));
  const pokemon = await readJson(path.join(dataDir, "pokemon.json"));
  const catchRates = new Map((await readJson(path.join(dataDir, "catchrates.json"))).map((c) => [c.id, c.catch_rate]));
  const history = await readJson(path.join(dataDir, "pokemon-history.json"));
  const moves = await readJson(path.join(dataDir, "moves.json"));
  const resolve = await slugResolver(pokemon);
  const speciesBySlug = new Map(pokemon.filter((p) => p.baseId === undefined).map((p) => [slug(p.names.en), p]));
  // Fakemon ids are permanent: an alias keeps the id it got first.
  let fakemon = [];
  try {
    fakemon = (await readJson(FAKEMON_FILE)).fakemon;
  } catch {
    // First run.
  }
  const fakemonIds = new Map(fakemon.map((f) => [`${f.pack}/${f.alias}`, f.id]));
  let nextFakemonId = Math.max(FAKEMON_FIRST_ID - 1, ...fakemon.map((f) => f.id)) + 1;
  const idOf = (pack, alias) => {
    const k = `${pack}/${alias}`;
    if (!fakemonIds.has(k)) fakemonIds.set(k, nextFakemonId++);
    return fakemonIds.get(k);
  };
  const maxDex = Math.max(...pokemon.filter((p) => p.baseId === undefined).map((p) => p.id));

  for (const hack of hacks) {
    const base = hack.base ? path.join(dataDir, "games", hack.base) : null;
    const baseGame = base ? await readJson(path.join(base, "game.json")) : null;
    const baseRoutes = base ? await readJson(path.join(base, "routes.json")) : [];
    const baseCaps = base ? await readJson(path.join(base, "levelcaps.json")) : [];
    const routeByName = new Map(baseRoutes.map((r) => [key(r.names.en), r]));
    // A place no pack of ours has: its PokeAPI name in every language it has.
    const places = new Map(Object.entries(locationNames[hack.region] ?? {}).map(([en, names]) => [key(en), names]));
    // Towns are "Cyllage City" in one source and "Cyllage" in the other.
    const placeNames = (name) => {
      const base = placeKey(name);
      const bare = base.replace(/\s+(City|Town)$/i, "");
      for (const candidate of [base, bare, `${bare} City`, `${bare} Town`]) {
        const found = places.get(key(candidate));
        // A language PokeAPI lacks shows the English name, as it would anyway.
        if (found) return Object.fromEntries(LANGS.map((lang) => [lang, found[lang] ?? found.en]));
      }
      return allLangs(name);
    };
    const capByName = new Map();
    for (const cap of baseCaps) if (!capByName.has(key(cap.names.en))) capByName.set(key(cap.names.en), cap);
    // The Elite Four block's place, as every existing pack writes it.
    const e4Base = baseCaps.find((cap) => cap.location.en === "Elite Four")?.location ?? {
      de: "Top 4", en: "Elite Four", fr: "Conseil 4", es: "Alto Mando", it: "Superquattro",
    };

    // ROM hacks exist in English only, so their places, bosses and badges keep
    // the English names the player reads in the game, in every language.
    const shown = (names) => (names && hack.kind === "romhack" ? allLangs(names.en) : names);

    const entries = sourceRoutes[hack.routes ?? hack.src];
    const league = sourceLeague[hack.league ?? hack.src] ?? {};
    if (!entries?.length) throw new Error(`${hack.id}: no routes under "${hack.routes ?? hack.src}"`);

    // Routes ------------------------------------------------------------------
    const routes = [];
    for (const entry of entries.filter((e) => e.type === "route")) {
      const match = routeByName.get(key(entry.name));
      const route = {
        id: routes.length + 1,
        names: shown(match ? match.names : placeNames(entry.name)),
        type: match?.type ?? (/^(starter|gift|fossil)/i.test(entry.name) ? "static" : "route"),
      };
      if (match?.postgame) route.postgame = true;
      routes.push(route);
    }

    // Boss fights ---------------------------------------------------------------
    const gyms = entries.filter((e) => e.type === "gym");
    const firstE4 = gyms.findIndex((g) => g.group === "elite-four");
    let e4End = firstE4;
    while (e4End >= 0 && e4End < gyms.length && gyms[e4End].group === "elite-four") e4End++;
    const levelcaps = gyms.map((gym, i) => {
      const match = capByName.get(key(gym.boss ?? ""));
      const inE4 = firstE4 >= 0 && i >= firstE4 && i < e4End;
      const cap = {
        id: i + 1,
        // The official characters' names (trainer-names.json) only for the
        // official games: a hack's own "Percy" is not Black/White's.
        names: shown(
          match
            ? match.names
            : ((hack.kind === "official" ? composeBossName(gym.boss || gym.name, trainerNames) : null) ??
                allLangs(gym.boss || gym.name)),
        ),
        // A base-game place is only borrowed for a gym leader, and never the
        // base game's "Elite Four" outside the block (Wallace leads a gym in
        // Ruby/Sapphire but is Emerald's Champion).
        location: shown(
          inE4
            ? e4Base
            : match && gym.group === "gym-leader" && match.location.en !== "Elite Four"
              ? match.location
              : placeNames(gym.name),
        ),
        badge: shown(
          gym.group === "gym-leader" && !inE4
            ? (match?.badge ?? badgeNames[hack.region]?.[(gym.boss ?? "").trim()] ?? null)
            : null,
        ),
        max_level: highestLevel(league[gym.value]),
      };
      // The trainer picture is named after the base pack's German name
      // (TrainerSprite: sprite ?? names.de), which a hack no longer shows.
      const sprite = match ? (match.sprite ?? match.names.de) : null;
      if (sprite && sprite !== cap.names.de) cap.sprite = sprite;
      return cap;
    });

    // Species and moves from the hack's patches ---------------------------------
    // (none for an official game - its data is this app's own)
    const patch = hack.kind === "romhack" ? (sourcePatches[hack.patch ?? hack.src] ?? {}) : {};
    const species = [];
    // Direct hits first, so a cosmetic fallback (meowstic-female -> Meowstic)
    // never replaces the species' own entry; one entry per id.
    const patched = Object.entries(patch.pokemon ?? {})
      .map(([name, change]) => ({ change, hit: resolve(change.name ?? name) }))
      .filter(({ change, hit }) => hit && (change.stats || change.types))
      .sort((a, b) => Number(b.hit.exact) - Number(a.hit.exact));
    const patchedIds = new Set();
    for (const { change, hit } of patched) {
      const own = hit.pokemon;
      if (patchedIds.has(own.id)) continue;
      patchedIds.add(own.id);
      let types = own.types;
      for (const h of history
        .filter((e) => e.id === own.id && e.types && hack.dataGeneration <= e.maxGeneration)
        .sort((a, b) => b.maxGeneration - a.maxGeneration)) {
        types = h.types;
      }
      const stats = { ...own.stats };
      delete stats.Spezial;
      for (const [k, v] of Object.entries(change.stats ?? {})) if (STAT_KEYS[k]) stats[STAT_KEYS[k]] = Number(v);
      stats.Summe = Object.values(STAT_KEYS).reduce((sum, k) => sum + stats[k], 0);
      species.push({
        id: own.id,
        name: own.names.en,
        types: change.types?.length ? change.types : types,
        stats,
        catchRate: catchRates.get(own.id) ?? 45,
        weight: own.weight,
      });
    }
    const moveOverrides = {};
    for (const [name, change] of Object.entries(patch.move ?? {})) {
      if (!moves[name]) continue;
      const out = {};
      if (change.type) out.type = change.type;
      if (change.power !== undefined && change.power !== "" && Number.isFinite(Number(change.power))) out.power = Number(change.power);
      if (["physical", "special", "status"].includes(change.category)) out.damageClass = change.category;
      if (Object.keys(out).length) moveOverrides[name] = out;
    }

    // The hack's own Pokémon.
    const own = buildFakemon(hack, patch.fakemon ?? {}, { resolve, species: speciesBySlug, catchRates, idOf });
    fakemon = [...fakemon.filter((f) => f.pack !== hack.id), ...own];
    const ownByAlias = new Map(own.map((f) => [f.alias, f]));

    // Encounters: whether regional forms are caught here, and what is unknown.
    const encounterSlugs = new Set(entries.flatMap((e) => e.encounters ?? []));
    const encountered = [...encounterSlugs].map((name) => [name, ownByAlias.get(slug(name)) ?? resolve(name)?.pokemon]);
    const regionalForms = encountered.some(([, p]) => p?.regional);
    const unknown = encountered.filter(([, p]) => !p).map(([name]) => name);

    // game.json -------------------------------------------------------------------
    const game = {
      id: hack.id,
      sort: hack.sort,
      kind: hack.kind,
      generation: hack.generation,
      ...(hack.dataGeneration !== hack.generation ? { dataGeneration: hack.dataGeneration } : {}),
      dexLimit: Math.min(hack.dexLimit ?? GEN_MAX_ID[hack.dataGeneration], maxDex),
      spriteSet: hack.spriteSet,
      versionGroup: hack.versionGroup,
      ...(hack.catchEngine ? { catchEngine: hack.catchEngine } : {}),
      trainerSet: hack.trainerSet ?? baseGame?.trainerSet ?? baseGame?.id ?? hack.id,
      ...(species.length ? { speciesData: hack.id } : {}),
      ...(regionalForms || hack.regionalForms ? { regionalForms: true } : {}),
      names: hack.names ?? allLangs(hack.name),
      source: `${SOURCE_REPO}@${SOURCE_COMMIT.slice(0, 7)} (${hack.src})`,
    };

    const dir = path.join(dataDir, "games", hack.id);
    await mkdir(dir, { recursive: true });
    const json = (value) => JSON.stringify(value, null, 2) + "\n";
    await writePackFile(path.join(dir, "game.json"), json(game));
    await writePackFile(path.join(dir, "routes.json"), json(routes));
    await writePackFile(path.join(dir, "levelcaps.json"), json(levelcaps));
    const movesFile = path.join(dir, "move-overrides.json");
    if (Object.keys(moveOverrides).length) await writePackFile(movesFile, json(moveOverrides));
    else if (OVERWRITE) await rm(movesFile, { force: true });
    if (species.length) {
      await writePackFile(
        path.join(dataDir, "shared", `${hack.id}-species.json`),
        json({ source: `${SOURCE_REPO}@${SOURCE_COMMIT} patches.json (${hack.patch ?? hack.src})`, sourceVersion: SOURCE_COMMIT.slice(0, 7), generatedAt: new Date().toISOString(), species }),
      );
    }
    const named = routes.filter((r) => r.names.de !== r.names.en || routeByName.has(key(r.names.en)) || places.has(key(r.names.en))).length;
    const namedBosses = levelcaps.filter((c) => c.names.de !== c.names.en).length;
    console.log(
      `${hack.id}: ${routes.length} routes (${named} localized), ${levelcaps.length} bosses (${namedBosses} localized), ` +
        `${species.length} species changed, ${Object.keys(moveOverrides).length} moves changed` +
        (regionalForms ? ", regional forms" : "") +
        (own.length ? `, ${own.length} own Pokémon` : "") +
        (unknown.length ? `\n  ${unknown.length} of ${encounterSlugs.size} encounters unknown: ${unknown.join(" ")}` : ""),
    );
  }

  fakemon.sort((a, b) => a.id - b.id);
  await writeFile(
    FAKEMON_FILE,
    JSON.stringify(
      {
        "//": "Pokémon only a ROM hack has, per pack (`pack`). Generated by scripts/import-nuzlocke-app.mjs from nuzlocke.app's patches.json, or read from a hack's own game data (Pokémon Odyssey); the importer replaces only its own packs' entries. Ids are permanent (runs store them). Read by data.ts (getFakemon).",
        source: `${SOURCE_REPO}@${SOURCE_COMMIT}`,
        fakemon,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(`fakemon.json: ${fakemon.length} Pokémon`);
  if (kept.length) {
    console.log(
      `\n${kept.length} existing files kept (pass --overwrite to replace them); the generated versions are in ` +
        `${path.relative(root, COMPARE_DIR)}/:\n  ${kept.join("\n  ")}`,
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
