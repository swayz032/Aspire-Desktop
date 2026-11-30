import type {
  ActivityItem,
  FinanceWorkspaceSources,
} from "./financeWorkspaceData";
type Example = {
  id: string;
  title: string;
  type: string;
  status: "completed" | "running" | "attention";
  agents: string[];
  description: string;
  steps: string[];
  minutes: number;
};
/** Explicitly fictional task-only examples. Never written to receipts, approvals or accounting services. */
const EXAMPLES: Example[] = [
  {
    id: "cedar-invoice",
    title: "Sent invoice #1042 to Cedar Ridge Homes",
    type: "invoice.send",
    status: "completed",
    agents: ["finn", "quinn"],
    description:
      "Example result: invoice #1042 for $8,400 is ready to view in the billing workflow. This is fictional; no invoice was sent.",
    steps: [
      "Quinn prepared the invoice and payment details.",
      "Finn checked the amount and the approved scope.",
      "The live workflow would retain the actual delivery receipt and invoice link.",
    ],
    minutes: 12,
  },
  {
    id: "oak-run-followup",
    title: "Prepared the Oak Run invoice follow-up",
    type: "invoice.follow_up",
    status: "completed",
    agents: ["finn", "eli"],
    description:
      "Example result: a polite follow-up for invoice #1038 is drafted for owner review. No customer communication has been sent.",
    steps: [
      "Finn identified the invoice requiring follow-up.",
      "Eli prepared a draft using the invoice context.",
      "The owner reviews the draft before anything is sent.",
    ],
    minutes: 28,
  },
  {
    id: "oak-street-books",
    title: "Matched six Oak Street project receipts",
    type: "books.reconcile",
    status: "completed",
    agents: ["finn"],
    description:
      "Example result: six purchase receipts have corresponding book entries. The live task would link the actual matched records.",
    steps: [
      "Compared the receipts against recorded project purchases.",
      "Attached the matching references to the bookkeeping review.",
      "Flagged any remaining exceptions instead of assuming the books were complete.",
    ],
    minutes: 46,
  },
  {
    id: "harbor-terms",
    title: "Reviewed the Harbor contract payment terms",
    type: "contract.payment_review",
    status: "completed",
    agents: ["finn", "clara"],
    description:
      "Example result: the payment schedule and late-payment wording are summarized for review. This is an illustrative workflow, not a legal assessment.",
    steps: [
      "Clara identified the relevant contract clauses.",
      "Finn compared the payment dates with the proposed invoice schedule.",
      "Prepared a summary for the owner's review.",
    ],
    minutes: 70,
  },
  {
    id: "cash-brief",
    title: "Created Friday's cash-flow briefing",
    type: "finance.report.generate",
    status: "completed",
    agents: ["finn", "ava"],
    description:
      "Example result: a briefing groups verified receipts, upcoming commitments and missing inputs. No live cash amounts are represented by this example.",
    steps: [
      "Finn assembled the financial context and source references.",
      "Ava coordinated the workflow handoffs.",
      "Prepared the briefing with unresolved inputs clearly marked.",
    ],
    minutes: 110,
  },
  {
    id: "payroll-funding",
    title: "Checking funding for Friday's payroll",
    type: "payroll.funding_review",
    status: "running",
    agents: ["finn", "ava"],
    description:
      "Example active task: compare an approved payroll total with verified funding information. No payroll execution is authorized.",
    steps: [
      "Gather the payroll funding requirement.",
      "Compare against verified available funds and commitments.",
      "Prepare an owner decision if a gap exists.",
    ],
    minutes: 3,
  },
  {
    id: "equipment-options",
    title: "Comparing two equipment purchase options",
    type: "finance.scenario.compare",
    status: "running",
    agents: ["finn"],
    description:
      "Example active task: compare purchase timing and payment terms. No purchase or affordability recommendation has been made.",
    steps: [
      "Collect the quoted costs and payment dates.",
      "Prepare clearly labeled cash-impact scenarios.",
      "Show the tradeoffs before the owner decides.",
    ],
    minutes: 7,
  },
  {
    id: "ridgeway-followup",
    title: "Preparing Ridgeway's payment follow-up",
    type: "invoice.follow_up",
    status: "running",
    agents: ["finn", "eli"],
    description:
      "Example active task: prepare a customer-specific follow-up for invoice #1047. No message is being transmitted.",
    steps: [
      "Finn checks the invoice status and previous follow-ups.",
      "Eli prepares the communication draft.",
      "The task returns to the owner for review.",
    ],
    minutes: 10,
  },
  {
    id: "maple-invoice",
    title: "Approve the $12,800 Maple Grove invoice",
    type: "invoice.create",
    status: "attention",
    agents: ["finn", "quinn"],
    description:
      "Example decision: review invoice #1050, the customer and the agreed work before authorizing an invoice action. There is nothing to approve in this preview.",
    steps: [
      "Check the customer, amount and description.",
      "Review the proposed due date and terms.",
      "In live mode, open this specific approval request before authorizing execution.",
    ],
    minutes: 6,
  },
  {
    id: "equipment-categories",
    title: "Confirm two equipment purchase categories",
    type: "books.categorize",
    status: "attention",
    agents: ["finn"],
    description:
      "Example decision: two purchases need business context before their bookkeeping treatment can be reviewed.",
    steps: [
      "Open the two actual purchase records in the live workspace.",
      "Confirm what each purchase was used for.",
      "Review the proposed accounting treatment before any entry changes.",
    ],
    minutes: 18,
  },
  {
    id: "northpoint-deposit",
    title: "Review Northpoint's deposit schedule",
    type: "contract.payment_review",
    status: "attention",
    agents: ["finn", "clara"],
    description:
      "Example decision: the proposed deposit date needs owner review against the contract. No terms have been changed.",
    steps: [
      "Clara supplies the relevant contract reference.",
      "Finn explains the payment-timing implication.",
      "The owner reviews the proposed next step.",
    ],
    minutes: 32,
  },
  {
    id: "reserve-target",
    title: "Choose your summer reserve target",
    type: "finance.reserve.plan",
    status: "attention",
    agents: ["finn", "ava"],
    description:
      "Example decision: the owner supplies a reserve target before a planning scenario is prepared. No savings balance or safe-spending limit is assumed.",
    steps: [
      "Confirm the goal and planning period.",
      "Review the actual expenses and reserve inputs.",
      "Compare scenarios without moving money.",
    ],
    minutes: 54,
  },
];
export function createFinanceWorkspacePreview(
  now = new Date(),
): FinanceWorkspaceSources {
  const activity: ActivityItem[] = EXAMPLES.map((example) => ({
    id: `preview-${example.id}`,
    title: example.title,
    type: example.type,
    status: example.status,
    recordedStatus:
      example.status === "completed"
        ? "DONE"
        : example.status === "running"
          ? "IN_PROGRESS"
          : "AWAITING_REVIEW",
    description: example.description,
    agents: example.agents,
    source: example.status === "attention" ? "approval" : "task",
    artifactUrl: null,
    createdAt: new Date(now.getTime() - example.minutes * 60000).toISOString(),
    demo: true,
    demoSteps: example.steps,
  }));
  return {
    mode: "preview",
    activity,
    events: [],
    loading: false,
    activityError: null,
    timelineError: null,
    truncated: false,
  };
}
