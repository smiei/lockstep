import { getEvolutions, getGameOrDefault, getOakPlan, getOakTitles } from "@/lib/data";
import {
  getPokemonByIdForGame,
  getPokemonListForGame,
} from "@/lib/gameData";
import { pokemonName } from "@/lib/i18n/localize";
import { localizeOakTitles, oakEditionOf, ownedFromCatches } from "@/lib/oakChallenge";
import { EncounterStatus } from "@/generated/prisma/client";
import { OakView } from "@/components/OakView";
import { prisma } from "@/lib/prisma";
import { resolveRunId } from "@/lib/runs";
import { getBoundRoutes } from "@/lib/runPage";
import { getRoutesForRun } from "@/lib/runRoutes";
import { getLang } from "@/lib/i18n/getLang";
import { tabMetadata } from "@/lib/pageMetadata";
import { TrackerView } from "@/components/TrackerView";
import { getKnowledgeData } from "@/lib/knowledgeData";
import { RunProviders } from "@/components/RunProviders";
import { RunLanding } from "@/components/RunLanding";

// Shared, constantly-mutated state (two players editing concurrently) - never
// serve a build-time snapshot, always hit the DB fresh.
export const dynamic = "force-dynamic";

export const generateMetadata = tabMetadata("tracker");

export default async function TrackerPage({
  searchParams,
}: {
  searchParams: Promise<{ run?: string }>;
}) {
  const { run } = await searchParams;
  const resolvedRun = await resolveRunId(run);
  if (!resolvedRun) return <RunLanding />;
  const { runId, runKey, players, gameId, settings } = resolvedRun;

  const lang = await getLang();
  const game = getGameOrDefault(gameId);

  // A Professor Oak Challenge run: the edition's list takes the Encounter
  // tab's place (src/lib/oakChallenge.ts)
  const oakPlan = settings.oakEdition ? getOakPlan(gameId) : null;
  const oakEdition = oakPlan ? oakEditionOf(oakPlan, settings.oakEdition) : null;
  if (oakPlan && oakEdition) {
    const ids = new Set<number>();
    for (const section of oakEdition.sections) for (const group of section.groups) for (const e of group.species) ids.add(e.id);
    const names: Record<number, string> = {};
    for (const id of ids) {
      const pokemon = getPokemonByIdForGame(game, id);
      names[id] = pokemon ? pokemonName(pokemon, lang) : `#${id}`;
    }
    const evolvesFrom = new Map(
      getEvolutions({ gameId, impossible: false, easier: false, timeBased: false, noTrade: false }).map((e) => [e.id, e.evolvesFrom]),
    );
    // The forms between a catch and what it is now (Charmander -> Charizard
    // passes Charmeleon)
    const path = (from: number, to: number) => {
      const out: number[] = [];
      for (let id = evolvesFrom.get(to) ?? null, guard = 0; id !== null && id !== from && guard < 5; guard++) {
        out.push(id);
        id = evolvesFrom.get(id) ?? null;
      }
      return out;
    };
    const [catches, checks] = await Promise.all([
      prisma.encounter.findMany({
        where: { runId, status: EncounterStatus.CAUGHT },
        select: { player: true, pokemonId: true, currentPokemonId: true },
      }),
      prisma.oakCheck.findMany({ where: { runId }, select: { player: true, pokemonId: true } }),
    ]);
    const fromRun = Object.fromEntries(
      players.map((player) => [
        player,
        [...ownedFromCatches(catches.filter((c) => c.player === player), path)].filter((id) => ids.has(id)),
      ]),
    );
    const ticked = Object.fromEntries(
      players.map((player) => [player, checks.filter((c) => c.player === player).map((c) => c.pokemonId)]),
    );
    return (
      <RunProviders run={resolvedRun} game={game} lang={lang}>
        <OakView
          lang={lang}
          runKey={runKey}
          players={players}
          edition={localizeOakTitles(oakEdition, getOakTitles(), lang)}
          credit={oakPlan.credit}
          names={names}
          fromRun={fromRun}
          ticked={ticked}
        />
      </RunProviders>
    );
  }

  const routes = await getRoutesForRun(runId, gameId);
  const pokemonList = getPokemonListForGame(game);
  const encounters = await prisma.encounter.findMany({ where: { runId } });
  const boundRoutes = [...(await getBoundRoutes(runId))];
  const knowledge = getKnowledgeData(game, settings, lang);
  const beatenTrainers = knowledge
    ? (await prisma.trainerCheck.findMany({ where: { runId }, select: { routeId: true, trainerKey: true } })).map(
        (c) => `${c.routeId}:${c.trainerKey}`,
      )
    : [];

  return (
    <RunProviders run={resolvedRun} game={game} lang={lang} pokemonList={pokemonList}>
      <div>
        <TrackerView
          runKey={runKey}
          players={players}
          boundRoutes={boundRoutes}
          lang={lang}
          settings={settings}
          routes={routes}
          pokemonList={pokemonList}
          encounters={encounters}
          fusionEnabled={Boolean(game.fusion)}
          englishOnly={game.kind === "romhack" && !game.textLanguage}
          knowledge={knowledge}
          beatenTrainers={beatenTrainers}
        />
      </div>
    </RunProviders>
  );
}
