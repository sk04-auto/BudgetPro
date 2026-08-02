/**
 * ------------------------------------------------------------------
 * FX / Multi-Currency Engine
 * Converts between native account currencies and a unified base
 * currency, with a static fallback table plus an optional live fetch.
 * Also computes foreign-exchange gain/loss on transferred assets.
 * ------------------------------------------------------------------
 */
import type { CurrencyCode, FxRateTable } from '@/types/finance';

/** Human metadata for supported currencies (symbol + label + decimals). */
export const CURRENCIES: Record<
  string,
  { symbol: string; name: string; decimals: number }
> = {
  USD: { symbol: '$', name: 'US Dollar', decimals: 2 },
  EUR: { symbol: '€', name: 'Euro', decimals: 2 },
  GBP: { symbol: '£', name: 'British Pound', decimals: 2 },
  CHF: { symbol: 'CHF', name: 'Swiss Franc', decimals: 2 },
  CAD: { symbol: 'CA$', name: 'Canadian Dollar', decimals: 2 },
  AUD: { symbol: 'A$', name: 'Australian Dollar', decimals: 2 },
  JPY: { symbol: '¥', name: 'Japanese Yen', decimals: 0 },
  SEK: { symbol: 'kr', name: 'Swedish Krona', decimals: 2 },
  NOK: { symbol: 'kr', name: 'Norwegian Krone', decimals: 2 },
  DKK: { symbol: 'kr', name: 'Danish Krone', decimals: 2 },
  PLN: { symbol: 'zł', name: 'Polish Złoty', decimals: 2 },
  MAD: { symbol: 'DH', name: 'Moroccan Dirham', decimals: 2 },
};

/**
 * Static fallback rates expressed as "1 USD = N units".
 * Used when no live provider is configured or a fetch fails, so the
 * app is always fully functional offline (important for the sandbox).
 */
export const FALLBACK_USD_RATES: Record<string, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  CHF: 0.88,
  CAD: 1.36,
  AUD: 1.52,
  JPY: 156.4,
  SEK: 10.5,
  NOK: 10.9,
  DKK: 6.86,
  PLN: 3.98,
  MAD: 9.95,
};

export function fallbackTable(base: CurrencyCode = 'USD'): FxRateTable {
  return rebaseTable(
    { base: 'USD', rates: FALLBACK_USD_RATES, fetchedAt: new Date().toISOString(), live: false },
    base,
  );
}

/** Re-express a USD-based table against any other base currency. */
export function rebaseTable(table: FxRateTable, base: CurrencyCode): FxRateTable {
  const baseInSource = table.rates[base] ?? 1;
  const rates: Record<string, number> = {};
  for (const [code, rate] of Object.entries(table.rates)) {
    rates[code] = rate / baseInSource;
  }
  return { base, rates, fetchedAt: table.fetchedAt, live: table.live };
}

/**
 * Convert an amount from one currency to another using a rate table.
 * The table's rates are "1 base = N units of code".
 */
export function convert(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  table: FxRateTable,
): number {
  if (from === to) return amount;
  const fromRate = table.rates[from];
  const toRate = table.rates[to];
  if (!fromRate || !toRate) return amount; // graceful passthrough on unknown code
  // amount(from) -> base -> to
  const inBase = amount / fromRate;
  return inBase * toRate;
}

/** Foreign-exchange gain/loss on a holding vs. its original cost basis. */
export function fxGainLoss(params: {
  nativeAmount: number;
  nativeCurrency: CurrencyCode;
  costBasisInBase: number;
  base: CurrencyCode;
  table: FxRateTable;
}): { currentInBase: number; gainLoss: number; gainLossPct: number } {
  const currentInBase = convert(
    params.nativeAmount,
    params.nativeCurrency,
    params.base,
    params.table,
  );
  const gainLoss = currentInBase - params.costBasisInBase;
  const gainLossPct =
    params.costBasisInBase !== 0 ? (gainLoss / params.costBasisInBase) * 100 : 0;
  return { currentInBase, gainLoss, gainLossPct };
}

/** Locale-aware currency formatting with sensible fallbacks. */
export function formatMoney(
  amount: number,
  currency: CurrencyCode = 'USD',
  opts: { compact?: boolean; signed?: boolean } = {},
): string {
  const decimals = CURRENCIES[currency]?.decimals ?? 2;
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      notation: opts.compact ? 'compact' : 'standard',
      minimumFractionDigits: opts.compact ? 0 : decimals,
      maximumFractionDigits: decimals,
      signDisplay: opts.signed ? 'exceptZero' : 'auto',
    }).format(amount);
  } catch {
    // Unknown ISO code — fall back to symbol + fixed decimals.
    const sym = CURRENCIES[currency]?.symbol ?? '';
    return `${sym}${amount.toFixed(decimals)}`;
  }
}

/**
 * Fetch live rates from an open provider (open.er-api.com shape).
 * Falls back to the static table on any error so callers never throw.
 */
export async function fetchLiveRates(
  base: CurrencyCode,
  apiUrl?: string,
): Promise<FxRateTable> {
  if (!apiUrl) return fallbackTable(base);
  try {
    const res = await fetch(`${apiUrl.replace(/\/$/, '')}/${base}`);
    if (!res.ok) throw new Error(`FX HTTP ${res.status}`);
    const json = (await res.json()) as { rates?: Record<string, number> };
    if (!json.rates) throw new Error('FX payload missing rates');
    return { base, rates: json.rates, fetchedAt: new Date().toISOString(), live: true };
  } catch {
    return fallbackTable(base);
  }
}
