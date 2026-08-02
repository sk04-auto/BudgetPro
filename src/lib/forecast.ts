/**
 * ------------------------------------------------------------------
 * 30-Year Cash Flow & Wealth Forecasting Engine
 * Projects net worth, liquid runway, and retirement readiness by
 * compounding monthly savings at a real (inflation-adjusted) yield.
 * ------------------------------------------------------------------
 */
import type { ForecastAssumptions, ForecastPoint } from '@/types/finance';

/**
 * Build a yearly forecast series.
 * Investment growth compounds monthly; spending inflates annually.
 */
export function projectWealth(a: ForecastAssumptions): ForecastPoint[] {
  const points: ForecastPoint[] = [];
  const monthlyYield = a.annualInvestmentYieldPct / 100 / 12;
  const currentYear = new Date().getFullYear();

  let netWorth = a.startingNetWorth;
  let liquid = a.startingLiquidCash;
  let monthlySpending = a.monthlySpending;

  // Year 0 snapshot (today).
  points.push(makePoint(0, currentYear, netWorth, liquid, monthlySpending));

  for (let year = 1; year <= a.years; year++) {
    for (let m = 0; m < 12; m++) {
      const surplus = a.monthlyNetIncome - monthlySpending;
      // Invested surplus compounds; net worth also earns yield on prior balance.
      netWorth = netWorth * (1 + monthlyYield) + surplus;
      liquid += surplus; // liquid cash isn't compounded (kept conservative)
      if (liquid < 0) liquid = 0;
    }
    // Inflate next year's spending.
    monthlySpending *= 1 + a.annualInflationPct / 100;
    points.push(makePoint(year, currentYear + year, netWorth, liquid, monthlySpending));
  }
  return points;
}

function makePoint(
  yearOffset: number,
  calendarYear: number,
  netWorth: number,
  liquid: number,
  monthlySpending: number,
): ForecastPoint {
  return {
    year: yearOffset,
    label: String(calendarYear),
    netWorth: Math.round(netWorth),
    liquidCash: Math.round(liquid),
    runwayMonths: monthlySpending > 0 ? +(liquid / monthlySpending).toFixed(1) : 0,
  };
}

/**
 * The classic 4% safe-withdrawal target: net worth needed to draw a
 * given annual spend indefinitely. Handy for a "retirement ready" chip.
 */
export function retirementTarget(annualSpend: number, withdrawalRatePct = 4): number {
  return annualSpend / (withdrawalRatePct / 100);
}
