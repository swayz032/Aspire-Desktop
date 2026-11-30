import {
  normalizeActivity,
  normalizeEvents,
  activityForTab,
  transactionEvents,
} from "../../components/finance/storytelling/financeWorkspaceData";

describe("verified finance workspace records", () => {
  it("does not turn pending receipts into running tasks or invent agents", () => {
    const [item] = normalizeActivity(
      [
        {
          id: "r1",
          status: "PENDING",
          title: "Invoice sync",
          createdAt: "2026-11-16T12:00:00Z",
        },
      ],
      "receipt",
    );
    expect(item.status).toBe("queued");
    expect(item.agents).toEqual([]);
    expect(activityForTab([item], "progress")).toEqual([]);
  });
  it("uses explicit execution statuses and recorded collaboration only", () => {
    const items = normalizeActivity(
      [
        {
          id: "r2",
          status: "RUNNING",
          agent: "finn",
          collaborators: ["eli"],
          title: "Invoice follow-up",
          createdAt: "2026-11-16T12:00:00Z",
        },
      ],
      "receipt",
    );
    expect(items[0].agents).toEqual(["finn", "eli"]);
    expect(activityForTab(items, "progress")).toHaveLength(1);
  });
  it("separates pending approval from execution and rejects unsafe artifact links", () => {
    const [item] = normalizeActivity(
      [
        {
          id: "a1",
          status: "pending",
          title: "Review invoice",
          artifactUrl: "javascript:alert(1)",
          createdAt: "2026-11-16T12:00:00Z",
        },
      ],
      "approval",
    );
    expect(item.status).toBe("attention");
    expect(item.artifactUrl).toBeNull();
  });
  it("counts completed today by local date, never converts missing dates into today", () => {
    const items = normalizeActivity(
      [
        { id: "r1", status: "SUCCEEDED", createdAt: "2026-11-16T12:00:00Z" },
        { id: "r2", status: "SUCCEEDED" },
      ],
      "receipt",
    );
    expect(
      activityForTab(items, "today", new Date("2026-11-16T15:00:00Z")),
    ).toHaveLength(1);
  });
  it("keeps zero amounts but never invents events, due dates or amounts", () => {
    const events = normalizeEvents([
      {
        eventId: 1,
        eventType: "invoice_sent",
        provider: "stripe",
        occurredAt: "2026-11-16T12:00:00Z",
        amount: 0,
      },
      {
        eventId: "e2",
        eventType: "invoice_sent",
        provider: "stripe",
        occurredAt: "bad",
      },
    ]);
    expect(events).toHaveLength(1);
    expect(events[0].id).toBe("1");
    expect(events[0].amount).toBe(0);
    expect(events[0].dueAt).toBeNull();
  });
});

it("excludes balances and planning events from transaction charts", () => {
  const common = {
    id: "1",
    provider: "stripe",
    occurredAt: "2026-11-16T12:00:00Z",
    amount: 100000,
    currency: "USD",
    status: "recorded",
    dueAt: null,
  };
  const events = [
    "bank_balance_updated",
    "balance_pending_to_available",
    "invoice_sent",
    "payroll_calculated",
    "payment_succeeded",
    "bank_tx_posted",
  ].map((type) => ({ ...common, type }));
  expect(transactionEvents(events).map((e) => e.type)).toEqual([
    "payment_succeeded",
    "bank_tx_posted",
  ]);
});

import {
  activityPresentation,
  isFinanceActivityType,
} from "../../components/finance/storytelling/financeWorkspaceData";
it("does not confuse playbook operations with bookkeeping", () => {
  expect(isFinanceActivityType("TOOL_MATERIAL_PRICE_CHECK.playbook")).toBe(
    false,
  );
  expect(isFinanceActivityType("invoice_sent")).toBe(true);
  expect(isFinanceActivityType("bookkeeping.reconcile")).toBe(true);
});
it("presents technical finance records in owner language without claiming an outcome", () => {
  const [item] = normalizeActivity(
    [
      {
        id: "r",
        title: "TOOL_INVOICE_CREATE.playbook",
        type: "invoice.create",
        status: "FAILED",
      },
    ],
    "receipt",
  );
  expect(activityPresentation(item)).toEqual(
    expect.objectContaining({
      title: "Create invoice",
      status: "Needs review",
    }),
  );
  const [unknown] = normalizeActivity(
    [{ id: "x", title: "TOOL_INTERNAL.playbook", status: "SUCCEEDED" }],
    "receipt",
  );
  expect(activityPresentation(unknown).title).toBe("Work record available");
});

