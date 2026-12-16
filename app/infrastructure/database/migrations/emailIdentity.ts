import { type Kysely, sql } from 'kysely';

import { CLEARED_VERIFIED_EMAIL } from '@/domain/account/emailReset';

import type { TDatabase } from '@/infrastructure/database/schema';
import { sqliteEmailIdentity } from '@/infrastructure/database/sqlite/emailIdentity';
import { TABLE_NAME_MAP } from '@/infrastructure/database/tableNames';

const EMAIL_IDENTITY_INDEX_NAME = 'users_email_identity_unique_index';
const SEND_IDENTITY_INDEX_NAME =
	'email_verification_sends_identity_requested_at_index';

function normalizeIndexSql(statement: string) {
	return statement.trim().toLowerCase().replaceAll(/\s+/gu, ' ');
}

export async function migrateEmailIdentity(database: Kysely<TDatabase>) {
	const emailIdentity = sqliteEmailIdentity(sql.ref('email_normalized'));
	// Index the expression so writes by an older process also enforce identity uniqueness.
	const uniqueIndex = sql`
		create unique index ${sql.ref(EMAIL_IDENTITY_INDEX_NAME)}
		on ${sql.table(TABLE_NAME_MAP.user)} (${emailIdentity})
	`;
	await database.transaction().execute(async (trx) => {
		// Acquire the SQLite write lock before inspecting the migration marker.
		await trx
			.updateTable(TABLE_NAME_MAP.user)
			.set({ email_normalized: null })
			.where(sql<boolean>`0`)
			.execute();
		const index = await sql<{ sql: string }>`
			select sql from sqlite_master
			where type = 'index' and name = ${EMAIL_IDENTITY_INDEX_NAME}
		`.execute(trx);
		const [installedIndex] = index.rows;
		if (
			installedIndex !== undefined &&
			normalizeIndexSql(installedIndex.sql) ===
				normalizeIndexSql(uniqueIndex.compile(trx).sql)
		) {
			return;
		}

		const bindings = trx
			.selectFrom(TABLE_NAME_MAP.user)
			.select(['id', 'email'])
			.select(
				sql<number>`row_number() over (
					partition by ${emailIdentity}
					order by email_verified_at is null, email_verified_at, created_at, id
				)`.as('binding_rank')
			)
			.where('email_normalized', 'is not', null)
			.as('bindings');
		const duplicates = await trx
			.selectFrom(bindings)
			.select(['id', 'email'])
			.where('binding_rank', '>', 1)
			.execute();
		const now = Date.now();
		for (const { email, id } of duplicates) {
			await trx
				.updateTable(TABLE_NAME_MAP.user)
				.set(({ eb, ref }) => ({
					...CLEARED_VERIFIED_EMAIL,
					email_verification_revision: eb(
						ref('email_verification_revision'),
						'+',
						1
					),
					updated_at: now,
				}))
				.where('id', '=', id)
				.execute();
			await trx
				.insertInto(TABLE_NAME_MAP.accountAuditLog)
				.values({
					action: 'email-verification-alias-conflict-revoked',
					actor_id: null,
					actor_type: 'system',
					created_at: now,
					metadata_json: JSON.stringify({ revoked_email: email }),
					scope: 'account',
					target_id: id,
					target_type: 'user',
				})
				.execute();
		}

		await trx.schema
			.dropIndex(EMAIL_IDENTITY_INDEX_NAME)
			.ifExists()
			.execute();
		await uniqueIndex.execute(trx);
		await trx.schema
			.dropIndex(SEND_IDENTITY_INDEX_NAME)
			.ifExists()
			.execute();
		await sql`
			create index ${sql.ref(SEND_IDENTITY_INDEX_NAME)}
			on ${sql.table(TABLE_NAME_MAP.emailVerificationSend)} (${emailIdentity}, requested_at)
		`.execute(trx);
	});
}
