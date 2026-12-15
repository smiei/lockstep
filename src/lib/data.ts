import fs from "node:fs";
import path from "node:path";
import { cache } from "react";
import type { EffectivenessTable } from "@/lib/effectiveness";
import type { Lang } from "@/lib/i18n/dictionary";
import {
  pokemonForGeneration,
  pokemonListForGeneration,
  type PokemonHistoryEntry,
} from "@/lib/pokemonHistory";
import type { LocalizedNames } from "@/lib/i18n/localize";
import type { GameSummary } from "@/lib/types";
import type { PackContext, PackKind } from "@/lib/gamePack";
import type { EncounterTable, TrainerTable } from "@/lib/battleData";
import type { OakPlan, OakTitles } from "@/lib/oakChallenge";
import { isCustomPackId } from "@/lib/gamePack";
import { customGameDir, listCustomGameIds } from "@/lib/customGames";
import { IS_PUBLIC_INSTANCE } from "@/lib/instance";
import {
  historicalMoveNames,
  type Learnset,
  type MoveInfo,
  type MovePastValue,
  type MoveNameHistoryEntry,
  type Moveset,
  type MovesTable,
  type MoveTypeHistoryEntry,
  type TmCompatTable,
} from "@/lib/learnset";

// Static reference data lives in /data as JSON, not in the DB (see project spec).
// Read fresh from disk on every call (no in-memory caching) so the bind-mounted
// files in Docker can be edited without rebuilding or restarting the container.
//
// Layout: game-independent data (pokemon, evolutions, effectiveness,
// catchrates) sits in /data directly; everything tied to one playthrough's
// world (routes, levelcaps, evolution-overrides) lives in a game pack under
// /data/games/<gameId>/ next to its game.json metadata. Which pack a run
// uses is Run.gameId.
const DATA_DIR = path.join(process.cwd(), "data");
const GAMES_DIR = path.join(DATA_DIR, "games");

import { DEFAULT_GAME_ID } from "@/lib/types";
import { isGameIdShaped } from "@/lib/textLimits";
export { DEFAULT_GAME_ID };

export type GameInfo = {
  id: string;
  // Display order in the game picker.
  sort: number;
  // Official game, ROM hack or fan game - groups the New Run page's grid.
  // Missing = "official". Imported packs (id "custom-...") form a group of
  // their own whatever they say here.
  kind?: PackKind;
  generation: number;
  // Highest national-dex id obtainable in this game - filters the pick
  // lists, evolution targets, and per-run rankings.
  dexLimit: number;
  // Sprite folder under public/pokemon-sprites/ (see scripts/download-sprites.mjs).
  spriteSet: string;
  // PokeAPI version group for level-up learnsets (data/learnsets/<vg>.json).
  versionGroup: string;
  // Optional folder under public/trainers/ for game-specific trainer avatars,
  // so a generic name like "Rivale" can differ per game (Emerald's rival isn't
  // Platinum's). Missing files fall back to the flat public/trainers/ root, so
  // trainers shared across games (e.g. Brock) need only one file there. Games
  // with identical trainers (HeartGold/SoulSilver) point at the same set.
  // Defaults to the game id when absent.
  trainerSet?: string;
  // A ROM hack whose engine brings its own capture code and the modern balls:
  // "cfru" (Complete FireRed Upgrade - Radical Red, Unbound) or "expansion"
  // (pokeemerald-expansion as of 2023 - Run & Bun). Picks the ball list and
  // formula in src/lib/catchrate.ts instead of `generation`. Missing = the
  // generation's own.
  catchEngine?: "cfru" | "expansion";
  // Balls of the engine's list that this game lacks, from its own game data
  // (Unbound has no Sport Ball). Ball ids as in src/lib/catchrate.ts.
  missingBalls?: string[];
  // Two versions of one hack as two packs (Blazing Emerald v1.5.1 / v1.6):
  // whose data/fakemon.json entries this pack offers. Missing = its own id.
  fakemonPack?: string;
  names: LocalizedNames;
  // Selects the type chart plus the pokemon-history/catchrate-history/
  // move-name-history era-correction tables, independently of `generation`
  // (which keeps selecting the catch formula and ball list). Missing = same
  // as `generation`, i.e. every pack before Infinite Fusion is unaffected.
  // Exists because Infinite Fusion's battle mechanics are Gen 5 but its
  // Pokemon/type roster is newer (it includes Fairy) - see gameData.ts, which
  // is what every page should call instead of using `generation` directly for
  // these five functions.
  dataGeneration?: number;
  // When true, this pack's species list is the explicit allowlist in
  // data/games/<id>/species.json instead of "every id <= dexLimit". Exists
  // for Infinite Fusion, whose ~572 species are scattered up to national dex
  // #800, not a contiguous prefix - see getSpeciesList() and gameData.ts.
  // ROM hacks that keep only part of the dex (Blazing Emerald, Blazed Glazed)
  // use it too, with the species their own game data has.
  species?: boolean;
  // Forces every Pokemon name this pack shows to this ONE language,
  // regardless of the UI language - for a pack whose source game was never
  // translated (Infinite Fusion is English-only). Missing = normal
  // per-language localizeName() behaviour. Only affects Pokemon names (routes
  // and level caps for such a pack are simply authored with the same string
  // in every language key, no runtime override needed there).
  nameLang?: Lang;
  // A ROM hack translated from English (the German Modern Emerald): its
  // places, bosses and badges carry the translation's names under this
  // language's key, every other key keeps the English ones (ROM hacks are
  // English everywhere else). The New Run page also picks a family's version
  // in the page's language by it (src/lib/gameFamilies.ts).
  textLanguage?: Lang;
  // Versions of one game - a translation, a difficulty, a mode, another hack
  // version - are separate packs (own ids, own runs) that the New Run page
  // shows as one card with a version list (src/lib/gameFamilies.ts). `family`
  // is the shared key, `variant` this pack's label in that list,
  // `variantOrder` its place there (low first, the plain English version at
  // 0), `familyNames` the card's name when the first version's own name
  // carries its version ("Blazing Emerald v1.5.1").
  family?: string;
  familyNames?: LocalizedNames;
  variant?: LocalizedNames;
  variantOrder?: number;
  // This pack's source game ships its OWN species table - types, base stats,
  // catch rates and weights that differ from this app's shared pokemon.json.
  // The value names data/shared/<value>-species.json (generated by
  // scripts/generate-infinite-fusion-species.mjs); entries there win over the
  // shared data for this pack only, species it doesn't list keep it. Missing
  // = every pack before Infinite Fusion, i.e. shared data as before.
  speciesData?: string;
  // The game has regional forms you can catch (Alolan Vulpix on a route), so
  // the encounter pickers and the Pokédex list them beside the species
  // (gameData.ts). Set by scripts/import-nuzlocke-app.mjs for hacks whose
  // encounters contain them. Missing = forms are only a state to switch into.
  regionalForms?: boolean;
  // The alternate formes the game really has (pokemon.json ids, 10001+).
  // Missing = every forme of the species the pack has, as before. A hack
  // without regional forms (Modern Emerald: only Deoxys' formes) lists them
  // here, so the pickers, the Pokédex and the evolution tree offer no Alolan
  // Raichu. A pack's own fakemon variants are not affected.
  forms?: number[];
  // Gates the whole fusion feature (the Team tab's fuse/unfuse/swap UI,
  // fusion-aware rendering) and carries the fan-art CDN's URL template, so a
  // takedown (see CLAUDE.md - the canonical sprite source has already been
  // disabled once) is a live /data edit, not a rebuild. Sprite URLs are
  // `${spriteBase}/${customPath}/<ifId>.png` (single) or
  // `.../<headIfId>.<bodyIfId>.png` (fusion), same for generatedPath as the
  // algorithmic fallback. Missing = this pack has no fusion feature at all.
  fusion?: { spriteBase: string; customPath: string; generatedPath: string };
};

