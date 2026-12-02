import { EMAIL_VERIFICATION_TOKEN_STATE_MAP } from '@/domain/account/contracts';

import type {
	IAccountEmailVerificationProfile,
	IAccountEmailVerificationRecentSend,
	IAccountEmailVerificationState,
	TEmailVerificationSendErrorCategory,
	TEmailVerificationSource,
} from '@/features/account/contracts';
import {
	EMAIL_VERIFICATION_COOLDOWN_MS,
	EMAIL_VERIFICATION_COOLDOWN_SEND_STATUS_SET,
} from '@/features/account/emailVerification/contracts';

import type {
	TEmailVerificationPolicy,
	TEmailVerificationSend,
	TUser,
} from '@/infrastructure/database/schema';

export function isEmailVerificationVerified(
	user: Pick<TUser, 'email_admin_bypass_at' | 'email_verified_at'>
) {
	return (
		user.email_verified_at !== null || user.email_admin_bypass_at !== null
	);
}

function getEmailVerificationSource(
	user: Pick<TUser, 'email_admin_bypass_at' | 'email_verified_at'>
): TEmailVerificationSource {
	if (
		user.email_verified_at !== null &&
		user.email_admin_bypass_at !== null
	) {
		return 'both';
	}
	if (user.email_verified_at !== null) {
		return 'email';
	}
	if (user.email_admin_bypass_at !== null) {
		return 'admin';
	}

	return null;
}

export function createAccountEmailVerificationProfile(
	user: Pick<
		TUser,
		| 'email'
		| 'email_admin_bypass_at'
		| 'email_pending'
		| 'email_token_hash'
		| 'email_token_state'
		| 'email_verification_revision'
		| 'email_verified_at'
	>,
	recentSend: IAccountEmailVerificationRecentSend | null = null
): IAccountEmailVerificationProfile {
	return {
		admin_bypass_at: user.email_admin_bypass_at,
		has_active_link:
			user.email_pending !== null &&
			user.email_token_hash !== null &&
			user.email_token_state ===
				EMAIL_VERIFICATION_TOKEN_STATE_MAP.pending,
		pending_email: user.email_pending,
		recent_send: recentSend,
		revision: user.email_verification_revision,
		source: getEmailVerificationSource(user),
		status: isEmailVerificationVerified(user) ? 'verified' : 'unverified',
		verified_at: user.email_verified_at,
		verified_email: user.email,
	};
}

function getSendErrorCategory(
	status: TEmailVerificationSend['status']
): TEmailVerificationSendErrorCategory | null {
	switch (status) {
		case 'pending':
		case 'succeeded':
			return null;
		case 'config_error':
			return 'config';
		case 'policy_error':
			return 'policy';
		case 'recipient_error':
			return 'recipient';
		case 'request_error':
			return 'request';
		case 'temporary_error':
			return 'temporary';
		case 'unknown_error':
			return 'unknown';
	}
}

export function createAccountEmailVerificationRecentSend(
	recentSend: TEmailVerificationSend | null
): IAccountEmailVerificationRecentSend | null {
	return recentSend === null
		? null
		: {
				completed_at: recentSend.completed_at,
				email: recentSend.email,
				error_category: getSendErrorCategory(recentSend.status),
				requested_at: recentSend.requested_at,
				source: recentSend.source,
				status: recentSend.status,
			};
}

export function createAccountEmailVerificationState({
	cooldownSend,
	now,
	policy,
	recentSend,
	targetCooldownUntil = 0,
	user,
}: {
	cooldownSend?: TEmailVerificationSend | null;
	now: number;
	recentSend: TEmailVerificationSend | null;
	policy: Pick<TEmailVerificationPolicy, 'enabled'>;
	targetCooldownUntil?: number;
	user: Pick<
		TUser,
		| 'email'
		| 'email_admin_bypass_at'
		| 'email_pending'
		| 'email_token_hash'
		| 'email_token_state'
		| 'email_verification_revision'
		| 'email_verified_at'
	>;
}): IAccountEmailVerificationState {
	const effectiveCooldownSend =
		cooldownSend === undefined ? recentSend : cooldownSend;
	const profile = createAccountEmailVerificationProfile(
		user,
		createAccountEmailVerificationRecentSend(recentSend)
	);
	const cooldownUntil =
		effectiveCooldownSend !== null &&
		effectiveCooldownSend.source === 'user' &&
		EMAIL_VERIFICATION_COOLDOWN_SEND_STATUS_SET.has(
			effectiveCooldownSend.status
		)
			? effectiveCooldownSend.requested_at +
				EMAIL_VERIFICATION_COOLDOWN_MS
			: 0;

	return {
		...profile,
		cooldown_seconds_remaining: Math.max(
			0,
			Math.ceil((cooldownUntil - now) / 1000)
		),
		enabled: policy.enabled === 1,
		recent_send: profile.recent_send,
		target_cooldown_seconds_remaining: Math.max(
			0,
			Math.ceil((targetCooldownUntil - now) / 1000)
		),
	};
}
