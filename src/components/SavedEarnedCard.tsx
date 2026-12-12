import { useCallback, useEffect, useMemo, useState } from "react";
import { Wallet } from "lucide-react";
import InfoTooltip from "@/components/InfoTooltip";
import SkeletonReveal from "@/components/SkeletonReveal";
import StatCardLink from "@/components/StatCardLink";
import StatCardSkeleton from "@/components/StatCardSkeleton";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { fetchHeatGas, type GasUsageData } from "@/lib/api";
import { knownGasCost } from "@/lib/gasCard";
import { HUB_LINKS } from "@/lib/hubLinks";
import { todayInAmsterdam } from "@/lib/time";
import { useUsageBreakdown } from "@/lib/useUsageBreakdown";
import { STAT_HEADLINE, STAT_SECONDARY } from "@/lib/statCard";
import {
  useDataRefreshListener,
  useRefetchOnWake,
} from "@/lib/useDataRefresh";
import { hasNoSavings, netFigures } from "@/lib/usageNet";

// The proportion bar's two segment colors (owner decision, 8 Dec
// 2026: swapped from the first pass): electricity takes the muted
// terracotta, gas the deep indigo. The labels carry the same colors
// as leading dots, so the mapping never depends on remembering the
// bar's left-to-right order.
const ELECTRICITY_COST_COLOR = "#a86538";
const GAS_COST_COLOR = "#3b3fbf";

// The cost split the bar and the percentage sub-line carry: gross
// grid import cost versus gas cost, both today. The import cost is
// the gross figure (not the headline's net, feed-in-reduced one):
// a proportion needs two positive amounts, and the money actually
// paid out is what is being split. Null when either component is
// unknown; the shares are rounded to whole percentages.
export interface CostSplit {
  electricityShare: number;
  gasShare: number;
}

export function costSplit(
  importCostEur: number | null,
  gasCostEur: number | null,
): CostSplit | null {
  if (importCostEur === null || gasCostEur === null) {
    return null;
  }
  const total = importCostEur + gasCostEur;
  if (total <= 0) {
    return null;
  }
  return {
    electricityShare: Math.round((importCostEur / total) * 100),
    gasShare: Math.round((gasCostEur / total) * 100),
  };
}

// The card's tooltip: the money view of today - the net cost actually
// paid, plus the same saved figure the Usage panel's period summary
// shows, for today.
const COST_TOOLTIP =
  "Total usage cost today: the net grid electricity cost actually paid - import cost minus the feed-in credit, negative when the feed-in earned more than the import cost - plus today's gas cost, priced per the gas meter's tariff (the last known gas price when today's has not been published). Fixed costs (grid fees, delivery fees, the energy tax reduction) are excluded; the tax per unit is inside the tariffs. When the gas price is unknown the headline covers electricity only. The bar and the percentage line beneath split the money actually paid out - the gross grid import cost versus the gas cost, both before the feed-in credit - so a proportion always has two positive amounts. The saved figure is electricity only: what self-supplied solar and battery power plus the feed-in credit are worth versus importing everything.";

// The total-cost headline text: a dash without price data, the
// euro amount otherwise, so an earning (net-export) day honestly
// reads as a negative cost rather than a fabricated zero.
export function totalCostHeadline(totalCostEur: number | null): string {
  if (totalCostEur === null) {
    return "\u2014";
  }
  return `\u20ac${totalCostEur.toFixed(2)}`;
}

