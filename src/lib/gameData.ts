// Every page reads Pokemon/type/catch data through THIS module rather than
// calling data.ts's generation-keyed functions with `game.generation`
// directly. That split exists for Infinite Fusion: its battle mechanics are
// Gen 5 (catch formula, ball list - still `game.generation`), but its
// Pokemon/type roster is newer (Fairy exists) and its species list is not a
// contiguous "id <= dexLimit" range. See the three new GameInfo fields
// (dataGeneration, species, nameLang) for what each one overrides.
//
// For every pack before Infinite Fusion none of these fields are set, so
// every function here is byte-for-byte what the old direct calls returned -
// pinned by gameDataRegression.test.ts.
import {
  getPokemonList,
  getPokemonById,
  getPokemonForms,
  getEffectiveness,
  getPackTypeChart,
  getCatchRates,
  getMoves,
  getMoveOverrides,
  getMoveset,
  getMoveTypeHistory,
  getLearnset,
  getPackMoves,
  getPackMoveset,
  getPackTmCompat,
  getPackEncounters,
  getPackTrainers,
  getPackItems,
  getItemNames,
  getAbilityNames,
  getNatures,
  type NamedEntry,
  type NatureEntry,
  getTmCompat,
  getSpeciesData,
  getSpeciesList,
  getFakemon,
  type GameInfo,
  type Pokemon,
  type CatchRateEntry,
  type SpeciesDataEntry,
} from "@/lib/data";
import type { EncounterTable, TrainerTable } from "@/lib/battleData";
import { getTypesForChart, type EffectivenessTable } from "@/lib/effectiveness";
import { LANGS, type Lang } from "@/lib/i18n/dictionary";
import { localizeName, type LocalizedNames } from "@/lib/i18n/localize";
import battleIndices from "../../data/sync/battle-indices.json";
import {
  historicalMoveType,
  moveStatsForGeneration,
  type Learnset,
  type Moveset,
  type MovesTable,
  type TmCompatTable,
} from "@/lib/learnset";

// Public so a page can forward the SAME number into a client component's
// `generation` prop that this module used internally for Pokemon/type/move
// data - keeping one source of truth for "which era does this pack's data
// come from" instead of a page re-deriving it. Components never compare ids
// against a `dexLimit` themselves: PokemonDetailModal's evolution tree asks
// the game's own Pokémon list, which honours a species allowlist.
export function getDataGenerationForGame(game: GameInfo): number {
  return game.dataGeneration ?? game.generation;
}

const dataGeneration = getDataGenerationForGame;

// Forme entries reuse PokeAPI's pokemon ids, which start here (src/lib/forms.ts);
// a hack's own Pokémon (data/fakemon.json) start at FAKEMON_ID_START.
const FORME_ID_START = 10001;
const FAKEMON_ID_START = 20001;

// The pack's own Pokémon (data/fakemon.json): catchable like any species, and
// the variants among them (Seviian Doduo) also a forme to switch into.
function packFakemon(game: GameInfo): Pokemon[] {
  return getFakemon().filter((p) => p.pack === fakemonPackId(game));
}

// game.json fakemonPack: a second version of a hack shares the first one's.
function fakemonPackId(game: GameInfo): string {
  return game.fakemonPack ?? game.id;
}

function speciesAllowlist(game: GameInfo): Set<number> | undefined {
  if (!game.species) return undefined;
  return new Set(getSpeciesList(game.id).map((entry) => entry.ourId));
}

// Rewrites every language key to the same string, so localizeName()'s
// lang -> en -> de fallback returns that string no matter the UI language -
// zero changes needed in any component that displays a name.
function forceNameLang(names: LocalizedNames, nameLang: Lang): LocalizedNames {
  const value = names[nameLang] ?? names.en ?? names.de;
  return Object.fromEntries(LANGS.map((lang) => [lang, value])) as LocalizedNames;
}

