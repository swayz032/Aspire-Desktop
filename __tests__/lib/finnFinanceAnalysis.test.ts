import { buildIntelligenceModel } from "../../components/finance/storytelling/financeIntelligenceModel";
import { createFinanceWorkspacePreview } from "../../components/finance/storytelling/financeWorkspacePreview";
import {
  analyzeFinnFinancePreview,
  createFinnFinancePreview,
  type FinnFinanceFinding,
} from "../../lib/proactive/financeAnalysis";

function fact(finding: FinnFinanceFinding | undefined, label: string) {
  return finding?.evidence.find((item) => item.label === label);
}

describe("Finn's Finance Hub demo review", () => {
  const now = new Date("2026-11-25T15:00:00Z");

  it("reuses the populated workspace activity and finance story fixtures under a stable readiness key", () => {
    const preview = createFinnFinancePreview(now);
    expect(preview.id).toBe(createFinnFinancePreview(new Date()).id);
    expect(preview.sources).toEqual(createFinanceWorkspacePreview(now));
    expect(preview.boards["money-today"]).toEqual(
      buildIntelligenceModel("money-today", null, preview.sources, true),
    );
  });

  it("distinguishes simulated balances from projected receipts and missing coverage", () => {
    const briefing = analyzeFinnFinancePreview(createFinnFinancePreview(now));
    const cash = briefing.findings.find((finding) => finding.id === "cash-flow");
    const payroll = briefing.findings.find((finding) => finding.id === "payroll-readiness");
    const collections = briefing.findings.find((finding) => finding.id === "overdue-invoices");
    const missing = briefing.findings.find((finding) => finding.id === "source-coverage");
    expect(briefing.simulation).toBe(true);
    expect(briefing.requiresOwner).toBe(true);
    expect(fact(cash, "Available funds")).toMatchObject({ value: "$84,750", status: "simulated" });
    expect(fact(cash, "Money arriving")).toMatchObject({ value: "$22,900", status: "projected" });
    expect(fact(cash, "Week-end cash")).toMatchObject({ value: "$76,250", status: "projected" });
    expect(fact(payroll, "Next payroll")).toMatchObject({ value: "$15,400", status: "simulated" });
    expect(fact(collections, "Overdue")).toMatchObject({ value: "$12,800", status: "simulated" });
    expect(fact(missing, "Retainage and progress billing")?.status).toBe("missing");
    expect(fact(missing, "Job profitability")?.status).toBe("missing");
    expect(payroll).toMatchObject({ storyId: "pay-team", route: "/finance-hub/payroll" });
    expect(collections).toMatchObject({ storyId: "get-paid", route: "/finance-hub/invoices" });
    expect(JSON.stringify(briefing)).not.toMatch(/shortfall|"status":"verified"/i);
  });

  it("identifies an explicitly simulated funding gap when the supplied sample commitments exceed funds", () => {
    const preview = createFinnFinancePreview(now);
    preview.boards["money-today"].metrics[0].value = 20000;
    const briefing = analyzeFinnFinancePreview(preview);
    const cash = briefing.findings.find((finding) => finding.id === "cash-flow");
    expect(cash?.problem).toContain("$11,400");
    expect(cash?.problem).toContain("before expected receipts");
    expect(briefing.requiresOwner).toBe(true);
  });
});
