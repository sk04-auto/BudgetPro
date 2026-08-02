/**
 * ------------------------------------------------------------------
 * SinkingFunds — goal-based savings with a High-Yield Savings Account
 * (HYSA) predictor: given an APY, it projects the passive monthly (and
 * annual) interest earned on the current balance. Includes add/edit and
 * animated progress rings + micro-bars.
 * ------------------------------------------------------------------
 */
import { useMemo, useState } from 'react';
import { Plus, Sparkles, Target } from 'lucide-react';
import { useBudget } from '@/context/BudgetContext';
import { formatMoney } from '@/lib/currency';
import { Card, Progress, ProgressRing, SectionTitle } from '@/components/ui';
import { SinkingFundForm } from '@/components/forms';
import type { SinkingFund } from '@/types/finance';

export function SinkingFunds() {
  const { sinkingFunds, toBase, baseCurrency, readOnly, openLicenseGate } = useBudget();
  const [modal, setModal] = useState<SinkingFund | 'new' | null>(null);
  const editGuard = (fn: () => void) => () => (readOnly ? openLicenseGate() : fn());

  // Aggregate predicted passive interest across all funds with an APY.
  const { monthlyInterest, annualInterest } = useMemo(() => {
    let monthly = 0;
    for (const f of sinkingFunds) {
      if (!f.apyPct) continue;
      monthly += toBase(f.saved, f.currency) * (f.apyPct / 100 / 12);
    }
    return { monthlyInterest: monthly, annualInterest: monthly * 12 };
  }, [sinkingFunds, toBase]);

  return (
    <Card>
      <SectionTitle
        icon={Target}
        title="Sinking Funds"
        subtitle="Goal-based savings + HYSA yield"
        action={
          <button className="btn-ghost" onClick={editGuard(() => setModal('new'))} aria-label="Add fund">
            <Plus size={15} />
          </button>
        }
      />

      {/* HYSA passive-income summary */}
      {monthlyInterest > 0 && (
        <div className="mb-4 flex items-center gap-3 rounded-xl border border-accent/30 bg-accent/10 p-3">
          <Sparkles size={18} className="shrink-0 text-accent" />
          <p className="text-sm">
            Predicted passive interest:{' '}
            <strong className="tnum text-accent">{formatMoney(monthlyInterest, baseCurrency)}</strong>
            /mo ·{' '}
            <strong className="tnum text-accent">{formatMoney(annualInterest, baseCurrency)}</strong>
            /yr at current balances.
          </p>
        </div>
      )}

      {sinkingFunds.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">No funds yet — add one to start saving.</p>
      ) : (
        <div className="space-y-3">
          {sinkingFunds.map((f) => {
            const pct = f.target > 0 ? (f.saved / f.target) * 100 : 0;
            const monthsLeft = f.targetDate
              ? Math.max(1, Math.ceil((new Date(f.targetDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24 * 30)))
              : 12;
            const required = Math.max(0, (f.target - f.saved) / monthsLeft);
            const interest = f.apyPct ? f.saved * (f.apyPct / 100 / 12) : 0;
            return (
              <button
                key={f.id}
                className="interactive flex w-full items-center gap-3 rounded-xl glass-2 p-3 text-left"
                onClick={editGuard(() => setModal(f))}
              >
                <ProgressRing value={f.saved} max={f.target || 1} tone="accent" size={46} stroke={5}>
                  {pct.toFixed(0)}%
                </ProgressRing>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{f.name}</span>
                    {f.apyPct ? <span className="chip !text-accent">{f.apyPct}% APY</span> : null}
                  </div>
                  <Progress value={f.saved} max={f.target || 1} tone="accent" label={f.name} />
                  <div className="mt-1 flex flex-wrap justify-between gap-x-3 text-xs text-muted">
                    <span className="tnum">
                      {formatMoney(f.saved, f.currency)} / {formatMoney(f.target, f.currency)}
                    </span>
                    {interest > 0 ? (
                      <span className="tnum text-accent">
                        +{formatMoney(interest, f.currency)}/mo interest
                      </span>
                    ) : (
                      <span className="tnum">{formatMoney(required, f.currency)}/mo needed</span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {modal && (
        <SinkingFundForm editing={modal === 'new' ? undefined : modal} onClose={() => setModal(null)} />
      )}
    </Card>
  );
}
