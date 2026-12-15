import { type NextRequest } from 'next/server';

import {
	EMAIL_VERIFICATION_ERROR_CODE_MAP,
	type TEmailVerificationErrorCode,
} from '@/features/account/emailVerification/contracts';
import { verifyEmailVerificationReauthCookie } from '@/features/account/emailVerification/server/reauth';
import { type IEmailVerificationServiceFailure } from '@/features/account/emailVerification/server/service';
import { verifyPassword } from '@/features/account/server/auth/password';
import { type IAuthenticatedAccount } from '@/features/account/server/auth/requestAuthentication';
import {
	getCredentialLockState,
	recordFailedCredentialAttempt,
	resetFailedAttemptsForCredential,
} from '@/features/account/server/persistence/repositories/credentials';

import { createRetryAfterHeaders } from '@/infrastructure/http/headers';
import { createNoStoreErrorResponse } from '@/infrastructure/http/server/responses';

function getFailureHttpStatus(code: TEmailVerificationErrorCode) {
	switch (code) {
		case EMAIL_VERIFICATION_ERROR_CODE_MAP.cooldown:
		case EMAIL_VERIFICATION_ERROR_CODE_MAP.policyRateLimited:
		case EMAIL_VERIFICATION_ERROR_CODE_MAP.quotaExceeded:
		case EMAIL_VERIFICATION_ERROR_CODE_MAP.targetCooldown:
			return 429;
		case EMAIL_VERIFICATION_ERROR_CODE_MAP.accountDisabled:
		case EMAIL_VERIFICATION_ERROR_CODE_MAP.reauthRequired:
			return 403;
		case EMAIL_VERIFICATION_ERROR_CODE_MAP.emailAlreadyVerified:
		case EMAIL_VERIFICATION_ERROR_CODE_MAP.emailConflict:
		case EMAIL_VERIFICATION_ERROR_CODE_MAP.mailNotConfigured:
		case EMAIL_VERIFICATION_ERROR_CODE_MAP.missingPending:
		case EMAIL_VERIFICATION_ERROR_CODE_MAP.invalidToken:
		case EMAIL_VERIFICATION_ERROR_CODE_MAP.sendInProgress:
		case EMAIL_VERIFICATION_ERROR_CODE_MAP.tokenUsed:
			return 409;
		case EMAIL_VERIFICATION_ERROR_CODE_MAP.domainBlocked:
		case EMAIL_VERIFICATION_ERROR_CODE_MAP.emailInvalid:
		case EMAIL_VERIFICATION_ERROR_CODE_MAP.emailUnavailable:
		case EMAIL_VERIFICATION_ERROR_CODE_MAP.policyQuotaExceeded:
		case EMAIL_VERIFICATION_ERROR_CODE_MAP.policyRejected:
		case EMAIL_VERIFICATION_ERROR_CODE_MAP.recipientError:
			return 422;
		case EMAIL_VERIFICATION_ERROR_CODE_MAP.sendTemporaryError:
		case EMAIL_VERIFICATION_ERROR_CODE_MAP.sendUnknownError:
		case EMAIL_VERIFICATION_ERROR_CODE_MAP.sendConfigurationError:
			return 503;
	}
}

export function createEmailVerificationErrorResponse(
	failure: IEmailVerificationServiceFailure
) {
	const retryAfterSeconds = failure.retryAfterSeconds ?? null;

	return createNoStoreErrorResponse(
		failure.code,
		getFailureHttpStatus(failure.code),
		{
			...(failure.state === undefined
				? {}
				: { email_verification: failure.state }),
			...(retryAfterSeconds === null
				? {}
				: { retry_after: retryAfterSeconds }),
		},
		{
			...(retryAfterSeconds === null
				? {}
				: { headers: createRetryAfterHeaders(retryAfterSeconds) }),
		}
	);
}

export type TEmailVerificationReauthenticationCheck =
	'authenticated' | 'invalid-password' | 'required';

export async function checkEmailVerificationReauthentication({
	account,
	currentPassword,
	now = Date.now(),
	request,
}: {
	account: IAuthenticatedAccount;
	currentPassword?: string;
	now?: number;
	request: NextRequest;
}): Promise<TEmailVerificationReauthenticationCheck> {
	if (
		verifyEmailVerificationReauthCookie({
			now,
			request,
			sessionId: account.session.id,
			userId: account.user.id,
		})
	) {
		return 'authenticated';
	}

	if (
		currentPassword === undefined ||
		currentPassword === '' ||
		account.credential.password_set !== 1
	) {
		return 'required';
	}
	if (getCredentialLockState(account.credential, now).status === 'locked') {
		return 'required';
	}

	if (
		!(await verifyPassword(
			account.credential.password_hash,
			currentPassword
		))
	) {
		await recordFailedCredentialAttempt({
			expectedPasswordHash: account.credential.password_hash,
			now,
			session: {
				id: account.session.id,
				token_hash: account.sessionTokenHash,
			},
			userId: account.user.id,
		});
		return 'invalid-password';
	}

	const resetResult = await resetFailedAttemptsForCredential({
		now,
		passwordHash: account.credential.password_hash,
		userId: account.user.id,
	});

	return resetResult.status === 'ok' ? 'authenticated' : 'invalid-password';
}
