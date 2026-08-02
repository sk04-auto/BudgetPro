/**
 * ------------------------------------------------------------------
 * Dashboard — the command center.
 * Top KPI bar, month switcher, zero-based "Available to Assign" banner
 * with inline envelope assignment, multi-currency accounts (add/edit),
 * sinking funds (add/edit), and the 30-year cash-flow forecast.
 * Envelope "spent" is derived live from the transaction ledger.
 * ------------------------------------------------------------------
 */
import { useMemo, useState } from 'react';
import {
  Banknote,
  ChevronLeft,
  ChevronRight,
  Landmark,
  PiggyBank,
  Plus,
  Target,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useBudget } from '@/context/BudgetContext';
import { projectWealth, retirementTarget } from '@/lib/forecast';
import { CURRENCIES, formatMoney, fxGainLoss } from '@/lib/currency';
import { categoryEmoji } from '@/lib/categoryMeta';
import { Card, Field, KpiCard, Progress, ProgressRing, SectionTitle, chartTooltipStyle } from '@/components/ui';
import { AccountForm, CategoryForm } from '@/components/forms';
import { SinkingFunds } from '@/components/SinkingFunds';
import type { Account } from '@/types/finance';

export function Dashboard() {
  const {
    accounts,
    categories,
    envelopes,
    month,
    shiftMonth,
    assignEnvelope,
    spentForCategory,
    zeroBased,
    monthlyIncome,
    monthlyExpenses,
    netWorth,
    liquidCash,
    savingsRatePct,
    leftToSpend,
    baseCurrency,
    fx,
    toBase,
    ccPaymentEnvelopes,
    readOnly,
    openLicenseGate,
  } = useBudget();

  const [accountModal, setAccountModal] = useState<Account | 'new' | null>(null);
  const [addingCategory, setAddingCategory] = useState(false);

  // In view-only (free) mode, editing entry points prompt to activate instead.
  const editGuard = (fn: () => void) => () => (readOnly ? openLicenseGate() : fn());

  const monthLabel = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString(undefined, {
      month: 'long',
      year: 'numeric',
    });
  }, [month]);

  const budgetCategories = categories.filter((c) => c.group !== 'income');
  const totalAssigned = zeroBased.totalAssigned;

  return (
    <div className="space-y-6">
      {/* -------------------- Month switcher -------------------- */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1">
          <button className="btn-ghost p-2" onClick={() => shiftMonth(-1)} aria-label="Previous month">
            <ChevronLeft size={18} />
          </button>
          <span className="min-w-[9rem] text-center font-semibold tracking-tight">{monthLabel}</span>
          <button className="btn-ghost p-2" onClick={() => shiftMonth(1)} aria-label="Next month">
            <ChevronRight size={18} />
          </button>
        </div>
        <span className="text-xs text-muted">Budget month</span>
      </div>

      {/* -------------------- KPI BAR -------------------- */}
      <section aria-label="Global summary">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <KpiCard label="Monthly Income"
            value={formatMoney(monthlyIncome, baseCurrency, { compact: true })}
            sub="this month" icon={Banknote} tone="positive" />
          <KpiCard label="Monthly Expenses"
            value={formatMoney(monthlyExpenses, baseCurrency, { compact: true })}
            sub={`vs ${formatMoney(totalAssigned, baseCurrency, { compact: true })} budgeted`}
            deltaPct={totalAssigned > 0 ? ((monthlyExpenses - totalAssigned) / totalAssigned) * 100 : undefined}
            icon={Wallet} tone="negative" />
          <KpiCard label="Savings Rate" value={`${savingsRatePct.toFixed(0)}%`}
            sub="income kept & invested" icon={PiggyBank} tone="accent" />
          <KpiCard label="Left to Spend"
            value={formatMoney(leftToSpend, baseCurrency, { compact: true })}
            sub="net runway this month" icon={Target} tone={leftToSpend >= 0 ? 'primary' : 'negative'} />
          <KpiCard label="Global Net Worth"
            value={formatMoney(netWorth, baseCurrency, { compact: true })}
            sub="assets − liabilities, all currencies" icon={TrendingUp} tone="primary" />
        </div>
      </section>

      {/* -------------- ZERO-BASED BANNER -------------- */}
      <ZeroBasedBanner
        available={zeroBased.availableToAssign}
        balanced={zeroBased.isBalanced}
        currency={baseCurrency}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* -------------- ENVELOPES -------------- */}
        <div className="lg:col-span-2">
          <Card>
            <SectionTitle
              icon={Wallet}
              title="Zero-Based Envelopes"
              subtitle="Assign every unit of income a job"
              action={
                <button className="btn-ghost" onClick={editGuard(() => setAddingCategory(true))}>
                  <Plus size={15} /> Category
                </button>
              }
            />
            {budgetCategories.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">
                No spending categories yet — add one to start budgeting.
              </p>
            ) : (
              <div className="space-y-4">
                {budgetCategories.map((cat) => {
                  const env = envelopes.find((e) => e.categoryId === cat.id && e.month === month);
                  const assigned = env?.assigned ?? 0;
                  const carryover = env?.carryover ?? 0;
                  const spent = spentForCategory(cat.id);
                  const budgetTotal = assigned + carryover;
                  const over = spent > budgetTotal && budgetTotal > 0;
                  const ringTone = over ? 'negative' : budgetTotal > 0 && spent / budgetTotal > 0.85 ? 'warning' : 'primary';
                  const pct = budgetTotal > 0 ? Math.min(100, (spent / budgetTotal) * 100) : 0;
                  return (
                    <div key={cat.id} className="interactive flex items-center gap-3 rounded-xl glass-2 p-3">
                      <ProgressRing value={spent} max={budgetTotal || spent || 1} tone={ringTone} size={44} stroke={5}>
                        {pct.toFixed(0)}
                      </ProgressRing>
                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                          <span className="flex items-center gap-1.5 font-medium">
                            <span aria-hidden className="text-base leading-none">
                              {categoryEmoji(cat.name, cat.group)}
                            </span>
                            {cat.name}
                            {carryover > 0 && (
                              <span className="text-xs text-accent">
                                +{formatMoney(carryover, baseCurrency)}
                              </span>
                            )}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className={`font-mono text-xs tnum ${over ? 'text-negative' : 'text-muted'}`}>
                              {formatMoney(spent, baseCurrency)}
                            </span>
                            <span className="text-muted">/</span>
                            <input
                              type="number"
                              step="10"
                              className="input w-20 py-1 text-right font-mono text-sm disabled:cursor-not-allowed disabled:opacity-60"
                              value={assigned || ''}
                              placeholder="0"
                              disabled={readOnly}
                              aria-label={`Assign to ${cat.name}`}
                              onChange={(e) => assignEnvelope(cat.id, parseFloat(e.target.value) || 0)}
                            />
                          </div>
                        </div>
                        <Progress
                          value={spent}
                          max={budgetTotal || spent || 1}
                          tone={ringTone}
                          label={`${cat.name} envelope`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        {/* -------------- SINKING FUNDS + CC SYNC -------------- */}
        <div className="space-y-6">
          <SinkingFunds />
          {ccPaymentEnvelopes.length > 0 && (
            <Card>
              <SectionTitle
                icon={Wallet}
                title="Credit Card Payment"
                subtitle="Cash set aside from budgeted card spending"
              />
              <div className="space-y-3">
                {ccPaymentEnvelopes.map((cc) => (
                  <div key={cc.accountId} className="glass-2 flex items-center justify-between rounded-xl p-3">
                    <span className="flex items-center gap-1.5 text-sm font-medium">
                      <span aria-hidden>💳</span> {cc.name}
                    </span>
                    <span
                      className={`font-mono text-sm tnum ${cc.accrued > 0 ? 'text-warning' : 'text-positive'}`}
                    >
                      {formatMoney(cc.accrued, baseCurrency)}
                      <span className="ml-1 text-[11px] text-muted">to pay</span>
                    </span>
                  </div>
                ))}
                <p className="text-[11px] text-muted">
                  Spending budgeted to a card moves here automatically — pay this off without
                  double-counting it as a new expense.
                </p>
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* -------------- ACCOUNTS -------------- */}
      <Card>
        <SectionTitle
          icon={Landmark}
          title="Accounts"
          subtitle={`Native balances unified into ${baseCurrency}`}
          action={
            <button className="btn-primary" onClick={editGuard(() => setAccountModal('new'))}>
              <Plus size={16} /> Add account
            </button>
          }
        />
        {accounts.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">
            No accounts yet — add your first one to begin tracking.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {accounts.map((a) => {
              const inBase = toBase(a.balance, a.currency);
              const gl =
                a.costBasis != null
                  ? fxGainLoss({
                      nativeAmount: a.balance,
                      nativeCurrency: a.currency,
                      costBasisInBase: toBase(a.costBasis, a.currency),
                      base: baseCurrency,
                      table: fx,
                    })
                  : null;
              return (
                <button
                  key={a.id}
                  className="rounded-xl border bg-surface-2 p-3 text-left transition hover:border-primary/40"
                  onClick={editGuard(() => setAccountModal(a))}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">{a.name}</span>
                    <span className="chip">{a.currency}</span>
                  </div>
                  <div className="text-xs text-muted">{a.institution || a.kind.replace('_', ' ')}</div>
                  <div className={`mt-2 font-mono text-lg font-semibold ${a.balance < 0 ? 'text-negative' : ''}`}>
                    {formatMoney(a.balance, a.currency)}
                  </div>
                  {a.currency !== baseCurrency && (
                    <div className="text-xs text-muted">≈ {formatMoney(inBase, baseCurrency)}</div>
                  )}
                  {gl && (
                    <div className={`mt-1 text-xs ${gl.gainLoss >= 0 ? 'text-positive' : 'text-negative'}`}>
                      FX / growth: {formatMoney(gl.gainLoss, baseCurrency, { signed: true })} (
                      {gl.gainLossPct.toFixed(1)}%)
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </Card>

      {/* -------------- 30-YEAR FORECAST -------------- */}
      <ForecastCard
        monthlyNetIncome={monthlyIncome}
        monthlySpending={monthlyExpenses}
        netWorth={netWorth}
        liquidCash={liquidCash}
        baseCurrency={baseCurrency}
      />

      <p className="pb-4 text-center text-xs text-muted">
        Base currency: {baseCurrency} ({CURRENCIES[baseCurrency]?.name}) ·{' '}
        {fx.live ? 'Live FX rates' : 'Offline FX rates'} · updated{' '}
        {new Date(fx.fetchedAt).toLocaleTimeString()}
      </p>

      {/* -------------- Modals -------------- */}
      {accountModal && (
        <AccountForm
          editing={accountModal === 'new' ? undefined : accountModal}
          onClose={() => setAccountModal(null)}
        />
      )}
      {addingCategory && <CategoryForm onClose={() => setAddingCategory(false)} />}
    </div>
  );
}

function ZeroBasedBanner({
  available,
  balanced,
  currency,
}: {
  available: number;
  balanced: boolean;
  currency: string;
}) {
  const tone = balanced
    ? 'border-primary/50 bg-primary/10'
    : available > 0
      ? 'border-warning/50 bg-warning/10'
      : 'border-negative/50 bg-negative/10';
  const msg = balanced
    ? 'Perfectly balanced — every unit has a job. ✨'
    : available > 0
      ? 'Still to assign — give these funds a job.'
      : "You've over-assigned — pull back somewhere.";
  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${tone}`}>
      <div>
        <div className="text-xs font-medium uppercase tracking-wide text-muted">Available to Assign</div>
        <div className={`font-mono text-2xl font-bold ${balanced ? 'text-primary' : available > 0 ? 'text-warning' : 'text-negative'}`}>
          {formatMoney(available, currency)}
        </div>
      </div>
      <p className="max-w-xs text-sm text-muted">{msg}</p>
    </div>
  );
}

function ForecastCard({
  monthlyNetIncome,
  monthlySpending,
  netWorth,
  liquidCash,
  baseCurrency,
}: {
  monthlyNetIncome: number;
  monthlySpending: number;
  netWorth: number;
  liquidCash: number;
  baseCurrency: string;
}) {
  const [years, setYears] = useState(30);
  const [inflation, setInflation] = useState(2.5);
  const [yield_, setYield] = useState(7);

  const series = useMemo(
    () =>
      projectWealth({
        years,
        monthlyNetIncome: monthlyNetIncome || 5200,
        monthlySpending: monthlySpending || 3200,
        annualInflationPct: inflation,
        annualInvestmentYieldPct: yield_,
        startingNetWorth: netWorth,
        startingLiquidCash: liquidCash,
      }),
    [years, inflation, yield_, monthlyNetIncome, monthlySpending, netWorth, liquidCash],
  );

  const final = series[series.length - 1];
  const target = retirementTarget((monthlySpending || 3200) * 12);
  const readiness = target > 0 ? Math.min(100, (final.netWorth / target) * 100) : 0;

  return (
    <Card>
      <SectionTitle
        icon={TrendingUp}
        title="30-Year Wealth Forecast"
        subtitle="Projected net worth, cash runway & retirement readiness"
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Field label={`Horizon — ${years} years`}>
          <input type="range" className="range" min={5} max={30} value={years}
            onChange={(e) => setYears(+e.target.value)} />
        </Field>
        <Field label={`Inflation — ${inflation}%`}>
          <input type="range" className="range" min={0} max={8} step={0.1} value={inflation}
            onChange={(e) => setInflation(+e.target.value)} />
        </Field>
        <Field label={`Investment Yield — ${yield_}%`}>
          <input type="range" className="range" min={0} max={12} step={0.1} value={yield_}
            onChange={(e) => setYield(+e.target.value)} />
        </Field>
      </div>

      <div className="mb-4 grid grid-cols-3 gap-3 text-center">
        <div className="rounded-xl border bg-surface-2 p-3">
          <div className="chip mx-auto">Net Worth @ {final.label}</div>
          <div className="mt-1 font-mono text-lg font-bold text-primary">
            {formatMoney(final.netWorth, baseCurrency, { compact: true })}
          </div>
        </div>
        <div className="rounded-xl border bg-surface-2 p-3">
          <div className="chip mx-auto">Cash Runway</div>
          <div className="mt-1 font-mono text-lg font-bold text-accent">
            {final.runwayMonths.toFixed(0)} mo
          </div>
        </div>
        <div className="rounded-xl border bg-surface-2 p-3">
          <div className="chip mx-auto">Retirement Ready</div>
          <div className="mt-1 font-mono text-lg font-bold text-positive">{readiness.toFixed(0)}%</div>
        </div>
      </div>

      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={series} margin={{ top: 5, right: 5, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="nw" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgb(var(--c-primary))" stopOpacity={0.4} />
                <stop offset="100%" stopColor="rgb(var(--c-primary))" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="lc" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgb(var(--c-accent))" stopOpacity={0.3} />
                <stop offset="100%" stopColor="rgb(var(--c-accent))" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--c-border))" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: 'rgb(var(--c-muted))', fontSize: 11 }}
              interval="preserveStartEnd" minTickGap={40} />
            <YAxis tick={{ fill: 'rgb(var(--c-muted))', fontSize: 11 }} width={54}
              tickFormatter={(v) => formatMoney(v, baseCurrency, { compact: true })} />
            <Tooltip formatter={(v: number) => formatMoney(v, baseCurrency)} contentStyle={chartTooltipStyle} />
            <Area type="monotone" dataKey="netWorth" name="Net Worth"
              stroke="rgb(var(--c-primary))" fill="url(#nw)" strokeWidth={2} />
            <Area type="monotone" dataKey="liquidCash" name="Liquid Cash"
              stroke="rgb(var(--c-accent))" fill="url(#lc)" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3">
        <div className="mb-1 flex justify-between text-xs text-muted">
          <span>Progress to 4% retirement number</span>
          <span>{formatMoney(target, baseCurrency, { compact: true })}</span>
        </div>
        <Progress value={readiness} max={100} tone="positive" label="Retirement readiness" />
      </div>
    </Card>
  );
}
