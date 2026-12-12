import { useCallback, useEffect, useMemo, useState } from "react";
import { Clock } from "lucide-react";
import InfoTooltip from "@/components/InfoTooltip";
import SkeletonReveal from "@/components/SkeletonReveal";
import StatCardLink from "@/components/StatCardLink";
import StatCardSkeleton from "@/components/StatCardSkeleton";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { fetchPrices, type PriceHour } from "@/lib/api";
import { HUB_LINKS } from "@/lib/hubLinks";
import { STAT_HEADLINE, STAT_SUBFIGURE } from "@/lib/statCard";
import {
  localDateOf,
  localTimeOf,
  todayInAmsterdam,
} from "@/lib/time";
import {
  useDataRefreshListener,
  useRefetchOnWake,
} from "@/lib/useDataRefresh";

const PLACEHOLDER = "\u2014";

// The preferred window length, in hours; shorter runs are accepted
// late in the day so the card always has something honest to say.
const WINDOW_HOURS = 3;
const HOUR_MS = 3_600_000;

// The card's tooltip: the headline's meaning and its fallback rule.
const WINDOW_TOOLTIP =
  "Cheapest window left today: the run of consecutive hours from now until midnight with the lowest average hourly price (3 hours when they still fit, otherwise the best shorter run). The average is the window's own average price; the sub-lines state it, today's average, and the price you pay right now. Tomorrow's (often cheaper) hours are deliberately excluded - the prices widget and the advisory carry tomorrow.";

interface TodayWindow {
  // The window's wall-clock range, e.g. "13:00-16:00".
  range: string;
  average: number;
  hours: number;
}

// Pure: the cheapest run of consecutive priced hours from the
// current hour onward within today. Tries the full 3-hour window
// first, then shorter runs, so late-evening hours still surface a
// window instead of an empty card.
export function cheapestRemainingWindow(
  hours: PriceHour[],
  dateKey: string,
  currentHourMs: number,
): TodayWindow | null {
  const today = hours
    .filter(
      (hour) =>
        hour.price_eur !== null && localDateOf(hour.ts) === dateKey,
    )
    .sort((a, b) => a.ts.localeCompare(b.ts));
  const remaining = today.filter(
    (hour) => new Date(hour.ts).getTime() >= currentHourMs,
  );
  for (let size = Math.min(WINDOW_HOURS, remaining.length); size >= 1; size--) {
    let best: { start: number; end: number; sum: number } | null = null;
    for (let i = 0; i + size <= remaining.length; i++) {
      const run = remaining.slice(i, i + size);
      let contiguous = true;
      for (let j = 1; j < run.length; j++) {
        if (
          new Date(run[j].ts).getTime() -
            new Date(run[j - 1].ts).getTime() !==
          HOUR_MS
        ) {
          contiguous = false;
          break;
        }
      }
      if (!contiguous) {
        continue;
      }
      const sum = run.reduce(
        (total, hour) => total + (hour.price_eur ?? 0),
        0,
      );
      if (best === null || sum / size < best.sum / size) {
        best = {
          start: new Date(run[0].ts).getTime(),
          end: new Date(run[run.length - 1].ts).getTime() + HOUR_MS,
          sum,
        };
      }
    }
    if (best !== null) {
      return {
        range: `${localTimeOf(new Date(best.start).toISOString())}-${localTimeOf(
          new Date(best.end).toISOString(),
        )}`,
        average: Math.round((best.sum / size) * 100) / 100,
        hours: size,
      };
    }
  }
  return null;
}

