/**
 * A small in-memory login limiter, mirroring the admin's three-function shape
 * (status / record / clear). This is PER ISOLATE: Cloudflare Workers may run
 * several isolates, so the effective limit across the fleet is
 * MAX_FAILURES × isolate count. See docs/DEPLOY.md — a durable limiter is a
 * follow-up and deliberately adds no D1 table.
 */
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;
const MAX_KEYS = 1000;

type Entry = { failures: number; windowStart: number; limitedUntil: number };

const attempts = new Map<string, Entry>();

export type LimitStatus = { limited: boolean; retryAfterSeconds: number };

function retryAfter(until: number, now: number): number {
	return Math.max(1, Math.ceil((until - now) / 1000));
}

function prune(now: number): void {
	if (attempts.size <= MAX_KEYS) return;
	for (const [key, entry] of attempts) {
		if (entry.windowStart + WINDOW_MS <= now && entry.limitedUntil <= now) attempts.delete(key);
	}
}

export function getRateLimitStatus(identifier: string, now = Date.now()): LimitStatus {
	const entry = attempts.get(identifier);
	if (!entry) return { limited: false, retryAfterSeconds: 0 };
	if (entry.limitedUntil > now) return { limited: true, retryAfterSeconds: retryAfter(entry.limitedUntil, now) };
	if (entry.windowStart + WINDOW_MS <= now) {
		attempts.delete(identifier);
		return { limited: false, retryAfterSeconds: 0 };
	}
	return { limited: false, retryAfterSeconds: 0 };
}

export function recordFailedAuthAttempt(identifier: string, now = Date.now()): LimitStatus {
	prune(now);
	const current = getRateLimitStatus(identifier, now);
	if (current.limited) return current;
	const entry = attempts.get(identifier);
	const failures = entry && entry.windowStart + WINDOW_MS > now ? entry.failures + 1 : 1;
	const windowStart = entry && entry.windowStart + WINDOW_MS > now ? entry.windowStart : now;
	const limitedUntil = failures >= MAX_FAILURES ? windowStart + WINDOW_MS : 0;
	attempts.set(identifier, { failures, windowStart, limitedUntil });
	return getRateLimitStatus(identifier, now);
}

export function clearAuthRateLimit(identifier: string): void {
	attempts.delete(identifier);
}

/** Test-only reset; never called from application code. */
export function resetRateLimitForTests(): void {
	attempts.clear();
}
