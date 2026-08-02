/**
 * ------------------------------------------------------------------
 * Ledger — the transaction register. Add, edit, delete and search all
 * transactions. This is the primary data-entry surface for day-to-day
 * money movement; every write persists to localStorage.
 * ------------------------------------------------------------------
 */
import { useMemo, useState } from 'react';
import { ArrowLeftRight, Plus, Search, Wallet } from 'lucide-react';
import { useBudget } from '@/context/BudgetContext';
import { formatMoney } from '@/lib/currency';
import { Card, SectionTitle } from '@/components/ui';
import { TransactionForm } from '@/components/forms';
import type { Transaction, TransactionType } from '@/types/finance';

const TYPE_BADGE: Record<TransactionType, string> = {
  income: 'text-positive',
  expense: 'text-negative',
  transfer: 'text-accent',
  cc_payment: 'text-warning',
};

export function Ledger() {
  const { transactions, accounts, accountById, categoryById, month, readOnly, openLicenseGate } =
    useBudget();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const editGuard = (fn: () => void) => () => (readOnly ? openLicenseGate() : fn());
  const [query, setQuery] = useState('');
  const [onlyMonth, setOnlyMonth] = useState(false);

  const rows = useMemo(() => {
    return transactions
      .filter((t) => (onlyMonth ? t.date.startsWith(month) : true))
      .filter((t) =>
        query.trim()
          ? (t.payee + ' ' + (categoryById(t.categoryId)?.name ?? ''))
              .toLowerCase()
              .includes(query.toLowerCase())
          : true,
      )
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [transactions, onlyMonth, month, query, categoryById]);

  const noAccounts = accounts.length === 0;

  return (
    <Card>
      <SectionTitle
        icon={ArrowLeftRight}
        title="Transaction Ledger"
        subtitle={`${rows.length} transaction${rows.length === 1 ? '' : 's'}${
          onlyMonth ? ' this month' : ''
        }`}
        action={
          <button className="btn-primary" onClick={editGuard(() => setAdding(true))} disabled={noAccounts}>
            <Plus size={16} /> Add transaction
          </button>
        }
      />

      {noAccounts ? (
        <EmptyHint />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input
                className="input pl-9"
                placeholder="Search payee or category…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-muted">
              <input
                type="checkbox"
                checked={onlyMonth}
                onChange={(e) => setOnlyMonth(e.target.checked)}
                className="h-4 w-4"
                style={{ accentColor: 'rgb(var(--c-primary))' }}
              />
              This month only
            </label>
          </div>

          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-sm">
              <thead className="bg-surface-2 text-left text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Payee</th>
                  <th className="px-3 py-2">Category</th>
                  <th className="px-3 py-2">Account</th>
                  <th className="px-3 py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => {
                  const acct = accountById(t.accountId);
                  const cat = categoryById(t.categoryId);
                  const counter = accountById(t.counterAccountId);
                  return (
                    <tr
                      key={t.id}
                      className="cursor-pointer border-t transition hover:bg-surface-2"
                      onClick={editGuard(() => setEditing(t))}
                    >
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-xs text-muted">
                        {t.date}
                      </td>
                      <td className="px-3 py-2">
                        {t.payee}
                        {counter && (
                          <span className="ml-1 text-xs text-muted">→ {counter.name}</span>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {cat ? (
                          <span className="chip">{cat.name}</span>
                        ) : (
                          <span className={`text-xs ${TYPE_BADGE[t.type]}`}>
                            {t.type === 'cc_payment' ? 'CC payment' : t.type}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-muted">{acct?.name ?? '—'}</td>
                      <td
                        className={`whitespace-nowrap px-3 py-2 text-right font-mono ${
                          t.amount < 0 ? 'text-negative' : 'text-positive'
                        }`}
                      >
                        {formatMoney(t.amount, t.currency, { signed: true })}
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-3 py-10 text-center text-muted">
                      No transactions match. Add one to get started.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {adding && <TransactionForm onClose={() => setAdding(false)} />}
      {editing && <TransactionForm editing={editing} onClose={() => setEditing(null)} />}
    </Card>
  );
}

function EmptyHint() {
  return (
    <div className="grid place-items-center gap-2 py-12 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/15 text-primary">
        <Wallet size={22} />
      </span>
      <p className="font-medium">No accounts yet</p>
      <p className="max-w-sm text-sm text-muted">
        Add an account first (Dashboard → Accounts → Add account), then you can record transactions
        against it here.
      </p>
    </div>
  );
}
