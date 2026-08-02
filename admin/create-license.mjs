/**
 * Seller tool — mint a new license key for a buyer and store it in Supabase.
 *
 * Uses the SERVICE ROLE key (full admin). NEVER ship this key in the app;
 * it lives only on your machine in admin/.env.
 *
 * Usage (from the budgetpro-ultimate-v2 folder):
 *   node admin/create-license.mjs "Jane Buyer" jane@email.com [maxDevices]
 *
 * Requires admin/.env with:
 *   SUPABASE_URL=...
 *   SUPABASE_SERVICE_ROLE=...
 */
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Minimal .env loader (no extra dependency).
function loadEnv() {
  try {
    const txt = readFileSync(path.join(__dirname, '.env'), 'utf8');
    for (const line of txt.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) process.env[m[1]] ??= m[2].replace(/^["']|["']$/g, '');
    }
  } catch {
    /* no .env — rely on real environment variables */
  }
}
loadEnv();

const URL = process.env.SUPABASE_URL;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE;
if (!URL || !SERVICE) {
  console.error('Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE. See admin/.env.example');
  process.exit(1);
}

// Crypto-random key in the BPRO-XXXX-XXXX-XXXX shape (no ambiguous chars).
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function group() {
  let s = '';
  for (let i = 0; i < 4; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return s;
}
function newKey() {
  return `BPRO-${group()}-${group()}-${group()}`;
}

const [, , name, email, maxArg] = process.argv;
const maxActivations = Number(maxArg) > 0 ? Number(maxArg) : 3;

const supabase = createClient(URL, SERVICE, { auth: { persistSession: false } });

const key = newKey();
const { error } = await supabase.from('licenses').insert({
  key,
  buyer_name: name ?? null,
  buyer_email: email ?? null,
  max_activations: maxActivations,
});

if (error) {
  console.error('Failed to create license:', error.message);
  process.exit(1);
}

console.log('\n  License created ✔\n');
console.log('  Key:      ', key);
console.log('  Buyer:    ', name ?? '(none)', email ? `<${email}>` : '');
console.log('  Devices:  ', maxActivations);
console.log('\n  Send this key to the buyer — they enter it under "Activate Pro".\n');
