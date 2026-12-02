import { type NextRequest } from 'next/server';

import type { IEmailVerificationConfirmBody } from '@/features/account/contracts';
import { EMAIL_VERIFICATION_ERROR_CODE_MAP } from '@/features/account/emailVerification/contracts';
import { createEmailVerificationErrorResponse } from '@/features/account/emailVerification/server/http';
import { readJsonBodyResult } from '@/features/account/server/http/jsonBody';
import {
	checkAccountCookieSecurityRouteResponse,
	checkAccountFeatureRouteResponse,
	checkAccountRateLimitRouteResponse,
	checkSameOriginRouteResponse,
} from '@/features/account/server/http/routeGuards';

import { HTTP_API_RESPONSE_CODE_MAP } from '@/infrastructure/http/apiResponseCodes';
import {
	createNoStoreErrorResponse,
	createNoStoreJsonResponse,
} from '@/infrastructure/http/server/responses';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function writeVerificationFailureAudit(
	request: NextRequest,
	reason: string
) {
	const auditModule = await import('@/features/account/server/audit/service');
	await auditModule.writeAccountAuditLogBestEffort(
		auditModule.createAccountSystemAuditLogInput({
			action: auditModule.ACCOUNT_AUDIT_ACTION_MAP
				.emailVerificationFailed,
			metadata: { reason },
			request,
			targetId: null,
		})
	);
}

export async function POST(request: NextRequest) {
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
	const rateLimitResponse = checkAccountRateLimitRouteResponse(
		request,
		'account-email-verification-confirm',
		'',
		{ noTrustedIpGate: true }
	);
	if (rateLimitResponse !== null) {
		return rateLimitResponse;
	}
	const bodyResult =
		await readJsonBodyResult<IEmailVerificationConfirmBody>(request);
	if (bodyResult.status === 'payload-too-large') {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.payloadTooLarge,
			413
		);
	}
	if (
		bodyResult.status !== 'ok' ||
		typeof bodyResult.data.token !== 'string'
	) {
		return createNoStoreErrorResponse(
			HTTP_API_RESPONSE_CODE_MAP.invalidObjectStructure,
			400
		);
	}

	const serviceModule =
		await import('@/features/account/emailVerification/server/service');
	const result = await serviceModule.confirmEmailVerification({
		request,
		token: bodyResult.data.token,
	});
	if (result.status === 'invalid') {
		await writeVerificationFailureAudit(request, result.status);
		return createEmailVerificationErrorResponse({
			code: EMAIL_VERIFICATION_ERROR_CODE_MAP.invalidToken,
			status: 'error',
		});
	}
	if (result.status === 'token-used') {
		await writeVerificationFailureAudit(request, result.status);
		return createEmailVerificationErrorResponse({
			code: EMAIL_VERIFICATION_ERROR_CODE_MAP.tokenUsed,
			status: 'error',
		});
	}
	if (result.status === 'account-disabled') {
		await writeVerificationFailureAudit(request, result.status);
		return createEmailVerificationErrorResponse({
			code: EMAIL_VERIFICATION_ERROR_CODE_MAP.accountDisabled,
			status: 'error',
		});
	}
	if (result.status === 'email-conflict') {
		await writeVerificationFailureAudit(request, result.status);
		return createEmailVerificationErrorResponse({
			code: EMAIL_VERIFICATION_ERROR_CODE_MAP.emailConflict,
			status: 'error',
		});
	}

	return createNoStoreJsonResponse({
		message: 'email-verification-succeeded',
		state_epoch: result.stateEpoch,
		user_id: result.userId,
		username: result.username,
	});
}
