/**
 * ------------------------------------------------------------------
 * BudgetContext — central state manager.
 * Owns accounts, transactions, categories, envelopes, debts, sinking
 * funds, theme, FX rates, view mode and license state.
 *
 * Adds full CRUD + localStorage persistence so users can enter and keep
 * their own data. Logging a transaction adjusts the involved account
 * balance(s); envelope "spent" activity is DERIVED from transactions.
 * The zero-based selectors + double-counting guards (internal transfers
 * and pay-in-full credit-card payments excluded from burn) live here.
 * ------------------------------------------------------------------
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type {
  Account,
  BudgetEnvelope,
  Category,
  CurrencyCode,
  DebtItem,
  FxRateTable,
  HouseholdMember,
  LicenseState,
  SinkingFund,
  ThemeName,
  Transaction,
  ViewMode,
  ZeroBasedSummary,
} from '@/types/finance';
import { convert, fallbackTable, fetchLiveRates } from '@/lib/currency';
import { isSupabaseConfigured, loadCloudData, saveCloudData } from '@/lib/supabase';
import {
  BASE_CURRENCY,
  SANDBOX_MONTH,
  sandboxAccounts,
  sandboxCategories,
  sandboxDebts,
  sandboxEnvelopes,
  sandboxHousehold,
  sandboxSinkingFunds,
  sandboxTransactions,
} from '@/data/sandbox';

/* ------------------------------ State ------------------------------ */

interface BudgetState {
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  envelopes: BudgetEnvelope[];
  debts: DebtItem[];
  sinkingFunds: SinkingFund[];
  household: HouseholdMember[];
  baseCurrency: CurrencyCode;
  month: string;
}

/** A signed change to a single account's native balance. */
interface AccountDelta {
  accountId: string;
  delta: number;
}

type Action =
  | { type: 'LOAD_STATE'; state: BudgetState }
  | { type: 'SET_MONTH'; month: string }
  | { type: 'SET_BASE_CURRENCY'; currency: CurrencyCode }
  // Accounts
  | { type: 'ADD_ACCOUNT'; account: Account }
  | { type: 'UPDATE_ACCOUNT'; account: Account }
  | { type: 'DELETE_ACCOUNT'; id: string }
  // Transactions (deltas adjust account balances)
  | { type: 'ADD_TRANSACTION'; tx: Transaction; deltas: AccountDelta[] }
  | { type: 'ADD_TRANSACTIONS'; txs: Transaction[]; deltas: AccountDelta[] }
  | { type: 'DELETE_TRANSACTION'; id: string; deltas: AccountDelta[] }
  // Categories + envelopes
  | { type: 'ADD_CATEGORY'; category: Category }
  | { type: 'UPDATE_CATEGORY'; category: Category }
  | { type: 'DELETE_CATEGORY'; id: string }
  | { type: 'ASSIGN_ENVELOPE'; categoryId: string; month: string; assigned: number }
  // Sinking funds
  | { type: 'ADD_SINKING_FUND'; fund: SinkingFund }
  | { type: 'UPDATE_SINKING_FUND'; fund: SinkingFund }
  | { type: 'DELETE_SINKING_FUND'; id: string }
  // Debts
  | { type: 'SET_DEBTS'; debts: DebtItem[] }
  | { type: 'ADD_DEBT'; debt: DebtItem }
  | { type: 'DELETE_DEBT'; id: string }
  // Data lifecycle
  | { type: 'RESET_SANDBOX' }
  | { type: 'CLEAR_ALL' };

const sandboxState: BudgetState = {
  accounts: sandboxAccounts,
  categories: sandboxCategories,
  transactions: sandboxTransactions,
  envelopes: sandboxEnvelopes,
  debts: sandboxDebts,
  sinkingFunds: sandboxSinkingFunds,
  household: sandboxHousehold,
  baseCurrency: BASE_CURRENCY,
  month: SANDBOX_MONTH,
};

const emptyState: BudgetState = {
  accounts: [],
  categories: sandboxCategories, // keep a starter category set
  transactions: [],
  envelopes: [],
  debts: [],
  sinkingFunds: [],
  household: sandboxHousehold,
  baseCurrency: BASE_CURRENCY,
  month: new Date().toISOString().slice(0, 7),
};

