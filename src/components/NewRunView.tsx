"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RunMode } from "@/generated/prisma/enums";
import { createRun } from "@/lib/actions";
import { formatActionError } from "@/lib/actionErrors";
import { isCustomPackId } from "@/lib/gamePack";
import { translations, type Lang } from "@/lib/i18n/dictionary";
import { localizeName } from "@/lib/i18n/localize";
import { foldSearch } from "@/lib/search";
import { cardOf, defaultVariant, groupGameFamilies, variantLabel, type GameCard } from "@/lib/gameFamilies";
import { MAX_SOULLINK_PLAYERS, MIN_SOULLINK_PLAYERS } from "@/lib/players";
import type { GameSummary } from "@/lib/types";
import { CustomGameControls } from "@/components/CustomGameControls";
import { EnglishOnlyNote } from "@/components/EnglishOnlyNote";
import { GameCover } from "@/components/GameCover";
import { RandomizedChoice } from "@/components/RandomizedChoice";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { FieldLabel, Input, Select } from "@/components/ui/Input";
import { EmptyState, PageHeader, Section } from "@/components/ui/Page";
import { useToast } from "@/components/ui/ToastProvider";

const PLAYER_COUNTS = Array.from(
  { length: MAX_SOULLINK_PLAYERS - MIN_SOULLINK_PLAYERS + 1 },
  (_, i) => MIN_SOULLINK_PLAYERS + i,
);

// The select's value for "copy from no run" - a run key is never empty.
const DEFAULT_RULES = "";

