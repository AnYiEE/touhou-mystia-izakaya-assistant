import { type NextRequest } from 'next/server';

import { USER_STATUS_MAP } from '@/domain/account/contracts';
import {
	getEmailIdentity,
	normalizeEmail,
} from '@/domain/account/emailAddress';

import { checkEmailDomain } from '@/features/account/emailVerification/server/dns';
import {
	findUserByVerifiedEmailNormalizedInTransaction,
	lockUserForUpdateInTransaction,
} from '@/features/account/emailVerification/server/repository';
import { getEmailVerificationDependencies } from '@/features/account/emailVerification/server/runtime';
import { enqueueOidcLogoutForUserInTransaction } from '@/features/account/oauth/server/logout';
import { revokeOAuthTokensForUserInTransaction } from '@/features/account/oauth/server/tokens';
import {
	PASSWORD_RESET_REQUEST_COOLDOWN_MS,
	PASSWORD_RESET_TOKEN_MAX_AGE_MS,
	PASSWORD_RESET_TOKEN_MAX_LENGTH,
	type TPasswordResetConfirmResult,
	type TPasswordResetLinkState,
} from '@/features/account/passwordReset/contracts';
import { createLocalizedPasswordResetMail } from '@/features/account/passwordReset/server/mailCopy';
import {
	createPasswordResetToken,
	hashPasswordResetToken,
} from '@/features/account/passwordReset/server/token';
import {
	ACCOUNT_AUDIT_ACTION_MAP,
	createAccountUserAuditLogInput,
	writeAccountAuditLogBestEffort,
	writeAccountAuditLogInTransaction,
} from '@/features/account/server/audit/service';
import {
	checkPasswordPolicy,
	hashPassword,
	verifyPassword,
} from '@/features/account/server/auth/password';
import { getAccountDatabase } from '@/features/account/server/persistence/database';
import { getCredentialByUserId } from '@/features/account/server/persistence/repositories/credentials';
import { findUserByUsernameNormalized } from '@/features/account/server/persistence/repositories/users';
import {
	maskEmailAddress,
	maskEmailLikeIdentifier,
} from '@/features/account/server/presentation/emailPrivacy';
import { normalizeUsername } from '@/features/account/server/presentation/user';

import type { TUser } from '@/infrastructure/database/schema';
import { TABLE_NAME_MAP } from '@/infrastructure/database/tableNames';
import { createMainSiteUrl } from '@/infrastructure/http/siteUrl';
import { getLogSafeErrorCode } from '@/infrastructure/logging/errorCode';

import { type TLocale } from '@/shared/i18n/locale';

const USER_TABLE_NAME = TABLE_NAME_MAP.user;

interface IResetUserFields {
	password_reset_email_normalized: string | null;
	password_reset_expires_at: number | null;
	password_reset_requested_at: number | null;
	password_reset_token_hash: string | null;
}

function getResetUserFields(user: TUser): IResetUserFields {
	return {
		password_reset_email_normalized: user.password_reset_email_normalized,
		password_reset_expires_at: user.password_reset_expires_at,
		password_reset_requested_at: user.password_reset_requested_at,
		password_reset_token_hash: user.password_reset_token_hash,
	};
}

function createPasswordResetUrl(token: string) {
	const url = createMainSiteUrl('/account/password-reset/confirm');
	url.searchParams.set('token', token);
	return url.toString();
}

async function findPasswordResetUser(identifier: string) {
	const username = identifier.trim();
	if (username === '') {
		return null;
	}

	const usernameUser = await findUserByUsernameNormalized(
		normalizeUsername(username)
	);
	if (usernameUser !== null) {
		return usernameUser;
	}

	const email = normalizeEmail(username);
	return email === null
		? null
		: await findUserByVerifiedEmailNormalizedInTransaction(
				await getAccountDatabase(),
				email.normalized
			);
}

