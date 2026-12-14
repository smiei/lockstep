"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { RandomizedChoice } from "@/components/RandomizedChoice";
import { applyRulePreset, exportRouteOrder, saveRules, updateRunSettings } from "@/lib/actions";
import { formatActionError } from "@/lib/actionErrors";
import { useDialog } from "@/components/DialogProvider";
import type { Lang } from "@/lib/i18n/dictionary";
import { translations } from "@/lib/i18n/dictionary";
import { PLAYER_NAME_MAX, type RunSettings } from "@/lib/runSettings";
import { DebugOrderDialog } from "@/components/DebugOrderDialog";
import { CAP_TEAM_OFFSET_MAX } from "@/lib/levelCapRule";
import { RunMode, type Player } from "@/generated/prisma/enums";
import { useToast } from "@/components/ui/ToastProvider";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { RulePresetDialog, type RulePresetSummary } from "@/components/RulePresetDialog";
import { PageHeader, Section } from "@/components/ui/Page";
import { IS_PUBLIC_INSTANCE } from "@/lib/instance";
import { startTour } from "@/lib/tourStore";
import { useExternalImagesAllowed } from "@/components/SpriteConsentProvider";
import type { EvolutionOverrideCategory } from "@/lib/data";

// The boolean rule toggles (playerNames and capTeamOffset are handled separately).
type BooleanSettingKey = Exclude<keyof RunSettings, "playerNames" | "capTeamOffset" | "randomized" | "oakEdition">;

