import {
  getStoryFacts,
  type FinanceSnapshot,
  type FinanceStoryId,
} from "./financeStoryData";
import {
  transactionEvents,
  eventsForStory,
  type FinanceWorkspaceSources,
} from "./financeWorkspaceData";
export type BoardMetric = {
  label: string;
  value: number | string | null;
  unit: "money" | "count" | "percent" | "text";
  hint: string;
  icon: "money" | "records" | "calendar" | "trend";
};
export type BoardPoint = {
  label: string;
  value: number;
  secondary?: number;
  third?: number;
};
export type BoardSlice = { label: string; value: number; color: string };
export type BoardItem = {
  id: string;
  label: string;
  detail: string;
  value: string;
  status: "ready" | "review" | "due";
};
export type IntelligenceModel = {
  id: FinanceStoryId;
  preview: boolean;
  metrics: BoardMetric[];
  chartTitle: string;
  chartLabel: string;
  chartKind: "bars" | "area" | "timeline" | "coverage" | "scenarios";
  points: BoardPoint[];
  legend: string[];
  unit: "money" | "count";
  slices: BoardSlice[];
  breakdownTitle: string;
  items: BoardItem[];
  itemsTitle: string;
  insight: string;
  notes: string[];
  plan?: "reserve" | "growth";
};
const metric = (
  label: string,
  value: number | string | null,
  unit: BoardMetric["unit"] = "money",
  hint = "",
  icon: BoardMetric["icon"] = "money",
): BoardMetric => ({ label, value, unit, hint, icon });
const item = (
  id: string,
  label: string,
  detail: string,
  value: string,
  status: BoardItem["status"] = "ready",
): BoardItem => ({ id, label, detail, value, status });
const slice = (label: string, value: number, color: string): BoardSlice => ({
  label,
  value,
  color,
});
const colors = ["#86aefc", "#b796fc", "#efab68", "#6dd7b2"];
const points = (
  values: number[],
  labels: string[],
  secondary?: number[],
  third?: number[],
) =>
  values.map((value, i) => ({
    label: labels[i] || String(i + 1),
    value,
    secondary: secondary?.[i],
    third: third?.[i],
  }));
