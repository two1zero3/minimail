import assert from 'node:assert/strict';
import test from 'node:test';
import { getInboundMessage, getThread, listMailboxes, listThreads } from '../src/lib/server/inbox.ts';
import { createD1Mock, inboundRow, threadRow } from './support/mocks.mjs';

test('listThreads applies archive, mailbox and keyset cursor in the D1 query', async () => {
	const cursor = btoa(JSON.stringify(['2026-01-02T10:00:00Z', 't-1']));
	const rows = [threadRow({ id: 't-1' }), threadRow({ id: 't-0' })];
	const db = createD1Mock(() => rows);
	const { threads, nextCursor } = await listThreads(db, {
		mailbox: 'hello@plentynights.com',
		archived: true,
		cursor,
		limit: 1
	});
	const call = db.calls[0];
	assert.match(call.sql, /t\.archived_at IS NOT NULL/);
	assert.match(call.sql, /t\.mailbox = \?/);
	assert.match(call.sql, /t\.last_message_at < \? OR \(t\.last_message_at = \? AND t\.id < \?\)/);
	assert.match(call.sql, /AS live_unread/);
	assert.match(call.sql, /ORDER BY t\.last_message_at DESC, t\.id DESC LIMIT 2/);
	assert.deepEqual(call.values, ['hello@plentynights.com', '2026-01-02T10:00:00Z', '2026-01-02T10:00:00Z', 't-1']);
	assert.equal(threads.length, 1);
	assert.equal(threads[0].unreadCount, 1);
	assert.equal(threads[0].counterParty, 'sender@example.com');
	assert.deepEqual(JSON.parse(atob(nextCursor)), ['2026-01-02T10:00:00Z', 't-1']);
});

test('listThreads defaults to the unarchived view and stops at one page', async () => {
	const db = createD1Mock(() => [threadRow()]);
	const result = await listThreads(db);
	assert.match(db.calls[0].sql, /t\.archived_at IS NULL/);
	assert.deepEqual(db.calls[0].values, []);
	assert.match(db.calls[0].sql, /LIMIT 51/);
	assert.equal(result.nextCursor, null);
});

test('getThread reads D1 rows for the thread and its messages in received order', async () => {
	const db = createD1Mock(({ mode }) =>
		mode === 'first' ? threadRow() : [inboundRow(), inboundRow({ id: 'm-2', message_id: '<new@example.com>' })]
	);
	const detail = await getThread(db, 't-1');
	assert.equal(detail.thread.id, 't-1');
	assert.deepEqual(detail.messages.map((m) => m.id), ['m-1', 'm-2']);
	assert.equal(detail.messages[0].messageId, '<old@example.com>');
	assert.equal(detail.messages[0].rawR2Key, 'raw/m-1');
	assert.match(db.calls[0].sql, /FROM mail_threads t WHERE t\.id = \?/);
	assert.match(db.calls[1].sql, /ORDER BY received_at ASC, id ASC/);
	assert.deepEqual(db.calls[0].values, ['t-1']);
});

test('getInboundMessage parses attachment metadata defensively', async () => {
	const db = createD1Mock(() =>
		inboundRow({
			attachments: JSON.stringify([
				{ filename: 'a.txt', type: 'text/plain', size: 3, r2Key: 'att/m-1/0-a.txt' },
				{ filename: 7 }
			])
		})
	);
	const message = await getInboundMessage(db, 'm-1');
	assert.equal(message.attachments.length, 1);
	assert.equal(message.attachments[0].r2Key, 'att/m-1/0-a.txt');
});

test('listMailboxes derives the vocabulary from mail_threads only', async () => {
	const db = createD1Mock(() => [{ mailbox: 'a@example.com' }, { mailbox: 'b@example.com' }]);
	assert.deepEqual(await listMailboxes(db), ['a@example.com', 'b@example.com']);
	assert.match(db.calls[0].sql, /SELECT DISTINCT mailbox FROM mail_threads/);
});
