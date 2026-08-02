/**
 * ------------------------------------------------------------------
 * Smart Import Engine (CSV / OFX / QFX)
 * Parses common bank-export formats and applies a regex-based,
 * "ML-style" auto-categoriser that scores payee strings against a
 * ruleset. Returns draft transactions for user confirmation.
 * ------------------------------------------------------------------
 */
import type { CategoryGroup, CurrencyCode } from '@/types/finance';

export interface ImportedRow {
  date: string;
  payee: string;
  amount: number;
  currency: CurrencyCode;
  suggestedCategory: string;
  suggestedGroup: CategoryGroup;
  confidence: number; // 0-1
}

/** Ordered rules: first strong match wins. Weight acts as confidence. */
interface CategoryRule {
  pattern: RegExp;
  category: string;
  group: CategoryGroup;
  weight: number;
}

const RULES: CategoryRule[] = [
  { pattern: /\b(rent|landlord|mortgage|wohnung|loyer)\b/i, category: 'Housing', group: 'fixed', weight: 0.95 },
  { pattern: /\b(uber|lyft|bolt|sncf|transport|metro|shell|bp|total|fuel|gas station)\b/i, category: 'Transport', group: 'variable', weight: 0.9 },
  { pattern: /\b(tesco|aldi|lidl|carrefour|whole foods|kroger|grocery|supermarket|mercadona)\b/i, category: 'Groceries', group: 'variable', weight: 0.92 },
  { pattern: /\b(netflix|spotify|disney|prime|patreon|subscription|abo)\b/i, category: 'Subscriptions', group: 'fixed', weight: 0.9 },
  { pattern: /\b(starbucks|costa|pret|restaurant|mcdonald|kfc|dining|cafe|deliveroo|just eat)\b/i, category: 'Dining Out', group: 'variable', weight: 0.85 },
  { pattern: /\b(edf|octopus|electric|water|gas bill|utility|internet|vodafone|orange|comcast)\b/i, category: 'Utilities', group: 'fixed', weight: 0.9 },
  { pattern: /\b(salary|payroll|paye|gehalt|salaire|deposit|dividend)\b/i, category: 'Income', group: 'income', weight: 0.95 },
  { pattern: /\b(vanguard|fidelity|etf|brokerage|invest|trading212|degiro)\b/i, category: 'Investments', group: 'investment', weight: 0.88 },
  { pattern: /\b(amazon|ebay|zalando|shop|store|target|walmart)\b/i, category: 'Shopping', group: 'variable', weight: 0.7 },
];

/** Score a payee string against the ruleset. */
export function categorize(payee: string): {
  category: string;
  group: CategoryGroup;
  confidence: number;
} {
  for (const rule of RULES) {
    if (rule.pattern.test(payee)) {
      return { category: rule.category, group: rule.group, confidence: rule.weight };
    }
  }
  return { category: 'Uncategorized', group: 'variable', confidence: 0.2 };
}

/** Robust-ish CSV splitter that respects simple double-quoted fields. */
function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

/**
 * Parse a CSV bank export. Auto-detects Date / Payee / Amount columns
 * from a header row using fuzzy header names.
 */
export function parseCsv(text: string, currency: CurrencyCode = 'USD'): ImportedRow[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length);
  if (!lines.length) return [];

  const header = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const dateIdx = header.findIndex((h) => /date|posted/.test(h));
  const payeeIdx = header.findIndex((h) => /payee|description|name|memo|details/.test(h));
  const amountIdx = header.findIndex((h) => /amount|value|debit|credit/.test(h));

  const rows: ImportedRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    const payee = cols[payeeIdx >= 0 ? payeeIdx : 1] ?? 'Unknown';
    const rawAmount = cols[amountIdx >= 0 ? amountIdx : 2] ?? '0';
    const amount = parseFloat(rawAmount.replace(/[^0-9.\-]/g, '')) || 0;
    const date = normalizeDate(cols[dateIdx >= 0 ? dateIdx : 0] ?? '');
    const cat = categorize(payee);
    rows.push({
      date,
      payee,
      amount,
      currency,
      suggestedCategory: cat.category,
      suggestedGroup: cat.group,
      confidence: cat.confidence,
    });
  }
  return rows;
}

/**
 * Parse OFX / QFX (SGML-ish) exports by scraping <STMTTRN> blocks.
 * Works for both the North-American QFX and European OFX dialects.
 */
export function parseOfx(text: string, currency: CurrencyCode = 'USD'): ImportedRow[] {
  const rows: ImportedRow[] = [];
  const blocks = text.match(/<STMTTRN>[\s\S]*?<\/STMTTRN>/gi) ?? [];
  const field = (block: string, tag: string) =>
    block.match(new RegExp(`<${tag}>([^<\r\n]+)`, 'i'))?.[1]?.trim() ?? '';

  for (const block of blocks) {
    const payee = field(block, 'NAME') || field(block, 'MEMO') || 'Unknown';
    const amount = parseFloat(field(block, 'TRNAMT')) || 0;
    const rawDate = field(block, 'DTPOSTED'); // YYYYMMDD...
    const date = rawDate
      ? `${rawDate.slice(0, 4)}-${rawDate.slice(4, 6)}-${rawDate.slice(6, 8)}`
      : new Date().toISOString().slice(0, 10);
    const cat = categorize(payee);
    rows.push({
      date,
      payee,
      amount,
      currency,
      suggestedCategory: cat.category,
      suggestedGroup: cat.group,
      confidence: cat.confidence,
    });
  }
  return rows;
}

/** Best-effort date normaliser to ISO YYYY-MM-DD. */
function normalizeDate(raw: string): string {
  const cleaned = raw.trim();
  const iso = cleaned.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const dmy = cleaned.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})/);
  if (dmy) {
    const [, d, m, y] = dmy;
    const year = y.length === 2 ? `20${y}` : y;
    return `${year}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  return new Date().toISOString().slice(0, 10);
}

/** Dispatch on file extension / content sniffing. */
export function smartImport(
  filename: string,
  content: string,
  currency: CurrencyCode = 'USD',
): ImportedRow[] {
  if (/\.(ofx|qfx)$/i.test(filename) || /<STMTTRN>/i.test(content)) {
    return parseOfx(content, currency);
  }
  return parseCsv(content, currency);
}
