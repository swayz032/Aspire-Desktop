import {
  buildIntelligenceModel,
  type BoardMetric,
  type IntelligenceModel,
} from "../../components/finance/storytelling/financeIntelligenceModel";
import { FINANCE_STORIES, type FinanceStoryId } from "../../components/finance/storytelling/financeStoryData";
import type { FinanceWorkspaceSources } from "../../components/finance/storytelling/financeWorkspaceData";
import { createFinanceWorkspacePreview } from "../../components/finance/storytelling/financeWorkspacePreview";

const reviewStories = ["money-today", "week-ahead", "pay-team", "get-paid", "keeping"] as const;
type ReviewStory = (typeof reviewStories)[number];

export interface FinnFinancePreview {
  id: string;
  sources: FinanceWorkspaceSources;
  boards: Record<ReviewStory, IntelligenceModel>;
}

export interface FinnFinanceEvidence {
  label: string;
  value: string;
  status: "simulated" | "projected" | "missing" | "verified";
}

export interface FinnFinanceFinding {
  id: string;
  title: string;
  problem: string;
  recommendation: string;
  storyId?: FinanceStoryId;
  route: string;
  evidence: FinnFinanceEvidence[];
}

export interface FinnFinanceBriefing {
  title: string;
  summary: string;
  simulation: true;
  requiresOwner: boolean;
  findings: FinnFinanceFinding[];
}

export const FINN_REVIEW_STEPS = [
  "Comparing sample cash with upcoming commitments.",
  "Checking the sample payroll and invoice records.",
  "Separating expected receipts from missing source coverage.",
] as const;

export function createFinnFinancePreview(now = new Date()): FinnFinancePreview {
  const sources = createFinanceWorkspacePreview(now);
  const boards = Object.fromEntries(reviewStories.map((storyId) => [
    storyId, buildIntelligenceModel(storyId, null, sources, true),
  ])) as FinnFinancePreview["boards"];

  if (sources.loading || sources.activityError || !sources.activity.length || reviewStories.some(
    (storyId) => boards[storyId].metrics.length !== 4 || boards[storyId].metrics.some(({ value }) =>
      value === null || (typeof value === "number" && !Number.isFinite(value))),
  )) throw new Error("Finance sample data is unavailable.");

  return { id: "finance-workspace-preview-v1", sources, boards };
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
const money = (amount: number) => usd.format(amount).replace(/\.00$/, "");

function evidence(metric: BoardMetric, status: FinnFinanceEvidence["status"] = "simulated"): FinnFinanceEvidence {
  return {
    label: metric.label,
    value: typeof metric.value === "number" && metric.unit === "money" ? money(metric.value) : String(metric.value),
    status,
  };
}

function moneyMetric(metric: BoardMetric) {
  if (metric.unit !== "money" || typeof metric.value !== "number" || !Number.isFinite(metric.value)) {
    throw new Error(`Finance sample amount is unavailable for ${metric.label}.`);
  }
  return metric.value;
}

function storyRoute(storyId: ReviewStory) {
  return FINANCE_STORIES.find((story) => story.id === storyId)!.actions[0].route;
}

const missing = (label: string, value: string): FinnFinanceEvidence => ({ label, value, status: "missing" });

export function analyzeFinnFinancePreview({ boards }: FinnFinancePreview): FinnFinanceBriefing {
  const [available, commitments, afterCommitments] = boards["money-today"].metrics;
  const [receipts, outgoing, , weekEnd] = boards["week-ahead"].metrics;
  const [payroll, , readiness, payday] = boards["pay-team"].metrics;
  const [outstanding, overdue, dueSoon, invoiceCount] = boards["get-paid"].metrics;
  const [income, expenses, net] = boards.keeping.metrics;
  const cashAfterCommitments = moneyMetric(available) - moneyMetric(commitments);
  const cashForecast = moneyMetric(available) + moneyMetric(receipts) - moneyMetric(outgoing);
  const billsExcludingPayroll = moneyMetric(outgoing) - moneyMetric(payroll);
  const payrollItems = boards["pay-team"].items.filter((item) => item.status === "review");
  const gap = cashAfterCommitments < 0;
  const paydayText = String(payday.value);

  const cash: FinnFinanceFinding = {
    id: "cash-flow",
    title: "Cash and the week ahead",
    problem: gap
      ? `Sample commitments exceed available cash by ${money(-cashAfterCommitments)} before expected receipts.`
      : `The sample leaves ${money(cashAfterCommitments)} after listed commitments. The week-end projection of ${money(cashForecast)} depends on expected receipts posting.`,
    recommendation: "Check customer payment dates and the timing of bills before committing to new spending.",
    storyId: "week-ahead",
    route: storyRoute("week-ahead"),
    evidence: [
      evidence(available), evidence(commitments), evidence({ ...afterCommitments, value: cashAfterCommitments }),
      evidence(receipts, "projected"), evidence({ ...weekEnd, value: cashForecast }, "projected"),
      { label: "Materials and operating commitments", value: money(billsExcludingPayroll), status: "simulated" },
    ],
  };

  const payRun: FinnFinanceFinding = {
    id: "payroll-readiness",
    title: `Review ${paydayText}'s pay run`,
    problem: `${readiness.value} team members are ready for review in the sample pay run. ${payrollItems.map((item) => `${item.label} needs review`).join(". ")}.`,
    recommendation: "Confirm the missing timesheet and employee information before approving any pay run.",
    storyId: "pay-team",
    route: storyRoute("pay-team"),
    evidence: [evidence(payroll), evidence(readiness), evidence(payday), ...payrollItems.map((item): FinnFinanceEvidence => ({
      label: item.label, value: item.detail, status: "simulated",
    }))],
  };

  const collections: FinnFinanceFinding = {
    id: "overdue-invoices",
    title: "Overdue invoices are a collection opportunity",
    problem: `The sample has ${money(moneyMetric(overdue))} overdue out of ${money(moneyMetric(outstanding))} in open invoices. Outstanding invoices are receivables until payment arrives.`,
    recommendation: "Verify which invoices are overdue, then prepare a follow-up for owner review.",
    storyId: "get-paid",
    route: storyRoute("get-paid"),
    evidence: [evidence(outstanding), evidence(overdue), evidence(dueSoon), evidence(invoiceCount)],
  };

  const coverage: FinnFinanceFinding = {
    id: "source-coverage",
    title: "The sample has gaps in source coverage",
    problem: `The sample shows ${money(moneyMetric(net))} in overall net profit. Job margins, contract billing milestones, retainage and integration health need additional source records.`,
    recommendation: "Check Connections and confirm job costs, contract terms and provider coverage before using this review for a business decision.",
    route: "/finance-hub/connections",
    evidence: [
      evidence(income), evidence(expenses), evidence(net),
      missing("Accounts payable aging", "Upcoming commitments are listed, but there is no supplier aging report."),
      missing("Job profitability", "Business totals are available. Job-by-job income and cost are absent."),
      missing("Project payment schedules", "The cash story lists expected receipts. Verified contract milestone dates and amounts are absent."),
      missing("Retainage and progress billing", "No retained amounts or completed billing milestones are supplied."),
      missing("Integration coverage", "Bank, accounting and payroll connection health is unverified by this sample."),
    ],
  };

  return {
    title: "Finn's first finance briefing",
    summary: `I reviewed the sample finances. ${gap ? cash.problem : payRun.problem} ${collections.problem}`,
    simulation: true,
    requiresOwner: gap || payrollItems.length > 0 || moneyMetric(overdue) > 0,
    findings: gap ? [cash, payRun, collections, coverage] : [payRun, collections, cash, coverage],
  };
}
