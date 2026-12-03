import { cleanupSsoGrantEvents } from '@/features/account/sso/server/persistence/grantEvents';

import { getLogSafeErrorCode } from '@/infrastructure/logging/errorCode';

export const SSO_GRANT_EVENT_RETENTION_MS = 365 * 24 * 60 * 60 * 1000;
export const SSO_GRANT_EVENT_MAX_ROWS = 100_000;
const SSO_GRANT_EVENT_CLEANUP_INTERVAL_MS = 60 * 60 * 1000;

let lastSsoGrantEventCleanupAt = 0;

export async function cleanupSsoGrantEventsBestEffort(now = Date.now()) {
	if (
		now - lastSsoGrantEventCleanupAt <
		SSO_GRANT_EVENT_CLEANUP_INTERVAL_MS
	) {
		return;
	}

	lastSsoGrantEventCleanupAt = now;
	try {
		await cleanupSsoGrantEvents({
			before: now - SSO_GRANT_EVENT_RETENTION_MS,
			maxRows: SSO_GRANT_EVENT_MAX_ROWS,
		});
	} catch (error) {
		console.warn('Failed to clean up SSO grant events.', {
			errorCode: getLogSafeErrorCode(error),
		});
	}
}
