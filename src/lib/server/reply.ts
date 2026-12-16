import type { D1Database } from '@cloudflare/workers-types';
import { getThread, type MailInboundMessage } from './inbox.ts';
import { isMailerConfigured, sendMail, type MailEnv } from './mailer.ts';
import { buildReplyMail } from './reply-mail.ts';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type ReplyResult = { ok: true; message: string } | { ok: false; status: number; message: string };

/** RFC header values from D1 are untrusted: reject breaks instead of injecting headers. */
function safeHeaderValue(value: string | null | undefined): string | null {
	if (!value) return null;
	if (value.length > 998 || /[\r\n]/.test(value)) return null;
	return value;
}

/**
 * RFC 5322 threading: the newest inbound message with a `message_id` wins, and
 * `References` extends that message's own References chain. Mirrors
 * WEBSITE/apps/admin/src/lib/server/mail-actions.ts (see PROVENANCE.md).
 */
export function buildThreadingHeaders(messages: readonly MailInboundMessage[]): Record<string, string> {
	const headers: Record<string, string> = {};
	for (let index = messages.length - 1; index >= 0; index -= 1) {
		const message = messages[index];
		const messageId = safeHeaderValue(message?.messageId ?? null);
		if (!messageId) continue;
		headers['In-Reply-To'] = messageId;
		const references = safeHeaderValue(message?.referencesHeader ?? null);
		headers['References'] = references ? `${references} ${messageId}` : messageId;
		break;
	}
	return headers;
}

export type ReplyInput = {
	db: D1Database;
	env: MailEnv | undefined;
	id: string;
	to: string;
	subject: string;
	body: string;
	fetchImpl?: typeof fetch;
};

/** Server-side only. No key is ever returned, logged or rendered. */
export async function replyToThread(input: ReplyInput): Promise<ReplyResult> {
	if (!isMailerConfigured(input.env)) {
		return { ok: false, status: 503, message: 'Mail sending is not configured' };
	}
	if (!input.id) return { ok: false, status: 400, message: 'Invalid thread' };
	if (!input.to || !EMAIL_PATTERN.test(input.to)) {
		return { ok: false, status: 400, message: 'Enter a valid recipient email' };
	}
	if (!input.subject) return { ok: false, status: 400, message: 'Enter a subject' };
	if (!input.body) return { ok: false, status: 400, message: 'Enter a message body' };

	const detail = await getThread(input.db, input.id);
	if (!detail) return { ok: false, status: 404, message: 'Thread not found' };

	const headers = buildThreadingHeaders(detail.messages);
	// Reply from the mailbox that received the thread. The mail worker requires
	// a concrete From; it has no server-side default in its send validator.
	const from = detail.messages.at(-1)?.toAddress;
	if (!from) return { ok: false, status: 500, message: 'No sender address is available' };
	const mail = buildReplyMail({ body: input.body, fromName: 'plentynights' });
	const result = await sendMail(input.env, {
		from,
		to: input.to,
		subject: input.subject,
		text: mail.text,
		html: mail.html,
		headers
	}, input.fetchImpl);
	if (!result.ok) return { ok: false, status: result.status, message: result.reason };
	return { ok: true, message: `Reply sent to ${input.to}` };
}
