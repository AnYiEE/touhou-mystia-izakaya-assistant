import { EMAIL_VERIFICATION_TOKEN_STATE_MAP } from '@/domain/account/contracts';
import { getEmailIdentity } from '@/domain/account/emailAddress';

import { EMAIL_VERIFICATION_ERROR_CODE_MAP } from '@/features/account/emailVerification/contracts';

interface IUserEmailVerificationBinding {
	email: string | null;
	email_normalized: string | null;
	email_pending: string | null;
	email_pending_normalized: string | null;
	email_token_hash: string | null;
	email_token_state:
		| (typeof EMAIL_VERIFICATION_TOKEN_STATE_MAP)[keyof typeof EMAIL_VERIFICATION_TOKEN_STATE_MAP]
		| null;
}

export function checkEmailVerificationTargetIsVerifiedEmail({
	emailNormalized,
	verifiedEmailNormalized,
}: {
	emailNormalized: string;
	verifiedEmailNormalized: string | null;
}) {
	return (
		verifiedEmailNormalized !== null &&
		emailNormalized === getEmailIdentity(verifiedEmailNormalized)
	);
}

export function checkEmailVerificationSendRequiresReauthentication({
	emailNormalized,
	hasActiveLink,
	pendingEmailNormalized,
}: {
	emailNormalized: string;
	hasActiveLink: boolean;
	pendingEmailNormalized: string | null;
}) {
	return !(
		hasActiveLink &&
		pendingEmailNormalized !== null &&
		emailNormalized === getEmailIdentity(pendingEmailNormalized)
	);
}

export function checkEmailVerificationSendIdentityRequirement({
	emailNormalized,
	reauthenticated,
	user,
}: {
	emailNormalized: string;
	reauthenticated: boolean;
	user: IUserEmailVerificationBinding;
}) {
	if (
		checkEmailVerificationTargetIsVerifiedEmail({
			emailNormalized,
			verifiedEmailNormalized: user.email_normalized,
		})
	) {
		return EMAIL_VERIFICATION_ERROR_CODE_MAP.emailAlreadyVerified;
	}

	const hasActiveLink =
		user.email_pending !== null &&
		user.email_pending_normalized !== null &&
		user.email_token_hash !== null &&
		user.email_token_state === EMAIL_VERIFICATION_TOKEN_STATE_MAP.pending;
	if (
		checkEmailVerificationSendRequiresReauthentication({
			emailNormalized,
			hasActiveLink,
			pendingEmailNormalized: user.email_pending_normalized,
		}) &&
		!reauthenticated
	) {
		return EMAIL_VERIFICATION_ERROR_CODE_MAP.reauthRequired;
	}

	return null;
}
