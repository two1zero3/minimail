import type { D1Database } from '@cloudflare/workers-types';

/**
 * READ-ONLY D1 access to the mail tables owned by `plentynights-mail`. The
 * query shapes (including the live unread subquery and the keyset cursor) mirror
 * WEBSITE/apps/admin/src/lib/server/inbox.ts; see PROVENANCE.md. Attachment
 * bytes are never selected here — only their R2 keys, which the byte routes
 * use. No new tables and no writes: the worker owns mail state.
 */

export type MailAttachment = {
	filename: string;
	type: string;
	size: number;
	r2Key: string;
	disposition: string;
	contentId: string | null;
};

export type MailThread = {
	id: string;
	mailbox: string;
	subject: string | null;
	counterParty: string;
	messageCount: number;
	unreadCount: number;
	lastMessageAt: string;
	createdAt: string;
	archivedAt: string | null;
};

export type MailInboundMessage = {
	id: string;
	threadId: string;
	mailbox: string;
	fromAddress: string;
	fromName: string | null;
	toAddress: string;
	subject: string | null;
	messageId: string | null;
	inReplyTo: string | null;
	referencesHeader: string | null;
	textBody: string | null;
	htmlBody: string | null;
	rawR2Key: string;
	rawSize: number;
	attachments: MailAttachment[];
	dmarc: string | null;
	receivedAt: string;
	readAt: string | null;
	createdAt: string;
};

export type ListThreadsOptions = {
	mailbox?: string;
	archived?: boolean;
	limit?: number;
	cursor?: string | null;
};

type ThreadRow = {
	id: string;
	mailbox: string;
	subject: string | null;
	counter_party: string;
	message_count: number;
	unread_count: number;
	last_message_at: string;
	created_at: string;
	archived_at: string | null;
	live_unread?: number | null;
};

type InboundRow = {
	id: string;
	thread_id: string;
	mailbox: string;
	from_address: string;
	from_name: string | null;
	to_address: string;
	subject: string | null;
	message_id: string | null;
	in_reply_to: string | null;
	references_header: string | null;
	text_body: string | null;
	html_body: string | null;
	raw_r2_key: string;
	raw_size: number;
	attachments: string;
	dmarc: string | null;
	received_at: string;
	read_at: string | null;
	created_at: string;
};

export const THREAD_PAGE_SIZE = 50;

function encodeCursor(row: Pick<ThreadRow, 'last_message_at' | 'id'>): string {
	return btoa(JSON.stringify([row.last_message_at, row.id]));
}

function decodeCursor(value: string | null | undefined): [string, string] | null {
	if (!value || value.length > 500) return null;
	try {
		const parsed: unknown = JSON.parse(atob(value));
		return Array.isArray(parsed) && parsed.length === 2 && parsed.every((part) => typeof part === 'string')
			? [parsed[0], parsed[1]]
			: null;
	} catch {
		return null;
	}
}

/** Attachment metadata is operator-entered JSON — one bad row must not 500 a thread. */
export function parseAttachments(value: string | null | undefined): MailAttachment[] {
	if (!value) return [];
	try {
		const parsed: unknown = JSON.parse(value);
		if (!Array.isArray(parsed)) return [];
		const attachments: MailAttachment[] = [];
		for (const entry of parsed) {
			if (!entry || typeof entry !== 'object' || typeof (entry as { filename?: unknown }).filename !== 'string')
				continue;
			const item = entry as Record<string, unknown>;
			attachments.push({
				filename: item['filename'] as string,
				type: typeof item['type'] === 'string' ? item['type'] : 'application/octet-stream',
				size: typeof item['size'] === 'number' ? item['size'] : 0,
				r2Key: typeof item['r2Key'] === 'string' ? item['r2Key'] : '',
				disposition: typeof item['disposition'] === 'string' ? item['disposition'] : 'attachment',
				contentId: typeof item['contentId'] === 'string' ? item['contentId'] : null
			});
		}
		return attachments;
	} catch {
		return [];
	}
}

function mapThread(row: ThreadRow): MailThread {
	return {
		id: row.id,
		mailbox: row.mailbox,
		subject: row.subject,
		counterParty: row.counter_party,
		messageCount: row.message_count,
		unreadCount: row.live_unread ?? row.unread_count,
		lastMessageAt: row.last_message_at,
		createdAt: row.created_at,
		archivedAt: row.archived_at
	};
}

