import { type NextRequest } from 'next/server';

import { type IAccountPasswordResetConfirm } from '@/features/account/passwordReset/contracts';
import { createPasswordResetConfirmErrorResponse } from '@/features/account/passwordReset/server/http';
import { readJsonBodyResult } from '@/features/account/server/http/jsonBody';
import {
	checkAccountCookieSecurityRouteResponse,
	checkAccountFeatureRouteResponse,
	checkAccountPreAuthRateLimitRouteResponse,
	checkSameOriginRouteResponse,
} from '@/features/account/server/http/routeGuards';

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
	const rateLimitResponse = checkAccountPreAuthRateLimitRouteResponse(
		request,
		'password-reset-confirm'
	);
	if (rateLimitResponse !== null) {
		return rateLimitResponse;
	}

	const bodyResult =
		await readJsonBodyResult<IAccountPasswordResetConfirm>(request);
	if (bodyResult.status === 'payload-too-large') {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.payloadTooLarge,
			413
		);
	}
	if (
		bodyResult.status !== 'ok' ||
		typeof bodyResult.data.new_password !== 'string' ||
		typeof bodyResult.data.token !== 'string'
	) {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.invalidObjectStructure,
			400
		);
	}

	const serviceModule =
		await import('@/features/account/passwordReset/server/service');
	const result = await serviceModule.confirmPasswordReset({
		newPassword: bodyResult.data.new_password,
		request,
		token: bodyResult.data.token,
	});
	if (result.status !== 'ok') {
		return createPasswordResetConfirmErrorResponse(result);
	}

	return createNoStoreJsonResponse({ message: 'password-reset-succeeded' });
}
