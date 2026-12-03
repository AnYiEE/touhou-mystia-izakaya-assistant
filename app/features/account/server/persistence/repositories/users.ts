import { type ExpressionBuilder, type Transaction, sql } from 'kysely';

import {
	EMAIL_VERIFICATION_FAILED_SEND_STATUSES,
	EMAIL_VERIFICATION_TOKEN_INVALIDATION_REASON_MAP,
	EMAIL_VERIFICATION_TOKEN_STATE_MAP,
	type TUserStatus,
} from '@/domain/account/contracts';

import type { TAdminEmailVerificationStatus } from '@/features/account/contracts';
import { getAccountDatabase } from '@/features/account/server/persistence/database';
import { enqueueSsoCallbacksForUserEventInTransaction } from '@/features/account/sso/server/persistence/callbackQueue';
import { deleteSsoUserClientGrantsForAccountDeletionInTransaction } from '@/features/account/sso/server/persistence/grants';
import { revokeUnusedSsoTicketsForUserInTransaction } from '@/features/account/sso/server/persistence/tickets';
import { deleteChallengesByUserIdInTransaction } from '@/features/account/webauthn/server/persistence/challenges';

import { normalizeDatabaseCount } from '@/infrastructure/database/queryValues';
import type {
	TDatabase,
	TSession,
	TSessionNew,
	TUser,
	TUserCredential,
	TUserCredentialNew,
	TUserNew,
	TUserUpdate,
	TUserWebauthnCredentialNew,
} from '@/infrastructure/database/schema';
import { escapeSqliteLikePattern } from '@/infrastructure/database/sqlite/queryValues';
import { TABLE_NAME_MAP } from '@/infrastructure/database/tableNames';

const TABLE_NAME = TABLE_NAME_MAP.user;
const CREDENTIAL_TABLE_NAME = TABLE_NAME_MAP.userCredential;
const SESSION_TABLE_NAME = TABLE_NAME_MAP.session;
const WEBAUTHN_CREDENTIAL_TABLE_NAME = TABLE_NAME_MAP.userWebauthnCredential;

type TUpdateActiveUserProfileResult =
	| { retryAfter: number; status: 'credential-locked' }
	| { status: 'credential-stale' }
	| { status: 'ok'; user: TUser }
	| { status: 'unauthorized' }
	| { status: 'username-conflict' };

type TUserInsertInput = Omit<TUserNew, 'nickname_normalized'>;

function getCredentialRetryAfter(lockedUntil: number, now: number) {
	return Math.ceil((lockedUntil - now) / 1000);
}

function checkUsernameUniqueConstraintError(error: unknown) {
	return (
		Error.isError(error) &&
		'code' in error &&
		(error as { code?: unknown }).code === 'SQLITE_CONSTRAINT_UNIQUE'
	);
}

function createNicknameNormalized(nickname: string | null | undefined) {
	return nickname === null || nickname === undefined
		? null
		: nickname.toLowerCase();
}

function createUserInsertRecord(user: TUserInsertInput) {
	return {
		...user,
		nickname_normalized: createNicknameNormalized(user.nickname),
	};
}

function assertStatusCanBeSetDirectly(status: TUserStatus) {
	if (status === 'deleted') {
		throw new Error('deleted-status-requires-delete-flow');
	}
}

export interface IListUsersOptions {
	excludeDeleted?: boolean;
	limit: number;
	offset: number;
	query?: string;
	sendStatus?: 'failed' | 'succeeded';
	status?: TUserStatus;
	verificationStatus?: TAdminEmailVerificationStatus;
}

export interface IListUsersResult {
	totalCount: number;
	users: TUser[];
}

export async function findUserById(id: TUser['id']) {
	const db = await getAccountDatabase();

	return (
		(await db
			.selectFrom(TABLE_NAME)
			.selectAll()
			.where('id', '=', id)
			.executeTakeFirst()) ?? null
	);
}

export async function findUserByUsernameNormalized(
	usernameNormalized: TUser['username_normalized']
) {
	const db = await getAccountDatabase();

	return (
		(await db
			.selectFrom(TABLE_NAME)
			.selectAll()
			.where('username_normalized', '=', usernameNormalized)
			.executeTakeFirst()) ?? null
	);
}