function mapMessage(row: InboundRow): MailInboundMessage {
	return {
		id: row.id,
		threadId: row.thread_id,
		mailbox: row.mailbox,
		fromAddress: row.from_address,
		fromName: row.from_name,
		toAddress: row.to_address,
		subject: row.subject,
		messageId: row.message_id,
		inReplyTo: row.in_reply_to,
		referencesHeader: row.references_header,
		textBody: row.text_body,
		htmlBody: row.html_body,
		rawR2Key: row.raw_r2_key,
		rawSize: row.raw_size,
		attachments: parseAttachments(row.attachments),
		dmarc: row.dmarc,
		receivedAt: row.received_at,
		readAt: row.read_at,
		createdAt: row.created_at
	};
}

/** Newest `last_message_at` first; unread counted live from `mail_inbound.read_at`. */
export async function listThreads(
	db: D1Database,
	options: ListThreadsOptions = {}
): Promise<{ threads: MailThread[]; nextCursor: string | null }> {
	const mailbox = (options.mailbox ?? '').trim().slice(0, 200);
	const archived = options.archived === true;
	const limit = Math.min(Math.max(options.limit ?? THREAD_PAGE_SIZE, 1), 100);
	const cursor = decodeCursor(options.cursor ?? null);
	const where: string[] = [archived ? 't.archived_at IS NOT NULL' : 't.archived_at IS NULL'];
	const values: unknown[] = [];
	if (mailbox) {
		where.push('t.mailbox = ?');
		values.push(mailbox);
	}
	if (cursor) {
		where.push('(t.last_message_at < ? OR (t.last_message_at = ? AND t.id < ?))');
		values.push(cursor[0], cursor[0], cursor[1]);
	}
	const result = await db
		.prepare(
			`SELECT t.id, t.mailbox, t.subject, t.counter_party, t.message_count, t.unread_count,
				t.last_message_at, t.created_at, t.archived_at,
				(SELECT COUNT(*) FROM mail_inbound m WHERE m.thread_id = t.id AND m.read_at IS NULL) AS live_unread
			FROM mail_threads t WHERE ${where.join(' AND ')}
			ORDER BY t.last_message_at DESC, t.id DESC LIMIT ${limit + 1}`
		)
		.bind(...values)
		.all<ThreadRow>();
	const rows = result.results;
	const hasMore = rows.length > limit;
	const page = rows.slice(0, limit);
	return {
		threads: page.map(mapThread),
		nextCursor: hasMore && page.length ? encodeCursor(page.at(-1)!) : null
	};
}

/** Thread plus its messages in `received_at` order. Null when unknown. */
export async function getThread(db: D1Database, id: string): Promise<{ thread: MailThread; messages: MailInboundMessage[] } | null> {
	const [threadRow, messagesResult] = await Promise.all([
		db
			.prepare(
				`SELECT t.id, t.mailbox, t.subject, t.counter_party, t.message_count, t.unread_count,
					t.last_message_at, t.created_at, t.archived_at,
					(SELECT COUNT(*) FROM mail_inbound m WHERE m.thread_id = t.id AND m.read_at IS NULL) AS live_unread
				FROM mail_threads t WHERE t.id = ?`
			)
			.bind(id)
			.first<ThreadRow>(),
		db.prepare('SELECT * FROM mail_inbound WHERE thread_id = ? ORDER BY received_at ASC, id ASC').bind(id).all<InboundRow>()
	]);
	if (!threadRow) return null;
	return { thread: mapThread(threadRow), messages: messagesResult.results.map(mapMessage) };
}

/** One inbound message by id — the id comes from the thread page, never from an R2 key. */
export async function getInboundMessage(db: D1Database, id: string): Promise<MailInboundMessage | null> {
	const row = await db.prepare('SELECT * FROM mail_inbound WHERE id = ?').bind(id).first<InboundRow>();
	return row ? mapMessage(row) : null;
}

/** Mailbox vocabulary derived from the threads the operator can already see. */
export async function listMailboxes(db: D1Database): Promise<string[]> {
	const result = await db.prepare('SELECT DISTINCT mailbox FROM mail_threads ORDER BY mailbox ASC LIMIT 200').all<{
		mailbox: string;
	}>();
	return result.results.map((row) => row.mailbox).filter((value) => typeof value === 'string' && value.length > 0);
}
