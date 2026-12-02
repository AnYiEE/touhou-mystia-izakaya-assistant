import { type NextRequest } from 'next/server';

import type { IEmailVerificationSendBody } from '@/features/account/contracts';
import { EMAIL_VERIFICATION_ERROR_CODE_MAP } from '@/features/account/emailVerification/contracts';
import { checkEmailVerificationSendIdentityRequirement } from '@/features/account/emailVerification/sendPolicy';
import { normalizeEmail } from '@/features/account/emailVerification/server/emailAddress';
import { readJsonBodyResult } from '@/features/account/server/http/jsonBody';
import {
	checkAccountCookieSecurityRouteResponse,
	checkAccountFeatureRouteResponse,
	checkAccountRateLimitRouteResponse,
	checkSameOriginRouteResponse,
} from '@/features/account/server/http/routeGuards';
import { createAccountAuthErrorRouteResponse } from '@/features/account/server/http/routeResponses';
import { readContentLocale } from '@/features/preferences/server/requestLocale';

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
		'account-email-verification-send'
	);
	if (rateLimitResponse !== null) {
		return rateLimitResponse;
	}

	const [authModule, csrfModule, bodyResult] = await Promise.all([
		import('@/features/account/server/auth/requestAuthentication'),
		import('@/features/account/server/auth/accountCsrf'),
		readJsonBodyResult<IEmailVerificationSendBody>(request),
	]);
	if (bodyResult.status === 'payload-too-large') {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.payloadTooLarge,
			413
		);
	}
	const body = bodyResult.status === 'ok' ? bodyResult.data : null;
	if (
		body === null ||
		typeof body.email !== 'string' ||
		(body.current_password !== undefined &&
			typeof body.current_password !== 'string')
	) {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.invalidObjectStructure,
			400
		);
	}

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

	const [serviceModule, httpModule] = await Promise.all([
		import('@/features/account/emailVerification/server/service'),
		import('@/features/account/emailVerification/server/http'),
	]);
	const normalizedEmail = normalizeEmail(body.email);
	const identityRequirement =
		normalizedEmail === null
			? null
			: checkEmailVerificationSendIdentityRequirement({
					emailNormalized: normalizedEmail.normalized,
					reauthenticated: false,
					user: auth.data.user,
				});
	const reauthentication =
		identityRequirement === EMAIL_VERIFICATION_ERROR_CODE_MAP.reauthRequired
			? await httpModule.checkEmailVerificationReauthentication({
					account: auth.data,
					...(body.current_password === undefined
						? {}
						: { currentPassword: body.current_password }),
					request,
				})
			: 'authenticated';
	if (reauthentication === 'invalid-password') {
		return createNoStoreErrorResponse('invalid-password', 401);
	}
	const result = await serviceModule.sendEmailVerification({
		email: body.email,
		locale: readContentLocale(request),
		reauthenticated: reauthentication === 'authenticated',
		request,
		source: 'user',
		userId: auth.data.user.id,
	});
	if (result.status === 'error') {
		return httpModule.createEmailVerificationErrorResponse(result);
	}

	return createNoStoreJsonResponse({
		email_verification: result.state,
		message: 'email-verification-sent',
	});
}