function applyNameLang(game: GameInfo, pokemon: Pokemon): Pokemon {
  if (!game.nameLang) return pokemon;
  return {
    ...pokemon,
    names: forceNameLang(pokemon.names, game.nameLang),
    formNames: pokemon.formNames ? forceNameLang(pokemon.formNames, game.nameLang) : undefined,
  };
}

// GameInfo.speciesData: the pack's source game ships its own species table.
// Read once per file name - getSpeciesData hits the disk, and these functions
// run per page render.
const speciesDataCache = new Map<string, Map<number, SpeciesDataEntry>>();

function speciesData(game: GameInfo): Map<number, SpeciesDataEntry> | undefined {
  if (!game.speciesData) return undefined;
  const cached = speciesDataCache.get(game.speciesData);
  if (cached) return cached;
  const byId = new Map(getSpeciesData(game.speciesData).map((entry) => [entry.id, entry]));
  speciesDataCache.set(game.speciesData, byId);
  return byId;
}

// The game's own values win over the shared pokemon.json - including over the
// pokemon-history era corrections applied before this, which describe the
// REAL games' history and have nothing to say about a fan game's table.
function applySpeciesData(game: GameInfo, pokemon: Pokemon): Pokemon {
  const entry = speciesData(game)?.get(pokemon.id);
  if (!entry) return pokemon;
  return { ...pokemon, types: entry.types, stats: entry.stats, weight: entry.weight };
}

// Both pack-scoped rewrites in the order they must happen (species data first,
// names last - they touch different fields, but this keeps one call site).
function forGame(game: GameInfo, pokemon: Pokemon): Pokemon {
  return applyNameLang(game, applySpeciesData(game, pokemon));
}

export function getPokemonListForGame(game: GameInfo): Pokemon[] {
  const generation = dataGeneration(game);
  const allowed = speciesAllowlist(game);
  // In a regionalForms pack a forme id in the allowlist means "the game has
  // this forme but not its base species" (Run & Bun's Alolan Geodude); those
  // formes are added below, so they must not be listed here a second time.
  const species = allowed
    ? getPokemonList(undefined, generation).filter(
        (p) => allowed.has(p.id) && !(game.regionalForms && p.baseId !== undefined),
      )
    : getPokemonList(game.dexLimit, generation);
  // GameInfo.regionalForms: Alolan Vulpix & co. are caught on routes, so they
  // are entries of their own here (after the species, ids 10001+).
  const list = [
    ...species,
    ...(game.regionalForms ? getPokemonFormsForGame(game).filter((p) => p.regional && p.id < FAKEMON_ID_START) : []),
    ...packFakemon(game),
  ];
  return game.nameLang || game.speciesData ? list.map((p) => forGame(game, p)) : list;
}

export function getPokemonByIdForGame(game: GameInfo, id: number): Pokemon | undefined {
  const pokemon = getPokemonById(id, dataGeneration(game));
  return pokemon ? forGame(game, pokemon) : pokemon;
}

export function getPokemonFormsForGame(game: GameInfo): Pokemon[] {
  const generation = dataGeneration(game);
  const allowed = speciesAllowlist(game);
  // Infinite Fusion's allowlist keeps exactly the formes it always had: Gen 6+
  // formes (`since`) are not in its dex. A ROM hack's allowlist (the species
  // its own game data has) offers every forme of those species, as before.
  // GameInfo.forms: the formes the game really has, when the pack lists them.
  const listed = game.forms ? new Set(game.forms) : undefined;
  const real = (p: Pokemon) => !listed || listed.has(p.id);
  const forms = allowed
    ? game.fusion
      ? getPokemonList(undefined, generation).filter(
          (p) => p.baseId !== undefined && p.since === undefined && allowed.has(p.baseId),
        )
      : [
          ...getPokemonForms(undefined, generation).filter(
            (p) => (allowed.has(p.baseId!) || allowed.has(p.id)) && real(p),
          ),
          ...packFakemon(game).filter((p) => p.baseId !== undefined),
        ]
    : [
        ...getPokemonForms(game.dexLimit, generation).filter(real),
        ...packFakemon(game).filter((p) => p.baseId !== undefined),
      ];
  return game.nameLang || game.speciesData ? forms.map((p) => forGame(game, p)) : forms;
}