// "route" = normal wild encounter; "static" = fixed encounter (NPC gift,
// purchase, fossil, Snorlax, legendaries). Statics are exempt from the
// Species Clause and need no manual flag in the UI.
export type RouteType = "route" | "static";

export type Region = "kanto";

export type Route = {
  id: number;
  // Localized display names (de/en curated, rest generated - see
  // scripts/generate-names.mjs and localizeName()).
  names: LocalizedNames;
  type: RouteType;
  // Only reachable after the Elite Four (Sevii Islands 4-7, Cerulean Cave).
  // The Encounter tab collapses these behind a "post-game" toggle by default.
  postgame?: boolean;
  // HeartGold/SoulSilver: the place lies in Kanto, the second region after
  // Victory Road. The run's includeKanto rule decides whether it counts like
  // the main game or like post-game (src/lib/regions.ts).
  region?: Region;
  // A static location offered as a house rule (Pokémon Odyssey's F.O.E.s and
  // sea bosses): only part of a run whose optionalStatics rule is on.
  optional?: boolean;
  // Set only by getRoutesForRun for a user-added route (negative id). Pack
  // JSONs never carry it, so `custom` absent === "comes from the game pack".
  custom?: boolean;
  // A free-team slot: it exists to hold a team member, not because the run
  // visits it. Still part of the merged list so the Team tab and the Memorial
  // can resolve its name, but filtered out of the Encounter tab and out of the
  // encounter progress bar.
  hidden?: boolean;
};

export type PokemonStats = {
  KP: number;
  "Ang.": number;
  "Vert.": number;
  "Sp.-A.": number;
  "Sp.-V.": number;
  "Init.": number;
  Summe: number;
  // Gen 1 ONLY. That generation had a single Special stat governing both
  // special attack and special defence; the split came in Gen 2. Set by
  // pokemonForGeneration for a Gen-1 game, absent everywhere else - its
  // presence is what tells the UI to render five stat rows instead of six.
  Spezial?: number;
};

export type Pokemon = {
  id: number;
  names: LocalizedNames;
  types: string[];
  family_id: number;
  stats: PokemonStats;
  // Legendary OR mythical (PokeAPI's is_legendary/is_mythical combined into
  // one flag - the Pokédex tab's filter doesn't distinguish the two).
  legendary: boolean;
  // Kilograms, backfilled by scripts/generate-weights.mjs. Optional because
  // it's displayed verbatim: a live-edited pokemon.json missing the field
  // should drop the row, not render "undefined kg".
  weight?: number;
  // Set ONLY on alternate-forme entries (Deoxys Attack, Wash Rotom, ...):
  // the species this is a forme of. Their ids start at 10001, so
  // getPokemonList(dexLimit) keeps them out of the Pokédex and the encounter
  // pickers automatically. See scripts/generate-forms.mjs.
  baseId?: number;
  // Localized forme label ("Angriffsform"). Present on formes AND on the base
  // entry of any species that has them, so a picker can offer the way back.
  formNames?: LocalizedNames;
  // Formes from Gen 6 on only: the generation that introduced them. A pack
  // offers such a forme only when its data generation is at least this, so
  // FireRed never shows an Alolan Vulpix (getPokemonForms).
  since?: number;
  // An Alolan/Galarian/Hisuian/Paldean form: in a pack with
  // GameInfo.regionalForms it is a catchable entry of its own.
  regional?: boolean;
};

// What a boss fight is to the rule "level caps only for gyms and the League"
// (src/lib/levelCapRule.ts).
export type CapKind = "gym" | "league" | "other";

