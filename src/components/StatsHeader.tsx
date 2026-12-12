import { House } from "lucide-react";
import InfoTooltip from "@/components/InfoTooltip";
import SkeletonReveal from "@/components/SkeletonReveal";
import StatCardLink from "@/components/StatCardLink";
import StatCardSkeleton from "@/components/StatCardSkeleton";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { HUB_LINKS } from "@/lib/hubLinks";
import { formatEur, STAT_HEADLINE, STAT_SUBFIGURE } from "@/lib/statCard";
import { useSummary } from "@/lib/useSummary";

function formatKwh(value: number | null): string {
  return value === null ? "\u2014" : `${value.toFixed(1)} kWh`;
}

const PLACEHOLDER = "\u2014";

// The combined card's tooltip: the household electricity
// consumption headline plus the grid figures' meaning. Solar that
// charged the battery counts as self-consumption today, but as
// electricity usage only on the day the battery discharges it.
const USAGE_TOOLTIP =
  "Electricity usage today: everything the home consumed on electricity - grid import plus solar used directly plus battery discharge, minus export. Energy that charged the battery today is not counted here; it counts on the day the battery discharges it. Directly beneath it, the cost of what the home took from the grid today (the hourly-priced gross import cost, never netted against feed-in), then today's gross exchange with the grid: imported and exported kWh, both at the meter. The first sub-line states the battery balance: today's net-stored energy is excluded once it is large enough to notice, otherwise the line reads the balance as included. The self-consumption share lives in the Solar today card.";

// The combined electricity card (owner decision, 8 Dec 2026): the
// former "From the grid" and "Electricity usage" cards merged into
// one, freeing a stats slot. The headline is the household's
// electricity consumption today; directly beneath it, the gross grid
// import cost on the shared muted sub-figure scale (the same size as
// the Gas/heating card's cost line), then the grid's gross in/out
// split as a muted sub-line; the battery balance and the week and
// month usage references sit in the sub-lines. The same fixed
// composition as every metric card - the title, the big figure and
// the secondary split at the top, then exactly two sub-lines at the
// bottom, every line always present, a muted dash wherever a figure
// does not exist - so the card fills its grid cell without a bottom
// gap and its geometry never changes during the day.
// Rendered as a bare fragment sibling in TodayPage's shared
// top-widget grid, so every widget shares one height.
function StatsHeader() {
  const { summary, status } = useSummary();

  const usageToday = summary?.today.total_usage_kwh ?? null;

  // Net energy the battery absorbed today: charged minus discharged.
  // Electricity usage excludes this share by definition, so the
  // sub-line states it whenever it is large enough to notice.
  const batteryNetStored =
    summary === null
      ? null
      : (summary.today.battery_charged_kwh ?? 0) -
        (summary.today.battery_discharged_kwh ?? 0);

  // Both headline and sub-lines share one summary load, so the
  // reveal shares one phase; the skeleton keeps the real card chrome
  // with placeholder lines in the metric composition.
  const loading = status === "loading";

  return (
    <SkeletonReveal loading={loading} skeleton={<StatCardSkeleton />}>
      <Card className="relative min-h-24 transition-[background-color,border-color,box-shadow] hover:bg-card-hover hover:border-white/30 hover:shadow-card-lift">
        {/* The whole card opens today in the Usage tab. */}
        <StatCardLink
          to={HUB_LINKS.homeUsage}
          label="Electricity usage: open today in the Usage tab"
        />
        <div className="absolute right-3 top-3 z-20">
          <InfoTooltip text={USAGE_TOOLTIP} />
        </div>
        <CardHeader className="flex flex-1 flex-col items-stretch justify-between">
          {/* The title and the big figure anchor the top; the two
            fixed sub-lines spread to the bottom, so the card fills
            its grid cell without a bottom gap. */}
          <div className="flex flex-col gap-1">
            <CardTitle className="flex items-center gap-1.5 text-title-foreground">
              <House className="size-5 shrink-0" aria-hidden="true" />
              Electricity usage
              {summary !== null && !summary.pv_available && (
                <span
                  className="italic"
                  title="No PV entity found; home usage is grid import only"
                >
                  {" "}
                  (excl. solar)
                </span>
              )}
            </CardTitle>
            {/* The headline stays in the neutral foreground in every
                state: placeholder and normal alike. */}
            <CardTitle className={STAT_HEADLINE}>
              {formatKwh(usageToday)}
            </CardTitle>
            {/* The cost of what the home took from the grid today -
              the hourly-priced gross import cost, never netted against
              feed-in. On the shared muted sub-figure scale, the same
              size as the Gas/heating card's cost line; a muted dash
              until the price rows exist. */}
            <p className={STAT_SUBFIGURE}>
              Grid import cost{" "}
              {formatEur(summary === null ? null : summary.today.cost_eur)}
            </p>
            {/* The grid's gross in/out split, directly beneath the
              cost (owner decision, 8 Dec 2026): both figures as a
              muted sub-line in the same voice as the bottom lines, so
              the long wording always fits a narrow cell. Always
              present - a muted dash per figure before the first
              data. */}
            <p className="text-xs text-muted-foreground tabular-nums">
              {summary === null
                ? `${PLACEHOLDER} in, ${PLACEHOLDER} out`
                : `${summary.today.import_kwh.toFixed(1)} kWh in, ${summary.today.export_kwh.toFixed(1)} kWh out`}
            </p>
          </div>
          <div className="flex flex-col gap-1">
            {/* The battery balance, always present: the exclusion
                whenever the net-stored figure is large enough to
                notice (the threshold is unchanged at 0.05 kWh), the
                neutral inclusion otherwise, a muted dash before the
                first data. */}
            <p className="text-xs text-muted-foreground tabular-nums">
              {batteryNetStored === null
                ? PLACEHOLDER
                : batteryNetStored >= 0.05
                  ? `Excludes ${batteryNetStored.toFixed(1)} kWh stored in the battery`
                  : "Battery balance included"}
            </p>
            <p className="text-xs text-muted-foreground tabular-nums">
              This week {formatKwh(summary?.week.total_usage_kwh ?? null)}{" "}
              &middot; This month{" "}
              {formatKwh(summary?.month.total_usage_kwh ?? null)}
            </p>
          </div>
        </CardHeader>
      </Card>
    </SkeletonReveal>
  );
}

export default StatsHeader;
