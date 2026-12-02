import { type NextRequest, after } from 'next/server';

import {
	type IAccountPasswordResetRequest,
	PASSWORD_RESET_ERROR_CODE_MAP,
} from '@/features/account/passwordReset/contracts';
import { checkPasswordResetMailAvailable } from '@/features/account/passwordReset/server/availability';
import { readJsonBodyResult } from '@/features/account/server/http/jsonBody';
import {
	checkAccountCookieSecurityRouteResponse,
	checkAccountFeatureRouteResponse,
	checkAccountPreAuthRateLimitRouteResponse,
	checkSameOriginRouteResponse,
} from '@/features/account/server/http/routeGuards';
import { readContentLocale } from '@/features/preferences/server/requestLocale';

import { HTTP_API_RESPONSE_CODE_MAP } from '@/infrastructure/http/apiResponseCodes';
import {
	createNoStoreErrorResponse,
	createNoStoreJsonResponse,
} from '@/infrastructure/http/server/responses';
import { getLogSafeErrorCode } from '@/infrastructure/logging/errorCode';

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
		'password-reset-request'
	);
	if (rateLimitResponse !== null) {
		return rateLimitResponse;
	}

	const bodyResult =
		await readJsonBodyResult<IAccountPasswordResetRequest>(request);
	if (bodyResult.status === 'payload-too-large') {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.payloadTooLarge,
			413
		);
	}
	if (
		bodyResult.status !== 'ok' ||
		typeof bodyResult.data.identifier !== 'string'
	) {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.invalidObjectStructure,
			400
		);
	}

	if (!(await checkPasswordResetMailAvailable())) {
		return createNoStoreErrorResponse(
			PASSWORD_RESET_ERROR_CODE_MAP.unavailable,
			503
		);
	}

	const { identifier } = bodyResult.data;
	const locale = readContentLocale(request);
	after(async () => {
		try {
			const serviceModule =
				await import('@/features/account/passwordReset/server/service');
			await serviceModule.requestPasswordReset({
				identifier,
				locale,
				request,
			});
		} catch (error) {
			console.warn('Password reset request failed.', {
				errorCode: getLogSafeErrorCode(error),
			});
		}
	});

	return createNoStoreJsonResponse({ message: 'password-reset-requested' });
}
