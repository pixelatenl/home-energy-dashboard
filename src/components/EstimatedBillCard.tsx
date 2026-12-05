import { useCallback } from "react"
import { Receipt } from "lucide-react"
import { useSearchParams } from "react-router-dom"
import SkeletonReveal from "@/components/SkeletonReveal"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableRow,
} from "@/components/ui/table"
import type { ProfileBillAssumptions, ProfileBillComponents } from "@/lib/api"
import { billTable, formatBillEur } from "@/lib/billLines"
import {
  DEFAULT_DATA_START,
  decodeParams,
  encodePeriod,
  periodLabel,
  todayString,
} from "@/lib/period"
import { useProfileBill } from "@/lib/useProfileBill"

// All YYYY-MM keys from startMonth to endMonth, inclusive.
function monthKeysBetween(startMonth: string, endMonth: string): string[] {
  const keys: string[] = []
  let [year, month] = startMonth.split("-").map(Number)
  const [endYear, endMonthNum] = endMonth.split("-").map(Number)
  while (year < endYear || (year === endYear && month <= endMonthNum)) {
    keys.push(`${year}-${String(month).padStart(2, "0")}`)
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }
  return keys
}

// "October 2026" for a YYYY-MM key: the app's month period label.
function monthLabel(month: string): string {
  return periodLabel({ kind: "month", date: `${month}-15` })
}

// The small marker chip: the current month in the dropdown, the
// in-progress and partial-month markers next to the total caption.
const CHIP =
  "rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-chip-foreground"

// The bill paper: the bill presentation sits on an explicit light
// palette declared on the panel itself (not theme tokens), so it
// reads like a printed statement page in both light and dark themes
// and contrasts clearly with the surrounding dark glass card.
const PAPER =
  "rounded-md border border-stone-300/70 bg-[#FAF9F6] p-4 text-stone-900 shadow-sm"
// The chip variant on the paper: same rounded-full chip shape, with
// paper-appropriate colors.
const PAPER_CHIP =
  "rounded-full bg-stone-900/10 px-2 py-0.5 text-xs font-medium text-stone-700"

// The indent of a bill row by depth: depth-0 rows sit at the left
// edge of the paper, each deeper level steps in further, so sub
// lines read as subordinate to their parent line.
function rowIndent(depth: number): string {
  return `${0.75 + Math.max(depth, 0) * 1.25}rem`
}

