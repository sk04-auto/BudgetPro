import type { Config } from 'tailwindcss';

/**
 * Semantic color tokens are wired to CSS variables (see src/index.css).
 * The active theme is chosen by the `data-theme` attribute on <html>,
 * which lets all four themes (Midnight Pro, Cloud White, Rose Quartz,
 * Forest Dark) share one Tailwind class surface.
 *
 * The `<alpha-value>` placeholder lets utilities like `bg-primary/20`
 * keep working even though the underlying value is a variable.
 */
const withVar = (name: string) => `rgb(var(${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: withVar('--c-bg'),
        surface: withVar('--c-surface'),
        'surface-2': withVar('--c-surface-2'),
        border: withVar('--c-border'),
        text: withVar('--c-text'),
        muted: withVar('--c-muted'),
        primary: withVar('--c-primary'),
        'primary-fg': withVar('--c-primary-fg'),
        accent: withVar('--c-accent'),
        positive: withVar('--c-positive'),
        negative: withVar('--c-negative'),
        warning: withVar('--c-warning'),
        indigo: withVar('--c-indigo'),
      },
      fontFamily: {
        sans: [
          'Inter',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: {
        xl: '1rem',
        '2xl': '1.5rem',
      },
      boxShadow: {
        glow: '0 0 0 1px rgb(var(--c-primary) / 0.25), 0 0 40px -8px rgb(var(--c-primary) / 0.45)',
        card: '0 1px 2px rgb(0 0 0 / 0.10), 0 8px 30px -12px rgb(0 0 0 / 0.35)',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.35s ease both',
      },
    },
  },
  plugins: [],
} satisfies Config;
