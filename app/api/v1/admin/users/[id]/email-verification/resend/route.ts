import { type NextRequest } from 'next/server';

import { createEmailVerificationErrorResponse } from '@/features/account/emailVerification/server/http';
import { readJsonBodyResult } from '@/features/account/server/http/jsonBody';
import { checkAdminRequest } from '@/features/admin/server/http/requestGuard';

import { HTTP_API_RESPONSE_CODE_MAP } from '@/infrastructure/http/apiResponseCodes';
import {
	createNoStoreErrorResponse,
	createNoStoreJsonResponse,
} from '@/infrastructure/http/server/responses';

import { isLocale } from '@/shared/i18n/locale';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(
	request: NextRequest,
	{ params }: { params: Promise<{ id: string }> }
) {
	const { id } = await params;
	const check = await checkAdminRequest(
		request,
		'admin-resend-email-verification',
		{ csrf: true, parts: [{ name: 'target-user', value: id }] }
	);
	if (check.status === 'error') {
		return check.response;
	}
	const bodyResult = await readJsonBodyResult<{ locale?: unknown }>(request);
	if (bodyResult.status !== 'ok' || !isLocale(bodyResult.data.locale)) {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.invalidObjectStructure,
			400
		);
	}
	const serviceModule =
		await import('@/features/account/emailVerification/server/adminService');
	const result = await serviceModule.resendAdminEmailVerification({
		adminId: check.auth.actorId,
		locale: bodyResult.data.locale,
		request,
		userId: id,
	});
	if (result.status === 'not-found') {
		return createNoStoreErrorResponse('target-user-not-found', 404);
	}
	if (result.status === 'missing-pending') {
		return createNoStoreErrorResponse(
			'email-verification-missing-pending',
			409
		);
	}
	if (result.status === 'error') {
		return createEmailVerificationErrorResponse(result.result);
	}

	return createNoStoreJsonResponse({
		email_verification: result.result.state,
		message: 'email-verification-resent',
	});
}
