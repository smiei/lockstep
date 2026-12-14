"use client";

import { useState, useTransition } from "react";
import { useDropdown } from "@/lib/useDropdown";
import { useRouter } from "next/navigation";
import type { Pokemon } from "@/lib/data";
import type { EncounterView, SoulLinkView, FusableEncounter } from "@/lib/types";
import { formatCatalogueNumber } from "@/lib/routeNumbers";
import { LinkStatus, Player, RunMode } from "@/generated/prisma/enums";
import { markDead, markAlive, unfuseEncounter, swapFusion, loadBattleSetOptions } from "@/lib/actions";
import type { BattleSetOptions } from "@/lib/gameData";
import { BattleSetDialog } from "@/components/BattleSetDialog";
import { ShowdownExportDialog, type ShowdownTeamText } from "@/components/ShowdownExportDialog";
import { formatActionError } from "@/lib/actionErrors";
import { useDialog } from "@/components/DialogProvider";
import { ALL_TYPES } from "@/lib/effectiveness";
import { TYPE_LABELS } from "@/lib/pokemonTypes";
import type { Lang } from "@/lib/i18n/dictionary";
import { translations } from "@/lib/i18n/dictionary";
import { AddToTeamButton } from "@/components/AddToTeamButton";
import { EncounterTile } from "@/components/EncounterTile";
import { EvolveButton, RevertButton } from "@/components/EvolveControls";
import { FormPicker } from "@/components/FormPicker";
import { FuseDialog } from "@/components/FuseDialog";
import { PokemonInfoButton } from "@/components/PokemonDetailProvider";
import { TeamBar } from "@/components/TeamBar";
import { TypeBadge } from "@/components/TypeBadge";
import { teamTypeClashes, typesTakenByTeam } from "@/lib/primaryTypeRule";
import { Badge } from "@/components/ui/Badge";
import { useHideTypes } from "@/components/BlindflugProvider";
import { usePlayerLabel } from "@/components/PlayerNamesProvider";
import { usePersistentState } from "@/lib/usePersistentState";
import { useToast } from "@/components/ui/ToastProvider";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import { LabelRow, SpecimenLabel } from "@/components/ui/SpecimenLabel";
import { ChevronDownIcon } from "@/components/ActionIcons";
import { EmptyState } from "@/components/ui/Page";
import { FreeTeamDialog } from "@/components/FreeTeamDialog";

const SORT_MODE_KEY = "nuzlocke:linksSortMode";
// "Team einblenden", kept per device like the sort so it survives a tab switch.
const SHOW_TEAM_KEY = "nuzlocke:linksShowTeam";
type SortMode = "default" | "summe" | "summeMax";

