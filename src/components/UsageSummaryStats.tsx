import type { ReactNode } from "react";
import { House, PlugZap, Recycle } from "lucide-react";
import GasUsageStatCard from "@/components/GasUsageStatCard";
import InfoTooltip from "@/components/InfoTooltip";
import SkeletonReveal from "@/components/SkeletonReveal";
import StatCardSkeleton from "@/components/StatCardSkeleton";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import type { UsageBreakdown } from "@/lib/api";
import type { Mode } from "@/lib/mode";
import { periodWord, type Period } from "@/lib/period";
import {
  formatEur,
  signedEur,
  signedKwh,
  STAT_HEADLINE,
  STAT_SUBFIGURE,
  STAT_SUBFIGURE_WRAP,
} from "@/lib/statCard";
import { knownGasCost } from "@/lib/gasCard";
import { useHeatGas } from "@/lib/useHeatGas";
import { todayInAmsterdam } from "@/lib/time";
import { hasNoSavings, netFigures, savedHeadline } from "@/lib/usageNet";

function formatKwh(value: number): string {
  return `${value.toFixed(1)} kWh`;
}

// Net figures carry their own sign: positive reads plain, only a
// negative (net-exporter) period shows the minus - "7.3 kWh" vs
// "\u22120.5 kWh", "\u2212€0.35" when feed-in exceeds import cost.
function netKwhLabel(value: number): string {
  return `${value < 0 ? "\u2212" : ""}${Math.abs(value).toFixed(1)} kWh`;
}

function netEurLabel(value: number | null): string {
  if (value === null) {
    return "\u2014";
  }
  return `${value < 0 ? "\u2212" : ""}€${Math.abs(value).toFixed(2)}`;
}

interface UsageSummaryStatsProps {
  data: UsageBreakdown | null;
  status: "loading" | "ok" | "error";
  mode: Mode;
  period: Period;
  // The cluster's fifth card, the far-right column on desktop: the
  // page passes the period-aware Self usage card.
  aside?: ReactNode;
}