export async function findUserByVerifiedEmailNormalized(
	emailNormalized: string
) {
	const db = await getAccountDatabase();

	return (
		(await db
			.selectFrom(TABLE_NAME)
			.selectAll()
			.where('email_normalized', '=', emailNormalized)
			.executeTakeFirst()) ?? null
	);
}

export async function listUsersByIds(ids: Array<TUser['id']>) {
	const uniqueIds = [...new Set(ids)];
	if (uniqueIds.length === 0) {
		return [];
	}

	const db = await getAccountDatabase();
	const chunkSize = 500;
	const users: TUser[] = [];
	for (let index = 0; index < uniqueIds.length; index += chunkSize) {
		users.push(
			...(await db
				.selectFrom(TABLE_NAME)
				.selectAll()
				.where('id', 'in', uniqueIds.slice(index, index + chunkSize))
				.execute())
		);
	}

	return users;
}

export async function listUsers({
	excludeDeleted = false,
	limit,
	offset,
	query: searchQuery,
	sendStatus,
	status,
	verificationStatus,
}: IListUsersOptions): Promise<IListUsersResult> {
	const db = await getAccountDatabase();
	const trimmedSearchQuery = searchQuery?.trim();
	let usersQuery = db.selectFrom(TABLE_NAME).selectAll();
	let totalCountQuery = db
		.selectFrom(TABLE_NAME)
		.select((eb) => eb.fn.countAll<number>().as('total_count'));

	if (excludeDeleted) {
		usersQuery = usersQuery.where('status', '!=', 'deleted');
		totalCountQuery = totalCountQuery.where('status', '!=', 'deleted');
	}
	if (trimmedSearchQuery !== undefined && trimmedSearchQuery !== '') {
		const normalizedLikePattern = `%${escapeSqliteLikePattern(
			trimmedSearchQuery.toLowerCase()
		)}%`;
		usersQuery = usersQuery.where((eb) =>
			eb.or([
				sql<boolean>`${sql.ref('username_normalized')} like ${normalizedLikePattern} escape '\\'`,
				sql<boolean>`${sql.ref('nickname_normalized')} like ${normalizedLikePattern} escape '\\'`,
				sql<boolean>`${sql.ref('email_normalized')} like ${normalizedLikePattern} escape '\\'`,
				sql<boolean>`${sql.ref('email_pending_normalized')} like ${normalizedLikePattern} escape '\\'`,
				sql<boolean>`${sql.ref('id')} like ${normalizedLikePattern} escape '\\'`,
			])
		);
		totalCountQuery = totalCountQuery.where((eb) =>
			eb.or([
				sql<boolean>`${sql.ref('username_normalized')} like ${normalizedLikePattern} escape '\\'`,
				sql<boolean>`${sql.ref('nickname_normalized')} like ${normalizedLikePattern} escape '\\'`,
				sql<boolean>`${sql.ref('email_normalized')} like ${normalizedLikePattern} escape '\\'`,
				sql<boolean>`${sql.ref('email_pending_normalized')} like ${normalizedLikePattern} escape '\\'`,
				sql<boolean>`${sql.ref('id')} like ${normalizedLikePattern} escape '\\'`,
			])
		);
	}
	if (status !== undefined) {
		usersQuery = usersQuery.where('status', '=', status);
		totalCountQuery = totalCountQuery.where('status', '=', status);
	}
	if (verificationStatus !== undefined) {
		switch (verificationStatus) {
			case 'admin':
				usersQuery = usersQuery.where(
					'email_admin_bypass_at',
					'is not',
					null
				);
				totalCountQuery = totalCountQuery.where(
					'email_admin_bypass_at',
					'is not',
					null
				);
				break;
			case 'pending':
				usersQuery = usersQuery
					.where('email_pending_normalized', 'is not', null)
					.where('email_verified_at', 'is', null)
					.where('email_admin_bypass_at', 'is', null);
				totalCountQuery = totalCountQuery
					.where('email_pending_normalized', 'is not', null)
					.where('email_verified_at', 'is', null)
					.where('email_admin_bypass_at', 'is', null);
				break;
			case 'unverified':
				usersQuery = usersQuery
					.where('email_pending_normalized', 'is', null)
					.where('email_verified_at', 'is', null)
					.where('email_admin_bypass_at', 'is', null);
				totalCountQuery = totalCountQuery
					.where('email_pending_normalized', 'is', null)
					.where('email_verified_at', 'is', null)
					.where('email_admin_bypass_at', 'is', null);
				break;
			case 'verified':
				usersQuery = usersQuery
					.where('email_verified_at', 'is not', null)
					.where('email_admin_bypass_at', 'is', null);
				totalCountQuery = totalCountQuery
					.where('email_verified_at', 'is not', null)
					.where('email_admin_bypass_at', 'is', null);
				break;
		}
	}
	if (sendStatus !== undefined) {
		const sendCondition =
			sendStatus === 'succeeded'
				? (eb: ExpressionBuilder<TDatabase, 'users'>) =>
						eb.exists(
							eb
								.selectFrom('email_verification_sends as send')
								.select('send.id')
								.whereRef('send.user_id', '=', 'users.id')
								.where('send.status', '=', 'succeeded')
						)
				: (eb: ExpressionBuilder<TDatabase, 'users'>) =>
						eb.exists(
							eb
								.selectFrom('email_verification_sends as send')
								.select('send.id')
								.whereRef('send.user_id', '=', 'users.id')
								.where('send.status', 'in', [
									...EMAIL_VERIFICATION_FAILED_SEND_STATUSES,
								])
						);
		usersQuery = usersQuery.where(sendCondition);
		totalCountQuery = totalCountQuery.where(sendCondition);
	}

	const [users, totalCountRecord] = await Promise.all([
		usersQuery
			.orderBy('updated_at', 'desc')
			.orderBy('id', 'desc')
			.limit(limit)
			.offset(offset)
			.execute(),
		totalCountQuery.executeTakeFirstOrThrow(),
	]);

	return {
		totalCount: normalizeDatabaseCount(
			totalCountRecord.total_count,
			'invalid-user-count'
		),
		users,
	};
}