export type LevelCap = {
  id: number;
  names: LocalizedNames;
  location: LocalizedNames;
  badge: LocalizedNames | null;
  // null for fights without a level cap (rival / Team Rocket boss battles).
  max_level: number | null;
  // Optional sprite-file override (German slug) when it differs from the
  // canonical German name, e.g. the rival reuses the champion's sprite.
  sprite?: string;
  // A Kanto fight in HeartGold/SoulSilver (Lt. Surge to Red), left out of
  // the Journey progress bar when the run excludes Kanto.
  region?: Region;
  // Only where it cannot be read off the entry (capKind): a gym without a
  // badge, Alola's kahunas and totems, a champion outside the Elite Four block.
  kind?: CapKind;
};

// Parsed once per request, not once per call. The files are still re-read on
// the NEXT request, so the bind-mounted /data stays live-editable exactly as
// before - this only stops a single page render from parsing the same file
// over and over. That mattered: getPokemonById() goes through the full list,
// and pages call it (and getEvolutionById) once per encounter, so rendering
// the Team tab re-parsed pokemon.json (214 KB) and evolutions.json hundreds
// of times and took seconds.
//
// Safe to share the parsed objects because every consumer treats them as
// read-only (map/filter/find); nothing mutates them in place.
const parseFileCached = cache((absolutePath: string): unknown =>
  JSON.parse(fs.readFileSync(absolutePath, "utf-8")),
);

function readJson<T>(filename: string): T {
  return parseFileCached(path.join(DATA_DIR, filename)) as T;
}

// Reads a file from a game pack, falling back to the default pack when the
// requested one doesn't have it - a run whose pack was removed from a
// live-edited /data keeps working instead of crashing every page.
// A pack's folder: data/games/<id>/ for a built-in pack, the custom-games
// folder next to the database for one imported in the app (customGames.ts).
// A game id that is not a folder name (an old or hand-edited backup could
// carry a path) never reaches the file system: it reads as the default pack
function gameDir(gameId: string): string {
  if (!isGameIdShaped(gameId)) return path.join(GAMES_DIR, DEFAULT_GAME_ID);
  return (isCustomPackId(gameId) && customGameDir(gameId)) || path.join(GAMES_DIR, gameId);
}

function readGameJson<T>(gameId: string, filename: string): T {
  const primary = path.join(gameDir(gameId), filename);
  if (fs.existsSync(primary)) {
    return parseFileCached(primary) as T;
  }
  if (gameId !== DEFAULT_GAME_ID) {
    console.warn(`[data] missing ${filename} for game ${JSON.stringify(gameId)} - falling back to ${DEFAULT_GAME_ID}`);
    return readGameJson<T>(DEFAULT_GAME_ID, filename);
  }
  throw new Error(`Missing game data file: ${primary}`);
}

export function getGames(): GameInfo[] {
  const builtIn = fs
    .readdirSync(GAMES_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(GAMES_DIR, entry.name));
  const custom = listCustomGameIds().map((id) => gameDir(id));
  return [...builtIn, ...custom]
    .flatMap((dir) => {
      try {
        return [JSON.parse(fs.readFileSync(path.join(dir, "game.json"), "utf-8")) as GameInfo];
      } catch {
        // A broken custom pack must not take the game list down with it.
        return [];
      }
    })
    .sort((a, b) => a.sort - b.sort);
}

// A ROM hack's own move changes (data/games/<id>/move-overrides.json:
// { "<move slug>": { type?, power?, accuracy?, pp?, damageClass? } }), applied
// on top of the shared move table by gameData.ts getMovesForGame. Missing
// file = none. accuracy null = never misses.
export type MoveOverride = {
  type?: string;
  power?: number;
  accuracy?: number | null;
  pp?: number;
  damageClass?: "physical" | "special" | "status";
};

export function getMoveOverrides(gameId: string): Record<string, MoveOverride> | null {
  const file = path.join(gameDir(gameId), "move-overrides.json");
  return fs.existsSync(file) ? (parseFileCached(file) as Record<string, MoveOverride>) : null;
}

// A ROM hack's own level-up movesets and TM/HM/tutor compatibility, from
// its own game data (data/games/<id>/movesets.json, same shape as data/movesets/<vg>.json,
// and tm-compat.json, same shape as data/tm-compat/<vg>.json). Hacks reuse
// move slots and rewrite learnsets, so the base game's version-group tables
// would show moves the hack does not teach. Missing file = null (the version
// group's table applies); gameData.ts picks between the two.
export function getPackMoveset(gameId: string): Moveset | null {
  const file = path.join(gameDir(gameId), "movesets.json");
  return fs.existsSync(file) ? (parseFileCached(file) as Moveset) : null;
}

// Moves only a ROM hack has (New Generations' Ultra-punch, Unbound's Leech
// Fang, ...): data/games/<id>/custom-moves.json, same shape as a moves.json
// entry, English names only, values from the game's own data. getMovesForGame adds
// them to the shared table, so the pack's movesets.json/tm-compat.json can
// name them. `flavor` is the game's English description, `{ en }` on disk.
// Showdown's spelling of the alternate formes (damage-calc export,
// scripts/generate-showdown-formes.mjs)
export function getShowdownFormes(): Record<string, string> {
  return readJson<{ formes: Record<string, string> }>("showdown-formes.json").formes;
}

export function getPackMoves(gameId: string): Record<string, MoveInfo> | null {
  const file = path.join(gameDir(gameId), "custom-moves.json");
  return fs.existsSync(file) ? (parseFileCached(file) as Record<string, MoveInfo>) : null;
}

// What a place offers and who fights there (battleData.ts): optional pack
// files keyed by route id. Missing file = null - the pack has no such data
// and the pages show nothing; never a fallback to another pack.
export function getPackEncounters(gameId: string): EncounterTable | null {
  const file = path.join(gameDir(gameId), "encounters.json");
  return fs.existsSync(file) ? (parseFileCached(file) as EncounterTable) : null;
}

// The Professor Oak Challenge's sections (oakChallenge.ts): an optional pack
// file, null when the pack has none; never a fallback to another pack.
export function getOakPlan(gameId: string): OakPlan | null {
  const file = path.join(gameDir(gameId), "oak.json");
  return fs.existsSync(file) ? (parseFileCached(file) as OakPlan) : null;
}

