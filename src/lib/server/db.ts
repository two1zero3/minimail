import type { D1Database, R2Bucket } from '@cloudflare/workers-types';
import type { MailEnv } from './mailer.ts';

export type MailPlatform = {
	env?: MailEnv & {
		MAIL_DB?: D1Database;
		MAIL_BUCKET?: R2Bucket;
	};
} | undefined;

/** A missing binding stays missing: no fallback, no proxy, no silent empty DB. */
export function getDB(platform: MailPlatform): D1Database | null {
	return platform?.env?.MAIL_DB ?? null;
}

export function getBucket(platform: MailPlatform): R2Bucket | null {
	return platform?.env?.MAIL_BUCKET ?? null;
}