export async function createUser(user: TUserInsertInput) {
	const db = await getAccountDatabase();

	return db
		.insertInto(TABLE_NAME)
		.values(createUserInsertRecord(user))
		.returningAll()
		.executeTakeFirstOrThrow();
}

export async function createUserWithCredential(
	user: TUserInsertInput,
	credential: TUserCredentialNew
) {
	const db = await getAccountDatabase();

	return db.transaction().execute(async (trx) => {
		const record = await trx
			.insertInto(TABLE_NAME)
			.values(createUserInsertRecord(user))
			.onConflict((oc) => oc.column('username_normalized').doNothing())
			.returningAll()
			.executeTakeFirst();

		if (record === undefined) {
			return null;
		}

		await trx
			.insertInto(CREDENTIAL_TABLE_NAME)
			.values({ ...credential, user_id: record.id })
			.execute();

		return record;
	});
}

export async function createUserWithCredentialAndSession(
	user: TUserInsertInput,
	credential: TUserCredentialNew,
	session: TSessionNew,
	writeAuditLog?: (
		trx: Transaction<TDatabase>,
		now: number,
		user: TUser
	) => Promise<void>
) {
	const db = await getAccountDatabase();
	const now = Date.now();

	return db.transaction().execute(async (trx) => {
		const record = await trx
			.insertInto(TABLE_NAME)
			.values(createUserInsertRecord(user))
			.onConflict((oc) => oc.column('username_normalized').doNothing())
			.returningAll()
			.executeTakeFirst();

		if (record === undefined) {
			return null;
		}

		await trx
			.insertInto(CREDENTIAL_TABLE_NAME)
			.values({ ...credential, user_id: record.id })
			.execute();
		await trx
			.insertInto(SESSION_TABLE_NAME)
			.values({ ...session, user_id: record.id })
			.execute();
		await writeAuditLog?.(trx, now, record);

		return record;
	});
}

