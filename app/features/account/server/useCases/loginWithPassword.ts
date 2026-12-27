import { type NextRequest } from 'next/server';

import { USER_STATUS_MAP } from '@/domain/account/contracts';
import { getEmailIdentity } from '@/domain/account/emailAddress';

import { checkAdminUserIdAuthorized } from '@/features/account/admin/server/auth';
import {
	ACCOUNT_AUDIT_ACTION_MAP,
	createAccountAuditValueDigest,
	createAccountSystemAuditLogInput,
	createAccountUserAuditLogInput,
	writeAccountAuditLogBestEffort,
	writeAccountAuditLogInTransaction,
} from '@/features/account/server/audit/service';
import {
	consumePasswordVerificationCost,
	verifyPassword,
} from '@/features/account/server/auth/password';
import { createAccountSessionForActiveUser } from '@/features/account/server/auth/sessionLifecycle';
import {
	getCredentialByUserId,
	resetFailedAttemptsForCredential,
} from '@/features/account/server/persistence/repositories/credentials';
import {
	findUserByUsernameNormalized,
	findUserByVerifiedEmailNormalized,
} from '@/features/account/server/persistence/repositories/users';

import type { TUser } from '@/infrastructure/database/schema';

type TLoginWithPasswordErrorMessage =
	| 'credential-state-stale'
	| 'invalid-credentials'
	| 'passkey-required'
	| 'user-deleted'
	| 'user-disabled';

interface ILoginWithPasswordFailure {
	message: TLoginWithPasswordErrorMessage;
	rateLimitKey: string;
	status: 'error';
}

export type TLoginWithPasswordResult =
	| ILoginWithPasswordFailure
	| {
			passwordMustChange: boolean;
			session: Extract<
				Awaited<ReturnType<typeof createAccountSessionForActiveUser>>,
				{ status: 'ok' }
			>;
			status: 'ok';
			user: TUser;
	  };

function createLoginFailureMetadata(
	reason: string,
	identifier: string,
	identifierNormalized: string,
	identifierType: 'email' | 'username' | 'username-or-email'
) {
	const shouldRedactIdentifier =
		identifierType !== 'username' || identifier.includes('@');

	return {
		...(shouldRedactIdentifier
			? {
					identifier_digest:
						createAccountAuditValueDigest(identifierNormalized),
				}
			: { identifier }),
		identifier_type: identifierType,
		reason,
	};
}

async function writeLoginFailure({
	identifierType,
	metadata,
	reason,
	request,
	targetId,
	username,
	usernameNormalized,
}: {
	metadata?: Record<string, unknown>;
	identifierType: 'email' | 'username' | 'username-or-email';
	reason: string;
	request: NextRequest;
	targetId: string | null;
	username: string;
	usernameNormalized: string;
}) {
	await writeAccountAuditLogBestEffort(
		createAccountSystemAuditLogInput({
			action: ACCOUNT_AUDIT_ACTION_MAP.loginFailed,
			metadata: {
				...createLoginFailureMetadata(
					reason,
					username,
					usernameNormalized,
					identifierType
				),
				...metadata,
			},
			request,
			targetId,
		})
	);
}