// The period summary's four stats (docs/spec.md section 7.1) plus the
// aside's Self usage card as one cluster of stat cards in the hub stat
// cards' composition: muted icon and title row with the shared
// responsive headline scale at the top, then the mode-dependent
// secondary figure on the shared muted sub-figure scale with the
// reference lines at the bottom spread across the cell (owner
// decision, 12 Dec 2026, the same hierarchy as the hub cards; the
// Net grid card additionally carries the combined with-gas total) - electricity usage (the usage
// costed as if all of it were imported at the dynamic hourly price),
// the net grid, saved and earned with the self-supplied kWh, and
// Gas/heating from the gas endpoint - so the two carriers never share
// one title. The cluster's responsive ladder has exactly three steps:
// phones stack the five cards, the sm band pairs them in a clean 2x2
// with the aside spanning the full last row, and lg restores the
// single five-column row. The section's own title and period render as
// the page-level header above, outside any card. The electricity
// caveats ride in the first card's corner info tooltip, the hub stat
// cards' idiom; the gas caveats in the Gas/heating card's own. The
// first load shows the shared shape-matched skeletons cross-fading
// into the cards; period switches keep the previous cards and update
// in place. All figures, sign handling and the null-cost rule are
// exactly those of section 7.1; the gas card fails soft on its own,
// independently of this cluster's breakdown fetch.
function UsageSummaryStats({
  data,
  status,
  mode,
  period,
  aside,
}: UsageSummaryStatsProps) {
  const energyFirst = mode === "energy";
  const net = data === null ? null : netFigures(data);
  // The period's gas cost, joined for the Net grid card's combined
  // total line (owner decision, 12 Dec 2026): the same fail-soft
  // gas fetch the Gas/heating card uses, so the total matches that
  // card's cost by construction. Null when the gas price or the
  // electricity price is unknown - the line then reads a dash,
  // never a partial total.
  const gas = useHeatGas(period.kind, period.date);
  const gasCostEur = knownGasCost(gas.data?.totals ?? null);
  const totalWithGas =
    net !== null && net.netCostEur !== null && gasCostEur !== null
      ? net.netCostEur + gasCostEur
      : null;
  // The no-savings period, zero included: the "Saved and earned"
  // headline is words, not a figure (savedHeadline holds the text
  // rule; this drives the muted-text style).
  const noSavings = net !== null && hasNoSavings(net.savedEur);
  const costUnavailable =
    data !== null && mode === "cost" && data.total.cost_eur === null;
  const noPrices = data !== null && data.import_cost_eur === null;

  // The two caveats, in the corner info tooltip the home page stat
  // cards use instead of a footnote line.
  const CAVEATS_TOOLTIP =
    "Electricity usage includes self-supplied energy, costed as if all of it were imported at the dynamic hourly price. Net grid is the provider billing view at dynamic hourly prices; fixed network fees are excluded, so it may deviate slightly from the provider\u2019s invoice.";

  // The skeleton mirrors the loaded cluster's own ladder: five stat
  // card shapes - the four stats plus the aside's stand-in - in the
  // same 2x2-plus-full-row / five-across arrangement, so the first-load
  // cross-fade swaps like for like. The reveal sits in the same tree
  // position for every state. An error is not loading: the honest
  // message fades in like content; an empty period keeps its own
  // honest state.
  const loading = status === "loading" && data === null;
  // The aside's cell spans the sm band's full last row, so no step
  // strands a card half-width or floats the aside alone; from lg up
  // every card is one column of the single row.
  const asideCell = (
    <div className="sm:col-span-2 lg:col-span-1 [&>*]:h-full">{aside}</div>
  );
  const skeleton = (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      {[0, 1, 2, 3, 4].map((index) => (
        <StatCardSkeleton key={index} />
      ))}
    </div>
  );

  // One reveal for the whole cluster, in the same tree position for
  // every state: the first load cross-fades the skeleton ladder into
  // the cards, and period switches keep the content in place.
  return (
    <SkeletonReveal loading={loading} skeleton={skeleton}>
      {data === null || net === null ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="min-w-0 sm:col-span-2 lg:col-span-3">
            <p className="min-h-12 text-sm text-subtle-foreground">
              {status === "error"
                ? "Could not load the usage breakdown."
                : "No usage data for this period."}
            </p>
          </div>
          <GasUsageStatCard period={period} mode={mode} />
          {asideCell}
        </div>
      ) : (
        /* The cluster's responsive ladder, exactly three steps: phones
           stack the five cards, the sm band pairs them in a clean 2x2
           (the four stats) with the aside spanning the full last row,
           and lg restores the single five-column row - no intermediate
           step where a card strands half-width or the aside floats
           alone. Every card is a direct cell, so each row pairs
           equal-height fixed compositions, and the caveat note spans
           the stats' columns beneath. */
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Card className="relative min-h-24">
            {/* The corner info tooltip over the electricity usage card,
                the hub stat cards' idiom. */}
            <div className="absolute right-3 top-3 z-20">
              <InfoTooltip text={CAVEATS_TOOLTIP} />
            </div>
            <CardHeader className="flex flex-1 flex-col items-stretch justify-between">
              <div className="flex flex-col gap-1">
                <CardTitle className="flex items-center gap-1.5 text-title-foreground">
                  <House className="size-5 shrink-0" aria-hidden="true" />
                  Electricity usage
                </CardTitle>
                <CardTitle className={STAT_HEADLINE}>
                  {energyFirst
                    ? formatKwh(data.total.kwh)
                    : costUnavailable
                      ? "\u2014"
                      : formatEur(data.total.cost_eur)}
                </CardTitle>
              </div>
              <div className="flex flex-col gap-1">
                {/* The mode-dependent secondary figure on the shared
                  muted sub-figure scale (owner decision, 12 Dec
                  2026), the same hierarchy as the hub cards: the
                  wrap variant, because the energy-mode cost line
                  carries the "if all imported" label. The cost is
                  the hypothetical all-imported cost (the card's
                  definition, section 7.1), explicitly labelled so it
                  reconciles with the Net grid card's actual cost
                  instead of reading as a contradiction. */}
                <p className={STAT_SUBFIGURE_WRAP}>
                  {energyFirst
                    ? data.total.cost_eur === null
                      ? "\u2014"
                      : `${formatEur(data.total.cost_eur)} if all imported`
                    : formatKwh(data.total.kwh)}
                </p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  vs previous{" "}
                  {signedKwh(data.total.kwh - data.total.previous_kwh)}
                  {data.total.cost_eur !== null &&
                    data.total.previous_cost_eur !== null &&
                    ` \u00b7 ${signedEur(
                      data.total.cost_eur - data.total.previous_cost_eur,
                    )}`}
                </p>
              </div>
            </CardHeader>
          </Card>

          <Card className="relative min-h-24">
            <CardHeader className="flex flex-1 flex-col items-stretch justify-between">
              <div className="flex flex-col gap-1">
                <CardTitle className="flex items-center gap-1.5 text-title-foreground">
                  <PlugZap className="size-5 shrink-0" aria-hidden="true" />
                  Net grid
                </CardTitle>
                <CardTitle className={STAT_HEADLINE}>
                  {energyFirst
                    ? netKwhLabel(net.netKwh)
                    : netEurLabel(net.netCostEur)}
                </CardTitle>
              </div>
              <div className="flex flex-col gap-1">
                <p className={STAT_SUBFIGURE}>
                  {energyFirst
                    ? netEurLabel(net.netCostEur)
                    : netKwhLabel(net.netKwh)}
                </p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  import {formatKwh(data.grid_import_kwh)} &middot; export{" "}
                  {formatKwh(data.grid_export_kwh)}
                </p>
                {/* The combined total, the same definition the hub's
                  Total cost today card headlines (owner decision, 12
                  Dec 2026): net grid electricity cost plus gas, so
                  the reconciliation the Now page shows survives the
                  click-through. A dash when either price is unknown,
                  never a partial total. */}
                <p className="text-xs text-muted-foreground tabular-nums">
                  with gas{" "}
                  {totalWithGas === null
                    ? "\u2014"
                    : `€${totalWithGas.toFixed(2)}`}{" "}
                  total
                </p>
              </div>
            </CardHeader>
          </Card>

          <Card className="relative min-h-24">
            <CardHeader className="flex flex-1 flex-col items-stretch justify-between">
              <div className="flex flex-col gap-1">
                <CardTitle className="flex items-center gap-1.5 text-title-foreground">
                  <Recycle className="size-5 shrink-0" aria-hidden="true" />
                  Saved and earned
                </CardTitle>
                {/* Saved is money by definition; the light green accent
                    makes the headline number pop - the same single
                    money-card exception as the hub's. The no-savings
                    period, zero included, reads as words in the hub
                    card's muted-text style, worded for this period -
                    "today" on the current day, "this day"/"this
                    week"/... on a browsed period. */}
                <CardTitle
                  className={
                    noSavings
                      ? "text-lg font-normal text-muted-foreground"
                      : `${STAT_HEADLINE} text-green-300`
                  }
                >
                  {savedHeadline(
                    net.savedEur,
                    periodWord(period, todayInAmsterdam()),
                  )}
                </CardTitle>
              </div>
              <div className="flex flex-col gap-1">
                <p className={STAT_SUBFIGURE_WRAP}>
                  from {formatKwh(net.selfSuppliedKwh)} self-supplied plus
                  feed-in
                </p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  avg{" "}
                  {data.avg_price_eur === null
                    ? "\u2014"
                    : `\u20ac${data.avg_price_eur.toFixed(2)}`}
                  /kWh
                </p>
              </div>
            </CardHeader>
          </Card>

          <GasUsageStatCard period={period} mode={mode} />

          {asideCell}
          {noPrices && (
            <p className="mt-2 text-xs italic text-muted-foreground sm:col-span-2 lg:col-span-4">
              No price data for this period; the cost, net and saved figures
              are unavailable, not zero.
            </p>
          )}
        </div>
      )}
    </SkeletonReveal>
  );
}

export default UsageSummaryStats;
