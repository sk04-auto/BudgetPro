/**
 * ------------------------------------------------------------------
 * TaxAdvantaged — US pre-tax & tax-free bucket trackers:
 *   • 401(k) employer-match progress (don't leave free money behind)
 *   • HSA / FSA wallet with an FSA "use-it-or-lose-it" deadline warning
 *   • IRA contribution gauge capped at the annual ($7k / $8k catch-up)
 * ------------------------------------------------------------------
 */
import { useState } from 'react';
import { AlertTriangle, HeartPulse, Landmark, PiggyBank } from 'lucide-react';
import { US_LIMITS } from '@/lib/usStates';
import { formatMoney } from '@/lib/currency';
import { Card, Field, Progress, ProgressRing, SectionTitle } from '@/components/ui';

export function TaxAdvantaged({ annualGross }: { annualGross: number }) {
  // 401(k)
  const [contribPct, setContribPct] = useState(6);
  const [matchRate, setMatchRate] = useState(100); // % of each dollar
  const [matchLimit, setMatchLimit] = useState(6); // up to % of salary

  // HSA / FSA
  const [hsa, setHsa] = useState(3200);
  const [fsa, setFsa] = useState(1500);
  const [fsaDeadline, setFsaDeadline] = useState(`${new Date().getFullYear()}-12-31`);

  // IRA
  const [iraContributed, setIra] = useState(3000);
  const [age50Plus, setAge50Plus] = useState(false);

  /* --- 401(k) match math --- */
  const employeeContrib = annualGross * (contribPct / 100);
  const matchedPct = Math.min(contribPct, matchLimit);
  const employerMatch = annualGross * (matchedPct / 100) * (matchRate / 100);
  const maxEmployerMatch = annualGross * (matchLimit / 100) * (matchRate / 100);
  const matchProgress = matchLimit > 0 ? Math.min(100, (contribPct / matchLimit) * 100) : 100;
  const leftOnTable = Math.max(0, maxEmployerMatch - employerMatch);

  /* --- IRA gauge --- */
  const iraLimit = age50Plus ? US_LIMITS.iraCatchUp : US_LIMITS.ira;
  const iraPct = Math.min(100, (iraContributed / iraLimit) * 100);

  /* --- FSA deadline --- */
  const daysToDeadline = Math.ceil(
    (new Date(fsaDeadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24),
  );
  const fsaWarn = fsa > 0 && daysToDeadline <= 90 && daysToDeadline >= 0;

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {/* -------- 401(k) match -------- */}
      <Card>
        <SectionTitle icon={PiggyBank} title="401(k) Match" subtitle="Capture the full employer match" />
        <div className="flex items-center gap-4">
          <ProgressRing value={matchProgress} max={100} tone={matchProgress >= 100 ? 'positive' : 'warning'} size={72} stroke={7}>
            {matchProgress.toFixed(0)}%
          </ProgressRing>
          <div className="text-sm">
            <div className="tnum text-lg font-semibold text-primary">
              {formatMoney(employerMatch, 'USD')}
            </div>
            <div className="text-muted">employer match / yr</div>
            {leftOnTable > 0.5 ? (
              <div className="mt-1 text-warning">
                +{formatMoney(leftOnTable, 'USD')} still available
              </div>
            ) : (
              <div className="mt-1 text-positive">Full match captured ✓</div>
            )}
          </div>
        </div>
        <div className="mt-4 space-y-3">
          <Field label={`Your contribution — ${contribPct}%`}>
            <input type="range" className="range" min={0} max={20} value={contribPct}
              onChange={(e) => setContribPct(+e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={`Match rate — ${matchRate}%`}>
              <input type="range" className="range" min={0} max={100} step={25} value={matchRate}
                onChange={(e) => setMatchRate(+e.target.value)} />
            </Field>
            <Field label={`Up to — ${matchLimit}%`}>
              <input type="range" className="range" min={0} max={12} value={matchLimit}
                onChange={(e) => setMatchLimit(+e.target.value)} />
            </Field>
          </div>
          <p className="text-xs text-muted tnum">
            You contribute {formatMoney(employeeContrib, 'USD')}/yr ({contribPct}% of gross).
          </p>
        </div>
      </Card>

      {/* -------- HSA / FSA wallet -------- */}
      <Card>
        <SectionTitle icon={HeartPulse} title="HSA / FSA Wallet" subtitle="Pre-tax health savings" />
        {fsaWarn && (
          <div className="mb-3 flex items-center gap-2 rounded-xl border border-negative/40 bg-negative/10 p-2.5 text-xs">
            <AlertTriangle size={15} className="shrink-0 text-negative" />
            <span>
              <strong>Use it or lose it:</strong> {daysToDeadline} days to spend your{' '}
              {formatMoney(fsa, 'USD')} FSA balance.
            </span>
          </div>
        )}
        <div className="space-y-3">
          <div>
            <div className="mb-1 flex justify-between text-sm">
              <span>HSA</span>
              <span className="tnum text-muted">
                {formatMoney(hsa, 'USD')} / {formatMoney(US_LIMITS.hsaFamily, 'USD')}
              </span>
            </div>
            <Progress value={hsa} max={US_LIMITS.hsaFamily} tone="primary" label="HSA" />
            <Field label={`HSA contribution — ${formatMoney(hsa, 'USD')}`}>
              <input type="range" className="range" min={0} max={US_LIMITS.hsaFamily} step={50} value={hsa}
                onChange={(e) => setHsa(+e.target.value)} />
            </Field>
          </div>
          <div>
            <div className="mb-1 flex justify-between text-sm">
              <span>FSA</span>
              <span className="tnum text-muted">
                {formatMoney(fsa, 'USD')} / {formatMoney(US_LIMITS.fsa, 'USD')}
              </span>
            </div>
            <Progress value={fsa} max={US_LIMITS.fsa} tone="accent" label="FSA" />
            <div className="mt-2 grid grid-cols-2 gap-3">
              <Field label="FSA amount">
                <input className="input" type="number" value={fsa} onChange={(e) => setFsa(+e.target.value)} />
              </Field>
              <Field label="FSA deadline">
                <input className="input" type="date" value={fsaDeadline}
                  onChange={(e) => setFsaDeadline(e.target.value)} />
              </Field>
            </div>
          </div>
          <p className="text-[11px] text-muted">💡 Save receipts — HSA funds roll over and invest tax-free.</p>
        </div>
      </Card>

      {/* -------- IRA gauge -------- */}
      <Card>
        <SectionTitle icon={Landmark} title="IRA Contributions" subtitle="Toward the annual limit" />
        <div className="grid place-items-center py-2">
          <ProgressRing value={iraPct} max={100} tone={iraPct >= 100 ? 'positive' : 'indigo'} size={128} stroke={11}>
            <span className="text-sm">{iraPct.toFixed(0)}%</span>
          </ProgressRing>
        </div>
        <div className="text-center text-sm">
          <span className="tnum font-semibold text-indigo">{formatMoney(iraContributed, 'USD')}</span>
          <span className="text-muted"> / {formatMoney(iraLimit, 'USD')} limit</span>
        </div>
        <div className="mt-4 space-y-3">
          <Field label={`Contributed — ${formatMoney(iraContributed, 'USD')}`}>
            <input type="range" className="range" min={0} max={iraLimit} step={100} value={Math.min(iraContributed, iraLimit)}
              onChange={(e) => setIra(+e.target.value)} />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={age50Plus} onChange={(e) => setAge50Plus(e.target.checked)}
              className="h-4 w-4" style={{ accentColor: 'rgb(var(--c-primary))' }} />
            Age 50+ (unlock {formatMoney(US_LIMITS.iraCatchUp, 'USD')} catch-up limit)
          </label>
          {iraPct >= 100 && <p className="text-xs text-positive">Maxed out for the year ✓</p>}
        </div>
      </Card>
    </div>
  );
}
