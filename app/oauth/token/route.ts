import { type NextRequest } from 'next/server';

import { OIDC_FIXED_SCOPE } from '@/features/account/oauth/constants';
import {
	createOAuthErrorResponse,
	createOAuthJsonResponse,
	parseOAuthClientBasicAuthentication,
	readOAuthForm,
} from '@/features/account/oauth/server/http';
import { checkOAuthRateLimitRouteResponse } from '@/features/account/oauth/server/http/routeResponses';
import { normalizeOidcScope } from '@/features/account/oauth/server/scope';
import {
	exchangeOAuthAuthorizationCode,
	refreshOAuthTokens,
} from '@/features/account/oauth/server/tokens';
import { checkOAuthCodeVerifier } from '@/features/account/oauth/server/validation';
import { checkAccountFeatureRouteResponse } from '@/features/account/server/http/routeGuards';
import { readContentLocale } from '@/features/preferences/server/requestLocale';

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
		'oauth-token-request',
		[]
	);
	if (requestRateLimitResponse !== null) {
		return requestRateLimitResponse;
	}

	const authentication = parseOAuthClientBasicAuthentication(request);
	if (authentication === null) {
		return createOAuthErrorResponse('invalid_client', 401);
	}
	const rateLimitResponse = checkOAuthRateLimitRouteResponse(
		request,
		'oauth-token',
		[{ name: 'client', value: authentication.clientId }]
	);
	if (rateLimitResponse !== null) {
		return rateLimitResponse;
	}

	const formResult = await readOAuthForm(request);
	if (formResult === null) {
		return createOAuthErrorResponse('invalid_request', 400);
	}
	const { form } = formResult;
	const grantType = form.get('grant_type');
	const locale = readContentLocale(request);

	try {
		if (grantType === 'authorization_code') {
			const code = form.get('code')?.trim() ?? '';
			const codeVerifier = form.get('code_verifier')?.trim() ?? '';
			const redirectUri = form.get('redirect_uri')?.trim() ?? '';
			if (
				code === '' ||
				redirectUri === '' ||
				!checkOAuthCodeVerifier(codeVerifier)
			) {
				return createOAuthErrorResponse('invalid_request', 400);
			}

			const result = await exchangeOAuthAuthorizationCode({
				clientId: authentication.clientId,
				clientSecret: authentication.clientSecret,
				code,
				codeVerifier,
				locale,
				redirectUri,
			});

			return result.status === 'ok'
				? createOAuthJsonResponse(result.result.response)
				: createOAuthErrorResponse(
						result.error,
						result.error === 'invalid_client' ? 401 : 400
					);
		}

		if (grantType === 'refresh_token') {
			const refreshToken = form.get('refresh_token')?.trim() ?? '';
			const requestedScope = form.get('scope');
			if (
				refreshToken === '' ||
				(requestedScope !== null &&
					normalizeOidcScope(requestedScope) !== OIDC_FIXED_SCOPE)
			) {
				return createOAuthErrorResponse(
					requestedScope === null
						? 'invalid_request'
						: 'invalid_scope',
					400
				);
			}

			const result = await refreshOAuthTokens({
				clientId: authentication.clientId,
				clientSecret: authentication.clientSecret,
				locale,
				refreshToken,
			});

			return result.status === 'ok'
				? createOAuthJsonResponse(result.result.response)
				: createOAuthErrorResponse(
						result.error,
						result.error === 'invalid_client' ? 401 : 400
					);
		}

		return createOAuthErrorResponse('unsupported_grant_type', 400);
	} catch (error) {
		console.warn('OAuth token request failed.', {
			errorCode: getLogSafeErrorCode(error),
		});

		return createOAuthErrorResponse('server_error', 500);
	}
}
