import { redirect, type Handle, type HandleServerError } from '@sveltejs/kit';
import { verifySession } from './lib/auth.ts';
import { COOKIE_NAME, sessionSecret } from './lib/session.ts';

/** Static assets are public; every other path — including /logout — is gated. */
const PUBLIC_PATHS = new Set(['/login', '/favicon.ico', '/favicon.svg']);
const isPublic = (pathname: string): boolean => PUBLIC_PATHS.has(pathname) || pathname.startsWith('/_app/');

export const handle: Handle = async ({ event, resolve }) => {
	const pathname = event.url.pathname;
	const respond = async () => {
		const response = await resolve(event);
		if (!pathname.startsWith('/_app/')) response.headers.set('cache-control', 'private, no-store');
		return response;
	};

	if (isPublic(pathname)) return respond();

	const secret = sessionSecret(event.platform?.env);
	const cookie = event.cookies.get(COOKIE_NAME);
	if (!secret || !cookie || !(await verifySession(cookie, secret))) {
		if (cookie) event.cookies.delete(COOKIE_NAME, { path: '/' });
		redirect(302, '/login');
	}

	// The only assertion of authentication in the app. Routes may rely on it.
	event.locals.authenticated = true;
	return respond();
};

/** Operator-facing errors: never forward a driver or upstream error body. */
export const handleError: HandleServerError = ({ status }) => {
	if (status === 404) return { message: 'Not found' };
	if (status >= 500) return { message: 'Mail is temporarily unavailable' };
	return { message: 'Request failed' };
};
