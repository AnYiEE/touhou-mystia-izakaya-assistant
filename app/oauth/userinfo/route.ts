import { type NextRequest } from 'next/server';

import {
	createOAuthErrorResponse,
	createOAuthJsonResponse,
} from '@/features/account/oauth/server/http';
import { checkOAuthRateLimitRouteResponse } from '@/features/account/oauth/server/http/routeResponses';
import { validateOAuthAccessToken } from '@/features/account/oauth/server/tokens';
import { checkAccountFeatureRouteResponse } from '@/features/account/server/http/routeGuards';
import { readContentLocale } from '@/features/preferences/server/requestLocale';

import { getLogSafeErrorCode } from '@/infrastructure/logging/errorCode';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function readBearerToken(value: string | null) {
	if (!value?.toLowerCase().startsWith('bearer ')) {
		return null;
	}

	const token = value.slice('Bearer '.length).trim();

	return token === '' ? null : token;
}

export async function GET(request: NextRequest) {
	const featureResponse = await checkAccountFeatureRouteResponse();
	if (featureResponse !== null) {
		return featureResponse;
	}

	const requestRateLimitResponse = checkOAuthRateLimitRouteResponse(
		request,
		'oauth-userinfo-request',
		[]
	);
	if (requestRateLimitResponse !== null) {
		return requestRateLimitResponse;
	}

	const token = readBearerToken(request.headers.get('authorization'));
	if (token === null) {
		return createOAuthErrorResponse('invalid_token', 401);
	}
	const rateLimitResponse = checkOAuthRateLimitRouteResponse(
		request,
		'oauth-userinfo',
		[{ name: 'token', value: token }]
	);
	if (rateLimitResponse !== null) {
		return rateLimitResponse;
	}

	try {
		const validation = await validateOAuthAccessToken(
			token,
			readContentLocale(request)
		);
		if (validation.status === 'inactive') {
			return createOAuthErrorResponse('invalid_token', 401);
		}

		return createOAuthJsonResponse({
			nickname: validation.user.nickname,
			preferred_username: validation.user.username,
			sub: validation.user.id,
		});
	} catch (error) {
		console.warn('OIDC userinfo failed.', {
			errorCode: getLogSafeErrorCode(error),
		});

		return createOAuthErrorResponse('server_error', 500);
	}
}
