# Deploying minimail

**Deployment state (2026-12-16): deployed.** The `minimail` Worker was built
and deployed with the untracked `wrangler.local.toml`; the three Worker secrets
were set; the route split below was applied; DNS was **not** touched. The
committed `wrangler.toml` still contains placeholders only. The proxied
`mail.plentynights.com` A record is unchanged — do not create, replace or
unproxy it.

Smoke test at deployment: `GET /login` → 200, `GET /` → 302 `/login`,
`GET /health` → 200 (mail worker), `GET /v1/emails` unauthenticated → 401,
and an authenticated `GET /` → 200 with the inbox rendered. The sign-in cookie
was checked for `HttpOnly`, `Secure`, `SameSite=Lax` and `Path=/`. Sending a
real reply was not exercised, so the live send path remains unproven.

## Hosted route split (the agreed target state)

| Route pattern | Worker | Purpose |
| --- | --- | --- |
| `mail.plentynights.com/v1/*` | `plentynights-mail` | Mail API (send, list, health-adjacent endpoints) |
| `mail.plentynights.com/health` | `plentynights-mail` | Health check |
| `mail.plentynights.com/*` | `minimail` | Webmail UI and its own `/login`, `/logout`, `/thread/*` |

Cloudflare matches the more-specific patterns first. `minimail` therefore owns
the broad fallback while the API and health routes continue to reach the
existing mail worker. The browser never calls the mail API directly: only this
Worker's server-side reply action adds `Authorization: Bearer …` from
`MAIL_API_KEY`.

## Operator steps

1. **Build and gate locally** (no remote effects):

   ```sh
   cd /Volumes/SanDisk/KIN/MINIMAIL
   pnpm install
   pnpm verify:fast          # svelte-check + eslint + node:test + provenance
   pnpm build                # writes .svelte-kit/cloudflare (adapter-cloudflare)
   ```

2. **Create the untracked local config.** `wrangler.toml` is committed with
   placeholders; never edit it with production values. Copy it and fill in the
   real ones:

   ```sh
   cp wrangler.toml wrangler.local.toml   # gitignored — do not commit
   ```

   Replace in `wrangler.local.toml`:

   - `database_name` and `database_id` for `MAIL_DB` — take the production
     mail D1 id from the mail worker's own untracked config (`pnpm
     setup:cloudflare --status` in WEBSITE), not from a guess.
   - `bucket_name` for `MAIL_BUCKET` — the same R2 bucket the mail worker writes
     raw messages and attachments into.
   - `MAIL_API_URL` under `[vars]` — the mail API base, e.g.
     `https://mail.plentynights.com` (no trailing `/v1`, no key in it).
   - Keep `name = "minimail"`, `main = ".svelte-kit/cloudflare/_worker.js"`,
     `[assets] binding = "ASSETS"`, `directory = ".svelte-kit/cloudflare"`
     and `run_worker_first = true`.

   Optionally add the route to `wrangler.local.toml` if deploying routes from
   config in your setup:

   ```toml
   routes = [{ pattern = "mail.plentynights.com/*", zone_id = "<real zone id>" }]
   ```

3. **Set three secrets on the new Worker** (never in `wrangler.toml`, never in
   a rendered page, never in git). Generate the session secret with
   `openssl rand -hex 32`:

   ```sh
   pnpm exec wrangler secret put MAIL_API_KEY --config wrangler.local.toml
   pnpm exec wrangler secret put MINIMAIL_PASSWORD --config wrangler.local.toml
   pnpm exec wrangler secret put MINIMAIL_SESSION_SECRET --config wrangler.local.toml
   ```

   | Value | Where it comes from |
   | --- | --- |
   | `MAIL_API_KEY` | The existing key the mail worker accepts on `/v1/*` (same one the admin uses) |
   | `MINIMAIL_PASSWORD` | The operator-chosen single password for this UI |
   | `MINIMAIL_SESSION_SECRET` | Fresh random 32-byte hex value; signing sessions invalidates all old cookies |

   Bindings, not secrets: `MAIL_DB` (D1), `MAIL_BUCKET` (R2). Var:
   `MAIL_API_URL`. Missing bindings or secrets fail closed — no fallback, no
   log of the key.

4. **Deploy the Worker** (only when the owner authorises a publish):

   ```sh
   pnpm exec wrangler deploy --config wrangler.local.toml
   ```

5. **Apply the route split** in the Cloudflare dashboard (or the zone's route
   config), in this order so the API never goes dark:

   - Keep/add `mail.plentynights.com/v1/*` → `plentynights-mail`.
   - Keep/add `mail.plentynights.com/health` → `plentynights-mail`.
   - Add `mail.plentynights.com/*` → `minimail`.
   - Remove any broader `plentynights-mail` route that would shadow
     `minimail` on `/`, `/login`, `/thread/*` or `/logout`.

   DNS is untouched: the proxied A record for `mail.plentynights.com` stays as
   it is. No new record, no unproxying, no Workers route deletion beyond the
   broad stale pattern described above.

6. **Smoke test after the owner deploys:**

   ```sh
   curl -sS -o /dev/null -w '%{http_code}\n' https://mail.plentynights.com/login      # 200
   curl -sS -o /dev/null -w '%{http_code} %{redirect_url}\n' https://mail.plentynights.com/  # 302 /login
   curl -sS https://mail.plentynights.com/health                                    # mail worker
   ```

   Sign in at `/login`, confirm the inbox lists threads, open a thread, check a
   message is displayed as text and reply. Check `Set-Cookie` on login:
   `minimail_session=…; HttpOnly; Secure; SameSite=Lax; Path=/` and **no
   `Domain=`** (host-only).

## Known limitation: the login rate limit

`src/lib/rate-limit.ts` is an in-memory, per-isolate limiter (5 failures per
15-minute window). Cloudflare can run multiple isolates, each with its own
map, so the fleet-wide effective threshold is higher than 5 and a restart
clears the counter. That is an honest limitation, not a hidden guarantee. A
durable limiter (Durable Object or KV) is a follow-up; **no new D1 table is
added here** — the mail schema remains owned by `plentynights-mail`.

## What this repo does not do

No DNS edit, no git remote write, and no edits to the WEBSITE, KIN-AGENTS or
FIRMWARE repos. The repo is AGPL-3.0 (see LICENSE and NOTICE). Deployment and
the Cloudflare route/secret writes were owner-authorised on 2026-12-16; this
document records what was done.
