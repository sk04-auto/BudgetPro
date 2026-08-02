/**
 * Diagnostic — verifies your Supabase connection and whether the
 * licensing schema (licensing.sql) has been applied.
 * Usage:  node admin/check-setup.mjs
 */
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
function loadEnv() {
  try {
    const txt = readFileSync(path.join(__dirname, '.env'), 'utf8');
    for (const line of txt.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) process.env[m[1]] ??= m[2].replace(/^["']|["']$/g, '');
    }
  } catch {}
}
loadEnv();

const URL = process.env.SUPABASE_URL;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE;
if (!URL || !SERVICE) {
  console.error('Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE in admin/.env');
  process.exit(1);
}

console.log('\n  Project:', URL);
const supabase = createClient(URL, SERVICE, { auth: { persistSession: false } });

// 1) Connectivity + table existence
const { error: tableErr } = await supabase.from('licenses').select('key').limit(1);
if (tableErr) {
  if (/does not exist|find the table|schema cache/i.test(tableErr.message)) {
    console.log('  Connection: OK ✔');
    console.log('  Schema:     NOT applied yet ✘');
    console.log('\n  → Run database/licensing.sql in the Supabase SQL editor, then re-run this.\n');
    process.exit(0);
  }
  console.log('  Connection FAILED:', tableErr.message, '\n');
  process.exit(1);
}

console.log('  Connection: OK ✔');
console.log('  Schema:     applied ✔');

// 2) RPCs present?
const { error: rpcErr } = await supabase.rpc('verify_license', {
  p_key: 'BPRO-XXXX-XXXX-XXXX',
  p_device: 'diagnostic',
});
console.log('  RPCs:      ', rpcErr ? 'MISSING ✘ (' + rpcErr.message + ')' : 'present ✔');

// 3) Count keys
const { count } = await supabase.from('licenses').select('*', { count: 'exact', head: true });
console.log('  Licenses:  ', count ?? 0, 'key(s) in the database');
console.log('\n  Setup looks good — you can mint keys with admin/create-license.mjs\n');