// The Oak Challenge's section titles in the app's other languages, keyed by
// Mewlax's English title (scripts/generate-oak-titles.mjs)
export function getOakTitles(): OakTitles {
  return parseFileCached(path.join(DATA_DIR, "oak-titles.json")) as OakTitles;
}

// The editions each pack's Oak Challenge list exists for (New Run page)
export function getOakEditionsByGame(): Record<string, { key: string; name: string }[]> {
  const out: Record<string, { key: string; name: string }[]> = {};
  for (const game of getGames()) {
    const plan = getOakPlan(game.id);
    if (plan?.editions.length) out[game.id] = plan.editions.map((e) => ({ key: e.key, name: e.name }));
  }
  return out;
}

export function getPackTrainers(gameId: string): TrainerTable | null {
  const file = path.join(gameDir(gameId), "trainers.json");
  return fs.existsSync(file) ? (parseFileCached(file) as TrainerTable) : null;
}

// Localized names of held items, abilities and natures (generate-battle-names.mjs).
export type NamedEntry = { names: LocalizedNames };
export type NatureEntry = NamedEntry & { up?: string; down?: string };
export function getItemNames(): Record<string, NamedEntry> {
  return readJson<{ items: Record<string, NamedEntry> }>("items.json").items;
}
export function getAbilityNames(): Record<string, NamedEntry> {
  return readJson<{ abilities: Record<string, NamedEntry> }>("abilities.json").abilities;
}
export function getNatures(): Record<string, NatureEntry> {
  return readJson<{ natures: Record<string, NatureEntry> }>("natures.json").natures;
}
// Items only a ROM hack has (Platinum Kaizo's Berserk Gene): data/games/<id>/custom-items.json,
// { "<slug>": { names: { en } } }, English names only like custom-moves.json.
export function getPackItems(gameId: string): Record<string, NamedEntry> | null {
  const file = path.join(gameDir(gameId), "custom-items.json");
  return fs.existsSync(file) ? (parseFileCached(file) as Record<string, NamedEntry>) : null;
}

export function getPackTmCompat(gameId: string): TmCompatTable | null {
  const file = path.join(gameDir(gameId), "tm-compat.json");
  return fs.existsSync(file) ? (parseFileCached(file) as TmCompatTable) : null;
}

// What the pack validator needs to know about this installation - for the
// in-app import (client-side preview and the server's own check).
export function getPackContext(): PackContext {
  const pokemon = parseFileCached(path.join(DATA_DIR, "pokemon.json")) as { id: number; baseId?: number }[];
  return {
    maxDexId: Math.max(...pokemon.filter((p) => p.baseId === undefined).map((p) => p.id)),
    versionGroups: fs
      .readdirSync(path.join(DATA_DIR, "movesets"))
      .filter((file) => file.endsWith(".json"))
      .map((file) => file.replace(/\.json$/, "")),
    builtInIds: fs
      .readdirSync(GAMES_DIR, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name),
    custom: true,
    // An imported pack brings no moves of its own, so its trainers name shared ones.
    moveIds: new Set(Object.keys(readJson<Record<string, unknown>>("moves.json"))),
    itemIds: new Set(Object.keys(getItemNames())),
    abilityIds: new Set(Object.keys(getAbilityNames())),
    natureIds: new Set(Object.keys(getNatures())),
  };
}

// The client-safe slice the header and the New Run page need.
export function getGameSummaries(): GameSummary[] {
  return getGames().map((game) => ({
    id: game.id,
    names: game.names,
    fusion: Boolean(game.fusion),
    kind: game.kind ?? "official",
    translated: Boolean(game.textLanguage),
    ...(game.textLanguage && { textLanguage: game.textLanguage }),
    ...(game.family && {
      family: game.family,
      variant: game.variant,
      variantOrder: game.variantOrder ?? 0,
      ...(game.familyNames && { familyNames: game.familyNames }),
    }),
    generation: game.generation,
    cover: getGameCover(game.id),
  }));
}

// A private instance shows what scripts/download-covers.mjs (or the user) put
// into public/covers - checked here, on the server, so no page ever asks for a
// file that is not there. A public instance has no such folder and hotlinks
// the source instead (behind the image consent, like the sprites) - but not
// Wikipedia's non-free images (the Switch games), which are meant for their
// articles, not for other sites: those games get the drawn tile there.
const COVER_DIR = path.join(process.cwd(), "public", "covers");
// data/cover-sources.json's entry: see scripts/download-covers.mjs
type CoverSource = string | [string, string] | { url: string; half?: "left" | "right"; halves?: boolean };
export function getGameCover(gameId: string): string | null {
  // The file's time in the address: a cover made again (a new source, a split
  // cover, a SteamGridDB pick) keeps its name, and the service worker and the
  // browser would otherwise keep showing the old picture
  for (const ext of ["webp", "png"]) {
    const file = path.join(COVER_DIR, `${gameId}.${ext}`);
    if (fs.existsSync(file)) return `/covers/${gameId}.${ext}?v=${Math.floor(fs.statSync(file).mtimeMs)}`;
  }
  if (!IS_PUBLIC_INSTANCE) return null;
  // ROM hacks: the SteamGridDB pick, looked up by the public build with the
  // operator's key (scripts/resolve-steamgriddb-covers.mjs); absent without one
  const hackFile = path.join(process.cwd(), "data", "steamgriddb-covers.json");
  if (fs.existsSync(hackFile)) {
    const hack = (JSON.parse(fs.readFileSync(hackFile, "utf-8")) as Record<string, string | string[]>)[gameId];
    if (hack) return Array.isArray(hack) ? hack[0] : hack;
  }
  // A combined source (two games, a half picture) is made by the download; hotlinked, the first game's picture stands in
  const src = readJson<{ covers: Record<string, CoverSource> }>("cover-sources.json").covers[gameId];
  const url = typeof src === "string" ? src : Array.isArray(src) ? src[0] : src?.url;
  return url && !url.startsWith("https://upload.wikimedia.org/") ? url : null;
}

