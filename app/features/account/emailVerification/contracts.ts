import {
	EMAIL_VERIFICATION_SEND_STATUS_MAP,
	type TEmailVerificationSendStatus,
} from '@/domain/account/contracts';

import type { TEmailVerificationSendErrorCategory } from '@/features/account/contracts';

import { type TLocale } from '@/shared/i18n/locale';

export const EMAIL_VERIFICATION_COOLDOWN_MS = 60 * 1000;
export const EMAIL_VERIFICATION_ROLLING_LIMIT = 10;
export const EMAIL_VERIFICATION_ROLLING_WINDOW_MS = 24 * 60 * 60 * 1000;
export const EMAIL_VERIFICATION_TARGET_COOLDOWN_MS = 5 * 60 * 1000;
export const EMAIL_VERIFICATION_SEND_PENDING_STALE_MS = 2 * 60 * 1000;
export const EMAIL_VERIFICATION_DNS_POSITIVE_TTL_MS = 24 * 60 * 60 * 1000;
export const EMAIL_VERIFICATION_DNS_NEGATIVE_TTL_MS = 5 * 60 * 1000;
export const EMAIL_VERIFICATION_STATUS_POLL_MS = 10 * 1000;
export const EMAIL_VERIFICATION_REAUTH_COOKIE_MAX_AGE_MS = 5 * 60 * 1000;
export const EMAIL_VERIFICATION_DEFAULT_RETRY_SECONDS = 60;
export const EMAIL_VERIFICATION_SEND_IN_PROGRESS_RETRY_SECONDS = 5;
export const EMAIL_VERIFICATION_SEND_CLEANUP_INTERVAL_MS = 60 * 60 * 1000;
export const EMAIL_VERIFICATION_SEND_MAX_ROWS = 100_000;
export const EMAIL_VERIFICATION_SEND_RETENTION_MS = 365 * 24 * 60 * 60 * 1000;
export const EMAIL_VERIFICATION_UNKNOWN_RESULT_RETRY_SECONDS = 120;
export const EMAIL_VERIFICATION_COOLDOWN_SEND_STATUSES = [
	EMAIL_VERIFICATION_SEND_STATUS_MAP.succeeded,
	EMAIL_VERIFICATION_SEND_STATUS_MAP.temporaryError,
	EMAIL_VERIFICATION_SEND_STATUS_MAP.unknownError,
] as const satisfies ReadonlyArray<TEmailVerificationSendStatus>;
export const EMAIL_VERIFICATION_COOLDOWN_SEND_STATUS_SET =
	new Set<TEmailVerificationSendStatus>(
		EMAIL_VERIFICATION_COOLDOWN_SEND_STATUSES
	);
export const EMAIL_VERIFICATION_WAITING_SEND_STATUSES = [
	EMAIL_VERIFICATION_SEND_STATUS_MAP.pending,
	...EMAIL_VERIFICATION_COOLDOWN_SEND_STATUSES,
] as const satisfies ReadonlyArray<TEmailVerificationSendStatus>;
export const EMAIL_VERIFICATION_WAITING_SEND_STATUS_SET =
	new Set<TEmailVerificationSendStatus>(
		EMAIL_VERIFICATION_WAITING_SEND_STATUSES
	);

export const EMAIL_VERIFICATION_MAIL_PROVIDER_MAP = {
	aliyun: 'aliyun',
} as const;

export type TEmailVerificationMailProvider =
	(typeof EMAIL_VERIFICATION_MAIL_PROVIDER_MAP)[keyof typeof EMAIL_VERIFICATION_MAIL_PROVIDER_MAP];

export const EMAIL_VERIFICATION_ERROR_CODE_MAP = {
	accountDisabled: 'account-disabled',
	cooldown: 'email-verification-cooldown',
	domainBlocked: 'email-verification-domain-blocked',
	emailAlreadyVerified: 'email-verification-email-already-verified',
	emailConflict: 'email-verification-email-conflict',
	emailInvalid: 'email-verification-invalid-email',
	emailUnavailable: 'email-verification-email-unavailable',
	invalidToken: 'email-verification-invalid-token',
	mailNotConfigured: 'email-verification-mail-not-configured',
	missingPending: 'email-verification-missing-pending',
	policyQuotaExceeded: 'email-verification-policy-quota-exceeded',
	policyRateLimited: 'email-verification-policy-rate-limited',
	policyRejected: 'email-verification-policy-rejected',
	quotaExceeded: 'email-verification-quota-exceeded',
	reauthRequired: 'email-verification-reauth-required',
	recipientError: 'email-verification-recipient-error',
	sendConfigurationError: 'email-verification-send-configuration-error',
	sendInProgress: 'email-verification-send-in-progress',
	sendTemporaryError: 'email-verification-send-temporary-error',
	sendUnknownError: 'email-verification-send-unknown-error',
	targetCooldown: 'email-verification-target-cooldown',
	tokenUsed: 'email-verification-token-used',
} as const;

export type TEmailVerificationErrorCode =
	(typeof EMAIL_VERIFICATION_ERROR_CODE_MAP)[keyof typeof EMAIL_VERIFICATION_ERROR_CODE_MAP];

export type TDnsCheckResult =
	| { status: 'ok' }
	| { errorCode?: string; status: 'temporary' }
	| { errorCode?: string; status: 'unavailable' };

export interface IDnsResolver {
	resolve4(hostname: string): Promise<string[]>;
	resolve6(hostname: string): Promise<string[]>;
	resolveMx(
		hostname: string
	): Promise<Array<{ exchange: string; priority: number }>>;
}

export interface IMailDeliveryInput {
	fromName: string;
	htmlBody: string;
	locale: TLocale;
	subject: string;
	toAddress: string;
}

export type TMailDeliveryResult =
	| {
			providerEventId: string | null;
			requestId: string | null;
			status: 'succeeded';
	  }
	| {
			category: TEmailVerificationSendErrorCategory;
			errorCode: string | null;
			requestId: string | null;
			retryAfterSeconds: number | null;
			status: 'failed';
	  };

export type TMailDeliveryConfigurationResult =
	{ status: 'ready' } | { errorCode: string; status: 'error' };

export interface IMailDeliveryAdapter {
	checkConfiguration(): Promise<TMailDeliveryConfigurationResult>;
	provider: TEmailVerificationMailProvider | 'unsupported';
	send(input: IMailDeliveryInput): Promise<TMailDeliveryResult>;
}

export interface IEmailVerificationClock {
	now(): number;
}

export interface IEmailVerificationDependencies {
	clock: IEmailVerificationClock;
	dnsResolver: IDnsResolver;
	mailAdapter: IMailDeliveryAdapter;
}
