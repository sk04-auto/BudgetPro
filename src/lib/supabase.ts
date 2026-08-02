/**
 * ------------------------------------------------------------------
 * Supabase client + commercial licensing / cloud data sync.
 *
 * When Supabase is configured (VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY):
 *   • verifyLicense() validates a seller-issued key via the verify_license
 *     RPC and registers this device.
 *   • loadCloudData() / saveCloudData() sync the buyer's whole app state,
 *     keyed by their license, through SECURITY DEFINER RPCs.
 * When NOT configured, the app stays fully offline: keys are checked with
 * a local checksum and data lives only in localStorage.
 * ------------------------------------------------------------------
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { LicenseState } from '@/types/finance';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** True when real Supabase credentials are present. */
export const isSupabaseConfigured = Boolean(url && anonKey && !url.includes('YOUR-PROJECT'));

let _client: SupabaseClient | null = null;

/** Returns a memoised Supabase client, or null when unconfigured. */
export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!_client) _client = createClient(url!, anonKey!);
  return _client;
}

/** Format check for `BPRO-XXXX-XXXX-XXXX` keys (letters/digits). */
export const LICENSE_PATTERN = /^BPRO-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

export function isWellFormedKey(key: string): boolean {
  return LICENSE_PATTERN.test(key.trim().toUpperCase());
}

/** Stable per-browser device id, used to enforce the activation limit. */
export function getDeviceId(): string {
  let id = localStorage.getItem('bpro.device');
  if (!id) {
    id =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `dev-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem('bpro.device', id);
  }
  return id;
}

/**
 * Verify a license key. With Supabase: calls verify_license (validates +
 * registers the device). Without: falls back to a local checksum so the
 * sandbox can still demo activation offline.
 */
export async function verifyLicense(rawKey: string): Promise<LicenseState> {
  const key = rawKey.trim().toUpperCase();
  if (!isWellFormedKey(key)) return { tier: 'free' };

  const client = getSupabase();
  if (client) {
    try {
      const { data, error } = await client.rpc('verify_license', {
        p_key: key,
        p_device: getDeviceId(),
      });
      if (!error && data?.valid) {
        return {
          tier: 'pro',
          key,
          activatedAt: new Date().toISOString(),
          holder: data.buyer_name ?? undefined,
        };
      }
      return { tier: 'free' };
    } catch {
      return { tier: 'free' };
    }
  }

  // Offline / sandbox validation: char-code checksum divisible by 7.
  const digits = key.replace('BPRO-', '').replace(/-/g, '');
  const checksum = [...digits].reduce((s, ch) => s + ch.charCodeAt(0), 0);
  if (checksum % 7 === 0) {
    return { tier: 'pro', key, activatedAt: new Date().toISOString(), holder: 'Sandbox User' };
  }
  return { tier: 'free' };
}

/** Load a buyer's saved app state from the cloud (null if none / offline). */
export async function loadCloudData(key: string): Promise<Record<string, unknown> | null> {
  const client = getSupabase();
  if (!client) return null;
  try {
    const { data, error } = await client.rpc('load_license_data', { p_key: key });
    if (error || !data) return null;
    return data as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Persist a buyer's app state to the cloud. Returns true on success. */
export async function saveCloudData(key: string, payload: unknown): Promise<boolean> {
  const client = getSupabase();
  if (!client) return false;
  try {
    const { data, error } = await client.rpc('save_license_data', {
      p_key: key,
      p_data: payload,
    });
    return !error && data === true;
  } catch {
    return false;
  }
}