export function getGameById(gameId: string): GameInfo | undefined {
  return getGames().find((game) => game.id === gameId);
}

// Never returns undefined - a run whose pack disappeared behaves like the
// default game instead of crashing every page.
export function getGameOrDefault(gameId: string): GameInfo {
  const game = getGameById(gameId) ?? getGameById(DEFAULT_GAME_ID);
  if (!game) throw new Error(`Missing default game pack "${DEFAULT_GAME_ID}"`);
  return game;
}

// The auto-tracking's location table (data/games/<id>/locations.json): the
// game's own location numbers -> route ids. Null when the pack has none (no
// fallback to another pack: numbers belong to one game).
export function getPackLocations(gameId: string): Record<string, number[]> | null {
  const file = path.join(gameDir(gameId), "locations.json");
  if (!fs.existsSync(file)) return null;
  const parsed = parseFileCached(file) as { locations?: Record<string, number[]> };
  return parsed.locations ?? null;
}

export function getRoutes(gameId: string): Route[] {
  return readGameJson<Route[]>(gameId, "routes.json");
}

// dexLimit (a game's highest obtainable national-dex id) filters the list;
// omitted = everything in the file.
// Hand-off point for the era corrections: pokemon.json stores PokeAPI's
// CURRENT types and base stats, which are wrong for every game this app
// covers (Fairy did not exist, the Rotom formes were Electric/Ghost in Gen 4,
// and Gen 6 buffed ~30 base stat lines). Applying it here rather than at each
// render site means BST, ranking, maxEvolvedSumme, type coverage and the
// detail card are all corrected from one place - see PokemonHistoryEntry.
// `generation` omitted = PokeAPI's present-day values.
export function getPokemonHistory(): PokemonHistoryEntry[] {
  try {
    return readJson<PokemonHistoryEntry[]>("pokemon-history.json");
  } catch {
    return [];
  }
}

export function getPokemonList(dexLimit?: number, generation?: number): Pokemon[] {
  const raw = readJson<Pokemon[]>("pokemon.json");
  const list = dexLimit ? raw.filter((pokemon) => pokemon.id <= dexLimit) : raw;
  if (generation === undefined) return list;
  return pokemonListForGeneration(getPokemonHistory(), list, generation);
}

// Deliberately searches the UNFILTERED list, so a currentPokemonId pointing
// at an alternate forme (id 10001+) still resolves - and so does a ROM hack's
// own Pokémon (20001+, data/fakemon.json), which no history applies to.
export function getPokemonById(pokemonId: number, generation?: number): Pokemon | undefined {
  const hit = readJson<Pokemon[]>("pokemon.json").find((pokemon) => pokemon.id === pokemonId);
  if (!hit) return getFakemon().find((pokemon) => pokemon.id === pokemonId);
  if (generation === undefined) return hit;
  return pokemonForGeneration(getPokemonHistory(), hit, generation);
}

// Pokémon only a ROM hack has (Radical Red's Sevii forms, Blazing Emerald's
// new species, ...), generated by scripts/import-nuzlocke-app.mjs. Shaped
// like pokemon.json entries plus the pack they belong to; a variant of a real
// species is a forme of it (baseId). Ids start at 20001 and are permanent.
// gameData.ts adds a pack's own ones to its lists.
export type FakemonEntry = Pokemon & {
  pack: string;
  alias: string;
  catchRate: number;
  evolvesTo?: number[];
};

export function getFakemon(): FakemonEntry[] {
  try {
    return readJson<{ fakemon: FakemonEntry[] }>("fakemon.json").fakemon;
  } catch {
    return [];
  }
}

// Alternate formes whose base species is within this game's dex and that
// exist in its generation (`since`; omitted generation = present day). Kept
// apart from getPokemonList() because a forme is a state a caught Pokémon can
// be switched INTO - only a regional form in a pack with regionalForms is
// also something an encounter picks (gameData.ts).
export function getPokemonForms(dexLimit?: number, generation?: number): Pokemon[] {
  return getPokemonList(undefined, generation).filter(
    (pokemon) =>
      pokemon.baseId !== undefined &&
      (dexLimit === undefined || pokemon.baseId <= dexLimit) &&
      (pokemon.since === undefined || pokemon.since <= (generation ?? Infinity)),
  );
}

// A pack-scoped species table (GameInfo.speciesData): the source game's own
// types/base stats/catch rates/weights, generated from that game's data.
// Applied on top of the shared pokemon.json in gameData.ts - never here, so
// every generation-keyed function above stays game-agnostic. A missing file
// yields [], i.e. the pack simply uses the shared data.
export type SpeciesDataEntry = {
  id: number;
  // The source game's own name for the species - not displayed, it makes the
  // generated file readable next to a diff.
  name: string;
  types: string[];
  stats: PokemonStats;
  catchRate: number;
  weight: number;
};

export function getSpeciesData(name: string): SpeciesDataEntry[] {
  try {
    return readJson<{ species: SpeciesDataEntry[] }>(path.join("shared", `${name}-species.json`))
      .species;
  } catch {
    return [];
  }
}

export function getLevelCaps(gameId: string): LevelCap[] {
  return readGameJson<LevelCap[]>(gameId, "levelcaps.json");
}

export type SpeciesEntry = {
  // The source game's own dex number - what its fan sprite CDN (if any) keys
  // its URLs by. Unused by anything in this file; carried here so a pack that
  // needs it (Infinite Fusion's sprite lookup) has one place both the species
  // allowlist and the id mapping come from. Only Infinite Fusion has it.
  ifId?: number;
  // THIS app's pokemon.json id for that species - a national-dex id for most
  // entries, but a forme id (10001+) for the handful of species the source
  // game splits into what this app already models as separate alternate
  // formes (e.g. Oricorio's styles) rather than one base species.
  ourId: number;
};

