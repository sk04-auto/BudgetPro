/** Tests BOTH keys currently on disk against the live project. */
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
function readEnv(p) {
  const o = {};
  try {
    for (const line of readFileSync(p, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) o[m[1]] = m[2].trim();
    }
  } catch {}
  return o;
}

const admin = readEnv(path.join(__dirname, '.env'));
const app = readEnv(path.join(__dirname, '..', '.env'));

const URL = admin.SUPABASE_URL || app.VITE_SUPABASE_URL;
console.log('\n  Project:', URL, '\n');

// tell key type by first char(s)
const kind = (k) => (!k ? 'MISSING' : k.startsWith('sb_secret_') ? 'new secret key'
  : k.startsWith('sb_publishable_') ? 'new publishable key'
  : k.startsWith('eyJ') ? 'legacy JWT' : 'unknown');

// 1) service_role / secret key (admin) — should be able to read the table
const svc = admin.SUPABASE_SERVICE_ROLE;
console.log('  admin key type:', kind(svc));
try {
  const sb = createClient(URL, svc, { auth: { persistSession: false } });
  const { error, count } = await sb.from('licenses').select('*', { count: 'exact', head: true });
  console.log('  admin key works:', error ? 'NO ✘ (' + error.message + ')' : `YES ✔ (${count} licenses)`);
} catch (e) {
  console.log('  admin key works: NO ✘', e.message);
}

// 2) anon / publishable key (app) — should be able to CALL the RPC
const anon = app.VITE_SUPABASE_ANON_KEY;
console.log('\n  app key type:', kind(anon));
try {
  const sb = createClient(URL, anon, { auth: { persistSession: false } });
  const { error } = await sb.rpc('verify_license', { p_key: 'BPRO-XXXX-XXXX-XXXX', p_device: 't' });
  console.log('  app key works:', error ? 'NO ✘ (' + error.message + ')' : 'YES ✔ (app can validate licenses)');
} catch (e) {
  console.log('  app key works: NO ✘', e.message);
}
console.log('');
