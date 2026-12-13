import {
  getEvolutions,
  getGameOrDefault,
  getGameCover,
  getLevelCaps,
} from "@/lib/data";
import {
  getEffectivenessForGame,
  getPokemonByIdForGame,
  getPokemonListForGame,
  getAttackTypesForGame,
  getLearnsetForGame,
  getMovesForGame,
  getTrainersForGame,
  isInDex,
} from "@/lib/gameData";
import { computeBossScore, computeTeamScore, type BossMon } from "@/lib/teamScore";
import { visibleTrainers } from "@/lib/battleKnowledge";
import { runStarters } from "@/lib/knowledgeData";
import { displayNameWithForm } from "@/lib/forms";
import { evolutionItemSteps } from "@/lib/evolutionItems";
import { itemLabel } from "@/lib/evolutionMethods";
import { teamOffensiveCoverage } from "@/lib/effectiveness";
import { attackTypesAtLevel } from "@/lib/learnset";
import { parseBattleSet } from "@/lib/battleSet";
import { resolveEncounterMon } from "@/lib/encounterMon";
import { failedRouteIdsOf, formedLinks, groupSoulLinks, isFoldedDonor, teamLinkIds } from "@/lib/fusionGroups";
import { evolutionOptions, showsGameKnowledge } from "@/lib/runSettings";
import { donorsByHost, encounterMonDepsFor, getDefeatedCapIds, movepoolResolver, teamsOf } from "@/lib/runPage";
import { computeLevelCapProgress, computeRouteProgress, eliteFourIndex } from "@/lib/progress";
import { applyRegionRule, levelCapsInRun } from "@/lib/regions";
import { effectiveDeathCapId } from "@/lib/deathPoint";
import { prisma } from "@/lib/prisma";
import { resolveRunId } from "@/lib/runs";
import { comparePlayers } from "@/lib/players";
import { getRoutesForRun } from "@/lib/runRoutes";
import { getLang } from "@/lib/i18n/getLang";
import { tabMetadata } from "@/lib/pageMetadata";
import { localizeName, pokemonName, routeName } from "@/lib/i18n/localize";
import { EncounterStatus, LinkStatus, Player, RunMode } from "@/generated/prisma/client";
import { RunProviders } from "@/components/RunProviders";
import { RunLanding } from "@/components/RunLanding";
import {
  OverviewView,
  type OverviewBadge,
  type OverviewDeathTally,
  type OverviewEvolutionItems,
  type OverviewMemorialEntry,
  type OverviewStats,
  type OverviewTeamScore,
} from "@/components/OverviewView";

export const dynamic = "force-dynamic";

export const generateMetadata = tabMetadata("overview");

// Attack-type coverage below the first level cap (no cap defeated yet) is
// judged against a starter-level team, not an empty one.
const FALLBACK_LEVEL = 5;

