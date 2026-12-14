// Per-run rule toggles, stored as a JSON object in Run.settingsJson (SQLite
// has no Json scalar in Prisma, so it's a TEXT column parsed here). All
// toggles are informational/UI-level rules - none of them make the server
// reject writes, matching how the Species Clause has always worked.
import type { Player } from "@/generated/prisma/enums";
import { CAP_TEAM_OFFSET_DEFAULT, parseCapTeamOffset } from "@/lib/levelCapRule";

// One name per possible player; a run only shows the ones it has (see
// src/lib/players.ts), the rest simply stay empty.
export type PlayerNames = Record<Player, string>;
export const PLAYER_NAME_MAX = 20;

export type RunSettings = {
  // Show Species Clause warnings/lock markers (never blocks saving).
  speciesClause: boolean;
  // SoulLink only, children of speciesClause (see src/lib/speciesClause.ts):
  // each player has a clause of their own, and - on top of that - a link that
  // formed (every player caught on the route) uses its families up for all.
  speciesClausePerPlayer: boolean;
  speciesClauseLinkedLocksAll: boolean;
  // Shiny Clause: an encounter marked shiny is exempt from the Species Clause
  // (its own warning is suppressed and it doesn't lock the family for others).
  // Off = the shiny flag has no effect on the clause.
  shinyClause: boolean;
  // Show nickname inputs and render nicknames on cards. Data is kept when
  // toggled off, so flipping the rule is lossless.
  nicknames: boolean;
  // Primary Type Rule: no two cards on the team share a primary type, across
  // every player (src/lib/primaryTypeRule.ts). The Team tab marks a clash.
  primaryTypeRule: boolean;
  // The game pack's evolution-overrides.json mirrors PokeRandoZX's two
  // separate randomizer options, so they toggle separately: entries tagged
  // category "impossible" ("Change Impossible Evolutions" - trade & co.
  // replaced) vs. "easier" ("Make Evolutions Easier" - lowered levels).
  evolutionOverridesImpossible: boolean;
  evolutionOverridesEasier: boolean;
  evolutionOverridesTimeBased: boolean;
  // Category "noTrade": the game's own option to evolve trade evolutions by
  // level-up (a hack's menu switch). Only offered for packs that have it.
  evolutionOverridesNoTrade: boolean;
  // Show static locations (gifts, fossils, legendaries) on the Encounter tab.
  statics: boolean;
  // Statics don't count towards / trigger the Species Clause (today's fixed
  // behavior). Off = statics are treated like regular routes by the clause.
  staticsExemptFromClause: boolean;
  // Blindflug: hides everything the app would otherwise work out for you -
  // type-effectiveness calculations and move lists/descriptions - so a battle
  // has to be read from memory. The type CHART itself stays, it is reference
  // material rather than an answer. A house rule about how the run is played,
  // so it is a run setting (both players, all devices) and travels in presets.
  blindflug: boolean;
  // Permanent Blindflug: for a run played without any help at all. While on,
  // blindflug reads as on whatever is stored (parseRunSettings forces it), so
  // the header button cannot lift it for a quick peek - not even a stale click
  // from another device. Only switching this rule off in the Rules tab can.
  blindflugPermanent: boolean;
  // Child of blindflug: also hide the Pokémon's own types (every type chip on
  // a Pokémon, the Pokédex's type column, the Team tab's type filter). Only
  // the plain type chart stays. Takes effect while blindflug is on.
  blindflugTypes: boolean;
  // Free team: the run is not a Nuzlocke at all. The Team tab gets a direct
  // "add a Pokemon" button, so a normal playthrough can use the battle scout
  // without entering a route for every catch. Informational like every other
  // toggle - the Encounter tab keeps working, it just is not the only way in.
  freeTeam: boolean;
  // Infinite Fusion only (see CLAUDE.md): a house-rule challenge variant where
  // only fusions with a hand-drawn CDN sprite (as opposed to the algorithmic
  // "generated" fallback) are allowed. The fusion dialog probes the CDN and
  // warns when a chosen pair has none - it never blocks the save, same spirit
  // as every other toggle here.
  customSpritesOnly: boolean;
  // Infinite Fusion only: a catch that was ALREADY a fusion when it was caught
  // (Randomized mode) may be split into its two Pokemon again, exactly as the
  // game allows. Off = that catch stays one unit forever, so one encounter
  // stays one Pokemon. Self-made fusions are unaffected either way.
  wildFusionSplit: boolean;
  // Infinite Fusion only, and only meaningful while speciesClause is on: a
  // wild-caught fusion locks BOTH its species' families (it is two catches,
  // same as a self-made fusion). Off = only the head's family is locked.
  fusionLocksBothFamilies: boolean;
  // Infinite Fusion only: the run uses the game's randomizer with "Fuse
  // everything", so every wild catch is already a fusion and the Encounter
  // tab shows the body picker straight away instead of behind "Caught as a
  // fusion". The randomizer re-rolls its encounter table per save file, which
  // is why this is a rule on the Classic/Remix packs and not a pack of its own.
  randomizerFuseEverything: boolean;
  // HeartGold/SoulSilver only (games whose routes carry region "kanto"): the
  // run goes on to Kanto after the Elite Four. Off = Kanto counts as
  // post-game - collapsed on the Encounter tab, left out of the encounter and
  // Journey progress bars (src/lib/regions.ts).
  includeKanto: boolean;
  // Only packs with routes marked `optional` (Pokémon Odyssey's F.O.E.s and sea
  // bosses): those fixed encounters count as static locations of the run. Off
  // by default - they are left out of the Encounter tab and the progress bars
  // (src/lib/regions.ts). A child of `statics`.
  optionalStatics: boolean;
  // Only gyms and the League set a level cap; rivals and villain bosses stay
  // on the Journey as stations without one (src/lib/levelCapRule.ts). Off =
  // every fight the pack has a level for is a cap. On by default, for runs
  // from before the rule too: until then most packs had no level for those
  // fights anyway.
  capsGymsOnly: boolean;
  // How many levels the rest of the team stays under a cap ("one Pokemon at
  // the cap, the others two below"); 0 = the whole team may reach it. Not a
  // toggle - handled separately from the boolean keys below, like playerNames,
  // but unlike them a house rule, so it travels in presets.
  capTeamOffset: number;
  // Custom SoulLink player names (empty = fall back to the localized
  // "Player 1"/"Player 2"/...). Not a toggle - handled separately from the
  // boolean keys below.
  playerNames: PlayerNames;
  // Whether the run plays a randomized copy of its game: true, false, or null
  // = not answered yet (every run from before the question; the app asks once).
  // Only an unrandomized run is shown what the game data knows - the wild
  // Pokémon of each place and the opponents' teams (showsGameKnowledge).
  // Not a rule but a property of the run, like the player count: handled
  // separately from the boolean keys below and never part of a preset.
  randomized: boolean | null;
  // The Professor Oak Challenge (data/games/<pack>/oak.json): the edition key
  // whose list the run plays, or null for an ordinary run. Chosen when the run
  // is made; with it the Encounter tab shows the edition's list. A property of
  // the run like `randomized`: never inherited, never part of a preset.
  oakEdition: string | null;
};

