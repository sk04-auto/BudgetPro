/**
 * ------------------------------------------------------------------
 * BudgetPro Ultimate — Core Domain Types
 * Strongly-typed contracts shared across the FX, tax, budgeting,
 * debt, and forecasting engines. Everything that touches money is
 * expressed here so the UI never has to guess a shape.
 * ------------------------------------------------------------------
 */

/** ISO-4217 currency codes the app understands out of the box. */
export type CurrencyCode =
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'CHF'
  | 'CAD'
  | 'AUD'
  | 'JPY'
  | 'SEK'
  | 'NOK'
  | 'DKK'
  | 'PLN'
  | 'MAD'
  | (string & {}); // allow the other 40+ fiats without losing autocomplete

/** Regions drive which tax + open-banking engine is used. */
export type Region = 'US' | 'UK' | 'EU';

/** Supported EU tax jurisdictions for the PAYE-style engine. */
export type EuCountry = 'FR' | 'DE' | 'NL' | 'IE' | 'ES';

export type ThemeName = 'midnight' | 'cloud' | 'rose' | 'forest';

/* ----------------------------- Accounts ---------------------------- */

export type AccountKind =
  | 'checking'
  | 'savings'
  | 'cash'
  | 'credit_card'
  | 'loan'
  | 'brokerage'
  | 'retirement' // 401k / IRA / SIPP / PEA / ISA
  | 'mortgage';

/** Retirement / investment wrappers, US + European equivalents. */
export type InvestmentWrapper =
  | 'roth_ira'
  | 'traditional_401k'
  | 'brokerage'
  | 'hsa'
  | 'isa' // UK
  | 'sipp' // UK
  | 'pea' // FR
  | 'etf_savings_plan'; // DE/EU

export interface Account {
  id: string;
  name: string;
  kind: AccountKind;
  /** The account's native currency; balances are stored in this unit. */
  currency: CurrencyCode;
  /** Current balance in the account's native currency (may be negative for debt). */
  balance: number;
  /** Institution label, e.g. "Chase", "Revolut", "N26". */
  institution?: string;
  /** Excludes the account from the monthly cash-flow burn (e.g. internal wallets). */
  offBudget?: boolean;
  wrapper?: InvestmentWrapper;
  /** Cost basis in native currency, used for FX gain/loss tracking. */
  costBasis?: number;
  color?: string;
  archived?: boolean;
}

/* --------------------------- Categories ---------------------------- */

export type CategoryGroup =
  | 'income'
  | 'fixed' // rent, insurance, subscriptions
  | 'variable' // groceries, fuel, dining
  | 'sinking' // vacation, car repair, gifts
  | 'investment'
  | 'debt';

export interface Category {
  id: string;
  name: string;
  group: CategoryGroup;
  icon?: string;
  /** Optional monthly rollover of unused funds (true envelope behaviour). */
  rollover?: boolean;
}

/* -------------------------- Transactions --------------------------- */

export type TransactionType =
  | 'expense'
  | 'income'
  | 'transfer' // internal move between own accounts
  | 'cc_payment'; // pay-in-full credit-card payment (double-count safe)

export interface Transaction {
  id: string;
  accountId: string;
  /** Destination account for `transfer` / `cc_payment` types. */
  counterAccountId?: string;
  categoryId?: string;
  type: TransactionType;
  /** Signed amount in the ACCOUNT'S native currency. Negative = outflow. */
  amount: number;
  currency: CurrencyCode;
  /** ISO date (YYYY-MM-DD). */
  date: string;
  payee: string;
  memo?: string;
  cleared?: boolean;
  /** Extracted indirect tax (VAT for EU/UK, sales tax for US). */
  taxAmount?: number;
  taxRatePct?: number;
  /** Household split, if this transaction is shared. */
  split?: SplitAllocation[];
  /** Set by the CSV/OFX importer's regex auto-categoriser. */
  autoCategorized?: boolean;
}

/** A single participant's share of a split transaction. */
export interface SplitAllocation {
  member: string;
  /** Either a percentage (0-100) or a fixed native-currency amount. */
  mode: 'percent' | 'fixed';
  value: number;
}

/* ----------------------- Budget Envelopes -------------------------- */

/** Zero-based envelope: every unit of currency is assigned a job. */
export interface BudgetEnvelope {
  id: string;
  categoryId: string;
  /** Budget month in YYYY-MM. */
  month: string;
  /** Amount assigned to this envelope, in the base currency. */
  assigned: number;
  /** Amount actually spent this month, in the base currency. */
  activity: number;
  /** Rolled-over balance carried in from prior months. */
  carryover?: number;
}

/** Aggregated zero-based state for the "Available to Assign" banner. */
export interface ZeroBasedSummary {
  baseCurrency: CurrencyCode;
  totalIncome: number;
  totalAssigned: number;
  /** income − assigned. Positive = money still needs a job. */
  availableToAssign: number;
  isBalanced: boolean;
}

/* ----------------------------- Debt -------------------------------- */

export interface DebtItem {
  id: string;
  name: string;
  /** Outstanding balance (positive number) in base currency. */
  balance: number;
  aprPct: number;
  minPayment: number;
  currency: CurrencyCode;
}

