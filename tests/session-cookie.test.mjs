import assert from 'node:assert/strict';
import test from 'node:test';
import { SESSION_MAX_AGE_SECONDS } from '../src/lib/auth.ts';
import { COOKIE_NAME, hasSession, sessionCookieOptions, sessionSecret } from '../src/lib/session.ts';
import { signSession } from '../src/lib/auth.ts';

test('cookie name, flags and seven-day age', () => {
	assert.equal(COOKIE_NAME, 'minimail_session');
	for (const [origin, expectedSecure] of [
		['https://mail.plentynights.com', true],
		['http://127.0.0.1:5173', false]
	]) {
		const options = sessionCookieOptions(new URL(origin));
		assert.equal(options.httpOnly, true);
		assert.equal(options.secure, expectedSecure);
		assert.equal(options.sameSite, 'lax');
		assert.equal(options.path, '/');
		assert.equal(options.maxAge, SESSION_MAX_AGE_SECONDS);
		assert.equal(SESSION_MAX_AGE_SECONDS, 7 * 24 * 60 * 60);
		// Host-only: no `domain` key at all.
		assert.equal('domain' in options, false);
	}
});

test('only a signed cookie under the right name authenticates', async () => {
	const secret = 'session-secret';
	const signed = await signSession(`${Date.now()}:id-1`, secret);
	const event = (cookie) => ({
		url: new URL('https://mail.plentynights.com/'),
		cookies: { get: (name) => (name === COOKIE_NAME ? cookie : undefined) },
		platform: { env: { MINIMAIL_SESSION_SECRET: secret } }
	});
	assert.equal(await hasSession(event(signed)), true);
	assert.equal(await hasSession(event(`${signed.slice(0, -1)}X`)), false);
	assert.equal(await hasSession(event(null)), false);
	assert.equal(await hasSession({ ...event(signed), platform: { env: {} } }), false);
	assert.equal(sessionSecret({}), null);
	assert.equal(sessionSecret({ MINIMAIL_SESSION_SECRET: '  ' }), null);
});
