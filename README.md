# minimail

A small, standalone SvelteKit 2 webmail UI for `mail.plentynights.com`, styled
in the same visual language as the plentynights store/admin. It reads the mail
worker's existing D1 tables directly, streams raw messages and attachments from
R2, and sends replies through `plentynights-mail`'s `/v1/emails` API.

This is **not** a mail server and not a replacement for `plentynights-mail`:
the worker still owns inbound delivery, the mail schema and outbound state.
`minimail` is a second Worker with the broad `mail.plentynights.com/*` route;
the existing worker keeps `/v1/*` and `/health`. See `docs/DEPLOY.md`.

## Threat model

- **The API key never reaches the browser.** `MAIL_API_KEY` lives in Worker
  env and is only read by server-side code, which puts it on the outbound
  `Authorization: Bearer` header to `/v1/emails`. Errors fail closed and
  redact any upstream text that echoes the key. No component reads env.
- **Host-only, signed session.** One password from `MINIMAIL_PASSWORD`, checked
  with a fixed-length SHA-256 comparison; five failures per 15 minutes per
  isolate; then a 7-day HMAC-SHA256 cookie `minimail_session` with `HttpOnly`,
  `Secure` on HTTPS, `SameSite=Lax`, `Path=/` and no `Domain`. Hooks gate every
  route but `/login` and static assets. The limiter is per isolate (documented
  in `docs/DEPLOY.md`), not fleet-wide.
- **Inbound HTML is untrusted.** Bodies are rendered as escaped text (`<pre>`)
  with no `{@html}` and no sanitiser. Raw messages and attachments are served
  from R2 behind the session cookie, with the object key read from D1 — never
  from the URL. Filenames are sanitised before entering response headers.

## Setup

Requires Node 22 (`.nvmrc`) and pnpm.

```sh
cd /Volumes/SanDisk/KIN/MINIMAIL
pnpm install
pnpm dev                 # local dev; set .dev.vars (gitignored) with local test values
```

Worker env used by the app:

- Vars: `MAIL_API_URL`
- Secrets: `MAIL_API_KEY`, `MINIMAIL_PASSWORD`, `MINIMAIL_SESSION_SECRET`
- Bindings: `MAIL_DB` (D1), `MAIL_BUCKET` (R2)

`wrangler.toml` contains placeholders only. Copy it to the untracked
`wrangler.local.toml` for real values. Deployment steps and the route split
are in `docs/DEPLOY.md`.

## Gates

```sh
pnpm check         # svelte-check
pnpm lint          # eslint
pnpm test          # node:test (signed cookies, flags, login, D1 filters/cursor,
                   # reply headers/Bearer/fail-closed, protected R2 routes)
pnpm verify:fast   # all three + tools/verify-provenance.mjs
pnpm build         # @sveltejs/adapter-cloudflare → .svelte-kit/cloudflare
```

`tools/verify-provenance.mjs` byte-compares the vendored design tokens and UI
components against the sibling WEBSITE checkout when present, and prints a
named `WEBSITE_ABSENT` note when it is not. Sources and the recorded WEBSITE
HEAD are in `PROVENANCE.md`.

## Status

**Deployed 2026-12-16 — AGPL-3.0.** See LICENSE and NOTICE. The `minimail`
Worker is live at `https://mail.plentynights.com`; the mail API and `/health`
stay on `plentynights-mail`. DNS was not touched. This repo is deliberately
outside the KIN-Audio-Disc org.