// Explicit species allowlist for a pack whose roster is NOT a contiguous
// "every id <= dexLimit" range - see GameInfo.species and gameData.ts, which
// is what pages should call instead of reading this directly.
export function getSpeciesList(gameId: string): SpeciesEntry[] {
  return readGameJson<SpeciesEntry[]>(gameId, "species.json");
}

// How a Pokémon evolves FROM its pre-evolution (rendered in the evolve
// dropdown). Generated from PokeAPI by scripts/generate-evolutions.mjs;
// ROM-specific changes live in data/evolution-overrides.json.
export type EvolutionMethod =
  | { kind: "level"; level: number }
  | { kind: "item"; item: string }
  | { kind: "happiness"; time?: string | null }
  // Level up while holding an item. Only produced by the time-based override
  // (the randomizer strips the "at night" half of e.g. Sneasel's evolution),
  // so vanilla data never uses it.
  | { kind: "levelHeld"; item: string; time?: string | null }
  // Level up with another species in the party (Karrablast/Shelmet trade the
  // randomizer rewrites into a party condition). The partner's name is stored
  // rather than an id: it is display-only, and the override file is
  // hand-written per game pack.
  | { kind: "levelWith"; name: string }
  // Level-up variants PokeAPI spells out and this app used to discard as
  // "other" (which rendered as no condition at all): knowing a move, holding
  // an item, having a species in the party, or standing at a location.
  | { kind: "levelMove"; move: string; time?: string | null }
  | { kind: "levelParty"; species: string }
  | { kind: "levelLocation"; location: string }
  // Shedinja - appears in a free party slot rather than evolving.
  | { kind: "shed" }
  | { kind: "trade"; item?: string | null }
  | { kind: "beauty" }
  // A condition none of the kinds above can hold; `note` names the sentence
  // evolutionMethods.ts shows for it (OTHER_NOTES), none = no text.
  | { kind: "other"; note?: string };

export type EvolutionEntry = {
  id: number;
  evolvesFrom: number | null;
  evolvesTo: number[];
  method?: EvolutionMethod | null;
};

export type EvolutionOverride = {
  from: number;
  to: number;
  method: EvolutionMethod;
  // Mirrors PokeRandoZX: "impossible" = Change Impossible Evolutions (trade
  // & co. replaced), "easier" = Make Evolutions Easier (lowered levels),
  // "timeBased" = Remove Time-Based Evolutions (day/night conditions dropped,
  // Espeon/Umbreon become stone evolutions).
  // "noTrade" = a game's own option that lets trade evolutions happen on
  // level-up instead (a hack's menu switch, the player's choice per save).
  // Missing = treated as "impossible" (the conservative default).
  // "game" = how THIS game evolves it (a ROM hack's own changes, read from
  // its own game data): always applied, no rule switch, and it may add an edge the
  // shared table lacks (then `to` gets `from` as its pre-evolution).
  category?: "impossible" | "easier" | "timeBased" | "noTrade" | "game";
};

// Overrides are merged at read time (not baked into evolutions.json), so
// re-running the generator script never loses the ROM-specific changes and
// the override file stays editable in /data like everything else. Each game
// pack carries its own evolution-overrides.json (or none). The two per-run
// rule toggles select which override categories apply (both default on).
// Overrides only ever swap `method`, never the evolvesTo/evolvesFrom
// structure - so evolve/devolve validation is unaffected by the toggles.
// data/form-evolutions.json: how regional forms evolve, which PokeAPI's
// per-species chains cannot say. An edge into a forme adds it beside the
// species' own evolution (Pikachu -> Raichu and Alolan Raichu); an edge into
// a species makes the forme its only pre-evolution (Perrserker comes from
// Galarian Meowth, not Meowth). Whether a forme shows at all is decided where
// the targets are filtered (isInDex), so older games keep their chains.
// A hack's own Pokémon (getFakemon) add their evolutions the same way, always
// beside what is there - the source names no method for them.
type FormEvolutionEdge = { from: number; to: number; method: EvolutionMethod; add?: boolean };

function withFormEvolutions(entries: EvolutionEntry[]): EvolutionEntry[] {
  let edges: FormEvolutionEdge[] = [];
  try {
    edges = [...readJson<{ edges: FormEvolutionEdge[] }>("form-evolutions.json").edges];
  } catch {
    // No regional-form evolutions.
  }
  for (const own of getFakemon()) {
    for (const to of own.evolvesTo ?? []) edges.push({ from: own.id, to, method: { kind: "other" }, add: true });
  }
  if (edges.length === 0) return entries;
  const byId = new Map(entries.map((entry) => [entry.id, { ...entry, evolvesTo: [...entry.evolvesTo] }]));
  const entryOf = (id: number) => {
    let entry = byId.get(id);
    if (!entry) {
      entry = { id, evolvesFrom: null, evolvesTo: [] };
      byId.set(id, entry);
    }
    return entry;
  };
  for (const edge of edges) {
    const target = entryOf(edge.to);
    if (!edge.add && edge.to < 10001 && target.evolvesFrom !== null) {
      const old = byId.get(target.evolvesFrom);
      if (old) old.evolvesTo = old.evolvesTo.filter((id) => id !== edge.to);
    }
    target.evolvesFrom = edge.from;
    target.method = edge.method;
    const source = entryOf(edge.from);
    if (!source.evolvesTo.includes(edge.to)) source.evolvesTo.push(edge.to);
  }
  return [...byId.values()];
}

const evolutionTable = cache((): EvolutionEntry[] =>
  withFormEvolutions(readJson<EvolutionEntry[]>("evolutions.json")),
);

