import { type NextRequest } from 'next/server';

import type {
	IAccountUserProfile,
	IAuthLoginSuccessResponse,
} from '@/features/account/contracts';
import { setAccountSessionCookie } from '@/features/account/server/auth/sessionLifecycle';
import { presentUserFeatureAccess } from '@/features/featureAccess/server/presentation';
import { readContentLocale } from '@/features/preferences/server/requestLocale';

import { createNoStoreJsonResponse } from '@/infrastructure/http/server/responses';

export async function createAccountLoginSuccessResponse({
	hasPassword,
	passwordMustChange,
	request,
	session,
	user,
}: {
	hasPassword: boolean;
	passwordMustChange: boolean;
	request: NextRequest;
	session: { csrfToken: string; token: string };
	user: IAccountUserProfile;
}) {
	const featureAccess = await presentUserFeatureAccess(
		user.id,
		readContentLocale(request)
	);
	const emailVerificationPolicyModule =
		await import('@/features/account/emailVerification/server/policy');
	const emailVerificationEnabled =
		await emailVerificationPolicyModule.isEmailVerificationEnabled();

	const response = createNoStoreJsonResponse({
		csrf_token: session.csrfToken,
		email_verification_enabled: emailVerificationEnabled,
		feature_access: featureAccess,
		has_password: hasPassword,
		password_must_change: passwordMustChange,
		user,
	} satisfies IAuthLoginSuccessResponse);
	setAccountSessionCookie(response, session.token, request);

	return response;
}
