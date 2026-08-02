/**
 * Small, accessible presentational primitives shared across screens.
 * v2 adds glassmorphism cards, ambient-glow KPI tiles, an animated SVG
 * progress ring, a 2-tone micro progress bar, and a shared dark chart
 * tooltip style.
 */
import type { CSSProperties, ReactNode } from 'react';
import { type LucideIcon, TrendingDown, TrendingUp } from 'lucide-react';

export function Card({
  children,
  className = '',
  glow = false,
  interactive = false,
  onClick,
}: {
  children: ReactNode;
  className?: string;
  glow?: boolean;
  interactive?: boolean;
  onClick?: () => void;
}) {
  return (
    <div
      className={`card animate-fade-in ${glow ? 'shadow-glow' : ''} ${
        interactive ? 'interactive cursor-pointer' : ''
      } ${className}`}
      onClick={onClick}
    >
      {children}
    </div>
  );
}

export function SectionTitle({
  icon: Icon,
  title,
  subtitle,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="flex items-center gap-3">
        {Icon && (
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/15 text-primary">
            <Icon size={18} aria-hidden />
          </span>
        )}
        <div>
          <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
          {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

type Tone = 'primary' | 'positive' | 'negative' | 'accent' | 'warning' | 'indigo';

const TONE_TEXT: Record<Tone, string> = {
  primary: 'text-primary',
  positive: 'text-positive',
  negative: 'text-negative',
  accent: 'text-accent',
  warning: 'text-warning',
  indigo: 'text-indigo',
};
const TONE_RGB: Record<Tone, string> = {
  primary: 'var(--c-primary)',
  positive: 'var(--c-positive)',
  negative: 'var(--c-negative)',
  accent: 'var(--c-accent)',
  warning: 'var(--c-warning)',
  indigo: 'var(--c-indigo)',
};

export function KpiCard({
  label,
  value,
  sub,
  deltaPct,
  icon: Icon,
  tone = 'primary',
}: {
  label: string;
  value: string;
  sub?: string;
  deltaPct?: number;
  icon?: LucideIcon;
  tone?: Tone;
}) {
  const up = (deltaPct ?? 0) >= 0;
  return (
    <div className="card interactive overflow-hidden p-4">
      {/* Ambient glow tinted to the metric's tone. */}
      <span
        className="glow"
        style={{ background: `radial-gradient(circle at 50% 120%, rgb(${TONE_RGB[tone]} / 0.55), transparent 70%)` }}
      />
      <div className="relative z-10">
        <div className="flex items-center justify-between">
          <span className="chip">{label}</span>
          {Icon && <Icon size={16} className={`${TONE_TEXT[tone]} opacity-80`} aria-hidden />}
        </div>
        <div className={`kpi-value mt-3 ${TONE_TEXT[tone]}`}>{value}</div>
        <div className="mt-1 flex items-center gap-2 text-xs text-muted">
          {typeof deltaPct === 'number' && (
            <span className={`inline-flex items-center gap-0.5 font-medium ${up ? 'text-positive' : 'text-negative'}`}>
              {up ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
              {Math.abs(deltaPct).toFixed(1)}%
            </span>
          )}
          {sub && <span>{sub}</span>}
        </div>
      </div>
    </div>
  );
}

/** Sleek 2-tone rounded micro progress bar. */
export function Progress({
  value,
  max,
  tone = 'primary',
  label,
}: {
  value: number;
  max: number;
  tone?: Tone;
  label?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div
      className="h-2.5 w-full overflow-hidden rounded-full"
      style={{ background: `rgb(${TONE_RGB[tone]} / 0.15)` }}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className="h-full rounded-full transition-[width] duration-700 ease-out"
        style={{
          width: `${pct}%`,
          background: `linear-gradient(90deg, rgb(${TONE_RGB[tone]} / 0.75), rgb(${TONE_RGB[tone]}))`,
          boxShadow: `0 0 12px -2px rgb(${TONE_RGB[tone]} / 0.6)`,
        }}
      />
    </div>
  );
}

/** Animated circular SVG progress ring. */
export function ProgressRing({
  value,
  max,
  size = 48,
  stroke = 5,
  tone = 'primary',
  children,
}: {
  value: number;
  max: number;
  size?: number;
  stroke?: number;
  tone?: Tone;
  children?: ReactNode;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dash = (pct / 100) * c;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          stroke={`rgb(${TONE_RGB[tone]} / 0.15)`}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          stroke={`rgb(${TONE_RGB[tone]})`}
          strokeDasharray={`${dash} ${c}`}
          style={{ transition: 'stroke-dasharray 0.7s ease' }}
        />
      </svg>
      {children && (
        <span className="absolute text-[10px] font-semibold tnum" style={{ color: `rgb(${TONE_RGB[tone]})` }}>
          {children}
        </span>
      )}
    </div>
  );
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted">
        {label}
      </span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

/** Shared rounded-pill dark tooltip style for all Recharts charts. */
export const chartTooltipStyle: CSSProperties = {
  background: 'rgb(var(--c-surface) / 0.92)',
  backdropFilter: 'blur(8px)',
  border: '1px solid rgb(var(--c-hairline) / 0.15)',
  borderRadius: 9999,
  padding: '6px 14px',
  color: 'rgb(var(--c-text))',
  boxShadow: '0 8px 30px -12px rgb(0 0 0 / 0.6)',
};
