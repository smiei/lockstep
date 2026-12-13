import { readFileSync, readdirSync, existsSync } from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import {
  getEvolutionById,
  getEvolutionOverrideCategories,
  withGameEvolutions,
  type EvolutionEntry,
  type EvolutionOverride,
} from "@/lib/data";
import { formatEvolutionMethod } from "@/lib/evolutionMethods";

// A pack's "game" evolution entries: how that game itself evolves a Pokémon
// (a ROM hack's own changes, read from its game data). They always apply, have no
// rule switch, and may add an edge the shared table lacks.
const root = path.join(__dirname, "..", "..", "..");
const allOff = { impossible: false, easier: false, timeBased: false, noTrade: false };

describe("game evolutions", () => {
  it("apply in their pack whatever the randomizer switches say", () => {
    for (const options of [{}, allOff]) {
      expect(getEvolutionById(65, { gameId: "renegade-platinum", ...options })?.method).toEqual({ kind: "level", level: 36 });
    }
    // and only there: vanilla Platinum keeps Kadabra's trade
    expect(getEvolutionById(65, { gameId: "platinum", ...allOff })?.method).toEqual({ kind: "trade" });
  });

  it("never show up as a rule switch", () => {
    expect(getEvolutionOverrideCategories("renegade-platinum")).toEqual([]);
    expect(getEvolutionOverrideCategories("platinum")).not.toContain("game");
  });

  it("swap the method of an existing edge and add a missing one", () => {
    const table: EvolutionEntry[] = [
      { id: 1, evolvesFrom: null, evolvesTo: [2], method: null },
      { id: 2, evolvesFrom: 1, evolvesTo: [], method: { kind: "level", level: 16 } },
      { id: 3, evolvesFrom: 1, evolvesTo: [], method: { kind: "trade" } },
    ];
    table[0].evolvesTo.push(3);
    const changes: EvolutionOverride[] = [
      { from: 1, to: 2, method: { kind: "level", level: 12 }, category: "game" },
      // re-parented: 3 now comes from 2, no longer from 1
      { from: 2, to: 3, method: { kind: "item", item: "moon-stone" }, category: "game" },
      // a species the table has no entry for
      { from: 3, to: 4, method: { kind: "level", level: 40 }, category: "game" },
    ];
    const out = new Map(withGameEvolutions(table, changes).map((e) => [e.id, e]));
    expect(out.get(2)?.method).toEqual({ kind: "level", level: 12 });
    expect(out.get(1)?.evolvesTo).toEqual([2]);
    expect(out.get(2)?.evolvesTo).toEqual([3]);
    expect(out.get(3)).toMatchObject({ evolvesFrom: 2, evolvesTo: [4], method: { kind: "item", item: "moon-stone" } });
    expect(out.get(4)).toMatchObject({ evolvesFrom: 3, evolvesTo: [] });
    // the input is left alone
    expect(table[0].evolvesTo).toEqual([2, 3]);
  });

  it("name every item they use in every language", () => {
    const missing: string[] = [];
    for (const id of readdirSync(path.join(root, "data", "games"))) {
      const file = path.join(root, "data", "games", id, "evolution-overrides.json");
      if (!existsSync(file)) continue;
      for (const entry of JSON.parse(readFileSync(file, "utf-8")) as EvolutionOverride[]) {
        const item = "item" in entry.method ? entry.method.item : undefined;
        if (!item) continue;
        for (const lang of ["de", "en", "fr", "es", "it"] as const) {
          const label = formatEvolutionMethod(entry.method, lang) ?? "";
          if (label.includes(item)) missing.push(`${id}: ${item} (${lang})`);
        }
      }
    }
    expect([...new Set(missing)]).toEqual([]);
  });
});

// A game's own option to evolve trade evolutions without trading (the German
// Modern Emerald translation's "Ohne Tausch"): its own rule switch, offered
// only where a pack has it.
describe("no-trade evolutions", () => {
  it("apply while the switch is on and leave the trade otherwise", () => {
    for (const gameId of ["modern-emerald-de", "modern-emerald-hard-de"]) {
      expect(getEvolutionById(65, { gameId, ...allOff, noTrade: true })?.method).toEqual({ kind: "level", level: 37 });
      expect(getEvolutionById(208, { gameId, ...allOff, noTrade: true })?.method).toEqual({ kind: "levelHeld", item: "metal-coat" });
      expect(getEvolutionById(65, { gameId, ...allOff })?.method).toEqual({ kind: "trade" });
    }
    // the English packs have no such option
    expect(getEvolutionById(65, { gameId: "modern-emerald", noTrade: true })?.method).toEqual({ kind: "trade" });
  });

  it("show up as a switch only in the packs that have them", () => {
    expect(getEvolutionOverrideCategories("modern-emerald-de")).toEqual(["noTrade"]);
    expect(getEvolutionOverrideCategories("modern-emerald")).toEqual([]);
    // Soullink mode turns the option on for good: no switch, always applied
    expect(getEvolutionOverrideCategories("modern-emerald-de-soullink")).toEqual([]);
  });

  it("always apply in Modern Emerald's Soullink mode", () => {
    const gameId = "modern-emerald-de-soullink";
    for (const options of [{ gameId, ...allOff }, { gameId, ...allOff, noTrade: true }]) {
      expect(getEvolutionById(65, options)?.method).toEqual({ kind: "level", level: 37 }); // Alakazam
      expect(getEvolutionById(94, options)?.method).toEqual({ kind: "level", level: 37 }); // Gengar
      expect(getEvolutionById(208, options)?.method).toEqual({ kind: "levelHeld", item: "metal-coat" }); // Steelix
      expect(getEvolutionById(474, options)?.method).toEqual({ kind: "levelHeld", item: "up-grade" }); // Porygon-Z: Modern Emerald uses the Up-Grade again
      expect(getEvolutionById(368, options)?.method).toEqual({ kind: "levelHeld", item: "deep-sea-scale" }); // Gorebyss
    }
  });
});
