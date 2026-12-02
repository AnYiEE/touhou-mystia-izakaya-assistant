import { type NextRequest } from 'next/server';

import { readJsonBodyResult } from '@/features/account/server/http/jsonBody';
import { checkAdminRequest } from '@/features/admin/server/http/requestGuard';

import { HTTP_API_RESPONSE_CODE_MAP } from '@/infrastructure/http/apiResponseCodes';
import {
	createNoStoreErrorResponse,
	createNoStoreJsonResponse,
} from '@/infrastructure/http/server/responses';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(
	request: NextRequest,
	{ params }: { params: Promise<{ id: string }> }
) {
	const { id } = await params;
	const check = await checkAdminRequest(
		request,
		'admin-update-email-verification-bypass',
		{ csrf: true, parts: [{ name: 'target-user', value: id }] }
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
	const result = await serviceModule.setAdminEmailVerificationBypass({
		adminId: check.auth.actorId,
		enabled: bodyResult.data.enabled,
		request,
		userId: id,
	});
	if (result.status === 'not-found') {
		return createNoStoreErrorResponse('target-user-not-found', 404);
	}

	return createNoStoreJsonResponse({
		message: bodyResult.data.enabled
			? 'email-verification-bypass-enabled'
			: 'email-verification-bypass-revoked',
	});
}
