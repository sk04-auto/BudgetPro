/**
 * Seller tool — list all license keys and their usage.
 * Usage:  node admin/list-licenses.mjs
 * Requires admin/.env (see create-license.mjs).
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
  } catch {
    /* ignore */
  }
}
loadEnv();

const URL = process.env.SUPABASE_URL;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE;
if (!URL || !SERVICE) {
  console.error('Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE. See admin/.env.example');
  process.exit(1);
}

const supabase = createClient(URL, SERVICE, { auth: { persistSession: false } });
const { data, error } = await supabase
  .from('licenses')
  .select('key, buyer_name, buyer_email, active, activations, max_activations, last_seen, created_at')
  .order('created_at', { ascending: false });

if (error) {
  console.error('Failed to list licenses:', error.message);
  process.exit(1);
}

if (!data.length) {
  console.log('No licenses yet. Create one with admin/create-license.mjs');
  process.exit(0);
}

console.log(`\n  ${data.length} license(s):\n`);
for (const l of data) {
  const status = l.active ? 'active ' : 'REVOKED';
  const seen = l.last_seen ? new Date(l.last_seen).toLocaleDateString() : 'never';
  console.log(
    `  ${l.key}  [${status}]  ${l.activations}/${l.max_activations} devices  ` +
      `· ${l.buyer_name ?? '—'} ${l.buyer_email ? '<' + l.buyer_email + '>' : ''}  · last seen ${seen}`,
  );
}
console.log('');