// A hack's own chart (type-chart.json) wins over its data generation's.
export function getEffectivenessForGame(game: GameInfo): EffectivenessTable {
  return getPackTypeChart(game.id) ?? getEffectiveness(dataGeneration(game));
}

export function getCatchRatesForGame(game: GameInfo): CatchRateEntry[] {
  const rates = [
    ...getCatchRates(dataGeneration(game)),
    ...getFakemon()
      .filter((p) => p.pack === fakemonPackId(game))
      .map((p) => ({ id: p.id, catch_rate: p.catchRate })),
  ];
  const own = speciesData(game);
  if (!own) return rates;
  // The game's own rates win, and a species this app has no rate for at all
  // still gets one.
  const seen = new Set(rates.map((rate) => rate.id));
  const merged = rates.map((rate) =>
    own.has(rate.id) ? { ...rate, catch_rate: own.get(rate.id)!.catchRate } : rate,
  );
  for (const entry of own.values()) {
    if (!seen.has(entry.id)) merged.push({ id: entry.id, catch_rate: entry.catchRate });
  }
  return merged;
}

// A ROM hack's move changes (move-overrides.json) win over the shared table.
// The changed move's era history (`past`) is resolved first - the base game's
// values for the fields the hack leaves alone - and then dropped, so it can
// neither roll the hack's new value back nor leave the untouched fields on
// today's values (a Gen 5 hack's Thunder Punch kept Gen 9's PP before).
// The shared table plus the pack's own moves (custom-moves.json), which carry
// the hack's values already - no era history, no overrides.
function movesWithPackMoves(game: GameInfo, lang: Lang | undefined): MovesTable {
  const table = getMoves(lang, dataGeneration(game));
  const own = getPackMoves(game.id);
  if (!own) return table;
  // Their descriptions sit on disk per language (English only, the game's own text),
  // like moves.json's: keep the one for `lang`, none without it.
  const out: MovesTable = { ...table };
  for (const [slug, move] of Object.entries(own)) {
    const { flavor, ...rest } = move as Omit<typeof move, "flavor"> & {
      flavor?: string | Partial<Record<Lang, string>>;
    };
    const text = !lang || !flavor ? undefined : typeof flavor === "string" ? flavor : (flavor[lang] ?? flavor.en);
    out[slug] = text ? { ...rest, flavor: text } : rest;
  }
  return out;
}

export function getMovesForGame(game: GameInfo, lang: Lang): MovesTable {
  const table = movesWithPackMoves(game, lang);
  const overrides = getMoveOverrides(game.id);
  if (!overrides) return table;
  const out: MovesTable = { ...table };
  for (const [name, change] of Object.entries(overrides)) {
    const move = out[name];
    if (!move) continue;
    const era = moveStatsForGeneration(move, dataGeneration(game));
    out[name] = {
      ...move,
      ...era,
      ...(change.type ? { type: change.type } : {}),
      ...(change.power !== undefined ? { power: change.power } : {}),
      ...(change.accuracy !== undefined ? { accuracy: change.accuracy } : {}),
      ...(change.pp !== undefined ? { pp: change.pp } : {}),
      ...(change.damageClass ? { damageClass: change.damageClass, damaging: change.damageClass !== "status" } : {}),
      past: undefined,
    };
  }
  return out;
}

// Level-up movesets and TM/tutor compatibility: a ROM hack's own tables (read
// from its own game data, see data.ts getPackMoveset) when the pack ships them, else the
// version group's.
export function getMovesetForGame(game: GameInfo): Moveset {
  return getPackMoveset(game.id) ?? getMoveset(game.versionGroup);
}

export function getTmCompatForGame(game: GameInfo): TmCompatTable {
  return getPackTmCompat(game.id) ?? getTmCompat(game.versionGroup);
}

