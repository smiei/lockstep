"use client";

import { Fragment, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { Pokemon, EvolutionEntry } from "@/lib/data";
import type { MoveEntry, Moveset, MovesTable, MoveTypeHistoryEntry } from "@/lib/learnset";
import { mergeRepeatedMoves, moveListAtLevel } from "@/lib/learnset";
import { MoveDetailPanel } from "@/components/MoveDetailPanel";
import { ArrowRightIcon, ChevronDownIcon } from "@/components/ActionIcons";
import { LabelRow, SpecimenLabel } from "@/components/ui/SpecimenLabel";
import type { EffectivenessTable } from "@/lib/effectiveness";
import { getTypesForChart } from "@/lib/effectiveness";
import { computePokemonRanks, rankForSumme } from "@/lib/ranking";
import { baseSpeciesId, dexNumber, displayNameWithForm, formLabel, formsOfSpecies, movepoolId } from "@/lib/forms";

// "025", or "—" for a ROM hack's own new Pokémon.
const dexLabel = (pokemon: Pokemon) => {
  const n = dexNumber(pokemon);
  return n === null ? "—" : String(n).padStart(3, "0");
};
import { computeFusionStats, computeFusionTypes } from "@/lib/fusion";
import type { Lang } from "@/lib/i18n/dictionary";
import { translations } from "@/lib/i18n/dictionary";
import { pokemonName } from "@/lib/i18n/localize";
import { formatEvolutionMethod } from "@/lib/evolutionMethods";
import { TypeBadge } from "@/components/TypeBadge";
import { Modal } from "@/components/ui/Modal";
import { TypeEffectiveness } from "@/components/ui/TypeEffectiveness";
import { BlindflugNotice, useBlindflug } from "@/components/BlindflugProvider";
import { PokemonSprite } from "@/components/PokemonSprite";
import type { ClauseLockInfo } from "@/components/PokemonDetailProvider";
import { usePlayerLabel } from "@/components/PlayerNamesProvider";

// Order + label keys for the base stats (matching pokedex.columns).
type StatRow = {
  key: keyof Pokemon["stats"];
  labelKey: "kp" | "ang" | "vert" | "spA" | "spV" | "spez" | "init";
};

const STAT_ROWS: StatRow[] = [
  { key: "KP", labelKey: "kp" },
  { key: "Ang.", labelKey: "ang" },
  { key: "Vert.", labelKey: "vert" },
  { key: "Sp.-A.", labelKey: "spA" },
  { key: "Sp.-V.", labelKey: "spV" },
  { key: "Init.", labelKey: "init" },
];

// Gen 1 had a single Special stat instead of the attack/defence pair, so a
// Gen-1 game shows five rows. `Spezial` is only ever set by
// pokemonForGeneration for generation 1, which makes it the switch.
const STAT_ROWS_GEN1: StatRow[] = [
  { key: "KP", labelKey: "kp" },
  { key: "Ang.", labelKey: "ang" },
  { key: "Vert.", labelKey: "vert" },
  { key: "Spezial", labelKey: "spez" },
  { key: "Init.", labelKey: "init" },
];

// A five-step value ramp, deliberately raw rather than token-based: these are
// saturated fills that already work on either theme background, and the
// semantic tokens are text colours that wash out when used as a bar fill. Same
// exception TypeBadge and the move damage classes make.
function statColor(value: number): string {
  if (value >= 120) return "bg-emerald-500";
  if (value >= 90) return "bg-green-500";
  if (value >= 60) return "bg-amber-400";
  if (value >= 40) return "bg-orange-400";
  return "bg-red-400";
}

// A module-scope component (not an inline closure inside the modal's render
// body) because each row owns its expanded state - an inline
// function-as-component would remount and collapse on every parent render,
// and nested components trip the React compiler here.
function MoveRow({ move, lang, wideLevels }: { move: MoveEntry; lang: Lang; wideLevels: boolean }) {
  const [open, setOpen] = useState(false);
  const td = translations[lang].pokedex.detail;

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        title={td.moveDetails}
        className="-mx-1 flex min-h-10 w-full items-center gap-2 rounded-md px-1 py-1 text-left text-sm transition-colors hover:bg-hover"
      >
        <span className={`${wideLevels ? "w-16" : "w-10"} shrink-0 text-xs tabular-nums text-ink-subtle`}>
          {td.level(move.level)}
          {move.laterLevels?.map((lvl) => `, ${lvl}`).join("")}
        </span>
        <TypeBadge type={move.type} lang={lang} />
        <span className={`flex-1 ${move.damaging ? "text-ink" : "text-ink-muted"}`}>
          {move.name}
        </span>
        <ChevronDownIcon
          className={`h-4 w-4 shrink-0 text-ink-subtle transition-transform motion-reduce:transition-none ${
            open ? "" : "-rotate-90"
          }`}
        />
      </button>
      {open && <MoveDetailPanel move={move} lang={lang} className="mb-1.5" />}
    </div>
  );
}

