import { fail, redirect } from '@sveltejs/kit';
import { constantTimeTextEqual, signSession } from './auth.ts';
import { clearAuthRateLimit, getRateLimitStatus, recordFailedAuthAttempt } from './rate-limit.ts';
import { COOKIE_NAME, sessionCookieOptions, sessionSecret, type SessionCookieOptions } from './session.ts';

type LoginEnv = {
	MINIMAIL_PASSWORD?: unknown;
	MINIMAIL_SESSION_SECRET?: unknown;
};

export type LoginEvent = {
	request: Request;
	url: URL;
	platform?: { env?: unknown } | undefined;
	cookies: { set(name: string, value: string, options: SessionCookieOptions): void };
	setHeaders?: (headers: Record<string, string>) => void;
	getClientAddress?: () => string;
};

function clientIdentifier(event: LoginEvent): string {
	try {
		return event.getClientAddress?.() ?? 'unknown';
	} catch {
		return 'unknown';
	}
}

/**
 * The only credential check in the app. Missing configuration fails closed
 * BEFORE any password comparison and before any cookie is set.
 */
export async function loginAction(event: LoginEvent) {
	const form = await event.request.formData();
	const password = form.get('password');
	if (typeof password !== 'string' || !password) return fail(400, { message: 'Password is required' });

	const env = (event.platform?.env ?? {}) as LoginEnv;
	const expectedPassword = typeof env.MINIMAIL_PASSWORD === 'string' ? env.MINIMAIL_PASSWORD : '';
	const secret = sessionSecret(env);
	if (!expectedPassword || !secret) return fail(500, { message: 'Mail sign-in is not configured' });

	const identifier = clientIdentifier(event);
	const current = getRateLimitStatus(identifier);
	if (current.limited) {
		event.setHeaders?.({ 'retry-after': String(current.retryAfterSeconds) });
		return fail(429, { message: 'Too many attempts. Please wait before trying again.' });
	}

	if (!(await constantTimeTextEqual(password, expectedPassword))) {
		const updated = recordFailedAuthAttempt(identifier);
		if (updated.limited) event.setHeaders?.({ 'retry-after': String(updated.retryAfterSeconds) });
		return fail(updated.limited ? 429 : 401, {
			message: updated.limited ? 'Too many attempts. Please wait before trying again.' : 'Invalid credentials'
		});
	}

	clearAuthRateLimit(identifier);
	const payload = `${Date.now()}:${crypto.randomUUID()}`;
	const signed = await signSession(payload, secret);
	// No `domain` option: the cookie is host-only for mail.plentynights.com.
	event.cookies.set(COOKIE_NAME, signed, sessionCookieOptions(event.url));
	redirect(302, '/');
}
