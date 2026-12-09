import { type NextRequest } from 'next/server';
import { createHash } from 'node:crypto';

import { createRetryAfterHeaders } from '@/infrastructure/http/headers';
import { checkRateLimit } from '@/infrastructure/http/rateLimit/inMemory';
import { getTrustedRequestIp } from '@/infrastructure/http/server/requestContext';
import { createNoStoreErrorResponse } from '@/infrastructure/http/server/responses';
import { checkSecretEqual } from '@/infrastructure/security/server/checkSecretEqual';

const OAUTH_RATE_LIMIT_OPTIONS = { limit: 20, windowMs: 60 * 1000 } as const;

function createRateLimitHash(value: string) {
	return createHash('sha256').update(value).digest('base64url');
}

function createRateLimitCapacityGroup(scope: string, dimension: string) {
	return JSON.stringify([scope, dimension]);
}

export function checkOAuthRateLimitRouteResponse(
	request: NextRequest,
	scope: string,
	parts: ReadonlyArray<{ name: string; value: string }>
) {
	const keys: Array<{ capacityGroup: string; key: string }> = [];
	const trustedRequestIp = getTrustedRequestIp(request);
	if (trustedRequestIp === null) {
		keys.push({
			capacityGroup: createRateLimitCapacityGroup(
				scope,
				'no-trusted-ip-gate'
			),
			key: JSON.stringify([scope, 'no-trusted-ip-gate']),
		});
	} else {
		keys.push({
			capacityGroup: createRateLimitCapacityGroup(scope, 'request'),
			key: JSON.stringify([scope, 'request', trustedRequestIp]),
		});
	}

	parts.forEach(({ name, value }) => {
		if (value === '') {
			return;
		}
		const hashedValue = createRateLimitHash(value);
		keys.push({
			capacityGroup: createRateLimitCapacityGroup(scope, name),
			key: JSON.stringify([scope, name, hashedValue]),
		});
		if (trustedRequestIp !== null) {
			keys.push({
				capacityGroup: createRateLimitCapacityGroup(
					scope,
					`${name}-request`
				),
				key: JSON.stringify([
					scope,
					`${name}-request`,
					hashedValue,
					trustedRequestIp,
				]),
			});
		}
	});

	for (const { capacityGroup, key } of keys) {
		const result = checkRateLimit(key, {
			...OAUTH_RATE_LIMIT_OPTIONS,
			capacityGroup,
		});
		if (!result.allowed) {
			return createNoStoreErrorResponse(
				'too-many-requests',
				429,
				{ retry_after: result.retryAfter },
				{ headers: createRetryAfterHeaders(result.retryAfter) }
			);
		}
	}

	return null;
}

export function checkDispatchSecretStatus(secret: string | null) {
	const configuredSecret = process.env.DISPATCH_SECRET;
	if (typeof configuredSecret !== 'string' || configuredSecret.length === 0) {
		return 'misconfigured';
	}

	return secret !== null && checkSecretEqual(secret, configuredSecret)
		? 'ok'
		: 'invalid';
}