export function NewRunView({
  lang,
  games,
  oakEditions,
  runs,
  initialGameId,
  initialSourceKey,
  backHref,
}: {
  lang: Lang;
  games: GameSummary[];
  // The packs with a Professor Oak Challenge list, and its editions
  oakEditions: Record<string, { key: string; name: string }[]>;
  // The runs whose rules can be copied, played-last first.
  runs: { accessKey: string; name: string }[];
  initialGameId: string;
  initialSourceKey: string;
  backHref: string;
}) {
  const t = translations[lang].runSwitcher;
  const tNew = translations[lang].newRun;
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const ids = useId();

  const [name, setName] = useState("");
  const [mode, setMode] = useState<RunMode>(RunMode.SOULLINK);
  const [playerCount, setPlayerCount] = useState(MIN_SOULLINK_PLAYERS);
  // Asked here and never copied from another run (RunSettings.randomized).
  const [randomized, setRandomized] = useState<boolean | null>(null);
  const [gameId, setGameId] = useState(initialGameId);
  // The Professor Oak Challenge: off, or on with one of the game's editions
  // (a pack like Red / Blue has a list per edition). Asked here, never copied.
  const [oak, setOak] = useState(false);
  const [oakEdition, setOakEdition] = useState("");
  const [sourceKey, setSourceKey] = useState(initialSourceKey);
  const [query, setQuery] = useState("");
  const [generation, setGeneration] = useState<number | null>(null);

  const picked = games.find((game) => game.id === gameId);
  const editions = oakEditions[gameId] ?? [];
  const edition = editions.find((e) => e.key === oakEdition) ?? editions[0];
  const oakOn = oak && edition !== undefined;
  const generations = [...new Set(games.flatMap((game) => (game.generation ? [game.generation] : [])))].sort((a, b) => a - b);

  // Versions of one game (a translation, a difficulty, another hack version)
  // are one card; the picked one is switched in the band's version list.
  const cards = groupGameFamilies(games);
  const pickedCard = cardOf(cards, gameId);

  // A game matches when its name - in the page's language or in English, the
  // one most people would type for a ROM hack - contains the search text; a
  // card when one of its versions does (or the card's own name).
  const needle = foldSearch(query);
  const nameMatches = (names: GameSummary["names"]) =>
    foldSearch(localizeName(names, lang)).includes(needle) || foldSearch(names.en).includes(needle);
  const shown = cards.filter(
    (card) =>
      (generation === null || card.members.some((game) => game.generation === generation)) &&
      (!needle || nameMatches(card.names) || card.members.some((game) => nameMatches(game.names))),
  );
  // Official games, ROM hacks, fan games and imported packs, in that order.
  const groupOf = (card: GameCard) => {
    const first = card.members[0];
    return isCustomPackId(first.id) ? "custom" : (first.kind ?? "official");
  };
  const groups = (
    [
      [t.gameGroupOfficial, shown.filter((c) => groupOf(c) === "official")],
      [t.gameGroupRomhack, shown.filter((c) => groupOf(c) === "romhack")],
      [t.gameGroupFangame, shown.filter((c) => groupOf(c) === "fangame")],
      [t.gameGroupCustom, shown.filter((c) => groupOf(c) === "custom")],
    ] as [string, GameCard[]][]
  ).filter(([, list]) => list.length > 0);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || !picked || randomized === null) return;
    startTransition(async () => {
      const result = await createRun(
        trimmed,
        mode,
        sourceKey || null,
        gameId,
        lang,
        playerCount,
        sourceKey === DEFAULT_RULES,
        randomized,
        oakOn ? edition.key : null,
      );
      if (result.success) {
        // The Rules tab first, so the copied rules can be reviewed.
        router.push(`/rules?run=${result.runKey}`);
      } else {
        toast.error(formatActionError(result.error, lang));
      }
    });
  }

  const createButton = (
    <Button type="submit" variant="primary" loading={pending} disabled={!name.trim() || !picked || randomized === null}>
      {t.create}
    </Button>
  );
  // A game with versions is named after the card; its version has a field.
  const pickedName = pickedCard ? localizeName(pickedCard.names, lang) : picked ? localizeName(picked.names, lang) : "—";
  const pickedVersions = pickedCard && pickedCard.members.length > 1 ? pickedCard.members : null;

  return (
    <form onSubmit={handleSubmit}>
      <PageHeader title={t.newRunTitle} description={tNew.description}>
        <ButtonLink href={backHref} variant="ghost">
          {tNew.back}
        </ButtonLink>
      </PageHeader>

      {/* The run's details in one band above the games, a column per field
          from xl, the create button at its end; the games take the whole
          width under it. */}
      {/* Not a Card: this is the page's one form, so it carries a heavier
          frame in the shell colour and a soft shadow, set off from the
          trays of the games below. */}
      <div className="mb-8 rounded-md border-2 border-accent bg-panel p-4 shadow-md sm:p-5">
        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_minmax(0,1.2fr)_auto] xl:items-start">
          <div className="min-w-0 sm:col-span-2 xl:col-span-1">
            <div className="flex items-center gap-3">
              <GameCover src={picked?.cover} name={pickedName} size="sm" />
              <div className="min-w-0">
                <span className="block text-xs font-medium text-ink-muted">{t.gameLabel}</span>
                <span className="block break-words text-base font-bold leading-tight text-ink">{pickedName}</span>
                {picked?.generation && (
                  <span className="block font-mono text-xs text-ink-muted">{tNew.generation(picked.generation)}</span>
                )}
              </div>
            </div>
            {pickedVersions && (
              <div className="mt-3">
                <FieldLabel htmlFor={`${ids}-version`}>{tNew.version}</FieldLabel>
                <Select
                  id={`${ids}-version`}
                  size="sm"
                  value={gameId}
                  disabled={pending}
                  onChange={(e) => setGameId(e.target.value)}
                >
                  {pickedVersions.map((game) => (
                    <option key={game.id} value={game.id}>
                      {variantLabel(game, lang)}
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </div>

          <div>
            <FieldLabel htmlFor={`${ids}-name`}>{t.nameLabel}</FieldLabel>
            <Input
              id={`${ids}-name`}
              type="text"
              value={name}
              disabled={pending}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.namePlaceholder}
            />
          </div>

          {/* Mode is fixed at creation, so it is a two-way choice rather than a
              toggle: both options stay visible and the picked one is filled. */}
          <div>
            <span className="mb-1 block text-xs font-medium text-ink-muted">{t.modeLabel}</span>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label={t.modeLabel}>
              {(
                [
                  [RunMode.SOULLINK, t.modeSoullink],
                  [RunMode.CLASSIC, t.modeClassic],
                ] as const
              ).map(([value, label]) => (
                <Button
                  key={value}
                  variant={mode === value ? "primary" : "secondary"}
                  aria-pressed={mode === value}
                  disabled={pending}
                  onClick={() => setMode(value)}
                  className="px-2"
                >
                  {label}
                </Button>
              ))}
            </div>
          </div>

          {/* Fixed at creation too: a player joining or leaving mid-run would
              leave routes with entries for players the run no longer has.
              A solo run keeps the column, so the band does not jump. */}
          <div>
            <span className="mb-1 block text-xs font-medium text-ink-muted">{t.playersLabel}</span>
            {mode === RunMode.SOULLINK ? (
              <div className="grid grid-cols-3 gap-2" role="group" aria-label={t.playersLabel}>
                {PLAYER_COUNTS.map((count) => (
                  <Button
                    key={count}
                    variant={playerCount === count ? "primary" : "secondary"}
                    aria-pressed={playerCount === count}
                    disabled={pending}
                    onClick={() => setPlayerCount(count)}
                    className="px-2"
                  >
                    {count}
                  </Button>
                ))}
              </div>
            ) : (
              <p className="flex h-11 items-center font-mono text-sm text-ink-muted">1</p>
            )}
          </div>

          {/* Decides whether the run is shown the game data's encounters and
              opponent teams, so it is asked before the run exists. */}
          <div>
            <span id={`${ids}-randomized`} className="mb-1 block text-xs font-medium text-ink-muted">
              {translations[lang].randomized.question}
            </span>
            <RandomizedChoice
              lang={lang}
              value={randomized}
              onChange={setRandomized}
              disabled={pending}
              labelledBy={`${ids}-randomized`}
            />
            <p className="mt-1 text-xs text-ink-subtle">{translations[lang].randomized.hint}</p>
          </div>

          {runs.length > 0 && (
            <div>
              <FieldLabel htmlFor={`${ids}-rules`}>{tNew.rulesFrom}</FieldLabel>
              <Select id={`${ids}-rules`} value={sourceKey} disabled={pending} onChange={(e) => setSourceKey(e.target.value)}>
                {runs.map((run) => (
                  <option key={run.accessKey} value={run.accessKey}>
                    {run.name}
                  </option>
                ))}
                <option value={DEFAULT_RULES}>{tNew.rulesDefault}</option>
              </Select>
              <p className="mt-1 text-xs text-ink-subtle">{tNew.rulesHint}</p>
            </div>
          )}

          {/* In line with the fields from xl (the margin is a label's
              height), at the band's end below that. */}
          <div className="flex justify-end sm:col-span-2 xl:col-span-1 xl:col-start-7 xl:mt-5">{createButton}</div>
        </div>
        {picked?.kind === "romhack" && !picked.translated && <EnglishOnlyNote lang={lang} className="mt-4" />}
        {/* Rarer options, folded away under the band: the Professor Oak
            Challenge replaces the Encounter tab with the edition's list
            (Mewlax's), so it is chosen with the run. */}
        <details className="group mt-4 border-t border-line pt-3">
          <summary className="cursor-pointer list-none text-sm font-semibold text-ink-muted hover:text-ink [&::-webkit-details-marker]:hidden">
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              className="mr-1 inline-block h-3 w-3 align-[-1px] transition-transform group-open:rotate-90 motion-reduce:transition-none"
            >
              <path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {tNew.more}
            {oakOn && <span className="ml-2 text-xs font-normal text-ink-subtle">· {translations[lang].oak.newRunLabel}</span>}
          </summary>
          <div className="mt-3 max-w-xs">
            <span className="mb-1 block text-xs font-medium text-ink-muted">{tNew.challengeLabel}</span>
            <label
              className={cn(
                "flex min-h-11 items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-semibold leading-tight",
                editions.length === 0
                  ? "cursor-not-allowed border-line text-ink-subtle"
                  : "cursor-pointer border-line-strong text-ink hover:bg-hover",
                oakOn && "border-2 border-accent",
              )}
            >
              <input
                type="checkbox"
                checked={oakOn}
                disabled={pending || editions.length === 0}
                onChange={(e) => {
                  setOak(e.target.checked);
                  // Mewlax's lists are the unrandomized game's
                  if (e.target.checked) setRandomized(false);
                }}
                className="h-4 w-4 shrink-0 accent-success"
              />
              {translations[lang].oak.newRunLabel}
            </label>
            {oakOn && editions.length > 1 && (
              <div className="mt-2">
                <FieldLabel htmlFor={`${ids}-oak-edition`}>{translations[lang].oak.edition}</FieldLabel>
                <Select
                  id={`${ids}-oak-edition`}
                  value={edition.key}
                  disabled={pending}
                  onChange={(e) => setOakEdition(e.target.value)}
                >
                  {editions.map((e) => (
                    <option key={e.key} value={e.key}>
                      {e.name}
                    </option>
                  ))}
                </Select>
              </div>
            )}
            <p className="mt-1 text-xs text-ink-subtle">
              {editions.length === 0 ? translations[lang].oak.newRunUnavailable : translations[lang].oak.newRunHint}
            </p>
          </div>
        </details>
      </div>

      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-end gap-x-4 gap-y-3">
          <div className="w-full sm:w-72">
            <FieldLabel htmlFor={`${ids}-search`}>{tNew.search}</FieldLabel>
            <Input
              id={`${ids}-search`}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              // Enter in the search field must not create the run.
              onKeyDown={(e) => {
                if (e.key === "Enter") e.preventDefault();
              }}
            />
          </div>
          <div>
            <span className="mb-1 block text-xs font-medium text-ink-muted">{tNew.generationFilter}</span>
            <div className="flex flex-wrap gap-1" role="group" aria-label={tNew.generationFilter}>
              <Button
                size="sm"
                variant={generation === null ? "primary" : "secondary"}
                aria-pressed={generation === null}
                onClick={() => setGeneration(null)}
              >
                {tNew.allGenerations}
              </Button>
              {generations.map((gen) => (
                <Button
                  key={gen}
                  size="sm"
                  variant={generation === gen ? "primary" : "secondary"}
                  aria-pressed={generation === gen}
                  aria-label={tNew.generation(gen)}
                  onClick={() => setGeneration(gen)}
                  className="w-10 px-0 font-mono"
                >
                  {gen}
                </Button>
              ))}
            </div>
          </div>
        </div>

        {groups.length === 0 && (
          <EmptyState
            title={tNew.noMatch}
            action={
              <Button
                size="sm"
                onClick={() => {
                  setQuery("");
                  setGeneration(null);
                }}
              >
                {tNew.resetFilter}
              </Button>
            }
          />
        )}
        {groups.map(([label, list]) => (
          <Section key={label} title={label} actions={<span className="font-mono text-xs text-ink-muted">{list.length}</span>}>
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-7 2xl:grid-cols-8">
              {list.map((card) => {
                const current = card.members.find((game) => game.id === gameId);
                const selected = current !== undefined;
                // The version the card stands for: the picked one, else the
                // one a click would pick (the page's language first).
                const game = current ?? defaultVariant(card, lang);
                const versions = card.members.length;
                const gameName = localizeName(card.names, lang);
                return (
                  <li key={card.key} className="relative">
                    {/* Several versions: the card sits on a small stack of
                        sheets, the count on its cover. */}
                    {versions > 1 && (
                      <>
                        <span aria-hidden="true" className="absolute inset-0 translate-x-1.5 -translate-y-1.5 rounded-md border border-line bg-sunken" />
                        <span aria-hidden="true" className="absolute inset-0 translate-x-[3px] -translate-y-[3px] rounded-md border border-line bg-panel" />
                      </>
                    )}
                    <button
                      type="button"
                      aria-pressed={selected}
                      disabled={pending}
                      onClick={() => {
                        if (!selected) setGameId(game.id);
                      }}
                      className={cn(
                        "relative flex h-full w-full flex-col gap-1.5 rounded-md border bg-panel p-2 text-left transition-colors hover:bg-hover disabled:cursor-not-allowed",
                        selected ? "border-accent ring-2 ring-accent" : "border-line",
                      )}
                    >
                      <span className="relative block">
                        <GameCover src={game.cover ?? card.members.find((m) => m.cover)?.cover} name={gameName} size="fill" />
                        {versions > 1 && (
                          <Badge className="absolute right-1 top-1 gap-1 font-mono shadow-sm">
                            <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3 w-3">
                              <path
                                d="M8 2 14 5 8 8 2 5Z M2 8l6 3 6-3 M2 11l6 3 6-3"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.5"
                                strokeLinejoin="round"
                                strokeLinecap="round"
                              />
                            </svg>
                            <span aria-hidden="true">{versions}</span>
                            <span className="sr-only">{tNew.versions(versions)}</span>
                          </Badge>
                        )}
                      </span>
                      <span className="line-clamp-2 break-words text-sm font-semibold leading-tight text-ink">{gameName}</span>
                      {/* The picked version under the name, so the card says
                          what the run will be. */}
                      {selected && versions > 1 && (
                        <span className="line-clamp-2 break-words text-xs font-medium leading-tight text-ink-muted">
                          {variantLabel(game, lang)}
                        </span>
                      )}
                      {/* The state in words too - the frame alone is colour. */}
                      <span className="mt-auto font-mono text-xs text-ink-muted">
                        {game.generation ? tNew.generation(game.generation) : ""}
                        {selected && ` · ${tNew.selected}`}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Section>
        ))}

        <CustomGameControls
          lang={lang}
          gameId={gameId}
          disabled={pending}
          onImported={setGameId}
          onRemoved={() => setGameId(games.find((game) => !isCustomPackId(game.id))?.id ?? "")}
        />
      </div>
    </form>
  );
}
