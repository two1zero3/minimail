import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { loginAction } from '../src/lib/login.ts';
import { replyToThread } from '../src/lib/server/reply.ts';
import { createD1Mock, inboundRow, threadRow } from './support/mocks.mjs';

const ROOT = new URL('../src/', import.meta.url).pathname;

function svelteFiles(directory = ROOT) {
	return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
		const path = join(directory, entry.name);
		return entry.isDirectory() ? svelteFiles(path) : entry.name.endsWith('.svelte') ? [path] : [];
	});
}

test('no component can render a secret or mark inbound bodies as trusted HTML', () => {
	const files = svelteFiles();
	assert.ok(files.length >= 15);
	for (const path of files) {
		const source = readFileSync(path, 'utf8');
		assert.equal(source.includes('MAIL_API_KEY'), false, `${path} mentions the API key`);
		assert.equal(source.includes('MINIMAIL_SESSION_SECRET'), false, `${path} mentions the session secret`);
		assert.equal(source.includes('MINIMAIL_PASSWORD'), false, `${path} mentions the password`);
		assert.equal(source.includes('{@html'), false, `${path} uses unchecked HTML`);
		assert.equal(source.includes('platform.env'), false, `${path} reads Worker env`);
	}
});

test('action failures never serialise a secret, even when the env holds one', async () => {
	const key = 'extremely-secret-key-xyz';
	const form = new FormData();
	form.set('password', 'wrong');
	const result = await loginAction({
		request: new Request('https://mail.plentynights.com/login', { method: 'POST', body: form }),
		url: new URL('https://mail.plentynights.com/login'),
		platform: { env: { MINIMAIL_PASSWORD: 'right', MINIMAIL_SESSION_SECRET: key } },
		cookies: { set() { assert.fail('no cookie on a failed login'); } },
		getClientAddress: () => '198.51.100.9'
	});
	assert.equal(result.status, 401);
	assert.equal(JSON.stringify(result).includes(key), false);

	const db = createD1Mock(({ mode }) => (mode === 'first' ? threadRow() : [inboundRow()]));
	const replied = await replyToThread({
		db,
		env: { MAIL_API_URL: undefined, MAIL_API_KEY: key },
		id: 't-1',
		to: 'sender@example.com',
		subject: 'Re: A subject',
		body: 'hello',
		fetchImpl: async () => assert.fail('no fetch without a configured URL')
	});
	assert.equal(replied.ok, false);
	assert.equal(JSON.stringify(replied).includes(key), false);
});
