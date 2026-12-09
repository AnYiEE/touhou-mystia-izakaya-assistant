import { type NextRequest } from 'next/server';

import {
	createOAuthErrorResponse,
	createOAuthJsonResponse,
	parseOAuthClientBasicAuthentication,
	readOAuthForm,
} from '@/features/account/oauth/server/http';
import { checkOAuthRateLimitRouteResponse } from '@/features/account/oauth/server/http/routeResponses';
import { introspectOAuthToken } from '@/features/account/oauth/server/tokens';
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
		'oauth-introspect-request',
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
		'oauth-introspect',
		[
			{ name: 'client', value: authentication.clientId },
			{ name: 'token', value: token },
		]
	);
	if (tokenRateLimitResponse !== null) {
		return tokenRateLimitResponse;
	}

	try {
		const result = await introspectOAuthToken(
			authentication.clientId,
			authentication.clientSecret,
			token
		);
		if (result.status === 'error') {
			return createOAuthErrorResponse(result.error, 401);
		}

		return createOAuthJsonResponse(
			result.introspection ?? { active: false }
		);
	} catch (error) {
		console.warn('OAuth token introspection failed.', {
			errorCode: getLogSafeErrorCode(error),
		});

		return createOAuthErrorResponse('server_error', 500);
	}
}
