/** A deliberately small D1/R2 test double — no website test files are imported. */
export function createD1Mock(handler) {
	const calls = [];
	const statement = (sql) => {
		let values = [];
		const record = (mode) => calls.push({ sql, values: [...values], mode });
		const runHandler = async (mode) => {
			record(mode);
			const result = await handler({ sql, values: [...values], mode });
			return mode === 'all' ? { results: result ?? [] } : (result ?? null);
		};
		return {
			bind(...bound) {
				values = bound;
				return this;
			},
			async all() {
				return runHandler('all');
			},
			async first() {
				return runHandler('first');
			},
			async run() {
				await runHandler('run');
				return { meta: { changes: 1 } };
			}
		};
	};
	return { prepare: statement, calls };
}

export function bytes(value) {
	return new TextEncoder().encode(value);
}

export function createR2Bucket(objects) {
	const gets = [];
	return {
		gets,
		async get(key) {
			gets.push(key);
			const value = objects[key];
			if (!value) return null;
			return { async arrayBuffer() { return value.slice().buffer; } };
		}
	};
}

export function threadRow(overrides = {}) {
	return {
		id: 't-1',
		mailbox: 'hello@plentynights.com',
		subject: 'A subject',
		counter_party: 'sender@example.com',
		message_count: 2,
		unread_count: 0,
		last_message_at: '2026-01-02T10:00:00Z',
		created_at: '2026-01-01T10:00:00Z',
		archived_at: null,
		live_unread: 1,
		...overrides
	};
}

export function inboundRow(overrides = {}) {
	return {
		id: 'm-1',
		thread_id: 't-1',
		mailbox: 'hello@plentynights.com',
		from_address: 'sender@example.com',
		from_name: null,
		to_address: 'hello@plentynights.com',
		subject: 'A subject',
		message_id: '<old@example.com>',
		in_reply_to: null,
		references_header: null,
		text_body: 'Hello',
		html_body: null,
		raw_r2_key: 'raw/m-1',
		raw_size: 42,
		attachments: '[]',
		dmarc: 'pass',
		received_at: '2026-01-01T10:00:00Z',
		read_at: null,
		created_at: '2026-01-01T10:00:00Z',
		...overrides
	};
}
