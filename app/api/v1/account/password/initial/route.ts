import { type NextRequest } from 'next/server';

import { ACCOUNT_API_RESPONSE_CODE_MAP } from '@/features/account/apiResponseCodes';
import type {
	IAuthInitialPasswordBody,
	IAuthLoginSuccessResponse,
} from '@/features/account/contracts';
import { readJsonBodyResult } from '@/features/account/server/http/jsonBody';
import {
	checkAccountCookieSecurityRouteResponse,
	checkAccountFeatureRouteResponse,
	checkAccountPreAuthRateLimitRouteResponse,
	checkAccountRateLimitRouteResponse,
	checkSameOriginRouteResponse,
} from '@/features/account/server/http/routeGuards';
import { createAccountAuthErrorRouteResponse } from '@/features/account/server/http/routeResponses';
import { presentUserFeatureAccess } from '@/features/featureAccess/server/presentation';
import { readContentLocale } from '@/features/preferences/server/requestLocale';

import { HTTP_API_RESPONSE_CODE_MAP } from '@/infrastructure/http/apiResponseCodes';
import {
	createNoStoreErrorResponse,
	createNoStoreJsonResponse,
} from '@/infrastructure/http/server/responses';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SCOPE = 'set-initial-password';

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

	const preAuthRateLimitResponse = checkAccountPreAuthRateLimitRouteResponse(
		request,
		SCOPE
	);
	if (preAuthRateLimitResponse !== null) {
		return preAuthRateLimitResponse;
	}

	const bodyResult =
		await readJsonBodyResult<IAuthInitialPasswordBody>(request);
	if (bodyResult.status === 'payload-too-large') {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.payloadTooLarge,
			413
		);
	}

	const body = bodyResult.status === 'ok' ? bodyResult.data : null;
	if (typeof body?.new_password !== 'string') {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.invalidObjectStructure,
			400
		);
	}

	const [
		passwordModule,
		authModule,
		csrfModule,
		userModule,
		setInitialPasswordModule,
	] = await Promise.all([
		import('@/features/account/server/auth/password'),
		import('@/features/account/server/auth/requestAuthentication'),
		import('@/features/account/server/auth/accountCsrf'),
		import('@/features/account/server/presentation/user'),
		import('@/features/account/server/useCases/setInitialPassword'),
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
	if (auth.data.credential.password_set === 1) {
		return createNoStoreErrorResponse(
			ACCOUNT_API_RESPONSE_CODE_MAP.passwordAlreadySet,
			409
		);
	}
	if (!passwordModule.checkPasswordPolicy(body.new_password)) {
		return createNoStoreErrorResponse(
			ACCOUNT_API_RESPONSE_CODE_MAP.invalidPasswordRule,
			400
		);
	}

	const rateLimitResponse = checkAccountRateLimitRouteResponse(
		request,
		SCOPE,
		auth.data.user.username_normalized
	);
	if (rateLimitResponse !== null) {
		return rateLimitResponse;
	}

	const result = await setInitialPasswordModule.setInitialPassword({
		account: auth.data,
		newPassword: body.new_password,
		request,
	});
	if (result.status === 'error') {
		const status =
			result.message === 'unauthorized'
				? 401
				: result.message === 'invalid-user-status'
					? 403
					: result.message === 'password-already-set'
						? 409
						: 500;
		return createNoStoreErrorResponse(result.message, status);
	}
	const featureAccess = await presentUserFeatureAccess(
		auth.data.user.id,
		readContentLocale(request)
	);
	const emailVerificationPolicyModule =
		await import('@/features/account/emailVerification/server/policy');
	const emailVerificationEnabled =
		await emailVerificationPolicyModule.isEmailVerificationEnabled();

	return createNoStoreJsonResponse({
		csrf_token: result.csrfToken,
		email_verification_enabled: emailVerificationEnabled,
		feature_access: featureAccess,
		has_password: true,
		password_must_change: false,
		user: userModule.createAccountUserProfile(auth.data.user),
	} satisfies IAuthLoginSuccessResponse);
}
