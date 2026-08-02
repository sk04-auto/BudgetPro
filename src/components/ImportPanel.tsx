/**
 * ------------------------------------------------------------------
 * ImportPanel — CSV / OFX / QFX smart import with auto-categorisation.
 * Demonstrates the regex "ML-style" categoriser and the pay-in-full /
 * transfer awareness. Also shows the Open-Banking integration stubs.
 * ------------------------------------------------------------------
 */
import { useRef, useState } from 'react';
import { Building2, FileUp, Landmark, Sparkles } from 'lucide-react';
import { smartImport, type ImportedRow } from '@/lib/import';
import { useBudget } from '@/context/BudgetContext';
import { formatMoney } from '@/lib/currency';
import { Card, SectionTitle } from '@/components/ui';
import type { CurrencyCode, Transaction } from '@/types/finance';

const SAMPLE_CSV = `Date,Description,Amount
2026-01-18,Tesco Superstore,-58.20
2026-01-19,Netflix Subscription,-15.99
2026-01-20,Acme Corp Payroll,5200.00
2026-01-21,Shell Fuel,-61.40
2026-01-22,Starbucks,-6.75
2026-01-23,Vanguard ETF,-500.00`;

export function ImportPanel() {
  const { addTransactions, accounts, baseCurrency, readOnly, openLicenseGate } = useBudget();
  const [rows, setRows] = useState<ImportedRow[]>([]);
  const [currency, setCurrency] = useState<CurrencyCode>(baseCurrency);
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [imported, setImported] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function handleFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      setRows(smartImport(file.name, text, currency));
      setImported(false);
    };
    reader.readAsText(file);
  }

  function loadSample() {
    setRows(smartImport('sample.csv', SAMPLE_CSV, currency));
    setImported(false);
  }

  function commit() {
    const txs: Transaction[] = rows.map((r, i) => ({
      id: `imp-${Date.now()}-${i}`,
      accountId,
      categoryId: undefined,
      type: r.amount >= 0 ? 'income' : 'expense',
      amount: r.amount,
      currency: r.currency,
      date: r.date,
      payee: r.payee,
      autoCategorized: r.confidence > 0.5,
    }));
    addTransactions(txs);
    setImported(true);
  }

  return (
    <div className="space-y-6">
      <Card>
        <SectionTitle
          icon={FileUp}
          title="Smart Import Engine"
          subtitle="CSV / OFX / QFX with regex auto-categorisation"
        />

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted">
              Account
            </span>
            <select className="input" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.currency})
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted">
              File Currency
            </span>
            <input
              className="input"
              value={currency}
              onChange={(e) => setCurrency(e.target.value.toUpperCase() as CurrencyCode)}
            />
          </label>
          <div className="flex items-end gap-2">
            <button className="btn-ghost flex-1" onClick={() => fileRef.current?.click()}>
              <FileUp size={16} /> Choose file
            </button>
            <button className="btn-ghost" onClick={loadSample}>
              <Sparkles size={16} /> Sample
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.ofx,.qfx,.txt"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
            />
          </div>
        </div>

        {rows.length > 0 && (
          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm text-muted">
                {rows.length} rows parsed ·{' '}
                {rows.filter((r) => r.confidence > 0.5).length} auto-categorised
              </span>
              <button
                className="btn-primary"
                onClick={readOnly ? openLicenseGate : commit}
                disabled={imported}
              >
                {imported ? 'Imported ✓' : readOnly ? `Activate to import` : `Import ${rows.length} transactions`}
              </button>
            </div>
            <div className="overflow-x-auto rounded-xl border">
              <table className="w-full text-sm">
                <thead className="bg-surface-2 text-left text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-3 py-2">Date</th>
                    <th className="px-3 py-2">Payee</th>
                    <th className="px-3 py-2">Category</th>
                    <th className="px-3 py-2 text-right">Amount</th>
                    <th className="px-3 py-2 text-right">Confidence</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i} className="border-t">
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-xs text-muted">
                        {r.date}
                      </td>
                      <td className="px-3 py-2">{r.payee}</td>
                      <td className="px-3 py-2">
                        <span className="chip">{r.suggestedCategory}</span>
                      </td>
                      <td
                        className={`px-3 py-2 text-right font-mono ${
                          r.amount < 0 ? 'text-negative' : 'text-positive'
                        }`}
                      >
                        {formatMoney(r.amount, r.currency, { signed: true })}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <span
                          className={
                            r.confidence > 0.7
                              ? 'text-positive'
                              : r.confidence > 0.4
                                ? 'text-warning'
                                : 'text-muted'
                          }
                        >
                          {(r.confidence * 100).toFixed(0)}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Card>

      {/* Open Banking integration stubs */}
      <Card>
        <SectionTitle
          icon={Landmark}
          title="Open Banking & Data Sync"
          subtitle="Dual-integration architecture (configuration stubs)"
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border bg-surface-2 p-4">
            <div className="flex items-center gap-2 font-medium">
              <Building2 size={16} className="text-primary" /> Plaid — North America
            </div>
            <p className="mt-1 text-sm text-muted">
              Link US & Canadian institutions. Configure server-side keys in a Supabase Edge Function
              (never in the client bundle).
            </p>
            <button className="btn-ghost mt-3 w-full" disabled>
              Connect Plaid (setup required)
            </button>
          </div>
          <div className="rounded-xl border bg-surface-2 p-4">
            <div className="flex items-center gap-2 font-medium">
              <Building2 size={16} className="text-accent" /> PSD2 — EU & UK
            </div>
            <p className="mt-1 text-sm text-muted">
              Salt Edge / Nordigen / Tink for European Open Banking. OAuth consent flows run through
              your backend for PSD2 compliance.
            </p>
            <button className="btn-ghost mt-3 w-full" disabled>
              Connect PSD2 (setup required)
            </button>
          </div>
        </div>
      </Card>
    </div>
  );
}
