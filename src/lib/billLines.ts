// The profile bill card's table view model: the /api/profile/bill
// components object resolved into the billed shape, then walked into
// itemized bill rows. Pure: the payload in, the rows out. The walk is
// driven by the object's own shape, not by a list of known components,
// so a component the API adds (a new fixed side, a new charge) appears
// as a row without a code change.
//
// The API's prices are all-in (commodity plus energy tax), so the
// resolution derives the commodity before valuing volumes and books
// the energy tax once, in explicit lines; no line books the tax twice
// and the sum of the top-level lines equals the total.

import type {
  ProfileBillAssumptions,
  ProfileBillComponents,
  ProfileBillFixedSide,
} from "@/lib/api"
import { humanEur } from "./advisoryText.ts"

// ---- Statutory 2026 energy tax, scoped to 2026 ----
// The statutory 2026 energy tax rates including VAT, and the fixed
// monthly energy tax reduction (belastingvermindering). Scoped to
// 2026: the 2027 rates follow the pending Belastingplan and must be
// updated here before January.
export const ENERGY_TAX_ELECTRICITY_EUR_PER_KWH_INCL_VAT = 0.11085
export const ENERGY_TAX_GAS_EUR_PER_M3_INCL_VAT = 0.7268
export const ENERGY_TAX_REDUCTION_EUR_PER_MONTH = 52.41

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

// The sum of a fixed side's amount lines, excluding its own total key.
function sideTotal(side: ProfileBillFixedSide): number {
  return round2(
    Object.entries(side)
      .filter(([key]) => key !== "total")
      .reduce((total, [, value]) => total + value, 0),
  )
}

// Resolves the API's all-in components into the billed shape. The
// commodity is derived first: the statutory energy tax times the
// actual volume is subtracted from the all-in import and gas costs
// (true negative commodity values are kept, not floored; the export
// credit already excludes the tax server-side). The energy tax is
// then booked once, in explicit lines: electricity on net consumption
// under the 2026 rule (import minus export, floored at zero), gas on
// the full billed volume, and the reduction as one fixed monthly
// credit. Side and root totals are recomputed from the resolved lines.
function resolveComponents(
  components: ProfileBillComponents,
): ProfileBillComponents {
  const importCommodityEur = round2(
    components.import.cost_eur -
      components.import.kwh * ENERGY_TAX_ELECTRICITY_EUR_PER_KWH_INCL_VAT,
  )
  const gasCommodityEur = round2(
    components.gas.cost_eur -
      components.gas.billed_m3 * ENERGY_TAX_GAS_EUR_PER_M3_INCL_VAT,
  )
  const electricityTaxEur = round2(
    Math.max(components.import.kwh - components.export.kwh, 0) *
      ENERGY_TAX_ELECTRICITY_EUR_PER_KWH_INCL_VAT,
  )
  const gasTaxEur = round2(
    components.gas.billed_m3 * ENERGY_TAX_GAS_EUR_PER_M3_INCL_VAT,
  )
  const electricity: ProfileBillFixedSide = {
    ...components.fixed.electricity,
    energy_tax: electricityTaxEur,
    energy_tax_reduction: -ENERGY_TAX_REDUCTION_EUR_PER_MONTH,
  }
  electricity.total = sideTotal(electricity)
  const gas: ProfileBillFixedSide = {
    ...components.fixed.gas,
    energy_tax: gasTaxEur,
  }
  gas.total = sideTotal(gas)
  const fixed = {
    electricity,
    gas,
    total_eur: round2(electricity.total + gas.total),
  }
  const resolved: ProfileBillComponents = {
    ...components,
    import: { ...components.import, cost_eur: importCommodityEur },
    gas: { ...components.gas, cost_eur: gasCommodityEur },
    fixed,
  }
  resolved.total_eur = round2(
    importCommodityEur +
      gasCommodityEur +
      fixed.total_eur -
      components.export.credit_eur -
      components.export.bonus_eur,
  )
  return resolved
}

// The assumptions list the bill card renders, in order. The payload's
// texts describe the server's all-in computation; the first, the tax
// booking and the last lines state how this model derives the
// commodity and books the energy tax instead.
export function billAssumptionNotes(
  assumptions: ProfileBillAssumptions,
): string[] {
  return [
    `Hourly prices from the price table are all-in (commodity plus energy tax per unit); the commodity is derived by subtracting the statutory ${assumptions.energy_tax_year} energy tax (EUR ${assumptions.energy_tax_eur_incl_vat}/kWh electricity, EUR ${ENERGY_TAX_GAS_EUR_PER_M3_INCL_VAT}/m3 gas, incl. VAT).`,
    assumptions.export_credit_hypothesis,
    `Energy tax EUR ${assumptions.energy_tax_eur_incl_vat}/kWh incl. VAT (${assumptions.energy_tax_year}); Zonnebonus ${Math.round(assumptions.zonnebonus * 100)}%; gas correction factor ${assumptions.gas_correction_factor}.`,
    `Energy tax is booked once, in explicit lines: electricity on net consumption under the ${assumptions.energy_tax_year} rule (import minus export, floored at zero), gas on the full billed volume; the reduction is a fixed monthly credit of EUR ${ENERGY_TAX_REDUCTION_EUR_PER_MONTH}.`,
    assumptions.gas_correction_note,
    assumptions.fixed_costs_basis,
    assumptions.excluded,
    "Data collection started on 10 October 2026; measured volumes run slightly short (about 0.3 to 0.5 kWh per day electricity, the first hour after midnight missing for gas); months before October 2026 have no data.",
  ]
}

// Walks the components object into bill rows. A node with quantities
// is one measured component (one row, its signed amount sum); a node
// with child objects is a container (its own total is the group row,
// the children itemize under it); any other node is a leaf group of
// plain amounts (one row per amount). Booleans are data-quality flags,
// "total"/"total_eur" keys are subtotals of their siblings, and the
// root's total_eur is returned separately as the table's total.
export function billTable(components: ProfileBillComponents): BillTable {
  const resolved = resolveComponents(components)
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
  const { total_eur: totalEur, ...rest } = resolved
  walk(rest, [], -1)
  return { lines, totalEur, hasUnknownPrice }
}

// The bill table's money format: the app's euro register (euro sign
// flush against the amount, two decimals, extra decimals only when two
// would show 0.00) with the sign in front, so a credit reads "-€46.05".
export function formatBillEur(value: number): string {
  return `${value < 0 ? "-" : ""}${humanEur(Math.abs(value))}`
}
