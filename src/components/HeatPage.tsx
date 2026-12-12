import GasSection from "@/components/GasSection";
import SkeletonReveal from "@/components/SkeletonReveal";
import { Skeleton } from "@/components/ui/skeleton";
import HeatingModelCard from "@/components/HeatingModelCard";
import HeatingSourcesPanel from "@/components/HeatingSourcesPanel";
import ModeToggle from "@/components/ModeToggle";
import PageLayout from "@/components/PageLayout";
import PeriodNavigator from "@/components/PeriodNavigator";
import { Card, CardContent } from "@/components/ui/card";
import ZoneTimeline from "@/components/ZoneTimeline";
import { periodHasData } from "@/lib/period";
import { useHeatGas } from "@/lib/useHeatGas";
import { useHeatModel } from "@/lib/useHeatModel";
import { useHeatZones } from "@/lib/useHeatZones";
import { usePeriod } from "@/lib/usePeriod";
import { useUsageBreakdown } from "@/lib/useUsageBreakdown";

// First local day with heat data, matching the server's dataStart.
const HEAT_DATA_START = "2026-10-12";

// The heat and hot water spoke, job-centric (owner decision, 12 Dec
// 2026): heat is the job, gas and the heat pump are the sources. The
// zone timeline leads with the comfort story (per-zone temperatures
// and heating intervals, inferred from the setpoint gap); the heating
// sources strip follows with heat delivered and cost per source, the
// hybrid story the gas chart alone never told; the gas chart carries
// the mode-aware detail of one source; the heating cost card closes
// with the per-kWh-of-heat comparison. The sources strip joins the
// breakdown's estimated heat pump category onto the gas and model
// fetches, so its figures agree with the Usage page by construction.
function HeatPage() {
  const { period, isCurrent } = usePeriod();
  const hasData = periodHasData(period, HEAT_DATA_START);
  const zones = useHeatZones(period.kind, period.date);
  const gas = useHeatGas(period.kind, period.date);
  const model = useHeatModel(period.kind, period.date);
  const breakdown = useUsageBreakdown({
    period: period.kind,
    date: period.date,
  });

  return (
    <PageLayout
      title="Heat"
      subtitle="Zones, heating sources and cost"
      toolbar={
        <div className="flex flex-wrap items-center gap-2">
          <PeriodNavigator />
          <ModeToggle />
        </div>
      }
    >
      {!hasData ? (
        <Card>
          <CardContent className="text-sm text-subtle-foreground">
            Heat data starts on 12 October 2026.
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Comfort leads (owner decision, 12 Dec 2026): the zones
            answer the job's first question before any source does. */}
          <SkeletonReveal
            loading={zones.status === "loading" && zones.data === null}
            skeleton={
              // The zones panel's shape: the PanelHeader's two
              // lines, then the timeline rows as one block.
              <Card className="min-h-64" aria-busy="true">
                <div className="grid auto-rows-min items-start gap-1 px-4">
                  <Skeleton className="h-[24.75px] w-28" />
                  <Skeleton className="h-5 w-72" />
                </div>
                <div className="mt-4 space-y-1.5 px-4">
                  {[0, 1, 2, 3].map((index) => (
                    <Skeleton key={index} className="h-10 w-full rounded-lg" />
                  ))}
                </div>
              </Card>
            }
          >
            {zones.status === "error" ? (
              <Card>
                <CardContent className="text-sm text-subtle-foreground">
                  Could not load zone data. Try again in a moment.
                </CardContent>
              </Card>
            ) : zones.data !== null ? (
              <ZoneTimeline
                data={zones.data}
                kind={period.kind}
                showNow={isCurrent}
              />
            ) : null}
          </SkeletonReveal>
          <HeatingSourcesPanel
            gas={gas}
            model={model}
            breakdown={breakdown}
          />
          <GasSection data={gas.data} status={gas.status} />
          <HeatingModelCard data={model.data} status={model.status} />
        </>
      )}
    </PageLayout>
  );
}

export default HeatPage;