// The card body once a month with data is loaded, presented as a
// paper statement: the month caption with its markers, the itemized
// bill table (one row per charge component exactly as the API
// returns it, whatever the components are) with the visually
// separated total row, and the assumptions in an expandable section
// (the heat page's assumptions idiom behind a details toggle). All of
// it sits on the light paper panel, so the bill reads like a printed
// page inside the dark glass card.
function BillBody({
  month,
  components,
  assumptions,
  inProgress,
  partialMonth,
}: {
  month: string
  components: ProfileBillComponents
  assumptions: ProfileBillAssumptions
  inProgress: boolean
  partialMonth: boolean
}) {
  const table = billTable(components)
  return (
    <div className={PAPER}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <p className="text-sm text-stone-600">
          estimated total for {monthLabel(month)}
        </p>
        {inProgress && <span className={PAPER_CHIP}>in progress</span>}
        {partialMonth && <span className={PAPER_CHIP}>partial month</span>}
      </div>
      <Table>
        <TableBody>
          {table.lines.map((line, index) => {
            // A section subtotal: the row a component group pushes
            // ahead of its own children, i.e. a line immediately
            // followed by a deeper one. Distinct from plain line
            // items, lighter than the closing total.
            const subtotal =
              index + 1 < table.lines.length &&
              table.lines[index + 1].depth > line.depth
            const sub = line.depth > 0
            return (
              <TableRow
                key={line.key}
                className={`border-stone-200/80 hover:bg-stone-900/5 ${
                  subtotal ? "border-stone-400/70" : ""
                }`}
              >
                <TableCell
                  style={{ paddingLeft: rowIndent(line.depth) }}
                  className={
                    subtotal
                      ? "font-medium text-stone-800"
                      : sub
                        ? "font-light text-stone-500"
                        : "font-normal text-stone-900"
                  }
                >
                  {line.label}
                </TableCell>
                <TableCell
                  className={`text-right tabular-nums text-stone-500 ${
                    sub && !subtotal ? "font-light" : ""
                  }`}
                >
                  {line.quantity ?? ""}
                </TableCell>
                <TableCell
                  className={`text-right tabular-nums ${
                    subtotal
                      ? "font-medium text-stone-800"
                      : sub
                        ? "font-light text-stone-500"
                        : "text-stone-900"
                  }`}
                >
                  {formatBillEur(line.amountEur)}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
        <TableFooter className="border-t-2 border-stone-900 bg-stone-900/5">
          <TableRow className="hover:bg-transparent">
            <TableCell className="py-3 text-lg font-bold text-stone-900">
              Estimated total
            </TableCell>
            <TableCell className="py-3" />
            <TableCell className="py-3 text-right text-lg font-bold tabular-nums text-stone-900">
              {formatBillEur(table.totalEur)}
            </TableCell>
          </TableRow>
        </TableFooter>
      </Table>
      {table.hasUnknownPrice && (
        <p className="mt-2 text-xs text-stone-500">
          Some hours or days had no known price; their volumes count but
          not their cost.
        </p>
      )}
      <details className="mt-4 border-t border-stone-200 pt-3">
        <summary className="cursor-pointer text-xs font-medium uppercase tracking-wide text-stone-500">
          Assumptions in use
        </summary>
        <ul className="mt-1 space-y-1 text-xs text-stone-600">
          <li>{assumptions.tariff_composition}</li>
          <li>{assumptions.export_credit_hypothesis}</li>
          <li>
            Energy tax EUR {assumptions.energy_tax_eur_incl_vat}/kWh incl.
            VAT ({assumptions.energy_tax_year}); Zonnebonus{" "}
            {Math.round(assumptions.zonnebonus * 100)}%; gas correction
            factor {assumptions.gas_correction_factor}.
          </li>
          <li>{assumptions.gas_correction_note}</li>
          <li>{assumptions.fixed_costs_basis}</li>
          <li>{assumptions.annual_energy_tax_true_up}</li>
          <li>{assumptions.excluded}</li>
          <li>{assumptions.data_completeness}</li>
        </ul>
      </details>
    </div>
  )
}

// The profile page's Estimated bill card: live, one local calendar
// month at a time. The current month to date is the default; every
// calendar month from the data start through the current month is
// selectable in the header's dropdown, newest first, with the current
// month marked as in progress. The selection lives in the URL through
// the existing period/date param pattern (period=month and an anchor
// date inside the month), so reloads and kiosk refetches keep it. The
// body is an itemized bill table with a separated total row.
function EstimatedBillCard() {
  const [searchParams, setSearchParams] = useSearchParams()
  // Fresh on every render, so the default month follows the clock
  // across midnight on a long-lived kiosk session.
  // eslint-disable-next-line react/purity
  const now = new Date()
  const currentMonth = todayString(now).slice(0, 7)
  // Every calendar month with data, oldest first; the dropdown lists
  // them newest first.
  const months = monthKeysBetween(
    DEFAULT_DATA_START.slice(0, 7),
    currentMonth
  )
  // The URL round-trips the selection through the shared period/date
  // params. A missing, non-month or out-of-range value falls back to
  // the current month, the default.
  const urlPeriod = decodeParams(searchParams, now)
  const urlMonth =
    urlPeriod.kind === "month" ? urlPeriod.date.slice(0, 7) : null
  const month =
    urlMonth !== null && months.includes(urlMonth) ? urlMonth : currentMonth
  const { data, status } = useProfileBill(month)
  // Only the response for the selected month renders: a stale response
  // from the previous month never shows under the new month's caption.
  const bill = data !== null && data.month === month ? data : null
  const loading = bill === null && status !== "error"

  // Writes the selection into the existing period/date params, merging
  // into the other params (mode) instead of replacing them, exactly
  // like the analytical pages' period navigator does.
  const chooseMonth = useCallback(
    (next: string) => {
      setSearchParams((prev) => {
        const params = new URLSearchParams(prev)
        const encoded = encodePeriod({ kind: "month", date: `${next}-15` })
        params.set("period", encoded.period)
        params.set("date", encoded.date)
        return params
      })
    },
    [setSearchParams],
  )

  // The skeleton mirrors the loaded shape: the glass card header on
  // top, then the light paper panel with its caption line, bill rows
  // and total row, so the reveal swaps like for like without a layout
  // shift. The skeleton bars inside the paper use a stone tone that
  // reads on the light panel (cn merges it over bg-skeleton).
  const skeleton = (
    <Card className="min-h-64" aria-busy="true">
      <div className="grid auto-rows-min items-start gap-1 px-4">
        <Skeleton className="h-[24.75px] w-36" />
        <Skeleton className="h-5 w-72" />
      </div>
      <CardContent>
        <div className={PAPER}>
          <Skeleton className="h-4 w-56 bg-stone-300/70" />
          <div className="mt-3 space-y-1.5">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((index) => (
              <Skeleton key={index} className="h-4 w-full bg-stone-300/70" />
            ))}
          </div>
          <Skeleton className="mt-2 h-8 w-full bg-stone-300/70" />
        </div>
      </CardContent>
    </Card>
  )

  return (
    <SkeletonReveal loading={loading} skeleton={skeleton}>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-title-foreground">
            <Receipt className="size-6" aria-hidden="true" />
            Estimated bill
          </CardTitle>
          <CardDescription>
            Estimated monthly bill from measured data, with energy tax, VAT,
            fixed supplier and grid costs, and saldering for export.
          </CardDescription>
          <CardAction>
            <Select value={month} onValueChange={chooseMonth}>
              <SelectTrigger size="sm" aria-label="Bill month">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[...months].reverse().map((key) => (
                  <SelectItem key={key} value={key}>
                    {monthLabel(key)}
                    {key === currentMonth && (
                      <span className={CHIP}>in progress</span>
                    )}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardAction>
        </CardHeader>
        <CardContent>
          {status === "error" ? (
            <p className="text-sm text-subtle-foreground">
              Could not load the bill estimate. Try again in a moment.
            </p>
          ) : bill === null ? null : bill.status === "empty" ||
            bill.components === null ? (
            <p className="text-sm text-subtle-foreground">
              No data for this month yet. Data collection started on 10
              October 2026.
            </p>
          ) : (
            <BillBody
              month={month}
              components={bill.components}
              assumptions={bill.assumptions}
              inProgress={bill.in_progress}
              partialMonth={bill.partial_month}
            />
          )}
        </CardContent>
      </Card>
    </SkeletonReveal>
  )
}

export default EstimatedBillCard
