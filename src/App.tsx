/**
 * ------------------------------------------------------------------
 * App shell — top navigation, theme + currency + view controls,
 * the freemium sandbox banner and the license gate.
 * ------------------------------------------------------------------
 */
import { useState } from 'react';
import {
  Calculator,
  Crown,
  Database,
  LayoutDashboard,
  ListPlus,
  Lock,
  Palette,
  RefreshCw,
  RotateCcw,
  Trash2,
  TrendingDown,
  Upload,
  Users,
  Wallet2,
} from 'lucide-react';
import { useBudget } from '@/context/BudgetContext';
import { Dashboard } from '@/components/Dashboard';
import { Ledger } from '@/components/Ledger';
import { PaycheckCalculator } from '@/components/PaycheckCalculator';
import { DebtEngine } from '@/components/DebtEngine';
import { LicenseGate } from '@/components/LicenseGate';
import { ImportPanel } from '@/components/ImportPanel';
import { CURRENCIES } from '@/lib/currency';
import type { CurrencyCode, ThemeName } from '@/types/finance';

type Tab = 'dashboard' | 'ledger' | 'paycheck' | 'debt' | 'import';

const TABS: { id: Tab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'ledger', label: 'Ledger', icon: ListPlus },
  { id: 'paycheck', label: 'Paycheck', icon: Calculator },
  { id: 'debt', label: 'Debt Engine', icon: TrendingDown },
  { id: 'import', label: 'Import', icon: Upload },
];

const THEMES: { id: ThemeName; label: string; swatch: string }[] = [
  { id: 'midnight', label: 'Midnight Pro', swatch: '#10b981' },
  { id: 'cloud', label: 'Cloud White', swatch: '#0891b2' },
  { id: 'rose', label: 'Rose Quartz', swatch: '#e11d74' },
  { id: 'forest', label: 'Forest Dark', swatch: '#84cc82' },
];

