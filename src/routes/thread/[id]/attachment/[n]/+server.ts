import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getBucket, getDB } from '../../../../../lib/server/db.ts';
import { getInboundMessage } from '../../../../../lib/server/inbox.ts';
import { requireSession } from '../../../../../lib/session.ts';

/**
 * One attachment from R2, behind the session cookie. `[id]` is the inbound
 * message id and `n` indexes its `attachments` JSON in D1. The R2 key comes
 * from that row — never from either URL parameter — so a crafted URL cannot
 * probe arbitrary objects in the bucket. Mirrors the admin attachment route.
 */
export const GET: RequestHandler = async (event) => {
	await requireSession(event);
	const index = Number(event.params.n);
	if (!Number.isInteger(index) || index < 0) throw error(400, 'Invalid attachment index');

	const bucket = getBucket(event.platform);
	const db = getDB(event.platform);
	if (!bucket || !db) throw error(503, 'Mail storage is not configured');

	const message = await getInboundMessage(db, event.params.id);
	if (!message) throw error(404, 'Message not found');
	const attachment = message.attachments[index];
	if (!attachment || !attachment.r2Key) throw error(404, 'Attachment not found');

	const object = await bucket.get(attachment.r2Key);
	if (!object) throw error(404, 'Attachment object missing from R2');
	const bytes = await object.arrayBuffer();

	// The filename came from an inbound message: sanitise it before it enters a header.
	const safeName = attachment.filename.replace(/[^\w.\- ]+/g, '_').slice(0, 120) || 'attachment';
	return new Response(bytes, {
		headers: {
			'content-type': attachment.type || 'application/octet-stream',
			'content-length': String(bytes.byteLength),
			'content-disposition': `attachment; filename="${safeName}"`,
			'cache-control': 'private, no-store'
		}
	});
};
