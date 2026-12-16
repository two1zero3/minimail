/**
 * The only code that talks to `plentynights-mail`'s send API. Pattern mirrored
 * from WEBSITE/apps/admin/src/lib/server/mailer.ts (see PROVENANCE.md).
 * The bearer key is read from Worker env and is only ever placed on an
 * outbound request header. Missing config fails closed with a 503 reason that
 * contains no credential.
 */
export type MailSendInput = {
	from?: string;
	to: string;
	subject: string;
	text?: string;
	html?: string;
	replyTo?: string;
	headers?: Record<string, string>;
};

export type MailSendResult = { ok: true; id: string | null } | { ok: false; reason: string; status: 429 | 500 | 503 };

export type MailEnv = {
	MAIL_API_URL?: unknown;
	MAIL_API_KEY?: unknown;
};

function mailApiBase(env: MailEnv | undefined): string | null {
	const raw = env?.MAIL_API_URL;
	const url = typeof raw === 'string' ? raw.trim().replace(/\/+$/, '') : '';
	return url || null;
}

function apiKey(env: MailEnv | undefined): string {
	const raw = env?.MAIL_API_KEY;
	return typeof raw === 'string' ? raw.trim() : '';
}

export function isMailerConfigured(env: MailEnv | undefined): boolean {
	return Boolean(mailApiBase(env) && apiKey(env));
}

/** Never let an upstream error echo the bearer key back into an action result. */
function redact(detail: string, key: string): string {
	if (!key) return detail;
	return detail.split(key).join('[redacted]');
}

export async function sendMail(
	env: MailEnv | undefined,
	input: MailSendInput,
	request: typeof fetch = fetch
): Promise<MailSendResult> {
	const url = mailApiBase(env);
	const key = apiKey(env);
	if (!url || !key) return { ok: false, reason: 'Mail sending is not configured', status: 503 };
	// workers/mail requires a string `from` and rejects explicit nulls for
	// optional fields. Fail rather than send a body the API is certain to refuse.
	if (!input.from) return { ok: false, reason: 'No sender address is available', status: 500 };

	const payload: Record<string, unknown> = {
		from: input.from,
		to: [input.to],
		subject: input.subject,
		headers: input.headers ?? {}
	};
	if (input.text !== undefined) payload.text = input.text;
	if (input.html !== undefined) payload.html = input.html;
	if (input.replyTo) payload.reply_to = input.replyTo;

	let response: Response;
	try {
		response = await request(`${url}/v1/emails`, {
			method: 'POST',
			headers: {
				authorization: `Bearer ${key}`,
				'content-type': 'application/json',
				accept: 'application/json',
				'idempotency-key': crypto.randomUUID()
			},
			body: JSON.stringify(payload)
		});
	} catch {
		return { ok: false, reason: 'The mail worker could not be reached', status: 500 };
	}
	if (response.status === 429) return { ok: false, reason: 'The mail worker rate limit was reached', status: 429 };
	if (!response.ok) {
		let detail: string | null = null;
		try {
			const value: unknown = await response.json();
			if (value && typeof value === 'object') {
				const error = (value as { error?: unknown }).error;
				if (typeof error === 'string') detail = error;
				else if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string')
					detail = error.message;
				else if ('message' in value && typeof (value as { message: unknown }).message === 'string')
					detail = (value as { message: string }).message;
			}
		} catch {
			// A non-JSON error body leaves the status as the whole story.
		}
		return {
			ok: false,
			reason: detail ? redact(detail, key) : `The mail worker rejected the message with HTTP ${response.status}`,
			status: 500
		};
	}
	let id: string | null = null;
	try {
		const value: unknown = await response.json();
		if (value && typeof value === 'object' && 'id' in value && typeof value.id === 'string') id = value.id;
	} catch {
		// An empty 2xx still counts as sent.
	}
	return { ok: true, id };
}