export async function loginWithPassword({
	password,
	request,
	username,
	usernameNormalized,
}: {
	password: string;
	request: NextRequest;
	username: string;
	usernameNormalized: string;
}): Promise<TLoginWithPasswordResult> {
	const usernameUser = await findUserByUsernameNormalized(usernameNormalized);
	const emailIdentity =
		getEmailIdentity(usernameNormalized) ?? usernameNormalized;
	const emailUser =
		usernameUser === null
			? await findUserByVerifiedEmailNormalized(emailIdentity)
			: null;
	const user = usernameUser ?? emailUser;
	const rateLimitKey =
		user === null ? `identifier:${emailIdentity}` : `user:${user.id}`;
	const failure = (
		message: TLoginWithPasswordErrorMessage
	): ILoginWithPasswordFailure => ({
		message,
		rateLimitKey,
		status: 'error',
	});

	let identifierType: 'email' | 'username' | 'username-or-email';
	if (usernameUser !== null) {
		identifierType = 'username';
	} else if (emailUser !== null) {
		identifierType = 'email';
	} else if (username.includes('@')) {
		identifierType = 'username-or-email';
	} else {
		identifierType = 'username';
	}

	if (user === null) {
		await consumePasswordVerificationCost(password);
		await writeLoginFailure({
			identifierType,
			reason: 'user-not-found',
			request,
			targetId: null,
			username,
			usernameNormalized,
		});
		return failure('invalid-credentials');
	}
	if (user.status === USER_STATUS_MAP.deleted) {
		await consumePasswordVerificationCost(password);
		await writeLoginFailure({
			identifierType,
			reason: 'user-deleted',
			request,
			targetId: user.id,
			username,
			usernameNormalized,
		});
		return failure('user-deleted');
	}
	if (user.status === USER_STATUS_MAP.disabled) {
		await consumePasswordVerificationCost(password);
		await writeLoginFailure({
			identifierType,
			reason: 'user-disabled',
			request,
			targetId: user.id,
			username,
			usernameNormalized,
		});
		return failure('user-disabled');
	}

	const credential = await getCredentialByUserId(user.id);
	if (credential === null) {
		await consumePasswordVerificationCost(password);
		console.warn('Account credential is missing during login.');
		await writeLoginFailure({
			identifierType,
			reason: 'credential-missing',
			request,
			targetId: user.id,
			username,
			usernameNormalized,
		});
		return failure('invalid-credentials');
	}
	if (credential.password_set !== 1) {
		await consumePasswordVerificationCost(password);
		await writeLoginFailure({
			identifierType,
			reason: 'password-not-set',
			request,
			targetId: user.id,
			username,
			usernameNormalized,
		});
		return failure('invalid-credentials');
	}

	const now = Date.now();
	if (!(await verifyPassword(credential.password_hash, password))) {
		await writeLoginFailure({
			identifierType,
			reason: 'password-invalid',
			request,
			targetId: user.id,
			username,
			usernameNormalized,
		});
		return failure('invalid-credentials');
	}

	const resetState = await resetFailedAttemptsForCredential({
		now,
		passwordHash: credential.password_hash,
		userId: user.id,
	});
	if (resetState.status === 'stale') {
		await writeLoginFailure({
			identifierType,
			reason: 'credential-state-stale-after-verify',
			request,
			targetId: user.id,
			username,
			usernameNormalized,
		});
		return failure('credential-state-stale');
	}

	const currentUser = { ...user, last_login_at: now, updated_at: now };
	const session = await createAccountSessionForActiveUser(
		user.id,
		request,
		{ last_login_at: now, updated_at: now },
		credential.password_hash,
		(trx, auditNow) =>
			writeAccountAuditLogInTransaction(
				trx,
				createAccountUserAuditLogInput({
					action: ACCOUNT_AUDIT_ACTION_MAP.loginSucceeded,
					metadata: {
						method: 'password',
						must_change_on_next_login:
							credential.password_must_change === 1,
						nickname: user.nickname,
						username: user.username,
					},
					request,
					userId: user.id,
				}),
				auditNow
			),
		undefined,
		checkAdminUserIdAuthorized(user.id)
	);
	if (session.status === 'credential-stale') {
		await writeLoginFailure({
			identifierType,
			reason: 'credential-state-stale-before-session',
			request,
			targetId: user.id,
			username,
			usernameNormalized,
		});
		return failure('credential-state-stale');
	}
	if (session.status === 'passkey-required') {
		await writeLoginFailure({
			identifierType,
			reason: 'passkey-required',
			request,
			targetId: user.id,
			username,
			usernameNormalized,
		});
		return failure('passkey-required');
	}
	if (session.status === 'user-unavailable') {
		await writeLoginFailure({
			identifierType,
			reason: 'session-create-failed',
			request,
			targetId: user.id,
			username,
			usernameNormalized,
		});
		return failure('invalid-credentials');
	}

	return {
		passwordMustChange: credential.password_must_change === 1,
		session,
		status: 'ok',
		user: currentUser,
	};
}
