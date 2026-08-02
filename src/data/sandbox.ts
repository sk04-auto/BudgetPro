/**
 * ------------------------------------------------------------------
 * January Sandbox Seed Data
 * A rich, realistic multi-currency dataset the free tier explores with
 * full interactivity. Pro activation unlocks writing beyond January.
 * ------------------------------------------------------------------
 */
import type {
  Account,
  BudgetEnvelope,
  Category,
  DebtItem,
  HouseholdMember,
  SinkingFund,
  TaxProfile,
  Transaction,
} from '@/types/finance';

export const SANDBOX_MONTH = '2026-01';
export const BASE_CURRENCY = 'USD';

export const sandboxAccounts: Account[] = [
  { id: 'acc-checking', name: 'Everyday Checking', kind: 'checking', currency: 'USD', balance: 4820.55, institution: 'Chase', color: '#10b981' },
  { id: 'acc-savings', name: 'High-Yield Savings', kind: 'savings', currency: 'USD', balance: 15200, institution: 'Ally', color: '#06b6d4' },
  { id: 'acc-eu', name: 'Revolut EUR', kind: 'checking', currency: 'EUR', balance: 2140.3, institution: 'Revolut', color: '#8b5cf6' },
  { id: 'acc-uk', name: 'Monzo GBP', kind: 'checking', currency: 'GBP', balance: 880.12, institution: 'Monzo', color: '#f43f5e' },
  { id: 'acc-cc', name: 'Sapphire Credit Card', kind: 'credit_card', currency: 'USD', balance: -1240.9, institution: 'Chase' },
  { id: 'acc-roth', name: 'Roth IRA', kind: 'retirement', wrapper: 'roth_ira', currency: 'USD', balance: 38400, costBasis: 30000, institution: 'Fidelity' },
  { id: 'acc-brokerage', name: 'Brokerage (ETFs)', kind: 'brokerage', wrapper: 'brokerage', currency: 'USD', balance: 22750, costBasis: 19000, institution: 'Vanguard' },
  { id: 'acc-isa', name: 'Stocks & Shares ISA', kind: 'brokerage', wrapper: 'isa', currency: 'GBP', balance: 9600, costBasis: 8200, institution: 'Trading 212' },
];

export const sandboxCategories: Category[] = [
  { id: 'cat-salary', name: 'Salary', group: 'income' },
  { id: 'cat-freelance', name: 'Freelance', group: 'income' },
  { id: 'cat-rent', name: 'Rent', group: 'fixed', rollover: false },
  { id: 'cat-utilities', name: 'Utilities', group: 'fixed' },
  { id: 'cat-subs', name: 'Subscriptions', group: 'fixed' },
  { id: 'cat-groceries', name: 'Groceries', group: 'variable', rollover: true },
  { id: 'cat-dining', name: 'Dining Out', group: 'variable', rollover: true },
  { id: 'cat-transport', name: 'Transport', group: 'variable' },
  { id: 'cat-vacation', name: 'Vacation Fund', group: 'sinking' },
  { id: 'cat-emergency', name: 'Emergency Fund', group: 'sinking' },
  { id: 'cat-invest', name: 'Investments', group: 'investment' },
  { id: 'cat-debt', name: 'Debt Payments', group: 'debt' },
];

