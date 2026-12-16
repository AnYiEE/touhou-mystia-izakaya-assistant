import { sql } from 'kysely';
import { type NextRequest } from 'next/server';

import {
	EMAIL_VERIFICATION_TOKEN_INVALIDATION_REASON_MAP,
	EMAIL_VERIFICATION_TOKEN_STATE_MAP,
	type TEmailVerificationSendPurpose,
	type TEmailVerificationSendSource,
	type TEmailVerificationSendStatus,
	USER_STATUS_MAP,
} from '@/domain/account/contracts';
import {
	getEmailIdentity,
	normalizeEmail,
} from '@/domain/account/emailAddress';
import {
	CLEARED_PENDING_EMAIL,
	CLEARED_VERIFIED_EMAIL,
} from '@/domain/account/emailReset';

import type {
	IAccountEmailVerificationState,
	TEmailVerificationLinkState,
	TEmailVerificationSendErrorCategory,
} from '@/features/account/contracts';
import {
	EMAIL_VERIFICATION_COOLDOWN_MS,
	EMAIL_VERIFICATION_DEFAULT_RETRY_SECONDS,
	EMAIL_VERIFICATION_ERROR_CODE_MAP,
	EMAIL_VERIFICATION_ROLLING_LIMIT,
	EMAIL_VERIFICATION_ROLLING_WINDOW_MS,
	EMAIL_VERIFICATION_SEND_CLEANUP_INTERVAL_MS,
	EMAIL_VERIFICATION_SEND_MAX_ROWS,
	EMAIL_VERIFICATION_SEND_RETENTION_MS,
	EMAIL_VERIFICATION_TARGET_COOLDOWN_MS,
	EMAIL_VERIFICATION_UNKNOWN_RESULT_RETRY_SECONDS,
	type IMailDeliveryAdapter,
	type TEmailVerificationErrorCode,
} from '@/features/account/emailVerification/contracts';
import { checkEmailVerificationSendIdentityRequirement } from '@/features/account/emailVerification/sendPolicy';
import { checkEmailDomain } from '@/features/account/emailVerification/server/dns';
import {
	getEmailDomainPolicy,
	isEmailDomainBlocked,
} from '@/features/account/emailVerification/server/domainBlocklist';
import {
	createEmailVerificationToken,
	hashEmailVerificationToken,
} from '@/features/account/emailVerification/server/emailAddress';
import { createLocalizedEmailVerificationMail } from '@/features/account/emailVerification/server/mailCopy';
import { createAccountEmailVerificationState } from '@/features/account/emailVerification/server/presentation';
import {
	cleanupEmailVerificationSends,
	findUserByEmailTokenHashInTransaction,
	findUserByVerifiedEmailNormalizedInTransaction,
	getEmailVerificationPolicyInTransaction,
	getEmailVerificationSendRateSnapshotInTransaction,
	getLatestEmailVerificationSendForTargetInTransaction,
	getLatestUserEmailVerificationSendForUserInTransaction,
	lockUserForUpdateInTransaction,
	recoverStaleEmailVerificationSends,
} from '@/features/account/emailVerification/server/repository';
import { getEmailVerificationDependencies } from '@/features/account/emailVerification/server/runtime';
import {
	ACCOUNT_AUDIT_ACTION_MAP,
	createAccountAdminAuditLogInput,
	createAccountSystemAuditLogInput,
	createAccountUserAuditLogInput,
	writeAccountAuditLogBestEffort,
	writeAccountAuditLogInTransaction,
} from '@/features/account/server/audit/service';
import { getAccountDatabase } from '@/features/account/server/persistence/database';
import {
	maskEmailAddress,
	maskEmailLikeIdentifier,
} from '@/features/account/server/presentation/emailPrivacy';

import type { TUser } from '@/infrastructure/database/schema';
import { sqliteEmailIdentity } from '@/infrastructure/database/sqlite/emailIdentity';
import { TABLE_NAME_MAP } from '@/infrastructure/database/tableNames';
import { createMainSiteUrl } from '@/infrastructure/http/siteUrl';
import { getLogSafeErrorCode } from '@/infrastructure/logging/errorCode';

import { type TLocale } from '@/shared/i18n/locale';

const USER_TABLE_NAME = TABLE_NAME_MAP.user;
const SEND_TABLE_NAME = TABLE_NAME_MAP.emailVerificationSend;

let lastEmailVerificationSendCleanupAt = 0;

async function cleanupEmailVerificationSendsBestEffort(now = Date.now()) {
	if (
		now - lastEmailVerificationSendCleanupAt <
		EMAIL_VERIFICATION_SEND_CLEANUP_INTERVAL_MS
	) {
		return;
	}

	lastEmailVerificationSendCleanupAt = now;
	try {
		await cleanupEmailVerificationSends({
			before: now - EMAIL_VERIFICATION_SEND_RETENTION_MS,
			maxRows: EMAIL_VERIFICATION_SEND_MAX_ROWS,
		});
	} catch (error) {
		console.warn('Failed to clean up email verification sends.', {
			errorCode: getLogSafeErrorCode(error),
		});
	}
}

export interface IEmailVerificationServiceFailure {
	code: TEmailVerificationErrorCode;
	retryAfterSeconds?: number;
	state?: IAccountEmailVerificationState;
	status: 'error';
}

export interface IEmailVerificationServiceSuccess {
	state: IAccountEmailVerificationState;
	status: 'ok';
}

export type TEmailVerificationServiceResult =
	IEmailVerificationServiceFailure | IEmailVerificationServiceSuccess;

function getErrorCode(error: unknown) {
	if (!Error.isError(error) || !('code' in error)) {
		return '';
	}
	const { code } = error as { code?: unknown };
	return typeof code === 'string' ? code : '';
}

function isUniqueConstraintError(error: unknown) {
	return getErrorCode(error) === 'SQLITE_CONSTRAINT_UNIQUE';
}