// Defaults mirror the app's behavior before settings existed, so old runs
// (settingsJson '{}') keep working exactly as they did.
export const DEFAULT_RUN_SETTINGS: RunSettings = {
  speciesClause: true,
  speciesClausePerPlayer: false,
  speciesClauseLinkedLocksAll: false,
  shinyClause: true,
  nicknames: true,
  primaryTypeRule: false,
  evolutionOverridesImpossible: true,
  evolutionOverridesEasier: true,
  evolutionOverridesTimeBased: true,
  evolutionOverridesNoTrade: true,
  statics: true,
  staticsExemptFromClause: true,
  blindflug: false,
  blindflugPermanent: false,
  blindflugTypes: false,
  freeTeam: false,
  customSpritesOnly: false,
  wildFusionSplit: true,
  fusionLocksBothFamilies: true,
  randomizerFuseEverything: false,
  includeKanto: true,
  optionalStatics: false,
  capsGymsOnly: true,
  capTeamOffset: CAP_TEAM_OFFSET_DEFAULT,
  playerNames: { PLAYER1: "", PLAYER2: "", PLAYER3: "", PLAYER4: "" },
  randomized: null,
  oakEdition: null,
};

// What a run with nothing to inherit from (a fresh install, a public
// instance) is created with: the randomizer adjustments off, since most runs
// play an unmodified game. Stored explicitly in the new run's settingsJson
// rather than changed in DEFAULT_RUN_SETTINGS, which is also what every
// existing run without these keys reads - changing it there would switch
// them off in runs that are already being played.
export const NEW_RUN_SETTINGS_JSON = JSON.stringify({
  evolutionOverridesImpossible: false,
  evolutionOverridesEasier: false,
  evolutionOverridesTimeBased: false,
});

// Only the boolean toggles - playerNames, capTeamOffset and randomized are handled separately.
export const RUN_SETTING_KEYS = (
  Object.keys(DEFAULT_RUN_SETTINGS) as (keyof RunSettings)[]
).filter((k) => typeof DEFAULT_RUN_SETTINGS[k] === "boolean") as (keyof RunSettings)[];

