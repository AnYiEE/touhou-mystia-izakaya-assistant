import { type NextRequest } from 'next/server';
import { randomUUID } from 'node:crypto';

import { WEBAUTHN_CHALLENGE_TTL_MS } from '@/features/account/constants';
import {
	checkAccountCookieSecurityRouteResponse,
	checkAccountFeatureRouteResponse,
	checkAccountRateLimitRouteResponse,
	checkSameOriginRouteResponse,
} from '@/features/account/server/http/routeGuards';
import { createAccountAuthErrorRouteResponse } from '@/features/account/server/http/routeResponses';

import { HTTP_API_RESPONSE_CODE_MAP } from '@/infrastructure/http/apiResponseCodes';
import {
	createNoStoreErrorResponse,
	createNoStoreJsonResponse,
} from '@/infrastructure/http/server/responses';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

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
	const rateLimitResponse = checkAccountRateLimitRouteResponse(
		request,
		'account-email-verification-reauth-options'
	);
	if (rateLimitResponse !== null) {
		return rateLimitResponse;
	}

	const [authModule, csrfModule, webauthnModule, credentialsModule] =
		await Promise.all([
			import('@/features/account/server/auth/requestAuthentication'),
			import('@/features/account/server/auth/accountCsrf'),
			import('@/features/account/webauthn/server/service'),
			import('@/features/account/webauthn/server/persistence/credentials'),
		]);
	const auth = await authModule.authenticateAccountFromRequest(request, {
		allowEmailVerificationRequired: true,
	});
	if (auth.status === 'error') {
		return createAccountAuthErrorRouteResponse(auth, request);
	}
	if (!csrfModule.verifyAccountCsrf(request, auth.data.sessionTokenHash)) {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.forbidden,
			403
		);
	}
	const credentials = await credentialsModule.listCredentialsByUserId(
		auth.data.user.id
	);
	if (credentials.length === 0) {
		return createNoStoreErrorResponse(
			'email-verification-password-required',
			409
		);
	}
	const options = await webauthnModule.buildAuthenticationOptions({
		allowCredentials: credentials,
		userVerification: 'required',
	});
	const now = Date.now();
	const challengeId = randomUUID();
	const challengesModule =
		await import('@/features/account/webauthn/server/persistence/challenges');
	await challengesModule.createChallenge({
		challenge: options.challenge,
		created_at: now,
		expires_at: now + WEBAUTHN_CHALLENGE_TTL_MS,
		id: challengeId,
		purpose: 'email_verification_reauth',
		user_id: auth.data.user.id,
	});
	const response = createNoStoreJsonResponse({ options });
	webauthnModule.setWebauthnChallengeCookie(response, challengeId, request);

	return response;
}
