/**
 * ------------------------------------------------------------------
 * DebtEngine — interactive Snowball vs. Avalanche payoff simulator.
 * Edit balances/APR/minimums + an extra monthly payment, then compare
 * both strategies side by side with a Recharts payoff timeline.
 * ------------------------------------------------------------------
 */
import { useMemo, useState } from 'react';
import { Flame, Mountain, Plus, Trash2, TrendingDown, Trophy } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useBudget } from '@/context/BudgetContext';
import { compareStrategies } from '@/lib/debt';
import { formatMoney } from '@/lib/currency';
import { Card, Field, Progress, SectionTitle, chartTooltipStyle } from '@/components/ui';
import { DebtForm } from '@/components/forms';
import type { DebtItem } from '@/types/finance';

export function DebtEngine() {
  const { debts, setDebts, deleteDebt, baseCurrency, readOnly, openLicenseGate } = useBudget();
  const [extra, setExtra] = useState(300);
  const [adding, setAdding] = useState(false);
  const editGuard = (fn: () => void) => () => (readOnly ? openLicenseGate() : fn());

  const { snowball, avalanche, interestSavedByAvalanche, monthsSavedByAvalanche } =
    useMemo(() => compareStrategies(debts, extra), [debts, extra]);

  // Merge both schedules into one series for the overlay chart.
  const chartData = useMemo(() => {
    const len = Math.max(snowball.schedule.length, avalanche.schedule.length);
    return Array.from({ length: len }, (_, i) => ({
      label: snowball.schedule[i]?.label ?? avalanche.schedule[i]?.label ?? '',
      snowball: snowball.schedule[i]?.totalBalance ?? 0,
      avalanche: avalanche.schedule[i]?.totalBalance ?? 0,
    }));
  }, [snowball, avalanche]);

  const totalBalance = debts.reduce((s, d) => s + d.balance, 0);
  const avalancheWins = interestSavedByAvalanche >= 0;

  function updateDebt(id: string, patch: Partial<DebtItem>) {
    setDebts(debts.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  }

  return (
    <Card>
      <SectionTitle
        icon={TrendingDown}
        title="Debt Payoff Engine"
        subtitle="Snowball vs. Avalanche — find your fastest route to debt-free"
        action={
          <button className="btn-primary" onClick={editGuard(() => setAdding(true))}>
            <Plus size={16} /> Add debt
          </button>
        }
      />

      {/* Extra payment control */}
      <div className="mb-5 rounded-2xl border bg-surface-2 p-4">
        <Field label={`Extra Monthly Payment — ${formatMoney(extra, baseCurrency)}`}>
          <input
            type="range"
            className="range"
            min={0}
            max={2000}
            step={25}
            value={extra}
            onChange={(e) => setExtra(+e.target.value)}
            aria-label="Extra monthly payment"
          />
        </Field>
      </div>

      {/* Strategy comparison cards */}
      <div className="grid gap-4 sm:grid-cols-2">
        <StrategyCard
          icon={Flame}
          name="Snowball"
          tagline="Lowest balance first · fastest wins"
          months={snowball.monthsToFreedom}
          date={snowball.debtFreeDate}
          interest={snowball.totalInterestPaid}
          currency={baseCurrency}
          highlight={!avalancheWins}
        />
        <StrategyCard
          icon={Mountain}
          name="Avalanche"
          tagline="Highest APR first · least interest"
          months={avalanche.monthsToFreedom}
          date={avalanche.debtFreeDate}
          interest={avalanche.totalInterestPaid}
          currency={baseCurrency}
          highlight={avalancheWins}
        />
      </div>

      {/* Winner banner */}
      <div className="mt-4 flex items-center gap-3 rounded-xl border border-primary/40 bg-primary/10 p-3 text-sm">
        <Trophy size={18} className="shrink-0 text-primary" />
        <p>
          <strong>Avalanche</strong> saves{' '}
          <strong className="text-primary">
            {formatMoney(Math.abs(interestSavedByAvalanche), baseCurrency)}
          </strong>{' '}
          in interest
          {monthsSavedByAvalanche !== 0 && (
            <>
              {' '}
              and{' '}
              <strong className="text-primary">{Math.abs(monthsSavedByAvalanche)} months</strong>
            </>
          )}{' '}
          versus Snowball — but Snowball's quick wins keep motivation high.
        </p>
      </div>

      {/* Payoff timeline chart */}
      <div className="mt-6 h-64">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 5, right: 5, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="snow" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgb(var(--c-negative))" stopOpacity={0.35} />
                <stop offset="100%" stopColor="rgb(var(--c-negative))" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="aval" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgb(var(--c-primary))" stopOpacity={0.35} />
                <stop offset="100%" stopColor="rgb(var(--c-primary))" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--c-border))" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: 'rgb(var(--c-muted))', fontSize: 11 }}
              interval="preserveStartEnd"
              minTickGap={40}
            />
            <YAxis
              tick={{ fill: 'rgb(var(--c-muted))', fontSize: 11 }}
              tickFormatter={(v) => formatMoney(v, baseCurrency, { compact: true })}
              width={54}
            />
            <Tooltip formatter={(v: number) => formatMoney(v, baseCurrency)} contentStyle={chartTooltipStyle} />
            <Legend />
            <Area
              type="monotone"
              dataKey="snowball"
              name="Snowball"
              stroke="rgb(var(--c-negative))"
              fill="url(#snow)"
              strokeWidth={2}
            />
            <Area
              type="monotone"
              dataKey="avalanche"
              name="Avalanche"
              stroke="rgb(var(--c-primary))"
              fill="url(#aval)"
              strokeWidth={2}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Editable debt list */}
      <div className="mt-6 space-y-3">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">Your Debts</h3>
        {debts.map((d) => (
          <div key={d.id} className="rounded-xl border bg-surface-2 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="font-medium">{d.name}</span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm text-negative">
                  {formatMoney(d.balance, d.currency)}
                </span>
                <button
                  className="btn-ghost p-1.5 !text-negative"
                  onClick={() => deleteDebt(d.id)}
                  aria-label={`Delete ${d.name}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
            <Progress value={d.balance} max={totalBalance} tone="negative" label={`${d.name} balance`} />
            <div className="mt-3 grid grid-cols-3 gap-2">
              <Field label="Balance">
                <input
                  type="number"
                  className="input disabled:opacity-60"
                  value={d.balance}
                  disabled={readOnly}
                  onChange={(e) => updateDebt(d.id, { balance: +e.target.value })}
                />
              </Field>
              <Field label="APR %">
                <input
                  type="number"
                  step="0.1"
                  className="input disabled:opacity-60"
                  value={d.aprPct}
                  disabled={readOnly}
                  onChange={(e) => updateDebt(d.id, { aprPct: +e.target.value })}
                />
              </Field>
              <Field label="Min Pay">
                <input
                  type="number"
                  className="input disabled:opacity-60"
                  value={d.minPayment}
                  disabled={readOnly}
                  onChange={(e) => updateDebt(d.id, { minPayment: +e.target.value })}
                />
              </Field>
            </div>
          </div>
        ))}
        {debts.length === 0 && (
          <p className="py-6 text-center text-sm text-muted">
            No debts tracked. Add one to compare payoff strategies.
          </p>
        )}
      </div>

      {adding && <DebtForm onClose={() => setAdding(false)} />}
    </Card>
  );
}

function StrategyCard({
  icon: Icon,
  name,
  tagline,
  months,
  date,
  interest,
  currency,
  highlight,
}: {
  icon: typeof Flame;
  name: string;
  tagline: string;
  months: number;
  date: string;
  interest: number;
  currency: string;
  highlight: boolean;
}) {
  const years = Math.floor(months / 12);
  const rem = months % 12;
  return (
    <div
      className={`interactive rounded-2xl border p-4 ${
        highlight ? 'border-primary/50 bg-primary/10 shadow-glow' : 'glass-2'
      }`}
    >
      <div className="flex items-center gap-2">
        <Icon size={18} className="text-primary" />
        <span className="font-semibold">{name}</span>
        {highlight && <span className="chip ml-auto !text-primary">Best</span>}
      </div>
      <p className="mt-1 text-xs text-muted">{tagline}</p>
      <div className="mt-3 font-mono text-2xl font-bold">
        {years > 0 ? `${years}y ` : ''}
        {rem}m
      </div>
      <div className="text-sm text-muted">Debt-free by {date}</div>
      <div className="mt-2 text-sm">
        Interest paid:{' '}
        <span className="font-mono text-negative">{formatMoney(interest, currency)}</span>
      </div>
    </div>
  );
}
