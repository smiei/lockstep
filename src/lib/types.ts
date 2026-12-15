import type { BattleSet } from "@/lib/battleSet";
import type { EncounterStatus, LinkStatus, Player, RunMode } from "@/generated/prisma/client";
import type { LocalizedNames } from "@/lib/i18n/localize";

export type RunSummary = {
  id: number;
  // What ?run= carries and every action takes - see src/lib/runKey.ts.
  accessKey: string;
  name: string;
  mode: RunMode;
  // SoulLink players (2-4); meaningless for Classic.
  playerCount: number;
  gameId: string;
};

// The shell's "next level cap" card, per listed run: built server-side in the
// root layout (it needs LevelCapProgress and the pack's levelcaps.json), picked
// client-side by the same ?run= resolution the run switcher uses.
export type RunCapSummary = {
  accessKey: string;
  // The first cap in the pack's order that is not ticked off yet - null once
  // every capped fight is done.
  // `team` is the level the rest of the team may reach under it (the run's
  // capTeamOffset), equal to `level` when the rule is 0.
  next: { names: LocalizedNames; location: LocalizedNames; level: number; team: number } | null;
  // The last capped fight won before `next` (the rail's "old cap" line):
  // `team` is that cap less the run's capTeamOffset - the "lower" number the
  // Journey shows beside it. null before the first win.
  previous: { names: LocalizedNames; team: number } | null;
  badges: number;
  badgesTotal: number;
};

// The pack a new run starts on and old backups without a game fall back to
// (games are listed in release order, so it is no longer the first)
export const DEFAULT_GAME_ID = "firered";

// Client-safe slice of data.ts's GameInfo (components can't import data.ts -
// it reads from node:fs), in the order of game.json's sort.
export type GameSummary = {
  id: string;
  names: LocalizedNames;
  // The pack has fusions (Infinite Fusion) - the gear menu credits its
  // outside sources while such a run is open.
  fusion?: boolean;
  // official / romhack / fangame (game.json kind) - the dialog groups by it.
  kind?: "official" | "romhack" | "fangame";
  // A translated ROM hack (game.json textLanguage): its places and trainers are
  // named in that language too, so the "English only" note does not apply.
  translated?: boolean;
  // That translation's language (game.json textLanguage): the New Run page
  // picks a family's version in the page's language by it.
  textLanguage?: string;
  // Versions of one game shown as one card (game.json family/familyNames/
  // variant/variantOrder, src/lib/gameFamilies.ts).
  family?: string;
  familyNames?: LocalizedNames;
  variant?: LocalizedNames;
  variantOrder?: number;
  // game.json generation - the New Run page filters its cover grid by it.
  generation?: number;
  // The game's cover (getGameCover): a file in public/covers on a private
  // instance, the source URL on a public one, or null - GameCover then draws a
  // tile, without ever requesting a picture that is not there.
  cover?: string | null;
};

// Shared by a fusion's host row and its body sub-object - the evolution
// surface a single encounter offers, independent of whether it's the head or
// the body of a fusion.
export type EvolutionOptions = {
  formOptions: { id: number; label: string; summe: number }[];
  evolvesTo: { id: number; name: string; method: string | null; available: boolean }[];
  evolvesFrom: { id: number; name: string } | null;
};

// One Team-tab card. Everywhere but Infinite Fusion that is exactly one
// SoulLink (one route). With fusions it is one fusion GROUP - every link a
// fusion connects, see src/lib/fusionGroups.ts - and every id/position below
// describes the group.
export type SoulLinkView = {
  // The group's first link in route order - what markDead/markAlive/
  // setTeamSlot are called with; they act on the whole group server-side.
  id: number;
  // Every link in the card, in route order. [id] without fusions.
  linkIds: number[];
  routeId: number;
  // All of the group's route names joined with " + ".
  routeName: string;
  // The catalogue number on the group's specimen label (src/lib/routeNumbers.ts):
  // the lowest of its routes'. null when every route is hidden (a free-team
  // member is not a place).
  routeNumber: number | null;
  status: LinkStatus;
  // The lowest team slot the group holds - where its card sits.
  teamPosition: number | null;
  // Every slot the group holds, ascending; more than one while a player has
  // more separate Pokémon in the group than the other (teamSlotsNeeded).
  teamPositions: number[];
  deathPlayer: Player | null;
  deathCause: string | null;
  // The group's battle units: every encounter except donors, which appear as
  // the `body` of their host's entry instead.
  encounters: ({
    id: number;
    player: Player;
    // The route this encounter was caught on - shown on the tile once a card
    // spans several routes.
    routeName: string;
    pokemonId: number;
    // The head's own species name - EncounterMon's fused name when a body is
    // present ("Bulbasaur / Charmander"), otherwise identical to before.
    pokemonName: string;
    // Already gated by the run's `nicknames` rule server-side: null when the
    // rule is off, so display components never need to know about settings.
    nickname: string | null;
    // Fused types/stats when a body is present (see src/lib/encounterMon.ts),
    // otherwise identical to before.
    types: string[];
    summe: number;
    // Highest BST reachable by fully evolving (within the game's dex) -
    // fuses each side's OWN best evolution when a body is present.
    summeMax: number;
    // No rank for a fusion (see CLAUDE.md) - 0 when body is non-null.
    rang: number;
    status: EncounterStatus;
    isStatic: boolean;
    shiny: boolean;
    // The damage-calc battle set (src/lib/battleSet.ts), null when none is
    // stored. A fusion's set is the head's.
    battleSet: BattleSet | null;
    // Infinite Fusion only: this encounter is a fusion HOST when set. The
    // donor keeps its own full evolution surface (it can evolve/revert/change
    // forme independently of the head) - see CLAUDE.md's Infinite Fusion
    // section. null on every other pack, and on an unfused encounter.
    body:
      | (EvolutionOptions & {
          encounterId: number;
          pokemonId: number;
          pokemonName: string;
          // The donor's own route - the fusion is made of two catches.
          routeName: string;
        })
      | null;
  } & EvolutionOptions)[];
};

export type EncounterView = SoulLinkView["encounters"][number];

// Infinite Fusion only: one of a player's own catches that could be fused
// (CAUGHT, link alive, not already part of another fusion in either role).
// Passed once per run to the Team tab's fuse dialog rather than recomputed
// per card, mirroring how pokemonList/teamLinks are already flat lists.
export type FusableEncounter = {
  id: number;
  player: Player;
  pokemonId: number;
  routeName: string;
  pokemonName: string;
};

// One run on the start page (src/lib/runHome.ts builds them server-side).
export type RunOutcome = "won" | "lost";

export type RunHomeCard = {
  accessKey: string;
  name: string;
  gameId: string;
  spriteSet: string;
  mode: RunMode;
  // The players' own names, "" where none was set - one per player.
  players: string[];
  // ISO time of the last change (Run.changedAt); the list is sorted by it.
  changedAt: string;
  // How the run ended, set on the start page; null while it is played.
  outcome: RunOutcome | null;
  // ISO time the outcome was set (the Hall of Fame label shows it).
  outcomeAt: string | null;
  routesDone: number;
  routesTotal: number;
  badges: number;
  badgesTotal: number;
  nextCap: RunCapSummary["next"];
  deaths: number;
  // The living team in slot order, each slot a link with every player's
  // Pokémon in player order; a fusion carries its body. A won run fills its
  // free slots with the Pokémon that fell in its last fight (`fallen`).
  team: { pokemonId: number; bodyId: number | null; fallen: boolean }[][];
};
