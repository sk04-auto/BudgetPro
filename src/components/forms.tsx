/**
 * ------------------------------------------------------------------
 * Data-entry forms (modals) for every record type: Accounts,
 * Transactions, Categories, Sinking Funds and Debts. Each writes
 * through the BudgetContext mutations and persists to localStorage.
 * ------------------------------------------------------------------
 */
import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Modal } from '@/components/Modal';
import { Field } from '@/components/ui';
import { newId, useBudget } from '@/context/BudgetContext';
import { CURRENCIES } from '@/lib/currency';
import type {
  Account,
  AccountKind,
  Category,
  CategoryGroup,
  CurrencyCode,
  DebtItem,
  SinkingFund,
  Transaction,
  TransactionType,
} from '@/types/finance';

const ACCOUNT_KINDS: AccountKind[] = [
  'checking', 'savings', 'cash', 'credit_card', 'loan', 'brokerage', 'retirement', 'mortgage',
];
const CATEGORY_GROUPS: CategoryGroup[] = [
  'income', 'fixed', 'variable', 'sinking', 'investment', 'debt',
];
const CURRENCY_CODES = Object.keys(CURRENCIES);

function CurrencySelect({
  value,
  onChange,
}: {
  value: CurrencyCode;
  onChange: (c: CurrencyCode) => void;
}) {
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value as CurrencyCode)}>
      {CURRENCY_CODES.map((c) => (
        <option key={c} value={c}>
          {c} — {CURRENCIES[c].name}
        </option>
      ))}
    </select>
  );
}

/* ============================ Accounts ============================ */

