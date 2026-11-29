import { type NextRequest } from 'next/server';

import { MAX_ACCOUNT_JSON_BODY_BYTES } from '@/features/account/requestLimits';
import { checkAdminRequest } from '@/features/admin/server/http/requestGuard';
import { createLoginGateAdminResultResponse } from '@/features/loginGate/admin/server/http';
import { resetAdminLoginGate } from '@/features/loginGate/server/service';
import { validateLoginGateResetBody } from '@/features/loginGate/server/validation';

import { HTTP_API_RESPONSE_CODE_MAP } from '@/infrastructure/http/apiResponseCodes';
import {
	createNoStoreErrorResponse,
	readJsonBodyResult,
} from '@/infrastructure/http/server/responses';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
	const guard = await checkAdminRequest(request, 'admin-login-gate-reset', {
		csrf: true,
	});
	if (guard.status === 'error') {
		return guard.response;
	}

	const bodyResult = await readJsonBodyResult<Record<string, unknown>>(
		request,
		MAX_ACCOUNT_JSON_BODY_BYTES
	);
	if (bodyResult.status === 'payload-too-large') {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.payloadTooLarge,
			413
		);
	}
	const body = bodyResult.status === 'ok' ? bodyResult.data : null;
	if (!validateLoginGateResetBody(body)) {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.invalidObjectStructure,
			400
		);
	}

	return createLoginGateAdminResultResponse(
		await resetAdminLoginGate({
			adminId: guard.auth.actorId,
			body,
			request,
		})
	);
}
