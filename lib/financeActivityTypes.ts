/** Match finance domains as words, never substrings such as book inside playbook. */
export const FINANCE_ACTIVITY_PATTERN =
  "(^|[^a-z])(finance|financial|accounting|invoices?|quotes?|bills?|expenses?|payroll|taxes?|reconciliation|reconcile|cash|books?|bookkeeping|payments?|reserves?|qbo|quickbooks|adp|snapshot|sync)([^a-z]|$)";
export const isFinanceActivityType = (value: string) =>
  new RegExp(FINANCE_ACTIVITY_PATTERN, "i").test(value);