export function AccountForm({
  editing,
  onClose,
}: {
  editing?: Account;
  onClose: () => void;
}) {
  const { addAccount, updateAccount, deleteAccount, baseCurrency } = useBudget();
  const [name, setName] = useState(editing?.name ?? '');
  const [kind, setKind] = useState<AccountKind>(editing?.kind ?? 'checking');
  const [currency, setCurrency] = useState<CurrencyCode>(editing?.currency ?? baseCurrency);
  const [balance, setBalance] = useState(String(editing?.balance ?? 0));
  const [institution, setInstitution] = useState(editing?.institution ?? '');

  function save() {
    if (!name.trim()) return;
    const account: Account = {
      id: editing?.id ?? newId('acc'),
      name: name.trim(),
      kind,
      currency,
      balance: parseFloat(balance) || 0,
      institution: institution.trim() || undefined,
      wrapper: editing?.wrapper,
      costBasis: editing?.costBasis,
      color: editing?.color,
    };
    editing ? updateAccount(account) : addAccount(account);
    onClose();
  }

  return (
    <Modal
      title={editing ? 'Edit Account' : 'Add Account'}
      subtitle="Balances are stored in the account's native currency."
      onClose={onClose}
      footer={
        <>
          {editing && (
            <button
              className="btn-ghost mr-auto !text-negative"
              onClick={() => {
                deleteAccount(editing.id);
                onClose();
              }}
            >
              <Trash2 size={15} /> Delete
            </button>
          )}
          <button className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" onClick={save} disabled={!name.trim()}>
            {editing ? 'Save' : 'Add account'}
          </button>
        </>
      }
    >
      <Field label="Account name">
        <input className="input" value={name} onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Everyday Checking" autoFocus />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Type">
          <select className="input" value={kind} onChange={(e) => setKind(e.target.value as AccountKind)}>
            {ACCOUNT_KINDS.map((k) => (
              <option key={k} value={k}>
                {k.replace('_', ' ')}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Currency">
          <CurrencySelect value={currency} onChange={setCurrency} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Current balance" hint="Use a negative number for debt.">
          <input className="input" type="number" step="0.01" value={balance}
            onChange={(e) => setBalance(e.target.value)} />
        </Field>
        <Field label="Institution (optional)">
          <input className="input" value={institution} onChange={(e) => setInstitution(e.target.value)}
            placeholder="e.g. Chase" />
        </Field>
      </div>
    </Modal>
  );
}

/* ========================== Transactions ========================= */

export function TransactionForm({
  editing,
  onClose,
}: {
  editing?: Transaction;
  onClose: () => void;
}) {
  const { accounts, categories, addTransaction, updateTransaction, deleteTransaction, accountById } =
    useBudget();
  const [type, setType] = useState<TransactionType>(editing?.type ?? 'expense');
  const [accountId, setAccountId] = useState(editing?.accountId ?? accounts[0]?.id ?? '');
  const [counterAccountId, setCounterAccountId] = useState(editing?.counterAccountId ?? '');
  const [categoryId, setCategoryId] = useState(editing?.categoryId ?? '');
  const [payee, setPayee] = useState(editing?.payee ?? '');
  const [amount, setAmount] = useState(String(Math.abs(editing?.amount ?? 0) || ''));
  const [date, setDate] = useState(editing?.date ?? new Date().toISOString().slice(0, 10));
  const [memo, setMemo] = useState(editing?.memo ?? '');

  const isMovement = type === 'transfer' || type === 'cc_payment';
  const currency = accountById(accountId)?.currency ?? 'USD';
  const relevantCategories = categories.filter((c) =>
    type === 'income' ? c.group === 'income' : c.group !== 'income',
  );

  function save() {
    const mag = Math.abs(parseFloat(amount) || 0);
    if (!accountId || mag === 0) return;
    // Income is positive; everything else flows out of the source account.
    const signed = type === 'income' ? mag : -mag;
    const tx: Transaction = {
      id: editing?.id ?? newId('tx'),
      accountId,
      counterAccountId: isMovement ? counterAccountId || undefined : undefined,
      categoryId: isMovement ? undefined : categoryId || undefined,
      type,
      amount: signed,
      currency,
      date,
      payee: payee.trim() || (isMovement ? 'Transfer' : 'Transaction'),
      memo: memo.trim() || undefined,
      cleared: editing?.cleared ?? true,
    };
    editing ? updateTransaction(editing.id, tx) : addTransaction(tx);
    onClose();
  }

  return (
    <Modal
      title={editing ? 'Edit Transaction' : 'Add Transaction'}
      subtitle="Logging a transaction updates the linked account balance."
      onClose={onClose}
      footer={
        <>
          {editing && (
            <button
              className="btn-ghost mr-auto !text-negative"
              onClick={() => {
                deleteTransaction(editing.id);
                onClose();
              }}
            >
              <Trash2 size={15} /> Delete
            </button>
          )}
          <button className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" onClick={save} disabled={!accountId || !amount}>
            {editing ? 'Save' : 'Add transaction'}
          </button>
        </>
      }
    >
      <Field label="Type">
        <div className="flex flex-wrap gap-1 rounded-xl border bg-surface-2 p-1">
          {(['expense', 'income', 'transfer', 'cc_payment'] as TransactionType[]).map((t) => (
            <button
              key={t}
              className={`flex-1 rounded-lg px-2 py-1.5 text-sm font-medium capitalize transition ${
                type === t ? 'bg-primary text-primary-fg' : 'text-muted hover:text-text'
              }`}
              onClick={() => setType(t)}
            >
              {t === 'cc_payment' ? 'CC payment' : t}
            </button>
          ))}
        </div>
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label={isMovement ? 'From account' : 'Account'}>
          <select className="input" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.currency})
              </option>
            ))}
          </select>
        </Field>
        {isMovement ? (
          <Field label={type === 'cc_payment' ? 'Pay off card' : 'To account'}>
            <select className="input" value={counterAccountId}
              onChange={(e) => setCounterAccountId(e.target.value)}>
              <option value="">Select…</option>
              {accounts
                .filter((a) => a.id !== accountId)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.currency})
                  </option>
                ))}
            </select>
          </Field>
        ) : (
          <Field label="Category">
            <select className="input" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">Uncategorized</option>
              {relevantCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label={`Amount (${currency})`}>
          <input className="input" type="number" step="0.01" min="0" value={amount}
            onChange={(e) => setAmount(e.target.value)} placeholder="0.00" autoFocus />
        </Field>
        <Field label="Date">
          <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </div>

      {!isMovement && (
        <Field label="Payee">
          <input className="input" value={payee} onChange={(e) => setPayee(e.target.value)}
            placeholder="e.g. Whole Foods" />
        </Field>
      )}
      <Field label="Memo (optional)">
        <input className="input" value={memo} onChange={(e) => setMemo(e.target.value)} />
      </Field>
    </Modal>
  );
}

/* =========================== Categories ========================== */

export function CategoryForm({ onClose }: { onClose: () => void }) {
  const { addCategory } = useBudget();
  const [name, setName] = useState('');
  const [group, setGroup] = useState<CategoryGroup>('variable');
  const [rollover, setRollover] = useState(false);

  function save() {
    if (!name.trim()) return;
    const category: Category = { id: newId('cat'), name: name.trim(), group, rollover };
    addCategory(category);
    onClose();
  }

  return (
    <Modal
      title="Add Category"
      subtitle="Categories power your zero-based envelopes."
      onClose={onClose}
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" onClick={save} disabled={!name.trim()}>
            Add category
          </button>
        </>
      }
    >
      <Field label="Name">
        <input className="input" value={name} onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Groceries" autoFocus />
      </Field>
      <Field label="Group">
        <select className="input" value={group} onChange={(e) => setGroup(e.target.value as CategoryGroup)}>
          {CATEGORY_GROUPS.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={rollover} onChange={(e) => setRollover(e.target.checked)}
          className="h-4 w-4" style={{ accentColor: 'rgb(var(--c-primary))' }} />
        Roll unused funds into next month
      </label>
    </Modal>
  );
}