// What each place offers and the trainers fought there (encounters.json /
// trainers.json, keyed by route id). null when the pack has none - pages then
// show nothing. Whether a run may see them at all is the run's call
// (runSettings.ts showsGameKnowledge: not for a randomized run).
export function getEncountersForGame(game: GameInfo): EncounterTable | null {
  return getPackEncounters(game.id);
}

export function getTrainersForGame(game: GameInfo): TrainerTable | null {
  return getPackTrainers(game.id);
}

// The names an opponent team's held item, ability and nature are shown with:
// the shared tables plus the pack's own items (custom-items.json).
export function getBattleNamesForGame(game: GameInfo): {
  items: Record<string, NamedEntry>;
  abilities: Record<string, NamedEntry>;
  natures: Record<string, NatureEntry>;
} {
  const own = getPackItems(game.id);
  return { items: own ? { ...getItemNames(), ...own } : getItemNames(), abilities: getAbilityNames(), natures: getNatures() };
}

// The damaging-type coverage table (type -> lowest level). For a pack with its
// own movesets it is built from them here, with the pack's move changes
// (move-overrides.json) deciding the type and whether a move does damage - the
// stored data/learnsets/<vg>.json knows neither.
export function getLearnsetForGame(game: GameInfo): Learnset {
  const own = getPackMoveset(game.id);
  if (!own) return getLearnset(game.versionGroup);
  const generation = dataGeneration(game);
  const moves = movesWithPackMoves(game, undefined);
  const overrides = getMoveOverrides(game.id) ?? {};
  const history = getMoveTypeHistory();
  const out: Learnset = {};
  for (const [id, list] of Object.entries(own)) {
    for (const [level, slug] of list) {
      const info = moves[slug];
      if (!info) continue;
      const change = overrides[slug];
      const damaging = change?.damageClass
        ? change.damageClass !== "status"
        : info.damaging || (change?.power ?? 0) > 1;
      if (!damaging) continue;
      const type = change?.type ?? historicalMoveType(history, slug, generation, info.type);
      const entry = (out[id] ??= {});
      entry[type] = Math.min(entry[type] ?? Infinity, level);
    }
  }
  return out;
}

export function getAttackTypesForGame(game: GameInfo): string[] {
  return getTypesForChart(getEffectivenessForGame(game), dataGeneration(game));
}

// `game.dexLimit` is also read directly in a few places as a raw ceiling
// (evolution-target filtering, ranking's pool size) rather than through
// getPokemonList. Those need the same allowlist-vs-ceiling split; this is the
// membership check to use there instead of `id <= game.dexLimit`.
// A forme id (10001+) is in the dex when the pack offers that forme - which
// is what lets Alolan Vulpix evolve into Alolan Ninetales (form-evolutions.json)
// only where Alolan forms exist.
export function isInDex(game: GameInfo, id: number): boolean {
  if (id >= FAKEMON_ID_START) return packFakemon(game).some((p) => p.id === id);
  if (id >= FORME_ID_START) return getPokemonFormsForGame(game).some((p) => p.id === id);
  const allowed = speciesAllowlist(game);
  return allowed ? allowed.has(id) : id <= game.dexLimit;
}

// This app's pokemon.json id -> the source game's own dex id, keyed off
// species.json (see getSpeciesList) - what SpriteSetProvider needs to build a
// fusion CDN URL (see FusionSpriteConfig and CLAUDE.md's Infinite Fusion
// section). null for every pack without game.fusion set, so passing this
// straight into SpriteSetProvider is safe everywhere.
export type FusionSpriteConfig = {
  spriteBase: string;
  customPath: string;
  generatedPath: string;
  ifIdByOurId: Record<number, number>;
};

export function getFusionSpriteConfigForGame(game: GameInfo): FusionSpriteConfig | null {
  if (!game.fusion) return null;
  const ifIdByOurId: Record<number, number> = {};
  for (const entry of getSpeciesList(game.id)) if (entry.ifId !== undefined) ifIdByOurId[entry.ourId] = entry.ifId;
  return { ...game.fusion, ifIdByOurId };
}