async function writePasswordResetAudit({
	action,
	email,
	errorCode,
	provider,
	providerEventId,
	request,
	requestId,
	userId,
}: {
	action:
		| typeof ACCOUNT_AUDIT_ACTION_MAP.passwordResetFailed
		| typeof ACCOUNT_AUDIT_ACTION_MAP.passwordResetSendFailed
		| typeof ACCOUNT_AUDIT_ACTION_MAP.passwordResetSent
		| typeof ACCOUNT_AUDIT_ACTION_MAP.passwordResetSucceeded;
	errorCode?: string | null;
	email?: string;
	provider?: string;
	providerEventId?: string | null;
	request?: NextRequest;
	requestId?: string | null;
	userId: string;
}) {
	if (request === undefined) {
		return;
	}
	await writeAccountAuditLogBestEffort(
		createAccountUserAuditLogInput({
			action,
			metadata: {
				...(errorCode === undefined ? {} : { error_code: errorCode }),
				...(email === undefined ? {} : { email }),
				...(provider === undefined ? {} : { provider }),
				...(providerEventId === undefined
					? {}
					: { provider_event_id: providerEventId }),
				...(requestId === undefined ? {} : { request_id: requestId }),
			},
			request,
			userId,
		})
	);
}

function isPasswordResetDefinitiveFailure(category: string) {
	return category !== 'temporary' && category !== 'unknown';
}

async function restorePasswordResetFields({
	expectedTokenHash,
	previous,
	userId,
}: {
	expectedTokenHash: string;
	previous: IResetUserFields;
	userId: string;
}) {
	const db = await getAccountDatabase();
	await db
		.updateTable(USER_TABLE_NAME)
		.set(previous)
		.where('id', '=', userId)
		.where('password_reset_token_hash', '=', expectedTokenHash)
		.execute();
}

export async function requestPasswordReset({
	identifier,
	locale,
	request,
}: {
	identifier: string;
	locale: TLocale;
	request?: NextRequest;
}): Promise<{ status: 'ok' }> {
	const user = await findPasswordResetUser(identifier);
	if (user === null) {
		return { status: 'ok' };
	}
	const credential = await getCredentialByUserId(user.id);
	const email = user.email === null ? null : normalizeEmail(user.email);
	if (
		credential === null ||
		user.status !== USER_STATUS_MAP.active ||
		credential.password_set !== 1 ||
		user.email_verified_at === null ||
		email === null
	) {
		return { status: 'ok' };
	}

	const dependencies = getEmailVerificationDependencies();
	const now = dependencies.clock.now();
	if (
		user.password_reset_requested_at !== null &&
		now - user.password_reset_requested_at <
			PASSWORD_RESET_REQUEST_COOLDOWN_MS
	) {
		return { status: 'ok' };
	}

	const dnsResult = await checkEmailDomain({
		domain: email.domain,
		now,
		resolver: dependencies.dnsResolver,
	});
	if (dnsResult.status === 'unavailable') {
		return { status: 'ok' };
	}

	const token = createPasswordResetToken();
	const tokenHash = hashPasswordResetToken(token);
	const db = await getAccountDatabase();
	const transactionResult = await db.transaction().execute(async (trx) => {
		const currentUser = await lockUserForUpdateInTransaction(trx, user.id);
		if (
			currentUser?.status !== USER_STATUS_MAP.active ||
			currentUser.email === null ||
			currentUser.email_normalized === null ||
			getEmailIdentity(currentUser.email_normalized) !==
				email.normalized ||
			currentUser.email_verified_at === null ||
			(currentUser.password_reset_requested_at !== null &&
				now - currentUser.password_reset_requested_at <
					PASSWORD_RESET_REQUEST_COOLDOWN_MS)
		) {
			return null;
		}
		const currentCredential = await trx
			.selectFrom('user_credentials')
			.select('password_set')
			.where('user_id', '=', user.id)
			.executeTakeFirst();
		if (currentCredential?.password_set !== 1) {
			return null;
		}
		const previous = getResetUserFields(currentUser);
		await trx
			.updateTable(USER_TABLE_NAME)
			.set({
				password_reset_email_normalized: currentUser.email_normalized,
				password_reset_expires_at:
					now + PASSWORD_RESET_TOKEN_MAX_AGE_MS,
				password_reset_requested_at: now,
				password_reset_token_hash: tokenHash,
				updated_at: now,
			})
			.where('id', '=', user.id)
			.executeTakeFirstOrThrow();
		return { previous, username: currentUser.username };
	});
	if (transactionResult === null) {
		return { status: 'ok' };
	}

	const mail = createLocalizedPasswordResetMail({
		email: email.value,
		locale,
		resetUrl: createPasswordResetUrl(token),
		username: transactionResult.username,
	});
	let deliveryResult;
	try {
		deliveryResult = await dependencies.mailAdapter.send({
			fromName: mail.fromName,
			htmlBody: mail.htmlBody,
			locale,
			subject: mail.subject,
			toAddress: email.value,
		});
	} catch (error) {
		console.warn('Password reset mail adapter failed unexpectedly.', {
			errorCode: getLogSafeErrorCode(error),
		});
		deliveryResult = {
			category: 'unknown' as const,
			errorCode: 'adapter-exception',
			requestId: null,
			retryAfterSeconds: null,
			status: 'failed' as const,
		};
	}
	if (deliveryResult.status === 'succeeded') {
		await writePasswordResetAudit({
			action: ACCOUNT_AUDIT_ACTION_MAP.passwordResetSent,
			email: email.value,
			provider: dependencies.mailAdapter.provider,
			providerEventId: deliveryResult.providerEventId,
			...(request === undefined ? {} : { request }),
			requestId: deliveryResult.requestId,
			userId: user.id,
		});
		return { status: 'ok' };
	}

	await writePasswordResetAudit({
		action: ACCOUNT_AUDIT_ACTION_MAP.passwordResetSendFailed,
		email: email.value,
		errorCode: deliveryResult.errorCode,
		provider: dependencies.mailAdapter.provider,
		...(request === undefined ? {} : { request }),
		requestId: deliveryResult.requestId,
		userId: user.id,
	});
	if (isPasswordResetDefinitiveFailure(deliveryResult.category)) {
		await restorePasswordResetFields({
			expectedTokenHash: tokenHash,
			previous: transactionResult.previous,
			userId: user.id,
		});
	}
	return { status: 'ok' };
}

