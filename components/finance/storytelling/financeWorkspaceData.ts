import { isFinanceWorkItem } from "../../../lib/financeWorkItems";
import type { FinanceStoryId } from "./financeStoryData";
export type ActivityTab =
  "today" | "completed" | "progress" | "attention" | "all";
export type ActivityItem = {
  demo?: boolean;
  demoSteps?: string[];
  id: string;
  title: string;
  description: string;
  type: string;
  status: "completed" | "running" | "attention" | "queued" | "recorded";
  recordedStatus: string;
  createdAt: string | null;
  agents: string[];
  source: "receipt" | "approval" | "task";
  correlationId?: string;
  resourceId?: string;
  subject?: string;
  evidenceIds?: string[];
  artifactUrl: string | null;
};
export type FinancialEvent = {
  id: string;
  type: string;
  provider: string;
  occurredAt: string;
  amount: number | null;
  currency: string;
  status: string;
  dueAt: string | null;
};
export type FinanceWorkspaceSources = {
  mode?: "live" | "preview";
  activity: ActivityItem[];
  events: FinancialEvent[];
  loading: boolean;
  activityError: string | null;
  timelineError: string | null;
  truncated: boolean;
};
export const EMPTY_WORKSPACE: FinanceWorkspaceSources = {
  activity: [],
  events: [],
  loading: false,
  activityError: "Activity has not been loaded.",
  timelineError: "Financial events have not been loaded.",
  truncated: false,
};
const obj = (v: unknown): Record<string, unknown> =>
  v !== null && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const date = (v: unknown): string | null =>
  typeof v === "string" && Number.isFinite(Date.parse(v)) ? v : null;
export function normalizeActivity(
  raw: unknown,
  source: ActivityItem["source"],
): ActivityItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((value) => {
    const r = obj(value),
      id = str(r.id);
    if (!id) return [];
    const state = str(r.status).toUpperCase();
    const status: ActivityItem["status"] =
      source === "approval"
        ? "attention"
        : ["SUCCEEDED", "COMPLETED", "DONE"].includes(state)
          ? "completed"
          : ["RUNNING", "IN_PROGRESS"].includes(state)
            ? "running"
            : ["FAILED", "DENIED", "BLOCKED", "QUARANTINED"].includes(state)
              ? "attention"
              : ["PENDING", "QUEUED", "CREATED", "CLAIMED"].includes(state)
                ? "queued"
                : "recorded";
    const explicitAgents = [
      r.agent,
      ...(Array.isArray(r.collaborators) ? r.collaborators : []),
    ].filter(
      (a): a is string =>
        typeof a === "string" && /^[a-z][a-z0-9 _:.-]{0,80}$/i.test(a),
    );
    const url = str(r.artifactUrl);
    return [
      {
        id,
        correlationId: str(r.correlationId),
        resourceId: str(r.resourceId),
        subject: str(r.subject),
        evidenceIds: [id],
        title: str(r.title) || str(r.type) || "Recorded financial workflow",
        description: str(r.description),
        type: str(r.type),
        status,
        recordedStatus: state || "UNKNOWN",
        createdAt: date(r.createdAt),
        agents: [...new Set(explicitAgents)],
        source,
        artifactUrl: /^https:\/\//i.test(url) ? url : null,
      },
    ];
  });
}
export function normalizeEvents(raw: unknown): FinancialEvent[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((value) => {
    const r = obj(value),
      id =
        typeof r.eventId === "number" && Number.isSafeInteger(r.eventId)
          ? String(r.eventId)
          : str(r.eventId),
      occurredAt = date(r.occurredAt),
      m = obj(r.metadata);
    if (!id || !occurredAt) return [];
    return [
      {
        id,
        type: str(r.eventType),
        provider: str(r.provider),
        occurredAt,
        amount:
          typeof r.amount === "number" && Number.isFinite(r.amount)
            ? r.amount
            : null,
        currency: str(r.currency).toUpperCase() || "UNKNOWN",
        status: str(r.status),
        dueAt: date(m.due_date) || date(m.dueDate),
      },
    ];
  });
}
export function activityForTab(
  items: ActivityItem[],
  tab: ActivityTab,
  now = new Date(),
): ActivityItem[] {
  return items.filter(
    (item) =>
      tab === "all" ||
      (tab === "completed" && item.status === "completed") ||
      (tab === "today" &&
        item.status === "completed" &&
        item.createdAt !== null &&
        new Date(item.createdAt).toDateString() === now.toDateString()) ||
      (tab === "progress" && item.status === "running") ||
      (tab === "attention" && item.status === "attention"),
  );
}
const patterns: Record<FinanceStoryId, RegExp> = {
  "money-today": /cash|balance|bank|sync/i,
  "week-ahead": /bill|payroll|invoice|payment/i,
  keeping: /income|expense|profit|report/i,
  "get-paid": /invoice|collect|payment/i,
  "pay-team": /payroll|employee|wage/i,
  "books-ready": /reconcil|book|receipt|categor/i,
  taxes: /tax/i,
  cushion: /reserve|saving|cash/i,
  "next-move": /scenario|hiring|equipment|contract|project/i,
};
export function matchesStory(item: ActivityItem, story: FinanceStoryId | null) {
  return (
    !!story &&
    patterns[story].test(item.title + " " + item.description + " " + item.type)
  );
}
export function eventsForStory(
  events: FinancialEvent[],
  story: FinanceStoryId,
) {
  return events.filter((e) => patterns[story].test(e.type));
}

