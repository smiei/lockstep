// The Overview's team score: one player's team rated 0-100 from three parts,
// plus (where the pack knows the opponents) a rating against the next
// level-cap fight. A rough guide, not a battle simulation: it reads base
// stats and types only - no levels, abilities or items. Pure and
// client-safe; overview/page.tsx feeds it.
import {
  computeDefenseMultipliers,
  singleTypeMultiplier,
  type EffectivenessTable,
} from "@/lib/effectiveness";

export const TEAM_SIZE_FOR_SCORE = 6;

// Base stat total per team slot mapped onto 0-100: 200 (a Caterpie) is 0, 550
// (a strong fully evolved Pokémon) is 100, so an early team of first stages
// still reads as a start rather than nothing. Empty slots count as 0, so a
// team of four cannot score like a full one.
const BST_FLOOR = 200;
const BST_TOP = 550;

// How much each part weighs in the total.
const WEIGHTS = { strength: 0.35, defense: 0.3, offense: 0.35 } as const;

export type ScoreMember = { types: string[] };

export type TeamScore = {
  total: number;
  strength: number;
  defense: number;
  // null for a pack without learnset data (Infinite Fusion): the total is
  // then made of the other two parts.
  offense: number | null;
  // Attacking types that more team members are weak to than resist them (at
  // least two weak): the team's shared weaknesses.
  sharedWeaknesses: string[];
};

const clamp100 = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

// A multiplier as points: super effective 1, neutral 0.5, resisted/immune 0.
function hitPoints(multiplier: number): number {
  if (multiplier >= 2) return 1;
  if (multiplier >= 1) return 0.5;
  return 0;
}

// What one attack type does to a defender with all of its types.
const typesMultiplier = (table: EffectivenessTable, attack: string, defender: readonly string[]) =>
  defender.reduce((product, type) => product * singleTypeMultiplier(table, attack, type), 1);

const bestMultiplier = (table: EffectivenessTable, attacks: readonly string[], defender: readonly string[]) =>
  attacks.reduce((best, attack) => Math.max(best, typesMultiplier(table, attack, defender)), 0);

// Offence points per defender. Full points need two team members with a
// super-effective hit (one answer can be asleep, fainted or outsped); a lone
// answer, a neutral hit and nothing are worth less. With a single answer
// already worth everything, any team with a few learnable move types used to
// read 100.
const OFFENSE_POINTS = { twoAnswers: 1, oneAnswer: 0.6, neutral: 0.25 } as const;

// The offence part, 0-100: per Pokémon the game has (with both of its
// types: a Steel/Flying shrugs off Fighting and Ground alike), how many team
// members hit it super-effectively. Each species counts once, so the score
// follows what the run actually meets rather than every thinkable pair.
export function computeOffense(
  table: EffectivenessTable,
  // Per team member, the types of its damaging moves.
  memberAttackTypes: readonly (readonly string[])[],
  // The type lists of the game's Pokémon (the pack's own dex and typing).
  defenders: readonly (readonly string[])[],
): number {
  if (defenders.length === 0 || memberAttackTypes.every((types) => types.length === 0)) return 0;
  const all = [...new Set(memberAttackTypes.flat())];
  let points = 0;
  for (const defender of defenders) {
    const answers = memberAttackTypes.filter((types) => bestMultiplier(table, types, defender) >= 2).length;
    points +=
      answers >= 2
        ? OFFENSE_POINTS.twoAnswers
        : answers === 1
          ? OFFENSE_POINTS.oneAnswer
          : bestMultiplier(table, all, defender) >= 1
            ? OFFENSE_POINTS.neutral
            : 0;
  }
  return clamp100((points / defenders.length) * 100);
}

export function computeTeamScore(
  table: EffectivenessTable,
  members: readonly ScoreMember[],
  // The team's base stat total (the run sheet's figure: a fusion's is the
  // fused one).
  teamBst: number,
  // Per team member (same order as `members`), the types of the damaging
  // moves it has or can have by now; null = unknown (no move data).
  memberAttackTypes: readonly (readonly string[])[] | null,
  gameTypes: readonly string[],
  // The type lists of the game's Pokémon; empty = every single type once.
  defenders: readonly (readonly string[])[] = [],
): TeamScore {
  const team = members.slice(0, TEAM_SIZE_FOR_SCORE);
  const perSlot = teamBst / TEAM_SIZE_FOR_SCORE;
  const strength = clamp100(((perSlot - BST_FLOOR) / (BST_TOP - BST_FLOOR)) * 100);

  // Defence: per attacking type, does someone resist it, and is the team
  // more weak to it than resistant?
  const multipliers = team.map((m) => computeDefenseMultipliers(table, m.types, [...gameTypes]));
  let resisted = 0;
  const sharedWeaknesses: string[] = [];
  for (const attack of gameTypes) {
    const weak = multipliers.filter((row) => row[attack] > 1).length;
    const resist = multipliers.filter((row) => row[attack] < 1).length;
    if (resist > 0) resisted++;
    if (weak >= 2 && weak > resist) sharedWeaknesses.push(attack);
  }
  const defense =
    team.length === 0
      ? 0
      : clamp100(((resisted / gameTypes.length) * 0.5 + (1 - sharedWeaknesses.length / gameTypes.length) * 0.5) * 100);

  const offense =
    memberAttackTypes === null
      ? null
      : computeOffense(
          table,
          memberAttackTypes.slice(0, TEAM_SIZE_FOR_SCORE),
          defenders.length > 0 ? defenders : gameTypes.map((type) => [type]),
        );

  const total =
    offense === null
      ? clamp100((strength * WEIGHTS.strength + defense * WEIGHTS.defense) / (WEIGHTS.strength + WEIGHTS.defense))
      : clamp100(strength * WEIGHTS.strength + defense * WEIGHTS.defense + offense * WEIGHTS.offense);
  return { total, strength, defense, offense, sharedWeaknesses };
}

export type BossMon = {
  pokemonId: number;
  types: string[];
  // The types its damaging moves have; empty = moves unknown, its own types
  // stand in (most Pokémon attack with their own types).
  moveTypes: string[];
};

export type BossScore = {
  score: number;
  // Opponents the team has no super-effective answer to.
  hardMonIds: number[];
};

// Against one opponent team: per opponent, can the team hit it hard (half the
// points), and how many team members take no super-effective hit from it
// (the other half)?
export function computeBossScore(
  table: EffectivenessTable,
  members: readonly ScoreMember[],
  attackTypes: readonly string[],
  boss: readonly BossMon[],
): BossScore | null {
  const team = members.slice(0, TEAM_SIZE_FOR_SCORE);
  if (boss.length === 0 || team.length === 0) return null;
  let sum = 0;
  const hardMonIds: number[] = [];
  for (const mon of boss) {
    const best = attackTypes.reduce(
      (m, attack) => Math.max(m, mon.types.reduce((p, def) => p * singleTypeMultiplier(table, attack, def), 1)),
      0,
    );
    if (best < 2) hardMonIds.push(mon.pokemonId);
    const threats = mon.moveTypes.length > 0 ? mon.moveTypes : mon.types;
    const safe = team.filter((member) =>
      threats.every((attack) => member.types.reduce((p, def) => p * singleTypeMultiplier(table, attack, def), 1) <= 1),
    ).length;
    sum += hitPoints(best) * 0.5 + (safe / team.length) * 0.5;
  }
  return { score: clamp100((sum / boss.length) * 100), hardMonIds };
}
