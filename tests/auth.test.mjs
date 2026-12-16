import assert from 'node:assert/strict';
import test from 'node:test';
import { constantTimeTextEqual, SESSION_MAX_AGE_SECONDS, signSession, verifySession } from '../src/lib/auth.ts';

const SECRET = 'a-long-session-secret';

test('signed session verifies and expires after seven days', async () => {
	const issued = Date.now() - 1000;
	const signed = await signSession(`${issued}:id-1`, SECRET);
	assert.equal(await verifySession(signed, SECRET), true);
	const realNow = Date.now;
	try {
		Date.now = () => issued + SESSION_MAX_AGE_SECONDS * 1000 - 1;
		assert.equal(await verifySession(signed, SECRET), true);
		Date.now = () => issued + SESSION_MAX_AGE_SECONDS * 1000 + 1;
		assert.equal(await verifySession(signed, SECRET), false);
	} finally {
		Date.now = realNow;
	}
});

test('tampered payload, tampered signature, wrong secret and malformed cookies are rejected', async () => {
	const signed = await signSession(`${Date.now() - 1000}:id-1`, SECRET);
	const [payload, signature] = signed.split('.');
	assert.equal(await verifySession(`${payload}x.${signature}`, SECRET), false);
	// Change the FIRST base64 char: the final char carries only 4 significant bits.
	const tamperedSignature = `${signature[0] === 'A' ? 'B' : 'A'}${signature.slice(1)}`;
assert.equal(await verifySession(`${payload}.${tamperedSignature}`, SECRET), false);
	assert.equal(await verifySession(signed, 'another-secret'), false);
	for (const bad of ['', 'no-dot', '.onlysig', 'a.b.c', 'a.!!!', `${'x'.repeat(5000)}.abc`]) {
		assert.equal(await verifySession(bad, SECRET), false);
	}
});

test('password equality is constant-time over padded digests', async () => {
	assert.equal(await constantTimeTextEqual('hunter2', 'hunter2'), true);
	assert.equal(await constantTimeTextEqual('hunter2', 'Hunter2'), false);
	assert.equal(await constantTimeTextEqual('hunter', 'hunter2'), false);
	assert.equal(await constantTimeTextEqual('a'.repeat(5000), 'a'.repeat(5000) + 'x'), false);
});