/** Apply a list of balance deltas to the accounts array. */
function applyDeltas(accounts: Account[], deltas: AccountDelta[]): Account[] {
  if (!deltas.length) return accounts;
  const map = new Map(deltas.map((d) => [d.accountId, d.delta]));
  return accounts.map((a) =>
    map.has(a.id) ? { ...a, balance: +(a.balance + (map.get(a.id) ?? 0)).toFixed(2) } : a,
  );
}

function reducer(state: BudgetState, action: Action): BudgetState {
  switch (action.type) {
    case 'LOAD_STATE':
      return action.state;
    case 'SET_MONTH':
      return { ...state, month: action.month };
    case 'SET_BASE_CURRENCY':
      return { ...state, baseCurrency: action.currency };

    /* ---- Accounts ---- */
    case 'ADD_ACCOUNT':
      return { ...state, accounts: [...state.accounts, action.account] };
    case 'UPDATE_ACCOUNT':
      return {
        ...state,
        accounts: state.accounts.map((a) => (a.id === action.account.id ? action.account : a)),
      };
    case 'DELETE_ACCOUNT':
      return {
        ...state,
        accounts: state.accounts.filter((a) => a.id !== action.id),
        // Orphaned transactions are removed to keep balances honest.
        transactions: state.transactions.filter(
          (t) => t.accountId !== action.id && t.counterAccountId !== action.id,
        ),
      };

    /* ---- Transactions ---- */
    case 'ADD_TRANSACTION':
      return {
        ...state,
        transactions: [action.tx, ...state.transactions],
        accounts: applyDeltas(state.accounts, action.deltas),
      };
    case 'ADD_TRANSACTIONS':
      return {
        ...state,
        transactions: [...action.txs, ...state.transactions],
        accounts: applyDeltas(state.accounts, action.deltas),
      };
    case 'DELETE_TRANSACTION':
      return {
        ...state,
        transactions: state.transactions.filter((t) => t.id !== action.id),
        accounts: applyDeltas(state.accounts, action.deltas),
      };

    /* ---- Categories + envelopes ---- */
    case 'ADD_CATEGORY':
      return { ...state, categories: [...state.categories, action.category] };
    case 'UPDATE_CATEGORY':
      return {
        ...state,
        categories: state.categories.map((c) =>
          c.id === action.category.id ? action.category : c,
        ),
      };
    case 'DELETE_CATEGORY':
      return {
        ...state,
        categories: state.categories.filter((c) => c.id !== action.id),
        envelopes: state.envelopes.filter((e) => e.categoryId !== action.id),
      };
    case 'ASSIGN_ENVELOPE': {
      const existing = state.envelopes.find(
        (e) => e.categoryId === action.categoryId && e.month === action.month,
      );
      if (existing) {
        return {
          ...state,
          envelopes: state.envelopes.map((e) =>
            e.id === existing.id ? { ...e, assigned: action.assigned } : e,
          ),
        };
      }
      const fresh: BudgetEnvelope = {
        id: `env-${action.categoryId}-${action.month}`,
        categoryId: action.categoryId,
        month: action.month,
        assigned: action.assigned,
        activity: 0,
      };
      return { ...state, envelopes: [...state.envelopes, fresh] };
    }

    /* ---- Sinking funds ---- */
    case 'ADD_SINKING_FUND':
      return { ...state, sinkingFunds: [...state.sinkingFunds, action.fund] };
    case 'UPDATE_SINKING_FUND':
      return {
        ...state,
        sinkingFunds: state.sinkingFunds.map((f) => (f.id === action.fund.id ? action.fund : f)),
      };
    case 'DELETE_SINKING_FUND':
      return { ...state, sinkingFunds: state.sinkingFunds.filter((f) => f.id !== action.id) };

    /* ---- Debts ---- */
    case 'SET_DEBTS':
      return { ...state, debts: action.debts };
    case 'ADD_DEBT':
      return { ...state, debts: [...state.debts, action.debt] };
    case 'DELETE_DEBT':
      return { ...state, debts: state.debts.filter((d) => d.id !== action.id) };

    /* ---- Lifecycle ---- */
    case 'RESET_SANDBOX':
      return sandboxState;
    case 'CLEAR_ALL':
      return { ...emptyState, month: new Date().toISOString().slice(0, 7) };

    default:
      return action satisfies never;
  }
}