export type DebtStrategy = 'snowball' | 'avalanche' | 'custom';

export interface DebtPayoffMonth {
  monthIndex: number; // 0-based months from today
  label: string; // e.g. "Mar 2026"
  totalBalance: number;
  interestPaid: number;
  principalPaid: number;
}

export interface DebtPayoffResult {
  strategy: DebtStrategy;
  monthsToFreedom: number;
  debtFreeDate: string;
  totalInterestPaid: number;
  schedule: DebtPayoffMonth[];
  /** Per-debt payoff order used by this strategy. */
  order: string[];
}

/* -------------------------- Sinking Funds -------------------------- */

export interface SinkingFund {
  id: string;
  name: string;
  target: number;
  saved: number;
  currency: CurrencyCode;
  /** ISO target date; used to derive the required monthly contribution. */
  targetDate?: string;
  monthlyContribution?: number;
  /** Annual percentage yield for HYSA passive-interest prediction. */
  apyPct?: number;
}

/* ------------------------- Tax Profiles ---------------------------- */

export type UsFilingStatus =
  | 'single'
  | 'married_joint'
  | 'married_separate'
  | 'head_of_household';

export interface UsTaxProfile {
  region: 'US';
  filingStatus: UsFilingStatus;
  /** Two-letter state code; flat estimate used for state tax. */
  state: string;
  stateTaxRatePct: number;
  employmentType: 'w2' | '1099';
  annualGross: number;
  /** Pre-tax 401(k) contribution as a % of gross. */
  retirement401kPct: number;
  /** Annual HSA/FSA pre-tax contribution in USD. */
  hsaFsaAnnual: number;
  payFrequency: PayFrequency;
}

export interface EuTaxProfile {
  region: 'UK' | 'EU';
  country: EuCountry | 'UK';
  annualGross: number;
  /** Pension auto-enrolment / occupational pension % of gross. */
  pensionPct: number;
  payFrequency: PayFrequency;
}

export type TaxProfile = UsTaxProfile | EuTaxProfile;

export type PayFrequency =
  | 'weekly'
  | 'biweekly'
  | 'semimonthly'
  | 'monthly'
  | 'annual';

/** A single line in the gross-to-net breakdown. */
export interface DeductionLine {
  label: string;
  amount: number; // annual amount in the profile currency
  kind: 'tax' | 'social' | 'pension' | 'benefit';
}

export interface PaycheckResult {
  region: Region;
  currency: CurrencyCode;
  annualGross: number;
  deductions: DeductionLine[];
  totalDeductions: number;
  annualNet: number;
  /** Net for one pay period at the chosen frequency. */
  perPeriodNet: number;
  /** True monthly-equivalent net income (annualNet / 12). */
  monthlyEquivalentNet: number;
  effectiveTaxRatePct: number;
  frequency: PayFrequency;
}

/* -------------------- US state tax + tax-advantaged --------------- */

/** A US state's income-tax treatment for the estimator. */
export interface StateTaxInfo {
  code: string; // two-letter, e.g. 'CA'
  name: string;
  /** Flat estimated effective rate (%). 0 for no-income-tax states. */
  ratePct: number;
  noIncomeTax: boolean;
}

/** Employer 401(k) match rule. */
export interface EmployerMatch {
  /** Match rate, e.g. 100 = dollar-for-dollar, 50 = 50 cents on the dollar. */
  matchRatePct: number;
  /** Employer matches contributions only up to this % of gross salary. */
  matchLimitPct: number;
}

/** Inputs for the US tax-advantaged bucket trackers. */
export interface TaxAdvantagedState {
  annualGross: number;
  contribution401kPct: number;
  employerMatch: EmployerMatch;
  hsaAnnual: number;
  fsaAnnual: number;
  /** ISO deadline used for the FSA "use-it-or-lose-it" warning. */
  fsaDeadline: string;
  iraContributed: number;
  /** 50+ unlocks the catch-up contribution limit. */
  age50Plus: boolean;
}

/* --------------------------- Forecasting --------------------------- */

export interface ForecastAssumptions {
  years: number; // horizon, up to 30
  monthlyNetIncome: number;
  monthlySpending: number;
  annualInflationPct: number;
  annualInvestmentYieldPct: number;
  startingNetWorth: number;
  startingLiquidCash: number;
}

export interface ForecastPoint {
  year: number;
  label: string;
  netWorth: number;
  liquidCash: number;
  /** Months of expenses covered by liquid cash at that point. */
  runwayMonths: number;
}

/* ----------------------------- FX ---------------------------------- */

/** Rates expressed relative to a single base currency. */
export interface FxRateTable {
  base: CurrencyCode;
  rates: Record<string, number>;
  fetchedAt: string;
  live: boolean;
}

/* --------------------------- Licensing ----------------------------- */

export type LicenseTier = 'free' | 'pro';

export interface LicenseState {
  tier: LicenseTier;
  key?: string;
  activatedAt?: string;
  holder?: string;
}

/* ------------------------- Household ------------------------------- */

export interface HouseholdMember {
  id: string;
  name: string;
  /** Default share of joint expenses, 0-100. */
  defaultSharePct: number;
}

export type ViewMode = 'individual' | 'household';
