import { type Kysely, type Transaction, sql } from 'kysely';

import {
	EMAIL_VERIFICATION_FAILED_SEND_STATUSES,
	EMAIL_VERIFICATION_SEND_STATUS_MAP,
} from '@/domain/account/contracts';

import {
	EMAIL_VERIFICATION_COOLDOWN_SEND_STATUSES,
	EMAIL_VERIFICATION_SEND_PENDING_STALE_MS,
	EMAIL_VERIFICATION_WAITING_SEND_STATUSES,
} from '@/features/account/emailVerification/contracts';
import { getAccountDatabase } from '@/features/account/server/persistence/database';

import { EMAIL_VERIFICATION_POLICY_KEY } from '@/infrastructure/database/migrations/emailVerification';
import type {
	TDatabase,
	TEmailVerificationPolicy,
	TEmailVerificationSend,
	TUser,
} from '@/infrastructure/database/schema';
import { sqliteEmailIdentity } from '@/infrastructure/database/sqlite/emailIdentity';
import { TABLE_NAME_MAP } from '@/infrastructure/database/tableNames';

type TQueryExecutor = Kysely<TDatabase> | Transaction<TDatabase>;

const USER_TABLE_NAME = TABLE_NAME_MAP.user;
const SEND_TABLE_NAME = TABLE_NAME_MAP.emailVerificationSend;
const POLICY_TABLE_NAME = TABLE_NAME_MAP.emailVerificationPolicy;

const EMAIL_VERIFICATION_TARGET_COOLDOWN_SEND_STATUSES =
	EMAIL_VERIFICATION_WAITING_SEND_STATUSES;

export async function findUserByVerifiedEmailNormalizedInTransaction(
	trx: TQueryExecutor,
	emailNormalized: string
) {
	return (
		(await trx
			.selectFrom(USER_TABLE_NAME)
			.selectAll()
			.where(
				sqliteEmailIdentity(sql.ref('email_normalized')),
				'=',
				emailNormalized
			)
			.executeTakeFirst()) ?? null
	);
}

export async function findUserByEmailTokenHashInTransaction(
	trx: TQueryExecutor,
	tokenHash: string
) {
	return (
		(await trx
			.selectFrom(USER_TABLE_NAME)
			.selectAll()
			.where('email_token_hash', '=', tokenHash)
			.executeTakeFirst()) ?? null
	);
}

export async function getEmailVerificationPolicyInTransaction(
	trx: TQueryExecutor
): Promise<TEmailVerificationPolicy> {
	const policy = await trx
		.selectFrom(POLICY_TABLE_NAME)
		.selectAll()
		.where('key', '=', EMAIL_VERIFICATION_POLICY_KEY)
		.executeTakeFirst();
	if (policy !== undefined) {
		return policy;
	}

	await trx
		.insertInto(POLICY_TABLE_NAME)
		.values({
			enabled: 0,
			key: EMAIL_VERIFICATION_POLICY_KEY,
			revision: 0,
			updated_at: Date.now(),
			updated_by_admin: null,
		})
		.onConflict((conflict) => conflict.column('key').doNothing())
		.execute();

	return trx
		.selectFrom(POLICY_TABLE_NAME)
		.selectAll()
		.where('key', '=', EMAIL_VERIFICATION_POLICY_KEY)
		.executeTakeFirstOrThrow();
}

export async function getLatestUserEmailVerificationSendForUserInTransaction(
	trx: TQueryExecutor,
	userId: TUser['id']
) {
	return (
		(await trx
			.selectFrom(SEND_TABLE_NAME)
			.selectAll()
			.where('user_id', '=', userId)
			.where('source', '=', 'user')
			.orderBy('requested_at', 'desc')
			.orderBy('id', 'desc')
			.limit(1)
			.executeTakeFirst()) ?? null
	);
}

export async function getLatestEmailVerificationSendForTargetInTransaction(
	trx: TQueryExecutor,
	emailNormalized: string
) {
	const send = await trx
		.selectFrom(SEND_TABLE_NAME)
		.select('requested_at')
		.where(
			sqliteEmailIdentity(sql.ref('email_normalized')),
			'=',
			emailNormalized
		)
		.where('source', '=', 'user')
		.where('status', 'in', [
			...EMAIL_VERIFICATION_TARGET_COOLDOWN_SEND_STATUSES,
		])
		.orderBy('requested_at', 'desc')
		.executeTakeFirst();

	return send?.requested_at ?? null;
}

export async function listEmailVerificationSendsForUserInTransaction(
	trx: TQueryExecutor,
	userId: TUser['id'],
	limit = 20
) {
	return trx
		.selectFrom(SEND_TABLE_NAME)
		.selectAll()
		.where('user_id', '=', userId)
		.orderBy('requested_at', 'desc')
		.orderBy('id', 'desc')
		.limit(limit)
		.execute();
}

