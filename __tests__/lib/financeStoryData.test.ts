import {
  FINANCE_STAGES,
  FINANCE_STORIES,
  normalizeFinanceSnapshot,
  getStoryFacts,
  getFinnStageSummary,
} from "@/components/finance/storytelling/financeStoryData";

const now = "2026-11-16T12:00:00Z";
const snapshot = {
  connected: true,
  generatedAt: now,
  chapters: {
    now: {
      cashAvailable: 125000,
      bankBalance: 100000,
      stripeAvailable: 25000,
      stripePending: 9000,
      lastUpdated: now,
    },
    next: {
      expectedInflows7d: 50000,
      expectedOutflows7d: 30000,
      netCashFlow7d: 20000,
      items: [],
    },
    month: {
      revenue: 200000,
      expenses: 120000,
      netIncome: 80000,
      period: "2026-11",
    },
    reconcile: { mismatchCount: 2, mismatches: [] },
    actions: { proposalCount: 0, proposals: [] },
  },
  provenance: Object.fromEntries(
    [
      "cash_available",
      "expected_inflows",
      "expected_outflows",
      "revenue",
      "expenses",
      "reconciliation",
    ].map((k) => [
      k,
      { source: ["stripe"], lastSyncAt: now, confidence: "high" },
    ]),
  ),
  staleness: { stripe: { status: "fresh", lastSyncAt: now } },
};

describe("Finance Overview stories", () => {
  it("has exactly three stages and nine unique stories, grouped 3/4/2", () => {
    expect(FINANCE_STAGES.map((s) => s.id)).toEqual([
      "money",
      "attention",
      "future",
    ]);
    expect(FINANCE_STORIES).toHaveLength(9);
    expect(new Set(FINANCE_STORIES.map((s) => s.id)).size).toBe(9);
    expect(
      FINANCE_STAGES.map(
        (s) => FINANCE_STORIES.filter((c) => c.stage === s.id).length,
      ),
    ).toEqual([3, 4, 2]);
    expect(
      FINANCE_STORIES.every((s) =>
        s.actions.every((a) => a.route.startsWith("/finance-hub")),
      ),
    ).toBe(true);
  });
  it("rejects error bodies and disconnected zero snapshots", () => {
    expect(normalizeFinanceSnapshot({ error: "AUTH_REQUIRED" })).toBeNull();
    expect(
      getStoryFacts(
        "money-today",
        normalizeFinanceSnapshot({ ...snapshot, connected: false }),
      ).facts,
    ).toHaveLength(0);
    expect(getStoryFacts("money-today", null).status).toBe("unavailable");
  });
  it("formats cents and keeps bank, Stripe and pending money distinct", () => {
    const result = getStoryFacts(
      "money-today",
      normalizeFinanceSnapshot(snapshot),
    );
    expect(
      result.facts.find((f) => f.label === "Reported available funds")?.value,
    ).toBe("$1,250.00");
    expect(
      result.facts.find((f) => f.label === "Stripe available")?.value,
    ).toBe("$250.00");
    expect(result.facts.some((f) => f.label === "In your bank")).toBe(false);
    expect(result.notes.join(" ")).toMatch(/pending|coverage/i);
  });
  it("requires metric provenance rather than treating a connected provider as coverage", () => {
    const partial = normalizeFinanceSnapshot({ ...snapshot, provenance: {} });
    expect(getStoryFacts("keeping", partial).facts).toHaveLength(0);
    expect(getStoryFacts("week-ahead", partial).facts).toHaveLength(0);
  });
  it("does not infer payroll, tax liabilities, reserve targets or opportunities from cash", () => {
    const data = normalizeFinanceSnapshot(snapshot);
    for (const id of ["pay-team", "taxes", "cushion", "next-move"] as const)
      expect(getStoryFacts(id, data).facts).toHaveLength(0);
    expect(getFinnStageSummary("future", data, false)).not.toMatch(
      /found \d|strong cash|opportunit.*\d/i,
    );
  });
  it("labels stale data and demo data explicitly", () => {
    const stale = normalizeFinanceSnapshot({
      ...snapshot,
      staleness: { stripe: { status: "stale" } },
    });
    expect(getStoryFacts("money-today", stale).notes.join(" ")).toMatch(
      /stale|refresh/i,
    );
    const demo = normalizeFinanceSnapshot({ ...snapshot, demo: true });
    expect(getStoryFacts("money-today", demo).notes.join(" ")).toMatch(/demo/i);
  });
  it("does not expose malformed, non-finite or unproven date values", () => {
    const malformed = normalizeFinanceSnapshot({
      ...snapshot,
      chapters: {
        ...snapshot.chapters,
        now: { ...snapshot.chapters.now, cashAvailable: Infinity },
      },
    });
    expect(
      getStoryFacts("money-today", malformed).facts.some((f) =>
        /Infinity|NaN/.test(f.value),
      ),
    ).toBe(false);
    expect(normalizeFinanceSnapshot(null)).toBeNull();
    expect(
      normalizeFinanceSnapshot({ ...snapshot, generatedAt: "not-a-date" }),
    ).toBeNull();
    expect(
      getStoryFacts(
        "money-today",
        normalizeFinanceSnapshot({ ...snapshot, staleness: {} }),
      ).notes.join(" "),
    ).toMatch(/freshness|stale|refresh/i);
  });
});
