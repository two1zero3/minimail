import { redirect } from '@sveltejs/kit';
import { SESSION_MAX_AGE_SECONDS, verifySession } from './auth.ts';

export const COOKIE_NAME = 'minimail_session';

export type SessionCookieOptions = {
	path: string;
	httpOnly: boolean;
	secure: boolean;
	sameSite: 'lax';
	maxAge: number;
};

/**
 * Host-only by construction: no `domain` key ever appears here. `secure`
 * follows the request scheme, mirroring the admin login — a local http dev
 * server can still sign in, while every https request gets a secure cookie.
 */
export function sessionCookieOptions(url: URL): SessionCookieOptions {
	return {
		path: '/',
		httpOnly: true,
		secure: url.protocol === 'https:',
		sameSite: 'lax',
		maxAge: SESSION_MAX_AGE_SECONDS
	};
}

export function sessionSecret(env: unknown): string | null {
	const value = (env as { MINIMAIL_SESSION_SECRET?: unknown } | null | undefined)?.MINIMAIL_SESSION_SECRET;
	return typeof value === 'string' && value.trim() ? value.trim() : null;
}

export type SessionEvent = {
	url: URL;
	cookies: { get(name: string): string | undefined };
	platform?: { env?: unknown } | undefined;
};

/** True only for a signed, unexpired cookie. */
export async function hasSession(event: SessionEvent): Promise<boolean> {
	const secret = sessionSecret(event.platform?.env);
	const cookie = event.cookies.get(COOKIE_NAME);
	if (!secret || !cookie) return false;
	return verifySession(cookie, secret);
}

/**
 * An explicit second gate for the R2 byte routes. `hooks.server.ts` already
 * gates every route; this keeps those endpoints safe even if a future hook is
 * accidentally narrowed, and makes the refusal testable on its own.
 */
export async function requireSession(event: SessionEvent): Promise<void> {
	if (await hasSession(event)) return;
	redirect(302, '/login');
}
