# BudgetPro Ultimate

An elite, cross-border personal finance & zero-based wealth management app for the **US and Europe** — built with **React 18 + TypeScript + Vite + Tailwind CSS + Lucide + Recharts + Supabase**.

Zero-based envelope budgeting, multi-currency accounts, dual-region tax & paycheck estimation, debt-payoff simulation, and a 30-year cash-flow forecast in one clean, themeable interface.

---

## ✨ Features

| Area | What's included |
|------|-----------------|
| **Zero-Based Budgeting** | "Every dollar/euro/pound has a job", live *Available to Assign*, envelope tracking with rollover. |
| **Double-Counting Guards** | Internal transfers and pay-in-full credit-card payments are excluded from the monthly burn rate. |
| **Dual-Region Tax** | US W-2/1099 (Federal, State, FICA, 401k, HSA/FSA) + UK PAYE/NI + EU (FR/DE/NL/IE/ES) income tax & social security. |
| **Multi-Currency FX** | Native account currencies unified into a base currency; live rates with an offline fallback; FX gain/loss on holdings. |
| **Debt Engine** | Snowball vs. Avalanche side-by-side, payoff timeline, interest saved, debt-free date. |
| **30-Year Forecast** | Net worth, cash runway and 4%-rule retirement readiness with inflation & yield sliders. |
| **Smart Import** | CSV / OFX / QFX parser with regex "ML-style" auto-categorisation. |
| **Sinking Funds** | Goal tracking with auto-calculated required monthly contribution. |
| **Themes** | Midnight Pro · Cloud White · Rose Quartz · Forest Dark (CSS-variable driven). |
| **Freemium + License Gate** | January sandbox for free; Pro unlock via `BPRO-XXXX-XXXX-XXXX` (Supabase-verified). |

---

## 🗂 Project structure

```
budgetpro-ultimate/
├── database/
│   └── schema.sql              # Postgres schema + RLS + verify_license() RPC
├── src/
│   ├── types/finance.ts        # All domain interfaces
│   ├── lib/
│   │   ├── currency.ts         # FX engine + formatting
│   │   ├── tax.ts              # US / UK / EU gross-to-net + VAT/sales tax
│   │   ├── debt.ts            # Snowball / Avalanche simulator
│   │   ├── forecast.ts        # 30-year wealth projection
│   │   ├── import.ts          # CSV/OFX auto-categoriser
│   │   └── supabase.ts        # Client + license verification
│   ├── context/BudgetContext.tsx   # State manager + zero-based selectors
│   ├── data/sandbox.ts        # January seed dataset
│   ├── components/
│   │   ├── Dashboard.tsx      # KPI bar, envelopes, accounts, forecast
│   │   ├── PaycheckCalculator.tsx
│   │   ├── DebtEngine.tsx
│   │   ├── LicenseGate.tsx
│   │   ├── ImportPanel.tsx
│   │   └── ui.tsx             # Card / KpiCard / Progress / Field primitives
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css             # Theme tokens (4 themes)
└── (vite / tailwind / tsconfig configs)
```

---

## 🚀 Getting started

> Requires **Node.js 18+**.

```bash
cd budgetpro-ultimate
npm install
npm run dev          # http://localhost:5173
```

The app runs **fully offline** in sandbox mode (static FX rates + local license check) — no keys required to explore.

### Optional: connect Supabase

1. Copy env: `cp .env.example .env` and fill `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`.
2. Run `database/schema.sql` in the Supabase SQL editor (creates tables, RLS, and the `verify_license` RPC).
3. Restart `npm run dev`. License keys are now verified against your backend.

### Optional: live FX rates

Set `VITE_FX_API_URL=https://open.er-api.com/v6/latest` in `.env`. Without it, the bundled fallback table is used.

---

## 🔑 Sandbox demo license key

```
BPRO-DEMO-2024-PROX
```

Works both offline (checksum) and with Supabase (seeded in `schema.sql`).

---

## 🔒 Security notes

- **RLS-first**: every table denies by default; users only see their own rows (household members get read-only sharing via `household_members`).
- **No secrets in the client**: only `VITE_*` values are bundled. Plaid / Nordigen / Tink secrets belong in Supabase **Edge Functions**, never the frontend.
- License verification runs through a `security definer` RPC that claims the key and flips the profile tier server-side.

---

## ⚠️ Disclaimer

Tax and paycheck figures are **simplified estimates for budgeting only**, using representative 2024/25 brackets. They are **not tax or financial advice**. Always confirm with an official calculator or a qualified professional.
