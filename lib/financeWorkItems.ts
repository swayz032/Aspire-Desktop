/** Owner-facing work requires workflow evidence; provider health and passive events are not tasks. */
export interface WorkEvidence {
  source: "receipt" | "approval" | "task";
  type: string;
  title: string;
  subject?: string;
  resourceId?: string;
  artifactUrl?: string | null;
  description?: string;
}
export function isFinanceWorkItem(item: WorkEvidence): boolean {
  const type = item.type.toLowerCase();
  const maintenance =
    /(^|[._ :/-])(connect|connected|disconnect|disconnected|connection|connections|oauth|token|refresh|health|heartbeat|webhook|ingest|sync)([._ :/-]|$)/;
  if (maintenance.test(type)) return false;
  if (
    /^(quickbooks|qbo|stripe|adp|bank|connection)\b.*\b(connected|disconnected|expired|unavailable|reconnected)\b/i.test(
      item.title,
    )
  )
    return false;
  if (
    /^(cash[_.]received|payment[_.]received|payment[_.]succeeded|invoice[_.]paid|bank[_.]tx[_.]posted|bank[_.]balance[_.]updated|balance[_.]pending[_.]to[_.]available|compute_snapshot|finance[.]snapshot[.]read|finance[.]exceptions[.]read)$/i.test(
      type,
    )
  )
    return false;
  if (item.source === "task" || item.source === "approval") return true;
  const operation =
    /(^|[._ :/-])(create|send|reconcile|categorize|prepare|generate|review|file|calculate|draft|approve|export|update|void|pay|run|follow)([._ :/-]|$)/.test(
      type,
    );
  return (
    operation && !!(item.subject?.trim() || item.resourceId || item.artifactUrl)
  );
}
