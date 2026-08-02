/**
 * ------------------------------------------------------------------
 * Dual-Region Tax & Paycheck Engine (US W-2/1099 + UK/EU PAYE)
 *
 * DISCLAIMER: These are simplified ESTIMATES for budgeting purposes,
 * using representative 2024/25 brackets. They are NOT tax advice and
 * omit credits, allowances, and edge cases. Always confirm with a
 * qualified professional or official calculator before filing.
 * ------------------------------------------------------------------
 */
import type {
  CurrencyCode,
  DeductionLine,
  EuCountry,
  PaycheckResult,
  PayFrequency,
  TaxProfile,
  UsFilingStatus,
} from '@/types/finance';

/* ---------------------- Shared helpers ----------------------------- */

interface Bracket {
  upTo: number; // upper bound of the band (Infinity for the top band)
  rate: number; // marginal rate as a decimal
}

/** Apply a progressive bracket set to a (taxable) income figure. */
function progressiveTax(taxable: number, brackets: Bracket[]): number {
  let tax = 0;
  let lower = 0;
  for (const b of brackets) {
    if (taxable <= lower) break;
    const slice = Math.min(taxable, b.upTo) - lower;
    if (slice > 0) tax += slice * b.rate;
    lower = b.upTo;
  }
  return tax;
}

export const PERIODS_PER_YEAR: Record<PayFrequency, number> = {
  weekly: 52,
  biweekly: 26,
  semimonthly: 24,
  monthly: 12,
  annual: 1,
};

/* =========================== UNITED STATES ========================= */

// 2024 federal brackets (approx.), keyed by filing status.
const US_FEDERAL_BRACKETS: Record<UsFilingStatus, Bracket[]> = {
  single: [
    { upTo: 11600, rate: 0.1 },
    { upTo: 47150, rate: 0.12 },
    { upTo: 100525, rate: 0.22 },
    { upTo: 191950, rate: 0.24 },
    { upTo: 243725, rate: 0.32 },
    { upTo: 609350, rate: 0.35 },
    { upTo: Infinity, rate: 0.37 },
  ],
  married_joint: [
    { upTo: 23200, rate: 0.1 },
    { upTo: 94300, rate: 0.12 },
    { upTo: 201050, rate: 0.22 },
    { upTo: 383900, rate: 0.24 },
    { upTo: 487450, rate: 0.32 },
    { upTo: 731200, rate: 0.35 },
    { upTo: Infinity, rate: 0.37 },
  ],
  married_separate: [
    { upTo: 11600, rate: 0.1 },
    { upTo: 47150, rate: 0.12 },
    { upTo: 100525, rate: 0.22 },
    { upTo: 191950, rate: 0.24 },
    { upTo: 243725, rate: 0.32 },
    { upTo: 365600, rate: 0.35 },
    { upTo: Infinity, rate: 0.37 },
  ],
  head_of_household: [
    { upTo: 16550, rate: 0.1 },
    { upTo: 63100, rate: 0.12 },
    { upTo: 100500, rate: 0.22 },
    { upTo: 191950, rate: 0.24 },
    { upTo: 243700, rate: 0.32 },
    { upTo: 609350, rate: 0.35 },
    { upTo: Infinity, rate: 0.37 },
  ],
};

const US_STANDARD_DEDUCTION: Record<UsFilingStatus, number> = {
  single: 14600,
  married_joint: 29200,
  married_separate: 14600,
  head_of_household: 21900,
};

// FICA 2024 constants.
const SS_WAGE_BASE = 168600;
const SS_RATE = 0.062;
const MEDICARE_RATE = 0.0145;
const MEDICARE_ADDL_RATE = 0.009; // over $200k (single-ish threshold used as estimate)
const MEDICARE_ADDL_THRESHOLD = 200000;