export async function createUserWithCredentialWebauthnAndSession(
	user: TUserInsertInput,
	credential: TUserCredentialNew,
	webauthnCredential: TUserWebauthnCredentialNew,
	session: TSessionNew,
	writeAuditLog?: (
		trx: Transaction<TDatabase>,
		now: number,
		user: TUser
	) => Promise<void>
) {
	const db = await getAccountDatabase();
	const now = Date.now();

	return db.transaction().execute(async (trx) => {
		const record = await trx
			.insertInto(TABLE_NAME)
			.values(createUserInsertRecord(user))
			.onConflict((oc) => oc.column('username_normalized').doNothing())
			.returningAll()
			.executeTakeFirst();

		if (record === undefined) {
			return null;
		}

		await trx
			.insertInto(CREDENTIAL_TABLE_NAME)
			.values({ ...credential, user_id: record.id })
			.execute();
		await trx
			.insertInto(WEBAUTHN_CREDENTIAL_TABLE_NAME)
			.values({ ...webauthnCredential, user_id: record.id })
			.execute();
		await trx
			.insertInto(SESSION_TABLE_NAME)
			.values({ ...session, user_id: record.id })
			.execute();
		await writeAuditLog?.(trx, now, record);

		return record;
	});
}

export async function updateUser(id: TUser['id'], user: TUserUpdate) {
	const db = await getAccountDatabase();
	const userUpdate: TUserUpdate =
		user.nickname === undefined
			? user
			: {
					...user,
					nickname_normalized: createNicknameNormalized(
						user.nickname
					),
				};

	const result = await db
		.updateTable(TABLE_NAME)
		.set(userUpdate)
		.where('id', '=', id)
		.executeTakeFirst();
	if (result.numUpdatedRows !== 1n) {
		throw new Error('user-not-found');
	}
}

export async function updateActiveUserProfile({
	credentialPasswordHash,
	nickname,
	now = Date.now(),
	oldNickname,
	oldUsername,
	session,
	userId,
	username,
	usernameNormalized,
	writeAuditLog,
}: {
	credentialPasswordHash?: TUserCredential['password_hash'];
	nickname?: TUser['nickname'];
	now?: number;
	oldNickname?: TUser['nickname'];
	oldUsername?: TUser['username'];
	session: Pick<TSession, 'id' | 'token_hash'>;
	userId: TUser['id'];
	username?: TUser['username'];
	usernameNormalized?: TUser['username_normalized'];
	writeAuditLog?: (
		trx: Transaction<TDatabase>,
		now: number,
		user: TUser
	) => Promise<void>;
}): Promise<TUpdateActiveUserProfileResult> {
	const db = await getAccountDatabase();

	return db.transaction().execute(async (trx) => {
		const sessionLockResult = await trx
			.updateTable(SESSION_TABLE_NAME)
			.set({ last_seen_at: sql<TSession['last_seen_at']>`last_seen_at` })
			.where('id', '=', session.id)
			.where('user_id', '=', userId)
			.where('token_hash', '=', session.token_hash)
			.executeTakeFirst();
		if (sessionLockResult.numUpdatedRows !== 1n) {
			return { status: 'unauthorized' };
		}

		if (credentialPasswordHash !== undefined) {
			const credential = await trx
				.selectFrom(CREDENTIAL_TABLE_NAME)
				.select(['locked_until', 'password_hash'])
				.where('user_id', '=', userId)
				.executeTakeFirst();
			if (credential === undefined) {
				throw new Error('credential-not-found');
			}
			if (credential.password_hash !== credentialPasswordHash) {
				return { status: 'credential-stale' };
			}
			if (
				credential.locked_until !== null &&
				credential.locked_until > now
			) {
				return {
					retryAfter: getCredentialRetryAfter(
						credential.locked_until,
						now
					),
					status: 'credential-locked',
				};
			}
		}

		if (usernameNormalized !== undefined) {
			const conflictingUser = await trx
				.selectFrom(TABLE_NAME)
				.select('id')
				.where('username_normalized', '=', usernameNormalized)
				.where('id', '!=', userId)
				.executeTakeFirst();
			if (conflictingUser !== undefined) {
				return { status: 'username-conflict' };
			}
		}

		if (credentialPasswordHash !== undefined) {
			const resetResult = await trx
				.updateTable(CREDENTIAL_TABLE_NAME)
				.set({
					failed_attempts: 0,
					locked_until: null,
					updated_at: now,
				})
				.where('user_id', '=', userId)
				.where('password_hash', '=', credentialPasswordHash)
				.where((eb) =>
					eb.or([
						eb('locked_until', 'is', null),
						eb('locked_until', '<=', now),
					])
				)
				.executeTakeFirst();
			if (resetResult.numUpdatedRows !== 1n) {
				return { status: 'credential-stale' };
			}
		}

		let updatedUser: TUser | undefined;
		try {
			updatedUser = await trx
				.updateTable(TABLE_NAME)
				.set({
					...(nickname === undefined
						? {}
						: {
								nickname,
								nickname_normalized:
									createNicknameNormalized(nickname),
							}),
					updated_at: now,
					...(username === undefined ? {} : { username }),
					...(usernameNormalized === undefined
						? {}
						: { username_normalized: usernameNormalized }),
				})
				.where('id', '=', userId)
				.where('status', '=', 'active')
				.returningAll()
				.executeTakeFirst();
		} catch (error) {
			if (checkUsernameUniqueConstraintError(error)) {
				return { status: 'username-conflict' };
			}

			throw error;
		}

		if (updatedUser === undefined) {
			const currentUser = await trx
				.selectFrom(TABLE_NAME)
				.select(['id', 'status'])
				.where('id', '=', userId)
				.executeTakeFirst();
			if (currentUser === undefined) {
				throw new Error('user-not-found');
			}
			if (currentUser.status !== 'active') {
				throw new Error('invalid-user-status');
			}

			throw new Error('profile-update-conflict');
		}

		await enqueueSsoCallbacksForUserEventInTransaction(
			trx,
			userId,
			{
				event: 'user_profile_updated',
				metadata: {
					new_nickname: updatedUser.nickname,
					new_username: updatedUser.username,
					...(oldNickname === undefined
						? {}
						: { old_nickname: oldNickname }),
					...(oldUsername === undefined
						? {}
						: { old_username: oldUsername }),
				},
			},
			now
		);
		await writeAuditLog?.(trx, now, updatedUser);

		return { status: 'ok', user: updatedUser };
	});
}

