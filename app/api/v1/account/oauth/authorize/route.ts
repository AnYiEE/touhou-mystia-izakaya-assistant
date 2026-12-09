import { type NextRequest } from 'next/server';

import { OIDC_FIXED_SCOPE } from '@/features/account/oauth/constants';
import type { IOAuthAuthorizationRequest } from '@/features/account/oauth/contracts';
import { normalizeOidcScope } from '@/features/account/oauth/server/scope';
import {
	OIDC_CODE_CHALLENGE_METHOD,
	OIDC_RESPONSE_TYPE,
	checkOAuthCodeChallenge,
	checkOAuthRedirectUriFormat,
	checkOAuthState,
	checkOidcAuthorizationRequest,
	checkOidcNonce,
} from '@/features/account/oauth/server/validation';
import { readJsonBodyResult } from '@/features/account/server/http/jsonBody';
import {
	checkAccountCookieSecurityRouteResponse,
	checkAccountFeatureRouteResponse,
	checkAccountRateLimitRouteResponse,
	checkSameOriginRouteResponse,
} from '@/features/account/server/http/routeGuards';

import { HTTP_API_RESPONSE_CODE_MAP } from '@/infrastructure/http/apiResponseCodes';
import {
	createNoStoreErrorResponse,
	createNoStoreJsonResponse,
} from '@/infrastructure/http/server/responses';
import { getLogSafeErrorCode } from '@/infrastructure/logging/errorCode';

import { checkIsRecord } from '@/shared/utilities/objects/checkIsRecord';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type TOAuthAuthorizeSubmitIntent = 'agree' | 'cancel';

interface IOAuthAuthorizeSubmitBody {
	authorization?: unknown;
	expected_user_id?: string;
	intent: TOAuthAuthorizeSubmitIntent;
}

function getOAuthAuthorizeSubmitIntent(value: unknown) {
	return value === 'agree' || value === 'cancel' ? value : null;
}

function readAuthorizationRequest(value: unknown) {
	if (!checkIsRecord(value)) {
		return null;
	}

	const clientId =
		typeof value['clientId'] === 'string' ? value['clientId'] : '';
	const codeChallenge =
		typeof value['codeChallenge'] === 'string'
			? value['codeChallenge']
			: '';
	const nonce = typeof value['nonce'] === 'string' ? value['nonce'] : '';
	const redirectUri =
		typeof value['redirectUri'] === 'string' ? value['redirectUri'] : '';
	const scope = normalizeOidcScope(
		typeof value['scope'] === 'string' ? value['scope'] : null
	);
	const state = typeof value['state'] === 'string' ? value['state'] : '';
	if (
		!checkOidcAuthorizationRequest({
			clientId,
			codeChallenge,
			codeChallengeMethod: OIDC_CODE_CHALLENGE_METHOD,
			nonce,
			responseType: OIDC_RESPONSE_TYPE,
			scope,
			state,
		}) ||
		!checkOAuthCodeChallenge(codeChallenge) ||
		!checkOAuthRedirectUriFormat(redirectUri) ||
		!checkOAuthState(state) ||
		!checkOidcNonce(nonce) ||
		scope !== OIDC_FIXED_SCOPE
	) {
		return null;
	}

	return {
		clientId,
		codeChallenge,
		nonce,
		redirectUri,
		scope,
		state,
	} satisfies IOAuthAuthorizationRequest;
}

export async function POST(request: NextRequest) {
	const featureResponse = await checkAccountFeatureRouteResponse();
	if (featureResponse !== null) {
		return featureResponse;
	}

	const sameOriginResponse = checkSameOriginRouteResponse(request);
	if (sameOriginResponse !== null) {
		return sameOriginResponse;
	}

	const cookieSecurityResponse =
		checkAccountCookieSecurityRouteResponse(request);
	if (cookieSecurityResponse !== null) {
		return cookieSecurityResponse;
	}

	const bodyResult =
		await readJsonBodyResult<IOAuthAuthorizeSubmitBody>(request);
	if (bodyResult.status === 'payload-too-large') {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.payloadTooLarge,
			413
		);
	}
	const body = bodyResult.status === 'ok' ? bodyResult.data : null;
	const intent = getOAuthAuthorizeSubmitIntent(body?.intent);
	const authorizationRequest = readAuthorizationRequest(body?.authorization);
	if (intent === null || authorizationRequest === null) {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.invalidObjectStructure,
			400
		);
	}

	const rateLimitResponse = checkAccountRateLimitRouteResponse(
		request,
		`oauth-authorize-${intent}`
	);
	if (rateLimitResponse !== null) {
		return rateLimitResponse;
	}

	try {
		const authorizationFlowModule =
			await import('@/features/account/oauth/authorize/server/authorizationFlow');
		const result = await authorizationFlowModule.submitOAuthAuthorization(
			request,
			{
				authorizationRequest,
				expectedUserId:
					typeof body?.expected_user_id === 'string'
						? body.expected_user_id
						: null,
				intent,
			}
		);
		switch (result.status) {
			case 'redirect':
				return createNoStoreJsonResponse({
					redirect_url: result.redirectUrl,
				});
			case 'resume':
				return createNoStoreErrorResponse(
					HTTP_API_RESPONSE_CODE_MAP.unauthorized,
					401
				);
			case 'feature-access-denied':
				return createNoStoreErrorResponse(
					HTTP_API_RESPONSE_CODE_MAP.forbidden,
					403
				);
			case 'cancelled':
			case 'invalid':
				return createNoStoreErrorResponse(
					HTTP_API_RESPONSE_CODE_MAP.invalidObjectStructure,
					400
				);
		}
	} catch (error) {
		console.warn('OAuth authorize submission failed.', {
			errorCode: getLogSafeErrorCode(error),
		});

		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.invalidObjectStructure,
			400
		);
	}
}
