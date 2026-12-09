import { type NextRequest } from 'next/server';

import { ACCOUNT_API_RESPONSE_CODE_MAP } from '@/features/account/apiResponseCodes';
import { ACCOUNT_OAUTH_API_RESPONSE_CODE_MAP } from '@/features/account/oauth/apiResponseCodes';
import { checkOAuthClientId } from '@/features/account/oauth/server/validation';
import {
	checkAccountCookieSecurityRouteResponse,
	checkAccountFeatureRouteResponse,
	checkAccountPreAuthRateLimitRouteResponse,
	checkAccountRateLimitRouteResponse,
	checkSameOriginRouteResponse,
} from '@/features/account/server/http/routeGuards';
import { createAccountAuthErrorRouteResponse } from '@/features/account/server/http/routeResponses';

import { HTTP_API_RESPONSE_CODE_MAP } from '@/infrastructure/http/apiResponseCodes';
import { getRequestAuditContext } from '@/infrastructure/http/server/requestContext';
import {
	createNoStoreErrorResponse,
	createNoStoreJsonResponse,
} from '@/infrastructure/http/server/responses';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function DELETE(
	request: NextRequest,
	{ params }: { params: Promise<{ clientId: string }> }
) {
	const { clientId } = await params;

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

	const preAuthRateLimitResponse = checkAccountPreAuthRateLimitRouteResponse(
		request,
		'account-revoke-oauth-grant'
	);
	if (preAuthRateLimitResponse !== null) {
		return preAuthRateLimitResponse;
	}

	const [authModule, csrfModule] = await Promise.all([
		import('@/features/account/server/auth/requestAuthentication'),
		import('@/features/account/server/auth/accountCsrf'),
	]);
	const auth = await authModule.authenticateAccountFromRequest(request);
	if (auth.status === 'error') {
		return createAccountAuthErrorRouteResponse(auth, request);
	}

	if (!checkOAuthClientId(clientId)) {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.invalidObjectStructure,
			400
		);
	}

	const rateLimitResponse = checkAccountRateLimitRouteResponse(
		request,
		'account-revoke-oauth-grant',
		'',
		{ parts: [{ name: 'client', value: clientId }] }
	);
	if (rateLimitResponse !== null) {
		return rateLimitResponse;
	}

	if (!csrfModule.verifyAccountCsrf(request, auth.data.sessionTokenHash)) {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.forbidden,
			403
		);
	}

	const [oauthRepository, auditModule, accountAuditModule] =
		await Promise.all([
			import('@/features/account/oauth/server/persistence/grants'),
			import('@/features/account/admin/server/audit/service'),
			import('@/features/account/server/audit/service'),
		]);
	const deleteResult =
		await oauthRepository.deleteOAuthUserClientGrantForActiveSession(
			auth.data.user.id,
			clientId,
			{
				id: auth.data.session.id,
				token_hash: auth.data.sessionTokenHash,
			},
			async (trx, auditNow) => {
				await auditModule.writeAdminAuditLogInTransaction(
					trx,
					{
						action: 'user-revoke-oauth-grant',
						actorId: auth.data.user.id,
						actorType: 'user',
						metadata: {
							client_id: clientId,
							nickname: auth.data.user.nickname,
							reason: 'user-revoke-grant',
							user_id: auth.data.user.id,
							username: auth.data.user.username,
						},
						scope: 'oauth',
						targetId: `${clientId}:${auth.data.user.id}`,
						targetType: 'oauth_grant',
						...getRequestAuditContext(request),
					},
					auditNow
				);
				await accountAuditModule.writeAccountAuditLogInTransaction(
					trx,
					accountAuditModule.createAccountUserAuditLogInput({
						action: accountAuditModule.ACCOUNT_AUDIT_ACTION_MAP
							.oauthGrantRevoked,
						metadata: {
							client_id: clientId,
							nickname: auth.data.user.nickname,
							username: auth.data.user.username,
						},
						request,
						userId: auth.data.user.id,
					}),
					auditNow
				);
			}
		);
	if (deleteResult.status === 'unauthorized') {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.unauthorized,
			401
		);
	}
	if (deleteResult.status === 'not-found') {
		return createNoStoreErrorResponse(
			ACCOUNT_OAUTH_API_RESPONSE_CODE_MAP.grantNotFound,
			404
		);
	}

	return createNoStoreJsonResponse({
		message: ACCOUNT_API_RESPONSE_CODE_MAP.oauthGrantRevoked,
	});
}