export async function setUserStatusIfCurrentStatusWithAudit(
	id: TUser['id'],
	currentStatus: TUserStatus,
	nextStatus: TUserStatus,
	deleteSessions: boolean,
	writeAuditLog: (trx: Transaction<TDatabase>, now: number) => Promise<void>
) {
	assertStatusCanBeSetDirectly(nextStatus);

	const db = await getAccountDatabase();
	const now = Date.now();
	const userUpdate = {
		deleted_at: null,
		status: nextStatus,
		updated_at: now,
	} satisfies TUserUpdate;

	return db.transaction().execute(async (trx) => {
		const result = await trx
			.updateTable(TABLE_NAME)
			.set(userUpdate)
			.where('id', '=', id)
			.where('status', '=', currentStatus)
			.executeTakeFirst();
		if (result.numUpdatedRows !== 1n) {
			return false;
		}

		if (deleteSessions) {
			await trx
				.deleteFrom(SESSION_TABLE_NAME)
				.where('user_id', '=', id)
				.execute();
		}
		await writeAuditLog(trx, now);

		return true;
	});
}

export async function setUserStatus(id: TUser['id'], status: TUserStatus) {
	assertStatusCanBeSetDirectly(status);

	const now = Date.now();
	await updateUser(id, { deleted_at: null, status, updated_at: now });
}

export async function setUserStatusIfCurrentStatus(
	id: TUser['id'],
	currentStatus: TUserStatus,
	nextStatus: TUserStatus,
	deleteSessions = false
) {
	assertStatusCanBeSetDirectly(nextStatus);

	const db = await getAccountDatabase();
	const now = Date.now();
	const userUpdate = {
		deleted_at: null,
		status: nextStatus,
		updated_at: now,
	} satisfies TUserUpdate;

	if (!deleteSessions) {
		const result = await db
			.updateTable(TABLE_NAME)
			.set(userUpdate)
			.where('id', '=', id)
			.where('status', '=', currentStatus)
			.executeTakeFirst();

		return result.numUpdatedRows === 1n;
	}

	return db.transaction().execute(async (trx) => {
		const result = await trx
			.updateTable(TABLE_NAME)
			.set(userUpdate)
			.where('id', '=', id)
			.where('status', '=', currentStatus)
			.executeTakeFirst();
		if (result.numUpdatedRows !== 1n) {
			return false;
		}

		await trx
			.deleteFrom(SESSION_TABLE_NAME)
			.where('user_id', '=', id)
			.execute();

		return true;
	});
}

