import { type TEmailVerificationSendStatus } from '@/domain/account/contracts';

import { type TAccountApiResult } from '@/features/account/client/api';
import {
	EMAIL_VERIFICATION_COOLDOWN_MS,
	EMAIL_VERIFICATION_DEFAULT_RETRY_SECONDS,
	EMAIL_VERIFICATION_ERROR_CODE_MAP,
	EMAIL_VERIFICATION_SEND_IN_PROGRESS_RETRY_SECONDS,
	EMAIL_VERIFICATION_TARGET_COOLDOWN_MS,
	EMAIL_VERIFICATION_UNKNOWN_RESULT_RETRY_SECONDS,
	type TEmailVerificationErrorCode,
} from '@/features/account/emailVerification/contracts';

import { type TEmailVerificationMessageKey } from './messages';

const ERROR_MESSAGE_KEY_MAP = {
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.accountDisabled]:
		'emailVerification.error.accountDisabled',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.cooldown]:
		'emailVerification.error.cooldown',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.emailAlreadyVerified]:
		'emailVerification.error.emailAlreadyVerified',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.emailConflict]:
		'emailVerification.error.emailConflict',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.emailUnavailable]:
		'emailVerification.error.emailUnavailable',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.emailInvalid]:
		'emailVerification.error.emailInvalid',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.policyError]:
		'emailVerification.error.policy',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.quotaExceeded]:
		'emailVerification.error.quota',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.reauthRequired]:
		'emailVerification.error.reauth',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.recipientError]:
		'emailVerification.error.recipient',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.sendInProgress]:
		'emailVerification.error.sendInProgress',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.sendTemporaryError]:
		'emailVerification.error.sendTemporary',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.sendUnavailable]:
		'emailVerification.error.sendUnavailable',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.sendUnknownError]:
		'emailVerification.error.sendUnknown',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.targetCooldown]:
		'emailVerification.error.targetCooldown',
} as const satisfies Partial<
	Record<TEmailVerificationErrorCode, TEmailVerificationMessageKey>
>;

export function getEmailVerificationErrorMessage(
	result: Extract<TAccountApiResult, { status: 'error' }>,
	t: (
		key: TEmailVerificationMessageKey,
		params?: Record<string, number | string>
	) => string
) {
	if (!Object.hasOwn(ERROR_MESSAGE_KEY_MAP, result.message)) {
		return t('emailVerification.error.unknown');
	}
	const key =
		ERROR_MESSAGE_KEY_MAP[
			result.message as keyof typeof ERROR_MESSAGE_KEY_MAP
		];

	if (
		key !== 'emailVerification.error.cooldown' &&
		key !== 'emailVerification.error.targetCooldown'
	) {
		return t(key);
	}

	const retryAfter = result.data?.['retry_after'];
	return t(key, {
		seconds:
			typeof retryAfter === 'number' && Number.isFinite(retryAfter)
				? Math.max(1, Math.ceil(retryAfter))
				: Math.ceil(
						(key === 'emailVerification.error.cooldown'
							? EMAIL_VERIFICATION_COOLDOWN_MS
							: EMAIL_VERIFICATION_TARGET_COOLDOWN_MS) / 1000
					),
	});
}

export function getEmailVerificationRetryAfterSeconds(
	result: Extract<TAccountApiResult, { status: 'error' }>
) {
	const retryAfter = result.data?.['retry_after'];
	if (typeof retryAfter === 'number' && Number.isFinite(retryAfter)) {
		return Math.max(1, Math.ceil(retryAfter));
	}

	switch (result.message) {
		case 'email-verification-policy-error':
		case 'email-verification-send-temporary-error':
		case 'email-verification-send-unavailable':
			return EMAIL_VERIFICATION_DEFAULT_RETRY_SECONDS;
		case 'email-verification-send-unknown-error':
			return EMAIL_VERIFICATION_UNKNOWN_RESULT_RETRY_SECONDS;
		case 'email-verification-send-in-progress':
			return EMAIL_VERIFICATION_SEND_IN_PROGRESS_RETRY_SECONDS;
		default:
			return 0;
	}
}

export function shouldRefreshAccountAfterEmailVerificationStatusError(
	result: Extract<TAccountApiResult, { status: 'error' }>
) {
	return (
		result.httpStatus === 401 ||
		result.message === EMAIL_VERIFICATION_ERROR_CODE_MAP.accountDisabled ||
		result.message === 'password-must-change' ||
		result.message === 'user-deleted' ||
		result.message === 'user-disabled'
	);
}

export function getEmailVerificationRecentSendMessageKey(
	status: TEmailVerificationSendStatus
) {
	switch (status) {
		case 'pending':
		case 'succeeded':
			return 'emailVerification.send.waitingTitle' as const;
		case 'config_error':
		case 'request_error':
			return 'emailVerification.error.sendUnavailable' as const;
		case 'policy_error':
			return 'emailVerification.error.policy' as const;
		case 'recipient_error':
			return 'emailVerification.error.recipient' as const;
		case 'temporary_error':
			return 'emailVerification.error.sendTemporary' as const;
		case 'unknown_error':
			return 'emailVerification.error.sendUnknown' as const;
		default:
			return null;
	}
}
