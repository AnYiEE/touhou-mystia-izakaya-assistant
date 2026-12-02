import { type NextRequest } from 'next/server';

import { getAccountFeatureStatus } from '@/features/account/server/featureStatus';
import { checkAccountRateLimitRouteResponse } from '@/features/account/server/http/routeGuards';
import { readLoginGatePublicPolicy } from '@/features/loginGate/server/service';
import { readContentLocale } from '@/features/preferences/server/requestLocale';
import type { ISiteStatusData } from '@/features/siteStatus/contracts';
import { SITE_STATUS_RATE_LIMIT_OPTIONS } from '@/features/siteStatus/server/httpPolicy';
import { readDeploymentMaintenance } from '@/features/siteStatus/server/service';
import { readVisitorCount } from '@/features/siteStatus/server/visitors';

import { createNoStoreJsonResponse } from '@/infrastructure/http/server/responses';
import { getLogSafeErrorCode } from '@/infrastructure/logging/errorCode';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
	const rateLimitResponse = checkAccountRateLimitRouteResponse(
		request,
		'site-status-public-read',
		'',
		{ noTrustedIpGate: true, rateLimit: SITE_STATUS_RATE_LIMIT_OPTIONS }
	);
	if (rateLimitResponse !== null) {
		return rateLimitResponse;
	}

	const accountRuntime = await getAccountFeatureStatus();
	const [
		visitorResult,
		maintenanceResult,
		loginGateResult,
		emailVerificationEnabledResult,
		accountEmailVerificationResult,
	] = await Promise.allSettled([
		readVisitorCount(),
		accountRuntime.enabled
			? readDeploymentMaintenance(readContentLocale(request))
			: Promise.resolve(null),
		accountRuntime.enabled
			? readLoginGatePublicPolicy()
			: Promise.resolve(null),
		accountRuntime.enabled
			? import('@/features/account/emailVerification/server/policy').then(
					(module) => module.isEmailVerificationEnabled()
				)
			: Promise.resolve(false),
		accountRuntime.enabled
			? import('@/features/account/server/auth/requestAuthentication').then(
					async (module) => {
						const auth =
							await module.authenticateAccountFromRequest(
								request,
								{
									allowEmailVerificationRequired: true,
									allowPasswordMustChange: true,
									updateSessionLastSeen: false,
								}
							);

						return auth.status === 'ok'
							? {
									revision:
										auth.data.user
											.email_verification_revision,
									session_valid: true as const,
									user_id: auth.data.user.id,
								}
							: { session_valid: false as const };
					}
				)
			: Promise.resolve(null),
	]);
	if (maintenanceResult.status === 'rejected') {
		console.warn('Deployment maintenance state read failed.', {
			errorCode: getLogSafeErrorCode(maintenanceResult.reason),
		});
	}
	if (loginGateResult.status === 'rejected') {
		console.warn('Login gate policy read failed.', {
			errorCode: getLogSafeErrorCode(loginGateResult.reason),
		});
	}
	if (emailVerificationEnabledResult.status === 'rejected') {
		console.warn('Email verification enabled state read failed.', {
			errorCode: getLogSafeErrorCode(
				emailVerificationEnabledResult.reason
			),
		});
	}
	if (accountEmailVerificationResult.status === 'rejected') {
		console.warn('Account email verification state read failed.', {
			errorCode: getLogSafeErrorCode(
				accountEmailVerificationResult.reason
			),
		});
	}

	return createNoStoreJsonResponse<ISiteStatusData>({
		account_email_verification:
			accountEmailVerificationResult.status === 'fulfilled' &&
			accountEmailVerificationResult.value?.session_valid === true
				? {
						revision: accountEmailVerificationResult.value.revision,
						user_id: accountEmailVerificationResult.value.user_id,
					}
				: null,
		account_session_valid:
			accountEmailVerificationResult.status === 'fulfilled' &&
			accountEmailVerificationResult.value !== null
				? accountEmailVerificationResult.value.session_valid
				: null,
		email_verification_enabled:
			emailVerificationEnabledResult.status === 'fulfilled'
				? emailVerificationEnabledResult.value
				: null,
		login_gate:
			loginGateResult.status === 'fulfilled'
				? loginGateResult.value
				: null,
		maintenance:
			maintenanceResult.status === 'fulfilled'
				? maintenanceResult.value
				: null,
		maintenance_available: maintenanceResult.status === 'fulfilled',
		visitors:
			visitorResult.status === 'fulfilled' ? visitorResult.value : null,
	});
}
