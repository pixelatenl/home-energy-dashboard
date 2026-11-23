// The profile bill card's table view model: the /api/profile/bill
// components object walked into itemized bill rows. Pure: the payload
// in, the rows out. The walk is driven by the object's own shape, not
// by a list of known components, so a component the API adds (a new
// fixed side, a new charge) appears as a row without a code change.

import type { ProfileBillComponents } from "@/lib/api"
import { humanEur } from "./advisoryText.ts"

export interface BillLine {
  // Stable identity from the API key path, e.g. "fixed.gas.supply".
  key: string
  // The description column.
  label: string
  // The quantity column, "123.4 kWh"; null when the row has none.
  quantity: string | null
  // The signed EUR amount; credits render negative.
  amountEur: number
  // Nesting depth: the components of a container group indent one
  // level under the group's own row.
  depth: number
}

export interface BillTable {
  lines: BillLine[]
  // The root total_eur, rendered as the table's total row.
  totalEur: number
  // Any true "unknown" flag in the payload (has_unknown_price).
  hasUnknownPrice: boolean
}

const round2 = (value: number): number => Math.round(value * 100) / 100

// A quantity key carries its unit in the suffix: kWh for electricity,
// m3 for gas (the billed variant is what the invoice charges). Every
// other numeric leaf in the components object is a EUR amount.
function quantityUnit(key: string): string | null {
  if (key.endsWith("kwh")) return "kWh"
  if (key.endsWith("m3")) return key.includes("billed") ? "m3 billed" : "m3"
  return null
}

// Credit-like components (export credit, bonus) reduce the bill, so
// they render as negative amounts.
function isCreditKey(key: string): boolean {
  return key.includes("credit") || key.includes("bonus")
}

// Display labels for the known component keys. Anything the API adds
// beyond these falls back to a humanized key path, so new components
// still render a readable row.
const LABELS: Record<string, string> = {
  export: "Export credit incl. bonus",
}

const WORDS: Record<string, string> = {
  energy: "Energy",
  tax: "tax",
  reduction: "reduction",
  costs: "costs",
  cost: "Cost",
  supply: "Supply costs",
  grid: "Grid costs",
  credit: "credit",
  bonus: "bonus",
  import: "Import",
  export: "Export",
  gas: "Gas",
  fixed: "Fixed costs",
  electricity: "electricity",
  vat: "VAT",
}

// Humanizes one snake_case API key: "energy_tax" -> "Energy tax",
// "cost_eur" -> "Cost" (the eur suffix is not a word).
function humanizeKey(key: string): string {
  return key
    .split("_")
    .filter((word) => word !== "eur")
    .map((word) => WORDS[word] ?? word)
    .join(" ")
}

// The row label for a key path: the known label when there is one,
// otherwise the humanized leaf, with its parent as a lowercase
// qualifier for nested components ("energy_tax" under "electricity"
// reads "Energy tax, electricity").
function labelFor(path: string[]): string {
  const joined = path.join(".")
  if (joined in LABELS) return LABELS[joined]
  const leaf = humanizeKey(path[path.length - 1])
  if (path.length >= 3) {
    return `${leaf}, ${humanizeKey(path[path.length - 2]).toLowerCase()}`
  }
  return leaf
}

// The quantity column for a measured component. When the component
// carries several quantities, the billed one is what the bill charges.
function formatQuantity(quantities: Array<[string, number]>): string {
  const [key, value] =
    quantities.find(([candidate]) => candidate.includes("billed")) ??
    quantities[0]
  return `${value.toFixed(1)} ${quantityUnit(key) ?? ""}`.trim()
}

// Walks the components object into bill rows. A node with quantities
// is one measured component (one row, its signed amount sum); a node
// with child objects is a container (its own total is the group row,
// the children itemize under it); any other node is a leaf group of
// plain amounts (one row per amount). Booleans are data-quality flags,
// "total"/"total_eur" keys are subtotals of their siblings, and the
// root's total_eur is returned separately as the table's total.
export function billTable(components: ProfileBillComponents): BillTable {
  const lines: BillLine[] = []
  let hasUnknownPrice = false

  const walk = (node: Record<string, unknown>, path: string[], depth: number): void => {
    const amounts: Array<[string, number]> = []
    const quantities: Array<[string, number]> = []
    const children: Array<[string, Record<string, unknown>]> = []
    let subtotal: number | null = null
    for (const [key, value] of Object.entries(node)) {
      if (typeof value === "boolean") {
        if (value && key.includes("unknown")) hasUnknownPrice = true
        continue
      }
      if (typeof value === "number") {
        if (quantityUnit(key) !== null) quantities.push([key, value])
        else if (key === "total" || key === "total_eur") subtotal = value
        else amounts.push([key, value])
        continue
      }
      if (value !== null && typeof value === "object") {
        children.push([key, value as Record<string, unknown>])
      }
    }

    if (quantities.length > 0) {
      const sum = amounts.reduce(
        (total, [key, value]) => total + (isCreditKey(key) ? -value : value),
        0,
      )
      lines.push({
        key: path.join("."),
        label: labelFor(path),
        quantity: formatQuantity(quantities),
        amountEur: round2(sum !== 0 ? sum : (subtotal ?? 0)),
        depth,
      })
      return
    }
    if (children.length > 0) {
      for (const [key, value] of amounts) {
        lines.push({
          key: [...path, key].join("."),
          label: labelFor([...path, key]),
          quantity: null,
          amountEur: isCreditKey(key) ? -value : value,
          depth,
        })
      }
      if (subtotal !== null) {
        lines.push({
          key: path.join("."),
          label: labelFor(path),
          quantity: null,
          amountEur: subtotal,
          depth,
        })
      }
      for (const [key, child] of children) walk(child, [...path, key], depth + 1)
      return
    }
    for (const [key, value] of amounts) {
      lines.push({
        key: [...path, key].join("."),
        label: labelFor([...path, key]),
        quantity: null,
        amountEur: isCreditKey(key) ? -value : value,
        depth,
      })
    }
  }

  // The walk starts one level above the root so the top-level
  // components land at depth 0 and the root's total_eur stays out of
  // the itemized rows.
  const { total_eur: totalEur, ...rest } = components
  walk(rest, [], -1)
  return { lines, totalEur, hasUnknownPrice }
}

// The bill table's money format: the app's euro register (euro sign
// flush against the amount, two decimals, extra decimals only when two
// would show 0.00) with the sign in front, so a credit reads "-€46.05".
export function formatBillEur(value: number): string {
  return `${value < 0 ? "-" : ""}${humanEur(Math.abs(value))}`
}