export async function deleteActiveUserIfSessionCurrentWithAudit(
	id: TUser['id'],
	session: Pick<TSession, 'id' | 'token_hash'>,
	writeAuditLog: (trx: Transaction<TDatabase>, now: number) => Promise<void>
) {
	const db = await getAccountDatabase();

	return db.transaction().execute(async (trx) => {
		const user = await trx
			.selectFrom(TABLE_NAME)
			.select(['state_epoch', 'status'])
			.where('id', '=', id)
			.executeTakeFirst();
		if (user?.status !== 'active') {
			return { status: 'unauthorized' as const };
		}
		if (
			!Number.isSafeInteger(user.state_epoch) ||
			user.state_epoch < 0 ||
			user.state_epoch >= Number.MAX_SAFE_INTEGER
		) {
			throw new Error('invalid-user-state-epoch');
		}

		const lockResult = await trx
			.updateTable(TABLE_NAME)
			.set({ updated_at: sql<TUser['updated_at']>`updated_at` })
			.where('id', '=', id)
			.where('status', '=', 'active')
			.where('state_epoch', '=', user.state_epoch)
			.executeTakeFirst();
		if (lockResult.numUpdatedRows !== 1n) {
			return { status: 'unauthorized' as const };
		}

		const currentSession = await trx
			.selectFrom(SESSION_TABLE_NAME)
			.select('id')
			.where('id', '=', session.id)
			.where('user_id', '=', id)
			.where('token_hash', '=', session.token_hash)
			.executeTakeFirst();
		if (currentSession === undefined) {
			return { status: 'unauthorized' as const };
		}

		const now = Date.now();
		const deleteResult = await trx
			.updateTable(TABLE_NAME)
			.set({
				deleted_at: now,
				email_pending: null,
				email_pending_normalized: null,
				email_token_hash: null,
				email_token_invalidated_reason: sql<
					TUser['email_token_invalidated_reason']
				>`
					case
						when email_token_state = ${EMAIL_VERIFICATION_TOKEN_STATE_MAP.pending}
							then ${EMAIL_VERIFICATION_TOKEN_INVALIDATION_REASON_MAP.accountDeleted}
						else email_token_invalidated_reason
					end
				`,
				email_token_state: sql<TUser['email_token_state']>`
					case
						when email_token_state = ${EMAIL_VERIFICATION_TOKEN_STATE_MAP.pending}
							then ${EMAIL_VERIFICATION_TOKEN_STATE_MAP.invalidated}
						else email_token_state
					end
				`,
				email_token_updated_at: sql<TUser['email_token_updated_at']>`
					case
						when email_token_state = ${EMAIL_VERIFICATION_TOKEN_STATE_MAP.pending}
							then ${now}
						else email_token_updated_at
					end
				`,
				email_verification_revision: sql<
					TUser['email_verification_revision']
				>`email_verification_revision + 1`,
				password_reset_email_normalized: null,
				password_reset_expires_at: null,
				password_reset_requested_at: null,
				password_reset_token_hash: null,
				state_epoch: sql<TUser['state_epoch']>`state_epoch + 1`,
				status: 'deleted',
				updated_at: now,
			})
			.where('id', '=', id)
			.where('status', '=', 'active')
			.where('state_epoch', '=', user.state_epoch)
			.executeTakeFirst();
		if (deleteResult.numUpdatedRows !== 1n) {
			throw new Error('account-delete-lock-lost');
		}

		await trx
			.deleteFrom(SESSION_TABLE_NAME)
			.where('user_id', '=', id)
			.execute();

		await deleteChallengesByUserIdInTransaction(trx, id);
		await enqueueSsoCallbacksForUserEventInTransaction(
			trx,
			id,
			{ event: 'user_deleted' },
			now
		);
		await deleteSsoUserClientGrantsForAccountDeletionInTransaction(
			trx,
			id,
			now
		);
		await revokeUnusedSsoTicketsForUserInTransaction(
			trx,
			id,
			'user-account-deleted',
			now
		);
		await writeAuditLog(trx, now);

		return { status: 'ok' as const };
	});
}

