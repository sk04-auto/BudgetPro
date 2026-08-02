/**
 * ------------------------------------------------------------------
 * US state income-tax reference + federal contribution limits.
 * Rates are simplified representative EFFECTIVE estimates for
 * budgeting — not exact bracketed liabilities. No-income-tax states
 * are explicitly flagged so the estimator applies 0%.
 * ------------------------------------------------------------------
 */
import type { StateTaxInfo } from '@/types/finance';

/** The nine states with no broad personal income tax. */
export const ZERO_TAX_STATES = ['AK', 'FL', 'NV', 'NH', 'SD', 'TN', 'TX', 'WA', 'WY'];

/** Representative effective state income-tax rate (%) for a mid-high earner. */
const RATE: Record<string, number> = {
  AL: 4.5, AR: 4.4, AZ: 2.5, CA: 9.3, CO: 4.4, CT: 5.5, DC: 8.5, DE: 5.2,
  GA: 5.4, HI: 8.0, IA: 5.7, ID: 5.8, IL: 4.95, IN: 3.15, KS: 5.2, KY: 4.5,
  LA: 4.25, MA: 5.0, MD: 5.5, ME: 6.75, MI: 4.25, MN: 7.85, MO: 4.8, MS: 4.7,
  MT: 5.9, NC: 4.5, ND: 1.95, NE: 5.2, NJ: 6.37, NM: 4.9, NY: 6.85, OH: 3.5,
  OK: 4.75, OR: 8.75, PA: 3.07, RI: 4.75, SC: 6.4, UT: 4.65, VA: 5.75,
  VT: 6.6, WI: 5.3, WV: 5.12,
};

const NAME: Record<string, string> = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California',
  CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'Washington D.C.',
  FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois',
  IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana',
  ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan',
  MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana',
  NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey',
  NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota',
  OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania',
  RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota',
  TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia',
  WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
};

/** All states, sorted by name, with resolved rates + no-tax flags. */
export const US_STATES: StateTaxInfo[] = Object.keys(NAME)
  .map((code) => {
    const noIncomeTax = ZERO_TAX_STATES.includes(code);
    return {
      code,
      name: NAME[code],
      ratePct: noIncomeTax ? 0 : (RATE[code] ?? 5),
      noIncomeTax,
    };
  })
  .sort((a, b) => a.name.localeCompare(b.name));

export function stateInfo(code: string): StateTaxInfo {
  return (
    US_STATES.find((s) => s.code === code) ?? {
      code,
      name: code,
      ratePct: 5,
      noIncomeTax: false,
    }
  );
}

/* ------------------ Federal contribution limits (2024) ------------ */
export const US_LIMITS = {
  ira: 7000,
  iraCatchUp: 8000, // 50+
  hsaSelf: 4150,
  hsaFamily: 8300,
  fsa: 3200,
  employee401k: 23000,
} as const;