export async function listLatestEmailVerificationSendMapsForUsersInTransaction(
	trx: TQueryExecutor,
	userIds: ReadonlyArray<TUser['id']>
) {
	if (userIds.length === 0) {
		return {
			latestByUser: new Map<string, TEmailVerificationSend>(),
			latestUserByUser: new Map<string, TEmailVerificationSend>(),
		};
	}

	const createLatestQuery = (source?: TEmailVerificationSend['source']) => {
		let rankedQuery = trx
			.selectFrom(SEND_TABLE_NAME)
			.selectAll()
			.select((eb) =>
				sql<number>`
					row_number() over (
						partition by ${eb.ref('user_id')}
						order by ${eb.ref('requested_at')} desc, ${eb.ref('id')} desc
					)
				`.as('row_number')
			)
			.where('user_id', 'in', [...userIds]);
		if (source !== undefined) {
			rankedQuery = rankedQuery.where('source', '=', source);
		}

		return trx
			.selectFrom(rankedQuery.as('ranked_sends'))
			.selectAll()
			.where('row_number', '=', 1);
	};
	const [latestRows, latestUserRows] = await Promise.all([
		createLatestQuery().execute(),
		createLatestQuery('user').execute(),
	]);
	const latestByUser = new Map<string, TEmailVerificationSend>();
	const latestUserByUser = new Map<string, TEmailVerificationSend>();
	for (const { row_number: _rowNumber, ...row } of latestRows) {
		latestByUser.set(row.user_id, row);
	}
	for (const { row_number: _rowNumber, ...row } of latestUserRows) {
		latestUserByUser.set(row.user_id, row);
	}

	return { latestByUser, latestUserByUser };
}

export async function getEmailVerificationSendRateSnapshotInTransaction(
	trx: TQueryExecutor,
	{
		emailNormalized,
		now,
		rollingWindowMs,
		userId,
	}: {
		emailNormalized: string;
		now: number;
		rollingWindowMs: number;
		userId: TUser['id'];
	}
) {
	const [latestAccountSend, latestTargetSend, rollingCountRecord, sending] =
		await Promise.all([
			trx
				.selectFrom(SEND_TABLE_NAME)
				.select('requested_at')
				.where('user_id', '=', userId)
				.where('source', '=', 'user')
				.where('status', 'in', [
					...EMAIL_VERIFICATION_COOLDOWN_SEND_STATUSES,
				])
				.orderBy('requested_at', 'desc')
				.executeTakeFirst(),
			trx
				.selectFrom(SEND_TABLE_NAME)
				.select('requested_at')
				.where(
					sqliteEmailIdentity(sql.ref('email_normalized')),
					'=',
					emailNormalized
				)
				.where('source', '=', 'user')
				.where('status', 'in', [
					...EMAIL_VERIFICATION_TARGET_COOLDOWN_SEND_STATUSES,
				])
				.orderBy('requested_at', 'desc')
				.executeTakeFirst(),
			trx
				.selectFrom(SEND_TABLE_NAME)
				.select((eb) => eb.fn.countAll<number>().as('count'))
				.where('user_id', '=', userId)
				.where('source', '=', 'user')
				.where('requested_at', '>=', now - rollingWindowMs)
				.where('status', 'in', [
					...EMAIL_VERIFICATION_COOLDOWN_SEND_STATUSES,
				])
				.executeTakeFirst(),
			trx
				.selectFrom(SEND_TABLE_NAME)
				.select('requested_at')
				.where('user_id', '=', userId)
				.where('source', '=', 'user')
				.where(
					'status',
					'=',
					EMAIL_VERIFICATION_SEND_STATUS_MAP.pending
				)
				.where(
					'requested_at',
					'>=',
					now - EMAIL_VERIFICATION_SEND_PENDING_STALE_MS
				)
				.orderBy('requested_at', 'desc')
				.executeTakeFirst(),
		]);

	return {
		isSending: sending !== undefined,
		latestAccountSendAt: latestAccountSend?.requested_at ?? null,
		latestTargetSendAt: latestTargetSend?.requested_at ?? null,
		rollingCount: rollingCountRecord?.count ?? 0,
	};
}

export async function recoverStaleEmailVerificationSends(
	trx: TQueryExecutor,
	now: number
) {
	const staleSend = await trx
		.selectFrom(SEND_TABLE_NAME)
		.select('id')
		.where('status', '=', EMAIL_VERIFICATION_SEND_STATUS_MAP.pending)
		.where(
			'requested_at',
			'<=',
			now - EMAIL_VERIFICATION_SEND_PENDING_STALE_MS
		)
		.limit(1)
		.executeTakeFirst();
	if (staleSend === undefined) {
		return;
	}
	await trx
		.updateTable(SEND_TABLE_NAME)
		.set({
			completed_at: now,
			error_code: 'stale-pending',
			status: EMAIL_VERIFICATION_SEND_STATUS_MAP.unknownError,
		})
		.where('status', '=', EMAIL_VERIFICATION_SEND_STATUS_MAP.pending)
		.where(
			'requested_at',
			'<=',
			now - EMAIL_VERIFICATION_SEND_PENDING_STALE_MS
		)
		.execute();
}

