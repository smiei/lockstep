// Versions of one game - a translation, a difficulty, a mode, another hack
// version - are separate packs with their own ids (a run keeps the one it was
// made with). The New Run page shows them as ONE card with a version list:
// game.json `family` is the shared key, `variant` a version's label,
// `variantOrder` its place (the plain English one, or the newest, first).
// Client-safe: pure functions over GameSummary.
import { localizeName } from "@/lib/i18n/localize";
import type { LocalizedNames } from "@/lib/i18n/localize";
import type { Lang } from "@/lib/i18n/dictionary";
import type { GameSummary } from "@/lib/types";

export type GameCard = {
  // The family key, or the game id of a game without versions.
  key: string;
  // The card's name: a version's `familyNames`, else the first version's name.
  names: LocalizedNames;
  // Every version, in their list order (one entry for a plain game).
  members: GameSummary[];
};

// Cards in the order of each card's first game in `games` (the page's game
// order), the members of a family in `variantOrder`, ties in game order.
export function groupGameFamilies(games: readonly GameSummary[]): GameCard[] {
  const cards: GameCard[] = [];
  const byFamily = new Map<string, GameCard>();
  for (const game of games) {
    if (!game.family) {
      cards.push({ key: game.id, names: game.names, members: [game] });
      continue;
    }
    const card = byFamily.get(game.family);
    if (card) card.members.push(game);
    else {
      const created: GameCard = { key: game.family, names: game.names, members: [game] };
      byFamily.set(game.family, created);
      cards.push(created);
    }
  }
  for (const card of byFamily.values()) {
    card.members = card.members
      .map((game, index) => ({ game, index }))
      .sort((a, b) => (a.game.variantOrder ?? 0) - (b.game.variantOrder ?? 0) || a.index - b.index)
      .map(({ game }) => game);
    card.names = card.members.find((game) => game.familyNames)?.familyNames ?? card.members[0].names;
  }
  return cards;
}

// The version a click on the card picks: the first in the page's language
// (a translation), else the first untranslated one, else the first.
export function defaultVariant(card: GameCard, lang: Lang): GameSummary {
  return (
    card.members.find((game) => game.textLanguage === lang) ??
    card.members.find((game) => !game.textLanguage) ??
    card.members[0]
  );
}

// A version's label for the version list (its `variant`, else its name).
export function variantLabel(game: GameSummary, lang: Lang): string {
  return localizeName(game.variant ?? game.names, lang);
}

// The card that holds a game, if any.
export function cardOf(cards: readonly GameCard[], gameId: string): GameCard | undefined {
  return cards.find((card) => card.members.some((game) => game.id === gameId));
}
