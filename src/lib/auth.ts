/**
 * Session signing and constant-time comparisons. Web Crypto only: this module
 * runs inside a Cloudflare Worker, so there is no Node `crypto` import here.
 * Pattern mirrored from WEBSITE/apps/admin/src/lib/auth.ts (see PROVENANCE.md).
 */
const encoder = new TextEncoder();

export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;
const SESSION_MAX_AGE_MS = SESSION_MAX_AGE_SECONDS * 1000;
const MAX_COOKIE_LENGTH = 4096;

/** Comparisons work on fixed-size buffers so password length is not compared. */
const FIXED_INPUT_BYTES = 4096;

function toBase64Url(bytes: Uint8Array): string {
	return btoa(String.fromCharCode(...bytes))
		.replace(/\+/g, '-')
		.replace(/\//g, '_')
		.replace(/=+$/g, '');
}

function fromBase64Url(input: string): Uint8Array {
	if (!input || !/^[A-Za-z0-9_-]+$/.test(input)) throw new Error('Invalid base64url value');
	const padded = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=');
	const raw = atob(padded);
	return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Equal-length byte compare; never short-circuits on a matching prefix. */
function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
	let difference = a.length ^ b.length;
	const length = Math.max(a.length, b.length);
	for (let index = 0; index < length; index += 1) {
		difference |= (a[index] ?? 0) ^ (b[index] ?? 0);
	}
	return difference === 0;
}

async function hmac(message: string, secret: string): Promise<string> {
	const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
		'sign'
	]);
	const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
	return toBase64Url(new Uint8Array(signature));
}

export async function signSession(payload: string, secret: string): Promise<string> {
	const signature = await hmac(payload, secret);
	return `${payload}.${signature}`;
}

/**
 * Verifies both the HMAC and the issued-at payload. A malformed cookie, a bad
 * signature, an old cookie and a cookie signed with another secret are all
 * simply `false` — no distinction reaches the caller.
 */
export async function verifySession(cookieValue: string, secret: string): Promise<boolean> {
	if (!cookieValue || cookieValue.length > MAX_COOKIE_LENGTH) return false;
	const lastDot = cookieValue.lastIndexOf('.');
	if (lastDot <= 0) return false;

	const payload = cookieValue.slice(0, lastDot);
	const providedSignature = cookieValue.slice(lastDot + 1);
	const expectedSignature = await hmac(payload, secret);

	try {
		if (!timingSafeEqualBytes(fromBase64Url(providedSignature), fromBase64Url(expectedSignature))) return false;
	} catch {
		return false;
	}

	// A credential must never be usable forever, even if it never leaks: the
	// signature covers the timestamp, and the timestamp bounds the lifetime.
	const separator = payload.indexOf(':');
	if (separator <= 0 || separator === payload.length - 1) return false;
	const issuedAt = Number(payload.slice(0, separator));
	if (!Number.isSafeInteger(issuedAt)) return false;
	const age = Date.now() - issuedAt;
	return age >= 0 && age <= SESSION_MAX_AGE_MS;
}

/**
 * Password check for the login form. Both inputs are padded to the same fixed
 * length before SHA-256, then two 32-byte digests are compared in a loop that
 * does not break early. No string equality, no `===` on the secret.
 */
export async function constantTimeTextEqual(candidate: string, expected: string): Promise<boolean> {
	const candidateBytes = encoder.encode(candidate);
	const expectedBytes = encoder.encode(expected);
	const oversized = candidateBytes.length > FIXED_INPUT_BYTES || expectedBytes.length > FIXED_INPUT_BYTES;
	const padded = (value: Uint8Array): ArrayBuffer => {
		const buffer = new ArrayBuffer(FIXED_INPUT_BYTES);
		new Uint8Array(buffer).set(value.subarray(0, FIXED_INPUT_BYTES));
		return buffer;
	};
	const [candidateDigest, expectedDigest] = await Promise.all([
		crypto.subtle.digest('SHA-256', padded(candidateBytes)),
		crypto.subtle.digest('SHA-256', padded(expectedBytes))
	]);
	return !oversized && timingSafeEqualBytes(new Uint8Array(candidateDigest), new Uint8Array(expectedDigest));
}
