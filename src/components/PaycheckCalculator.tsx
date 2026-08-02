/**
 * ------------------------------------------------------------------
 * PaycheckCalculator — interactive dual-region gross-to-net estimator.
 * US (W-2/1099) and UK/EU (PAYE) with live-updating slider inputs and
 * a Recharts breakdown of where every unit of gross pay goes.
 * ------------------------------------------------------------------
 */
import { useMemo, useState } from 'react';
import { Calculator, Globe2 } from 'lucide-react';
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import type {
  EuCountry,
  PayFrequency,
  TaxProfile,
  UsFilingStatus,
} from '@/types/finance';
import { estimatePaycheck, PERIODS_PER_YEAR } from '@/lib/tax';
import { formatMoney } from '@/lib/currency';
import { US_STATES, stateInfo } from '@/lib/usStates';
import { Card, Field, SectionTitle, chartTooltipStyle } from '@/components/ui';
import { TaxAdvantaged } from '@/components/TaxAdvantaged';

type RegionTab = 'US' | 'UK' | 'EU';

const DEDUCTION_COLORS: Record<string, string> = {
  tax: 'rgb(var(--c-negative))',
  social: 'rgb(var(--c-warning))',
  pension: 'rgb(var(--c-accent))',
  benefit: 'rgb(var(--c-primary))',
};