export default function App() {
  const {
    theme,
    setTheme,
    viewMode,
    setViewMode,
    baseCurrency,
    setBaseCurrency,
    isPro,
    refreshRates,
    fx,
    resetSandbox,
    clearAll,
    licenseGateOpen,
    openLicenseGate,
    closeLicenseGate,
  } = useBudget();
  const [tab, setTab] = useState<Tab>('dashboard');
  const [themeOpen, setThemeOpen] = useState(false);
  const [dataOpen, setDataOpen] = useState(false);

  return (
    <div className="min-h-screen bg-bg text-text">
      {/* -------- Header -------- */}
      <header className="sticky top-0 z-30 border-b bg-surface/80 backdrop-blur-lg">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-primary-fg shadow-glow">
              <Wallet2 size={20} />
            </span>
            <div className="leading-tight">
              <div className="font-semibold tracking-tight">
                BudgetPro <span className="text-primary">Ultimate</span>
              </div>
              <div className="text-[11px] text-muted">Cross-border wealth OS</div>
            </div>
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            {/* View mode */}
            <button
              className="btn-ghost px-3 py-2"
              onClick={() => setViewMode(viewMode === 'individual' ? 'household' : 'individual')}
              title="Toggle individual / household view"
            >
              <Users size={16} />
              <span className="hidden sm:inline">
                {viewMode === 'household' ? 'Household' : 'Individual'}
              </span>
            </button>

            {/* Base currency */}
            <select
              className="input w-auto py-2"
              value={baseCurrency}
              onChange={(e) => setBaseCurrency(e.target.value as CurrencyCode)}
              aria-label="Base currency"
            >
              {Object.keys(CURRENCIES).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <button
              className="btn-ghost p-2"
              onClick={refreshRates}
              title={fx.live ? 'Live rates active' : 'Refresh FX rates'}
            >
              <RefreshCw size={16} className={fx.live ? 'text-positive' : ''} />
            </button>

            {/* Theme menu */}
            <div className="relative">
              <button
                className="btn-ghost p-2"
                onClick={() => setThemeOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={themeOpen}
                title="Change theme"
              >
                <Palette size={16} />
              </button>
              {themeOpen && (
                <div
                  className="absolute right-0 mt-2 w-48 rounded-xl border bg-surface p-1.5 shadow-card"
                  role="menu"
                  onMouseLeave={() => setThemeOpen(false)}
                >
                  {THEMES.map((t) => (
                    <button
                      key={t.id}
                      role="menuitemradio"
                      aria-checked={theme === t.id}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm ${
                        theme === t.id ? 'bg-surface-2' : 'hover:bg-surface-2'
                      }`}
                      onClick={() => {
                        setTheme(t.id);
                        setThemeOpen(false);
                      }}
                    >
                      <span
                        className="h-4 w-4 rounded-full ring-1 ring-border"
                        style={{ background: t.swatch }}
                      />
                      {t.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Data menu */}
            <div className="relative">
              <button
                className="btn-ghost p-2"
                onClick={() => setDataOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={dataOpen}
                title="Data"
              >
                <Database size={16} />
              </button>
              {dataOpen && (
                <div
                  className="absolute right-0 mt-2 w-56 rounded-xl border bg-surface p-1.5 shadow-card"
                  role="menu"
                  onMouseLeave={() => setDataOpen(false)}
                >
                  <button
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm hover:bg-surface-2"
                    onClick={() => {
                      if (confirm('Replace everything with the January demo data?')) resetSandbox();
                      setDataOpen(false);
                    }}
                  >
                    <RotateCcw size={15} /> Reset to demo data
                  </button>
                  <button
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-negative hover:bg-surface-2"
                    onClick={() => {
                      if (confirm('Clear ALL data and start empty? This cannot be undone.')) clearAll();
                      setDataOpen(false);
                    }}
                  >
                    <Trash2 size={15} /> Start empty (clear all)
                  </button>
                  <p className="px-2.5 py-1.5 text-[11px] text-muted">
                    Your data is saved in this browser only.
                  </p>
                </div>
              )}
            </div>

            {/* Pro badge / activate */}
            {isPro ? (
              <span className="chip !text-primary">
                <Crown size={13} /> Pro
              </span>
            ) : (
              <button className="btn-primary px-3 py-2" onClick={openLicenseGate}>
                <Crown size={16} />
                <span className="hidden sm:inline">Activate Pro</span>
              </button>
            )}
          </div>

          {/* -------- Nav tabs -------- */}
          <nav className="w-full" aria-label="Primary">
            <div className="flex gap-1 overflow-x-auto">
              {TABS.map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
                      tab === t.id
                        ? 'bg-primary/15 text-primary'
                        : 'text-muted hover:bg-surface-2 hover:text-text'
                    }`}
                    onClick={() => setTab(t.id)}
                    aria-current={tab === t.id ? 'page' : undefined}
                  >
                    <Icon size={16} />
                    {t.label}
                  </button>
                );
              })}
            </div>
          </nav>
        </div>
      </header>

      {/* -------- View-only (free tier) banner -------- */}
      {!isPro && (
        <div className="border-b border-warning/30 bg-warning/10">
          <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-2 text-sm">
            <Lock size={14} className="shrink-0 text-warning" />
            <span className="text-muted">
              <strong className="text-text">View-only preview</strong> — explore everything with the
              demo data. Activate your license to add & edit your own data and save it.
            </span>
            <button
              className="ml-auto shrink-0 text-sm font-medium text-primary hover:underline"
              onClick={openLicenseGate}
            >
              Activate →
            </button>
          </div>
        </div>
      )}

      {/* -------- Main -------- */}
      <main className="mx-auto max-w-7xl px-4 py-6">
        {tab === 'dashboard' && <Dashboard />}
        {tab === 'ledger' && <Ledger />}
        {tab === 'paycheck' && <PaycheckCalculator />}
        {tab === 'debt' && <DebtEngine />}
        {tab === 'import' && <ImportPanel />}
      </main>

      {licenseGateOpen && <LicenseGate onClose={closeLicenseGate} />}
    </div>
  );
}
