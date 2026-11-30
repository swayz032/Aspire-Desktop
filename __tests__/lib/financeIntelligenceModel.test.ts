import { buildIntelligenceModel } from "../../components/finance/storytelling/financeIntelligenceModel";
import { normalizeFinanceSnapshot, FINANCE_STORIES } from "../../components/finance/storytelling/financeStoryData";
import { EMPTY_WORKSPACE } from "../../components/finance/storytelling/financeWorkspaceData";
describe("financial intelligence presentation", () => {
  it("provides all nine clearly separated preview stories", () => {
    const models = FINANCE_STORIES.map((story) =>
      buildIntelligenceModel(story.id, null, EMPTY_WORKSPACE, true),
    );
    expect(models).toHaveLength(9);
    expect(new Set(models.map((x) => x.chartTitle)).size).toBe(9);
    expect(
      models.every(
        (x) =>
          x.preview &&
          x.metrics.length === 4 &&
          x.points.length > 0 &&
          x.items.length > 0,
      ),
    ).toBe(true);
  });
  it("never substitutes preview values into disconnected live sources", () => {
    for (const story of FINANCE_STORIES) {
      const model = buildIntelligenceModel(
        story.id,
        null,
        EMPTY_WORKSPACE,
        false,
      );
      expect(model.preview).toBe(false);
      expect(model.metrics.every((x) => x.value === null)).toBe(true);
      expect(model.points).toEqual([]);
      expect(model.items).toEqual([]);
    }
  });
  it("keeps cash commitments and remaining money coherent in the preview", () => {
    const m = buildIntelligenceModel(
      "money-today",
      null,
      EMPTY_WORKSPACE,
      true,
    );
    expect(Number(m.metrics[0].value) - Number(m.metrics[1].value)).toBe(
      m.metrics[2].value,
    );
    expect(m.slices.reduce((sum, x) => sum + x.value, 0)).toBe(
      m.metrics[0].value,
    );
  });
  it("uses posted transactions, not account balances, for live movement", () => {
    const e = {
      id: "e",
      type: "bank_balance_updated",
      provider: "stripe",
      occurredAt: new Date().toISOString(),
      amount: 100000,
      currency: "USD",
      status: "recorded",
      dueAt: null,
    };
    const model = buildIntelligenceModel(
      "money-today",
      null,
      { ...EMPTY_WORKSPACE, events: [e] },
      false,
    );
    expect(model.points).toEqual([]);
  });
  it("keeps expense-only and outflow-only coverage in the correct metric", () => {
    const snapshot = normalizeFinanceSnapshot({
      connected: true, generatedAt: new Date().toISOString(),
      chapters: { month: { expenses: 123400 }, next: { expectedOutflows7d: 45600 } },
      provenance: { expenses: { source: ["quickbooks"] }, expected_outflows: { source: ["quickbooks"] } },
      staleness: {},
    });
    const keeping = buildIntelligenceModel("keeping", snapshot, EMPTY_WORKSPACE);
    expect(keeping.metrics[0].value).toBeNull();
    expect(keeping.metrics[1].value).toBe(1234);
    const week = buildIntelligenceModel("week-ahead", snapshot, EMPTY_WORKSPACE);
    expect(week.metrics[0].value).toBeNull();
    expect(week.metrics[1].value).toBe(456);
  });
  it("shows only pending due items in the next seven days, ordered by date", () => {
    const date = (days: number) => { const d = new Date(); d.setDate(d.getDate() + days); return d.toISOString(); };
    const event = (id: string, days: number, status = "pending") => ({
      id, type: "invoice_due", provider: "stripe", occurredAt: date(-5),
      dueAt: date(days), amount: 10000, currency: "USD", status,
    });
    const model = buildIntelligenceModel("week-ahead", null, {
      ...EMPTY_WORKSPACE, events: [event("later", 4), event("old", -3), event("future", 20), event("paid", 2, "paid"), event("first", 1, "unpaid")],
    });
    expect(model.items.map(x => x.id)).toEqual(["first", "later"]);
  });

});
