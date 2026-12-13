"use client";

import { useId, useState } from "react";
import type { Player, RunMode } from "@/generated/prisma/enums";
import { RunMode as RunModes } from "@/generated/prisma/enums";
import type { Lang } from "@/lib/i18n/dictionary";
import { translations } from "@/lib/i18n/dictionary";
import type { TeamScore } from "@/lib/teamScore";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { TypeBadge } from "@/components/TypeBadge";
import { usePlayerLabel } from "@/components/PlayerNamesProvider";

export type OverviewTeamScore = TeamScore & {
  player: Player;
  // Against the next level-cap fight; null when the pack has no team for it,
  // the run plays randomized, or there is no next fight.
  boss: { name: string; score: number; hardMons: { id: number; name: string }[] } | null;
};

// One part of the score: label, bar, value. The bar repeats the number, so
// it is hidden from assistive technology.
function ScoreRow({ label, value }: { label: string; value: number | null; }) {
  return (
    <div className="grid grid-cols-[6rem_1fr_2.5rem] items-center gap-2 text-sm">
      <span className="text-ink-muted">{label}</span>
      <div aria-hidden className="h-2 overflow-hidden rounded-full bg-sunken">
        {value !== null && <div className="h-full rounded-full bg-success-solid" style={{ width: `${value}%` }} />}
      </div>
      <span className="text-right font-mono tabular-nums text-ink">{value ?? "–"}</span>
    </div>
  );
}

export function TeamScoreView({
  scores,
  mode,
  lang,
}: {
  scores: OverviewTeamScore[];
  mode: RunMode;
  lang: Lang;
}) {
  const t = translations[lang].overview.teamScore;
  const playerLabel = usePlayerLabel();
  const [infoOpen, setInfoOpen] = useState(false);
  const infoId = useId();
  const isClassic = mode === RunModes.CLASSIC;

  return (
    <>
      <div className="mb-3">
        <Button
          size="sm"
          variant="ghost"
          aria-expanded={infoOpen}
          aria-controls={infoId}
          onClick={() => setInfoOpen((open) => !open)}
        >
          {t.infoToggle}
        </Button>
        {infoOpen && (
          <p id={infoId} className="mt-2 max-w-prose text-sm text-ink-muted">
            {t.info}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
        {scores.map((s) => (
          <Card key={s.player} className="min-w-[260px] flex-1">
            {/* The player first, as the card's heading: a muted name beside
                the number was easy to miss. Same heading as the coverage
                cards below, so each column reads as one player's. */}
            {!isClassic && <h3 className="mb-1 text-base font-semibold text-ink">{playerLabel(s.player)}</h3>}
            <div className="mb-3 flex items-baseline gap-2">
              <span className="font-mono text-4xl font-bold tabular-nums text-ink">{s.total}</span>
              <span className="text-sm text-ink-muted">/ 100</span>
            </div>
            <div className="flex flex-col gap-1.5">
              <ScoreRow label={t.strength} value={s.strength} />
              <ScoreRow label={t.defense} value={s.defense} />
              <ScoreRow label={t.offense} value={s.offense} />
            </div>
            {s.offense === null && <p className="mt-1 text-xs text-ink-subtle">{t.offense}: {t.noMoveData}</p>}
            {s.sharedWeaknesses.length > 0 && (
              <div className="mt-3">
                <p className="mb-1 text-xs font-medium text-ink-muted">{t.sharedWeaknesses}</p>
                <div className="flex flex-wrap gap-1">
                  {s.sharedWeaknesses.map((type) => (
                    <TypeBadge key={type} type={type} lang={lang} />
                  ))}
                </div>
              </div>
            )}
            {s.boss && (
              <div className="mt-3 border-t border-line pt-3">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="font-medium text-ink">{t.vsBoss(s.boss.name)}</span>
                  <span className="font-mono tabular-nums text-ink">{s.boss.score} / 100</span>
                </div>
                {s.boss.hardMons.length > 0 && (
                  <p className="mt-1 text-xs text-ink-muted">
                    {t.hardMons}: {s.boss.hardMons.map((m) => m.name).join(", ")}
                  </p>
                )}
              </div>
            )}
          </Card>
        ))}
      </div>
    </>
  );
}