/* --------------------------- Persistence --------------------------- */

const DATA_KEY = 'bpro.data.v1';
const STORAGE_KEYS = {
  theme: 'bpro.theme',
  license: 'bpro.license',
  view: 'bpro.view',
} as const;

/** Read persisted state, falling back to the January sandbox. */
function loadInitialState(): BudgetState {
  try {
    const raw = localStorage.getItem(DATA_KEY);
    if (!raw) return sandboxState;
    const parsed = JSON.parse(raw) as Partial<BudgetState>;
    // Shallow-validate the critical arrays before trusting the blob.
    if (!Array.isArray(parsed.accounts) || !Array.isArray(parsed.transactions)) {
      return sandboxState;
    }
    return { ...sandboxState, ...parsed } as BudgetState;
  } catch {
    return sandboxState;
  }
}

/* ---------------------------- Context ------------------------------ */

interface BudgetContextValue extends BudgetState {
  // FX
  fx: FxRateTable;
  refreshRates: () => void;
  toBase: (amount: number, currency: CurrencyCode) => number;
  setBaseCurrency: (c: CurrencyCode) => void;

  // Theme / view / license
  theme: ThemeName;
  setTheme: (t: ThemeName) => void;
  viewMode: ViewMode;
  setViewMode: (v: ViewMode) => void;
  license: LicenseState;
  setLicense: (l: LicenseState) => void;
  isPro: boolean;
  /** True when a Supabase backend is wired up (enables cloud sync). */
  cloudEnabled: boolean;

  // Month navigation
  setMonth: (m: string) => void;
  shiftMonth: (delta: number) => void;

  // Account CRUD
  addAccount: (a: Account) => void;
  updateAccount: (a: Account) => void;
  deleteAccount: (id: string) => void;

  // Transaction CRUD
  addTransaction: (tx: Transaction) => void;
  addTransactions: (txs: Transaction[]) => void;
  updateTransaction: (oldId: string, tx: Transaction) => void;
  deleteTransaction: (id: string) => void;

  // Category + envelope
  addCategory: (c: Category) => void;
  updateCategory: (c: Category) => void;
  deleteCategory: (id: string) => void;
  assignEnvelope: (categoryId: string, assigned: number, month?: string) => void;

  // Sinking funds
  addSinkingFund: (f: SinkingFund) => void;
  updateSinkingFund: (f: SinkingFund) => void;
  deleteSinkingFund: (id: string) => void;

  // Debts
  setDebts: (d: DebtItem[]) => void;
  addDebt: (d: DebtItem) => void;
  deleteDebt: (id: string) => void;

  // Data lifecycle
  resetSandbox: () => void;
  clearAll: () => void;

  // Derived selectors
  zeroBased: ZeroBasedSummary;
  monthlyIncome: number;
  monthlyExpenses: number;
  netWorth: number;
  liquidCash: number;
  savingsRatePct: number;
  leftToSpend: number;
  categoryById: (id?: string) => Category | undefined;
  accountById: (id?: string) => Account | undefined;
  spentForCategory: (categoryId: string, month?: string) => number;
  /** Per credit-card "money to set aside to pay the card" (base currency). */
  ccPaymentEnvelopes: { accountId: string; name: string; accrued: number }[];

  /** Free tier is view-only: true when editing is locked (not Pro). */
  readOnly: boolean;
  /** License-gate modal control, so any editing surface can prompt to unlock. */
  licenseGateOpen: boolean;
  openLicenseGate: () => void;
  closeLicenseGate: () => void;
}

const BudgetContext = createContext<BudgetContextValue | null>(null);

