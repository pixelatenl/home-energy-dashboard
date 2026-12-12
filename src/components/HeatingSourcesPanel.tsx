import { Flame, Fan } from "lucide-react";
import InfoTooltip from "@/components/InfoTooltip";
import SectionHeader from "@/components/SectionHeader";
import SkeletonReveal from "@/components/SkeletonReveal";
import StatCardSkeleton from "@/components/StatCardSkeleton";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { formatEur, STAT_HEADLINE, STAT_SUBFIGURE_WRAP } from "@/lib/statCard";
import { gasWindowTotals } from "@/lib/usageGas";
import type { GasUsageData, HeatModelData, UsageBreakdown } from "@/lib/api";

// The heat page's sources strip (owner decision, 12 Dec 2026): the
// hybrid heating story the gas chart alone never told - how much heat
// each source delivered this period and what each cost. Heat is the
// job; gas and the heat pump are the sources, so both cards share one
// axis (kWh of heat) and the combined cost line beneath reconciles
// them. Every heat pump figure is an estimate end to end (its
// consumption is the breakdown's estimated category, its heat output
// needs the model's COP), so the card states the estimate in its
// wording rather than presenting it with the gas meter's certainty;
// the gas side's heat output is derived from metered volume through
// the model's calorific value and boiler efficiency. Unknown is
// always the dash, never zero.

const GAS_TOOLTIP =
  "Heat delivered by the gas boiler: metered gas volume converted through the gas calorific value and the condensing boiler efficiency. The cost is the gas meter's cost for the period.";

const PUMP_TOOLTIP =
  "Heat delivered by the heat pump, estimated: its electricity consumption is the usage breakdown's estimated category, and the heat output applies the heating model's average COP for the period. Every figure here is an estimate, unlike the gas card's metered volume.";

interface HeatingSourcesPanelProps {
  gas: { data: GasUsageData | null; status: "loading" | "ok" | "error" };
  model: { data: HeatModelData | null; status: "loading" | "ok" | "error" };
  breakdown: {
    data: UsageBreakdown | null;
    status: "loading" | "ok" | "error";
  };
}

function formatHeatKwh(value: number | null): string {
  return value === null ? "\u2014" : `${value.toFixed(1)} kWh`;
}

function HeatingSourcesPanel({ gas, model, breakdown }: HeatingSourcesPanelProps) {
  // The gas side, from the metered totals: volume, cost, and the heat
  // output derived through the model's conversion constants.
  const gasTotals = gas.data === null ? null : gasWindowTotals(gas.data);
  const gasCostEur = gasTotals === null ? null : gasTotals.costEur;
  const calorific = model.data?.gas_route.calorific_kwh_per_m3 ?? null;
  const boilerEfficiency = model.data?.gas_route.boiler_efficiency ?? null;
  const gasHeatKwh =
    gasTotals === null || calorific === null || boilerEfficiency === null
      ? null
      : gasTotals.m3 * calorific * boilerEfficiency;

  // The heat pump side, from the breakdown's estimated category and
  // the model's average COP for the period.
  const pumpCategory =
    breakdown.data === null
      ? null
      : breakdown.data.categories.find((c) => c.key === "heat_pump") ?? null;
  const pumpKwh = pumpCategory === null ? null : pumpCategory.kwh;
  const pumpCostEur = pumpCategory === null ? null : pumpCategory.cost_eur;
  const avgCop = model.data?.heat_pump_route.avg_cop ?? null;
  const pumpHeatKwh =
    pumpKwh === null || avgCop === null ? null : pumpKwh * avgCop;

  // The combined heating cost, the two sources' costs summed - the
  // reconciliation anchor of the strip. A dash when either side's
  // cost is unknown, never a partial total.
  const totalHeatingCostEur =
    gasCostEur !== null && pumpCostEur !== null
      ? gasCostEur + pumpCostEur
      : null;

  const loading =
    (gas.status === "loading" && gas.data === null) ||
    (model.status === "loading" && model.data === null) ||
    (breakdown.status === "loading" && breakdown.data === null);

  return (
    <SkeletonReveal
      loading={loading}
      skeleton={
        <div className="grid gap-4 sm:grid-cols-2">
          <StatCardSkeleton />
          <StatCardSkeleton />
        </div>
      }
    >
      <section>
        <SectionHeader
          icon={Flame}
          title="Heating sources"
          description="Heat delivered and cost per source, gas boiler versus heat pump"
        />
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Card className="relative min-h-24">
            <div className="absolute right-3 top-3 z-20">
              <InfoTooltip text={GAS_TOOLTIP} />
            </div>
            <CardHeader className="flex flex-1 flex-col items-stretch justify-between">
              <div className="flex flex-col gap-1">
                <CardTitle className="flex items-center gap-1.5 text-title-foreground">
                  <Flame className="size-5 shrink-0" aria-hidden="true" />
                  Gas boiler
                </CardTitle>
                <CardTitle className={STAT_HEADLINE}>
                  {formatHeatKwh(gasHeatKwh)}
                </CardTitle>
              </div>
              <div className="flex flex-col gap-1">
                <p className={STAT_SUBFIGURE_WRAP}>
                  {gasCostEur === null
                    ? "\u2014"
                    : formatEur(gasCostEur)}{" "}
                  &middot;{" "}
                  {gasTotals === null ? "\u2014" : `${gasTotals.m3.toFixed(2)} m\u00b3`}
                </p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  metered gas &middot; derived heat at{" "}
                  {boilerEfficiency === null
                    ? "\u2014"
                    : `${(boilerEfficiency * 100).toFixed(0)}%`}{" "}
                  boiler efficiency
                </p>
              </div>
            </CardHeader>
          </Card>

          <Card className="relative min-h-24">
            <div className="absolute right-3 top-3 z-20">
              <InfoTooltip text={PUMP_TOOLTIP} />
            </div>
            <CardHeader className="flex flex-1 flex-col items-stretch justify-between">
              <div className="flex flex-col gap-1">
                <CardTitle className="flex items-center gap-1.5 text-title-foreground">
                  <Fan className="size-5 shrink-0" aria-hidden="true" />
                  Heat pump
                </CardTitle>
                <CardTitle className={STAT_HEADLINE}>
                  {formatHeatKwh(pumpHeatKwh)}
                </CardTitle>
              </div>
              <div className="flex flex-col gap-1">
                <p className={STAT_SUBFIGURE_WRAP}>
                  {pumpCostEur === null ? "\u2014" : formatEur(pumpCostEur)}{" "}
                  &middot;{" "}
                  {pumpKwh === null ? "\u2014" : `${pumpKwh.toFixed(1)} kWh`}{" "}
                  electricity
                </p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  estimate &middot; COP{" "}
                  {avgCop === null ? "\u2014" : avgCop.toFixed(1)} applies
                </p>
              </div>
            </CardHeader>
          </Card>
        </div>
        <p className="mt-3 text-sm text-muted-foreground tabular-nums">
          Total heating cost{" "}
          {totalHeatingCostEur === null
            ? "\u2014"
            : formatEur(totalHeatingCostEur)}{" "}
          - gas plus heat pump electricity
        </p>
      </section>
    </SkeletonReveal>
  );
}

export default HeatingSourcesPanel;
