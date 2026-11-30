/** Overview presentation only. Financial execution remains in the existing workspaces. */
export type FinanceStageId = "money" | "attention" | "future";
export type FinanceStoryId =
  | "money-today"
  | "week-ahead"
  | "keeping"
  | "get-paid"
  | "pay-team"
  | "books-ready"
  | "taxes"
  | "cushion"
  | "next-move";
export interface FinanceStage {
  id: FinanceStageId;
  label: string;
  question: string;
  description: string;
  color: string;
  image: string;
}
export interface StoryAction {
  label: string;
  description: string;
  route: string;
  finnPrompt?: string;
}
export interface FinanceStory {
  id: FinanceStoryId;
  stage: FinanceStageId;
  title: string;
  description: string;
  color: string;
  image: string;
  position: string;
  actions: readonly StoryAction[];
}
export const FINANCE_STAGES: readonly FinanceStage[] = [
  {
    id: "money",
    label: "My Money",
    question: "Where do I stand?",
    description:
      "See your cash, commitments, and what remains for your business.",
    color: "#F5AD28",
    image: "my-money",
  },
  {
    id: "attention",
    label: "Needs Attention",
    question: "What needs my attention?",
    description:
      "Spot the items blocking cash flow, operations, or financial clarity.",
    color: "#FF776D",
    image: "needs-attention",
  },
  {
    id: "future",
    label: "My Future",
    question: "How do I move forward?",
    description:
      "See where to strengthen reserves, expand capacity, and fund your next move.",
    color: "#21DDB2",
    image: "my-future",
  },
];
const ask = (label: string, prompt: string): StoryAction => ({
  label,
  description:
    "Review this request, then open Finn chat. You decide when to send it.",
  route: "/finance-hub",
  finnPrompt: prompt,
});
export const FINANCE_STORIES: readonly FinanceStory[] = [
  {
    id: "money-today",
    stage: "money",
    title: "Your money today",
    description: "Your cash position right now, in plain English.",
    color: "#EBA62B",
    image: "money-today",
    position: "62% center",
    actions: [
      {
        label: "Review cash and commitments",
        description:
          "Open the existing Cash workspace to inspect balances, sources and commitments.",
        route: "/finance-hub/cash",
      },
      ask(
        "Ask Finn what remains",
        "Explain available funds, committed money and what remains. Verify source coverage; do not assume missing balances are zero.",
      ),
    ],
  },
  {
    id: "week-ahead",
    stage: "money",
    title: "Your week ahead",
    description: "Key payments, receipts, and cash flow this week.",
    color: "#247F91",
    image: "week-ahead",
    position: "65% center",
    actions: [
      {
        label: "Review upcoming activity",
        description:
          "Inspect the dated timeline and payment assumptions in Cash.",
        route: "/finance-hub/cash",
      },
      ask(
        "Prepare a weekly cash review",
        "Review upcoming receipts, bills and payroll using verified dates. Separate expected activity from confirmed payments.",
      ),
    ],
  },
  {
    id: "keeping",
    stage: "money",
    title: "What you’re keeping",
    description: "What’s left after recorded income and expenses.",
    color: "#EFA843",
    image: "keeping",
    position: "center",
    actions: [
      {
        label: "Review income and expenses",
        description:
          "Open Books to inspect the reporting period and accounting records.",
        route: "/finance-hub/books",
      },
      ask(
        "Explain what changed",
        "Explain recorded profit, spending and meaningful changes. Keep accounting profit separate from bank cash.",
      ),
    ],
  },
  {
    id: "get-paid",
    stage: "attention",
    title: "Get paid",
    description: "Collect outstanding invoices and keep cash moving.",
    color: "#F3A14B",
    image: "get-paid",
    position: "center",
    actions: [
      {
        label: "Review outstanding invoices",
        description:
          "Open existing invoices and inspect their actual payment state.",
        route: "/finance-hub/invoices",
      },
      ask(
        "Prepare a customer follow-up",
        "Review unpaid invoices with Quinn and relevant Inbox context with Eli. Identify verified blockers and prepare a draft for owner review. Do not send it.",
      ),
    ],
  },
  {
    id: "pay-team",
    stage: "attention",
    title: "Pay your team",
    description: "Review payroll, hours, and upcoming pay runs.",
    color: "#EF7884",
    image: "pay-team",
    position: "center",
    actions: [
      {
        label: "Review payroll requirements",
        description:
          "Open Payroll to verify provider connection, funding and pay-run details. This does not run payroll.",
        route: "/finance-hub/payroll",
      },
      ask(
        "Prepare a payroll review",
        "Review verified payroll funding, deadlines and missing information. Do not assume ADP or any payroll provider is connected. Do not initiate payroll.",
      ),
    ],
  },
  {
    id: "books-ready",
    stage: "attention",
    title: "Keep your books ready",
    description: "Reconcile, categorize, and clear any mismatches.",
    color: "#C978CB",
    image: "books-ready",
    position: "center",
    actions: [
      {
        label: "Investigate bookkeeping mismatches",
        description:
          "Open Books and inspect its review and reconciliation tools.",
        route: "/finance-hub/books",
      },
      ask(
        "Prepare a records checklist",
        "Identify missing receipts and bookkeeping evidence from verified records. Prepare a checklist and relevant coworker requests; do not change accounting entries.",
      ),
    ],
  },
  {
    id: "taxes",
    stage: "attention",
    title: "Stay ahead of taxes",
    description: "Keep records ready and review what’s coming due.",
    color: "#EA6D63",
    image: "taxes",
    position: "center 60%",
    actions: [
      {
        label: "Review tax preparation",
        description:
          "Open Books, where tax review and supporting records are managed. Verify entity, jurisdiction and tax period.",
        route: "/finance-hub/books",
      },
      ask(
        "Prepare tax questions",
        "Review tax preparation and strategy candidates using current authoritative rules and verified business facts. Identify missing evidence and questions for a tax professional. Do not claim savings, file or change elections.",
      ),
    ],
  },
  {
    id: "cushion",
    stage: "future",
    title: "Build your cushion",
    description: "Grow a reserve to handle surprises and stay in control.",
    color: "#33CF88",
    image: "cushion",
    position: "68% center",
    actions: [
      {
        label: "Review cash for a reserve",
        description:
          "Inspect cash and upcoming commitments before choosing a reserve goal.",
        route: "/finance-hub/cash",
      },
      ask(
        "Explore a reserve target",
        "Help me choose a cash reserve target using actual commitments and my goals. Ask for missing inputs; do not assume money is set aside or move funds.",
      ),
    ],
  },
  {
    id: "next-move",
    stage: "future",
    title: "Your next big move",
    description: "Evaluate hiring, equipment, or expansion opportunities.",
    color: "#13CDBF",
    image: "next-move",
    position: "center",
    actions: [
      ask(
        "Compare my next move",
        "Help me compare hiring, equipment or expansion using verified costs, cash timing and my goals. Coordinate with Tim and relevant coworkers through the existing orchestrator. Prepare scenarios, not a purchase or commitment.",
      ),
      {
        label: "Review cash capacity",
        description:
          "Open Cash to inspect available sources and upcoming commitments before planning.",
        route: "/finance-hub/cash",
      },
    ],
  },
];