// The stats hub's "Total cost today" card (owner decision, 8 Dec 2026):
// the former "Saved and earned" card reworked to headline the total
// usage cost actually paid today - the net grid electricity cost
// (import cost minus feed-in credit) plus today's gas cost (owner
// decision, 8 Dec 2026: electricity and gas summed; the gas figure
// is the same /api/heat/gas day total the Gas/heating card shows) -
// with the electricity-only saved figure emphasized directly
// beneath it, in green. The same usage breakdown endpoint and the
// same netFigures derivation the Usage panel uses, anchored to the
// current day, so the figures always agree with the Usage tab; the
// gas cost joins on its own fail-soft fetch. Beneath the headline a
// slim stacked bar splits the money actually paid out into the
// gross grid import cost and the gas cost (owner decision,
// 8 Dec 2026: bar plus percentage labels). Like the other metric
// cards the composition is fixed - title, headline and the
// secondary saved figure at the top; the bottom group holds the
// electricity/gas percentage line with the proportion bar closing
// the card beneath it (owner refinement, 8 Dec 2026: bar pushed
// to the bottom, percentages above it, the average price line
// removed). Each figure is a muted dash until it exists, so the
// card's geometry never changes when data arrives. Without data the
// placeholder reads, never a fabricated zero.
function CostTodayCard() {
  // The anchor follows the clock: a kiosk crossing midnight
  // re-renders into the new day's anchor on its next data refresh.
  const dateKey = todayInAmsterdam();
  const anchor = useMemo(
    () => ({ period: "day" as const, date: dateKey }),
    [dateKey],
  );
  const { data, status } = useUsageBreakdown(anchor);
  const net = data === null ? null : netFigures(data);

  // Today's gas cost, joined into the headline. The same fail-soft
  // idiom as the Gas/heating card: a failed fetch keeps the previous
  // value standing, an unknown gas price reads as null and the
  // headline then covers electricity only (the tooltip states this).
  const [gasDay, setGasDay] = useState<GasUsageData | null>(null);
  const loadGas = useCallback(async () => {
    try {
      setGasDay(await fetchHeatGas("day", dateKey));
    } catch {
      // Fail soft: the previous value stays.
    }
  }, [dateKey]);

  useEffect(() => {
    // eslint-disable-next-line react/set-state-in-effect
    void loadGas();
  }, [loadGas]);

  // The 5-minute cycle, the header refresh button and the wake-up
  // catch-up, the same idiom as the other hub data fetches.
  useEffect(() => {
    const id = setInterval(() => void loadGas(), 5 * 60_000);
    return () => clearInterval(id);
  }, [loadGas]);
  useDataRefreshListener(() => void loadGas());
  useRefetchOnWake(() => void loadGas());

  // The headline figure: net electricity cost plus the gas cost
  // when it is known. Null only without electricity price data;
  // an unknown gas price degrades to the electricity-only total.
  const totalCostEur =
    net === null || net.netCostEur === null
      ? null
      : net.netCostEur + (knownGasCost(gasDay?.totals ?? null) ?? 0);

  // The proportion split for the bar and the percentage sub-line:
  // gross import cost versus gas cost. Both are needed; a missing
  // component means no split (the bar renders as the empty track).
  const split = costSplit(
    data?.import_cost_eur ?? null,
    knownGasCost(gasDay?.totals ?? null),
  );

  const loading = status === "loading" && data === null;

  return (
    <SkeletonReveal loading={loading} skeleton={<StatCardSkeleton />}>
      <Card className="relative min-h-24 transition-[background-color,border-color,box-shadow] hover:bg-card-hover hover:border-white/30 hover:shadow-card-lift">
        {/* The whole card opens today in the Usage tab. */}
        <StatCardLink
          to={HUB_LINKS.savedEarned}
          label="Total cost today: open today in the Usage tab"
        />
        <div className="absolute right-3 top-3 z-20">
          <InfoTooltip text={COST_TOOLTIP} />
        </div>
        <CardHeader className="flex flex-1 flex-col items-stretch justify-between">
          {/* The title, headline and saved figure anchor the top;
            the percentage line and the bar close the card at the
            bottom, so the card fills its grid cell without a
            bottom gap. */}
          <div className="flex flex-col gap-1">
            <CardTitle className="flex items-center gap-1.5 text-title-foreground">
              <Wallet className="size-5 shrink-0" aria-hidden="true" />
              Total cost today
            </CardTitle>
            {/* The headline is the total usage cost actually paid
              today: net grid electricity cost plus gas cost,
              negative when today's feed-in earned more than the
              import cost. It stays in the neutral foreground color
              in every state (owner decision, 8 Dec 2026): the
              green moved to the saved figure beneath it. */}
            <CardTitle className={STAT_HEADLINE}>
              {totalCostHeadline(totalCostEur)}
            </CardTitle>
            {/* The saved figure, directly beneath the main number:
              emphasized on the shared secondary scale, in the
              data-viz palette's green (the price bars' cheap end)
              at one tint step lighter for text - the money the
              solar/battery system earned for the household is the
              card's pop of color. The no-savings day, zero
              included, keeps the same slot and scale but reads as
              honest muted words, never a green zero; a muted dash
              before the first data. */}
            <p
              className={
                net === null || net.savedEur === null || hasNoSavings(net.savedEur)
                  ? `${STAT_SECONDARY} font-normal text-muted-foreground`
                  : `${STAT_SECONDARY} text-[hsl(140_40%_65%)]`
              }
            >
              {net === null || net.savedEur === null
                ? "\u2014"
                : hasNoSavings(net.savedEur)
                  ? "No savings today"
                  : `Saved \u20ac${net.savedEur.toFixed(2)}`}
            </p>
          </div>
          <div className="flex flex-col gap-1">
            {/* The percentages state the bar in words, each label
              led by a small dot in its own bar color (owner
              decision, 8 Dec 2026), so the two segments read
              without remembering the bar's order. Always present:
              the muted dash before the data. The bar itself closes
              the card at the bottom (pushed down, percentages
              above it, the average price line removed). */}
            {split === null ? (
              <p className="text-xs text-muted-foreground tabular-nums">
                {"\u2014"}
              </p>
            ) : (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="size-2 rounded-full"
                    style={{ backgroundColor: ELECTRICITY_COST_COLOR }}
                    aria-hidden="true"
                  />
                  Electricity {split.electricityShare}%
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="size-2 rounded-full"
                    style={{ backgroundColor: GAS_COST_COLOR }}
                    aria-hidden="true"
                  />
                  Gas {split.gasShare}%
                </span>
              </div>
            )}
            {/* The cost proportion: a slim stacked bar splitting the
              money actually paid out into the gross grid import
              cost and the gas cost, each in its label-dot color
              (electricity terracotta, gas indigo). The track always renders,
              so the card's geometry never changes; without data (or
              with a zero or negative split base) the segments stay
              empty and the track reads as the muted placeholder. */}
            <div
              className="flex h-1.5 w-full overflow-hidden rounded-full bg-white/10"
              role="img"
              aria-label={
                split === null
                  ? "Electricity and gas cost split unknown"
                  : `Electricity ${split.electricityShare} percent, gas ${split.gasShare} percent of today's usage cost`
              }
            >
              {split !== null && (
                <>
                  <div
                    className="h-full"
                    style={{
                      width: `${split.electricityShare}%`,
                      backgroundColor: ELECTRICITY_COST_COLOR,
                    }}
                  />
                  <div
                    className="h-full"
                    style={{
                      width: `${split.gasShare}%`,
                      backgroundColor: GAS_COST_COLOR,
                    }}
                  />
                </>
              )}
            </div>
          </div>
        </CardHeader>
      </Card>
    </SkeletonReveal>
  );
}

export default CostTodayCard;