// Which of the evolution rules (the three randomizer ones, the game's own
// no-trade option) a pack's evolution-overrides.json has anything for - the
// Rules tab only offers those switches.
export type EvolutionOverrideCategory = "impossible" | "easier" | "timeBased" | "noTrade";
export function getEvolutionOverrideCategories(gameId: string): EvolutionOverrideCategory[] {
  try {
    const overrides = parseFileCached(path.join(gameDir(gameId), "evolution-overrides.json")) as EvolutionOverride[];
    return [
      ...new Set(
        overrides
          .map((o) => o.category ?? "impossible")
          .filter((c): c is EvolutionOverrideCategory => c !== "game"),
      ),
    ];
  } catch {
    return [];
  }
}

// A pack's "game" entries: the source game's own evolutions. Applied before
// the randomizer switches, whatever they are set to. An entry for an edge the
// shared table already has swaps its method; any other entry adds the edge,
// moving `to` away from a different pre-evolution (a hack that re-parents a
// species), the way form-evolutions.json does.
export function withGameEvolutions(entries: EvolutionEntry[], changes: EvolutionOverride[]): EvolutionEntry[] {
  if (changes.length === 0) return entries;
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const touched = new Map<number, EvolutionEntry>();
  const edit = (id: number) => {
    let entry = touched.get(id);
    if (!entry) {
      const base = byId.get(id);
      entry = base ? { ...base, evolvesTo: [...base.evolvesTo] } : { id, evolvesFrom: null, evolvesTo: [] };
      touched.set(id, entry);
    }
    return entry;
  };
  for (const change of changes) {
    const target = edit(change.to);
    if (target.evolvesFrom !== change.from) {
      if (target.evolvesFrom !== null) {
        const old = edit(target.evolvesFrom);
        old.evolvesTo = old.evolvesTo.filter((id) => id !== change.to);
      }
      target.evolvesFrom = change.from;
      const source = edit(change.from);
      if (!source.evolvesTo.includes(change.to)) source.evolvesTo.push(change.to);
    }
    target.method = change.method;
  }
  const out = entries.map((entry) => touched.get(entry.id) ?? entry);
  for (const [id, entry] of touched) if (!byId.has(id)) out.push(entry);
  return out;
}

export function getEvolutions(options?: {
  gameId?: string;
  impossible?: boolean;
  easier?: boolean;
  timeBased?: boolean;
  noTrade?: boolean;
}): EvolutionEntry[] {
  let overrides: EvolutionOverride[] = [];
  try {
    overrides = parseFileCached(
      path.join(gameDir(options?.gameId ?? DEFAULT_GAME_ID), "evolution-overrides.json"),
    ) as EvolutionOverride[];
  } catch {
    // No override file for this pack - vanilla methods apply.
  }
  const entries = withGameEvolutions(
    evolutionTable(),
    overrides.filter((o) => o.category === "game"),
  );
  const enabled: Record<string, boolean> = {
    impossible: options?.impossible ?? true,
    easier: options?.easier ?? true,
    timeBased: options?.timeBased ?? true,
    noTrade: options?.noTrade ?? true,
  };
  const toggled = overrides.filter((o) => o.category !== "game" && (enabled[o.category ?? "impossible"] ?? false));
  if (toggled.length === 0) return entries;

  const byKey = new Map(toggled.map((o) => [`${o.from}->${o.to}`, o.method]));
  return entries.map((entry) => {
    const method =
      entry.evolvesFrom !== null ? byKey.get(`${entry.evolvesFrom}->${entry.id}`) : undefined;
    return method ? { ...entry, method } : entry;
  });
}

export function getEvolutionById(
  pokemonId: number,
  options?: { gameId?: string; impossible?: boolean; easier?: boolean; timeBased?: boolean; noTrade?: boolean },
): EvolutionEntry | undefined {
  return getEvolutions(options).find((entry) => entry.id === pokemonId);
}

// Gen 1 has its own chart (no Dark/Steel, Ghost-vs-Psychic bug, Bug/Poison
// hitting each other super-effectively, Ice neutral vs Fire); gens 2-5 share
// the standard pre-Fairy chart in effectiveness.json. Generation 6+ selects
// effectiveness-gen6.json, which adds Fee (Fairy) on top of that same
// pre-Fairy chart - see the long comment at the top of that file for why it
// is NOT simply the real modern chart (Steel keeps every Gen-2-5 resistance
// it already had, Ghost/Dark included, but does not gain one against Fairy).
// No pack here uses generation/dataGeneration >= 6 yet; this exists for
// Infinite Fusion (see gameData.ts's dataGeneration).
export function getEffectiveness(generation = 3): EffectivenessTable {
  if (generation === 1) return readJson<EffectivenessTable>("effectiveness-gen1.json");
  if (generation >= 6) return readJson<EffectivenessTable>("effectiveness-gen6.json");
  return readJson<EffectivenessTable>("effectiveness.json");
}

// A ROM hack's own type chart (data/games/<id>/type-chart.json, the same
// format as effectiveness*.json: defender -> { attacker: multiplier }), for a
// hack whose chart is none of the official ones (Modern Emerald's "Modern"
// chart). Missing file = the chart of the pack's data generation.
export function getPackTypeChart(gameId: string): EffectivenessTable | null {
  const file = path.join(gameDir(gameId), "type-chart.json");
  return fs.existsSync(file) ? (parseFileCached(file) as EffectivenessTable) : null;
}

export type CatchRateEntry = {
  id: number;
  catch_rate: number;
};

// Base capture rates (1-255), fetched once from PokeAPI via
// scripts/download-catchrates.mjs so the Catchrate tab works offline.
// A handful of species had their catch rate CHANGED in Omega Ruby/Alpha
// Sapphire, and PokeAPI (where catchrates.json comes from) serves those
// post-ORAS values - which are wrong for every game this app covers. The
// worst offender is Rayquaza: 3 in Ruby through Black/White, raised to 45 in
// ORAS because the story forces you to catch it. Hand-curated in
// data/catchrate-history.json using the same maxGeneration convention as
// data/move-type-history.json ("this value applied through that generation,
// inclusive").
type CatchRateHistoryEntry = { id: number; catchRate: number; maxGeneration: number };

