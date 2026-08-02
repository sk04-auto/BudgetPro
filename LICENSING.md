# BudgetPro Ultimate — License Key System (Selling Guide)

This turns the app into a sellable product: **you mint a unique key per buyer**, the buyer enters it to unlock Pro, and **their data syncs to the cloud** tied to that key (works across their devices).

The license key *is* the login — buyers don't create accounts, they just enter their key.

---

## How it works

| Piece | Where | Role |
|-------|-------|------|
| `licenses` table | Supabase | One row per key you sell (buyer, device limit, active flag) |
| `license_data` table | Supabase | Each buyer's saved app state (JSON), keyed by their license |
| `verify_license` / `load_license_data` / `save_license_data` | Supabase RPCs | The only way to touch those tables — require a valid, active key |
| `admin/create-license.mjs` | Your machine | Generate + register a new key |
| The app | Browser | Validates the key, then syncs data through the RPCs |

**Security:** both tables have Row Level Security with *no policies*, so the public key shipped in the app can't read or dump them. Everything goes through the RPCs, which require a valid license. Exposing the anon key is safe; your **service-role** key stays private on your machine.

---

## One-time setup

### 1. Create a Supabase project
Go to [supabase.com](https://supabase.com) → New project (free tier is fine). Then open **Project Settings → API** and copy:
- **Project URL**
- **anon public** key (safe to ship)
- **service_role** key (SECRET — seller only)

### 2. Create the tables + functions
Supabase → **SQL Editor → New query** → paste the contents of [`database/licensing.sql`](database/licensing.sql) → **Run**.

### 3. Point the app at Supabase
Set two environment variables and rebuild/redeploy:

- On **Netlify**: Site settings → Environment variables →
  - `VITE_SUPABASE_URL` = your Project URL
  - `VITE_SUPABASE_ANON_KEY` = your anon key
  - then **Deploys → Trigger deploy**.
- Locally: copy `.env.example` to `.env`, fill the same two values, run `npm run build`.

Once these are set, the app switches from offline mode to cloud licensing automatically.

### 4. Set up your admin tools
```
copy admin\.env.example admin\.env
```
Edit `admin/.env` and fill in:
- `SUPABASE_URL` = your Project URL
- `SUPABASE_SERVICE_ROLE` = your **service_role** secret key

> `admin/.env` is gitignored — never commit or ship it.

---

## Selling: mint a key for each buyer

From the `budgetpro-ultimate-v2` folder:

```bash
node admin/create-license.mjs "Jane Buyer" jane@email.com 3
```

- Arg 1: buyer name · Arg 2: email · Arg 3 (optional): max devices (default 3)
- It prints a key like `BPRO-7Q2A-K4M9-XR31`. **Send that key to the buyer.**

See every key and its usage:
```bash
node admin/list-licenses.mjs
```

---

## Buyer experience
1. Buyer opens the app → clicks **Activate Pro**.
2. Enters their key → it's validated on your server and their device is registered.
3. Their budget data now **saves to the cloud** and reloads on any device where they enter the same key (up to the device limit).

## Revoke or extend a key
In Supabase → **Table editor → licenses**:
- Set `active = false` to disable a key.
- Raise `max_activations` to allow more devices.

---

## Notes & limits
- **The key is the password.** Anyone who has a valid key can access that key's data — so treat keys like passwords. They're crypto-random with ~30^12 combinations, not guessable, but don't post them publicly.
- **Last-write-wins** sync: if a buyer edits on two devices at once, the most recent save wins. Fine for single-user accounts.
- **No Supabase = offline mode.** Without the env vars, the app runs exactly as before (local-only data, offline key check) — useful for the free/demo build.
- For a hard paywall (payments, automatic key delivery on purchase), connect this to a checkout provider (Gumroad/Lemon Squeezy/Stripe) whose webhook calls `create-license` — ask and I'll wire it up.
