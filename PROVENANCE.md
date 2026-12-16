# PROVENANCE

Source of truth for everything copied into `minimail` from the sibling
`plentynights-store` (WEBSITE) checkout.

**Copied at WEBSITE HEAD:** `fefc7870c4265b9749e0c3532b83911c6b45e62e`
(re-anchored 2026-12-16 from `40a9ddf561d5dee4ec14095d73623a2249a6baf9`).
The copies were originally taken from the earlier commit with
`git show <commit>:<path>`, not from the working tree. Every listed source path
is byte-identical at both commits (checked by `git show` + sha256), so the
recorded head now names the sibling's current HEAD and `WEBSITE_HEAD_MOVED`
does not fire. Unrelated operator edits in WEBSITE are still not swept in.

`tools/verify-provenance.mjs` compares every byte-for-byte copy against the
sibling WEBSITE checkout when that checkout exists. If it is absent, the tool
prints a **named note** (`WEBSITE_ABSENT`) — it never silently skips.

## Byte-for-byte copies

| Local path | Source path in WEBSITE |
| --- | --- |
| `src/lib/design/tokens.css` | `packages/shared/src/design/tokens.css` |
| `src/lib/components/ui/Badge.svelte` | `apps/admin/src/lib/components/ui/Badge.svelte` |
| `src/lib/components/ui/Button.svelte` | `apps/admin/src/lib/components/ui/Button.svelte` |
| `src/lib/components/ui/EmptyState.svelte` | `apps/admin/src/lib/components/ui/EmptyState.svelte` |
| `src/lib/components/ui/Field.svelte` | `apps/admin/src/lib/components/ui/Field.svelte` |
| `src/lib/components/ui/Input.svelte` | `apps/admin/src/lib/components/ui/Input.svelte` |
| `src/lib/components/ui/Notice.svelte` | `apps/admin/src/lib/components/ui/Notice.svelte` |
| `src/lib/components/ui/PageHeader.svelte` | `apps/admin/src/lib/components/ui/PageHeader.svelte` |
| `src/lib/components/ui/Panel.svelte` | `apps/admin/src/lib/components/ui/Panel.svelte` |
| `src/lib/components/ui/Table.svelte` | `apps/admin/src/lib/components/ui/Table.svelte` |
| `src/lib/components/ui/Textarea.svelte` | `apps/admin/src/lib/components/ui/Textarea.svelte` |
| `src/lib/components/ui/control.ts` | `apps/admin/src/lib/components/ui/control.ts` |

No second palette: `src/routes/layout.css` only aliases the vendored tokens
into Tailwind v4's `@theme`, the way `apps/admin/src/routes/layout.css` does,
and carries a short provenance header. The UI components are copied as-is, so
comments in them still refer to the admin; that is deliberate — editing them
here would break byte-for-byte drift detection.

## Adapted, not byte-copied

These are rewritten for a standalone Worker (no workspace packages, no global
`App.Platform`, no D1 writes) and listed here so the origin of each pattern is
explicit. They are not compared byte-for-byte.

| Local file | Pattern from WEBSITE |
| --- | --- |
| `src/lib/auth.ts` | `apps/admin/src/lib/auth.ts` (HMAC payload, constant-time decode/compare, 7-day window); password comparison reworked as fixed-length SHA-256 digests with Web Crypto only |
| `src/lib/session.ts`, `src/lib/rate-limit.ts`, `src/lib/login.ts` | `apps/admin/src/routes/login/+page.server.ts` (cookie flags, rate-limit flow); the limiter is in-memory because this repo owns no D1 auth table |
| `src/hooks.server.ts` | `apps/admin/src/hooks.server.ts` (gate all routes but `/login` and static assets) |
| `src/lib/server/inbox.ts` | `apps/admin/src/lib/server/inbox.ts` (`listThreads` query, live unread subquery, keyset cursor, `getThread`); mailbox vocabulary derived from `mail_threads` instead of the newsletter settings table |
| `src/lib/server/mailer.ts` | `apps/admin/src/lib/server/mailer.ts` (`sendMail`, 503 fail-closed, bearer header, idempotency key) plus key redaction on upstream error text |
| `src/lib/server/reply.ts` | `apps/admin/src/lib/server/mail-actions.ts` (`replyToThreadAction` threading headers) |
| `src/lib/server/reply-mail.ts` | `packages/shared/src/email.ts` (`escapeHtml`, `document`, `paragraph`, `buildReplyMail`) |
| `src/routes/thread/[id]/raw/+server.ts`, `src/routes/thread/[id]/attachment/[n]/+server.ts` | `apps/admin/src/routes/inbox/[id]/raw/+server.ts` and `apps/admin/src/routes/inbox/[id]/attachment/[n]/+server.ts` (D1 key lookup, R2 bytes behind the session cookie) |
| `src/routes/logout/+server.ts` | `apps/admin/src/routes/logout/+server.ts` |

## Not copied

No migration files and no new D1 tables — the mail schema belongs to
`plentynights-mail`. No website files were edited. The repository is AGPL-3.0
(see LICENSE); the owner consented on 2026-12-16 to relicense the copies above,
recorded in NOTICE.