export function PokemonDetailModal({
  pokemon,
  allPokemon,
  forms = [],
  evolutions,
  movesets,
  moves,
  moveTypeHistory,
  effectiveness,
  generation,
  lang,
  onSelect,
  onClose,
  body = null,
  clauseLocks = [],
  soloRun = true,
}: {
  pokemon: Pokemon;
  // Infinite Fusion: set when this is a fusion's card - `pokemon` is then the
  // head and `body` the body.
  body?: Pokemon | null;
  allPokemon: Pokemon[];
  forms?: Pokemon[];
  evolutions: EvolutionEntry[];
  movesets: Moveset;
  moves: MovesTable;
  moveTypeHistory: MoveTypeHistoryEntry[];
  effectiveness: EffectivenessTable;
  generation: number;
  lang: Lang;
  // Opens the card for another Pokémon (evolution links) - replaces this same
  // single modal instance, so no duplicate cards ever stack up.
  onSelect: (pokemonId: number) => void;
  onClose: () => void;
  // The run's Species Clause locks (src/lib/speciesClause.ts); the card shows
  // the ones for this Pokémon's family (both families for a fusion).
  clauseLocks?: ClauseLockInfo[];
  soloRun?: boolean;
}) {
  const t = translations[lang];
  const playerLabel = usePlayerLabel();
  const blindflug = useBlindflug();
  const td = t.pokedex.detail;
  const searchParams = useSearchParams();

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  // A forme (Lycanroc's Midnight Form) carries its forme name, or a family
  // with several would show the same name on every tile.
  const nameOf = (id: number) => {
    const p = allPokemon.find((x) => x.id === id) ?? forms.find((x) => x.id === id);
    if (!p) return `#${id}`;
    return p.baseId !== undefined ? displayNameWithForm(p, lang) : pokemonName(p, lang);
  };

  // Jump to the Battle & Catch tab with this Pokémon already picked (see the
  // ?pokemon= handling in AnalyzeView), carrying the current run along.
  const runParam = searchParams.get("run");
  // A fusion's card carries its body along, which Kampf & Fang's body picker
  // takes over.
  const analyzeHref = `/typen?${runParam ? `run=${runParam}&` : ""}pokemon=${pokemon.id}${
    body ? `&body=${body.id}` : ""
  }`;

  // Infinite Fusion: a fusion's card shows the fused sheet - name, sprite,
  // types, matchups and stats of the pair - and its two components, each of
  // which opens its own single-species card. Rank, formes, the evolution tree
  // and the move list are per-species, so they stay off a fusion's card.
  const fusion = body
    ? {
        name: `${displayNameWithForm(pokemon, lang)} / ${displayNameWithForm(body, lang)}`,
        types: [...new Set(computeFusionTypes(pokemon, body))],
        stats: computeFusionStats(pokemon, body),
      }
    : null;
  const displayName = fusion?.name ?? displayNameWithForm(pokemon, lang);
  const families = new Set([pokemon.family_id, ...(body ? [body.family_id] : [])]);
  const locks = clauseLocks.filter((lock) => families.has(lock.familyId));
  const types = fusion?.types ?? pokemon.types;
  const stats = fusion?.stats ?? pokemon.stats;
  // The evolution tree is keyed by SPECIES, so a forme resolves to its base.
  // The MOVEPOOL is not: Deoxys/Wormadam/Shaymin learn different moves per
  // forme, so prefer the forme's own rows and fall back only when it has none.
  const speciesId = baseSpeciesId(pokemon);
  const moveList = mergeRepeatedMoves(
    moveListAtLevel(
      movesets,
      moves,
      movepoolId(pokemon, (id) => movesets[String(id)] !== undefined),
      100,
      lang,
      generation,
      moveTypeHistory,
    ),
  );
  // A merged row ("Lv. 1, 6") needs a wider level column - for every row,
  // so the move names stay in one line.
  const wideLevels = moveList.some((mv) => mv.laterLevels);
  // Infinite Fusion ships no moveset file at all - the card says so rather
  // than silently dropping the section.
  const gameHasMoveData = Object.keys(movesets).length > 0;
  const maxBST = generation >= 4 ? 720 : 680;
  // A forme is ranked against the species by its own BST rather than joining
  // the pool - see rankForSumme.
  const rank =
    computePokemonRanks(allPokemon).get(pokemon.id) ??
    rankForSumme(allPokemon, pokemon.stats.Summe);
  const formOptions = formsOfSpecies(speciesId, allPokemon, forms);

  // Defensive type matchups (gen-corrected types + gen-appropriate chart).

  const evoById = new Map(evolutions.map((e) => [e.id, e]));
  // A stage exists in this game if its species is in the game's list (the
  // pack's species allowlist where it has one, so Modern Emerald's Soullink
  // mode leaves Sylveon off Eevee's tree), or it is one of the game's formes
  // (an edge from data/form-evolutions.json: Alolan Raichu, Lycanroc's
  // Midnight and Dusk Forms).
  const inGame = (id: number) => allPokemon.some((p) => p.id === id) || forms.some((f) => f.id === id);
  // Walk up to the family's root, then render the whole tree (Eevee & co.
  // branch, so it's a tree, not a chain). Each node shows how it evolves from
  // its parent. inGame keeps stages that don't exist in this game out.
  let rootId = speciesId;
  for (let guard = 0; guard < 10; guard++) {
    const from = evoById.get(rootId)?.evolvesFrom;
    if (from == null || !inGame(from)) break;
    rootId = from;
  }
  const familyHasEvolution =
    rootId !== speciesId ||
    (evoById.get(speciesId)?.evolvesTo ?? []).some(inGame);

  // Rendered as generations rather than an indented tree: each stage is one
  // wrapping row of tiles, so a branching family (Eevee) stays compact
  // instead of turning into a tall ladder, and the condition gets its own
  // line under the name rather than eating width beside it.
  const evoStages: number[][] = [];
  for (let ids = [rootId], guard = 0; ids.length > 0 && guard < 6; guard++) {
    evoStages.push(ids);
    ids = ids.flatMap((id) => (evoById.get(id)?.evolvesTo ?? []).filter(inGame));
  }
  // "Level up with X in the party" only comes from the randomizer's Change
  // Impossible Evolutions (Karrablast/Shelmet), and with wild Pokémon
  // randomized as well the randomizer turns it into level 35 instead.
  const showPartyNote = evoStages.flat().some((id) => evoById.get(id)?.method?.kind === "levelWith");

  const renderEvoTile = (id: number): ReactNode => {
    const method = evoById.get(id)?.method;
    const label = method ? formatEvolutionMethod(method, lang) : null;
    const isCurrent = id === speciesId;
    const body = (
      <>
        <PokemonSprite pokemonId={id} name={nameOf(id)} size="md" />
        <span className="max-w-full truncate text-xs leading-tight">{nameOf(id)}</span>
        {label && (
          <span className="max-w-full text-xs leading-tight text-ink-subtle">
            {label}
          </span>
        )}
      </>
    );
    const shell =
      "flex w-24 shrink-0 flex-col items-center rounded-md px-1 py-1 text-center";
    return isCurrent ? (
      <span
        key={id}
        className={`${shell} bg-sunken font-semibold text-ink`}
      >
        {body}
      </span>
    ) : (
      // Clicking another family member reopens the (single) card for it.
      <button
        key={id}
        type="button"
        onClick={() => onSelect(id)}
        className={`${shell} text-ink-muted transition-colors hover:bg-hover hover:text-ink`}
      >
        {body}
      </button>
    );
  };

  return (
    // A field-guide entry. The old card stacked a header with the evolution
    // tree squeezed in beside the sprite, four loose number tiles, a link,
    // the matchups and the stats one under another; this one has a plate and
    // a body. Top, two columns from sm up: the specimen (sprite, name, types,
    // its collection label with no. / rank / BST / weight) beside the stat
    // bars. Below, full width: formes, the evolution line as one horizontal
    // chain, the moves; the type matchups sit under the stats.
    // titleHidden: the card carries its own header. Modal is here for the
    // behaviour it brings (focus trap, Escape, scroll lock, focus restore, and
    // the pinned close button), not for its title bar.
    <Modal
      open
      onClose={onClose}
      title={displayName}
      titleHidden
      closeLabel={t.dialog.cancel}
      size="lg"
    >
      <div className="flex flex-col gap-6">
        <div className="grid gap-5 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
          {/* The specimen: sprite on its plate, name, types, label. */}
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex justify-center py-2">
              <PokemonSprite
                pokemonId={pokemon.id}
                bodyId={body?.id ?? null}
                name={displayName}
                size="xl"
              />
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-ink">{displayName}</h2>
            <div className="flex flex-wrap gap-1">
              {types.map((type) => (
                <TypeBadge key={type} type={type} lang={lang} />
              ))}
            </div>
            <SpecimenLabel className="mt-1">
              <LabelRow
                strong
                left={`${td.dexNo} ${
                  body
                    ? `${dexLabel(pokemon)}/${dexLabel(body)}`
                    : dexLabel(pokemon)
                }`}
                right={`${td.rank} ${fusion ? "—" : `#${rank}`}`}
              />
              <LabelRow
                left={`${t.pokedex.columns.summe} ${stats.Summe}`}
                right={
                  !fusion && pokemon.weight != null
                    ? `${pokemon.weight.toLocaleString(lang, { maximumFractionDigits: 1 })} kg`
                    : undefined
                }
              />
            </SpecimenLabel>
            {locks.length > 0 && (
              // Informational like the clause everywhere else: who may no
              // longer catch this family, and which encounter used it up.
              <section aria-labelledby="clause-locks" className="mt-1 rounded-md border border-warning-line px-3 py-2 text-xs">
                <h3 id="clause-locks" className="mb-1 font-semibold text-warning">
                  {td.clauseHeading}
                </h3>
                <ul className="space-y-1 text-ink">
                  {locks.map((lock, i) => (
                    <li key={i}>
                      <span className="font-semibold">
                        {soloRun ? td.clauseLocked : td.clauseLockedFor(lock.lockedFor.map(playerLabel).join(", "))}
                      </span>
                      {": "}
                      {lock.name}
                      {!soloRun && ` ${td.clauseBy(playerLabel(lock.player))}`}
                      <span className="text-ink-muted">
                        {lock.route && ` · ${lock.route}`} · {t.status[lock.status]}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <Link
              href={analyzeHref}
              onClick={onClose}
              className="mt-1 flex h-10 items-center justify-center gap-1.5 rounded-md border border-line-strong bg-panel px-3 text-sm font-semibold text-ink transition-colors hover:bg-hover"
            >
              {td.openInAnalyze}
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </div>

          {/* Base stats. pr-10 keeps the heading clear of the pinned close
              button. */}
          <section className="min-w-0">
            <h3 className="mb-2 pr-10 text-sm font-bold text-ink">{td.stats}</h3>
            <div className="space-y-1.5">
              {(stats.Spezial !== undefined ? STAT_ROWS_GEN1 : STAT_ROWS).map(({ key, labelKey }) => {
                const value = stats[key] ?? 0;
                return (
                  <div key={key} className="flex items-center gap-2">
                    <span className="w-14 shrink-0 text-xs text-ink-muted">
                      {t.pokedex.columns[labelKey]}
                    </span>
                    <span className="w-8 shrink-0 text-right font-mono text-xs font-semibold tabular-nums">
                      {value}
                    </span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-sunken">
                      <span
                        className={`block h-full rounded-full ${statColor(value)}`}
                        style={{ width: `${Math.min(100, (value / 200) * 100)}%` }}
                      />
                    </span>
                  </div>
                );
              })}
              <div className="flex items-center gap-2 border-t border-line pt-1.5">
                <span className="w-14 shrink-0 text-xs font-semibold text-ink">
                  {t.pokedex.columns.summe}
                </span>
                <span className="w-8 shrink-0 text-right font-mono text-xs font-bold tabular-nums">
                  {stats.Summe}
                </span>
                {/* BST scaled to the generation's cap (720 from Gen 4, else 680). */}
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-sunken">
                  <span
                    className="block h-full rounded-full bg-ink-muted"
                    style={{ width: `${Math.min(100, (stats.Summe / maxBST) * 100)}%` }}
                  />
                </span>
              </div>
            </div>

            {/* The matchups share the right column with the stats: the
                specimen beside them is the taller block, and together the two
                columns end level. */}
            {!blindflug && types.length > 0 && (
              <>
                <h3 className="mb-2 mt-5 text-center text-sm font-bold text-ink sm:text-left">{td.weaknesses}</h3>
                <TypeEffectiveness
                  defenderTypes={types}
                  effectiveness={effectiveness}
                  attackTypes={getTypesForChart(effectiveness, generation)}
                  lang={lang}
                  className="mx-auto w-fit sm:mx-0"
                />
              </>
            )}
          </section>
        </div>

        {!fusion && formOptions.length > 1 && (
          <section>
            <h3 className="mb-2 text-sm font-bold text-ink">{td.forms}</h3>
            <div className="flex flex-wrap gap-1">
              {formOptions.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onSelect(option.id)}
                  aria-pressed={option.id === pokemon.id}
                  className={`inline-flex h-10 items-center rounded-md border px-3 text-xs transition-colors ${
                    option.id === pokemon.id
                      ? "border-accent bg-accent text-accent-ink"
                      : "border-line text-ink-muted hover:bg-hover hover:text-ink"
                  }`}
                >
                  {formLabel(option, lang)}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* The family as one chain, left to right, an arrow between stages; a
            branching stage (Eevee) stacks its options in one column. A
            fusion's card shows its two components here instead. */}
        <section>
          <h3 className="mb-2 text-center text-sm font-bold text-ink">
            {fusion ? `${td.fusionHead} / ${td.fusionBody}` : td.evolution}
          </h3>
          {fusion && body ? (
            <div className="flex flex-wrap justify-center gap-2">
              {[
                { role: td.fusionHead, mon: pokemon },
                { role: td.fusionBody, mon: body },
              ].map(({ role, mon }) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => onSelect(mon.id)}
                  className="flex w-24 shrink-0 flex-col items-center rounded-md border border-line px-1 py-1.5 text-center text-ink-muted transition-colors hover:bg-hover hover:text-ink"
                >
                  <span className="text-xs text-ink-subtle">{role}</span>
                  <PokemonSprite pokemonId={mon.id} name={displayNameWithForm(mon, lang)} size="md" />
                  <span className="max-w-full truncate text-xs leading-tight">
                    {displayNameWithForm(mon, lang)}
                  </span>
                </button>
              ))}
            </div>
          ) : !familyHasEvolution ? (
            <p className="text-center text-sm text-ink-subtle">{td.noEvolution}</p>
          ) : (
            <div className="flex items-center justify-center-safe gap-1 overflow-x-auto pb-1">
              {evoStages.map((ids, stage) => (
                <Fragment key={stage}>
                  {stage > 0 && <ArrowRightIcon className="h-4 w-4 shrink-0 text-ink-subtle" />}
                  <div className="flex shrink-0 flex-col gap-1">{ids.map(renderEvoTile)}</div>
                </Fragment>
              ))}
            </div>
          )}
          {!fusion && familyHasEvolution && showPartyNote && (
            <p className="mt-2 text-center text-xs text-ink-subtle">{td.evolutionPartyNote}</p>
          )}
        </section>

        {/* Full level-up move list. Under Blindflug the heading stays and only
            the list goes: the heading is what names the thing that is
            missing, and without it the notice is a riddle. */}
        {!fusion && (blindflug || moveList.length > 0 || !gameHasMoveData) && (
          <section>
            <h3 className="mb-2 text-sm font-bold text-ink">{td.moves}</h3>
            {blindflug ? (
              <BlindflugNotice />
            ) : !gameHasMoveData ? (
              <p className="text-xs text-ink-subtle">{td.noMoveData}</p>
            ) : (
              <div className="divide-y divide-line border-y border-line">
                {moveList.map((mv, i) => (
                  <MoveRow key={`${mv.name}-${i}`} move={mv} lang={lang} wideLevels={wideLevels} />
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </Modal>
  );
}
