/**
 * ------------------------------------------------------------------
 * Debt Payoff Engine — Snowball vs. Avalanche vs. Custom
 * Simulates month-by-month amortisation while directing every spare
 * dollar (above the summed minimums) at one focus debt at a time.
 * ------------------------------------------------------------------
 */
import type {
  DebtItem,
  DebtPayoffResult,
  DebtPayoffMonth,
  DebtStrategy,
} from '@/types/finance';

const MAX_MONTHS = 12 * 60; // 60-year safety cap to avoid infinite loops

/** Order debts according to the chosen strategy. */
function orderDebts(debts: DebtItem[], strategy: DebtStrategy, customOrder?: string[]): DebtItem[] {
  const copy = [...debts];
  if (strategy === 'snowball') return copy.sort((a, b) => a.balance - b.balance);
  if (strategy === 'avalanche') return copy.sort((a, b) => b.aprPct - a.aprPct);
  // custom: respect provided order, unlisted debts fall to the end
  if (customOrder?.length) {
    return copy.sort((a, b) => {
      const ia = customOrder.indexOf(a.id);
      const ib = customOrder.indexOf(b.id);
      return (ia === -1 ? 1e9 : ia) - (ib === -1 ? 1e9 : ib);
    });
  }
  return copy;
}

/** Format a month index (0 = current month) into a "Mon YYYY" label. */
function monthLabel(offset: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() + offset);
  return d.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}

/**
 * Simulate a full payoff.
 * @param extraMonthly Additional payment applied on top of all minimums.
 */
export function simulatePayoff(
  debts: DebtItem[],
  strategy: DebtStrategy,
  extraMonthly: number,
  customOrder?: string[],
): DebtPayoffResult {
  // Working balances keyed by id.
  const balances = new Map<string, number>();
  for (const d of debts) balances.set(d.id, d.balance);

  const ordered = orderDebts(debts, strategy, customOrder);
  const order = ordered.map((d) => d.id);
  const schedule: DebtPayoffMonth[] = [];
  let totalInterest = 0;
  let month = 0;

  const outstanding = () =>
    [...balances.values()].reduce((s, b) => s + Math.max(0, b), 0);

  while (outstanding() > 0.01 && month < MAX_MONTHS) {
    let pool = extraMonthly;
    let interestThisMonth = 0;
    let principalThisMonth = 0;

    // 1) Accrue interest + pay minimums on every active debt.
    for (const d of ordered) {
      let bal = balances.get(d.id) ?? 0;
      if (bal <= 0) continue;
      const interest = (bal * (d.aprPct / 100)) / 12;
      bal += interest;
      interestThisMonth += interest;

      const minPay = Math.min(bal, d.minPayment);
      bal -= minPay;
      principalThisMonth += minPay - interest;
      balances.set(d.id, bal);

      // Freed-up minimums from cleared debts feed the snowball pool.
      if (bal <= 0) pool += -bal, balances.set(d.id, 0);
    }

    // 2) Throw the extra pool at the current focus debt (respecting order).
    for (const d of ordered) {
      if (pool <= 0) break;
      let bal = balances.get(d.id) ?? 0;
      if (bal <= 0) continue;
      const pay = Math.min(bal, pool);
      bal -= pay;
      pool -= pay;
      principalThisMonth += pay;
      balances.set(d.id, bal);
    }

    totalInterest += interestThisMonth;
    schedule.push({
      monthIndex: month,
      label: monthLabel(month),
      totalBalance: outstanding(),
      interestPaid: interestThisMonth,
      principalPaid: principalThisMonth,
    });
    month += 1;
  }

  const debtFree = new Date();
  debtFree.setMonth(debtFree.getMonth() + month);

  return {
    strategy,
    monthsToFreedom: month,
    debtFreeDate: debtFree.toLocaleDateString(undefined, {
      month: 'long',
      year: 'numeric',
    }),
    totalInterestPaid: totalInterest,
    schedule,
    order,
  };
}

/** Convenience: run snowball + avalanche and report the interest delta. */
export function compareStrategies(debts: DebtItem[], extraMonthly: number) {
  const snowball = simulatePayoff(debts, 'snowball', extraMonthly);
  const avalanche = simulatePayoff(debts, 'avalanche', extraMonthly);
  return {
    snowball,
    avalanche,
    interestSavedByAvalanche:
      snowball.totalInterestPaid - avalanche.totalInterestPaid,
    monthsSavedByAvalanche: snowball.monthsToFreedom - avalanche.monthsToFreedom,
  };
}
