import assert from 'node:assert/strict';
import test from 'node:test';
import { buildThreadingHeaders, replyToThread } from '../src/lib/server/reply.ts';
import { createD1Mock, inboundRow, threadRow } from './support/mocks.mjs';

const message = (overrides) => ({ ...inboundRow(), ...overrides });

test('threading uses the newest RFC 5322 message_id and extends its References', () => {
	const headers = buildThreadingHeaders([
		message({ id: 'm-1', messageId: '<root@example.com>', referencesHeader: null }),
		message({ id: 'm-2', messageId: null, referencesHeader: null }),
		message({ id: 'm-3', messageId: '<new@example.com>', referencesHeader: '<root@example.com>' })
	]);
	assert.equal(headers['In-Reply-To'], '<new@example.com>');
	assert.equal(headers['References'], '<root@example.com> <new@example.com>');
	assert.deepEqual(buildThreadingHeaders([message({ messageId: null })]), {});
});

test('header values containing CRLF from D1 are dropped rather than injected', () => {
	assert.deepEqual(buildThreadingHeaders([message({ messageId: '<a@example.com>\r\nBcc: victim@example.com' })]), {});
});

test('reply POST carries Bearer key, RFC headers and the escaped body', async () => {
	const db = createD1Mock(({ mode }) =>
		mode === 'first'
			? threadRow()
			: [
					message({ id: 'm-1', messageId: '<old@example.com>' }),
					message({ id: 'm-2', message_id: '<new@example.com>', references_header: '<root@example.com>' })
				]
	);
	let captured;
	const fetchImpl = async (url, init) => {
		captured = { url, init };
		return new Response(JSON.stringify({ id: 'msg_1' }), { status: 200, headers: { 'content-type': 'application/json' } });
	};
	const result = await replyToThread({
		db,
		env: { MAIL_API_URL: 'https://example.com/', MAIL_API_KEY: 'api-key-123' },
		id: 't-1',
		to: 'sender@example.com',
		subject: 'Re: A subject',
		body: 'Line one\n<script>alert(1)</script>',
		fetchImpl
	});
	assert.deepEqual(result, { ok: true, message: 'Reply sent to sender@example.com' });
	assert.equal(captured.url, 'https://example.com/v1/emails');
	assert.equal(captured.init.method, 'POST');
	assert.equal(captured.init.headers.authorization, 'Bearer api-key-123');
	assert.ok(captured.init.headers['idempotency-key']);
	const body = JSON.parse(captured.init.body);
	assert.equal(body.from, 'hello@plentynights.com');
	assert.deepEqual(body.to, ['sender@example.com']);
	assert.equal('reply_to' in body, false);
	assert.equal(body.subject, 'Re: A subject');
	assert.equal(body.text, 'Line one\n<script>alert(1)</script>');
	assert.ok(!body.html.includes('<script>'));
	assert.ok(body.html.includes('&lt;script&gt;'));
	assert.equal(body.headers['In-Reply-To'], '<new@example.com>');
	assert.equal(body.headers['References'], '<root@example.com> <new@example.com>');
});

test('reply fails closed without env and never echoes the key', async () => {
	let calls = 0;
	const fetchImpl = async () => { calls += 1; return new Response('{}'); };
	for (const env of [undefined, {}, { MAIL_API_KEY: 'api-key-123' }, { MAIL_API_URL: 'https://example.com' }]) {
		const result = await replyToThread({
			db: createD1Mock(() => null),
			env,
			id: 't-1',
			to: 'sender@example.com',
			subject: 'Re: A subject',
			body: 'hello',
			fetchImpl
		});
		assert.equal(result.ok, false);
		assert.equal(result.status, 503);
		assert.match(result.message, /not configured/);
		assert.equal(JSON.stringify(result).includes('api-key-123'), false);
	}
	assert.equal(calls, 0);
});

test('an upstream error that echoes the key is redacted', async () => {
	const db = createD1Mock(({ mode }) => (mode === 'first' ? threadRow() : [message()]));
	const fetchImpl = async () =>
		new Response(JSON.stringify({ error: 'bad key api-key-123' }), { status: 400, headers: { 'content-type': 'application/json' } });
	const result = await replyToThread({
		db,
		env: { MAIL_API_URL: 'https://example.com', MAIL_API_KEY: 'api-key-123' },
		id: 't-1',
		to: 'sender@example.com',
		subject: 'Re: A subject',
		body: 'hello',
		fetchImpl
	});
	assert.equal(result.ok, false);
	assert.equal(JSON.stringify(result).includes('api-key-123'), false);
	assert.match(result.message, /redacted/);
});
