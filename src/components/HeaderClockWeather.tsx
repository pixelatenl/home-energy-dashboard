import { useCallback, useEffect, useState } from "react"
import { fetchWeatherHourly } from "@/lib/api"
import { useRefetchOnWake } from "@/lib/useDataRefresh"

// The clock reads the device's own local time, so the hallway tablet
// shows its wall clock; nl-NL with 2-digit hour and minute renders
// 24-hour "HH:MM" (no AM/PM, no seconds).
const CLOCK_FORMAT = new Intl.DateTimeFormat("nl-NL", {
  hour: "2-digit",
  minute: "2-digit",
})

// The clock re-renders every 10 seconds: a once-a-minute poll can
// drift past the minute boundary (a 60s interval started at 12:00:50
// first ticks at 12:01:50), while the 10s tick keeps the minute
// display honest without ever showing seconds.
const CLOCK_TICK_MS = 10_000

// The server caches the forecast for 30 minutes, so polling more
// often than that only ever sees the same cached block.
const WEATHER_POLL_MS = 30 * 60_000

// Header clock plus current outdoor temperature, made for the hallway
// tablet in kiosk mode: the time in a large at-a-distance size, with
// the temperature in front of it in a smaller muted style. The clock
// runs on its own interval and keeps ticking even when the weather
// fetch fails; the temperature fails soft (last known value stays,
// nothing renders before the first successful fetch).
function HeaderClockWeather() {
  const [now, setNow] = useState(() => new Date())
  // null until the first successful fetch; the render check below
  // keeps the header free of any placeholder while it is null.
  const [temperature, setTemperature] = useState<number | null>(null)

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), CLOCK_TICK_MS)
    return () => clearInterval(id)
  }, [])

  // Loads the current outdoor temperature from the hourly endpoint's
  // current block (no date argument, so the server answers today).
  // Fail-soft: on a failed fetch, or a response without a current
  // temperature, the last known value stays. State is only updated
  // after the await, so this is safe to call from effects.
  const load = useCallback(async () => {
    try {
      const result = await fetchWeatherHourly()
      const current = result.current?.temperature
      if (current != null) {
        setTemperature(current)
      }
    } catch {
      // Fail-soft: keep the last known temperature, no error UI.
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react/set-state-in-effect
    void load()
  }, [load])

  useEffect(() => {
    const id = setInterval(() => void load(), WEATHER_POLL_MS)
    return () => clearInterval(id)
  }, [load])

  // Kiosk catch-up: a throttled background tab or a reconnected
  // network refetches immediately on focus/online, the same wake-up
  // pattern as the other dashboard data hooks.
  useRefetchOnWake(() => void load())

  return (
    <div className="flex items-baseline gap-2 text-right">
      {/* Whole degrees only, no icon or condition text; the muted
          register keeps it subordinate to the clock. */}
      {temperature !== null && (
        <span className="text-2xl font-medium text-muted-foreground tabular-nums">
          {Math.round(temperature)}&deg;
        </span>
      )}
      {/* tabular-nums pins the digit widths so the clock does not
          shift sideways as the minutes change. */}
      <span className="text-4xl font-semibold tabular-nums">
        {CLOCK_FORMAT.format(now)}
      </span>
    </div>
  )
}

export default HeaderClockWeather