export default async function OverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ run?: string }>;
}) {
  const { run } = await searchParams;
  const resolvedRun = await resolveRunId(run);
  if (!resolvedRun) return <RunLanding />;
  const { runId, runKey, mode, players, gameId, settings } = resolvedRun;
  const game = getGameOrDefault(gameId);
  const lang = await getLang();

  // A link only forms if EVERY player catches. If a route has a Fled/Killed
  // encounter, the link never formed - the surviving catch is boxed and any
  // "dead" mark on it must NOT count as a death or show in the Memorial
  // (mirrors what the Pokémon tab hides). Classic runs never hide anything.
  //
  // Read unfiltered (any status, every player): the route-progress bar counts
  // a route "done" once every player slot has an entry at all, same as the
  // Tracker tab, regardless of whether a link ever formed.
  const allEncounters = await prisma.encounter.findMany({ where: { runId } });
  const failedRouteIds = failedRouteIdsOf(mode, allEncounters);

  // Ordered by the route's position in routes.json, not by route id: ids are
  // frozen while the array order is the display order and gets reshuffled, so
  // sorting by id would list the Memorial in a stale order (see the same note
  // in links/page.tsx). Routes no longer in the pack sort last.
  const routes = await getRoutesForRun(runId, gameId);
  const routeById = new Map(routes.map((route) => [route.id, route]));
  const routeOrder = new Map(routes.map((r, i) => [r.id, i]));
  const soulLinks = formedLinks(
    await prisma.soulLink.findMany({
      where: { runId },
      include: { encounters: true },
    }),
    failedRouteIds,
  ).sort(
    (a, b) =>
      (routeOrder.get(a.routeId) ?? Number.MAX_SAFE_INTEGER) -
      (routeOrder.get(b.routeId) ?? Number.MAX_SAFE_INTEGER),
  );
  const evoOptions = evolutionOptions(gameId, settings);

  // Read before the team loop below: it decides whether a forme keeps its own
  // movepool or falls back to its species.
  const learnset = getLearnsetForGame(game);

  // Infinite Fusion: a fusion is two encounters, and its group's team slot can
  // sit on either route's link (see src/lib/fusionGroups.ts) - so "on the
  // team" is asked of the group, a donor is folded into its host, and a host's
  // name/types/BST are the fused ones. All of this is a no-op without fusions.
  const encounterMonDeps = encounterMonDepsFor(game, evoOptions, lang);
  const aliveLinks = soulLinks.filter((link) => link.status !== LinkStatus.DEAD);
  const onTeamLinkIds = teamLinkIds(aliveLinks);
  const visibleEncounterIds = new Set(soulLinks.flatMap((link) => link.encounters.map((e) => e.id)));
  const donorByHostId = donorsByHost(allEncounters);

  // --- Team (alive + on a slot) per player: defensive + offensive coverage.
  const teams = teamsOf(
    aliveLinks.filter((link) => onTeamLinkIds.has(link.id)),
    players,
    {
      visibleEncounterIds,
      donorByHostId,
      deps: encounterMonDeps,
      movepoolOf: movepoolResolver(game, learnset),
    },
  );

  // Level caps: last earned cap + the next one (computed early - the
  // offensive-gap coverage below is judged against the team's current cap,
  // not their theoretical level-100 moveset).
  const defeatedIds = await getDefeatedCapIds(runId);
  const levelCapItems = getLevelCaps(gameId).map((cap) => ({
    ...cap,
    defeated: defeatedIds.has(cap.id),
  }));
  // The fights the run plays: a Kanto it leaves out has no next cap, no
  // badges and no share of the progress bar.
  const runCapItems = levelCapsInRun(levelCapItems, settings);
  const caps = runCapItems.filter((c) => c.max_level !== null);
  const capCurrent = caps.filter((c) => defeatedIds.has(c.id)).at(-1)?.max_level ?? null;
  const nextCapEntry = caps.find((c) => !defeatedIds.has(c.id)) ?? null;
  const capNext = nextCapEntry?.max_level ?? null;

  // Progress bars (Encounter tab's + Journey tab's), mirrored at the top of
  // the Overview tab.
  const routeProgress = computeRouteProgress(
    applyRegionRule(routes, settings),
    allEncounters,
    players,
    settings.statics,
  );
  const levelCapProgress = computeLevelCapProgress(runCapItems);
  const levelCapMarkerAt = eliteFourIndex(levelCapItems);

  // Gym badges: every level-cap entry that awards one, generation-specific
  // icon (data/badges.json + scripts/download-badges.mjs), earned ones shown
  // normally and the rest grayed out but still visible.
  const badges: OverviewBadge[] = runCapItems
    .filter((c) => c.badge !== null)
    .map((c) => ({ id: c.id, badge: c.badge!, defeated: c.defeated }));

  // --- Offensive coverage gaps per player, at the team's current level cap
  // (a move only "counts" if the team could actually have it by now).
  const table = getEffectivenessForGame(game);
  const defenderTypes = getAttackTypesForGame(game);
  const coverageLevel = capCurrent ?? FALLBACK_LEVEL;
  const learnableTypes = (m: (typeof teams)[number]["members"][number]) => {
    const types = new Set<string>();
    // A fusion can use what either component learns.
    for (const speciesId of [m.speciesId, m.bodySpeciesId ?? null]) {
      if (speciesId === null) continue;
      for (const a of attackTypesAtLevel(learnset, speciesId, coverageLevel)) types.add(a.type);
    }
    return types;
  };
  const offensiveGaps = teams.map(({ player, members }) => {
    const atkTypes = new Set(members.flatMap((m) => [...learnableTypes(m)]));
    return { player, gaps: teamOffensiveCoverage(table, [...atkTypes], defenderTypes).gaps };
  });

  // The team score's offence reads the four moves a member really has where
  // its battle set (auto-tracking or the Team tab) names them, else what it
  // can learn by now.
  const moveTable = getMovesForGame(game, lang);
  const battleJsonOf = new Map(allEncounters.map((e) => [e.id, e.battleJson]));
  const memberAttackTypes = (m: (typeof teams)[number]["members"][number]): string[] => {
    const moves = parseBattleSet(battleJsonOf.get(m.encounterId) ?? null, game.generation)?.moves ?? [];
    const known = moves.filter((slug) => moveTable[slug]);
    if (known.length === 0) return [...learnableTypes(m)];
    return [...new Set(known.flatMap((slug) => (moveTable[slug].damaging ? [moveTable[slug].type] : [])))];
  };

  // Display order of the Journey milestones, so the Memorial reads in the
  // order the run actually happened rather than by level-cap id.
  const capOrder = new Map(levelCapItems.map((cap, i) => [cap.id, i]));
  // The fight a death belongs to: the next one still open when it happened
  // (older deaths stored the last one won and are moved one fight forward).
  const runCapIds = runCapItems.map((cap) => cap.id);

  // --- Counts, team/bank BST, death tally and the memorial in one pass.
  const caught = new Map<Player, number>(players.map((p) => [p, 0]));
  const caused = new Map<Player, number>(players.map((p) => [p, 0]));
  const teamSummePlayer = new Map<Player, number>(players.map((p) => [p, 0]));
  const teamSummeMaxPlayer = new Map<Player, number>(players.map((p) => [p, 0]));
  const bankSummePlayer = new Map<Player, number>(players.map((p) => [p, 0]));
  const bankSummeMaxPlayer = new Map<Player, number>(players.map((p) => [p, 0]));
  let totalDeaths = 0;
  let unattributedDeaths = 0;
  let teamSumme = 0;
  let teamSummeMax = 0;
  const memorial: OverviewMemorialEntry[] = [];

  // Deaths and the Memorial count fusion GROUPS (see src/lib/fusionGroups.ts),
  // the unit markDead kills in one go and the Team tab shows as one dead card:
  // a dead fusion is one death with both players' fused Pokémon, not one entry
  // per route with the body listed as a Pokémon of its own. Without fusions
  // every group is one link - the old one-entry-per-link Memorial.
  const deadLinks = soulLinks.filter((link) => link.status === LinkStatus.DEAD);
  const deadLinkById = new Map(deadLinks.map((link) => [link.id, link]));
  const routeNameOf = (routeId: number) => {
    const route = routeById.get(routeId);
    return route ? routeName(route, lang) : `Route #${routeId}`;
  };
  for (const group of groupSoulLinks(
    deadLinks.map((link) => link.id),
    deadLinks.flatMap((link) => link.encounters),
    deadLinks,
  )) {
    const members = group.map((id) => deadLinkById.get(id)!);
    // markDead/setDeathPoint write the same death to every link of a group.
    const first = members[0];
    const groupEncounters = members.flatMap((link) => link.encounters);
    const groupEncounterIds = new Set(groupEncounters.map((e) => e.id));
    const deathCapId = first.diedAt === null ? null : effectiveDeathCapId(first, runCapIds);
    totalDeaths++;
    // Death-tally scoreboard: only links that actually formed (every player
    // caught) count, same as the Journey tab's version did. A bound link (a
    // split-off wild body) holds one Pokémon by design - its route's own link
    // is what tells whether the link formed.
    if (members.every((link) => link.boundToId !== null || link.encounters.length >= players.length)) {
      if (first.deathPlayer) caused.set(first.deathPlayer, (caused.get(first.deathPlayer) ?? 0) + 1);
      else unattributedDeaths++;
    }
    memorial.push({
      soulLinkId: first.id,
      // Hidden routes aren't places - see the same filter in links/page.tsx.
      routeName: (members.filter((link) => !routeById.get(link.routeId)?.hidden).length > 0
        ? members.filter((link) => !routeById.get(link.routeId)?.hidden)
        : members
      )
        .map((link) => routeNameOf(link.routeId))
        .join(" + "),
      // Player 1 above Player 2 above ..., then route order - same as the Team tab.
      pokemon: groupEncounters
        .filter((e) => !isFoldedDonor(e, groupEncounterIds))
        .sort(
          (a, b) =>
            comparePlayers(a.player, b.player) ||
            (routeOrder.get(a.routeId) ?? Number.MAX_SAFE_INTEGER) -
              (routeOrder.get(b.routeId) ?? Number.MAX_SAFE_INTEGER),
        )
        .map((e) => {
          const donor = donorByHostId.get(e.id);
          const body = donor && groupEncounterIds.has(donor.id) ? donor : undefined;
          const head = getPokemonByIdForGame(game, e.currentPokemonId);
          const bodyPokemon = body ? getPokemonByIdForGame(game, body.currentPokemonId) : undefined;
          const species = head
            ? bodyPokemon
              ? `${pokemonName(head, lang)} / ${pokemonName(bodyPokemon, lang)}`
              : pokemonName(head, lang)
            : `#${e.currentPokemonId}`;
          const nick = settings.nicknames && e.nickname ? e.nickname : null;
          return {
            id: e.currentPokemonId,
            bodyId: body?.currentPokemonId ?? null,
            name: nick ?? species,
            species: nick ? species : null,
          };
        }),
      deathPlayer: first.deathPlayer,
      deathCause: first.deathCause,
      deathLevelCapId: deathCapId,
      deathPointLabel:
        deathCapId !== null
          ? (() => {
              const cap = levelCapItems.find((c) => c.id === deathCapId);
              return cap ? `${localizeName(cap.names, lang)} · ${localizeName(cap.location, lang)}` : null;
            })()
          : null,
      // null = predates death-point tracking; those park at the top until
      // edited. A recorded death with no open fight left (all won) sorts
      // after every fight instead.
      recorded: first.diedAt !== null,
      sortIndex:
        first.diedAt === null
          ? -Infinity
          : deathCapId === null
            ? Number.MAX_SAFE_INTEGER
            : (capOrder.get(deathCapId) ?? Number.MAX_SAFE_INTEGER),
      diedAt: first.diedAt?.getTime() ?? null,
    });
  }

  for (const link of soulLinks) {
    if (link.status === LinkStatus.DEAD) continue;
    for (const e of link.encounters) {
      if (e.status !== EncounterStatus.CAUGHT) continue;
      caught.set(e.player, (caught.get(e.player) ?? 0) + 1);
      // Infinite Fusion: a donor is represented by its host's fusion, not
      // independently - it counts towards neither team nor bank BST (it still
      // counts as "caught" above, which is a historical tally), and the host
      // counts with the fused BST.
      if (isFoldedDonor(e, visibleEncounterIds)) continue;
      const mon = resolveEncounterMon(
        e.currentPokemonId,
        donorByHostId.get(e.id)?.currentPokemonId,
        encounterMonDeps,
      );
      const summe = mon?.stats.Summe ?? 0;
      const summeMax = mon?.summeMax ?? 0;
      if (onTeamLinkIds.has(link.id)) {
        teamSumme += summe;
        teamSummeMax += summeMax;
        teamSummePlayer.set(e.player, (teamSummePlayer.get(e.player) ?? 0) + summe);
        teamSummeMaxPlayer.set(e.player, (teamSummeMaxPlayer.get(e.player) ?? 0) + summeMax);
      } else {
        // "Bank": caught, alive, but not on the 6-slot team.
        bankSummePlayer.set(e.player, (bankSummePlayer.get(e.player) ?? 0) + summe);
        bankSummeMaxPlayer.set(e.player, (bankSummeMaxPlayer.get(e.player) ?? 0) + summeMax);
      }
    }
  }

  // --- Evolution items per player: what every living Pokémon (team and box)
  // still needs for the rest of its line, grouped by item.
  const evolutionById = new Map(getEvolutions(evoOptions).map((entry) => [entry.id, entry]));
  const inGame = (id: number) => isInDex(game, id);
  const nameOfId = (id: number) => {
    const pokemon = getPokemonByIdForGame(game, id);
    return pokemon ? pokemonName(pokemon, lang) : `#${id}`;
  };
  const evolutionItems: OverviewEvolutionItems[] = players.map((player) => {
    const byItem = new Map<string, OverviewEvolutionItems["items"][number]>();
    for (const link of aliveLinks) {
      for (const e of link.encounters) {
        if (e.player !== player || e.status !== EncounterStatus.CAUGHT) continue;
        // A forme evolves like its species.
        const pokemon = getPokemonByIdForGame(game, e.currentPokemonId);
        const startId = evolutionById.has(e.currentPokemonId)
          ? e.currentPokemonId
          : (pokemon?.baseId ?? e.currentPokemonId);
        const species = nameOfId(e.currentPokemonId);
        const nickname = settings.nicknames ? e.nickname : null;
        for (const step of evolutionItemSteps(startId, evolutionById, inGame)) {
          const key = `${step.kind}:${step.item}`;
          const group = byItem.get(key) ?? {
            item: itemLabel(step.item, lang),
            kind: step.kind,
            entries: [],
          };
          group.entries.push({
            encounterId: e.id,
            pokemonId: e.currentPokemonId,
            name: nickname ? `${nickname} (${species})` : species,
            fromName: step.fromId === startId ? null : nameOfId(step.fromId),
            toId: step.toId,
            toName: nameOfId(step.toId),
            alternative: step.alternative,
            onTeam: onTeamLinkIds.has(link.id),
          });
          byItem.set(key, group);
        }
      }
    }
    const items = [...byItem.values()].sort((a, b) => a.item.localeCompare(b.item, lang));
    // The team first, then the box; each by name.
    for (const group of items) {
      group.entries.sort((a, b) => Number(b.onTeam) - Number(a.onTeam) || a.name.localeCompare(b.name, lang));
    }
    return { player, items };
  });

  // Chronological by Journey progress. Deaths recorded before this was
  // tracked (sortIndex -Infinity) stay at the top in their existing route
  // order until edited; equal progress falls back to when it was marked.
  memorial.sort(
    (a, b) => a.sortIndex - b.sortIndex || (a.diedAt ?? 0) - (b.diedAt ?? 0),
  );

  const byPlayer = players.map((player) => ({ player, count: caused.get(player) ?? 0 }));
  const deathTallyTotal = byPlayer.reduce((sum, row) => sum + row.count, 0) + unattributedDeaths;
  const deathTally: OverviewDeathTally | null =
    mode === RunMode.SOULLINK && deathTallyTotal > 0
      ? { byPlayer, unattributed: unattributedDeaths }
      : null;

  const stats: OverviewStats = {
    perPlayer: teams.map(({ player }) => ({
      player,
      caught: caught.get(player) ?? 0,
      teamSumme: teamSummePlayer.get(player) ?? 0,
      teamSummeMax: teamSummeMaxPlayer.get(player) ?? 0,
      bankSumme: bankSummePlayer.get(player) ?? 0,
      bankSummeMax: bankSummeMaxPlayer.get(player) ?? 0,
    })),
    totalDeaths,
    teamSumme,
    teamSummeMax,
    capCurrent,
    capNext,
    capTeamOffset: settings.capTeamOffset,
    // Who the next cap belongs to, for the run sheet's headline.
    nextCap: nextCapEntry ? { names: nextCapEntry.names, location: nextCapEntry.location } : null,
  };

  // --- Team score per player (src/lib/teamScore.ts), and against the next
  // level-cap fight where the pack knows its team and the run may see it.
  const hasMoveData = Object.keys(learnset).length > 0;
  const nextBosses = (() => {
    if (!nextCapEntry || !showsGameKnowledge(settings)) return [];
    return Object.values(getTrainersForGame(game) ?? {})
      .flat()
      .filter((trainer) => trainer.levelCapId === nextCapEntry.id && trainer.team.length > 0);
  })();
  const starters = nextBosses.length > 0 ? await runStarters(runId, game, players) : new Map();
  const shownBosses = visibleTrainers(nextBosses, starters);
  const pokemonList = getPokemonListForGame(game);
  // The game's own Pokémon with their types in this pack: the offence is
  // judged against the type pairs the run can meet.
  const defenders = pokemonList.map((p) => p.types);
  const teamScores: OverviewTeamScore[] = teams
    .filter(({ members }) => members.length > 0)
    .map(({ player, members }) => {
      const perMember = hasMoveData ? members.map(memberAttackTypes) : null;
      const attackTypes = perMember ? [...new Set(perMember.flat())] : null;
      const score = computeTeamScore(
        table,
        members,
        teamSummePlayer.get(player) ?? 0,
        perMember,
        defenderTypes,
        defenders,
      );
      // The player's own variant of a starter-dependent team, else the first.
      const trainer =
        shownBosses.find((b) => b.forPlayers?.includes(player)) ??
        shownBosses.find((b) => !b.forPlayers || b.forPlayers.length === 0) ??
        null;
      const bossMons: BossMon[] = (trainer?.team ?? []).map((mon) => ({
        pokemonId: mon.pokemonId,
        types: getPokemonByIdForGame(game, mon.pokemonId)?.types ?? [],
        moveTypes: [
          ...new Set(
            (mon.moves ?? []).flatMap((slug) => (moveTable[slug]?.damaging ? [moveTable[slug].type] : [])),
          ),
        ],
      }));
      const boss = trainer && attackTypes ? computeBossScore(table, members, attackTypes, bossMons) : null;
      return {
        player,
        ...score,
        boss:
          trainer && boss
            ? {
                // The cap's own name: curated in every language.
                name: nextCapEntry ? localizeName(nextCapEntry.names, lang) : (trainer.name[lang] ?? trainer.name.en),
                score: boss.score,
                hardMons: boss.hardMonIds.map((id) => {
                  const p = getPokemonByIdForGame(game, id);
                  return { id, name: p ? displayNameWithForm(p, lang) : `#${id}` };
                }),
              }
            : null,
      };
    });

  return (
    <RunProviders run={resolvedRun} game={game} lang={lang} pokemonList={pokemonList} effectiveness={table}>
      <OverviewView
        lang={lang}
        mode={mode}
        teams={teams}
        table={table}
        attackTypes={defenderTypes}
        offensiveGaps={offensiveGaps}
        coverageLevel={coverageLevel}
        hasMoveData={hasMoveData}
        teamScores={teamScores}
        stats={stats}
        deathTally={deathTally}
        memorial={memorial}
        evolutionItems={evolutionItems}
        runKey={runKey}
        deathPointOptions={levelCapItems.map((cap) => ({
          id: cap.id,
          label: `${localizeName(cap.names, lang)} · ${localizeName(cap.location, lang)}`,
        }))}
        routeProgress={routeProgress}
        levelCapProgress={levelCapProgress}
        levelCapMarkerAt={levelCapMarkerAt}
        badges={badges}
        game={{ name: localizeName(game.names, lang), cover: getGameCover(game.id) }}
      />
    </RunProviders>
  );
}