export function PaycheckCalculator() {
  const [tab, setTab] = useState<RegionTab>('US');

  // Shared inputs
  const [gross, setGross] = useState(92000);
  const [frequency, setFrequency] = useState<PayFrequency>('biweekly');

  // US-specific
  const [filingStatus, setFilingStatus] = useState<UsFilingStatus>('single');
  const [stateCode, setStateCode] = useState('CA');
  const [employmentType, setEmploymentType] = useState<'w2' | '1099'>('w2');
  const [retirement401k, setRetirement401k] = useState(6);
  const [hsaFsa, setHsaFsa] = useState(3200);

  // State income-tax rate is resolved from the selected state (0% for
  // no-income-tax states like TX/FL/WA), no manual slider needed.
  const selectedState = stateInfo(stateCode);
  const stateRate = selectedState.ratePct;

  // UK/EU-specific
  const [country, setCountry] = useState<EuCountry>('FR');
  const [pensionPct, setPensionPct] = useState(5);

  const profile: TaxProfile = useMemo(() => {
    if (tab === 'US') {
      return {
        region: 'US',
        filingStatus,
        state: stateCode,
        stateTaxRatePct: stateRate,
        employmentType,
        annualGross: gross,
        retirement401kPct: retirement401k,
        hsaFsaAnnual: hsaFsa,
        payFrequency: frequency,
      };
    }
    return {
      region: tab,
      country: tab === 'UK' ? 'UK' : country,
      annualGross: gross,
      pensionPct,
      payFrequency: frequency,
    };
  }, [
    tab,
    gross,
    frequency,
    filingStatus,
    stateCode,
    stateRate,
    employmentType,
    retirement401k,
    hsaFsa,
    country,
    pensionPct,
  ]);

  const result = useMemo(() => estimatePaycheck(profile), [profile]);

  const pieData = useMemo(
    () => [
      { name: 'Take-home', value: result.annualNet, color: 'rgb(var(--c-primary))' },
      ...result.deductions.map((d) => ({
        name: d.label,
        value: d.amount,
        color: DEDUCTION_COLORS[d.kind],
      })),
    ],
    [result],
  );

  return (
    <div className="space-y-6">
    <Card>
      <SectionTitle
        icon={Calculator}
        title="Paycheck Estimator"
        subtitle="Gross-to-net across US & European tax regimes"
        action={
          <div className="flex rounded-xl border bg-surface-2 p-1" role="tablist" aria-label="Region">
            {(['US', 'UK', 'EU'] as RegionTab[]).map((r) => (
              <button
                key={r}
                role="tab"
                aria-selected={tab === r}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  tab === r ? 'bg-primary text-primary-fg' : 'text-muted hover:text-text'
                }`}
                onClick={() => setTab(r)}
              >
                {r}
              </button>
            ))}
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* ---------------- Inputs ---------------- */}
        <div className="space-y-4">
          <Field label={`Annual Gross Income (${result.currency})`}>
            <input
              type="range"
              className="range"
              min={10000}
              max={400000}
              step={1000}
              value={gross}
              onChange={(e) => setGross(+e.target.value)}
              aria-label="Annual gross income"
            />
            <div className="mt-1 font-mono text-xl font-semibold text-primary">
              {formatMoney(gross, result.currency)}
            </div>
          </Field>

          <Field label="Pay Frequency">
            <select
              className="input"
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as PayFrequency)}
            >
              {Object.keys(PERIODS_PER_YEAR).map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </Field>

          {tab === 'US' ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Filing Status">
                  <select
                    className="input"
                    value={filingStatus}
                    onChange={(e) => setFilingStatus(e.target.value as UsFilingStatus)}
                  >
                    <option value="single">Single</option>
                    <option value="married_joint">Married (joint)</option>
                    <option value="married_separate">Married (separate)</option>
                    <option value="head_of_household">Head of household</option>
                  </select>
                </Field>
                <Field label="Employment">
                  <select
                    className="input"
                    value={employmentType}
                    onChange={(e) => setEmploymentType(e.target.value as 'w2' | '1099')}
                  >
                    <option value="w2">W-2 Employee</option>
                    <option value="1099">1099 Contractor</option>
                  </select>
                </Field>
              </div>
              <Field
                label="State"
                hint={
                  selectedState.noIncomeTax
                    ? `${selectedState.name} has no state income tax — 0% applied.`
                    : `${selectedState.name}: ~${stateRate}% estimated effective rate.`
                }
              >
                <select
                  className="input"
                  value={stateCode}
                  onChange={(e) => setStateCode(e.target.value)}
                >
                  {US_STATES.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.name} {s.noIncomeTax ? '— No income tax' : `(${s.ratePct}%)`}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={`401(k) Contribution — ${retirement401k}%`}>
                <input
                  type="range"
                  className="range"
                  min={0}
                  max={25}
                  step={1}
                  value={retirement401k}
                  onChange={(e) => setRetirement401k(+e.target.value)}
                />
              </Field>
              <Field label={`HSA / FSA (annual) — ${formatMoney(hsaFsa, 'USD')}`}>
                <input
                  type="range"
                  className="range"
                  min={0}
                  max={8300}
                  step={100}
                  value={hsaFsa}
                  onChange={(e) => setHsaFsa(+e.target.value)}
                />
              </Field>
            </>
          ) : (
            <>
              {tab === 'EU' && (
                <Field label="Country">
                  <select
                    className="input"
                    value={country}
                    onChange={(e) => setCountry(e.target.value as EuCountry)}
                  >
                    <option value="FR">France</option>
                    <option value="DE">Germany</option>
                    <option value="NL">Netherlands</option>
                    <option value="IE">Ireland</option>
                    <option value="ES">Spain</option>
                  </select>
                </Field>
              )}
              <Field
                label={`Pension ${tab === 'UK' ? '(auto-enrolment)' : ''} — ${pensionPct}%`}
                hint={tab === 'UK' ? 'Includes PAYE income tax + National Insurance' : undefined}
              >
                <input
                  type="range"
                  className="range"
                  min={0}
                  max={20}
                  step={1}
                  value={pensionPct}
                  onChange={(e) => setPensionPct(+e.target.value)}
                />
              </Field>
            </>
          )}
        </div>

        {/* ---------------- Results ---------------- */}
        <div className="space-y-4">
          <div className="glass-2 rounded-2xl p-4 text-center">
            <span className="chip mx-auto">Estimated Take-Home</span>
            <div className="mt-2 font-mono text-3xl font-bold text-primary tnum">
              {formatMoney(result.perPeriodNet, result.currency)}
            </div>
            <div className="text-sm text-muted">
              per {result.frequency} · {formatMoney(result.annualNet, result.currency)}/yr net
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 border-t pt-3 text-left">
              <div>
                <div className="text-[11px] uppercase tracking-wide text-muted">Monthly equivalent</div>
                <div className="font-mono font-semibold text-accent tnum">
                  {formatMoney(result.monthlyEquivalentNet, result.currency)}
                </div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wide text-muted">Periods / year</div>
                <div className="font-mono font-semibold tnum">{PERIODS_PER_YEAR[result.frequency]}</div>
              </div>
            </div>
          </div>

          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={45}
                  outerRadius={75}
                  paddingAngle={2}
                  stroke="none"
                >
                  {pieData.map((d, i) => (
                    <Cell key={i} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v: number) => formatMoney(v, result.currency)}
                  contentStyle={chartTooltipStyle}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <ul className="space-y-1.5 text-sm">
            {result.deductions.map((d) => (
              <li key={d.label} className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-muted">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ background: DEDUCTION_COLORS[d.kind] }}
                  />
                  {d.label}
                </span>
                <span className="font-mono">{formatMoney(d.amount, result.currency)}</span>
              </li>
            ))}
            <li className="flex items-center justify-between border-t pt-2 font-medium">
              <span className="flex items-center gap-2">
                <Globe2 size={14} className="text-muted" /> Effective Rate
              </span>
              <span className="font-mono text-negative">
                {result.effectiveTaxRatePct.toFixed(1)}%
              </span>
            </li>
          </ul>
        </div>
      </div>

      <p className="mt-4 text-xs text-muted">
        Estimates only — simplified brackets for budgeting, not tax advice.
      </p>
    </Card>

      {/* US tax-advantaged bucket trackers */}
      {tab === 'US' && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold tracking-tight">US Tax-Advantaged Buckets</h2>
          <TaxAdvantaged annualGross={gross} />
        </div>
      )}
    </div>
  );
}