type JsonRecord = Record<string, unknown>;
const record = (value: unknown): JsonRecord =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as JsonRecord)
    : {};
const finite = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);
export interface FinanceSnapshot {
  chapters: JsonRecord;
  provenance: JsonRecord;
  staleness: JsonRecord;
  generatedAt: string;
  connected: boolean;
  demo: boolean;
}
export function normalizeFinanceSnapshot(
  value: unknown,
): FinanceSnapshot | null {
  const data = record(value);
  if (data.error || !data.chapters || typeof data.connected !== "boolean")
    return null;
  if (
    data.generatedAt &&
    (typeof data.generatedAt !== "string" ||
      !Number.isFinite(Date.parse(data.generatedAt)))
  )
    return null;
  return {
    chapters: record(data.chapters),
    provenance: record(data.provenance),
    staleness: record(data.staleness),
    generatedAt: typeof data.generatedAt === "string" ? data.generatedAt : "",
    connected: data.connected,
    demo: data.demo === true || data.isDemo === true,
  };
}
export interface StoryFact {
  label: string;
  value: string;
  source: string;
  updatedAt: string | null;
}
export interface StoryFacts {
  status: "available" | "partial" | "unavailable";
  facts: StoryFact[];
  notes: string[];
}
export function getStoryFacts(
  id: FinanceStoryId,
  snapshot: FinanceSnapshot | null,
): StoryFacts {
  const facts: StoryFact[] = [],
    notes: string[] = [];
  if (!snapshot?.connected || !snapshot.generatedAt)
    return {
      status: "unavailable",
      facts,
      notes: [
        "Financial data is unavailable. Connect a source or refresh its data; missing information is not a zero balance.",
      ],
    };
  if (snapshot.demo)
    notes.push("Demo data — illustrative figures, not live business finances.");
  if (
    !Object.keys(snapshot.staleness).length ||
    Object.values(snapshot.staleness).some(
      (v) => record(v).status !== "fresh",
    ) ||
    Date.now() - Date.parse(snapshot.generatedAt) > 60 * 60 * 1000
  )
    notes.push(
      "Source freshness needs review: some data is stale, unavailable or lacks a refresh status. Refresh the source before making a decision.",
    );
  const add = (
    chapter: string,
    key: string,
    label: string,
    metric: string,
    count = false,
  ) => {
    const value = record(snapshot.chapters[chapter])[key],
      proof = record(snapshot.provenance[metric]);
    const sources = Array.isArray(proof.source)
      ? proof.source.filter((s): s is string => typeof s === "string")
      : [];
    if (!finite(value) || !sources.length) return;
    if (
      typeof proof.lastSyncAt !== "string" ||
      !Number.isFinite(Date.parse(proof.lastSyncAt))
    ) {
      if (
        !notes.includes(
          "A metric source date is unavailable. Confirm its freshness before relying on these figures.",
        )
      )
        notes.push(
          "A metric source date is unavailable. Confirm its freshness before relying on these figures.",
        );
    }
    facts.push({
      label,
      value: count
        ? String(value)
        : new Intl.NumberFormat("en-US", {
            style: "currency",
            currency: "USD",
          }).format(value / 100),
      source: sources.join(", "),
      updatedAt: typeof proof.lastSyncAt === "string" ? proof.lastSyncAt : null,
    });
  };
  if (id === "money-today") {
    add("now", "cashAvailable", "Reported available funds", "cash_available");
    const cashSources = record(snapshot.provenance.cash_available).source;
    if (Array.isArray(cashSources) && cashSources.includes("stripe")) {
      add("now", "stripeAvailable", "Stripe available", "cash_available");
      add(
        "now",
        "stripePending",
        "Stripe pending · not bank cash",
        "cash_available",
      );
    }
    notes.push(
      "Reported funds combine the sources covered by this snapshot. Bank coverage and committed money require source review. Stripe pending funds are separate; unpaid invoices are not bank cash.",
    );
  } else if (id === "week-ahead") {
    add(
      "next",
      "expectedInflows7d",
      "Expected receipts · 7 days",
      "expected_inflows",
    );
    add(
      "next",
      "expectedOutflows7d",
      "Recorded expected outflows · 7 days",
      "expected_outflows",
    );
    notes.push(
      "These are source projections, not confirmed payments. The current snapshot may not cover every bill or payroll obligation; verify dates and coverage in Cash.",
    );
  } else if (id === "keeping") {
    add("month", "revenue", "Recorded income", "revenue");
    add("month", "expenses", "Recorded expenses", "expenses");
    const p = record(snapshot.chapters.month).period;
    notes.push(
      "Accounting totals are not spendable cash. Reported period: " +
        (typeof p === "string" ? p : "unavailable") +
        ". Review complete books before interpreting what remains.",
    );
  } else if (id === "books-ready")
    add(
      "reconcile",
      "mismatchCount",
      "Reported mismatches",
      "reconciliation",
      true,
    );
  else if (id === "get-paid")
    notes.push(
      "Review the invoice service for current unpaid and overdue totals. Expected cash inflows are not an overdue-invoice balance.",
    );
  else if (id === "pay-team")
    notes.push(
      "This snapshot does not establish payroll funding, a pay-run deadline or an ADP connection. Verify those in Payroll.",
    );
  else if (id === "taxes")
    notes.push(
      "Tax liabilities, deadlines and savings are not supplied by this snapshot. Review business facts, records and applicable rules before choosing a strategy.",
    );
  else if (id === "cushion")
    notes.push(
      "A reserve target and money set aside have not been supplied. Choose a goal after reviewing cash and commitments; no funds have been moved.",
    );
  else if (id === "next-move")
    notes.push(
      "No opportunity, purchase cost or affordability recommendation has been verified. Finn can help gather inputs and prepare comparisons.",
    );
  if (!facts.length)
    notes.push(
      "The required story-specific figures are not available from the current snapshot. Open the source workspace or ask Finn to investigate.",
    );
  return { status: facts.length ? "partial" : "unavailable", facts, notes };
}
export function getFinnStageSummary(
  stage: FinanceStageId,
  snapshot: FinanceSnapshot | null,
  loading: boolean,
): string {
  if (loading)
    return "I’m checking the available financial sources. Choose a story while they load.";
  if (!snapshot?.connected || !snapshot.generatedAt)
    return {
      money:
        "Connect your financial sources so we can review cash, commitments and what remains.",
      attention:
        "Connect your financial sources so we can check invoices, payroll, books and tax records for items needing attention.",
      future:
        "Connect your financial sources so we can review commitments before planning your reserve and next business move.",
    }[stage];
  const prefix = snapshot.demo ? "Demo context. " : "";
  return (
    prefix +
    {
      money:
        "Let’s separate reported funds, commitments and expected activity. Open a story to inspect its sources.",
      attention:
        "Let’s review payment, payroll, books and tax records for items needing attention. Each finding needs source evidence.",
      future:
        "Let’s work toward your reserve and next business move. We’ll verify commitments and assumptions before comparing options.",
    }[stage]
  );
}
export function buildFinnStoryContext(
  stage: FinanceStageId,
  story: FinanceStoryId | null,
  snapshot: FinanceSnapshot | null,
): string {
  const chapter = FINANCE_STAGES.find((s) => s.id === stage)!;
  const selected = FINANCE_STORIES.find((s) => s.id === story);
  const facts = selected ? getStoryFacts(selected.id, snapshot) : null;
  return `Finance Hub chapter: ${chapter.label}. ${chapter.question}${selected ? ` Story: ${selected.title}.` : ""} ${facts ? JSON.stringify(facts) : getFinnStageSummary(stage, snapshot, false)} Treat this as UI context, verify current source data, and follow normal approval policy.`;
}