export function getCatchRateHistory(): CatchRateHistoryEntry[] {
  try {
    return readJson<CatchRateHistoryEntry[]>("catchrate-history.json");
  } catch {
    return [];
  }
}

// `generation` selects the era: omitted = PokeAPI's current values.
export function getCatchRates(generation?: number): CatchRateEntry[] {
  const rates = readJson<CatchRateEntry[]>("catchrates.json");
  if (generation === undefined) return rates;
  const overrides = new Map(
    getCatchRateHistory()
      .filter((entry) => generation <= entry.maxGeneration)
      .map((entry) => [entry.id, entry.catchRate]),
  );
  if (overrides.size === 0) return rates;
  return rates.map((rate) =>
    overrides.has(rate.id) ? { ...rate, catch_rate: overrides.get(rate.id)! } : rate,
  );
}

// Per-version-group level-up learnsets, generated by
// scripts/generate-learnsets.mjs (type + helpers in src/lib/learnset.ts so
// client components can use them). Missing file -> {} (feature simply shows
// nothing rather than crashing).
export function getLearnset(versionGroup: string): Learnset {
  try {
    return readJson<Learnset>(path.join("learnsets", `${versionGroup}.json`));
  } catch {
    return {};
  }
}

// Full level-up movesets (all moves, for the Pokédex card's move list + the
// Battle tab's explosion warning) and the shared localized move-name table.
export function getMoveset(versionGroup: string): Moveset {
  try {
    return readJson<Moveset>(path.join("movesets", `${versionGroup}.json`));
  } catch {
    return {};
  }
}

// On disk each move carries its description in all five UI languages; the
// table is handed to a client component, so shipping all of them would put
// ~4x more JSON on the wire than the page can ever show.
type MoveInfoFile = Omit<MoveInfo, "flavor"> & { flavor?: Record<string, string> };

// Localized move names/descriptions + battle stats, shared across games.
// `lang` picks which description survives into the payload (falling back
// lang -> en -> de like localizeName does); omit it to drop descriptions
// entirely, for consumers that only need names and types.
// `generation` rolls the NAMES back to what that generation's games actually
// printed (see MoveNameHistoryEntry); omitted = PokeAPI's current names.
export function getMoves(lang?: Lang, generation?: number): MovesTable {
  try {
    const raw = readJson<Record<string, MoveInfoFile>>("moves.json");
    const nameHistory = generation === undefined ? [] : getMoveNameHistory();
    const statHistory = moveStatHistoryBySlug();
    const out: MovesTable = {};
    for (const [slug, file] of Object.entries(raw)) {
      const fix = statHistory.get(slug);
      const info = fix ? { ...file, past: withStatHistory(file.past, fix) } : file;
      const { flavor, ...rest } = info;
      const text = lang ? flavor?.[lang] ?? flavor?.en ?? flavor?.de : undefined;
      const names =
        nameHistory.length > 0
          ? historicalMoveNames(nameHistory, slug, generation!, rest.names)
          : rest.names;
      const entry = names === rest.names ? rest : { ...rest, names };
      out[slug] = text ? { ...entry, flavor: text } : entry;
    }
    return out;
  } catch {
    return {};
  }
}

// data/move-stat-history.json: power/accuracy/PP per generation where
// PokeAPI's `past` is wrong or missing (Rest and Soft-Boiled had 10 PP until
// Gen 8, Mind Reader 5 PP in Gen 2-4, Gen 7's Absorb 40 is Z-move data, ...).
// Built from Pokemon Showdown's per-generation mods and checked against the
// Gen 1-4 games' own data. Same shape as `past`; for every field a slug has entries for,
// they REPLACE that field's `past` values (the entries run up to Gen 9).
type MoveStatHistoryEntry = { slug: string } & MovePastValue;

const moveStatHistoryBySlug = cache((): Map<string, MovePastValue[]> => {
  const bySlug = new Map<string, MovePastValue[]>();
  try {
    for (const { slug, ...entry } of readJson<MoveStatHistoryEntry[]>("move-stat-history.json")) {
      bySlug.set(slug, [...(bySlug.get(slug) ?? []), entry]);
    }
  } catch {
    // No corrections file - PokeAPI's past values apply.
  }
  return bySlug;
});

const STAT_FIELDS = ["power", "accuracy", "pp", "effectChance"] as const;

function withStatHistory(past: MovePastValue[] | undefined, fix: MovePastValue[]): MovePastValue[] {
  const fixed = new Set(STAT_FIELDS.filter((field) => fix.some((entry) => field in entry)));
  const kept = (past ?? [])
    .map((entry) => Object.fromEntries(Object.entries(entry).filter(([key]) => !fixed.has(key as never))) as MovePastValue)
    .filter((entry) => STAT_FIELDS.some((field) => field in entry));
  return [...kept, ...fix].sort((a, b) => a.maxGeneration - b.maxGeneration);
}

// Hand-curated corrections for moves whose German name changed in a later
// generation than the ones this app covers - see MoveNameHistoryEntry.
export function getMoveNameHistory(): MoveNameHistoryEntry[] {
  try {
    return readJson<MoveNameHistoryEntry[]>("move-name-history.json");
  } catch {
    return [];
  }
}

// Hand-curated corrections for moves whose type PokeAPI only tracks as its
// current (latest-generation) value - see MoveTypeHistoryEntry.
export function getMoveTypeHistory(): MoveTypeHistoryEntry[] {
  try {
    return readJson<MoveTypeHistoryEntry[]>("move-type-history.json");
  } catch {
    return [];
  }
}

// Official TM/HM/tutor compatibility per version group (move -> learners),
// for the TM-compatibility tab. Missing file -> {} (tab just shows nothing).
export function getTmCompat(versionGroup: string): TmCompatTable {
  try {
    return readJson<TmCompatTable>(path.join("tm-compat", `${versionGroup}.json`));
  } catch {
    return {};
  }
}