import { mergeWorkActivity } from "../../components/finance/storytelling/financeWorkspaceData";
it("deduplicates a workflow action while retaining separate business items", () => {
  const raw = [
    {
      id: "r1",
      title: "Send invoice",
      type: "invoice.send",
      correlationId: "flow",
      resourceId: "in_1",
      status: "PENDING",
      createdAt: "2026-11-16T10:00:00Z",
    },
    {
      id: "r2",
      title: "Send invoice",
      type: "invoice.send",
      correlationId: "flow",
      resourceId: "in_1",
      status: "SUCCEEDED",
      createdAt: "2026-11-16T11:00:00Z",
    },
    {
      id: "r3",
      title: "Send invoice",
      type: "invoice.send",
      correlationId: "flow2",
      resourceId: "in_2",
      status: "SUCCEEDED",
      createdAt: "2026-11-16T12:00:00Z",
    },
  ];
  const rows = mergeWorkActivity(normalizeActivity(raw, "receipt"));
  expect(rows).toHaveLength(2);
  expect(rows.find((x) => x.id === "r2")?.status).toBe("completed");
});
it("maps durable task status without treating a claimed task as completed", () => {
  const rows = normalizeActivity(
    [
      { id: "t1", type: "invoice.send", status: "done" },
      { id: "t2", type: "books.reconcile", status: "in_progress" },
      { id: "t3", type: "invoice.send", status: "created" },
    ],
    "task",
  );
  expect(rows.map((x) => x.status)).toEqual(["completed", "running", "queued"]);
});
it("completed tab includes earlier work and preserves specific customer and invoice context", () => {
  const rows = normalizeActivity(
    [
      {
        id: "r",
        type: "invoice.send",
        title: "Send invoice",
        subject: "Acme / Invoice 1042",
        status: "SUCCEEDED",
        createdAt: "2026-10-01T12:00:00Z",
      },
    ],
    "receipt",
  );
  expect(activityForTab(rows, "completed")).toHaveLength(1);
  expect(activityPresentation(rows[0]).title).toContain("Acme / Invoice 1042");
});

it("keeps passive payment notifications out of the task list", () => {
  const rows = normalizeActivity(
    [
      {
        id: "event",
        type: "cash_received",
        title: "Cash received",
        status: "SUCCEEDED",
      },
      {
        id: "task",
        type: "invoice.send",
        title: "Send invoice 1042",
        status: "SUCCEEDED",
        resourceId: "in_1042",
      },
    ],
    "receipt",
  );
  expect(mergeWorkActivity(rows).map((x) => x.id)).toEqual(["task"]);
});

it("joins a completed durable task to its execution output without repeating the row", () => {
  const task = normalizeActivity(
    [
      {
        id: "t1",
        type: "invoice.send",
        title: "Send invoice",
        status: "done",
        correlationId: "flow",
        createdAt: "2026-11-16T12:00:00Z",
      },
    ],
    "task",
  );
  const receipts = normalizeActivity(
    [
      {
        id: "r1",
        type: "invoice.send",
        title: "Send invoice",
        status: "SUCCEEDED",
        correlationId: "flow",
        resourceId: "in_1042",
        subject: "Acme / 1042",
        artifactUrl: "https://invoice.stripe.com/example",
        createdAt: "2026-11-16T11:00:00Z",
      },
    ],
    "receipt",
  );
  const rows = mergeWorkActivity([...task, ...receipts]);
  expect(rows).toHaveLength(1);
  expect(rows[0].artifactUrl).toBe("https://invoice.stripe.com/example");
  expect(rows[0].subject).toContain("Acme");
  expect(rows[0].evidenceIds).toEqual(["t1", "r1"]);
});

it("never presents provider connection alerts as business work", () => {
  const rows = normalizeActivity(
    [
      {
        id: "disconnect",
        type: "quickbooks.disconnect",
        title: "QuickBooks disconnected",
        status: "SUCCEEDED",
      },
      {
        id: "health",
        type: "orchestrator",
        title: "QuickBooks disconnected",
        status: "FAILED",
        description: "Reconnect required",
      },
      {
        id: "invoice",
        type: "invoice.send",
        title: "Send invoice 1042",
        resourceId: "in_1042",
        description: "Blocked because QuickBooks disconnected",
        status: "FAILED",
      },
    ],
    "receipt",
  );
  expect(mergeWorkActivity(rows).map((x) => x.id)).toEqual(["invoice"]);
});
it("requires identifiable execution evidence for receipt-only work", () => {
  const rows = normalizeActivity(
    [
      {
        id: "generic",
        type: "finance.check",
        title: "Finance checked",
        status: "SUCCEEDED",
      },
      {
        id: "report",
        type: "finance.report.generate",
        title: "Generate May cash-flow report",
        status: "SUCCEEDED",
        artifactUrl: "https://example.com/report",
      },
    ],
    "receipt",
  );
  expect(mergeWorkActivity(rows).map((x) => x.id)).toEqual(["report"]);
});
it("retains real assigned team work and explicit participants", () => {
  const [item] = normalizeActivity(
    [
      {
        id: "task",
        type: "invoice.follow_up",
        title: "Follow up invoice 1042",
        status: "in_progress",
        agent: "eli",
        collaborators: ["finn"],
      },
    ],
    "task",
  );
  expect(mergeWorkActivity([item])).toHaveLength(1);
  expect(item.agents).toEqual(["eli", "finn"]);
});
