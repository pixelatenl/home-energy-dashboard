import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ProfileBillComponents } from "../src/lib/api.ts";
import { billTable, formatBillEur } from "../src/lib/billLines.ts";

// The profile bill card's table view model: the /api/profile/bill
// components object walked into itemized rows, one row per charge
// component exactly as the API returns it, plus the total row's
// amount and the unknown-price flag. The walk follows the payload's
// own shape, so components the API adds appear without a code change.

// A components payload shaped like the API's response for a month.
function components(
  overrides: Partial<ProfileBillComponents> = {},
): ProfileBillComponents {
  return {
    import: { kwh: 123.456, cost_eur: 50.0, has_unknown_price: false },
    export: {
      kwh: 100.0,
      credit_eur: 42.05,
      bonus_eur: 4.21,
      has_unknown_price: false,
    },
    gas: { m3: 12.0, billed_m3: 12.228, cost_eur: 20.0, has_unknown_price: false },
    fixed: {
      electricity: {
        energy_tax: 18.84,
        supply: 6.24,
        energy_tax_reduction: -52.42,
        grid: 39.68,
        total: 12.34,
      },
      gas: {
        energy_tax: 42.88,
        supply: 6.24,
        energy_tax_reduction: 0,
        grid: 22.22,
        total: 71.34,
      },
      total_eur: 83.68,
    },
    // The all-in total as the server computes it; the model recomputes
    // it from the resolved (commodity plus explicit tax) lines.
    total_eur: 107.42,
    ...overrides,
  };
}

describe("billTable: one row per charge component, in API order", () => {
  const table = billTable(components());

  it("itemizes every component the API returns, in payload order", () => {
    assert.deepEqual(
      table.lines.map((line) => line.label),
      [
        "Import",
        "Export credit incl. bonus",
        "Gas",
        "Fixed costs",
        "Energy tax, electricity",
        "Supply costs, electricity",
        "Energy tax reduction, electricity",
        "Grid costs, electricity",
        "Energy tax, gas",
        "Supply costs, gas",
        "Energy tax reduction, gas",
        "Grid costs, gas",
      ],
    );
  });

  it("carries the quantity on measured rows only", () => {
    const byLabel = new Map(table.lines.map((line) => [line.label, line]));
    assert.equal(byLabel.get("Import")?.quantity, "123.5 kWh");
    assert.equal(byLabel.get("Export credit incl. bonus")?.quantity, "100.0 kWh");
    // The billed m3 is what the invoice charges.
    assert.equal(byLabel.get("Gas")?.quantity, "12.2 m3 billed");
    assert.equal(byLabel.get("Fixed costs")?.quantity, null);
    assert.equal(byLabel.get("Energy tax, electricity")?.quantity, null);
  });

  it("values the import and gas lines at the commodity, the tax booked once in explicit lines", () => {
    const byLabel = new Map(table.lines.map((line) => [line.label, line]));
    // Import commodity: all-in 50.00 minus 123.456 kWh * EUR 0.11085 tax.
    assert.equal(byLabel.get("Import")?.amountEur, 36.31);
    // Gas commodity: all-in 20.00 minus 12.228 billed m3 * EUR 0.7268 tax.
    assert.equal(byLabel.get("Gas")?.amountEur, 11.11);
    // Export credit already excludes the tax server-side: unchanged.
    assert.equal(byLabel.get("Export credit incl. bonus")?.amountEur, -46.26);
    // Explicit tax lines from actual volumes: net 23.456 kWh * 0.11085,
    // 12.228 billed m3 * 0.7268, and the fixed monthly reduction.
    assert.equal(byLabel.get("Energy tax, electricity")?.amountEur, 2.6);
    assert.equal(byLabel.get("Energy tax, gas")?.amountEur, 8.89);
    assert.equal(
      byLabel.get("Energy tax reduction, electricity")?.amountEur,
      -52.41,
    );
    // Supply and grid lines are unchanged; the fixed group total is
    // recomputed from the resolved lines.
    assert.equal(byLabel.get("Supply costs, electricity")?.amountEur, 6.24);
    assert.equal(byLabel.get("Grid costs, electricity")?.amountEur, 39.68);
    assert.equal(byLabel.get("Grid costs, gas")?.amountEur, 22.22);
    assert.equal(byLabel.get("Fixed costs")?.amountEur, 33.46);
  });

  it("indents the fixed components under the fixed costs row", () => {
    const byLabel = new Map(table.lines.map((line) => [line.label, line]));
    assert.equal(byLabel.get("Fixed costs")?.depth, 0);
    assert.equal(byLabel.get("Energy tax, electricity")?.depth, 1);
  });

  it("returns the total and no unknown-price flag by default", () => {
    assert.equal(table.totalEur, 34.62);
    assert.equal(table.hasUnknownPrice, false);
  });

  it("books the tax once: the top-level lines sum to the total", () => {
    const topLevelSum = table.lines
      .filter((line) => line.depth === 0)
      .reduce((total, line) => total + line.amountEur, 0);
    assert.equal(Math.round(topLevelSum * 100) / 100, table.totalEur);
  });

  it("collects any true unknown-price flag in the payload", () => {
    const flagged = billTable(
      components({
        gas: { m3: 12.0, billed_m3: 12.228, cost_eur: 20.0, has_unknown_price: true },
      }),
    );
    assert.equal(flagged.hasUnknownPrice, true);
  });

  it("renders components the API adds without a code change", () => {
    const extended = components();
    // A new measured top-level component, and a new component on a
    // fixed side, both beyond the interface's current fields.
    (extended as unknown as Record<string, unknown>).water = {
      m3: 10,
      cost_eur: 5,
    };
    (extended.fixed.electricity as unknown as Record<string, number>).vat = 3.21;
    const lines = billTable(extended).lines;
    const water = lines.find((line) => line.label === "water");
    assert.ok(water);
    assert.equal(water.quantity, "10.0 m3");
    assert.equal(water.amountEur, 5);
    const vat = lines.find((line) => line.label === "VAT, electricity");
    assert.ok(vat);
    assert.equal(vat.amountEur, 3.21);
  });
});

describe("formatBillEur: the bill table's money format", () => {
  it("renders the euro sign with two decimals", () => {
    assert.equal(formatBillEur(107.42), "\u20AC107.42");
    assert.equal(formatBillEur(12), "\u20AC12.00");
  });

  it("renders negative amounts with the sign in front", () => {
    assert.equal(formatBillEur(-46.26), "-\u20AC46.26");
  });

  it("keeps extra decimals on nonzero amounts below one cent", () => {
    assert.equal(formatBillEur(0.004), "\u20AC0.004");
    assert.equal(formatBillEur(-0.0035), "-\u20AC0.0035");
    assert.notEqual(formatBillEur(0.004), "\u20AC0.00");
  });

  it("renders zero honestly", () => {
    assert.equal(formatBillEur(0), "\u20AC0.00");
  });
});