export function LinksView({
  runKey,
  freeTeam,
  pokemonList,
  mode,
  players,
  lang,
  soulLinks,
  fusionEnabled = false,
  fusableEncounters = [],
  customSpritesOnly = false,
  primaryTypeRule = false,
  battleDefaultLevel = 50,
  showdownTeams = [],
  calcUrl = "",
  teamHasFusions = false,
}: {
  runKey: string;
  // Free-team run: the Team tab is the way in, not the Encounter tab.
  freeTeam: boolean;
  pokemonList: Pokemon[];
  mode: RunMode;
  // The run's players in order (src/lib/players.ts).
  players: Player[];
  lang: Lang;
  soulLinks: SoulLinkView[];
  // Infinite Fusion only (see CLAUDE.md) - gates the fuse/swap/unfuse UI.
  fusionEnabled?: boolean;
  fusableEncounters?: FusableEncounter[];
  customSpritesOnly?: boolean;
  // The run's Primary Type Rule (src/lib/primaryTypeRule.ts): mark clashes.
  primaryTypeRule?: boolean;
  // Where a new battle set starts (the next open level cap)
  battleDefaultLevel?: number;
  // The damage-calc export: each player's team as Showdown text
  showdownTeams?: ShowdownTeamText[];
  calcUrl?: string;
  teamHasFusions?: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const { confirm } = useDialog();
  const playerLabel = usePlayerLabel();
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [, startTransition] = useTransition();
  const [sortMode, setSortMode] = usePersistentState<SortMode>(SORT_MODE_KEY, "default");
  const [freeOpen, setFreeOpen] = useState(false);
  const [fuseHost, setFuseHost] = useState<{ id: number; pokemonId: number; player: Player } | null>(
    null,
  );
  const [evolvableOnly, setEvolvableOnly] = useState(false);
  // The battle-set dialog: its Pokémon, and the pick lists, loaded once on
  // first open (loadBattleSetOptions) and kept for the visit
  const [battleTarget, setBattleTarget] = useState<EncounterView | null>(null);
  const [battleOptions, setBattleOptions] = useState<BattleSetOptions | null>(null);
  const [battleLoadingId, setBattleLoadingId] = useState<number | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [showTeam, setShowTeam] = usePersistentState<boolean>(SHOW_TEAM_KEY, false);
  // Blind flight's "hide Pokémon types too" takes the type filter with it.
  const hideTypes = useHideTypes();
  const [typeFilter, setTypeFilter] = useState<string[]>([]);
  const {
    open: typeMenuOpen,
    toggle: toggleTypeMenu,
    containerRef: typeMenuRef,
  } = useDropdown();
  const [deadMenuId, setDeadMenuId] = useState<number | null>(null);
  const [deadCause, setDeadCause] = useState("");
  const t = translations[lang];
  const isClassic = mode === RunMode.CLASSIC;

  // The team lives in the drawer (TeamBar), with all of its controls; the side
  // column is the rest of the collection - the Box (caught, alive, off the
  // team) and the Memorial. "Team einblenden" lists the team here too, so the
  // sort and filters can rank every living link at once (e.g. by BST).
  const collectionLinks = soulLinks.filter(
    (l) => showTeam || l.status === LinkStatus.DEAD || l.teamPosition === null,
  );

  // Only offer types that actually occur in the listed Pokémon, in canonical
  // chart order.
  const availableTypes = ALL_TYPES.filter((type) =>
    collectionLinks.some((l) => l.encounters.some((e) => e.types.includes(type))),
  );

  function toggleType(type: string) {
    setTypeFilter((prev) =>
      prev.includes(type) ? prev.filter((x) => x !== type) : [...prev, type],
    );
  }

  function totalSumme(link: SoulLinkView) {
    return link.encounters.reduce((sum, e) => sum + e.summe, 0);
  }

  // Combined BST if every encounter of the link fully evolved (within the dex).
  function totalSummeMax(link: SoulLinkView) {
    return link.encounters.reduce((sum, e) => sum + e.summeMax, 0);
  }

  const teamLinks = soulLinks.filter(
    (l) => l.teamPosition !== null && l.status !== LinkStatus.DEAD,
  );
  // The Primary Type Rule's marks; none while Blind flight hides the types.
  const checkTypes = primaryTypeRule && !hideTypes;
  const typeClashes = checkTypes ? teamTypeClashes(teamLinks) : new Map<number, string[]>();
  const typeNames = (types: string[]) => types.map((type) => TYPE_LABELS[lang][type] ?? type).join(", ");

  // Dead links always sink to the end; within alive/dead groups the chosen
  // sort applies (server order already has dead last for the default sort).
  // The team drawer's slot picker uses the same order, so the list it offers
  // reads like the Box below.
  const compareLinks = (a: SoulLinkView, b: SoulLinkView) =>
    Number(a.status === LinkStatus.DEAD) - Number(b.status === LinkStatus.DEAD) ||
    (sortMode === "summe"
      ? totalSumme(b) - totalSumme(a)
      : sortMode === "summeMax"
        ? totalSummeMax(b) - totalSummeMax(a)
        : 0);
  const sortedLinks = [...collectionLinks].sort(compareLinks);

  const visibleLinks = sortedLinks.filter((link) => {
    // A fusion's body evolves on its own, so it counts too.
    if (
      evolvableOnly &&
      !link.encounters.some(
        (e) =>
          e.evolvesTo.some((t) => t.available) ||
          (e.body?.evolvesTo.some((t) => t.available) ?? false),
      )
    )
      return false;
    // Type filter (OR): keep the link if any of its Pokémon has a selected type.
    if (
      !hideTypes &&
      typeFilter.length > 0 &&
      !link.encounters.some((e) => e.types.some((ty) => typeFilter.includes(ty)))
    )
      return false;
    return true;
  });

  const filtersActive = evolvableOnly || typeFilter.length > 0;
  const boxLinks = visibleLinks.filter((l) => l.status !== LinkStatus.DEAD);
  const deadLinks = visibleLinks.filter((l) => l.status === LinkStatus.DEAD);

  function resetFilters() {
    setEvolvableOnly(false);
    setTypeFilter([]);
  }

  function handleMarkDead(id: number, deathPlayer?: Player) {
    setPendingId(id);
    setDeadMenuId(null);
    const cause = deadCause;
    setDeadCause("");
    startTransition(async () => {
      const result = await markDead(runKey, id, deathPlayer ?? null, cause);
      if (!result.success) toast.error(formatActionError(result.error, lang));
      router.refresh();
      setPendingId(null);
    });
  }

  function handleMarkAlive(id: number) {
    setPendingId(id);
    startTransition(async () => {
      const result = await markAlive(runKey, id);
      if (!result.success) toast.error(formatActionError(result.error, lang));
      router.refresh();
      setPendingId(null);
    });
  }

  async function openBattleSet(e: EncounterView) {
    if (battleOptions) {
      setBattleTarget(e);
      return;
    }
    setBattleLoadingId(e.id);
    const result = await loadBattleSetOptions(runKey, lang);
    setBattleLoadingId(null);
    if (!result.success) {
      toast.error(t.links.battle.loadFailed);
      return;
    }
    setBattleOptions(result.options);
    setBattleTarget(e);
  }

  function handleSwap(hostEncounterId: number) {
    setPendingId(hostEncounterId);
    startTransition(async () => {
      const result = await swapFusion(runKey, hostEncounterId);
      if (!result.success) toast.error(formatActionError(result.error, lang));
      router.refresh();
      setPendingId(null);
    });
  }

  async function handleUnfuse(hostEncounterId: number) {
    if (!(await confirm({ message: t.links.unfuseConfirm, danger: true }))) return;
    setPendingId(hostEncounterId);
    startTransition(async () => {
      const result = await unfuseEncounter(runKey, hostEncounterId);
      if (!result.success) toast.error(formatActionError(result.error, lang));
      router.refresh();
      setPendingId(null);
    });
  }

  const addButton = freeTeam ? (
    <Button size="sm" variant="primary" onClick={() => setFreeOpen(true)}>
      {t.links.free.add}
    </Button>
  ) : null;
  const exportButton =
    showdownTeams.length > 0 ? (
      <Button size="sm" variant="ghost" onClick={() => setExportOpen(true)}>
        {t.links.battle.exportOpen}
      </Button>
    ) : null;
  const freeDialog = freeTeam ? (
    <FreeTeamDialog
      open={freeOpen}
      onClose={() => setFreeOpen(false)}
      runKey={runKey}
      players={players}
      lang={lang}
      pokemonList={pokemonList}
    />
  ) : null;

  // Per-Pokémon controls - evolve, forme, revert, and Infinite Fusion's fuse/
  // swap/split - shared by the drawer's trays (handed to TeamBar) and the Box
  // entries, so a Pokémon has the same buttons wherever it sits. `compact` is
  // the drawer's: two specimens share a tray, so the row is centred under its
  // specimen and the buttons are narrower (still 40px tall). `inDrawer` drops
  // "Revert evolution" from the team: late in a run nearly every member is
  // fully evolved, so it was the one button left on each tray and mostly
  // noise. The Box below keeps it, for the team's Pokémon too ("Show team").
  function encounterControls(e: EncounterView, isDead: boolean, compact = false, inDrawer = false) {
    return (
      <>
        {!isDead && (
          <div className={`mt-1 flex flex-wrap gap-1.5 ${compact ? "justify-center" : ""}`}>
            <EvolveButton
              runKey={runKey}
              lang={lang}
              encounterId={e.id}
              targets={e.evolvesTo}
              compact={compact}
            />
            <FormPicker
              runKey={runKey}
              lang={lang}
              encounterId={e.id}
              currentId={e.pokemonId}
              options={e.formOptions}
            />
            {e.evolvesFrom && !inDrawer && (
              <RevertButton runKey={runKey} lang={lang} encounterId={e.id} compact={compact} />
            )}
            <Button
              size="sm"
              loading={battleLoadingId === e.id}
              aria-label={t.links.battle.openFor(e.nickname ?? e.pokemonName)}
              onClick={() => openBattleSet(e)}
            >
              {e.battleSet?.level ? `${t.links.battle.open} · ${e.battleSet.level}` : t.links.battle.open}
            </Button>
            {fusionEnabled && !e.body && (
              <Button
                size="sm"
                onClick={() => setFuseHost({ id: e.id, pokemonId: e.pokemonId, player: e.player })}
              >
                {t.links.fuse}
              </Button>
            )}
            {fusionEnabled && e.body && (
              <>
                <Button
                  size="sm"
                  disabled={pendingId === e.id}
                  title={t.links.swapTitle}
                  onClick={() => handleSwap(e.id)}
                >
                  {t.links.swap}
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  disabled={pendingId === e.id}
                  onClick={() => handleUnfuse(e.id)}
                >
                  {t.links.unfuse}
                </Button>
              </>
            )}
          </div>
        )}
        {e.body && (
          <div className="mt-2 w-full rounded-md border border-line-strong bg-sunken p-2 text-left">
            <p className="mb-1 flex items-center gap-1 text-xs font-medium text-ink-muted">
              {t.links.bodyLabel}: {e.body.pokemonName} · {e.body.routeName}
              <span className="origin-left scale-[0.6]">
                <PokemonInfoButton pokemonId={e.body.pokemonId} label={e.body.pokemonName} />
              </span>
            </p>
            {!isDead && (
              <div className="flex flex-wrap gap-1.5">
                <EvolveButton
                  runKey={runKey}
                  lang={lang}
                  encounterId={e.body.encounterId}
                  targets={e.body.evolvesTo}
                />
                <FormPicker
                  runKey={runKey}
                  lang={lang}
                  encounterId={e.body.encounterId}
                  currentId={e.body.pokemonId}
                  options={e.body.formOptions}
                />
                {e.body.evolvesFrom && !inDrawer && (
                  <RevertButton runKey={runKey} lang={lang} encounterId={e.body.encounterId} />
                )}
              </div>
            )}
          </div>
        )}
      </>
    );
  }


  // One Box or Memorial entry: the group's Pokémon in compact rows, its label,
  // and what can be done with it from here.
  function collectionEntry(link: SoulLinkView) {
    const isDead = link.status === LinkStatus.DEAD;
    // Only listed while "Team einblenden" is on; its controls stay in the drawer.
    const onTeam = !isDead && link.teamPosition !== null;
    const summe = totalSumme(link);
    const summeMax = totalSummeMax(link);
    const number =
      link.routeNumber !== null ? t.links.labelNumber(formatCatalogueNumber(link.routeNumber)) : null;
    // Same collectors row as the drawer's labels, in the entries' order.
    const collectorsRow = (
      <LabelRow
        left={
          <span title={t.links.collectedBy}>
            {t.links.labelCollectors(
              [...new Set(link.encounters.map((e) => playerLabel(e.player)))].join(" · "),
            )}
          </span>
        }
      />
    );
    return (
      <div
        key={link.id}
        className={`flex min-w-0 flex-col rounded-sm bg-panel p-3 ${
          onTeam ? "border-2 border-success-solid ring-4 ring-success-bg" : "border border-line"
        }`}
      >
        {/* One dense row per Pokémon, controls beside it (compact). */}
        <div className="flex flex-col gap-2.5">
          {link.encounters.map((e) => (
            <EncounterTile
              key={e.id}
              encounter={e}
              isDead={isDead}
              isClassic={isClassic}
              showRoute={link.linkIds.length > 1}
              variant="compact"
              lang={lang}
              // On the team, the drawer's tile is the jump target.
              anchor={!onTeam}
            >
              {encounterControls(e, isDead, true)}
            </EncounterTile>
          ))}
        </div>

        <div className="mt-auto pt-3">
          {isDead ? (
            <SpecimenLabel dead>
              <LabelRow strong left={number ?? link.routeName} right={t.links.dead} />
              {number && <LabelRow left={link.routeName} right={`Σ ${summe}`} />}
              {collectorsRow}
              {(link.deathPlayer || link.deathCause) && (
                <p className="font-medium text-danger">
                  {link.deathPlayer && t.links.deadBy(playerLabel(link.deathPlayer))}
                  {link.deathPlayer && link.deathCause ? " · " : ""}
                  {link.deathCause}
                </p>
              )}
            </SpecimenLabel>
          ) : (
            <SpecimenLabel>
              {number && <LabelRow strong left={number} />}
              <LabelRow
                left={link.routeName}
                right={summeMax > summe ? `Σ ${summe} → ${summeMax}` : `Σ ${summe}`}
              />
              {collectorsRow}
            </SpecimenLabel>
          )}
        </div>

        {/* Mark-dead menu: optional cause + (SoulLink) who lost their mon. */}
        {!isDead && deadMenuId === link.id && (
          <div className="mt-3 rounded-md border border-danger-line bg-danger-bg p-2">
            <Input
              size="sm"
              type="text"
              value={deadCause}
              onChange={(e) => setDeadCause(e.target.value)}
              maxLength={80}
              placeholder={t.links.deathCausePlaceholder}
              aria-label={t.links.deathCausePlaceholder}
              className="mb-2"
            />
            {isClassic ? (
              <Button
                size="sm"
                variant="danger"
                loading={pendingId === link.id}
                onClick={() => handleMarkDead(link.id)}
              >
                {t.links.markDead}
              </Button>
            ) : (
              <>
                <p className="mb-1.5 text-xs font-medium text-ink-muted">{t.links.whoLost}</p>
                <div className="flex flex-wrap gap-1.5">
                  {players.map((p) => (
                    <Button
                      key={p}
                      size="sm"
                      variant="danger"
                      disabled={pendingId === link.id}
                      onClick={() => handleMarkDead(link.id, p)}
                    >
                      {playerLabel(p)}
                    </Button>
                  ))}
                  {/* No blame: deathPlayer stays null (counts as unattributed). */}
                  <Button
                    size="sm"
                    disabled={pendingId === link.id}
                    onClick={() => handleMarkDead(link.id)}
                  >
                    {t.links.noAttribution}
                  </Button>
                </div>
              </>
            )}
          </div>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          {isDead ? (
            <Button
              size="sm"
              loading={pendingId === link.id}
              onClick={() => handleMarkAlive(link.id)}
            >
              {t.links.revive}
            </Button>
          ) : onTeam ? (
            <>
              <Badge tone="success">
                {t.links.onTeamTag} · {t.links.labelSlot((link.teamPosition ?? 0) + 1)}
              </Badge>
              {typeClashes.has(link.id) && (
                <Badge tone="warning">{t.links.typeClash(typeNames(typeClashes.get(link.id)!))}</Badge>
              )}
            </>
          ) : (
            <>
              {checkTypes && typesTakenByTeam(teamLinks, link).length > 0 && (
                <Badge tone="warning">{t.links.typeTaken(typeNames(typesTakenByTeam(teamLinks, link)))}</Badge>
              )}
              <AddToTeamButton runKey={runKey} lang={lang} linkId={link.id} teamLinks={teamLinks} />
              <Button
                size="sm"
                variant="danger"
                disabled={pendingId === link.id}
                aria-expanded={deadMenuId === link.id}
                onClick={() => {
                  setDeadCause("");
                  setDeadMenuId(deadMenuId === link.id ? null : link.id);
                }}
              >
                {t.links.markDead}
              </Button>
            </>
          )}
        </div>
      </div>
    );
  }
  if (soulLinks.length === 0) {
    // A free-team run starts here every time, so the way to add the first
    // member has to be reachable from the empty state itself.
    return (
      <>
        <EmptyState
          title={isClassic ? t.links.emptyClassic : t.links.emptySoullink}
          action={addButton ?? undefined}
        />
        {freeDialog}
      </>
    );
  }

  return (
    <div>
      {freeDialog}
      {exportOpen && showdownTeams.length > 0 && (
        <ShowdownExportDialog
          onClose={() => setExportOpen(false)}
          lang={lang}
          teams={showdownTeams}
          calcUrl={calcUrl}
          hasFusions={teamHasFusions}
        />
      )}
      {battleTarget && battleOptions && (
        <BattleSetDialog
          key={battleTarget.id}
          onClose={() => setBattleTarget(null)}
          runKey={runKey}
          lang={lang}
          encounterId={battleTarget.id}
          pokemonName={battleTarget.nickname ?? battleTarget.pokemonName}
          set={battleTarget.battleSet}
          defaultLevel={battleDefaultLevel}
          options={battleOptions}
        />
      )}
      {fusionEnabled && (
        <FuseDialog
          open={fuseHost !== null}
          onClose={() => setFuseHost(null)}
          runKey={runKey}
          hostEncounterId={fuseHost?.id ?? 0}
          hostPokemonId={fuseHost?.pokemonId ?? 0}
          hostPlayer={fuseHost?.player ?? Player.PLAYER1}
          candidates={fusableEncounters}
          lang={lang}
          customSpritesOnly={customSpritesOnly}
        />
      )}
      {/* The drawer (team) on top, the rest of the collection below it at
          every width. It used to sit beside the drawer from 105rem up as a
          24rem column, which left most of a desktop page empty once the
          drawer had scrolled away. */}
      <div>
        <TeamBar
          runKey={runKey}
          mode={mode}
          players={players}
          lang={lang}
          links={soulLinks}
          renderControls={(e) => encounterControls(e, false, true, true)}
          actions={
            <>
              {exportButton}
              {addButton}
            </>
          }
          compareLinks={compareLinks}
          typeClashes={typeClashes}
        />

        <aside className="min-w-0">
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="text-lg font-bold tracking-tight text-ink">{t.links.boxHeading}</h2>
            <span className="font-mono text-sm tabular-nums text-ink-muted">{boxLinks.length}</span>
          </div>
          {/* The filters scope this column only - the team above is always
              shown whole. */}
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2">
              <label htmlFor="links-sort" className="text-sm font-medium text-ink-muted">
                {t.links.sortLabel}
              </label>
              {/* Select is w-full of its box, so the width is set here rather
                  than through className - `cn` is a plain join and cannot
                  drop w-full. */}
              <div className="w-52">
                <Select
                  id="links-sort"
                  size="sm"
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as SortMode)}
                >
                  <option value="default">{t.links.sortDefault}</option>
                  <option value="summe">{t.links.sortSumme}</option>
                  <option value="summeMax">{t.links.sortSummeMax}</option>
                </Select>
              </div>
            </div>
            <Button
              size="sm"
              variant={showTeam ? "primary" : "secondary"}
              aria-pressed={showTeam}
              title={t.links.filterShowTeamTitle}
              onClick={() => setShowTeam((v) => !v)}
            >
              {t.links.filterShowTeam}
            </Button>
            <Button
              size="sm"
              variant={evolvableOnly ? "primary" : "secondary"}
              aria-pressed={evolvableOnly}
              title={t.links.filterEvolvableTitle}
              onClick={() => setEvolvableOnly((v) => !v)}
            >
              {t.links.filterEvolvable}
            </Button>
            {!hideTypes && (
              <div ref={typeMenuRef} className="relative">
                <Button
                  size="sm"
                  variant={typeFilter.length > 0 ? "primary" : "secondary"}
                  aria-expanded={typeMenuOpen}
                  title={t.links.filterTypesTitle}
                  onClick={toggleTypeMenu}
                >
                  {t.links.filterTypes}
                  {typeFilter.length > 0 && <span className="tabular-nums">({typeFilter.length})</span>}
                  <ChevronDownIcon className="h-4 w-4" />
                </Button>
                {typeMenuOpen && (
                  <div className="absolute right-0 z-20 mt-1 w-56 rounded-lg border border-line bg-panel p-1 shadow-lg">
                    <div className="max-h-72 overflow-y-auto">
                      {availableTypes.map((type) => (
                        <label
                          key={type}
                          className="flex h-10 cursor-pointer items-center gap-2 rounded-md px-2 hover:bg-hover"
                        >
                          <input
                            type="checkbox"
                            checked={typeFilter.includes(type)}
                            onChange={() => toggleType(type)}
                            className="accent-success"
                          />
                          <TypeBadge type={type} lang={lang} />
                          <span className="text-sm text-ink">{TYPE_LABELS[lang][type] ?? type}</span>
                        </label>
                      ))}
                    </div>
                    {typeFilter.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setTypeFilter([])}
                        className="mt-1 h-10 w-full rounded-md px-2 text-left text-sm text-ink-muted hover:bg-hover hover:text-ink"
                      >
                        {t.links.filterTypesClear}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {visibleLinks.length === 0 ? (
            <EmptyState
              title={t.links.noMatches}
              action={
                filtersActive ? (
                  <Button size="sm" onClick={resetFilters}>
                    {t.links.filterTypesClear}
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              {boxLinks.length > 0 ? (
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 min-[105rem]:grid-cols-4">
                  {boxLinks.map((link) => collectionEntry(link))}
                </div>
              ) : (
                // Everything caught is on the team (or dead) - an empty tray,
                // not the "nothing matches your filters" message.
                <p className="rounded-sm border border-dashed border-line-strong bg-panel/50 px-3 py-4 text-center text-sm text-ink-subtle">
                  {t.links.teamEmpty}
                </p>
              )}
              {deadLinks.length > 0 && (
                <>
                  <div className="mt-8 mb-3 flex items-baseline justify-between gap-2">
                    <h2 className="text-lg font-bold tracking-tight text-ink">{t.overview.memorial}</h2>
                    <span className="font-mono text-sm tabular-nums text-ink-muted">{deadLinks.length}</span>
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 min-[105rem]:grid-cols-4">
                    {deadLinks.map((link) => collectionEntry(link))}
                  </div>
                </>
              )}
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
