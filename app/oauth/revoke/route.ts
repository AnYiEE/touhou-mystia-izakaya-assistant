import { type NextRequest } from 'next/server';

import {
	createOAuthErrorResponse,
	createOAuthJsonResponse,
	parseOAuthClientBasicAuthentication,
	readOAuthForm,
} from '@/features/account/oauth/server/http';
import { checkOAuthRateLimitRouteResponse } from '@/features/account/oauth/server/http/routeResponses';
import { revokeOAuthToken } from '@/features/account/oauth/server/tokens';
import { checkAccountFeatureRouteResponse } from '@/features/account/server/http/routeGuards';

import { getLogSafeErrorCode } from '@/infrastructure/logging/errorCode';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
	const featureResponse = await checkAccountFeatureRouteResponse();
	if (featureResponse !== null) {
		return featureResponse;
	}

	const requestRateLimitResponse = checkOAuthRateLimitRouteResponse(
		request,
		'oauth-revoke-request',
		[]
	);
	if (requestRateLimitResponse !== null) {
		return requestRateLimitResponse;
	}

	const authentication = parseOAuthClientBasicAuthentication(request);
	if (authentication === null) {
		return createOAuthErrorResponse('invalid_client', 401);
	}
	const formResult = await readOAuthForm(request);
	const token = formResult?.form.get('token')?.trim() ?? '';
	if (token === '') {
		return createOAuthErrorResponse('invalid_request', 400);
	}
	const tokenRateLimitResponse = checkOAuthRateLimitRouteResponse(
		request,
		'oauth-revoke',
		[
			{ name: 'client', value: authentication.clientId },
			{ name: 'token', value: token },
		]
	);
	if (tokenRateLimitResponse !== null) {
		return tokenRateLimitResponse;
	}

	try {
		const error = await revokeOAuthToken(
			authentication.clientId,
			authentication.clientSecret,
			token
		);

		return error === null
			? createOAuthJsonResponse({})
			: createOAuthErrorResponse(error, 401);
	} catch (error) {
		console.warn('OAuth token revocation failed.', {
			errorCode: getLogSafeErrorCode(error),
		});

		return createOAuthErrorResponse('server_error', 500);
	}
}
