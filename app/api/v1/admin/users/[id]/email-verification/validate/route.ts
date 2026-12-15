import { type NextRequest } from 'next/server';

import { checkAdminRequest } from '@/features/admin/server/http/requestGuard';

import {
	createNoStoreErrorResponse,
	createNoStoreJsonResponse,
} from '@/infrastructure/http/server/responses';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(
	request: NextRequest,
	{ params }: { params: Promise<{ id: string }> }
) {
	const { id } = await params;
	const check = await checkAdminRequest(
		request,
		'admin-validate-pending-email',
		{ csrf: true, parts: [{ name: 'target-user', value: id }] }
	);
	if (check.status === 'error') {
		return check.response;
	}
	const serviceModule =
		await import('@/features/account/emailVerification/server/adminService');
	const result = await serviceModule.validateAdminPendingEmail({
		adminId: check.auth.actorId,
		request,
		userId: id,
	});
	if (result.status === 'missing-pending') {
		return createNoStoreErrorResponse(
			'email-verification-missing-pending',
			409
		);
	}
	if (result.status === 'email-conflict') {
		return createNoStoreErrorResponse(
			'email-verification-email-conflict',
			409
		);
	}
	if (result.status === 'domain-blocked') {
		return createNoStoreErrorResponse(
			'email-verification-domain-blocked',
			422
		);
	}
	if (result.status === 'email-unavailable') {
		return createNoStoreErrorResponse(
			'email-verification-email-unavailable',
			422
		);
	}
	return createNoStoreJsonResponse({
		message: 'email-verification-pending-validated',
	});
}