export async function cleanupEmailVerificationSends({
	before,
	maxRows,
}: {
	before: number;
	maxRows: number;
}) {
	const db = await getAccountDatabase();
	const deletedByAge = await db
		.deleteFrom(SEND_TABLE_NAME)
		.where('requested_at', '<', before)
		.executeTakeFirst()
		.then((result) => Number(result.numDeletedRows));
	const cutoff = await db
		.selectFrom(SEND_TABLE_NAME)
		.select(['id', 'requested_at'])
		.orderBy('requested_at', 'desc')
		.orderBy('id', 'desc')
		.offset(maxRows)
		.limit(1)
		.executeTakeFirst();
	let deletedByCap = 0;
	if (cutoff !== undefined) {
		const result = await db
			.deleteFrom(SEND_TABLE_NAME)
			.where((eb) =>
				eb.or([
					eb('requested_at', '<', cutoff.requested_at),
					eb.and([
						eb('requested_at', '=', cutoff.requested_at),
						eb('id', '<=', cutoff.id),
					]),
				])
			)
			.executeTakeFirst();
		deletedByCap = Number(result.numDeletedRows);
	}

	return { deletedByAge, deletedByCap };
}

export async function lockUserForUpdateInTransaction(
	trx: Transaction<TDatabase>,
	userId: TUser['id']
) {
	const result = await trx
		.updateTable(USER_TABLE_NAME)
		.set({ updated_at: sql<TUser['updated_at']>`updated_at` })
		.where('id', '=', userId)
		.executeTakeFirst();
	if (result.numUpdatedRows !== 1n) {
		return null;
	}

	return (
		(await trx
			.selectFrom(USER_TABLE_NAME)
			.selectAll()
			.where('id', '=', userId)
			.executeTakeFirst()) ?? null
	);
}

export async function getEmailVerificationAdminMetrics() {
	const db = await getAccountDatabase();
	const [
		policy,
		unverifiedRecord,
		verifiedRecord,
		pendingRecord,
		adminBypassRecord,
		failedSendRecord,
	] = await Promise.all([
		getEmailVerificationPolicyInTransaction(db),
		db
			.selectFrom(USER_TABLE_NAME)
			.select((eb) => eb.fn.countAll<number>().as('count'))
			.where('status', '!=', 'deleted')
			.where('email_pending_normalized', 'is', null)
			.where('email_verified_at', 'is', null)
			.where('email_admin_bypass_at', 'is', null)
			.executeTakeFirstOrThrow(),
		db
			.selectFrom(USER_TABLE_NAME)
			.select((eb) => eb.fn.countAll<number>().as('count'))
			.where('status', '!=', 'deleted')
			.where('email_verified_at', 'is not', null)
			.where('email_admin_bypass_at', 'is', null)
			.executeTakeFirstOrThrow(),
		db
			.selectFrom(USER_TABLE_NAME)
			.select((eb) => eb.fn.countAll<number>().as('count'))
			.where('status', '!=', 'deleted')
			.where('email_pending_normalized', 'is not', null)
			.where('email_verified_at', 'is', null)
			.where('email_admin_bypass_at', 'is', null)
			.executeTakeFirstOrThrow(),
		db
			.selectFrom(USER_TABLE_NAME)
			.select((eb) => eb.fn.countAll<number>().as('count'))
			.where('status', '!=', 'deleted')
			.where('email_admin_bypass_at', 'is not', null)
			.executeTakeFirstOrThrow(),
		db
			.selectFrom(SEND_TABLE_NAME)
			.select((eb) => eb.fn.countAll<number>().as('count'))
			.where('status', 'in', [...EMAIL_VERIFICATION_FAILED_SEND_STATUSES])
			.where(
				'user_id',
				'not in',
				db
					.selectFrom(USER_TABLE_NAME)
					.select('id')
					.where('status', '=', 'deleted')
			)
			.executeTakeFirstOrThrow(),
	]);

	return {
		adminBypassCount: adminBypassRecord.count,
		enabled: policy.enabled === 1,
		failedSendCount: failedSendRecord.count,
		pendingCount: pendingRecord.count,
		unverifiedCount: unverifiedRecord.count,
		verifiedCount: verifiedRecord.count,
	};
}

export async function setEmailVerificationEnabled({
	adminId,
	enabled,
	now,
	writeAuditLog,
}: {
	adminId: string | null;
	now: number;
	enabled: boolean;
	writeAuditLog?: (
		trx: Transaction<TDatabase>,
		policy: TEmailVerificationPolicy,
		now: number
	) => Promise<void>;
}) {
	const db = await getAccountDatabase();

	return db.transaction().execute(async (trx) => {
		await getEmailVerificationPolicyInTransaction(trx);
		const policy = await trx
			.updateTable(POLICY_TABLE_NAME)
			.set(({ eb, ref }) => ({
				enabled: enabled ? 1 : 0,
				revision: eb(ref('revision'), '+', 1),
				updated_at: now,
				updated_by_admin: adminId,
			}))
			.where('key', '=', EMAIL_VERIFICATION_POLICY_KEY)
			.returningAll()
			.executeTakeFirstOrThrow();
		await writeAuditLog?.(trx, policy, now);

		return policy;
	});
}