function createFailure(
	code: TEmailVerificationErrorCode,
	options: {
		retryAfterSeconds?: number;
		state?: IAccountEmailVerificationState;
	} = {}
): IEmailVerificationServiceFailure {
	return {
		code,
		...(options.retryAfterSeconds === undefined
			? {}
			: { retryAfterSeconds: options.retryAfterSeconds }),
		...(options.state === undefined ? {} : { state: options.state }),
		status: 'error',
	};
}

function evaluateUserSendRateLimit(
	rateSnapshot: Awaited<
		ReturnType<typeof getEmailVerificationSendRateSnapshotInTransaction>
	>,
	now: number
): IEmailVerificationServiceFailure | null {
	if (rateSnapshot.isSending) {
		return createFailure(EMAIL_VERIFICATION_ERROR_CODE_MAP.sendInProgress);
	}
	if (
		rateSnapshot.latestAccountSendAt !== null &&
		now - rateSnapshot.latestAccountSendAt < EMAIL_VERIFICATION_COOLDOWN_MS
	) {
		return createFailure(EMAIL_VERIFICATION_ERROR_CODE_MAP.cooldown, {
			retryAfterSeconds: Math.ceil(
				(EMAIL_VERIFICATION_COOLDOWN_MS -
					(now - rateSnapshot.latestAccountSendAt)) /
					1000
			),
		});
	}
	if (
		rateSnapshot.latestTargetSendAt !== null &&
		now - rateSnapshot.latestTargetSendAt <
			EMAIL_VERIFICATION_TARGET_COOLDOWN_MS
	) {
		return createFailure(EMAIL_VERIFICATION_ERROR_CODE_MAP.targetCooldown, {
			retryAfterSeconds: Math.ceil(
				(EMAIL_VERIFICATION_TARGET_COOLDOWN_MS -
					(now - rateSnapshot.latestTargetSendAt)) /
					1000
			),
		});
	}
	if (rateSnapshot.rollingCount >= EMAIL_VERIFICATION_ROLLING_LIMIT) {
		return createFailure(EMAIL_VERIFICATION_ERROR_CODE_MAP.quotaExceeded);
	}

	return null;
}

async function getStateForUser(
	user: TUser,
	now = getEmailVerificationDependencies().clock.now()
) {
	const db = await getAccountDatabase();
	await recoverStaleEmailVerificationSends(db, now);
	const pendingEmailIdentity = getEmailIdentity(
		user.email_pending_normalized
	);
	const [policy, recentSend, latestTargetSendAt] = await Promise.all([
		getEmailVerificationPolicyInTransaction(db),
		getLatestUserEmailVerificationSendForUserInTransaction(db, user.id),
		pendingEmailIdentity === null
			? Promise.resolve(null)
			: getLatestEmailVerificationSendForTargetInTransaction(
					db,
					pendingEmailIdentity
				),
	]);
	return createAccountEmailVerificationState({
		now,
		policy,
		recentSend,
		targetCooldownUntil:
			latestTargetSendAt === null
				? 0
				: latestTargetSendAt + EMAIL_VERIFICATION_TARGET_COOLDOWN_MS,
		user,
	});
}

export async function getEmailVerificationStateForUser(userId: string) {
	const db = await getAccountDatabase();
	const user = await db
		.selectFrom(USER_TABLE_NAME)
		.selectAll()
		.where('id', '=', userId)
		.executeTakeFirst();
	if (user === undefined) {
		throw new Error('user-not-found');
	}

	return getStateForUser(user);
}

async function checkEmailAvailableForUser({
	email,
	userId,
}: {
	email: NonNullable<ReturnType<typeof normalizeEmail>>;
	userId: string;
}) {
	const db = await getAccountDatabase();
	const owner = await db
		.selectFrom(USER_TABLE_NAME)
		.select(['id'])
		.where(
			sqliteEmailIdentity(sql.ref('email_normalized')),
			'=',
			email.normalized
		)
		.where('id', '!=', userId)
		.executeTakeFirst();

	return owner === undefined;
}

function createVerificationUrl(token: string) {
	const url = createMainSiteUrl('/account/email-verification');
	url.searchParams.set('token', token);
	return url.toString();
}

function writeAuditForSend({
	action,
	adminId,
	email,
	errorCode,
	locale,
	provider,
	providerEventId,
	request,
	requestId,
	status,
	userId,
}: {
	action:
		| typeof ACCOUNT_AUDIT_ACTION_MAP.adminEmailVerificationResend
		| typeof ACCOUNT_AUDIT_ACTION_MAP.emailVerificationSendFailed
		| typeof ACCOUNT_AUDIT_ACTION_MAP.emailVerificationSent;
	adminId: string | null;
	email: string;
	errorCode: string | null;
	locale: TLocale;
	provider: IMailDeliveryAdapter['provider'];
	providerEventId: string | null;
	request?: NextRequest;
	requestId: string | null;
	status: TEmailVerificationSendStatus;
	userId: string;
}) {
	void cleanupEmailVerificationSendsBestEffort();
	if (request === undefined) {
		return;
	}

	const input =
		adminId === null
			? createAccountSystemAuditLogInput({
					action,
					metadata: {
						email,
						error_code: errorCode,
						locale,
						provider,
						provider_event_id: providerEventId,
						request_id: requestId,
						status,
					},
					request,
					targetId: userId,
				})
			: createAccountAdminAuditLogInput({
					action,
					adminId,
					metadata: {
						email,
						error_code: errorCode,
						locale,
						provider,
						provider_event_id: providerEventId,
						request_id: requestId,
						status,
					},
					request,
					targetId: userId,
					targetType: 'user',
				});

	void writeAccountAuditLogBestEffort(input);
}