// Tolerant parser: unknown keys are dropped, missing/mistyped keys fall back
// to their default, malformed JSON falls back entirely.
export function parseRunSettings(json: string): RunSettings {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { ...DEFAULT_RUN_SETTINGS };
  }
  if (typeof raw !== "object" || raw === null) return { ...DEFAULT_RUN_SETTINGS };

  const settings = { ...DEFAULT_RUN_SETTINGS };
  // Legacy: a single `evolutionOverrides` toggle existed before the split -
  // carry a stored value over to both new toggles (explicit new keys below
  // still win).
  const legacy = (raw as Record<string, unknown>).evolutionOverrides;
  if (typeof legacy === "boolean") {
    settings.evolutionOverridesImpossible = legacy;
    settings.evolutionOverridesEasier = legacy;
  }
  for (const key of RUN_SETTING_KEYS) {
    const value = (raw as Record<string, unknown>)[key];
    if (typeof value === "boolean") (settings[key] as boolean) = value;
  }
  if (settings.blindflugPermanent) settings.blindflug = true;
  settings.capTeamOffset = parseCapTeamOffset((raw as Record<string, unknown>).capTeamOffset);
  settings.playerNames = parsePlayerNames((raw as Record<string, unknown>).playerNames);
  settings.randomized = parseRandomized((raw as Record<string, unknown>).randomized);
  settings.oakEdition = parseOakEdition((raw as Record<string, unknown>).oakEdition);
  return settings;
}

export function parseRandomized(raw: unknown): boolean | null {
  return typeof raw === "boolean" ? raw : null;
}

// An edition key as oak.json writes them (lower case, digits, dashes)
export function parseOakEdition(raw: unknown): string | null {
  return typeof raw === "string" && /^[a-z0-9-]{1,40}$/.test(raw) ? raw : null;
}

// A stored settingsJson with the run's own answers replaced (null removes
// them): the randomizer question and the Oak Challenge edition. A new run
// copies its rules from another run but answers these itself.
export function withRunProperties(
  settingsJson: string,
  randomized: boolean | null,
  oakEdition: string | null = null,
): string {
  let raw: unknown;
  try {
    raw = JSON.parse(settingsJson);
  } catch {
    raw = {};
  }
  const out = typeof raw === "object" && raw !== null && !Array.isArray(raw) ? { ...(raw as Record<string, unknown>) } : {};
  if (randomized === null) delete out.randomized;
  else out.randomized = randomized;
  if (oakEdition === null) delete out.oakEdition;
  else out.oakEdition = oakEdition;
  return JSON.stringify(out);
}

// The encounter tables and opponent teams of the game data: only for a run
// that said it plays the game unrandomized. Unknown shows nothing until the
// question is answered.
export function showsGameKnowledge(settings: Pick<RunSettings, "randomized">): boolean {
  return settings.randomized === false;
}

// Every name falls back to "" on its own, so a stored two-player object reads
// as four names with the last two empty.
export function parsePlayerNames(raw: unknown): PlayerNames {
  const source = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  const name = (key: Player) => {
    const value = source[key];
    return typeof value === "string" ? value.slice(0, PLAYER_NAME_MAX) : "";
  };
  return {
    PLAYER1: name("PLAYER1"),
    PLAYER2: name("PLAYER2"),
    PLAYER3: name("PLAYER3"),
    PLAYER4: name("PLAYER4"),
  };
}

// Max length of a RulePreset name, enforced by the action and the input.
export const PRESET_NAME_MAX = 40;


// Serialize the rules (the boolean toggles and capTeamOffset), for storing in RulePreset.settingsJson.
// playerNames and randomized are deliberately left out: they are the parts of a
// run's settings that are about *that* run, so a preset carrying them would
// rename the players (or flip the randomizer answer) of every run it was applied to. Reading a preset back needs no counterpart -
// parseRunSettings already defaults every missing key, and the caller keeps
// the run's own playerNames.
export function serializePresetSettings(settings: RunSettings): string {
  const out: Record<string, boolean | number> = {};
  for (const key of RUN_SETTING_KEYS) out[key] = settings[key] as boolean;
  out.capTeamOffset = settings.capTeamOffset;
  return JSON.stringify(out);
}

// Which categories of the game pack's evolution overrides the run's evolution
// rules switch on - the argument of getEvolutions/getEvolutionById.
export type EvolutionRuleOptions = {
  gameId: string;
  impossible: boolean;
  easier: boolean;
  timeBased: boolean;
  noTrade: boolean;
};

export function evolutionOptions(gameId: string, settings: RunSettings): EvolutionRuleOptions {
  return {
    gameId,
    impossible: settings.evolutionOverridesImpossible,
    easier: settings.evolutionOverridesEasier,
    timeBased: settings.evolutionOverridesTimeBased,
    noTrade: settings.evolutionOverridesNoTrade,
  };
}
