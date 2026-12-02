import { type NextRequest } from 'next/server';

import { checkAdminRequest } from '@/features/admin/server/http/requestGuard';

import {
	getTrimmedSearchParam,
	parsePositiveIntegerParam,
} from '@/infrastructure/http/queryParameters';
import {
	createNoStoreErrorResponse,
	createNoStoreJsonResponse,
} from '@/infrastructure/http/server/responses';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE = 10_000;
const MAX_PAGE_SIZE = 100;
const VERIFICATION_STATUSES = [
	'admin',
	'pending',
	'unverified',
	'verified',
] as const;
const SEND_STATUSES = ['failed', 'succeeded'] as const;

function parseVerificationStatus(
	value: string | undefined
): (typeof VERIFICATION_STATUSES)[number] | null | undefined {
	if (value === undefined) {
		return;
	}
	return VERIFICATION_STATUSES.includes(
		value as (typeof VERIFICATION_STATUSES)[number]
	)
		? (value as (typeof VERIFICATION_STATUSES)[number])
		: null;
}

function parseSendStatus(
	value: string | undefined
): (typeof SEND_STATUSES)[number] | null | undefined {
	if (value === undefined) {
		return;
	}
	return SEND_STATUSES.includes(value as (typeof SEND_STATUSES)[number])
		? (value as (typeof SEND_STATUSES)[number])
		: null;
}

export async function GET(request: NextRequest) {
	const check = await checkAdminRequest(
		request,
		'admin-list-email-verifications'
	);
	if (check.status === 'error') {
		return check.response;
	}
	const page = parsePositiveIntegerParam(
		request.nextUrl.searchParams.get('page'),
		1,
		MAX_PAGE
	);
	const pageSize = parsePositiveIntegerParam(
		request.nextUrl.searchParams.get('page_size'),
		DEFAULT_PAGE_SIZE,
		MAX_PAGE_SIZE
	);
	if (page === null || pageSize === null) {
		return createNoStoreErrorResponse('invalid-pagination', 400);
	}
	const serviceModule =
		await import('@/features/account/emailVerification/server/adminService');
	const query = getTrimmedSearchParam(request.nextUrl.searchParams, 'query');
	const sendStatus = parseSendStatus(
		getTrimmedSearchParam(request.nextUrl.searchParams, 'send_status')
	);
	const verificationStatus = parseVerificationStatus(
		getTrimmedSearchParam(
			request.nextUrl.searchParams,
			'verification_status'
		)
	);
	if (sendStatus === null || verificationStatus === null) {
		return createNoStoreErrorResponse(
			'invalid-email-verification-filter',
			400
		);
	}

	return createNoStoreJsonResponse(
		await serviceModule.listAdminEmailVerifications({
			page,
			pageSize,
			...(query === undefined ? {} : { query }),
			...(sendStatus === undefined ? {} : { sendStatus }),
			...(verificationStatus === undefined ? {} : { verificationStatus }),
		})
	);
}