function getSendStatusFromCategory(
	category: TEmailVerificationSendErrorCategory
) {
	switch (category) {
		case 'config':
			return 'config_error' as const;
		case 'policy':
		case 'quota':
		case 'rateLimit':
			return 'policy_error' as const;
		case 'recipient':
			return 'recipient_error' as const;
		case 'request':
			return 'request_error' as const;
		case 'temporary':
			return 'temporary_error' as const;
		case 'unknown':
			return 'unknown_error' as const;
	}
}

function getFailureCodeForCategory(
	category: TEmailVerificationSendErrorCategory
) {
	switch (category) {
		case 'config':
		case 'request':
			return EMAIL_VERIFICATION_ERROR_CODE_MAP.sendConfigurationError;
		case 'policy':
			return EMAIL_VERIFICATION_ERROR_CODE_MAP.policyRejected;
		case 'quota':
			return EMAIL_VERIFICATION_ERROR_CODE_MAP.policyQuotaExceeded;
		case 'rateLimit':
			return EMAIL_VERIFICATION_ERROR_CODE_MAP.policyRateLimited;
		case 'recipient':
			return EMAIL_VERIFICATION_ERROR_CODE_MAP.recipientError;
		case 'temporary':
			return EMAIL_VERIFICATION_ERROR_CODE_MAP.sendTemporaryError;
		case 'unknown':
			return EMAIL_VERIFICATION_ERROR_CODE_MAP.sendUnknownError;
	}
}

async function recordEmailVerificationPreflightFailure({
	adminId,
	email,
	emailNormalized,
	errorCode,
	locale,
	now,
	purpose,
	request,
	source,
	userId,
}: {
	adminId: string | null;
	email: string;
	emailNormalized: string;
	errorCode: TEmailVerificationErrorCode;
	locale: TLocale;
	now: number;
	purpose: TEmailVerificationSendPurpose;
	request?: NextRequest;
	source: TEmailVerificationSendSource;
	userId: string;
}) {
	const db = await getAccountDatabase();
	await db
		.insertInto(SEND_TABLE_NAME)
		.values({
			completed_at: now,
			email,
			email_normalized: emailNormalized,
			error_code: errorCode,
			locale,
			provider: getEmailVerificationDependencies().mailAdapter.provider,
			provider_event_id: null,
			purpose,
			request_id: null,
			requested_at: now,
			source,
			status: 'recipient_error',
			user_id: userId,
		})
		.execute();
	writeAuditForSend({
		action: ACCOUNT_AUDIT_ACTION_MAP.emailVerificationSendFailed,
		adminId,
		email,
		errorCode,
		locale,
		provider: getEmailVerificationDependencies().mailAdapter.provider,
		providerEventId: null,
		...(request === undefined ? {} : { request }),
		requestId: null,
		status: 'recipient_error',
		userId,
	});
}

interface IPendingDomainSnapshot {
	domain: string;
	revision: string;
}

async function restorePendingEmailAfterFailedSend({
	now,
	previousDomain,
	previousUser,
	tokenHash,
}: {
	now: number;
	previousDomain: IPendingDomainSnapshot | null;
	previousUser: TUser;
	tokenHash: string;
}) {
	const db = await getAccountDatabase();
	return db.transaction().execute(async (trx) => {
		const currentUser = await trx
			.selectFrom(USER_TABLE_NAME)
			.selectAll()
			.where('id', '=', previousUser.id)
			.executeTakeFirst();
		if (
			currentUser?.email_token_hash !== tokenHash ||
			currentUser.email_token_state !==
				EMAIL_VERIFICATION_TOKEN_STATE_MAP.pending
		) {
			return currentUser ?? previousUser;
		}

		let shouldRestore =
			previousUser.email_pending === null &&
			previousUser.email_normalized === currentUser.email_normalized;
		if (previousDomain !== null) {
			const policy = await getEmailDomainPolicy(
				trx,
				previousDomain.domain
			);
			shouldRestore =
				!policy.blocked && policy.revision === previousDomain.revision;
		}
		const previous = shouldRestore ? previousUser : null;
		return trx
			.updateTable(USER_TABLE_NAME)
			.set(({ eb, ref }) => ({
				email_pending: previous?.email_pending ?? null,
				email_pending_normalized:
					previous?.email_pending_normalized ?? null,
				email_token_hash: previous?.email_token_hash ?? null,
				email_token_invalidated_reason:
					previous?.email_token_invalidated_reason ?? null,
				email_token_state: previous?.email_token_state ?? null,
				email_token_updated_at:
					previous?.email_token_updated_at ?? null,
				email_verification_revision: eb(
					ref('email_verification_revision'),
					'+',
					1
				),
				updated_at: now,
			}))
			.where('id', '=', previousUser.id)
			.where('email_token_hash', '=', tokenHash)
			.where(
				'email_token_state',
				'=',
				EMAIL_VERIFICATION_TOKEN_STATE_MAP.pending
			)
			.returningAll()
			.executeTakeFirstOrThrow();
	});
}

