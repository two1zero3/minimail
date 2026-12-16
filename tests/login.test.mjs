import assert from 'node:assert/strict';
import test from 'node:test';
import { loginAction } from '../src/lib/login.ts';
import { resetRateLimitForTests } from '../src/lib/rate-limit.ts';
import { COOKIE_NAME } from '../src/lib/session.ts';
import { verifySession } from '../src/lib/auth.ts';

function makeEvent({ password = 'correct horse', env = {}, address = '192.0.2.5' } = {}) {
	const form = new FormData();
	if (password !== null) form.set('password', password);
	const cookies = [];
	const headers = [];
	return {
		cookies,
		headers,
		event: {
			request: new Request('https://mail.plentynights.com/login', { method: 'POST', body: form }),
			url: new URL('https://mail.plentynights.com/login'),
			platform: { env },
			cookies: { set(name, value, options) { cookies.push({ name, value, options }); } },
			setHeaders(values) { headers.push(values); },
			getClientAddress() { return address; }
		}
	};
}

test('refuses to sign in when the password or session secret is unset', async () => {
	resetRateLimitForTests();
	for (const env of [{}, { MINIMAIL_PASSWORD: 'correct horse' }, { MINIMAIL_SESSION_SECRET: 'secret' }]) {
		const { event, cookies } = makeEvent({ env });
		const result = await loginAction(event);
		assert.equal(result.status, 500);
		assert.match(result.data.message, /not configured/);
		assert.equal(cookies.length, 0);
	}
});

test('a correct password sets one signed host-only cookie and redirects', async () => {
	resetRateLimitForTests();
	const secret = 'session-secret';
	const { event, cookies } = makeEvent({ env: { MINIMAIL_PASSWORD: 'correct horse', MINIMAIL_SESSION_SECRET: secret } });
	await assert.rejects(loginAction(event), (error) => error.status === 302 && error.location === '/');
	assert.equal(cookies.length, 1);
	assert.equal(cookies[0].name, COOKIE_NAME);
	assert.equal(cookies[0].options.httpOnly, true);
	assert.equal(cookies[0].options.secure, true);
	assert.equal(cookies[0].options.sameSite, 'lax');
	assert.equal(cookies[0].options.path, '/');
	assert.equal('domain' in cookies[0].options, false);
	assert.equal(await verifySession(cookies[0].value, secret), true);
});

test('wrong password is refused and repeated failures are rate limited', async () => {
	resetRateLimitForTests();
	const env = { MINIMAIL_PASSWORD: 'correct horse', MINIMAIL_SESSION_SECRET: 'secret' };
	for (let i = 0; i < 5; i += 1) {
		const { event, cookies } = makeEvent({ password: 'wrong', env });
		const result = await loginAction(event);
		assert.equal(result.status, i === 4 ? 429 : 401);
		assert.equal(cookies.length, 0);
	}
	const { event, headers } = makeEvent({ password: 'correct horse', env });
	const result = await loginAction(event);
	assert.equal(result.status, 429);
	assert.ok(Number.isInteger(Number(headers[0]['retry-after'])));
	assert.ok(Number(headers[0]['retry-after']) > 0);
	assert.match(result.data.message, /Too many attempts/);
});

test('missing form password is a 400 before any env is read', async () => {
	resetRateLimitForTests();
	const { event } = makeEvent({ password: null });
	const result = await loginAction(event);
	assert.equal(result.status, 400);
});
