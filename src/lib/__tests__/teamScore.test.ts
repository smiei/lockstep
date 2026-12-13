import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { GEN3_TYPES, type EffectivenessTable } from "@/lib/effectiveness";
import { computeBossScore, computeOffense, computeTeamScore } from "@/lib/teamScore";

// The real Gen 3-5 chart, so the expectations read like the games.
const table = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data/effectiveness.json"), "utf8")) as EffectivenessTable;

const mon = (bst: number, ...types: string[]) => ({ bst, types });
const singles = GEN3_TYPES.map((type) => [type]);
const bstOf =(team: { bst: number }[]) => team.reduce((sum, m) => sum + m.bst, 0);
// `attack`: per team member, the types of its damaging moves.
const score = (team: ReturnType<typeof mon>[], attack: string[][]) => computeTeamScore(table, team, bstOf(team), attack, GEN3_TYPES);

describe("computeTeamScore", () => {
  it("scores an empty team 0", () => {
    const s = score([], []);
    expect(s).toMatchObject({ total: 0, strength: 0, defense: 0, offense: 0 });
  });

  it("counts empty slots against the strength", () => {
    const full = score(Array.from({ length: 6 }, () => mon(500, "normal")), []);
    const half = score(Array.from({ length: 3 }, () => mon(500, "normal")), []);
    expect(full.strength).toBe(86);
    expect(half.strength).toBe(14);
  });

  it("finds shared weaknesses and resisted types", () => {
    const s = score([mon(400, "fire"), mon(400, "fire", "flying"), mon(400, "water")], []);
    expect(s.sharedWeaknesses).toContain("water");
    expect(s.sharedWeaknesses).toContain("rock");
    expect(s.sharedWeaknesses).not.toContain("grass");
  });

  it("rates the offence from the attack types", () => {
    const narrow = score([mon(400, "normal")], [["normal"]]);
    const wide = score([mon(400, "normal")], [["ground", "ice", "fighting", "fire"]]);
    expect(narrow.offense!).toBeLessThan(wide.offense!);
  });

  it("wants two answers per opponent for full offence", () => {
    const wide = ["water", "ground", "ice", "fighting", "fire", "electric", "grass", "rock", "dark", "flying"];
    const alone = computeOffense(table, [wide], singles);
    const twice = computeOffense(table, [wide, wide], singles);
    expect(alone).toBe(60);
    expect(twice).toBe(100);
  });

  it("judges each opponent with both of its types", () => {
    // Fighting and Ground hit Steel and Rock hard, but Skarmory (Steel/Flying)
    // is immune to Ground and takes Fighting only neutrally (2 x 1/2).
    const team = [["fighting", "ground"], ["fighting", "ground"]];
    expect(computeOffense(table, team, [["steel"]])).toBe(100);
    expect(computeOffense(table, team, [["steel", "flying"]])).toBe(25);
    expect(computeOffense(table, [["ground"], ["ground"]], [["steel", "flying"]])).toBe(0);
  });

  it("counts every Pokémon of the game once, so common pairs weigh more", () => {
    const team = [["electric"], ["electric"]];
    // Two Water Pokémon and one Ground: Electric covers two of three.
    expect(computeOffense(table, team, [["water"], ["water"], ["ground"]])).toBe(67);
  });

  it("is 0 without damaging moves or opponents", () => {
    expect(computeOffense(table, [[], []], singles)).toBe(0);
    expect(computeOffense(table, [["fire"]], [])).toBe(0);
  });

  it("leaves the offence out when the pack has no move data", () => {
    const s = computeTeamScore(table, [mon(400, "normal")], 3600, null, GEN3_TYPES);
    expect(s.offense).toBeNull();
    expect(s.strength).toBe(100);
    expect(s.total).toBeGreaterThan(50);
  });

  it("stays within 0-100", () => {
    const s = score(Array.from({ length: 6 }, () => mon(720, "steel", "ghost")), Array.from({ length: 6 }, () => [...GEN3_TYPES]));
    expect(s.total).toBeLessThanOrEqual(100);
    expect(s.strength).toBe(100);
  });
});

describe("computeBossScore", () => {
  const boss = [
    { pokemonId: 74, types: ["rock", "ground"], moveTypes: ["rock"] },
    { pokemonId: 95, types: ["rock", "ground"], moveTypes: ["rock", "ground"] },
  ];

  it("is high for a water team against a rock gym", () => {
    const s = computeBossScore(table, [mon(400, "water"), mon(400, "water")], ["water"], boss)!;
    expect(s.hardMonIds).toEqual([]);
    expect(s.score).toBeGreaterThanOrEqual(90);
  });

  it("is low for a fire team without answers, naming the hard opponents", () => {
    const s = computeBossScore(table, [mon(400, "fire"), mon(400, "fire", "flying")], ["fire", "normal"], boss)!;
    expect(s.hardMonIds).toEqual([74, 95]);
    expect(s.score).toBeLessThan(30);
  });

  it("uses the opponent's own types when its moves are unknown", () => {
    // Grass hits it hard (half the points), but its water hits the fire member.
    const s = computeBossScore(table, [mon(400, "fire")], ["grass"], [{ pokemonId: 7, types: ["water"], moveTypes: [] }])!;
    expect(s.score).toBe(50);
  });

  it("has nothing to say without a team or an opponent", () => {
    expect(computeBossScore(table, [], ["water"], boss)).toBeNull();
    expect(computeBossScore(table, [mon(400, "water")], ["water"], [])).toBeNull();
  });
});