export async function sendEmailVerification({
	adminId = null,
	email: rawEmail,
	locale,
	reauthenticated,
	request,
	source,
	userId,
}: {
	adminId?: string | null;
	email: string;
	locale: TLocale;
	reauthenticated?: boolean;
	request?: NextRequest;
	source: TEmailVerificationSendSource;
	userId: string;
}): Promise<TEmailVerificationServiceResult> {
	const dependencies = getEmailVerificationDependencies();
	const now = dependencies.clock.now();
	const email = normalizeEmail(rawEmail);
	if (email === null) {
		return createFailure(EMAIL_VERIFICATION_ERROR_CODE_MAP.emailInvalid);
	}

	const db = await getAccountDatabase();
	if (await isEmailDomainBlocked(db, email.domain)) {
		return createFailure(EMAIL_VERIFICATION_ERROR_CODE_MAP.domainBlocked);
	}
	await recoverStaleEmailVerificationSends(db, now);
	const initialUser = await db
		.selectFrom(USER_TABLE_NAME)
		.selectAll()
		.where('id', '=', userId)
		.executeTakeFirst();
	if (initialUser === undefined) {
		return createFailure(EMAIL_VERIFICATION_ERROR_CODE_MAP.accountDisabled);
	}
	if (initialUser.status !== USER_STATUS_MAP.active) {
		return createFailure(EMAIL_VERIFICATION_ERROR_CODE_MAP.accountDisabled);
	}
	if (source === 'user') {
		const identityError = checkEmailVerificationSendIdentityRequirement({
			emailNormalized: email.normalized,
			reauthenticated: reauthenticated === true,
			user: initialUser,
		});
		if (identityError !== null) {
			return createFailure(identityError, {
				state: await getStateForUser(initialUser, now),
			});
		}
	}
	if (!(await checkEmailAvailableForUser({ email, userId }))) {
		return createFailure(EMAIL_VERIFICATION_ERROR_CODE_MAP.emailConflict);
	}
	if (source === 'user') {
		const rateSnapshot =
			await getEmailVerificationSendRateSnapshotInTransaction(db, {
				emailNormalized: email.normalized,
				now,
				rollingWindowMs: EMAIL_VERIFICATION_ROLLING_WINDOW_MS,
				userId,
			});
		const rateFailure = evaluateUserSendRateLimit(rateSnapshot, now);
		if (rateFailure !== null) {
			return rateFailure;
		}
	}
	const intendedPurpose =
		getEmailIdentity(initialUser.email_pending_normalized) ===
		email.normalized
			? 'resend'
			: initialUser.email_verified_at === null
				? 'bind'
				: 'replace';

	const dnsResult = await checkEmailDomain({
		domain: email.domain,
		now,
		resolver: dependencies.dnsResolver,
	});
	if (dnsResult.status === 'unavailable') {
		const failedAt = dependencies.clock.now();
		await recordEmailVerificationPreflightFailure({
			adminId,
			email: email.value,
			emailNormalized: email.normalized,
			errorCode: EMAIL_VERIFICATION_ERROR_CODE_MAP.emailUnavailable,
			locale,
			now: failedAt,
			purpose: intendedPurpose,
			...(request === undefined ? {} : { request }),
			source,
			userId,
		});
		const currentUser = await db
			.selectFrom(USER_TABLE_NAME)
			.selectAll()
			.where('id', '=', userId)
			.executeTakeFirst();
		if (currentUser?.status !== USER_STATUS_MAP.active) {
			return createFailure(
				EMAIL_VERIFICATION_ERROR_CODE_MAP.accountDisabled
			);
		}
		return createFailure(
			EMAIL_VERIFICATION_ERROR_CODE_MAP.emailUnavailable,
			{ state: await getStateForUser(currentUser, failedAt) }
		);
	}

	const token = createEmailVerificationToken();
	const tokenHash = hashEmailVerificationToken(token);

	let transactionResult:
		| {
				previousDomain: IPendingDomainSnapshot | null;
				previousUser: TUser;
				purpose: TEmailVerificationSendPurpose;
				sendId: number;
				status: 'ok';
				user: TUser;
		  }
		| IEmailVerificationServiceFailure;
	try {
		transactionResult = await db.transaction().execute(async (trx) => {
			await recoverStaleEmailVerificationSends(trx, now);
			const user = await lockUserForUpdateInTransaction(trx, userId);
			if (user?.status !== USER_STATUS_MAP.active) {
				return createFailure(
					EMAIL_VERIFICATION_ERROR_CODE_MAP.accountDisabled
				);
			}
			const targetPolicy = await getEmailDomainPolicy(trx, email.domain);
			if (targetPolicy.blocked) {
				return createFailure(
					EMAIL_VERIFICATION_ERROR_CODE_MAP.domainBlocked
				);
			}
			if (source === 'user') {
				const identityError =
					checkEmailVerificationSendIdentityRequirement({
						emailNormalized: email.normalized,
						reauthenticated: reauthenticated === true,
						user,
					});
				if (identityError !== null) {
					return createFailure(identityError);
				}
			}
			if (
				source === 'admin' &&
				getEmailIdentity(user.email_pending_normalized) !==
					email.normalized
			) {
				return createFailure(
					EMAIL_VERIFICATION_ERROR_CODE_MAP.missingPending
				);
			}
			const owner = await trx
				.selectFrom(USER_TABLE_NAME)
				.select('id')
				.where(
					sqliteEmailIdentity(sql.ref('email_normalized')),
					'=',
					email.normalized
				)
				.where('id', '!=', userId)
				.executeTakeFirst();
			if (owner !== undefined) {
				return createFailure(
					EMAIL_VERIFICATION_ERROR_CODE_MAP.emailConflict
				);
			}

			const rateSnapshot =
				await getEmailVerificationSendRateSnapshotInTransaction(trx, {
					emailNormalized: email.normalized,
					now,
					rollingWindowMs: EMAIL_VERIFICATION_ROLLING_WINDOW_MS,
					userId,
				});
			if (source === 'user') {
				const rateFailure = evaluateUserSendRateLimit(
					rateSnapshot,
					now
				);
				if (rateFailure !== null) {
					return rateFailure;
				}
			}

			const purpose =
				getEmailIdentity(user.email_pending_normalized) ===
				email.normalized
					? ('resend' as const)
					: user.email_verified_at === null
						? ('bind' as const)
						: ('replace' as const);
			const send = await trx
				.insertInto(SEND_TABLE_NAME)
				.values({
					completed_at: null,
					email: email.value,
					email_normalized: email.normalized,
					error_code: null,
					locale,
					provider: dependencies.mailAdapter.provider,
					provider_event_id: null,
					purpose,
					request_id: null,
					requested_at: now,
					source,
					status: 'pending',
					user_id: userId,
				})
				.returning('id')
				.executeTakeFirstOrThrow();
			const updatedUser = await trx
				.updateTable(USER_TABLE_NAME)
				.set(({ eb, ref }) => ({
					email_pending: email.value,
					email_pending_normalized: email.normalized,
					email_token_hash: tokenHash,
					email_token_invalidated_reason: null,
					email_token_state:
						EMAIL_VERIFICATION_TOKEN_STATE_MAP.pending,
					email_token_updated_at: now,
					email_verification_revision: eb(
						ref('email_verification_revision'),
						'+',
						1
					),
					updated_at: now,
				}))
				.where('id', '=', userId)
				.returningAll()
				.executeTakeFirstOrThrow();
			if (request !== undefined) {
				const didChangePendingEmail =
					getEmailIdentity(user.email_pending_normalized) !==
					email.normalized;
				if (adminId !== null || didChangePendingEmail) {
					await writeAccountAuditLogInTransaction(
						trx,
						adminId === null
							? createAccountUserAuditLogInput({
									action: ACCOUNT_AUDIT_ACTION_MAP.emailVerificationEmailChanged,
									metadata: {
										locale,
										pending_email: email.value,
										purpose,
										source,
									},
									request,
									userId,
								})
							: createAccountAdminAuditLogInput({
									action: ACCOUNT_AUDIT_ACTION_MAP.adminEmailVerificationResend,
									adminId,
									metadata: {
										locale,
										pending_email: email.value,
										purpose,
										source,
									},
									request,
									targetId: userId,
									targetType: 'user',
								}),
						now
					);
				}
			}

			const previousEmail =
				user.email_pending === null
					? null
					: normalizeEmail(user.email_pending);
			let previousDomain: IPendingDomainSnapshot | null = null;
			if (previousEmail !== null) {
				const { domain } = previousEmail;
				const policy =
					domain === email.domain
						? targetPolicy
						: await getEmailDomainPolicy(trx, domain);
				if (!policy.blocked) {
					previousDomain = { domain, revision: policy.revision };
				}
			}
			return {
				previousDomain,
				previousUser: user,
				purpose,
				sendId: send.id,
				status: 'ok' as const,
				user: updatedUser,
			};
		});
	} catch (error) {
		if (isUniqueConstraintError(error)) {
			return createFailure(
				EMAIL_VERIFICATION_ERROR_CODE_MAP.emailConflict
			);
		}
		throw error;
	}
	if (transactionResult.status === 'error') {
		if (
			transactionResult.code ===
				EMAIL_VERIFICATION_ERROR_CODE_MAP.emailAlreadyVerified ||
			transactionResult.code ===
				EMAIL_VERIFICATION_ERROR_CODE_MAP.reauthRequired
		) {
			const currentUser = await db
				.selectFrom(USER_TABLE_NAME)
				.selectAll()
				.where('id', '=', userId)
				.executeTakeFirst();
			if (currentUser?.status === USER_STATUS_MAP.active) {
				return {
					...transactionResult,
					state: await getStateForUser(currentUser, now),
				};
			}
		}
		return transactionResult;
	}
	const mail = createLocalizedEmailVerificationMail({
		email: email.value,
		locale,
		username: transactionResult.user.username,
		verificationUrl: createVerificationUrl(token),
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
		console.warn('Email verification adapter failed unexpectedly.', {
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

	const completedAt = dependencies.clock.now();
	if (deliveryResult.status === 'succeeded') {
		await db
			.updateTable(SEND_TABLE_NAME)
			.set({
				completed_at: completedAt,
				provider_event_id: deliveryResult.providerEventId,
				request_id: deliveryResult.requestId,
				status: 'succeeded',
			})
			.where('id', '=', transactionResult.sendId)
			.execute();
		writeAuditForSend({
			action: ACCOUNT_AUDIT_ACTION_MAP.emailVerificationSent,
			adminId,
			email: email.value,
			errorCode: null,
			locale,
			provider: dependencies.mailAdapter.provider,
			providerEventId: deliveryResult.providerEventId,
			...(request === undefined ? {} : { request }),
			requestId: deliveryResult.requestId,
			status: 'succeeded',
			userId,
		});
		const currentUser = await db
			.selectFrom(USER_TABLE_NAME)
			.selectAll()
			.where('id', '=', userId)
			.executeTakeFirst();
		if (currentUser?.status !== USER_STATUS_MAP.active) {
			return createFailure(
				EMAIL_VERIFICATION_ERROR_CODE_MAP.accountDisabled
			);
		}

		return {
			state: await getStateForUser(currentUser, completedAt),
			status: 'ok',
		};
	}

	const sendStatus = getSendStatusFromCategory(deliveryResult.category);
	await db
		.updateTable(SEND_TABLE_NAME)
		.set({
			completed_at: completedAt,
			error_code: deliveryResult.errorCode,
			request_id: deliveryResult.requestId,
			status: sendStatus,
		})
		.where('id', '=', transactionResult.sendId)
		.execute();
	writeAuditForSend({
		action: ACCOUNT_AUDIT_ACTION_MAP.emailVerificationSendFailed,
		adminId,
		email: email.value,
		errorCode: deliveryResult.errorCode,
		locale,
		provider: dependencies.mailAdapter.provider,
		providerEventId: null,
		...(request === undefined ? {} : { request }),
		requestId: deliveryResult.requestId,
		status: sendStatus,
		userId,
	});

	const restoredUser =
		deliveryResult.category === 'temporary' ||
		deliveryResult.category === 'unknown'
			? null
			: await restorePendingEmailAfterFailedSend({
					now: completedAt,
					previousDomain: transactionResult.previousDomain,
					previousUser: transactionResult.previousUser,
					tokenHash,
				});
	const currentUser =
		restoredUser ??
		(await db
			.selectFrom(USER_TABLE_NAME)
			.selectAll()
			.where('id', '=', userId)
			.executeTakeFirst());
	if (currentUser?.status !== USER_STATUS_MAP.active) {
		return createFailure(EMAIL_VERIFICATION_ERROR_CODE_MAP.accountDisabled);
	}
	const state = await getStateForUser(currentUser, completedAt);
	const failure = createFailure(
		getFailureCodeForCategory(deliveryResult.category),
		{
			...(deliveryResult.retryAfterSeconds === null
				? {}
				: { retryAfterSeconds: deliveryResult.retryAfterSeconds }),
			state,
		}
	);
	if (
		deliveryResult.category === 'temporary' ||
		deliveryResult.category === 'unknown'
	) {
		return {
			...failure,
			retryAfterSeconds:
				deliveryResult.retryAfterSeconds ??
				(deliveryResult.category === 'temporary'
					? EMAIL_VERIFICATION_DEFAULT_RETRY_SECONDS
					: EMAIL_VERIFICATION_UNKNOWN_RESULT_RETRY_SECONDS),
		};
	}
	if (deliveryResult.category === 'rateLimit') {
		return {
			...failure,
			retryAfterSeconds:
				deliveryResult.retryAfterSeconds ??
				EMAIL_VERIFICATION_DEFAULT_RETRY_SECONDS,
		};
	}

	return failure;
}

export async function inspectEmailVerificationToken(
	token: string
): Promise<TEmailVerificationLinkState> {
	if (token.length === 0 || token.length > 128) {
		return { kind: 'invalid' };
	}
	const tokenHash = hashEmailVerificationToken(token);
	const db = await getAccountDatabase();
	const user = await findUserByEmailTokenHashInTransaction(db, tokenHash);
	if (user === null) {
		return { kind: 'invalid' };
	}
	if (user.status === USER_STATUS_MAP.deleted) {
		return { kind: 'invalid' };
	}
	if (user.status !== USER_STATUS_MAP.active) {
		return { kind: 'account-disabled' };
	}
	if (
		user.email_token_state === EMAIL_VERIFICATION_TOKEN_STATE_MAP.consumed
	) {
		return {
			kind: 'used',
			username: maskEmailLikeIdentifier(user.username),
		};
	}
	if (user.email_token_state !== EMAIL_VERIFICATION_TOKEN_STATE_MAP.pending) {
		return { kind: 'invalid' };
	}
	if (user.email_pending === null || user.email_pending_normalized === null) {
		return { kind: 'invalid' };
	}
	const pendingEmail = normalizeEmail(user.email_pending);
	if (
		pendingEmail === null ||
		(await isEmailDomainBlocked(db, pendingEmail.domain))
	) {
		return { kind: 'invalid' };
	}
	const conflictingUser =
		await findUserByVerifiedEmailNormalizedInTransaction(
			db,
			pendingEmail.normalized
		);
	if (conflictingUser !== null && conflictingUser.id !== user.id) {
		return { kind: 'email-conflict' };
	}

	return {
		email: maskEmailAddress(user.email_pending),
		kind: 'confirm',
		username: maskEmailLikeIdentifier(user.username),
	};
}

export async function confirmEmailVerification({
	request,
	token,
}: {
	request?: NextRequest;
	token: string;
}): Promise<
	| { status: 'account-disabled' }
	| { status: 'email-conflict' }
	| { status: 'invalid' }
	| { status: 'token-used' }
	| { stateEpoch: number; status: 'ok'; userId: string; username: string }
> {
	if (token.length === 0 || token.length > 128) {
		return { status: 'invalid' };
	}
	const dependencies = getEmailVerificationDependencies();
	const now = dependencies.clock.now();
	const tokenHash = hashEmailVerificationToken(token);
	const db = await getAccountDatabase();

	try {
		return await db.transaction().execute(async (trx) => {
			const matchedUser = await findUserByEmailTokenHashInTransaction(
				trx,
				tokenHash
			);
			if (matchedUser === null) {
				return { status: 'invalid' as const };
			}
			if (matchedUser.status === USER_STATUS_MAP.deleted) {
				return { status: 'invalid' as const };
			}
			if (matchedUser.status !== USER_STATUS_MAP.active) {
				return { status: 'account-disabled' as const };
			}
			if (
				matchedUser.email_token_state ===
				EMAIL_VERIFICATION_TOKEN_STATE_MAP.consumed
			) {
				return { status: 'token-used' as const };
			}
			if (
				matchedUser.email_token_state !==
				EMAIL_VERIFICATION_TOKEN_STATE_MAP.pending
			) {
				return { status: 'invalid' as const };
			}

			const user = await lockUserForUpdateInTransaction(
				trx,
				matchedUser.id
			);
			if (user?.status === USER_STATUS_MAP.deleted) {
				return { status: 'invalid' as const };
			}
			if (user?.status !== USER_STATUS_MAP.active) {
				return { status: 'account-disabled' as const };
			}
			if (
				user.email_token_hash !== tokenHash ||
				user.email_token_state !==
					EMAIL_VERIFICATION_TOKEN_STATE_MAP.pending ||
				user.email_pending === null ||
				user.email_pending_normalized === null
			) {
				return { status: 'invalid' as const };
			}

			const pendingEmail = normalizeEmail(user.email_pending);
			if (
				pendingEmail === null ||
				(await isEmailDomainBlocked(trx, pendingEmail.domain))
			) {
				return { status: 'invalid' as const };
			}
			const conflictingUser =
				await findUserByVerifiedEmailNormalizedInTransaction(
					trx,
					pendingEmail.normalized
				);
			if (conflictingUser !== null && conflictingUser.id !== user.id) {
				return { status: 'email-conflict' as const };
			}

			const updatedUser = await trx
				.updateTable(USER_TABLE_NAME)
				.set(({ eb, ref }) => ({
					email: pendingEmail.value,
					email_normalized: pendingEmail.normalized,
					email_pending: null,
					email_pending_normalized: null,
					email_token_invalidated_reason: null,
					email_token_state:
						EMAIL_VERIFICATION_TOKEN_STATE_MAP.consumed,
					email_token_updated_at: now,
					email_verification_revision: eb(
						ref('email_verification_revision'),
						'+',
						1
					),
					email_verified_at: now,
					password_reset_email_normalized: null,
					password_reset_expires_at: null,
					password_reset_requested_at: null,
					password_reset_token_hash: null,
					updated_at: now,
				}))
				.where('id', '=', user.id)
				.where('email_token_hash', '=', tokenHash)
				.where(
					'email_token_state',
					'=',
					EMAIL_VERIFICATION_TOKEN_STATE_MAP.pending
				)
				.returning(['id', 'state_epoch', 'username'])
				.executeTakeFirst();
			if (updatedUser === undefined) {
				return { status: 'invalid' as const };
			}

			if (request !== undefined) {
				await writeAccountAuditLogInTransaction(
					trx,
					createAccountUserAuditLogInput({
						action: ACCOUNT_AUDIT_ACTION_MAP.emailVerificationSucceeded,
						metadata: { email: user.email_pending },
						request,
						userId: user.id,
					}),
					now
				);
			}

			return {
				stateEpoch: updatedUser.state_epoch,
				status: 'ok' as const,
				userId: updatedUser.id,
				username: maskEmailLikeIdentifier(updatedUser.username),
			};
		});
	} catch (error) {
		if (isUniqueConstraintError(error)) {
			return { status: 'email-conflict' };
		}
		throw error;
	}
}

export async function cancelPendingEmailVerification({
	request,
	userId,
}: {
	request?: NextRequest;
	userId: string;
}): Promise<TEmailVerificationServiceResult> {
	const now = getEmailVerificationDependencies().clock.now();
	const db = await getAccountDatabase();
	const result = await db.transaction().execute(async (trx) => {
		const user = await lockUserForUpdateInTransaction(trx, userId);
		if (user?.status !== USER_STATUS_MAP.active) {
			return createFailure(
				EMAIL_VERIFICATION_ERROR_CODE_MAP.accountDisabled
			);
		}
		const updatedUser = await trx
			.updateTable(USER_TABLE_NAME)
			.set(({ eb, ref }) => ({
				email_pending: null,
				email_pending_normalized: null,
				email_token_invalidated_reason:
					user.email_token_state ===
					EMAIL_VERIFICATION_TOKEN_STATE_MAP.pending
						? EMAIL_VERIFICATION_TOKEN_INVALIDATION_REASON_MAP.cancelled
						: user.email_token_invalidated_reason,
				email_token_state:
					user.email_token_state ===
					EMAIL_VERIFICATION_TOKEN_STATE_MAP.pending
						? EMAIL_VERIFICATION_TOKEN_STATE_MAP.invalidated
						: user.email_token_state,
				email_token_updated_at:
					user.email_token_state ===
					EMAIL_VERIFICATION_TOKEN_STATE_MAP.pending
						? now
						: user.email_token_updated_at,
				email_verification_revision: eb(
					ref('email_verification_revision'),
					'+',
					1
				),
				updated_at: now,
			}))
			.where('id', '=', userId)
			.returningAll()
			.executeTakeFirstOrThrow();
		if (request !== undefined) {
			await writeAccountAuditLogInTransaction(
				trx,
				createAccountUserAuditLogInput({
					action: ACCOUNT_AUDIT_ACTION_MAP.emailVerificationEmailChanged,
					metadata: { cancelled_pending_email: user.email_pending },
					request,
					userId,
				}),
				now
			);
		}

		return { user: updatedUser };
	});
	if ('status' in result) {
		return result;
	}

	return { state: await getStateForUser(result.user, now), status: 'ok' };
}

export async function removeVerifiedEmail({
	request,
	userId,
}: {
	request?: NextRequest;
	userId: string;
}): Promise<TEmailVerificationServiceResult> {
	const now = getEmailVerificationDependencies().clock.now();
	const db = await getAccountDatabase();
	const result = await db.transaction().execute(async (trx) => {
		const currentUser = await lockUserForUpdateInTransaction(trx, userId);
		if (currentUser?.status !== USER_STATUS_MAP.active) {
			return createFailure(
				EMAIL_VERIFICATION_ERROR_CODE_MAP.accountDisabled
			);
		}
		const updatedUser = await trx
			.updateTable(USER_TABLE_NAME)
			.set(({ eb, ref }) => ({
				...CLEARED_VERIFIED_EMAIL,
				...CLEARED_PENDING_EMAIL,
				email_verification_revision: eb(
					ref('email_verification_revision'),
					'+',
					1
				),
				updated_at: now,
			}))
			.where('id', '=', userId)
			.returningAll()
			.executeTakeFirstOrThrow();
		if (request !== undefined) {
			await writeAccountAuditLogInTransaction(
				trx,
				createAccountUserAuditLogInput({
					action: ACCOUNT_AUDIT_ACTION_MAP.emailVerificationRemoved,
					metadata: { email: currentUser.email },
					request,
					userId,
				}),
				now
			);
		}

		return { user: updatedUser };
	});

	if ('status' in result) {
		return result;
	}

	return { state: await getStateForUser(result.user, now), status: 'ok' };
}

export async function verifyPendingEmailAsAdmin({
	adminId,
	request,
	userId,
}: {
	adminId: string;
	request?: NextRequest;
	userId: string;
}) {
	const dependencies = getEmailVerificationDependencies();
	const now = dependencies.clock.now();
	const db = await getAccountDatabase();
	const pendingUser = await db
		.selectFrom(USER_TABLE_NAME)
		.selectAll()
		.where('id', '=', userId)
		.executeTakeFirst();
	if (
		pendingUser?.status !== USER_STATUS_MAP.active ||
		pendingUser.email_pending === null
	) {
		return { status: 'missing-pending' as const };
	}
	const pendingEmail = normalizeEmail(pendingUser.email_pending);
	if (pendingEmail === null) {
		return { status: 'missing-pending' as const };
	}
	if (await isEmailDomainBlocked(db, pendingEmail.domain)) {
		return { status: 'domain-blocked' as const };
	}
	const dnsResult = await checkEmailDomain({
		domain: pendingEmail.domain,
		now,
		resolver: dependencies.dnsResolver,
	});
	if (dnsResult.status === 'unavailable') {
		return { status: 'email-unavailable' as const };
	}

	try {
		return await db.transaction().execute(async (trx) => {
			const user = await lockUserForUpdateInTransaction(trx, userId);
			if (
				user?.status !== USER_STATUS_MAP.active ||
				user.email_pending === null ||
				getEmailIdentity(user.email_pending_normalized) !==
					pendingEmail.normalized
			) {
				return { status: 'missing-pending' as const };
			}
			if (await isEmailDomainBlocked(trx, pendingEmail.domain)) {
				return { status: 'domain-blocked' as const };
			}
			const owner = await trx
				.selectFrom(USER_TABLE_NAME)
				.select('id')
				.where(
					sqliteEmailIdentity(sql.ref('email_normalized')),
					'=',
					pendingEmail.normalized
				)
				.where('id', '!=', userId)
				.executeTakeFirst();
			if (owner !== undefined) {
				return { status: 'email-conflict' as const };
			}

			await trx
				.updateTable(USER_TABLE_NAME)
				.set(({ eb, ref }) => ({
					email: pendingEmail.value,
					email_normalized: pendingEmail.normalized,
					email_pending: null,
					email_pending_normalized: null,
					email_token_hash: null,
					email_token_invalidated_reason: null,
					email_token_state: null,
					email_token_updated_at: null,
					email_verification_revision: eb(
						ref('email_verification_revision'),
						'+',
						1
					),
					email_verified_at: now,
					password_reset_email_normalized: null,
					password_reset_expires_at: null,
					password_reset_requested_at: null,
					password_reset_token_hash: null,
					updated_at: now,
				}))
				.where('id', '=', userId)
				.execute();
			if (request !== undefined) {
				await writeAccountAuditLogInTransaction(
					trx,
					createAccountAdminAuditLogInput({
						action: ACCOUNT_AUDIT_ACTION_MAP.adminEmailVerificationValidate,
						adminId,
						metadata: { email: user.email_pending },
						request,
						targetId: userId,
						targetType: 'user',
					}),
					now
				);
			}

			return { status: 'ok' as const };
		});
	} catch (error) {
		if (isUniqueConstraintError(error)) {
			return { status: 'email-conflict' as const };
		}
		throw error;
	}
}

export async function revokeEmailVerificationAsAdmin({
	adminId,
	request,
	userId,
}: {
	adminId: string;
	request?: NextRequest;
	userId: string;
}) {
	const now = getEmailVerificationDependencies().clock.now();
	const db = await getAccountDatabase();

	return db.transaction().execute(async (trx) => {
		const user = await lockUserForUpdateInTransaction(trx, userId);
		if (user === null || user.status === USER_STATUS_MAP.deleted) {
			return { status: 'not-found' as const };
		}
		if (
			user.email_verified_at === null ||
			user.email === null ||
			user.email_normalized === null
		) {
			return { status: 'missing-verification' as const };
		}

		const invalidatedPendingEmail = user.email_pending;
		const pendingEmail = user.email;
		const pendingEmailNormalized = user.email_normalized;
		await trx
			.updateTable(USER_TABLE_NAME)
			.set(({ eb, ref }) => ({
				...CLEARED_VERIFIED_EMAIL,
				...CLEARED_PENDING_EMAIL,
				email_pending: pendingEmail,
				email_pending_normalized: pendingEmailNormalized,
				email_verification_revision: eb(
					ref('email_verification_revision'),
					'+',
					1
				),
				updated_at: now,
			}))
			.where('id', '=', userId)
			.execute();
		if (request !== undefined) {
			await writeAccountAuditLogInTransaction(
				trx,
				createAccountAdminAuditLogInput({
					action: ACCOUNT_AUDIT_ACTION_MAP.adminEmailVerificationRevokeEmail,
					adminId,
					metadata: {
						invalidated_pending_email: invalidatedPendingEmail,
						pending_email: pendingEmail,
						revoked_email: user.email,
					},
					request,
					targetId: userId,
					targetType: 'user',
				}),
				now
			);
		}

		return { status: 'ok' as const };
	});
}

export async function setAdminEmailVerificationBypass({
	adminId,
	enabled,
	request,
	userId,
}: {
	adminId: string;
	enabled: boolean;
	request?: NextRequest;
	userId: string;
}) {
	const now = getEmailVerificationDependencies().clock.now();
	const db = await getAccountDatabase();
	return db.transaction().execute(async (trx) => {
		const user = await lockUserForUpdateInTransaction(trx, userId);
		if (user === null) {
			return { status: 'not-found' as const };
		}
		if (user.status === USER_STATUS_MAP.deleted) {
			return { status: 'not-found' as const };
		}
		await trx
			.updateTable(USER_TABLE_NAME)
			.set(({ eb, ref }) => ({
				email_admin_bypass_at: enabled ? now : null,
				email_admin_bypass_by: enabled ? adminId : null,
				email_verification_revision: eb(
					ref('email_verification_revision'),
					'+',
					1
				),
				updated_at: now,
			}))
			.where('id', '=', userId)
			.execute();
		if (request !== undefined) {
			await writeAccountAuditLogInTransaction(
				trx,
				createAccountAdminAuditLogInput({
					action: enabled
						? ACCOUNT_AUDIT_ACTION_MAP.adminEmailVerificationBypass
						: ACCOUNT_AUDIT_ACTION_MAP.adminEmailVerificationRevoke,
					adminId,
					metadata: { enabled },
					request,
					targetId: userId,
					targetType: 'user',
				}),
				now
			);
		}

		return { status: 'ok' as const };
	});
}