/** US gross-to-net estimate for W-2 or 1099 workers. */
function estimateUsPaycheck(
  gross: number,
  opts: {
    filingStatus: UsFilingStatus;
    state: string;
    stateTaxRatePct: number;
    employmentType: 'w2' | '1099';
    retirement401kPct: number;
    hsaFsaAnnual: number;
  },
): DeductionLine[] {
  const lines: DeductionLine[] = [];

  // Pre-tax deductions reduce federal/state taxable income.
  const pretax401k = gross * (opts.retirement401kPct / 100);
  const hsaFsa = Math.max(0, opts.hsaFsaAnnual);
  const preTaxTotal = pretax401k + hsaFsa;

  const federalTaxable = Math.max(
    0,
    gross - preTaxTotal - US_STANDARD_DEDUCTION[opts.filingStatus],
  );
  const federalTax = progressiveTax(federalTaxable, US_FEDERAL_BRACKETS[opts.filingStatus]);

  const stateTaxable = Math.max(0, gross - preTaxTotal);
  const stateTax = stateTaxable * (opts.stateTaxRatePct / 100);

  // FICA. 1099 contractors pay both halves (self-employment tax).
  const ficaMultiplier = opts.employmentType === '1099' ? 2 : 1;
  const socialSecurity = Math.min(gross, SS_WAGE_BASE) * SS_RATE * ficaMultiplier;
  let medicare = gross * MEDICARE_RATE * ficaMultiplier;
  if (gross > MEDICARE_ADDL_THRESHOLD) {
    medicare += (gross - MEDICARE_ADDL_THRESHOLD) * MEDICARE_ADDL_RATE;
  }

  lines.push({ label: 'Federal Income Tax', amount: federalTax, kind: 'tax' });
  lines.push({
    label: `State Tax (${opts.state || 'flat'})`,
    amount: stateTax,
    kind: 'tax',
  });
  lines.push({
    label: opts.employmentType === '1099' ? 'Social Security (SE)' : 'Social Security',
    amount: socialSecurity,
    kind: 'social',
  });
  lines.push({
    label: opts.employmentType === '1099' ? 'Medicare (SE)' : 'Medicare',
    amount: medicare,
    kind: 'social',
  });
  if (pretax401k > 0)
    lines.push({ label: '401(k) Contribution', amount: pretax401k, kind: 'pension' });
  if (hsaFsa > 0) lines.push({ label: 'HSA / FSA', amount: hsaFsa, kind: 'benefit' });

  return lines;
}

/* ============================ UNITED KINGDOM ====================== */

// 2024/25 England & NI income-tax bands (personal allowance £12,570).
const UK_PERSONAL_ALLOWANCE = 12570;
const UK_BANDS: Bracket[] = [
  { upTo: 50270, rate: 0.2 }, // basic
  { upTo: 125140, rate: 0.4 }, // higher
  { upTo: Infinity, rate: 0.45 }, // additional
];

function estimateUkPaycheck(gross: number, pensionPct: number): DeductionLine[] {
  const pension = gross * (pensionPct / 100);
  const taxableBase = Math.max(0, gross - pension);

  // Personal allowance tapers away by £1 for every £2 over £100k.
  let allowance = UK_PERSONAL_ALLOWANCE;
  if (taxableBase > 100000) {
    allowance = Math.max(0, UK_PERSONAL_ALLOWANCE - (taxableBase - 100000) / 2);
  }
  const taxable = Math.max(0, taxableBase - allowance);
  const incomeTax = progressiveTax(taxable + allowance, UK_BANDS) - progressiveTax(allowance, UK_BANDS);

  // Class 1 National Insurance (employee): 8% between PT and UEL, 2% above.
  const NI_PT = 12570;
  const NI_UEL = 50270;
  let ni = 0;
  if (gross > NI_PT) ni += (Math.min(gross, NI_UEL) - NI_PT) * 0.08;
  if (gross > NI_UEL) ni += (gross - NI_UEL) * 0.02;

  const lines: DeductionLine[] = [
    { label: 'Income Tax (PAYE)', amount: Math.max(0, incomeTax), kind: 'tax' },
    { label: 'National Insurance', amount: ni, kind: 'social' },
  ];
  if (pension > 0)
    lines.push({ label: 'Pension (auto-enrolment)', amount: pension, kind: 'pension' });
  return lines;
}

/* ============================ EUROZONE ============================ */

/**
 * Highly simplified progressive income tax + a blended employee social
 * security rate per country. Enough for realistic budgeting estimates.
 */
const EU_CONFIG: Record<
  EuCountry,
  { brackets: Bracket[]; socialRate: number; socialLabel: string }
> = {
  FR: {
    brackets: [
      { upTo: 11294, rate: 0 },
      { upTo: 28797, rate: 0.11 },
      { upTo: 82341, rate: 0.3 },
      { upTo: 177106, rate: 0.41 },
      { upTo: Infinity, rate: 0.45 },
    ],
    socialRate: 0.22,
    socialLabel: 'Sécurité Sociale',
  },
  DE: {
    brackets: [
      { upTo: 11604, rate: 0 },
      { upTo: 66760, rate: 0.24 }, // blended progressive zone estimate
      { upTo: 277825, rate: 0.42 },
      { upTo: Infinity, rate: 0.45 },
    ],
    socialRate: 0.2,
    socialLabel: 'Sozialversicherung',
  },
  NL: {
    brackets: [
      { upTo: 38098, rate: 0.3697 },
      { upTo: 75518, rate: 0.3697 },
      { upTo: Infinity, rate: 0.495 },
    ],
    socialRate: 0.0, // folded into box-1 rates above
    socialLabel: 'Premies',
  },
  IE: {
    brackets: [
      { upTo: 42000, rate: 0.2 },
      { upTo: Infinity, rate: 0.4 },
    ],
    socialRate: 0.09, // PRSI + USC blended estimate
    socialLabel: 'PRSI + USC',
  },
  ES: {
    brackets: [
      { upTo: 12450, rate: 0.19 },
      { upTo: 20200, rate: 0.24 },
      { upTo: 35200, rate: 0.3 },
      { upTo: 60000, rate: 0.37 },
      { upTo: 300000, rate: 0.45 },
      { upTo: Infinity, rate: 0.47 },
    ],
    socialRate: 0.0635,
    socialLabel: 'Seguridad Social',
  },
};