/** Posted transaction events only. Balance snapshots, invoices and proposals are not money movement. */
export function transactionEvents(events: FinancialEvent[]): FinancialEvent[] {
  const posted = new Set([
    "payment_succeeded",
    "invoice_paid",
    "bank_tx_posted",
    "payroll_paid",
    "fee_assessed",
    "payout_paid",
  ]);
  return events.filter(
    (e) => posted.has(e.type) && e.amount !== null && e.currency === "USD",
  );
}

export { isFinanceActivityType } from "../../../lib/financeActivityTypes";
export function activityPresentation(item: ActivityItem): {
  title: string;
  status: string;
  description: string;
} {
  const text = item.type + " " + item.title;
  const category = /invoice|collect/i.test(text)
    ? "Invoice"
    : /payroll|employee|wage/i.test(text)
      ? "Payroll"
      : /tax/i.test(text)
        ? "Tax"
        : /reconcil|bookkeeping|books/i.test(text)
          ? "Bookkeeping"
          : /snapshot|balance|cash/i.test(text)
            ? "Cash overview"
            : /payment/i.test(text)
              ? "Payment"
              : /sync/i.test(text)
                ? "Financial connection"
                : "Work";
  const technical = /[_]|\bplaybook\b|^TOOL[ .]/i.test(item.title);
  const status = {
    completed: item.source === "task" ? "Completed" : "Execution result",
    running: "In progress",
    attention: item.source === "approval" ? "Your decision" : "Needs review",
    queued: "Waiting to start",
    recorded: "Recorded",
  }[item.status];
  const title = !technical
    ? item.title
    : item.source === "approval"
      ? `Review ${category.toLowerCase()} request`
      : item.status === "attention"
        ? `${category} work needs review`
        : item.status === "running"
          ? `${category} work in progress`
          : item.status === "queued"
            ? `${category} work queued`
            : category === "Work"
              ? "Work record available"
              : `${category} work recorded`;
  const description =
    item.source === "approval"
      ? "A request is ready for your review."
      : item.status === "attention"
        ? "Open the result to see what needs resolving."
        : item.status === "running"
          ? "An execution record reports this work in progress."
          : item.status === "queued"
            ? "Queued in the recorded workflow."
            : "Open the recorded result for the full picture.";
  const subject =
    item.subject?.trim() || (item.resourceId ? `Item ${item.resourceId}` : "");
  let specificTitle = title;
  if (technical && item.type) {
    const operation = item.type
      .replace(/^tool[_. :]+/i, "")
      .replace(/\.playbook$/i, "")
      .replace(/[_.:]+/g, " ")
      .trim();
    if (!/^orchestrator$|^work$|^internal$/i.test(operation)) {
      const plain = operation
        .replace(/^(stripe|qbo|quickbooks|adp) /i, "")
        .toLowerCase();
      const readable: Record<string, string> = {
        "invoice create": "Create invoice",
        "invoice send": "Send invoice",
        "invoice update": "Update invoice",
        "invoice void": "Void invoice",
        "quote create": "Prepare quote",
        "books reconcile": "Reconcile books",
        "payroll run": "Run payroll",
      };
      specificTitle =
        readable[plain] || plain.charAt(0).toUpperCase() + plain.slice(1);
    }
  }
  if (subject && !specificTitle.toLowerCase().includes(subject.toLowerCase()))
    specificTitle += ` - ${subject}`;
  return { title: specificTitle, status, description };
}

/** One visible row per actual resource/workflow action; unrelated payments are never merged by title. */
export function mergeWorkActivity(items: ActivityItem[]): ActivityItem[] {
  const byWork = new Map<string, ActivityItem>();
  const operationFor = (item: ActivityItem) =>
    item.type
      .toLowerCase()
      .replace(/^tool[_. :]+/, "")
      .replace(/\.playbook$/, "")
      .replace(/[_. :]+/g, ".");
  const references = new Map<string, Set<string>>();
  for (const item of items) {
    if (item.correlationId && item.resourceId) {
      const key = `${item.correlationId}:${operationFor(item)}`;
      const ids = references.get(key) || new Set<string>();
      ids.add(item.resourceId);
      references.set(key, ids);
    }
  }

  for (const item of [...items].sort(
    (a, b) =>
      (b.createdAt ? Date.parse(b.createdAt) : 0) -
      (a.createdAt ? Date.parse(a.createdAt) : 0),
  )) {
    if (!isFinanceWorkItem(item)) continue;
    const operation = operationFor(item);
    const known = references.get(`${item.correlationId}:${operation}`);
    const reference =
      item.resourceId ||
      (known?.size === 1 ? [...known][0] : item.correlationId);
    const key =
      item.source === "approval"
        ? `approval:${item.id}`
        : reference
          ? `${reference}:${operation}`
          : `${item.source}:${item.id}`;
    const previous = byWork.get(key);
    if (previous) {
      if (previous.status === "completed" && item.status === "completed") {
        previous.artifactUrl ||= item.artifactUrl;
        previous.description ||= item.description;
        previous.subject ||= item.subject;
        previous.agents = [...new Set([...previous.agents, ...item.agents])];
      }
      previous.evidenceIds = [
        ...new Set([
          ...(previous.evidenceIds || [previous.id]),
          ...(item.evidenceIds || [item.id]),
        ]),
      ];
      continue;
    }
    byWork.set(key, { ...item });
  }
  return [...byWork.values()];
}
