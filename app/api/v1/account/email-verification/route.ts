import { type NextRequest } from 'next/server';

import type { IEmailVerificationRemoveBody } from '@/features/account/contracts';
import {
	checkEmailVerificationReauthentication,
	createEmailVerificationErrorResponse,
} from '@/features/account/emailVerification/server/http';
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

export async function DELETE(request: NextRequest) {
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
		'account-email-verification-remove'
	);
	if (rateLimitResponse !== null) {
		return rateLimitResponse;
	}

	const bodyResult =
		await readJsonBodyResult<IEmailVerificationRemoveBody>(request);
	if (bodyResult.status === 'payload-too-large') {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.payloadTooLarge,
			413
		);
	}
	if (bodyResult.status !== 'ok') {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.invalidObjectStructure,
			400
		);
	}
	const body = bodyResult.data;
	if (
		body.current_password !== undefined &&
		typeof body.current_password !== 'string'
	) {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.invalidObjectStructure,
			400
		);
	}

	const [authModule, csrfModule] = await Promise.all([
		import('@/features/account/server/auth/requestAuthentication'),
		import('@/features/account/server/auth/accountCsrf'),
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
	const reauthentication = await checkEmailVerificationReauthentication({
		account: auth.data,
		...(body.current_password === undefined
			? {}
			: { currentPassword: body.current_password }),
		request,
	});
	if (reauthentication === 'invalid-password') {
		return createNoStoreErrorResponse('invalid-password', 401);
	}
	if (reauthentication !== 'authenticated') {
		return createNoStoreErrorResponse(
			'email-verification-reauth-required',
			403
		);
	}
	const serviceModule =
		await import('@/features/account/emailVerification/server/service');
	const result = await serviceModule.removeVerifiedEmail({
		request,
		userId: auth.data.user.id,
	});
	if (result.status === 'error') {
		return createEmailVerificationErrorResponse(result);
	}

	return createNoStoreJsonResponse({
		email_verification: result.state,
		message: 'email-verification-removed',
	});
}
