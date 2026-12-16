import assert from 'node:assert/strict';
import test from 'node:test';
import { signSession } from '../src/lib/auth.ts';
import { COOKIE_NAME } from '../src/lib/session.ts';
import { GET as attachmentGet } from '../src/routes/thread/[id]/attachment/[n]/+server.ts';
import { GET as rawGet } from '../src/routes/thread/[id]/raw/+server.ts';
import { bytes, createD1Mock, createR2Bucket, inboundRow } from './support/mocks.mjs';

const SECRET = 'session-secret';
const signed = await signSession(`${Date.now()}:id-1`, SECRET);
const forged = `${signed.slice(0, signed.lastIndexOf('.'))}.!${signed.slice(signed.lastIndexOf('.') + 1)}`;

function makeEvent({ handler, cookie, params, objects } = {}) {
	const db = createD1Mock(handler ?? (() => inboundRow()));
	const bucket = createR2Bucket(objects ?? { 'raw/m-1': bytes('RAW-MIME'), 'att/m-1/0-a.txt': bytes('FILE') });
	return {
		calls: db.calls,
		bucket,
		event: {
			url: new URL('https://mail.plentynights.com/thread/m-1/raw'),
			params: params ?? { id: 'm-1' },
			cookies: { get: (name) => (name === COOKIE_NAME ? cookie : undefined) },
			platform: {
				env: {
					MINIMAIL_SESSION_SECRET: SECRET,
					MAIL_DB: db,
					MAIL_BUCKET: bucket
				}
			}
		}
	};
}

const redirected = (error) => error?.status === 302 && error?.location === '/login';

test('raw and attachment routes refuse missing and forged cookies before touching D1 or R2', async () => {
	for (const get of [rawGet, attachmentGet]) {
		for (const cookie of [undefined, forged]) {
			const { event, calls, bucket } = makeEvent({ cookie, params: { id: 'm-1', n: '0' } });
			await assert.rejects(get(event), redirected);
			assert.equal(calls.length, 0);
			assert.equal(bucket.gets.length, 0);
		}
	}
});

test('raw bytes come from the R2 key held in D1, not from the URL', async () => {
	const { event, bucket, calls } = makeEvent({ cookie: signed });
	const response = await rawGet(event);
	assert.equal(response.status, 200);
	assert.equal(await response.text(), 'RAW-MIME');
	assert.equal(response.headers.get('content-type'), 'message/rfc822');
	assert.equal(response.headers.get('cache-control'), 'private, no-store');
	assert.deepEqual(bucket.gets, ['raw/m-1']);
	assert.equal(calls[0].values[0], 'm-1');
});

test('attachment bytes use the indexed D1 metadata; bad indexes and fake keys are refused', async () => {
	const row = inboundRow({
		attachments: JSON.stringify([{ filename: 'a.txt', type: 'text/plain', size: 4, r2Key: 'att/m-1/0-a.txt' }])
	});
	const good = makeEvent({ cookie: signed, handler: () => row, params: { id: 'm-1', n: '0' } });
	const response = await attachmentGet(good.event);
	assert.equal(await response.text(), 'FILE');
	assert.deepEqual(good.bucket.gets, ['att/m-1/0-a.txt']);
	assert.equal(response.headers.get('content-disposition'), 'attachment; filename="a.txt"');

	for (const n of ['1', '-1', 'nope']) {
		const { event, bucket } = makeEvent({ cookie: signed, handler: () => row, params: { id: 'm-1', n } });
		await assert.rejects(attachmentGet(event), (error) => error?.status === 400 || error?.status === 404);
		assert.equal(bucket.gets.length, 0);
	}
});
