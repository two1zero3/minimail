import type { LayoutServerLoad } from './$types';

/** hooks.server.ts is the only writer of `locals.authenticated`. */
export const load: LayoutServerLoad = ({ locals }) => ({ authenticated: locals.authenticated === true });
