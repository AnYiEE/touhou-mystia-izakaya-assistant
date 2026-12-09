import { cleanupOAuthGrantEvents } from '@/features/account/oauth/server/persistence/grantEvents';

import { getLogSafeErrorCode } from '@/infrastructure/logging/errorCode';

export const OAUTH_GRANT_EVENT_RETENTION_MS = 365 * 24 * 60 * 60 * 1000;
export const OAUTH_GRANT_EVENT_MAX_ROWS = 100_000;
const OAUTH_GRANT_EVENT_CLEANUP_INTERVAL_MS = 60 * 60 * 1000;

let lastOAuthGrantEventCleanupAt = 0;

export async function cleanupOAuthGrantEventsBestEffort(now = Date.now()) {
	if (
		now - lastOAuthGrantEventCleanupAt <
		OAUTH_GRANT_EVENT_CLEANUP_INTERVAL_MS
	) {
		return;
	}

	lastOAuthGrantEventCleanupAt = now;
	try {
		await cleanupOAuthGrantEvents({
			before: now - OAUTH_GRANT_EVENT_RETENTION_MS,
			maxRows: OAUTH_GRANT_EVENT_MAX_ROWS,
		});
	} catch (error) {
		console.warn('Failed to clean up OAuth grant events.', {
			errorCode: getLogSafeErrorCode(error),
		});
	}
}
