import { type NextRequest } from 'next/server';

import { readJsonBodyResult } from '@/features/account/server/http/jsonBody';
import { getAccountDatabase } from '@/features/account/server/persistence/database';
import { checkAdminRequest } from '@/features/admin/server/http/requestGuard';

import { HTTP_API_RESPONSE_CODE_MAP } from '@/infrastructure/http/apiResponseCodes';
import {
	createNoStoreErrorResponse,
	createNoStoreJsonResponse,
} from '@/infrastructure/http/server/responses';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
	const check = await checkAdminRequest(
		request,
		'admin-list-email-verification-blocked-domains'
	);
	if (check.status === 'error') {
		return check.response;
	}
	const { listBlockedEmailDomains } =
		await import('@/features/account/emailVerification/server/domainBlocklist');
	const db = await getAccountDatabase();
	return createNoStoreJsonResponse({
		blocked_domains: await listBlockedEmailDomains(db),
	});
}

export async function PATCH(request: NextRequest) {
	const check = await checkAdminRequest(
		request,
		'admin-update-email-verification-blocked-domains',
		{ csrf: true }
	);
	if (check.status === 'error') {
		return check.response;
	}
	const bodyResult = await readJsonBodyResult<{
		blocked?: unknown;
		domains?: unknown;
	}>(request);
	if (bodyResult.status === 'payload-too-large') {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.payloadTooLarge,
			413
		);
	}
	if (
		bodyResult.status !== 'ok' ||
		!Array.isArray(bodyResult.data.domains) ||
		!bodyResult.data.domains.every(
			(line: unknown) => typeof line === 'string'
		) ||
		typeof bodyResult.data.blocked !== 'boolean'
	) {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.invalidObjectStructure,
			400
		);
	}
	const { updateEmailDomainBlocklist } =
		await import('@/features/account/emailVerification/server/domainBlocklist');
	const result = await updateEmailDomainBlocklist({
		adminId: check.auth.actorId,
		blocked: bodyResult.data.blocked,
		domains: bodyResult.data.domains,
		request,
	});
	return result.status === 'invalid'
		? createNoStoreErrorResponse('email-verification-domain-invalid', 422, {
				invalid_lines: result.invalidLines,
			})
		: createNoStoreJsonResponse(result.totals);
}
