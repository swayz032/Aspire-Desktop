import type { FinanceSnapshot } from '@/components/finance/storytelling/financeStoryData';

type CashMovement = { label: string; amount: number; direction: 'inflow' | 'outflow'; date: string };
type ForecastDay = { key: string; date: Date; balance: number; movements: CashMovement[] };

export type DepthCashView = {
  sample: boolean;
  cash: number | null;
  inflows: number | null;
  outflows: number | null;
  asOf: string | null;
  payment: { label: string; amount: number; date: string | null } | null;
  forecast: ForecastDay[];
};

const sampleCash: DepthCashView = {
  sample: true,
  cash: 84750,
  inflows: 22900,
  outflows: 31400,
  asOf: null,
  payment: { label: 'Friday payroll', amount: 15400, date: null },
  forecast: [],
};

export const depthCashAmount = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

export function depthCashRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}

export function depthCashDayKey(date: Date): string {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

export function readDepthCash(snapshot: FinanceSnapshot | null, today = new Date()): DepthCashView {
  if (!snapshot?.connected || snapshot.demo) return sampleCash;
  const now = depthCashRecord(snapshot.chapters.now);
  const next = depthCashRecord(snapshot.chapters.next);
  const asOf = typeof now.lastUpdated === 'string' && Number.isFinite(Date.parse(now.lastUpdated)) ? now.lastUpdated : null;
  const cash = asOf ? depthCashAmount(now.cashAvailable) : null;
  const inflows = depthCashAmount(next.expectedInflows7d);
  const outflows = depthCashAmount(next.expectedOutflows7d);
  const days = Array.from({ length: 7 }, (_, index) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + index));
  const dayKeys = days.map(depthCashDayKey);
  const movements: CashMovement[] = [];
  let undated = false;

  for (const value of Array.isArray(next.items) ? next.items : []) {
    const item = depthCashRecord(value);
    const amount = depthCashAmount(item.amount);
    if (amount === 0) continue;
    if (amount === null || amount < 0 || (item.type !== 'inflow' && item.type !== 'outflow') ||
        typeof item.scheduledDate !== 'string' || !dayKeys.includes(item.scheduledDate)) {
      undated = true;
      continue;
    }
    const label = typeof item.description === 'string' && item.description.trim() ?
      item.description : item.type === 'inflow' ? 'Expected receipt' : 'Scheduled payment';
    movements.push({ label, amount: amount / 100, direction: item.type, date: item.scheduledDate });
  }

  const total = (direction: CashMovement['direction']) => Math.round(movements.reduce((sum, item) =>
    item.direction === direction ? sum + item.amount * 100 : sum, 0));
  const payment = movements.filter(item => item.direction === 'outflow')
    .sort((first, second) => first.date.localeCompare(second.date) || second.amount - first.amount)[0] ?? null;

  const forecast: ForecastDay[] = [];
  if (cash !== null && movesMatchTotals()) {
    let balance = cash / 100;
    for (const [index, date] of days.entries()) {
      const key = dayKeys[index];
      const dayMovements = movements.filter(item => item.date === key);
      for (const item of dayMovements) balance += item.direction === 'inflow' ? item.amount : -item.amount;
      forecast.push({ key, date, balance, movements: dayMovements });
    }
  }

  return {
    sample: false, asOf, payment, forecast,
    cash: cash === null ? null : cash / 100,
    inflows: inflows === null ? null : inflows / 100,
    outflows: outflows === null ? null : outflows / 100,
  };

  function movesMatchTotals() {
    return !undated && movements.length > 0 && total('inflow') === inflows && total('outflow') === outflows;
  }
}