/* ========================= Sinking Funds ========================= */

export function SinkingFundForm({
  editing,
  onClose,
}: {
  editing?: SinkingFund;
  onClose: () => void;
}) {
  const { addSinkingFund, updateSinkingFund, deleteSinkingFund, baseCurrency } = useBudget();
  const [name, setName] = useState(editing?.name ?? '');
  const [target, setTarget] = useState(String(editing?.target ?? ''));
  const [saved, setSaved] = useState(String(editing?.saved ?? 0));
  const [currency, setCurrency] = useState<CurrencyCode>(editing?.currency ?? baseCurrency);
  const [targetDate, setTargetDate] = useState(editing?.targetDate ?? '');
  const [apyPct, setApy] = useState(String(editing?.apyPct ?? ''));

  const savedNum = parseFloat(saved) || 0;
  const apyNum = parseFloat(apyPct) || 0;
  const predictedMonthly = savedNum * (apyNum / 100 / 12);

  function save() {
    if (!name.trim()) return;
    const fund: SinkingFund = {
      id: editing?.id ?? newId('sf'),
      name: name.trim(),
      target: parseFloat(target) || 0,
      saved: savedNum,
      currency,
      targetDate: targetDate || undefined,
      apyPct: apyNum || undefined,
    };
    editing ? updateSinkingFund(fund) : addSinkingFund(fund);
    onClose();
  }

  return (
    <Modal
      title={editing ? 'Edit Sinking Fund' : 'Add Sinking Fund'}
      subtitle="Goal-based savings with an auto-calculated monthly target."
      onClose={onClose}
      footer={
        <>
          {editing && (
            <button className="btn-ghost mr-auto !text-negative"
              onClick={() => {
                deleteSinkingFund(editing.id);
                onClose();
              }}>
              <Trash2 size={15} /> Delete
            </button>
          )}
          <button className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" onClick={save} disabled={!name.trim()}>
            {editing ? 'Save' : 'Add fund'}
          </button>
        </>
      }
    >
      <Field label="Name">
        <input className="input" value={name} onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Summer Vacation" autoFocus />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Target amount">
          <input className="input" type="number" step="0.01" value={target}
            onChange={(e) => setTarget(e.target.value)} />
        </Field>
        <Field label="Already saved">
          <input className="input" type="number" step="0.01" value={saved}
            onChange={(e) => setSaved(e.target.value)} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Currency">
          <CurrencySelect value={currency} onChange={setCurrency} />
        </Field>
        <Field label="Target date (optional)">
          <input className="input" type="date" value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)} />
        </Field>
      </div>
      <Field
        label="HYSA APY % (optional)"
        hint={
          apyNum > 0
            ? `≈ ${predictedMonthly.toFixed(2)} ${currency}/mo passive interest at this balance.`
            : 'Add an APY to predict monthly interest on the balance.'
        }
      >
        <input className="input" type="number" step="0.01" value={apyPct}
          onChange={(e) => setApy(e.target.value)} placeholder="e.g. 4.5" />
      </Field>
    </Modal>
  );
}

/* ============================== Debts ============================ */

export function DebtForm({ onClose }: { onClose: () => void }) {
  const { addDebt, baseCurrency } = useBudget();
  const [name, setName] = useState('');
  const [balance, setBalance] = useState('');
  const [aprPct, setApr] = useState('');
  const [minPayment, setMin] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(baseCurrency);

  function save() {
    if (!name.trim()) return;
    const debt: DebtItem = {
      id: newId('debt'),
      name: name.trim(),
      balance: parseFloat(balance) || 0,
      aprPct: parseFloat(aprPct) || 0,
      minPayment: parseFloat(minPayment) || 0,
      currency,
    };
    addDebt(debt);
    onClose();
  }

  return (
    <Modal
      title="Add Debt"
      onClose={onClose}
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" onClick={save} disabled={!name.trim()}>
            Add debt
          </button>
        </>
      }
    >
      <Field label="Name">
        <input className="input" value={name} onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Car Loan" autoFocus />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Balance">
          <input className="input" type="number" step="0.01" value={balance}
            onChange={(e) => setBalance(e.target.value)} />
        </Field>
        <Field label="Currency">
          <CurrencySelect value={currency} onChange={setCurrency} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="APR %">
          <input className="input" type="number" step="0.1" value={aprPct}
            onChange={(e) => setApr(e.target.value)} />
        </Field>
        <Field label="Min. payment">
          <input className="input" type="number" step="0.01" value={minPayment}
            onChange={(e) => setMin(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}
