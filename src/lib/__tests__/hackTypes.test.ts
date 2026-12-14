import { describe, it, expect } from "vitest";
import { ALL_TYPES, getTypesForChart, singleTypeMultiplier, type EffectivenessTable } from "@/lib/effectiveness";
import { TYPE_COLORS, TYPE_LABELS, typeChipStyle, contrastRatio } from "@/lib/pokemonTypes";

// A ROM hack's own type (Pokémon Odyssey's Aether) lives only in that pack's
// type-chart.json: it is listed exactly when the chart names it.
const withAether: EffectivenessTable = {
  Aether: { Gift: 2, Unlicht: 2, Aether: 0.5 },
  Gift: { Aether: 0.5 },
};

describe("hack-own types", () => {
  it("lists Aether only for a chart that names it", () => {
    expect(getTypesForChart(withAether, 3)).toContain("aether");
    expect(getTypesForChart({ Gift: { Boden: 2 } }, 3)).not.toContain("aether");
  });

  it("puts Aether after the generation's own types and keeps Fairy out of a Gen 3 chart", () => {
    const types = getTypesForChart(withAether, 3);
    expect(types.at(-1)).toBe("aether");
    expect(types).not.toContain("fairy");
  });

  it("reads Aether's matchups from the pack chart", () => {
    expect(singleTypeMultiplier(withAether, "poison", "aether")).toBe(2);
    expect(singleTypeMultiplier(withAether, "aether", "poison")).toBe(0.5);
    expect(singleTypeMultiplier(withAether, "fire", "aether")).toBe(1);
  });

  it("has a label in every language and a readable chip", () => {
    for (const labels of Object.values(TYPE_LABELS)) expect(labels.aether).toBe("Aether");
    expect(TYPE_COLORS.aether).toBeDefined();
    const chip = typeChipStyle("aether");
    expect(contrastRatio(chip.backgroundColor, chip.color)).toBeGreaterThanOrEqual(4.5);
  });

  it("offers every type, Fairy and Aether included, in the type filter list", () => {
    expect(ALL_TYPES).toEqual(expect.arrayContaining(["fairy", "aether", "dark"]));
  });
});