async function inspectPasswordResetTokenByHash(
	tokenHash: string,
	now: number
): Promise<
	| {
			state: Extract<TPasswordResetLinkState, { kind: 'confirm' }>;
			user: TUser;
	  }
	| {
			state: Exclude<TPasswordResetLinkState, { kind: 'confirm' }>;
			user: null;
	  }
> {
	const db = await getAccountDatabase();
	const user = await db
		.selectFrom(USER_TABLE_NAME)
		.selectAll()
		.where('password_reset_token_hash', '=', tokenHash)
		.executeTakeFirst();
	if (user === undefined) {
		return { state: { kind: 'invalid' }, user: null };
	}
	if (user.status === USER_STATUS_MAP.deleted) {
		return { state: { kind: 'invalid' }, user: null };
	}
	if (user.status !== USER_STATUS_MAP.active) {
		return { state: { kind: 'account-disabled' }, user: null };
	}
	if (
		user.password_reset_expires_at === null ||
		user.password_reset_expires_at <= now
	) {
		return { state: { kind: 'expired' }, user: null };
	}
	if (
		user.email === null ||
		user.email_normalized === null ||
		user.email_verified_at === null ||
		user.password_reset_email_normalized === null ||
		user.email_normalized !== user.password_reset_email_normalized
	) {
		return { state: { kind: 'invalid' }, user: null };
	}
	const credential = await getCredentialByUserId(user.id);
	if (credential?.password_set !== 1) {
		return { state: { kind: 'password-not-set' }, user: null };
	}
	return {
		state: {
			email: maskEmailAddress(user.email),
			kind: 'confirm',
			username: maskEmailLikeIdentifier(user.username),
		},
		user,
	};
}

export async function inspectPasswordResetToken(
	token: string
): Promise<TPasswordResetLinkState> {
	if (token.length === 0 || token.length > PASSWORD_RESET_TOKEN_MAX_LENGTH) {
		return { kind: 'invalid' };
	}
	const now = getEmailVerificationDependencies().clock.now();
	const inspected = await inspectPasswordResetTokenByHash(
		hashPasswordResetToken(token),
		now
	);
	return inspected.state;
}

