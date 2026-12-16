import type { D1Database, R2Bucket } from '@cloudflare/workers-types';

declare global {
	namespace App {
		interface Platform {
			env: {
				MAIL_DB?: D1Database;
				MAIL_BUCKET?: R2Bucket;
				MAIL_API_URL?: string;
				MAIL_API_KEY?: string;
				MINIMAIL_PASSWORD?: string;
				MINIMAIL_SESSION_SECRET?: string;
			};
		}

		interface Error {
			message: string;
		}

		/** Set by hooks.server.ts only after verifySession succeeds. */
		interface Locals {
			authenticated?: boolean;
		}
	}
}

export {};
