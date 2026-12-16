import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getDB } from '../../../lib/server/db.ts';
import { getThread } from '../../../lib/server/inbox.ts';
import { isMailerConfigured } from '../../../lib/server/mailer.ts';
import { replyToThread } from '../../../lib/server/reply.ts';

export const load: PageServerLoad = async ({ params, platform }) => {
	const db = getDB(platform);
	if (!db) return { thread: null, messages: [], replyTo: '', subject: '', configured: false, mailConfigured: false };
	const detail = await getThread(db, params.id);
	if (!detail) return { thread: null, messages: [], replyTo: '', subject: '', configured: true, mailConfigured: false };
	const newest = detail.messages.at(-1);
	return {
		thread: detail.thread,
		messages: detail.messages,
		replyTo: newest?.fromAddress ?? '',
		subject: detail.thread.subject ? `Re: ${detail.thread.subject.replace(/^Re:\s*/i, '')}` : 'Re: your message',
		configured: true,
		mailConfigured: isMailerConfigured(platform?.env)
	};
};

export const actions: Actions = {
	reply: async ({ request, platform }) => {
		const db = getDB(platform);
		if (!db) return fail(503, { message: 'Mail database is unavailable' });
		const form = await request.formData();
		const value = (key: string): string => {
			const raw = form.get(key);
			return typeof raw === 'string' ? raw : '';
		};
		const result = await replyToThread({
			db,
			env: platform?.env,
			id: value('id'),
			to: value('to'),
			subject: value('subject'),
			body: value('body')
		});
		if (!result.ok) return fail(result.status, { message: result.message });
		return { success: true, message: result.message };
	}
};