export function BudgetProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadInitialState);

  /* ---- Persisted UI state ---- */
  const [theme, setThemeState] = useState<ThemeName>(
    () => (localStorage.getItem(STORAGE_KEYS.theme) as ThemeName) || 'midnight',
  );
  const [viewMode, setViewModeState] = useState<ViewMode>(
    () => (localStorage.getItem(STORAGE_KEYS.view) as ViewMode) || 'individual',
  );
  const [license, setLicenseState] = useState<LicenseState>(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.license) || '') as LicenseState;
    } catch {
      return { tier: 'free' };
    }
  });
  const [licenseGateOpen, setLicenseGateOpen] = useState(false);

  /* ---- FX rates ---- */
  const [fx, setFx] = useState<FxRateTable>(() => fallbackTable(state.baseCurrency));
  const refreshRates = useCallback(() => {
    const apiUrl = import.meta.env.VITE_FX_API_URL as string | undefined;
    fetchLiveRates(state.baseCurrency, apiUrl).then(setFx);
  }, [state.baseCurrency]);
  useEffect(() => {
    refreshRates();
  }, [refreshRates]);

  /* ---- Side-effects: persistence ---- */
  useEffect(() => {
    try {
      localStorage.setItem(DATA_KEY, JSON.stringify(state));
    } catch {
      /* quota / private-mode — ignore, app still works in-memory */
    }
  }, [state]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(STORAGE_KEYS.theme, theme);
  }, [theme]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.view, viewMode);
  }, [viewMode]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.license, JSON.stringify(license));
  }, [license]);

  /* ---- Cloud data sync (Supabase, keyed by license) ---- */
  // Always-fresh snapshot of state for the debounced saver.
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  const cloudKeyRef = useRef<string | null>(null);
  const cloudReadyRef = useRef(false);

  // On Pro activation, load the buyer's cloud data (or seed it on first use).
  useEffect(() => {
    if (!isSupabaseConfigured || license.tier !== 'pro' || !license.key) {
      cloudKeyRef.current = null;
      cloudReadyRef.current = false;
      return;
    }
    if (cloudKeyRef.current === license.key) return;
    cloudKeyRef.current = license.key;
    cloudReadyRef.current = false;
    const key = license.key;
    let cancelled = false;
    (async () => {
      const cloud = (await loadCloudData(key)) as Partial<BudgetState> | null;
      if (cancelled) return;
      if (cloud && Array.isArray(cloud.accounts)) {
        // Existing buyer data — adopt it as the source of truth.
        dispatch({ type: 'LOAD_STATE', state: { ...sandboxState, ...cloud } as BudgetState });
      } else {
        // First activation for this key — seed the cloud with local state.
        await saveCloudData(key, stateRef.current);
      }
      cloudReadyRef.current = true;
    })();
    return () => {
      cancelled = true;
    };
  }, [license.tier, license.key]);

  // Debounced push of local changes to the cloud (last-write-wins).
  useEffect(() => {
    if (!isSupabaseConfigured || license.tier !== 'pro' || !license.key) return;
    if (!cloudReadyRef.current) return;
    const key = license.key;
    const t = setTimeout(() => {
      saveCloudData(key, stateRef.current);
    }, 1500);
    return () => clearTimeout(t);
  }, [state, license.tier, license.key]);

  /* ---- Lookups ---- */
  const toBase = useCallback(
    (amount: number, currency: CurrencyCode) => convert(amount, currency, state.baseCurrency, fx),
    [fx, state.baseCurrency],
  );
  const categoryById = useCallback(
    (id?: string) => state.categories.find((c) => c.id === id),
    [state.categories],
  );
  const accountById = useCallback(
    (id?: string) => state.accounts.find((a) => a.id === id),
    [state.accounts],
  );

  /* ---- Balance-delta builder for transactions ---- */
  const buildDeltas = useCallback(
    (tx: Transaction): AccountDelta[] => {
      const deltas: AccountDelta[] = [{ accountId: tx.accountId, delta: tx.amount }];
      if (tx.counterAccountId) {
        const counter = state.accounts.find((a) => a.id === tx.counterAccountId);
        const counterCurrency = counter?.currency ?? tx.currency;
        deltas.push({
          accountId: tx.counterAccountId,
          delta: convert(-tx.amount, tx.currency, counterCurrency, fx),
        });
      }
      return deltas;
    },
    [state.accounts, fx],
  );

  /* ---- Transaction mutations ---- */
  const addTransaction = useCallback(
    (tx: Transaction) => dispatch({ type: 'ADD_TRANSACTION', tx, deltas: buildDeltas(tx) }),
    [buildDeltas],
  );
  const addTransactions = useCallback(
    (txs: Transaction[]) => {
      const deltas = txs.flatMap(buildDeltas);
      dispatch({ type: 'ADD_TRANSACTIONS', txs, deltas });
    },
    [buildDeltas],
  );
  const deleteTransaction = useCallback(
    (id: string) => {
      const tx = state.transactions.find((t) => t.id === id);
      if (!tx) return;
      // Reverse the original balance impact.
      const deltas = buildDeltas(tx).map((d) => ({ ...d, delta: -d.delta }));
      dispatch({ type: 'DELETE_TRANSACTION', id, deltas });
    },
    [state.transactions, buildDeltas],
  );
  const updateTransaction = useCallback(
    (oldId: string, tx: Transaction) => {
      deleteTransaction(oldId);
      addTransaction(tx);
    },
    [deleteTransaction, addTransaction],
  );

  /* ---- Derived: month-scoped transactions ---- */
  const monthTxns = useMemo(
    () => state.transactions.filter((t) => t.date.startsWith(state.month)),
    [state.transactions, state.month],
  );

  const monthlyIncome = useMemo(
    () =>
      monthTxns
        .filter((t) => t.type === 'income')
        .reduce((s, t) => s + toBase(Math.abs(t.amount), t.currency), 0),
    [monthTxns, toBase],
  );

  const monthlyExpenses = useMemo(
    () =>
      monthTxns
        // GUARD: transfers and pay-in-full CC payments never hit the burn rate.
        .filter((t) => t.type === 'expense')
        .reduce((s, t) => s + toBase(Math.abs(t.amount), t.currency), 0),
    [monthTxns, toBase],
  );

  /** Derived spend per category for a given month (base currency). */
  const spentForCategory = useCallback(
    (categoryId: string, month = state.month) =>
      state.transactions
        .filter((t) => t.type === 'expense' && t.categoryId === categoryId && t.date.startsWith(month))
        .reduce((s, t) => s + toBase(Math.abs(t.amount), t.currency), 0),
    [state.transactions, state.month, toBase],
  );

  /* ---- Derived: net worth across all currencies ---- */
  const { netWorth, liquidCash } = useMemo(() => {
    let assets = 0;
    let liabilities = 0;
    let liquid = 0;
    for (const a of state.accounts) {
      if (a.archived) continue;
      const inBase = toBase(a.balance, a.currency);
      if (inBase >= 0) assets += inBase;
      else liabilities += inBase;
      if ((a.kind === 'checking' || a.kind === 'savings' || a.kind === 'cash') && inBase > 0) {
        liquid += inBase;
      }
    }
    return { netWorth: assets + liabilities, liquidCash: liquid };
  }, [state.accounts, toBase]);

  /* ---- Derived: zero-based summary ---- */
  const zeroBased = useMemo<ZeroBasedSummary>(() => {
    const totalAssigned = state.envelopes
      .filter((e) => e.month === state.month)
      .reduce((s, e) => s + e.assigned, 0);
    const available = monthlyIncome - totalAssigned;
    return {
      baseCurrency: state.baseCurrency,
      totalIncome: monthlyIncome,
      totalAssigned,
      availableToAssign: available,
      isBalanced: Math.abs(available) < 0.01,
    };
  }, [state.envelopes, state.month, state.baseCurrency, monthlyIncome]);

  const savingsRatePct = useMemo(
    () => (monthlyIncome > 0 ? ((monthlyIncome - monthlyExpenses) / monthlyIncome) * 100 : 0),
    [monthlyIncome, monthlyExpenses],
  );
  const leftToSpend = monthlyIncome - monthlyExpenses;

  /**
   * Credit-card envelope sync: budgeted spending charged to a credit card
   * this month accrues into that card's "payment" envelope; pay-in-full
   * CC payments draw it back down. Because the expense already hit the
   * category envelope, this is a pure MOVE of already-budgeted cash — it
   * never re-counts against income/expense (no double counting).
   */
  const ccPaymentEnvelopes = useMemo(() => {
    return state.accounts
      .filter((a) => a.kind === 'credit_card' && !a.archived)
      .map((card) => {
        const spentOnCard = monthTxns
          .filter((t) => t.type === 'expense' && t.accountId === card.id)
          .reduce((s, t) => s + toBase(Math.abs(t.amount), t.currency), 0);
        const paidToCard = monthTxns
          .filter((t) => t.type === 'cc_payment' && t.counterAccountId === card.id)
          .reduce((s, t) => s + toBase(Math.abs(t.amount), t.currency), 0);
        return { accountId: card.id, name: card.name, accrued: spentOnCard - paidToCard };
      });
  }, [state.accounts, monthTxns, toBase]);

  const readOnly = license.tier !== 'pro';

  /**
   * Wrap an editing action so the free (view-only) tier can't mutate data.
   * Instead of writing, it opens the license gate to prompt activation.
   */
  function guard<A extends unknown[]>(fn: (...args: A) => void): (...args: A) => void {
    return (...args: A) => {
      if (license.tier !== 'pro') {
        setLicenseGateOpen(true);
        return;
      }
      fn(...args);
    };
  }

  const value: BudgetContextValue = {
    ...state,
    fx,
    refreshRates,
    toBase,
    setBaseCurrency: (currency) => dispatch({ type: 'SET_BASE_CURRENCY', currency }),
    theme,
    setTheme: setThemeState,
    viewMode,
    setViewMode: setViewModeState,
    license,
    setLicense: setLicenseState,
    isPro: license.tier === 'pro',
    cloudEnabled: isSupabaseConfigured,
    readOnly,
    licenseGateOpen,
    openLicenseGate: () => setLicenseGateOpen(true),
    closeLicenseGate: () => setLicenseGateOpen(false),
    setMonth: (month) => dispatch({ type: 'SET_MONTH', month }),
    shiftMonth: (delta) => {
      const [y, m] = state.month.split('-').map(Number);
      const d = new Date(y, m - 1 + delta, 1);
      dispatch({ type: 'SET_MONTH', month: d.toISOString().slice(0, 7) });
    },
    // --- Editing actions: gated to Pro (free tier is view-only) ---
    addAccount: guard((account: Account) => dispatch({ type: 'ADD_ACCOUNT', account })),
    updateAccount: guard((account: Account) => dispatch({ type: 'UPDATE_ACCOUNT', account })),
    deleteAccount: guard((id: string) => dispatch({ type: 'DELETE_ACCOUNT', id })),
    addTransaction: guard(addTransaction),
    addTransactions: guard(addTransactions),
    updateTransaction: guard(updateTransaction),
    deleteTransaction: guard(deleteTransaction),
    addCategory: guard((category: Category) => dispatch({ type: 'ADD_CATEGORY', category })),
    updateCategory: guard((category: Category) => dispatch({ type: 'UPDATE_CATEGORY', category })),
    deleteCategory: guard((id: string) => dispatch({ type: 'DELETE_CATEGORY', id })),
    assignEnvelope: guard((categoryId: string, assigned: number, month: string = state.month) =>
      dispatch({ type: 'ASSIGN_ENVELOPE', categoryId, month, assigned })),
    addSinkingFund: guard((fund: SinkingFund) => dispatch({ type: 'ADD_SINKING_FUND', fund })),
    updateSinkingFund: guard((fund: SinkingFund) => dispatch({ type: 'UPDATE_SINKING_FUND', fund })),
    deleteSinkingFund: guard((id: string) => dispatch({ type: 'DELETE_SINKING_FUND', id })),
    setDebts: guard((debts: DebtItem[]) => dispatch({ type: 'SET_DEBTS', debts })),
    addDebt: guard((debt: DebtItem) => dispatch({ type: 'ADD_DEBT', debt })),
    deleteDebt: guard((id: string) => dispatch({ type: 'DELETE_DEBT', id })),
    resetSandbox: () => dispatch({ type: 'RESET_SANDBOX' }),
    clearAll: guard(() => dispatch({ type: 'CLEAR_ALL' })),
    zeroBased,
    monthlyIncome,
    monthlyExpenses,
    netWorth,
    liquidCash,
    savingsRatePct,
    leftToSpend,
    categoryById,
    accountById,
    spentForCategory,
    ccPaymentEnvelopes,
  };

  return <BudgetContext.Provider value={value}>{children}</BudgetContext.Provider>;
}

/** Access the budget store. Throws if used outside the provider. */
export function useBudget(): BudgetContextValue {
  const ctx = useContext(BudgetContext);
  if (!ctx) throw new Error('useBudget must be used within a <BudgetProvider>');
  return ctx;
}

/** Stable id helper for newly created records. */
export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
