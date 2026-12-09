import { type NextRequest } from 'next/server';

import { MAX_ACCOUNT_JSON_BODY_BYTES } from '@/features/account/requestLimits';
import { checkAdminRequest } from '@/features/admin/server/http/requestGuard';

import { HTTP_API_RESPONSE_CODE_MAP } from '@/infrastructure/http/apiResponseCodes';
import {
	getTrimmedSearchParam,
	parsePositiveIntegerParam,
} from '@/infrastructure/http/queryParameters';
import { getRequestAuditContext } from '@/infrastructure/http/server/requestContext';
import {
	createNoStoreErrorResponse,
	createNoStoreJsonResponse,
	readJsonBodyResult,
} from '@/infrastructure/http/server/responses';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE = 10_000;
const MAX_PAGE_SIZE = 100;

function parseBooleanFilter(value: string | null) {
	if (value === null || value === '') {
		return;
	}
	if (value === '1' || value === 'true') {
		return true;
	}
	if (value === '0' || value === 'false') {
		return false;
	}

	return null;
}

function parseLogoutFilter(value: string | undefined) {
	if (value === undefined) {
		return;
	}

	return value === 'configured' || value === 'missing' ? value : null;
}

function parseStatusFilter(value: string | undefined) {
	if (value === undefined) {
		return;
	}

	return value === 'active' || value === 'disabled' ? value : null;
}

export async function GET(request: NextRequest) {
	const check = await checkAdminRequest(request, 'admin-list-oauth-clients');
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
	const hasGrants = parseBooleanFilter(
		request.nextUrl.searchParams.get('has_grants')
	);
	if (page === null || pageSize === null || hasGrants === null) {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.invalidObjectStructure,
			400
		);
	}

	const serviceModule =
		await import('@/features/account/oauth/admin/server/services/clientService');
	const logout = parseLogoutFilter(
		getTrimmedSearchParam(request.nextUrl.searchParams, 'logout')
	);
	const query = getTrimmedSearchParam(request.nextUrl.searchParams, 'query');
	const status = parseStatusFilter(
		getTrimmedSearchParam(request.nextUrl.searchParams, 'status')
	);
	if (logout === null || status === null) {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.invalidObjectStructure,
			400
		);
	}
	const result = await serviceModule.listAdminOAuthClients({
		page,
		pageSize,
		...(logout === undefined ? {} : { logout }),
		...(hasGrants === undefined ? {} : { hasGrants }),
		...(query === undefined ? {} : { query }),
		...(status === undefined ? {} : { status }),
	});
	if (result.status === 'error') {
		return createNoStoreErrorResponse(
			result.error,
			serviceModule.ADMIN_OAUTH_CLIENT_SERVICE_ERROR_STATUS_MAP[
				result.error
			]
		);
	}

	return createNoStoreJsonResponse(result.data);
}

export async function POST(request: NextRequest) {
	const check = await checkAdminRequest(
		request,
		'admin-create-oauth-client',
		{ csrf: true }
	);
	if (check.status === 'error') {
		return check.response;
	}

	const bodyResult = await readJsonBodyResult(
		request,
		MAX_ACCOUNT_JSON_BODY_BYTES
	);
	if (bodyResult.status === 'payload-too-large') {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.payloadTooLarge,
			413
		);
	}

	const payloadModule =
		await import('@/features/account/oauth/admin/server/http/clientPayload');
	const body = payloadModule.parseAdminOAuthClientCreateBody(
		bodyResult.status === 'ok' ? bodyResult.data : null
	);
	if (body === null) {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.invalidObjectStructure,
			400
		);
	}

	const serviceModule =
		await import('@/features/account/oauth/admin/server/services/clientService');
	const result = await serviceModule.createAdminOAuthClient(body, {
		adminId: check.auth.actorId,
		...getRequestAuditContext(request),
	});
	if (result.status === 'error') {
		return createNoStoreErrorResponse(
			result.error,
			serviceModule.ADMIN_OAUTH_CLIENT_SERVICE_ERROR_STATUS_MAP[
				result.error
			]
		);
	}

	return createNoStoreJsonResponse(result.data, 201);
}
