import { type TUserStatus, USER_STATUS_MAP } from '@/domain/account/contracts';

import {
	USERNAME_MAX_LENGTH,
	checkUsernamePolicy as checkUsernamePolicyValue,
} from '@/features/account/constants';
import type {
	IAccountEmailVerificationRecentSend,
	IAccountUserProfile,
	IAccountUserSummary,
} from '@/features/account/contracts';
import { createAccountEmailVerificationProfile } from '@/features/account/emailVerification/server/presentation';

import type { TUser } from '@/infrastructure/database/schema';

export {
	checkNicknamePolicy,
	checkUsernamePolicy,
	normalizeNickname,
} from '@/features/account/constants';

export function normalizeUsername(username: string) {
	return username.trim().toLowerCase();
}

export function createAutoAccountUsername(seed: string, attempt = 0) {
	const prefix = 'user_';
	const attemptSuffix = attempt === 0 ? '' : `_${attempt.toString(36)}`;
	const suffix = seed
		.replaceAll(/[^a-z0-9]/giu, '')
		.toLowerCase()
		.slice(0, USERNAME_MAX_LENGTH - prefix.length - attemptSuffix.length);
	const username = `${prefix}${suffix}${attemptSuffix}`;
	if (!checkUsernamePolicyValue(username)) {
		throw new Error('server-misconfigured');
	}

	return username;
}

export function checkUserStatus(value: string): value is TUserStatus {
	return Object.values(USER_STATUS_MAP).includes(value as TUserStatus);
}

export type TAccountUserSummarySource = Pick<
	TUser,
	| 'created_at'
	| 'id'
	| 'last_login_at'
	| 'nickname'
	| 'state_epoch'
	| 'status'
	| 'sync_generation'
	| 'sync_status'
	| 'username'
>;

export function createAccountUserSummary(
	user: TAccountUserSummarySource
): IAccountUserSummary {
	return {
		created_at: user.created_at,
		id: user.id,
		last_login_at: user.last_login_at,
		nickname: user.nickname,
		state_epoch: user.state_epoch,
		status: user.status,
		sync_generation: user.sync_generation,
		sync_status: user.sync_status,
		username: user.username,
	};
}

type TAccountUserProfileSource = TAccountUserSummarySource &
	Pick<
		TUser,
		| 'email'
		| 'email_admin_bypass_at'
		| 'email_pending'
		| 'email_token_hash'
		| 'email_token_state'
		| 'email_verification_revision'
		| 'email_verified_at'
	> & {
		email_verification_recent_send?: IAccountEmailVerificationRecentSend | null;
	};

export function createAccountUserProfile(
	user: TAccountUserProfileSource
): IAccountUserProfile {
	return {
		...createAccountUserSummary(user),
		email_verification: createAccountEmailVerificationProfile(
			{
				email: user.email,
				email_admin_bypass_at: user.email_admin_bypass_at,
				email_pending: user.email_pending,
				email_token_hash: user.email_token_hash,
				email_token_state: user.email_token_state,
				email_verification_revision: user.email_verification_revision,
				email_verified_at: user.email_verified_at,
			},
			user.email_verification_recent_send ?? null
		),
	};
}
