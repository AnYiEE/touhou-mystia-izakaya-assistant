import { type AuthenticationResponseJSON } from '@simplewebauthn/server';
import isObject from 'lodash/isObject.js';
import { type NextRequest } from 'next/server';

import type { IEmailVerificationReauthenticationVerifyBody } from '@/features/account/contracts';
import { EMAIL_VERIFICATION_REAUTH_COOKIE_MAX_AGE_MS } from '@/features/account/emailVerification/contracts';
import { setEmailVerificationReauthCookie } from '@/features/account/emailVerification/server/reauth';
import { readJsonBodyResult } from '@/features/account/server/http/jsonBody';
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
		'account-email-verification-reauth-verify'
	);
	if (rateLimitResponse !== null) {
		return rateLimitResponse;
	}

	const bodyResult =
		await readJsonBodyResult<IEmailVerificationReauthenticationVerifyBody>(
			request
		);
	if (bodyResult.status === 'payload-too-large') {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.payloadTooLarge,
			413
		);
	}
	if (bodyResult.status !== 'ok' || !isObject(bodyResult.data.response)) {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.invalidObjectStructure,
			400
		);
	}

	const [
		authModule,
		csrfModule,
		webauthnModule,
		challengesModule,
		credentialsModule,
	] = await Promise.all([
		import('@/features/account/server/auth/requestAuthentication'),
		import('@/features/account/server/auth/accountCsrf'),
		import('@/features/account/webauthn/server/service'),
		import('@/features/account/webauthn/server/persistence/challenges'),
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
	const challengeCookie = webauthnModule.getWebauthnChallengeCookie(request);
	if (challengeCookie === undefined) {
		return createNoStoreErrorResponse(
			'email-verification-reauth-expired',
			400
		);
	}
	const challenge = await challengesModule.consumeChallenge(
		challengeCookie,
		'email_verification_reauth'
	);
	if (challenge?.user_id !== auth.data.user.id) {
		return createNoStoreErrorResponse(
			'email-verification-reauth-expired',
			400
		);
	}
	const responseJson = bodyResult.data.response as AuthenticationResponseJSON;
	if (typeof responseJson.id !== 'string') {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.invalidObjectStructure,
			400
		);
	}
	const credential = await credentialsModule.getCredentialByCredentialId(
		responseJson.id
	);
	if (credential?.user_id !== auth.data.user.id) {
		return createNoStoreErrorResponse(
			'email-verification-reauth-failed',
			403
		);
	}
	const verification = await webauthnModule
		.verifyAuthentication({
			credential: webauthnModule.toWebAuthnCredential(credential),
			expectedChallenge: challenge.challenge,
			response: responseJson,
			userVerification: 'required',
		})
		.catch(() => null);
	if (verification?.verified !== true) {
		return createNoStoreErrorResponse(
			'email-verification-reauth-failed',
			403
		);
	}
	if (
		!(await credentialsModule.updateCredentialCounterForUser({
			credentialId: credential.credential_id,
			expectedCounter: credential.counter,
			nextCounter: verification.authenticationInfo.newCounter,
			now: Date.now(),
			userId: auth.data.user.id,
		}))
	) {
		return createNoStoreErrorResponse(
			'email-verification-reauth-failed',
			409
		);
	}

	const reauthenticatedAt = Date.now();
	const response = createNoStoreJsonResponse({
		message: 'email-verification-reauthenticated',
		reauthenticated_until:
			reauthenticatedAt + EMAIL_VERIFICATION_REAUTH_COOKIE_MAX_AGE_MS,
	});
	setEmailVerificationReauthCookie({
		now: reauthenticatedAt,
		request,
		response,
		sessionId: auth.data.session.id,
		userId: auth.data.user.id,
	});
	webauthnModule.clearWebauthnChallengeCookie(response, request);

	return response;
}
