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
		'admin-revoke-email-verification',
		{ csrf: true, parts: [{ name: 'target-user', value: id }] }
	);
	if (check.status === 'error') {
		return check.response;
	}

	const serviceModule =
		await import('@/features/account/emailVerification/server/adminService');
	const result = await serviceModule.revokeAdminEmailVerification({
		adminId: check.auth.actorId,
		request,
		userId: id,
	});
	if (result.status === 'not-found') {
		return createNoStoreErrorResponse('target-user-not-found', 404);
	}
	if (result.status === 'missing-verification') {
		return createNoStoreErrorResponse(
			'email-verification-missing-verification',
			409
		);
	}

	return createNoStoreJsonResponse({ message: 'email-verification-revoked' });
}
