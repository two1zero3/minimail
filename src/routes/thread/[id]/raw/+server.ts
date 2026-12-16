import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getBucket, getDB } from '../../../../lib/server/db.ts';
import { getInboundMessage } from '../../../../lib/server/inbox.ts';
import { requireSession } from '../../../../lib/session.ts';

/**
 * Original MIME bytes from R2, behind the host-only session cookie. `[id]` is
 * the INBOUND MESSAGE id linked from the thread page (mirroring the admin's
 * `/inbox/[id]/raw`), not an R2 key: the key is looked up in D1 here and never
 * taken from the URL.
 */
export const GET: RequestHandler = async (event) => {
	await requireSession(event);
	const bucket = getBucket(event.platform);
	const db = getDB(event.platform);
	if (!bucket || !db) throw error(503, 'Mail storage is not configured');

	const message = await getInboundMessage(db, event.params.id);
	if (!message) throw error(404, 'Message not found');
	const object = await bucket.get(message.rawR2Key);
	if (!object) throw error(404, 'Raw message missing from R2');
	const bytes = await object.arrayBuffer();

	return new Response(bytes, {
		headers: {
			'content-type': 'message/rfc822',
			'content-length': String(bytes.byteLength),
			'content-disposition': `attachment; filename="${message.id}.eml"`,
			'cache-control': 'private, no-store'
		}
	});
};