export const sandboxTransactions: Transaction[] = [
  { id: 't1', accountId: 'acc-checking', categoryId: 'cat-salary', type: 'income', amount: 5200, currency: 'USD', date: '2026-01-02', payee: 'Acme Corp Payroll', cleared: true },
  { id: 't2', accountId: 'acc-eu', categoryId: 'cat-freelance', type: 'income', amount: 1200, currency: 'EUR', date: '2026-01-08', payee: 'Freelance Client GmbH', cleared: true, taxAmount: 200, taxRatePct: 19 },
  { id: 't3', accountId: 'acc-checking', categoryId: 'cat-rent', type: 'expense', amount: -1850, currency: 'USD', date: '2026-01-03', payee: 'Landlord Properties', cleared: true },
  { id: 't4', accountId: 'acc-checking', categoryId: 'cat-utilities', type: 'expense', amount: -180.45, currency: 'USD', date: '2026-01-05', payee: 'City Electric & Water', cleared: true },
  { id: 't5', accountId: 'acc-cc', categoryId: 'cat-groceries', type: 'expense', amount: -320.18, currency: 'USD', date: '2026-01-06', payee: 'Whole Foods Market', cleared: true, autoCategorized: true },
  { id: 't6', accountId: 'acc-cc', categoryId: 'cat-dining', type: 'expense', amount: -64.5, currency: 'USD', date: '2026-01-09', payee: 'Starbucks', cleared: true, autoCategorized: true },
  { id: 't7', accountId: 'acc-uk', categoryId: 'cat-groceries', type: 'expense', amount: -72.3, currency: 'GBP', date: '2026-01-10', payee: 'Tesco', cleared: true, taxAmount: 0, autoCategorized: true },
  { id: 't8', accountId: 'acc-checking', categoryId: 'cat-subs', type: 'expense', amount: -15.99, currency: 'USD', date: '2026-01-11', payee: 'Netflix', cleared: true, autoCategorized: true },
  { id: 't9', accountId: 'acc-eu', categoryId: 'cat-transport', type: 'expense', amount: -49.9, currency: 'EUR', date: '2026-01-12', payee: 'SNCF Rail', cleared: true },
  // Internal transfer — must NOT count as spending.
  { id: 't10', accountId: 'acc-checking', counterAccountId: 'acc-savings', type: 'transfer', amount: -600, currency: 'USD', date: '2026-01-04', payee: 'Transfer to Savings', cleared: true },
  // Pay-in-full CC payment — must NOT double-count as an expense.
  { id: 't11', accountId: 'acc-checking', counterAccountId: 'acc-cc', type: 'cc_payment', amount: -400, currency: 'USD', date: '2026-01-15', payee: 'Chase Card Payment', cleared: true },
  { id: 't12', accountId: 'acc-checking', categoryId: 'cat-invest', type: 'expense', amount: -500, currency: 'USD', date: '2026-01-16', payee: 'Vanguard ETF Purchase', cleared: true, autoCategorized: true },
];

export const sandboxEnvelopes: BudgetEnvelope[] = [
  { id: 'e-rent', categoryId: 'cat-rent', month: SANDBOX_MONTH, assigned: 1850, activity: 1850 },
  { id: 'e-utilities', categoryId: 'cat-utilities', month: SANDBOX_MONTH, assigned: 220, activity: 180.45 },
  { id: 'e-subs', categoryId: 'cat-subs', month: SANDBOX_MONTH, assigned: 60, activity: 15.99 },
  { id: 'e-groceries', categoryId: 'cat-groceries', month: SANDBOX_MONTH, assigned: 600, activity: 400.6 },
  { id: 'e-dining', categoryId: 'cat-dining', month: SANDBOX_MONTH, assigned: 250, activity: 64.5, carryover: 40 },
  { id: 'e-transport', categoryId: 'cat-transport', month: SANDBOX_MONTH, assigned: 150, activity: 54.5 },
  { id: 'e-vacation', categoryId: 'cat-vacation', month: SANDBOX_MONTH, assigned: 300, activity: 0 },
  { id: 'e-emergency', categoryId: 'cat-emergency', month: SANDBOX_MONTH, assigned: 400, activity: 0 },
  { id: 'e-invest', categoryId: 'cat-invest', month: SANDBOX_MONTH, assigned: 500, activity: 500 },
];

export const sandboxDebts: DebtItem[] = [
  { id: 'd-cc', name: 'Sapphire Credit Card', balance: 1240.9, aprPct: 22.9, minPayment: 45, currency: 'USD' },
  { id: 'd-car', name: 'Car Loan', balance: 8600, aprPct: 6.5, minPayment: 230, currency: 'USD' },
  { id: 'd-student', name: 'Student Loan', balance: 14200, aprPct: 4.2, minPayment: 180, currency: 'USD' },
];

export const sandboxSinkingFunds: SinkingFund[] = [
  { id: 's-vacation', name: 'Summer Vacation', target: 3600, saved: 1200, currency: 'USD', targetDate: '2026-07-01' },
  { id: 's-emergency', name: 'Emergency Fund', target: 15000, saved: 9800, currency: 'USD', targetDate: '2026-12-31' },
  { id: 's-home', name: 'Home Downpayment', target: 60000, saved: 22000, currency: 'USD', targetDate: '2028-06-01' },
];

export const sandboxHousehold: HouseholdMember[] = [
  { id: 'm-you', name: 'You', defaultSharePct: 60 },
  { id: 'm-partner', name: 'Partner', defaultSharePct: 40 },
];

export const sandboxTaxProfile: TaxProfile = {
  region: 'US',
  filingStatus: 'single',
  state: 'CA',
  stateTaxRatePct: 9.3,
  employmentType: 'w2',
  annualGross: 92000,
  retirement401kPct: 6,
  hsaFsaAnnual: 3200,
  payFrequency: 'biweekly',
};
