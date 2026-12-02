import type {
	IAccountEmailVerificationState,
	IAccountUserProfile,
} from '@/features/account/contracts';
import {
	EMAIL_VERIFICATION_COOLDOWN_MS,
	EMAIL_VERIFICATION_COOLDOWN_SEND_STATUS_SET,
} from '@/features/account/emailVerification/contracts';

export function createEmailVerificationStateFromUser({
	enabled,
	now = Date.now(),
	user,
}: {
	enabled: boolean;
	now?: number;
	user: IAccountUserProfile;
}): IAccountEmailVerificationState {
	const recentSend = user.email_verification.recent_send;
	const cooldownSecondsRemaining =
		recentSend?.source === 'user' &&
		EMAIL_VERIFICATION_COOLDOWN_SEND_STATUS_SET.has(recentSend.status)
			? Math.max(
					0,
					Math.ceil(
						(recentSend.requested_at +
							EMAIL_VERIFICATION_COOLDOWN_MS -
							now) /
							1000
					)
				)
			: 0;

	return {
		...user.email_verification,
		cooldown_seconds_remaining: cooldownSecondsRemaining,
		enabled,
		target_cooldown_seconds_remaining: 0,
	};
}
