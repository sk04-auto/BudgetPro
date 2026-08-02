/**
 * ------------------------------------------------------------------
 * LicenseGate — Pro tier activation modal.
 * Validates keys in the `BPRO-XXXX-XXXX-XXXX` format against Supabase
 * (or the offline sandbox checksum) and lifts the free-tier lock.
 * ------------------------------------------------------------------
 */
import { useEffect, useRef, useState } from 'react';
import { KeyRound, Loader2, ShieldCheck, X } from 'lucide-react';
import { useBudget } from '@/context/BudgetContext';
import { isWellFormedKey, verifyLicense, isSupabaseConfigured } from '@/lib/supabase';

/** Auto-format raw input into BPRO-XXXX-XXXX-XXXX as the user types. */
function formatKey(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const body = clean.startsWith('BPRO') ? clean.slice(4) : clean;
  const groups = body.slice(0, 12).match(/.{1,4}/g) ?? [];
  return ['BPRO', ...groups].filter(Boolean).join('-');
}

export function LicenseGate({ onClose }: { onClose: () => void }) {
  const { setLicense } = useBudget();
  const [key, setKey] = useState('BPRO-');
  const [status, setStatus] = useState<'idle' | 'checking' | 'error'>('idle');
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const wellFormed = isWellFormedKey(key);

  async function activate() {
    if (!wellFormed) {
      setStatus('error');
      return;
    }
    setStatus('checking');
    const result = await verifyLicense(key);
    if (result.tier === 'pro') {
      setLicense(result);
      onClose();
    } else {
      setStatus('error');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="license-title"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={dialogRef}
        className="card w-full max-w-md animate-fade-in shadow-glow"
      >
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/15 text-primary">
              <KeyRound size={20} aria-hidden />
            </span>
            <div>
              <h3 id="license-title" className="text-lg font-semibold">
                Activate BudgetPro Pro
              </h3>
              <p className="text-sm text-muted">Unlock every month beyond the sandbox.</p>
            </div>
          </div>
          <button className="btn-ghost p-2" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="mt-5">
          <label
            htmlFor="license-key"
            className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted"
          >
            License Key
          </label>
          <input
            id="license-key"
            ref={inputRef}
            className="input text-center font-mono text-lg tracking-[0.2em]"
            value={key}
            spellCheck={false}
            autoComplete="off"
            placeholder="BPRO-XXXX-XXXX-XXXX"
            onChange={(e) => {
              setKey(formatKey(e.target.value));
              setStatus('idle');
            }}
            onKeyDown={(e) => e.key === 'Enter' && activate()}
            aria-invalid={status === 'error'}
            aria-describedby="license-hint"
          />
          <p id="license-hint" className="mt-2 min-h-[1.25rem] text-xs">
            {status === 'error' ? (
              <span className="text-negative">
                That key isn’t valid. Check the format and try again.
              </span>
            ) : (
              <span className="text-muted">
                Enter the key from your purchase · format BPRO-XXXX-XXXX-XXXX
                {!isSupabaseConfigured && ' · demo key: BPRO-SOUH-2026-AJ07'}
              </span>
            )}
          </p>
        </div>

        <button
          className="btn-primary mt-4 w-full"
          onClick={activate}
          disabled={status === 'checking' || !wellFormed}
        >
          {status === 'checking' ? (
            <>
              <Loader2 size={16} className="animate-spin" /> Verifying…
            </>
          ) : (
            <>
              <ShieldCheck size={16} /> Activate Pro
            </>
          )}
        </button>

        <p className="mt-3 text-center text-xs text-muted">
          {isSupabaseConfigured
            ? 'Verified securely against the server — your data syncs to the cloud across devices.'
            : 'Running in offline mode — keys are checked locally and data stays in this browser.'}
        </p>
      </div>
    </div>
  );
}
