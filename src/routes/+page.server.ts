import type { PageServerLoad } from './$types';
import { getDB } from '../lib/server/db.ts';
import { listMailboxes, listThreads, THREAD_PAGE_SIZE } from '../lib/server/inbox.ts';

export const load: PageServerLoad = async ({ url, platform }) => {
	const db = getDB(platform);
	const mailbox = (url.searchParams.get('mailbox') ?? '').trim().slice(0, 200);
	const archived = url.searchParams.get('archived') === 'archived';
	const cursor = url.searchParams.get('cursor');
	if (!db) return { threads: [], mailboxes: [], mailbox, archived, nextCursor: null, configured: false };
	const [{ threads, nextCursor }, mailboxes] = await Promise.all([
		listThreads(db, { mailbox, archived, cursor, limit: THREAD_PAGE_SIZE }),
		listMailboxes(db)
	]);
	return { threads, mailboxes, mailbox, archived, nextCursor, configured: true };
};
