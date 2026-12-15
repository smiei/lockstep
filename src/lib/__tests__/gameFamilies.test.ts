import { describe, expect, it } from "vitest";
import { getGameSummaries } from "@/lib/data";
import { cardOf, defaultVariant, groupGameFamilies, variantLabel } from "@/lib/gameFamilies";
import type { GameSummary } from "@/lib/types";

const n = (s: string) => ({ de: s, en: s });
const game = (id: string, extra: Partial<GameSummary> = {}): GameSummary => ({ id, names: n(id), kind: "romhack", ...extra });

describe("groupGameFamilies", () => {
  const games = [
    game("plain"),
    game("hack-hard", { family: "hack", variant: n("Hard"), variantOrder: 1 }),
    game("other"),
    game("hack", { family: "hack", variant: n("Normal"), variantOrder: 0 }),
    game("hack-de", { family: "hack", variant: n("Deutsch"), variantOrder: 2, textLanguage: "de" }),
  ];
  const cards = groupGameFamilies(games);

  it("makes one card per family, at its first game's place", () => {
    expect(cards.map((c) => c.key)).toEqual(["plain", "hack", "other"]);
  });

  it("lists a family's versions in variantOrder and names the card after the first", () => {
    const hack = cards[1];
    expect(hack.members.map((g) => g.id)).toEqual(["hack", "hack-hard", "hack-de"]);
    expect(hack.names.en).toBe("hack");
  });

  it("prefers familyNames for the card's name", () => {
    const [card] = groupGameFamilies([
      game("x-v2", { family: "x", variant: n("v2"), familyNames: n("X") }),
      game("x-v1", { family: "x", variant: n("v1"), variantOrder: 1 }),
    ]);
    expect(card.names.en).toBe("X");
  });

  it("picks the page language's version, else the first untranslated one", () => {
    const hack = cards[1];
    expect(defaultVariant(hack, "de").id).toBe("hack-de");
    expect(defaultVariant(hack, "en").id).toBe("hack");
    expect(defaultVariant(hack, "fr").id).toBe("hack");
  });

  it("labels a version by its variant, finds a game's card", () => {
    expect(variantLabel(games[1], "en")).toBe("Hard");
    expect(variantLabel(games[0], "en")).toBe("plain");
    expect(cardOf(cards, "hack-de")?.key).toBe("hack");
    expect(cardOf(cards, "nope")).toBeUndefined();
  });
});

describe("families of the repository's packs", () => {
  const summaries = getGameSummaries();
  const cards = groupGameFamilies(summaries).filter((card) => card.members[0].family);

  it("has the expected families", () => {
    expect(Object.fromEntries(cards.map((c) => [c.key, c.members.length]))).toMatchObject({
      "modern-emerald": 5,
      gaia: 2,
      unbound: 2,
      "heart-and-soul": 2,
      "pokemon-odyssey": 2,
      "blazing-emerald": 2,
      "blaze-black-2-volt-white-2-redux": 2,
      "infinite-fusion": 2,
    });
  });

  for (const card of cards) {
    it(`${card.key}: versions share kind and generation, with distinct places and labels`, () => {
      expect(card.members.length).toBeGreaterThanOrEqual(2);
      expect(new Set(card.members.map((g) => g.kind)).size).toBe(1);
      expect(new Set(card.members.map((g) => g.generation)).size).toBe(1);
      expect(new Set(card.members.map((g) => g.variantOrder)).size).toBe(card.members.length);
      for (const lang of ["de", "en", "fr", "es", "it"] as const) {
        expect(new Set(card.members.map((g) => variantLabel(g, lang))).size).toBe(card.members.length);
      }
      // a translation is never what an English page picks
      expect(defaultVariant(card, "en").textLanguage).toBeUndefined();
    });
  }
});
