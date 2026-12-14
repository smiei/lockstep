// HeartGold/SoulSilver's second region. Its routes and level caps carry
// `region: "kanto"`, and the run's includeKanto rule decides what that means:
// on, Kanto is part of the run (its own section on the Encounter tab, counted
// in both progress bars); off, it is post-game like the roaming legendaries.
// Client-safe and pure, so the pages and the Encounter tab share one rule.
import type { LevelCap, Region } from "@/lib/data";
import { applyCapRule } from "@/lib/levelCapRule";

type RegionRule = { includeKanto: boolean; optionalStatics?: boolean };
type CapRule = RegionRule & { capsGymsOnly: boolean };

function excluded(region: Region | undefined, rule: RegionRule): boolean {
  return region === "kanto" && !rule.includeKanto;
}

// The run's routes with an excluded region turned into post-game, which is
// all the Encounter tab and computeRouteProgress need to know about it.
// Routes marked `optional` (fixed encounters a pack offers as a house rule, like
// Pokémon Odyssey's F.O.E.s) are left out unless the run's optionalStatics rule
// takes them in.
export function applyRegionRule<T extends { region?: Region; postgame?: boolean; optional?: boolean }>(
  routes: T[],
  rule: RegionRule,
): T[] {
  return routes
    .filter((route) => !route.optional || rule.optionalStatics === true)
    .map((route) => (excluded(route.region, rule) ? { ...route, postgame: true } : route));
}

// Whether a game has optional static locations - the rule only shows for those.
export function hasOptionalStatics(routes: { optional?: boolean }[]): boolean {
  return routes.some((route) => route.optional === true);
}

// The boss fights the run plays - what the Journey progress bar counts - with
// the levels the run's cap rule leaves them (src/lib/levelCapRule.ts): the
// "next cap" of every consumer is the first of these that still has a level.
export function levelCapsInRun<
  T extends Pick<LevelCap, "badge" | "location" | "kind" | "max_level" | "region">,
>(caps: T[], rule: CapRule): T[] {
  return applyCapRule(
    caps.filter((cap) => !excluded(cap.region, rule)),
    rule,
  );
}

// Whether a game has a second region at all - the rule only shows for those.
export function hasKanto(routes: { region?: Region }[]): boolean {
  return routes.some((route) => route.region === "kanto");
}