// What the battle-set dialog (Team tab) offers: the moves, held items and
// abilities that exist in the run's game, localized and sorted, and the
// natures. An official Gen 1-5 game gets what its generation had (the games'
// own numbering in data/sync/battle-indices.json runs in order of
// introduction); a hack with a modern engine (catchEngine) gets everything.
// The pack's own moves and items always come along.
export type BattleOption = { slug: string; name: string; type?: string };
export type BattleSetOptions = {
  generation: number;
  moves: BattleOption[];
  items: BattleOption[];
  abilities: BattleOption[];
  natures: BattleOption[];
};

// English names as Showdown's dex has them (the damage-calc export): today's
// move names, not the era's (getMoves without a generation), the pack's own
// moves and items by their English name. A slug nothing knows stays a slug.
export function getShowdownNames(game: GameInfo) {
  const moves = getMoves("en");
  const own = getPackMoves(game.id) ?? {};
  const named = getBattleNamesForGame(game);
  return {
    move: (slug: string) => moves[slug]?.names.en ?? own[slug]?.names.en ?? slug,
    item: (slug: string) => named.items[slug]?.names.en ?? slug,
    ability: (slug: string) => named.abilities[slug]?.names.en ?? slug,
    nature: (slug: string) => named.natures[slug]?.names.en ?? slug,
  };
}

const LAST_MOVE = [0, 165, 251, 354, 467, 559];
const LAST_ABILITY = [0, 0, 0, 76, 123, 164];

export function getBattleSetOptions(game: GameInfo, lang: Lang): BattleSetOptions {
  const generation = game.generation;
  const modern = game.catchEngine !== undefined || generation > 5;
  const movesTable = getMovesForGame(game, lang);
  const named = getBattleNamesForGame(game);
  const indexed = Object.entries(battleIndices.moves);

  const moveSlugs = new Set<string>(
    modern ? Object.keys(movesTable) : indexed.filter(([id]) => Number(id) <= LAST_MOVE[generation]).map(([, slug]) => slug),
  );
  for (const slug of Object.keys(getTmCompatForGame(game))) moveSlugs.add(slug);
  for (const list of Object.values(getMovesetForGame(game))) for (const [, slug] of list) moveSlugs.add(slug);

  const itemSlugs: string[] =
    !modern && generation >= 3
      ? [...new Set(Object.values((battleIndices.items as Record<string, Record<string, string>>)[generation] ?? {}))]
      : Object.keys(named.items);
  const own = getPackItems(game.id);
  const abilitySlugs = modern
    ? Object.keys(named.abilities)
    : Object.entries(battleIndices.abilities)
        .filter(([id]) => Number(id) <= LAST_ABILITY[generation])
        .map(([, slug]) => slug);

  const byName = (a: BattleOption, b: BattleOption) => a.name.localeCompare(b.name, lang);
  const nameOf = (names: LocalizedNames | undefined, slug: string) => (names ? localizeName(names, lang) : slug);
  return {
    generation,
    moves: [...moveSlugs]
      .filter((slug) => movesTable[slug])
      .map((slug) => ({ slug, name: movesTable[slug].names[lang] ?? movesTable[slug].names.en ?? slug, type: movesTable[slug].type }))
      .sort(byName),
    items: generation < 2 ? [] : [...new Set([...itemSlugs, ...Object.keys(own ?? {})])]
      .filter((slug) => named.items[slug])
      .map((slug) => ({ slug, name: nameOf(named.items[slug].names, slug) }))
      .sort(byName),
    abilities: abilitySlugs
      .filter((slug) => named.abilities[slug])
      .map((slug) => ({ slug, name: nameOf(named.abilities[slug].names, slug) }))
      .sort(byName),
    natures: generation < 3 ? [] : Object.entries(named.natures)
      .map(([slug, n]) => ({ slug, name: nameOf(n.names, slug) }))
      .sort(byName),
  };
}