const months = [
  "Dec",
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
];
const incoming = [
  24600, 27900, 25400, 31800, 29300, 34900, 33300, 36300, 35400, 38600, 37200,
  38900,
];
const outgoing = [
  17100, 18900, 18000, 21200, 19800, 22400, 21900, 24500, 22700, 24800, 23600,
  23100,
];
const labels: Record<FinanceStoryId, string[]> = {
  "money-today": [
    "Available funds",
    "Committed money",
    "After commitments",
    "Money arriving",
  ],
  "week-ahead": [
    "Money arriving",
    "Money going out",
    "Lowest cash point",
    "Week-end cash",
  ],
  keeping: ["Income", "Expenses", "Net profit", "Profit margin"],
  "get-paid": ["Unpaid invoices", "Overdue", "Due soon", "Open invoices"],
  "pay-team": ["Next payroll", "Team members", "Ready to review", "Payday"],
  "books-ready": ["Transactions", "Matched", "Need review", "Missing receipts"],
  taxes: ["Estimated tax", "Set aside", "Estimate gap", "Records ready"],
  cushion: [
    "Reserve balance",
    "Your target",
    "Target progress",
    "Reserve runway",
  ],
  "next-move": [
    "Investment cost",
    "Cash after purchase",
    "Lease per month",
    "Planning period",
  ],
};
function previewModel(id: FinanceStoryId): IntelligenceModel {
  const base: IntelligenceModel = {
    id,
    preview: true,
    metrics: [],
    chartTitle: "",
    chartLabel: "",
    chartKind: "bars",
    points: [],
    legend: [],
    unit: "money",
    slices: [],
    breakdownTitle: "",
    items: [],
    itemsTitle: "",
    insight: "",
    notes: [
      "Sample figures for an illustrative business. No live financial position, tax liability or payment has been verified.",
    ],
  };
  if (id === "money-today")
    return {
      ...base,
      metrics: [
        metric(labels[id][0], 84750, "money", "Connected balances"),
        metric(
          labels[id][1],
          31400,
          "money",
          "Upcoming commitments",
          "calendar",
        ),
        metric(
          labels[id][2],
          53350,
          "money",
          "Available minus commitments",
          "trend",
        ),
        metric(labels[id][3], 22900, "money", "Expected this week", "records"),
      ],
      chartTitle: "Money in & out",
      chartLabel: "Monthly cash movement",
      points: points(incoming, months, outgoing),
      legend: ["Money in", "Money out"],
      slices: [
        slice("Business checking", 54200, colors[0]),
        slice("Business reserve", 18000, colors[1]),
        slice("Stripe available", 12550, colors[2]),
      ],
      breakdownTitle: "Where your money sits",
      itemsTitle: "Next on your calendar",
      items: [
        item(
          "a",
          "Cedar Ridge invoice",
          "Expected receipt / Monday",
          "+$8,400",
          "due",
        ),
        item(
          "b",
          "Harbor materials",
          "Supplier payment / Tuesday",
          "-$4,700",
          "due",
        ),
        item(
          "c",
          "Team payroll",
          "Funding review / Friday",
          "-$15,400",
          "review",
        ),
      ],
      insight:
        "Your commitments leave $53,350 in this example. Check the Friday payroll before planning a new purchase.",
    };
  if (id === "week-ahead")
    return {
      ...base,
      metrics: [
        metric(labels[id][0], 22900, "money", "Three expected receipts"),
        metric(labels[id][1], 31400, "money", "Bills and payroll", "calendar"),
        metric(labels[id][2], 76250, "money", "Friday / projected", "trend"),
        metric(labels[id][3], 76250, "money", "After listed activity", "money"),
      ],
      chartTitle: "Your next seven days",
      chartLabel: "Projected cash after each day",
      chartKind: "timeline",
      points: points(
        [90650, 85950, 88450, 85650, 76250, 76250, 76250],
        ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      ),
      legend: ["Projected cash"],
      slices: [
        slice("Payroll", 15400, colors[0]),
        slice("Materials", 11800, colors[2]),
        slice("Operations", 4200, colors[1]),
      ],
      breakdownTitle: "Upcoming commitments",
      itemsTitle: "This week's moments",
      items: [
        item(
          "a",
          "Cedar Ridge payment",
          "Monday / expected receipt",
          "+$8,400",
          "due",
        ),
        item(
          "b",
          "Ridgeway payment",
          "Wednesday / expected receipt",
          "+$6,000",
          "due",
        ),
        item("c", "Friday payroll", "Review the pay run", "-$15,400", "review"),
      ],
      insight:
        "Friday is the low point in this sample week. Expected receipts are projections, so confirm timing before acting.",
    };
  if (id === "keeping")
    return {
      ...base,
      metrics: [
        metric(labels[id][0], 38900, "money", "This sample month"),
        metric(labels[id][1], 23100, "money", "Recorded spending", "records"),
        metric(labels[id][2], 15800, "money", "Income minus expenses", "trend"),
        metric(labels[id][3], 40.6, "percent", "Net profit / income", "trend"),
      ],
      chartTitle: "What the business earns",
      chartLabel: "Income compared with expenses",
      chartKind: "area",
      points: points(incoming, months, outgoing),
      legend: ["Income", "Expenses"],
      slices: [
        slice("Materials", 8600, colors[2]),
        slice("Team", 8400, colors[0]),
        slice("Transport", 2600, colors[1]),
        slice("Operations", 3500, colors[3]),
      ],
      breakdownTitle: "Where spending goes",
      itemsTitle: "Spending to review",
      items: [
        item("a", "Materials", "Largest sample category", "$8,600"),
        item("b", "Team costs", "Payroll and project labor", "$8,400"),
        item(
          "c",
          "Operating costs",
          "Review recurring purchases",
          "$3,500",
          "review",
        ),
      ],
      insight:
        "The sample business kept $15,800 as accounting profit. Profit is different from cash available to spend.",
    };
  if (id === "get-paid")
    return {
      ...base,
      metrics: [
        metric(labels[id][0], 42900, "money", "Four sample invoices"),
        metric(
          labels[id][1],
          12800,
          "money",
          "Past the sample due date",
          "calendar",
        ),
        metric(labels[id][2], 30100, "money", "Not yet overdue", "records"),
        metric(
          labels[id][3],
          4,
          "count",
          "Invoices needing tracking",
          "records",
        ),
      ],
      chartTitle: "What customers owe",
      chartLabel: "Open balance by invoice age",
      points: points(
        [30100, 6000, 4800, 2000],
        ["Not due", "1-14 late", "15-30 late", "30+ late"],
      ),
      legend: ["Open balance"],
      slices: [
        slice("Not yet due", 30100, colors[0]),
        slice("Overdue", 12800, colors[2]),
      ],
      breakdownTitle: "Collection picture",
      itemsTitle: "Invoices to follow",
      items: [
        item(
          "a",
          "Maple Grove / #1050",
          "Owner review needed",
          "$12,800",
          "review",
        ),
        item("b", "Cedar Ridge / #1042", "Expected this week", "$8,400", "due"),
        item(
          "c",
          "Northpoint / #1045",
          "Payment terms confirmed",
          "$15,700",
          "due",
        ),
        item(
          "d",
          "Ridgeway / #1047",
          "Follow-up in preparation",
          "$6,000",
          "review",
        ),
      ],
      insight:
        "Start with the $12,800 overdue portion in this example. Finn and Eli can prepare a follow-up for your approval.",
    };
  if (id === "pay-team")
    return {
      ...base,
      metrics: [
        metric(labels[id][0], 15400, "money", "Sample pay run total"),
        metric(labels[id][1], 8, "count", "People in the pay run", "records"),
        metric(
          labels[id][2],
          "6 of 8",
          "text",
          "Two details still needed",
          "records",
        ),
        metric(labels[id][3], "Friday", "text", "Sample payday", "calendar"),
      ],
      chartTitle: "Your payroll rhythm",
      chartLabel: "Recent pay run totals",
      points: points(
        [12400, 13200, 13900, 14200, 14800, 15400],
        ["Run 1", "Run 2", "Run 3", "Run 4", "Run 5", "Next"],
      ),
      legend: ["Pay run total"],
      slices: [
        slice("Ready for review", 6, colors[3]),
        slice("Missing details", 2, colors[2]),
      ],
      breakdownTitle: "Team readiness",
      itemsTitle: "Finish the pay run review",
      items: [
        item("a", "Oak Street crew", "Approved sample hours", "$6,200"),
        item("b", "Harbor crew", "Confirm one timesheet", "$5,100", "review"),
        item(
          "c",
          "Office team",
          "One employee detail needed",
          "$4,100",
          "review",
        ),
      ],
      insight:
        "Two employee details need attention before this sample pay run is ready. Opening this view never starts payroll.",
    };
  if (id === "books-ready")
    return {
      ...base,
      unit: "count",
      metrics: [
        metric(labels[id][0], 124, "count", "In the sample review", "records"),
        metric(labels[id][1], 112, "count", "Matched to records", "records"),
        metric(labels[id][2], 12, "count", "Open exceptions", "records"),
        metric(
          labels[id][3],
          4,
          "count",
          "Supporting documents needed",
          "records",
        ),
      ],
      chartTitle: "Your books, coming together",
      chartLabel: "Transactions matched each week",
      chartKind: "coverage",
      points: points(
        [18, 24, 21, 26, 23],
        ["Week 1", "Week 2", "Week 3", "Week 4", "Week 5"],
      ),
      legend: ["Matched"],
      slices: [
        slice("Matched", 112, colors[3]),
        slice("Review match", 8, colors[0]),
        slice("Receipt needed", 4, colors[2]),
      ],
      breakdownTitle: "Review status",
      itemsTitle: "Clear the exceptions",
      items: [
        item(
          "a",
          "Equipment purchase",
          "Business category needed",
          "2 entries",
          "review",
        ),
        item(
          "b",
          "Oak Street materials",
          "Receipt needed",
          "4 receipts",
          "review",
        ),
        item(
          "c",
          "Supplier payments",
          "Match the bank reference",
          "6 entries",
          "review",
        ),
      ],
      insight:
        "112 of 124 sample transactions are matched. Review the remaining exceptions before treating the books as complete.",
    };
  if (id === "taxes")
    return {
      ...base,
      metrics: [
        metric(labels[id][0], 8400, "money", "Illustrative estimate only"),
        metric(labels[id][1], 6000, "money", "Sample reserve", "money"),
        metric(labels[id][2], 2400, "money", "Estimate minus reserve", "trend"),
        metric(
          labels[id][3],
          "18 of 22",
          "text",
          "Sample document checklist",
          "records",
        ),
      ],
      chartTitle: "Prepare for the tax review",
      chartLabel: "Sample reserve built over time",
      chartKind: "area",
      points: points(
        [1800, 2600, 3400, 4200, 5100, 6000],
        ["Jun", "Jul", "Aug", "Sep", "Oct", "Nov"],
      ),
      legend: ["Sample reserve"],
      slices: [
        slice("Prepared records", 18, colors[3]),
        slice("Still needed", 4, colors[2]),
      ],
      breakdownTitle: "Preparation checklist",
      itemsTitle: "Bring these to your professional",
      items: [
        item(
          "a",
          "Income and expense records",
          "Confirm the reporting period",
          "Ready",
        ),
        item(
          "b",
          "Payroll tax documents",
          "Two supporting records needed",
          "Review",
          "review",
        ),
        item(
          "c",
          "Tax planning conversation",
          "Choose a review date",
          "Plan",
          "due",
        ),
      ],
      insight:
        "This example shows preparation, not a verified tax bill or filing deadline. Confirm the estimate and requirements with your tax professional.",
    };
  if (id === "cushion")
    return {
      ...base,
      plan: "reserve",
      metrics: [
        metric(labels[id][0], 18000, "money", "Sample money set aside"),
        metric(
          labels[id][1],
          30000,
          "money",
          "Owner's illustrative goal",
          "trend",
        ),
        metric(labels[id][2], 60, "percent", "Reserve / target", "trend"),
        metric(
          labels[id][3],
          "3 months",
          "text",
          "At $6,000 essential spending",
          "calendar",
        ),
      ],
      chartTitle: "A stronger cushion, over time",
      chartLabel: "Reserve growth toward your target",
      chartKind: "area",
      points: points(
        [6000, 7500, 9200, 11500, 14200, 18000],
        ["Jun", "Jul", "Aug", "Sep", "Oct", "Nov"],
      ),
      legend: ["Reserve balance"],
      slices: [
        slice("Set aside", 18000, colors[3]),
        slice("To your target", 12000, colors[0]),
      ],
      breakdownTitle: "Your reserve goal",
      itemsTitle: "Build the next layer",
      items: [
        item(
          "a",
          "Confirm your reserve goal",
          "Owner-entered planning target",
          "$30,000",
          "review",
        ),
        item(
          "b",
          "Essential monthly spending",
          "Input for reserve runway",
          "$6,000",
        ),
        item(
          "c",
          "Remaining target",
          "No transfer scheduled",
          "$12,000",
          "due",
        ),
      ],
      insight:
        "The sample reserve covers three months at the spending shown. Choose a target that fits your own business and obligations.",
    };
  return {
    ...base,
    plan: "growth",
    metrics: [
      metric(labels[id][0], 24000, "money", "Illustrative equipment quote"),
      metric(
        labels[id][1],
        29350,
        "money",
        "After existing commitments",
        "trend",
      ),
      metric(labels[id][2], 1400, "money", "Example lease payment", "calendar"),
      metric(labels[id][3], "6 months", "text", "Scenario window", "calendar"),
    ],
    chartTitle: "See the impact before you move",
    chartLabel: "Illustrative cash paths",
    chartKind: "scenarios",
    points: points(
      [53350, 54500, 55600, 56800, 57900, 59000],
      ["Now", "Month 1", "Month 2", "Month 3", "Month 4", "Month 5"],
      [29350, 31900, 34500, 37200, 39900, 42600],
      [51950, 53100, 54200, 55200, 56200, 57200],
    ),
    legend: ["Keep current setup", "Buy equipment", "Lease equipment"],
    slices: [
      slice("Proposed purchase", 24000, colors[1]),
      slice("Remaining after commitments", 29350, colors[0]),
    ],
    breakdownTitle: "Purchase scenario",
    itemsTitle: "Compare the decision",
    items: [
      item(
        "a",
        "Buy equipment",
        "One-time sample purchase",
        "$24,000",
        "review",
      ),
      item(
        "b",
        "Lease equipment",
        "Illustrative monthly payment",
        "$1,400",
        "due",
      ),
      item(
        "c",
        "Keep current setup",
        "No new purchase in this model",
        "Compare",
      ),
    ],
    insight:
      "These are example scenarios, not an affordability recommendation. Review operating costs, taxes and terms before authorizing a purchase.",
  };
}
const number = (text: string) => {
  const n = Number(text.replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : null;
};
export function buildIntelligenceModel(
  id: FinanceStoryId,
  snapshot: FinanceSnapshot | null,
  sources: FinanceWorkspaceSources,
  preview = false,
): IntelligenceModel {
  if (preview) return previewModel(id);
  const template = previewModel(id),
    facts = getStoryFacts(id, snapshot);
  const metrics = labels[id].map((label, i) =>
    metric(
      label,
      null,
      template.metrics[i].unit,
      "Source required",
      template.metrics[i].icon,
    ),
  );
  const available = facts.facts;
  if (id === "money-today") {
    const f = available.find((x) => x.label === "Reported available funds");
    if (f)
      metrics[0] = { ...metrics[0], value: number(f.value), hint: f.source };
  } else if (id === "week-ahead" || id === "keeping") {
    const factLabels = id === "keeping"
      ? ["Recorded income", "Recorded expenses"]
      : ["Expected receipts", "Recorded expected outflows"];
    factLabels.forEach((label, i) => {
      const f = available.find((fact) => fact.label.startsWith(label));
      if (f) metrics[i] = { ...metrics[i], value: number(f.value), hint: f.source };
    });
  } else if (id === "books-ready" && available[0])
    metrics[2] = {
      ...metrics[2],
      value: number(available[0].value),
      hint: available[0].source,
    };
  let livePoints: BoardPoint[] = [],
    items: BoardItem[] = [];
  if (id === "money-today")
    livePoints = transactionEvents(sources.events)
      .slice(0, 12)
      .reverse()
      .map((e) => ({
        label: new Date(e.occurredAt).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        }),
        value: e.amount! / 100,
      }));
  if (id === "keeping")
    livePoints = available.map((f) => ({
      label: f.label,
      value: number(f.value) || 0,
    }));
  if (id === "week-ahead")
    items = sources.events
      .filter((e) => {
        if (!e.dueAt || /^(paid|completed|cancelled|canceled|void|voided)$/i.test(e.status)) return false;
        const due = Date.parse(e.dueAt);
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        const end = new Date(start);
        end.setDate(end.getDate() + 7);
        return Number.isFinite(due) && due >= start.getTime() && due < end.getTime();
      })
      .sort((a, b) => Date.parse(a.dueAt!) - Date.parse(b.dueAt!))
      .slice(0, 6)
      .map((e) =>
        item(
          e.id,
          e.type.replace(/_/g, " "),
          new Date(e.dueAt!).toLocaleDateString(),
          e.amount === null
            ? "Amount unavailable"
            : `${e.amount / 100} ${e.currency}`,
          "due",
        ),
      );
  if (id === "get-paid" || id === "pay-team")
    items = eventsForStory(sources.events, id)
      .slice(0, 6)
      .map((e) =>
        item(
          e.id,
          e.type.replace(/_/g, " "),
          `${e.provider} / ${new Date(e.occurredAt).toLocaleDateString()}`,
          e.amount === null
            ? "Amount unavailable"
            : `${e.amount / 100} ${e.currency}`,
          "ready",
        ),
      );
  if (id === "books-ready" && snapshot?.connected) {
    const chapter = snapshot.chapters.reconcile as
      Record<string, unknown> | undefined;
    const rows = Array.isArray(chapter?.mismatches) ? chapter.mismatches : [];
    items = rows
      .filter((x) => x && typeof x === "object")
      .slice(0, 6)
      .map((r, i) =>
        item(
          String(i),
          typeof r.description === "string"
            ? r.description
            : `Bookkeeping exception ${i + 1}`,
          typeof r.reason === "string" ? r.reason : "Review source entry",
          "Review",
          "review",
        ),
      );
    if (metrics[2].value !== null)
      livePoints = [{ label: "Needs review", value: Number(metrics[2].value) }];
  }
  const liveTitles: Partial<Record<FinanceStoryId, string>> = {
    "money-today": "Recorded transaction amounts",
    keeping: "Recorded income & expenses",
    "get-paid": "Collection activity",
    "pay-team": "Payroll activity",
  };
  return {
    ...template,
    preview: false,
    metrics,
    points: livePoints,
    slices: [],
    items,
    chartTitle: liveTitles[id] || template.chartTitle,
    chartLabel:
      id === "money-today"
        ? "Dated USD transaction events / not account balance"
        : id === "keeping"
          ? "Source-reported period"
          : "Connected source coverage",
    legend: livePoints.length
      ? [id === "keeping" ? "Reported amount" : "Recorded amount"]
      : [],
    chartKind:
      id === "money-today"
        ? "area"
        : id === "keeping"
          ? "bars"
          : template.chartKind,
    itemsTitle:
      id === "get-paid" || id === "pay-team"
        ? "Recorded events"
        : template.itemsTitle,
    insight: facts.facts.length
      ? "Review source coverage before making your next decision."
      : "Connect your financial sources to see your business here.",
    notes: facts.notes,
  };
}