// react-markdown emits bare elements and Tailwind's preflight strips all
// default styles, so every rendered element gets its look via this mapping.
//
// Two things here are deliberate. The levels are shifted down by one - a `#` in
// the notes renders as an <h2>, not an <h1> - because the page already has its
// <h1> in the PageHeader, and a document embedded in a page must not open a
// second one. And every size is one step below what it was: a `#` used to be
// text-2xl, which made a heading inside the notes louder than the page title.
// An image in the rules text comes from whatever host the author typed. On a
// public instance that is a third-party request like any hotlinked sprite, so
// it waits for the visitor's image consent (and never sends a referrer);
// until then the image is a plain link to it.
function RulesImage({ src, alt }: React.ComponentProps<"img">) {
  const allowed = useExternalImagesAllowed();
  if (typeof src !== "string" || !src) return null;
  if (!allowed) {
    return (
      <a href={src} className="underline underline-offset-2" rel="noreferrer noopener" referrerPolicy="no-referrer">
        {alt || src}
      </a>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt ?? ""} loading="lazy" referrerPolicy="no-referrer" className="max-w-full" />;
}

const markdownComponents = {
  h1: (props: React.ComponentProps<"h2">) => (
    <h2 className="mb-3 mt-6 text-xl font-bold first:mt-0" {...props} />
  ),
  h2: (props: React.ComponentProps<"h3">) => (
    <h3
      className="mb-2 mt-6 border-b border-line pb-1 text-lg font-semibold first:mt-0"
      {...props}
    />
  ),
  h3: (props: React.ComponentProps<"h4">) => (
    <h4 className="mb-2 mt-4 text-base font-semibold first:mt-0" {...props} />
  ),
  p: (props: React.ComponentProps<"p">) => <p className="my-2 leading-relaxed" {...props} />,
  ul: (props: React.ComponentProps<"ul">) => (
    <ul className="my-2 list-disc space-y-1 pl-6" {...props} />
  ),
  ol: (props: React.ComponentProps<"ol">) => (
    <ol className="my-2 list-decimal space-y-1 pl-6" {...props} />
  ),
  li: (props: React.ComponentProps<"li">) => <li className="leading-relaxed" {...props} />,
  code: (props: React.ComponentProps<"code">) => (
    <code className="rounded-md bg-sunken px-1 py-0.5 text-sm" {...props} />
  ),
  blockquote: (props: React.ComponentProps<"blockquote">) => (
    <blockquote
      className="my-2 border-l-4 border-line-strong pl-3 italic text-ink-muted"
      {...props}
    />
  ),
  a: (props: React.ComponentProps<"a">) => <a className="underline underline-offset-2" {...props} />,
  hr: () => <hr className="my-4 border-line" />,
  img: RulesImage,
};

// The switches by theme, in display order. Some are children of another one
// (CLAUSE_PARENTS): indented under it and muted while any parent is off.
type GroupId = "catching" | "caps" | "blindflug" | "randomizer" | "run";
const GROUPS: [GroupId, BooleanSettingKey[]][] = [
  [
    "catching",
    [
      "speciesClause",
      // SoulLink only: the per-player variants of the clause.
      "speciesClausePerPlayer",
      "speciesClauseLinkedLocksAll",
      "staticsExemptFromClause",
      // Infinite Fusion only, and a child of the clause like the line above it.
      "fusionLocksBothFamilies",
      "shinyClause",
      "nicknames",
      "primaryTypeRule",
    ],
  ],
  // Followed by the capTeamOffset row (see the group's render below).
  ["caps", ["capsGymsOnly"]],
  ["blindflug", ["blindflug", "blindflugPermanent", "blindflugTypes"]],
  [
    "randomizer",
    [
      "evolutionOverridesImpossible",
      "evolutionOverridesEasier",
      "evolutionOverridesTimeBased",
      // Infinite Fusion only, next to the other randomizer rules.
      "randomizerFuseEverything",
    ],
  ],
  [
    "run",
    [
      "freeTeam",
      "statics",
      // Only packs with optional static locations (Pokémon Odyssey's F.O.E.s).
      "optionalStatics",
      // HeartGold/SoulSilver only: whether Kanto is part of the run.
      "includeKanto",
      // Only packs whose game has a no-trade option (see EVOLUTION_TOGGLES).
      "evolutionOverridesNoTrade",
      // Infinite Fusion only - filtered out for every other pack, where
      // there is nothing to fuse.
      "wildFusionSplit",
      "customSpritesOnly",
    ],
  ],
];

// A toggle's parents, nearest last. The depth of the chain is its indentation.
const CLAUSE_PARENTS: Partial<Record<BooleanSettingKey, BooleanSettingKey[]>> = {
  blindflugPermanent: ["blindflug"],
  blindflugTypes: ["blindflug"],
  speciesClausePerPlayer: ["speciesClause"],
  speciesClauseLinkedLocksAll: ["speciesClause", "speciesClausePerPlayer"],
  staticsExemptFromClause: ["speciesClause"],
  optionalStatics: ["statics"],
  fusionLocksBothFamilies: ["speciesClause"],
};

// Children that can be set while their parent is off: the choice is kept for
// whenever the parent comes on (Blindflug is often switched from the header
// icon mid-session, so its options are prepared here beforehand).
const PRESETTABLE_CHILDREN = new Set<BooleanSettingKey>(["blindflugTypes"]);

// Toggles that only mean something with more than one player.
const SOULLINK_ONLY_TOGGLES = new Set<BooleanSettingKey>([
  "speciesClausePerPlayer",
  "speciesClauseLinkedLocksAll",
]);

// Toggles that only mean something in a pack with fusions.
const FUSION_ONLY_TOGGLES = new Set<BooleanSettingKey>([
  "customSpritesOnly",
  "wildFusionSplit",
  "fusionLocksBothFamilies",
  "randomizerFuseEverything",
]);

// The evolution rules (the randomizer's three, the game's own no-trade
// option), each shown only when the game pack has changes for it
// (evolution-overrides.json) - elsewhere they would do nothing.
const EVOLUTION_TOGGLES: Partial<Record<BooleanSettingKey, EvolutionOverrideCategory>> = {
  evolutionOverridesImpossible: "impossible",
  evolutionOverridesEasier: "easier",
  evolutionOverridesTimeBased: "timeBased",
  evolutionOverridesNoTrade: "noTrade",
};

// Toggles that only mean something in a game with a second region.
const KANTO_ONLY_TOGGLES = new Set<BooleanSettingKey>(["includeKanto"]);

// Toggles that only mean something in a game with optional static locations.
const OPTIONAL_STATICS_TOGGLES = new Set<BooleanSettingKey>(["optionalStatics"]);

// One switch row of the rule toggles.
// The whole row is the control; it used to be a 20x36px target sitting at the
// far end.
function ToggleRow({
  label,
  description,
  on,
  disabled = false,
  depth = 0,
  onToggle,
}: {
  label: string;
  description: string;
  on: boolean;
  disabled?: boolean;
  // 0 = a rule of its own, 1-2 = nested under the toggle(s) it refines.
  depth?: number;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={onToggle}
      className={`flex w-full items-center justify-between gap-4 py-3 pr-4 text-left transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:hover:bg-transparent ${
        depth === 2 ? "pl-12" : depth === 1 ? "pl-8" : "pl-4"
      }`}
    >
      {/* A locked row is muted, not faded: text under opacity drops below
          the contrast floor. Only the track (no text) is dimmed. */}
      <span className="min-w-0">
        <span className={`block text-sm ${depth === 0 ? "font-semibold" : "font-medium"} ${disabled ? "text-ink-muted" : "text-ink"}`}>{label}</span>
        <span className="block max-w-prose text-xs text-ink-muted">{description}</span>
      </span>
      <span className={disabled ? "opacity-50" : undefined}>
        <SwitchTrack on={on} />
      </span>
    </button>
  );
}

// Purely presentational: the surrounding row carries role="switch" and the
// aria-checked state, so this must not be focusable or announced on its own.
function SwitchTrack({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={`relative block h-5 w-9 shrink-0 rounded-full transition-colors ${
        on ? "bg-success-solid" : "bg-line-strong"
      }`}
    >
      <span
        className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-[left] motion-reduce:transition-none ${
          on ? "left-[18px]" : "left-0.5"
        }`}
      />
    </span>
  );
}

export function RulesView({
  runKey,
  lang,
  mode,
  players,
  markdown,
  defaultMarkdown,
  settings,
  presets,
  fusionEnabled = false,
  kantoEnabled = false,
  optionalStaticsEnabled = false,
  evolutionCategories = [],
}: {
  runKey: string;
  lang: Lang;
  mode: RunMode;
  // The run's players in order (src/lib/players.ts).
  players: Player[];
  markdown: string;
  defaultMarkdown: string;
  settings: RunSettings;
  // The run's game pack has fusions (Infinite Fusion) - gates the toggles
  // that only mean something there.
  fusionEnabled?: boolean;
  // The game has a Kanto to leave out (HeartGold/SoulSilver).
  kantoEnabled?: boolean;
  // The game has static locations only a house rule takes in (routes.json `optional`).
  optionalStaticsEnabled?: boolean;
  // The randomizer rules the game pack has evolution changes for.
  evolutionCategories?: EvolutionOverrideCategory[];
  // App-wide, not run-scoped - the same list appears in every run.
  presets: RulePresetSummary[];
}) {
  const router = useRouter();
  const toast = useToast();
  const { confirm } = useDialog();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(markdown);
  const [notesOpen, setNotesOpen] = useState(true);
  const [presetDialogOpen, setPresetDialogOpen] = useState(false);
  // The order report is fetched before its dialog opens, so the dialog needs
  // no loading state and no effect.
  const [orderText, setOrderText] = useState<string | null>(null);
  const [exporting, startExport] = useTransition();
  const randomizedId = useId();
  const [pending, startTransition] = useTransition();
  // Optimistic toggle state; server state (possibly changed on another
  // device via live sync) wins whenever a refresh delivers new props -
  // synced during render (not in an effect) per the React docs pattern.
  const [local, setLocal] = useState(settings);
  const [names, setNames] = useState(settings.playerNames);
  const [prevSettings, setPrevSettings] = useState(settings);
  if (prevSettings !== settings) {
    setPrevSettings(settings);
    setLocal(settings);
    setNames(settings.playerNames);
  }
  const t = translations[lang].rules;

  function handleToggle(key: BooleanSettingKey) {
    const next = !local[key];
    setLocal((prev) => ({ ...prev, [key]: next }));
    startTransition(async () => {
      const result = await updateRunSettings(runKey, { [key]: next });
      if (result.success) {
        router.refresh();
      } else {
        setLocal((prev) => ({ ...prev, [key]: !next }));
        toast.error(formatActionError(result.error, lang));
      }
    });
  }

  function handleTeamOffset(next: number) {
    const previous = local.capTeamOffset;
    if (next === previous) return;
    setLocal((prev) => ({ ...prev, capTeamOffset: next }));
    startTransition(async () => {
      const result = await updateRunSettings(runKey, { capTeamOffset: next });
      if (result.success) {
        router.refresh();
      } else {
        setLocal((prev) => ({ ...prev, capTeamOffset: previous }));
        toast.error(formatActionError(result.error, lang));
      }
    });
  }

  // Not a rule but a property of the run (never in a preset): whether the
  // game data's encounters and opponent teams may be shown.
  function handleRandomized(next: boolean) {
    const previous = local.randomized;
    if (next === previous) return;
    setLocal((prev) => ({ ...prev, randomized: next }));
    startTransition(async () => {
      const result = await updateRunSettings(runKey, { randomized: next });
      if (result.success) {
        router.refresh();
      } else {
        setLocal((prev) => ({ ...prev, randomized: previous }));
        toast.error(formatActionError(result.error, lang));
      }
    });
  }

  function commitName(player: Player, value: string) {
    const trimmed = value.trim().slice(0, PLAYER_NAME_MAX);
    if (trimmed === settings.playerNames[player]) return;
    const previous = names;
    const nextNames = { ...names, [player]: trimmed };
    setNames(nextNames);
    startTransition(async () => {
      const result = await updateRunSettings(runKey, { playerNames: nextNames });
      if (result.success) {
        // The one action in the app whose effect is invisible where it is
        // triggered: the field is uncontrolled, so it looks identical after a
        // save, and the names it changes are rendered on other tabs.
        toast.success(translations[lang].dialog.saved);
        router.refresh();
      } else {
        // The same rollback the toggles do. Without it the state kept a name
        // the server had rejected.
        setNames(previous);
        toast.error(formatActionError(result.error, lang));
      }
    });
  }

  // Overwrites both halves of this tab at once, so it asks first. The select
  // is an action menu rather than a stored choice - nothing links a run to the
  // preset it was loaded from, and the moment a toggle is flipped the run has
  // diverged anyway - so it snaps back to the placeholder afterwards.
  async function handleApplyPreset(presetId: number) {
    const preset = presets.find((entry) => entry.id === presetId);
    if (!preset) return;
    if (!(await confirm({ message: t.presets.applyConfirm(preset.name) }))) return;
    startTransition(async () => {
      const result = await applyRulePreset(runKey, presetId);
      if (result.success) {
        toast.success(t.presets.applied(preset.name));
        router.refresh();
      } else {
        toast.error(formatActionError(result.error, lang));
      }
    });
  }

  function handleExportOrder() {
    startExport(async () => {
      const result = await exportRouteOrder(runKey);
      if (result.success) setOrderText(result.text);
      else toast.error(formatActionError(result.error, lang));
    });
  }

  function renderToggle(key: BooleanSettingKey) {
    const parents = CLAUSE_PARENTS[key] ?? [];
    return (
      <ToggleRow
        key={key}
        label={t.toggles[key].label}
        description={t.toggles[key].description}
        on={local[key]}
        // Permanent Blindflug holds its parent on: lifting it goes through the
        // child switch, which is the whole point of the rule.
        disabled={
          pending ||
          (!PRESETTABLE_CHILDREN.has(key) && parents.some((parent) => !local[parent])) ||
          (key === "blindflug" && local.blindflugPermanent)
        }
        depth={parents.length}
        onToggle={() => handleToggle(key)}
      />
    );
  }

  function handleEdit() {
    setDraft(markdown);
    setEditing(true);
    setNotesOpen(true);
  }

  // Drop the current language's built-in ruleset into the editor (confirm
  // first if there's content to overwrite). Saved only when the user hits Save.
  async function handleLoadDefault() {
    if (draft.trim() && !(await confirm({ message: t.loadDefaultConfirm }))) return;
    setDraft(defaultMarkdown);
  }

  function handleSave() {
    startTransition(async () => {
      const result = await saveRules(runKey, draft);
      if (result.success) {
        setEditing(false);
        router.refresh();
      } else {
        toast.error(formatActionError(result.error, lang));
      }
    });
  }

  // What this run's game and mode show of each group, and which of those
  // are in force: a child only counts while every parent is on.
  const groups = GROUPS.map(([id, keys]) => {
    const shown = keys.filter(
      (key) =>
        (fusionEnabled || !FUSION_ONLY_TOGGLES.has(key)) &&
        (kantoEnabled || !KANTO_ONLY_TOGGLES.has(key)) &&
        (optionalStaticsEnabled || !OPTIONAL_STATICS_TOGGLES.has(key)) &&
        (EVOLUTION_TOGGLES[key] === undefined || evolutionCategories.includes(EVOLUTION_TOGGLES[key])) &&
        (players.length > 1 || !SOULLINK_ONLY_TOGGLES.has(key)),
    );
    const active = shown.filter((key) => local[key] && (CLAUSE_PARENTS[key] ?? []).every((parent) => local[parent]));
    return { id, shown, active };
  }).filter((group) => group.shown.length > 0);
  const totalShown = groups.reduce((sum, group) => sum + group.shown.length, 0);
  const totalActive = groups.reduce((sum, group) => sum + group.active.length, 0);

  return (
    <div>
      <PageHeader title={t.heading}>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="ghost" onClick={() => startTour("rules")}>
            {translations[lang].tour.rules.title}
          </Button>
          {!IS_PUBLIC_INSTANCE && (
            <div data-tour="rules-presets" className="flex flex-wrap items-center gap-2">
              <span className="w-52">
                <Select
                  size="sm"
                  aria-label={t.presets.label}
                  // Always the placeholder: see handleApplyPreset.
                  value=""
                  // While the notes editor is open the two halves of the tab
                  // disagree - the draft on screen is not what a preset would
                  // replace - so both controls stand down until it is saved.
                  disabled={pending || editing || presets.length === 0}
                  onChange={(event) => handleApplyPreset(Number(event.target.value))}
                >
                  <option value="">{t.presets.placeholder}</option>
                  {presets.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.name}
                    </option>
                  ))}
                </Select>
              </span>
              <Button
                size="sm"
                disabled={pending || editing}
                title={editing ? t.presets.editingHint : undefined}
                onClick={() => setPresetDialogOpen(true)}
              >
                {t.presets.manage}
              </Button>
            </div>
          )}
        </div>
      </PageHeader>

      {!IS_PUBLIC_INSTANCE && (
        <RulePresetDialog
          open={presetDialogOpen}
          onClose={() => setPresetDialogOpen(false)}
          runKey={runKey}
          lang={lang}
          presets={presets}
        />
      )}

      {/* The run's rules as its collection label: what is in force, read in
          one look, before the switches that set it. */}
      <section data-tour="rules-summary" aria-labelledby="rules-summary" className="specimen-label mb-8 px-4 py-3 text-xs leading-relaxed text-ink">
        <div className="mb-2 flex items-baseline justify-between gap-3 border-b border-ink pb-2">
          <h2 id="rules-summary" className="text-sm font-semibold uppercase">
            {t.summaryHeading}
          </h2>
          <span className="text-sm font-semibold">
            {totalActive}/{totalShown}
          </span>
        </div>
        <dl className="grid gap-x-6 gap-y-1.5 sm:grid-cols-[minmax(9rem,max-content)_minmax(0,1fr)]">
          {groups.map((group) => {
            const names = group.active.map((key) => t.toggles[key].label);
            // The distance is a rule of its own, in force whatever the
            // switch beside it says.
            if (group.id === "caps") names.push(`${t.capTeamOffset.label}: ${t.capTeamOffset.option(local.capTeamOffset)}`);
            return (
              <div key={group.id} className="contents">
                <dt className="font-semibold">
                  {t.groups[group.id]} {group.active.length}/{group.shown.length}
                </dt>
                <dd className={names.length > 0 ? "mb-1 sm:mb-0" : "mb-1 text-ink-muted sm:mb-0"}>
                  {names.length > 0 ? names.join(" · ") : t.summaryNone}
                </dd>
              </div>
            );
          })}
        </dl>
      </section>

      {/* The switches by theme: two columns of trays from lg, flowing like
          the columns of a page so a long group does not leave a hole. */}
      <div className="mb-2 gap-6 lg:columns-2">
        {groups.map((group) => (
          <section key={group.id} aria-labelledby={`rules-group-${group.id}`} className="mb-6 break-inside-avoid">
            <Card padding="none" className="overflow-hidden">
              <div className="flex items-baseline justify-between gap-3 border-b border-line-strong bg-sunken px-4 py-2.5">
                <h2 id={`rules-group-${group.id}`} className="text-base font-bold tracking-tight text-ink">
                  {t.groups[group.id]}
                </h2>
                <span className="font-mono text-xs text-ink-muted">
                  {group.active.length}/{group.shown.length}
                </span>
              </div>
              <div className="divide-y divide-line">
                {group.shown.map(renderToggle)}
                {group.id === "caps" && (
                  // Not a switch but a number, and a rule of its own: it
                  // applies to every cap, whatever the toggle above says.
                  <label className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
                    <span className="min-w-0 flex-1 basis-56">
                      <span className="block text-sm font-semibold text-ink">{t.capTeamOffset.label}</span>
                      <span className="block max-w-prose text-xs text-ink-muted">{t.capTeamOffset.description}</span>
                    </span>
                    <span className="w-32 shrink-0">
                      <Select value={local.capTeamOffset} disabled={pending} onChange={(event) => handleTeamOffset(Number(event.target.value))}>
                        {Array.from({ length: CAP_TEAM_OFFSET_MAX + 1 }, (_, n) => (
                          <option key={n} value={n}>
                            {t.capTeamOffset.option(n)}
                          </option>
                        ))}
                      </Select>
                    </span>
                  </label>
                )}
              </div>
            </Card>
          </section>
        ))}
      </div>

      {/* The written rules as a document at a readable measure, with what
          belongs to the run but is not a rule beside it. */}
      <div className="grid gap-x-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
        <div data-tour="rules-notes">
          <Section
            title={t.notesHeading}
            actions={
              editing ? (
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" disabled={pending} onClick={handleLoadDefault}>
                    {t.loadDefault}
                  </Button>
                  <Button size="sm" disabled={pending} onClick={() => setEditing(false)}>
                    {t.cancel}
                  </Button>
                  <Button size="sm" variant="primary" loading={pending} onClick={handleSave}>
                    {t.save}
                  </Button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => setNotesOpen((open) => !open)}>
                    {notesOpen ? t.hideNotes : t.showNotes}
                  </Button>
                  {notesOpen && (
                    <Button size="sm" onClick={handleEdit}>
                      {t.edit}
                    </Button>
                  )}
                </div>
              )
            }
          >
            {editing ? (
              <Textarea
                value={draft}
                disabled={pending}
                onChange={(e) => setDraft(e.target.value)}
                spellCheck={false}
                aria-label={t.notesHeading}
                className="h-[32rem] font-mono"
              />
            ) : (
              notesOpen && (
                <Card className="p-5">
                  <div className="max-w-prose">
                    <ReactMarkdown components={markdownComponents}>{markdown}</ReactMarkdown>
                  </div>
                </Card>
              )
            )}
          </Section>
        </div>

        <div>
          <Section title={translations[lang].randomized.heading}>
            <Card>
              <p id={randomizedId} className="mb-2 text-sm font-medium text-ink">
                {translations[lang].randomized.question}
                {local.randomized === null && (
                  <span className="ml-2 text-xs font-normal text-ink-muted">({translations[lang].randomized.unknown})</span>
                )}
              </p>
              <div className="max-w-xs">
                <RandomizedChoice
                  lang={lang}
                  value={local.randomized}
                  onChange={handleRandomized}
                  disabled={pending}
                  labelledBy={randomizedId}
                />
              </div>
              <p className="mt-2 max-w-prose text-xs text-ink-muted">{translations[lang].randomized.rulesHint}</p>
            </Card>
          </Section>

          {mode === RunMode.SOULLINK && (
            <Section title={t.playerNamesHeading}>
              <Card>
                <div className="grid gap-3 sm:grid-cols-2">
                  {players.map((player) => (
                    <Input
                      key={player}
                      type="text"
                      defaultValue={names[player]}
                      disabled={pending}
                      maxLength={PLAYER_NAME_MAX}
                      placeholder={translations[lang].player[player]}
                      aria-label={translations[lang].player[player]}
                      onBlur={(e) => commitName(player, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") e.currentTarget.blur();
                      }}
                    />
                  ))}
                </div>
                <p className="mt-2 text-xs text-ink-muted">{t.playerNamesHint}</p>
              </Card>
            </Section>
          )}

          {/* Not a rule of the run but a report for correcting a game pack's
              route list. The order is recorded on every save (RouteEntry),
              so the export is always there. */}
          <Section title={t.order.heading}>
            <Card>
              <p className="mb-3 max-w-prose text-xs text-ink-muted">{t.order.description}</p>
              <Button size="sm" loading={exporting} onClick={handleExportOrder}>
                {translations[lang].tracker.debug.export}
              </Button>
            </Card>
          </Section>
          {orderText !== null && (
            <DebugOrderDialog
              open
              onClose={() => setOrderText(null)}
              lang={lang}
              text={orderText}
              filename="encounter-order.txt"
            />
          )}
        </div>
      </div>
    </div>
  );
}
