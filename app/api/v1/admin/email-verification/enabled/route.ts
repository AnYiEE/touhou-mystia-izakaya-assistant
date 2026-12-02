import { type NextRequest } from 'next/server';

import { EMAIL_VERIFICATION_ERROR_CODE_MAP } from '@/features/account/emailVerification/contracts';
import { readJsonBodyResult } from '@/features/account/server/http/jsonBody';
import { checkAdminRequest } from '@/features/admin/server/http/requestGuard';

import { HTTP_API_RESPONSE_CODE_MAP } from '@/infrastructure/http/apiResponseCodes';
import {
	createNoStoreErrorResponse,
	createNoStoreJsonResponse,
} from '@/infrastructure/http/server/responses';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(request: NextRequest) {
	const check = await checkAdminRequest(
		request,
		'admin-update-email-verification-enabled',
		{ csrf: true }
	);
	if (check.status === 'error') {
		return check.response;
	}
	const bodyResult = await readJsonBodyResult<{ enabled?: unknown }>(request);
	if (
		bodyResult.status !== 'ok' ||
		typeof bodyResult.data.enabled !== 'boolean'
	) {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.invalidObjectStructure,
			400
		);
	}
	const serviceModule =
		await import('@/features/account/emailVerification/server/adminService');
	const result = await serviceModule.setAdminEmailVerificationEnabled({
		adminId: check.auth.actorId,
		enabled: bodyResult.data.enabled,
		request,
	});
	if (result.status === 'mail-configuration-error') {
		return createNoStoreErrorResponse(
			EMAIL_VERIFICATION_ERROR_CODE_MAP.mailNotConfigured,
			409,
			{ configuration_error_code: result.configurationErrorCode }
		);
	}

	return createNoStoreJsonResponse({
		enabled: result.policy.enabled === 1,
		message: 'email-verification-enabled-updated',
		revision: result.policy.revision,
	});
}
