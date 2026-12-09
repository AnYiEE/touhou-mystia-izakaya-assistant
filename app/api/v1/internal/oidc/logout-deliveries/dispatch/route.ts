import { type NextRequest } from 'next/server';

import { ACCOUNT_OAUTH_API_RESPONSE_CODE_MAP } from '@/features/account/oauth/apiResponseCodes';
import {
	checkDispatchSecretStatus,
	checkOAuthRateLimitRouteResponse,
} from '@/features/account/oauth/server/http/routeResponses';
import {
	cleanupOidcLogoutDeliveries,
	dispatchOidcLogoutDeliveries,
} from '@/features/account/oauth/server/logout';
import { cleanupExpiredOAuthTokens } from '@/features/account/oauth/server/tokens';
import { checkAccountFeatureRouteResponse } from '@/features/account/server/http/routeGuards';

import { SERVER_MISCONFIGURED_MESSAGE } from '@/infrastructure/environment/serverValidation';
import {
	createNoStoreErrorResponse,
	createNoStoreJsonResponse,
} from '@/infrastructure/http/server/responses';
import { getLogSafeErrorCode } from '@/infrastructure/logging/errorCode';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_ROWS = 10_000;

export async function POST(request: NextRequest) {
	const featureResponse = await checkAccountFeatureRouteResponse();
	if (featureResponse !== null) {
		return featureResponse;
	}

	const rateLimitResponse = checkOAuthRateLimitRouteResponse(
		request,
		'oidc-logout-deliveries-dispatch',
		[]
	);
	if (rateLimitResponse !== null) {
		return rateLimitResponse;
	}

	const secretStatus = checkDispatchSecretStatus(
		request.headers.get('x-dispatch-secret')
	);
	if (secretStatus === 'misconfigured') {
		return createNoStoreErrorResponse(SERVER_MISCONFIGURED_MESSAGE, 500);
	}
	if (secretStatus === 'invalid') {
		return createNoStoreErrorResponse(
			ACCOUNT_OAUTH_API_RESPONSE_CODE_MAP.invalidSecret,
			401
		);
	}

	try {
		const result = await dispatchOidcLogoutDeliveries();
		const cleanup = await cleanupOidcLogoutDeliveries(
			Date.now() - RETENTION_MS,
			MAX_ROWS
		);
		const tokenCleanup = await cleanupExpiredOAuthTokens();

		return createNoStoreJsonResponse({ ...result, cleanup, tokenCleanup });
	} catch (error) {
		console.warn('OIDC logout delivery dispatch failed.', {
			errorCode: getLogSafeErrorCode(error),
		});

		return createNoStoreErrorResponse(SERVER_MISCONFIGURED_MESSAGE, 500);
	}
}