// The stats hub's "Cheapest window" card (owner decision, 8 Dec
// 2026): the cheapest run of consecutive hours still left today,
// filling the slot the grid and usage merge freed. The headline is
// the window's wall-clock range; directly beneath it, emphasized
// on the shared secondary scale, sits the window's OWN average
// price (the average across the hours inside the window, never
// today's average - owner clarification, 8 Dec 2026); the sub-lines
// carry today's average and the current price, so the window's
// advantage reads at a glance. It polls on the same 5-minute
// cadence as the prices widget (a long-lived kiosk tab needs its
// own poll; the lesson of 3 Dec) and catches up on focus/online
// and the header refresh button. The composition is fixed like
// every metric card: title, headline and the secondary average at
// the top, exactly two sub-lines at the bottom, always present, a
// muted dash wherever a figure does not exist.
function CheapestWindowCard() {
  const [summary, setSummary] = useState<Awaited<
    ReturnType<typeof fetchPrices>
  > | null>(null);
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  // Ticks once a minute so the window rolls past the current hour
  // without a remount.
  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const load = useCallback(async () => {
    try {
      const data = await fetchPrices(2);
      setSummary(data);
      setStatus("ok");
    } catch {
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react/set-state-in-effect
    void load();
  }, [load]);

  // Re-fetch on the same 5-minute cadence as the prices widget, so
  // a long-lived kiosk tab picks up new hourly prices.
  useEffect(() => {
    const id = setInterval(() => void load(), 5 * 60_000);
    return () => clearInterval(id);
  }, [load]);

  useDataRefreshListener(load);
  useRefetchOnWake(load);

  const dateKey = todayInAmsterdam();
  // The current hour's start: the window never starts in the past.
  const currentHourMs = useMemo(
    () => Math.floor(nowTick / HOUR_MS) * HOUR_MS,
    [nowTick],
  );
  const cheapest = useMemo(
    () =>
      summary === null
        ? null
        : cheapestRemainingWindow(summary.hours, dateKey, currentHourMs),
    [summary, dateKey, currentHourMs],
  );
  // The price being paid right now, and today's average, both for
  // context against the window's average.
  const currentPrice = useMemo(() => {
    if (summary === null) {
      return null;
    }
    const hour = summary.hours.find(
      (entry) =>
        entry.price_eur !== null &&
        new Date(entry.ts).getTime() === currentHourMs,
    );
    return hour?.price_eur ?? null;
  }, [summary, currentHourMs]);
  const todayAverage = summary?.today.average ?? null;

  const loading = status === "loading" && summary === null;

  return (
    <SkeletonReveal loading={loading} skeleton={<StatCardSkeleton />}>
      <Card className="relative min-h-24 transition-[background-color,border-color,box-shadow] hover:bg-card-hover hover:border-white/30 hover:shadow-card-lift">
        {/* The whole card opens today in the Usage tab, where the
          priced hours live beside the usage breakdown. */}
        <StatCardLink
          to={HUB_LINKS.savedEarned}
          label="Cheapest window: open today in the Usage tab"
        />
        <div className="absolute right-3 top-3 z-20">
          <InfoTooltip text={WINDOW_TOOLTIP} />
        </div>
        <CardHeader className="flex flex-1 flex-col items-stretch justify-between">
          {/* The title and the big figure anchor the top; the two
            fixed sub-lines spread to the bottom, so the card fills
            its grid cell without a bottom gap. */}
          <div className="flex flex-col gap-1">
            <CardTitle className="flex items-center gap-1.5 text-title-foreground">
              <Clock className="size-5 shrink-0" aria-hidden="true" />
              Cheapest window
            </CardTitle>
            {/* The window's wall-clock range; honest words when no
              priced hours remain today, never a fabricated window. */}
            <CardTitle className={STAT_HEADLINE}>
              {summary === null
                ? PLACEHOLDER
                : cheapest === null
                  ? "None left today"
                  : cheapest.range}
            </CardTitle>
            {/* The window's own average price, directly beneath the
              range (owner decision, 8 Dec 2026): the average across
              the hours inside the window, NOT today's average.
              On the shared muted sub-figure scale - one step smaller
              than the secondary scale so the wording fits a narrow
              cell, in the muted foreground; only the range leads the
              card, and the window's size rides along for late-day
              fallback windows. A muted dash before the first data. */}
            <p className={STAT_SUBFIGURE}>
              {summary === null || cheapest === null
                ? PLACEHOLDER
                : `Avg \u20ac${cheapest.average.toFixed(2)}/kWh over ${cheapest.hours} h`}
            </p>
          </div>
          <div className="flex flex-col gap-1">
            <p className="text-xs text-muted-foreground tabular-nums">
              {todayAverage === null
                ? PLACEHOLDER
                : `Today's average \u20ac${todayAverage.toFixed(2)}/kWh`}
            </p>
            <p className="text-xs text-muted-foreground tabular-nums">
              {currentPrice === null
                ? PLACEHOLDER
                : `Now \u20ac${currentPrice.toFixed(2)}/kWh`}
            </p>
          </div>
        </CardHeader>
      </Card>
    </SkeletonReveal>
  );
}

export default CheapestWindowCard;