function estimateEuPaycheck(
  gross: number,
  country: EuCountry,
  pensionPct: number,
): DeductionLine[] {
  const cfg = EU_CONFIG[country];
  const pension = gross * (pensionPct / 100);
  const social = gross * cfg.socialRate;
  const taxable = Math.max(0, gross - pension - social);
  const incomeTax = progressiveTax(taxable, cfg.brackets);

  const lines: DeductionLine[] = [
    { label: 'Income Tax', amount: incomeTax, kind: 'tax' },
    { label: cfg.socialLabel, amount: social, kind: 'social' },
  ];
  if (pension > 0)
    lines.push({ label: 'Pension', amount: pension, kind: 'pension' });
  return lines;
}

/* ===================== Public entry point ========================= */

const REGION_CURRENCY: Record<string, CurrencyCode> = {
  US: 'USD',
  UK: 'GBP',
  FR: 'EUR',
  DE: 'EUR',
  NL: 'EUR',
  IE: 'EUR',
  ES: 'EUR',
};

/** Compute a full gross-to-net paycheck breakdown from a TaxProfile. */
export function estimatePaycheck(profile: TaxProfile): PaycheckResult {
  let lines: DeductionLine[];
  let currency: CurrencyCode;

  if (profile.region === 'US') {
    currency = 'USD';
    lines = estimateUsPaycheck(profile.annualGross, {
      filingStatus: profile.filingStatus,
      state: profile.state,
      stateTaxRatePct: profile.stateTaxRatePct,
      employmentType: profile.employmentType,
      retirement401kPct: profile.retirement401kPct,
      hsaFsaAnnual: profile.hsaFsaAnnual,
    });
  } else if (profile.country === 'UK') {
    currency = 'GBP';
    lines = estimateUkPaycheck(profile.annualGross, profile.pensionPct);
  } else {
    // profile.country is EuCountry here (UK handled above), but TS keeps the
    // 'UK' member in the union type — narrow it explicitly for the EU engine.
    const euCountry = profile.country as EuCountry;
    currency = REGION_CURRENCY[euCountry] ?? 'EUR';
    lines = estimateEuPaycheck(profile.annualGross, euCountry, profile.pensionPct);
  }

  const totalDeductions = lines.reduce((s, l) => s + l.amount, 0);
  const annualNet = Math.max(0, profile.annualGross - totalDeductions);
  const periods = PERIODS_PER_YEAR[profile.payFrequency];
  const region = profile.region;

  return {
    region,
    currency,
    annualGross: profile.annualGross,
    deductions: lines,
    totalDeductions,
    annualNet,
    perPeriodNet: annualNet / periods,
    monthlyEquivalentNet: annualNet / 12,
    effectiveTaxRatePct:
      profile.annualGross > 0 ? (totalDeductions / profile.annualGross) * 100 : 0,
    frequency: profile.payFrequency,
  };
}

/* ---------------------- VAT / Sales Tax ---------------------------- */

/** Standard indirect-tax rates used by the VAT/Sales-tax tracker. */
export const INDIRECT_TAX_RATES: Record<string, { label: string; rate: number }> = {
  'US-CA': { label: 'CA Sales Tax', rate: 0.0725 },
  'US-NY': { label: 'NY Sales Tax', rate: 0.08875 },
  'US-TX': { label: 'TX Sales Tax', rate: 0.0625 },
  UK: { label: 'UK VAT', rate: 0.2 },
  FR: { label: 'FR TVA', rate: 0.2 },
  DE: { label: 'DE MwSt', rate: 0.19 },
  NL: { label: 'NL BTW', rate: 0.21 },
  IE: { label: 'IE VAT', rate: 0.23 },
  ES: { label: 'ES IVA', rate: 0.21 },
};

/**
 * Split a gross (tax-inclusive) amount into net + tax components.
 * Used by the freelancer VAT/sales-tax tracker on imported expenses.
 */
export function extractIndirectTax(
  grossInclusive: number,
  rateKey: keyof typeof INDIRECT_TAX_RATES,
): { net: number; tax: number; rate: number; label: string } {
  const cfg = INDIRECT_TAX_RATES[rateKey] ?? { label: 'Tax', rate: 0 };
  const net = grossInclusive / (1 + cfg.rate);
  return { net, tax: grossInclusive - net, rate: cfg.rate, label: cfg.label };
}