export async function confirmPasswordReset({
	newPassword,
	request,
	token,
}: {
	newPassword: string;
	request?: NextRequest;
	token: string;
}): Promise<TPasswordResetConfirmResult> {
	if (
		token.length === 0 ||
		token.length > PASSWORD_RESET_TOKEN_MAX_LENGTH ||
		!checkPasswordPolicy(newPassword)
	) {
		return {
			status:
				token.length === 0 ||
				token.length > PASSWORD_RESET_TOKEN_MAX_LENGTH
					? 'invalid'
					: 'invalid-password',
		};
	}
	const dependencies = getEmailVerificationDependencies();
	const now = dependencies.clock.now();
	const tokenHash = hashPasswordResetToken(token);
	const inspected = await inspectPasswordResetTokenByHash(tokenHash, now);
	if (inspected.user === null) {
		return {
			status:
				inspected.state.kind === 'temporary'
					? 'invalid'
					: inspected.state.kind,
		};
	}
	const { user } = inspected;
	const initialCredential = await getCredentialByUserId(user.id);
	if (initialCredential?.password_set !== 1) {
		return { status: 'password-not-set' };
	}
	if (await verifyPassword(initialCredential.password_hash, newPassword)) {
		return { status: 'same-password' };
	}
	const passwordHash = await hashPassword(newPassword);
	const db = await getAccountDatabase();
	let result: TPasswordResetConfirmResult['status'];
	try {
		result = await db.transaction().execute(async (trx) => {
			const currentUser = await lockUserForUpdateInTransaction(
				trx,
				user.id
			);
			if (currentUser === null) {
				return 'invalid' as const;
			}
			if (currentUser.status !== USER_STATUS_MAP.active) {
				return currentUser.status === USER_STATUS_MAP.deleted
					? 'invalid'
					: 'account-disabled';
			}
			if (
				currentUser.password_reset_token_hash !== tokenHash ||
				currentUser.password_reset_email_normalized === null ||
				currentUser.email_normalized === null ||
				currentUser.email_verified_at === null ||
				currentUser.password_reset_email_normalized !==
					currentUser.email_normalized
			) {
				return 'invalid' as const;
			}
			if (
				currentUser.password_reset_expires_at === null ||
				currentUser.password_reset_expires_at <= now
			) {
				return 'expired' as const;
			}
			const credential = await trx
				.selectFrom('user_credentials')
				.selectAll()
				.where('user_id', '=', user.id)
				.executeTakeFirst();
			if (credential?.password_set !== 1) {
				return 'password-not-set' as const;
			}
			if (credential.password_hash !== initialCredential.password_hash) {
				return 'invalid' as const;
			}
			const credentialUpdate = await trx
				.updateTable('user_credentials')
				.set({
					failed_attempts: 0,
					locked_until: null,
					password_hash: passwordHash,
					password_must_change: 0,
					password_set: 1,
					updated_at: now,
				})
				.where('user_id', '=', user.id)
				.where('password_hash', '=', initialCredential.password_hash)
				.executeTakeFirst();
			if (credentialUpdate.numUpdatedRows !== 1n) {
				return 'invalid' as const;
			}
			const tokenUpdate = await trx
				.updateTable(USER_TABLE_NAME)
				.set({
					password_reset_email_normalized: null,
					password_reset_expires_at: null,
					password_reset_requested_at: null,
					password_reset_token_hash: null,
					updated_at: now,
				})
				.where('id', '=', user.id)
				.where('password_reset_token_hash', '=', tokenHash)
				.executeTakeFirst();
			if (tokenUpdate.numUpdatedRows !== 1n) {
				throw new Error('password-reset-token-changed');
			}
			await revokeOAuthTokensForUserInTransaction(trx, user.id, now);
			await enqueueOidcLogoutForUserInTransaction(
				trx,
				user.id,
				'password-reset',
				now
			);
			await trx
				.deleteFrom('sessions')
				.where('user_id', '=', user.id)
				.execute();
			if (request !== undefined) {
				await writeAccountAuditLogInTransaction(
					trx,
					createAccountUserAuditLogInput({
						action: ACCOUNT_AUDIT_ACTION_MAP.passwordResetSucceeded,
						metadata: {},
						request,
						userId: user.id,
					}),
					now
				);
			}
			return 'ok' as const;
		});
	} catch (error) {
		if (
			Error.isError(error) &&
			error.message === 'password-reset-token-changed'
		) {
			result = 'invalid' as const;
		} else {
			throw error;
		}
	}
	if (result === 'ok') {
		return { status: 'ok' };
	}
	await writePasswordResetAudit({
		action: ACCOUNT_AUDIT_ACTION_MAP.passwordResetFailed,
		errorCode: result,
		...(request === undefined ? {} : { request }),
		userId: user.id,
	});
	return { status: result };
}