export async function disableUserWithSsoCallbacks(id: TUser['id']) {
	const db = await getAccountDatabase();
	const now = Date.now();
	const userUpdate = {
		deleted_at: null,
		email_pending: null,
		email_pending_normalized: null,
		email_token_invalidated_reason: sql<
			TUser['email_token_invalidated_reason']
		>`
			case
				when email_token_state = 'pending' then 'account-disabled'
				else email_token_invalidated_reason
			end
		`,
		email_token_state: sql<TUser['email_token_state']>`
			case
				when email_token_state = 'pending' then 'invalidated'
				else email_token_state
			end
		`,
		email_token_updated_at: sql<TUser['email_token_updated_at']>`
			case
				when email_token_state = 'pending' then ${now}
				else email_token_updated_at
			end
		`,
		email_verification_revision: sql<
			TUser['email_verification_revision']
		>`email_verification_revision + 1`,
		password_reset_email_normalized: null,
		password_reset_expires_at: null,
		password_reset_requested_at: null,
		password_reset_token_hash: null,
		status: 'disabled' as const,
		updated_at: now,
	};

	return db.transaction().execute(async (trx) => {
		const result = await trx
			.updateTable(TABLE_NAME)
			.set(userUpdate)
			.where('id', '=', id)
			.where('status', '=', 'active')
			.executeTakeFirst();
		if (result.numUpdatedRows !== 1n) {
			return false;
		}

		await enqueueSsoCallbacksForUserEventInTransaction(
			trx,
			id,
			{ event: 'user_disabled' },
			now
		);

		return true;
	});
}

export async function disableUserWithSsoCallbacksAndAudit(
	id: TUser['id'],
	writeAuditLog: (trx: Transaction<TDatabase>, now: number) => Promise<void>
) {
	const db = await getAccountDatabase();
	const now = Date.now();
	const userUpdate = {
		deleted_at: null,
		email_pending: null,
		email_pending_normalized: null,
		email_token_invalidated_reason: sql<
			TUser['email_token_invalidated_reason']
		>`
			case
				when email_token_state = 'pending' then 'account-disabled'
				else email_token_invalidated_reason
			end
		`,
		email_token_state: sql<TUser['email_token_state']>`
			case
				when email_token_state = 'pending' then 'invalidated'
				else email_token_state
			end
		`,
		email_token_updated_at: sql<TUser['email_token_updated_at']>`
			case
				when email_token_state = 'pending' then ${now}
				else email_token_updated_at
			end
		`,
		email_verification_revision: sql<
			TUser['email_verification_revision']
		>`email_verification_revision + 1`,
		password_reset_email_normalized: null,
		password_reset_expires_at: null,
		password_reset_requested_at: null,
		password_reset_token_hash: null,
		status: 'disabled' as const,
		updated_at: now,
	};

	return db.transaction().execute(async (trx) => {
		const result = await trx
			.updateTable(TABLE_NAME)
			.set(userUpdate)
			.where('id', '=', id)
			.where('status', '=', 'active')
			.executeTakeFirst();
		if (result.numUpdatedRows !== 1n) {
			return false;
		}

		await enqueueSsoCallbacksForUserEventInTransaction(
			trx,
			id,
			{ event: 'user_disabled' },
			now
		);
		await writeAuditLog(trx, now);

		return true;
	});
}

export async function incrementStateEpoch(id: TUser['id']) {
	const db = await getAccountDatabase();
	const record = await db
		.updateTable(TABLE_NAME)
		.set(({ eb, ref }) => ({
			state_epoch: eb(ref('state_epoch'), '+', 1),
			updated_at: Date.now(),
		}))
		.where('id', '=', id)
		.returning('state_epoch')
		.executeTakeFirst();

	if (record === undefined) {
		throw new Error('user-not-found');
	}

	return record.state_epoch;
}
