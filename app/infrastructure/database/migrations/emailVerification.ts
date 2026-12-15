import { type Kysely } from 'kysely';

import {
	EMAIL_VERIFICATION_SEND_PURPOSE_MAP,
	EMAIL_VERIFICATION_SEND_SOURCE_MAP,
	EMAIL_VERIFICATION_SEND_STATUS_MAP,
} from '@/domain/account/contracts';

import type { TDatabase } from '@/infrastructure/database/schema';
import { addMissingSqliteColumn } from '@/infrastructure/database/sqlite/migrationColumns';
import { getTableColumns } from '@/infrastructure/database/sqlite/tableIntrospection';
import { TABLE_NAME_MAP } from '@/infrastructure/database/tableNames';

export const EMAIL_VERIFICATION_POLICY_KEY = 'global';

export async function migrateEmailVerificationTables(
	database: Kysely<TDatabase>
) {
	await database.schema
		.createTable(TABLE_NAME_MAP.emailVerificationBlockedDomain)
		.ifNotExists()
		.addColumn('domain', 'text', (col) => col.notNull().primaryKey())
		.addColumn('blocked', 'integer', (col) => col.notNull().defaultTo(1))
		.addColumn('revision', 'integer', (col) => col.notNull().defaultTo(1))
		.execute();

	const domainTable = TABLE_NAME_MAP.emailVerificationBlockedDomain;
	const columns = await getTableColumns(database, domainTable);
	for (const column of ['blocked', 'revision']) {
		if (!columns.includes(column)) {
			await addMissingSqliteColumn(database, domainTable, column, {
				dataType: 'integer',
				defaultTo: 1,
				notNull: true,
			});
		}
	}

	await database.schema
		.createTable(TABLE_NAME_MAP.emailVerificationSend)
		.ifNotExists()
		.addColumn('id', 'integer', (col) => col.primaryKey().autoIncrement())
		.addColumn('user_id', 'text', (col) =>
			col
				.notNull()
				.references(`${TABLE_NAME_MAP.user}.id`)
				.onDelete('cascade')
		)
		.addColumn('email', 'text', (col) => col.notNull())
		.addColumn('email_normalized', 'text', (col) => col.notNull())
		.addColumn('locale', 'text', (col) => col.notNull().defaultTo('zh-CN'))
		.addColumn('provider', 'text', (col) =>
			col.notNull().defaultTo('aliyun')
		)
		.addColumn('purpose', 'text', (col) =>
			col.notNull().defaultTo(EMAIL_VERIFICATION_SEND_PURPOSE_MAP.bind)
		)
		.addColumn('source', 'text', (col) =>
			col.notNull().defaultTo(EMAIL_VERIFICATION_SEND_SOURCE_MAP.user)
		)
		.addColumn('status', 'text', (col) =>
			col.notNull().defaultTo(EMAIL_VERIFICATION_SEND_STATUS_MAP.pending)
		)
		.addColumn('requested_at', 'integer', (col) => col.notNull())
		.addColumn('completed_at', 'integer')
		.addColumn('request_id', 'text')
		.addColumn('provider_event_id', 'text')
		.addColumn('error_code', 'text')
		.execute();

	await database.schema
		.createTable(TABLE_NAME_MAP.emailVerificationPolicy)
		.ifNotExists()
		.addColumn('key', 'text', (col) => col.notNull().primaryKey())
		.addColumn('enabled', 'integer', (col) => col.notNull().defaultTo(0))
		.addColumn('revision', 'integer', (col) => col.notNull().defaultTo(0))
		.addColumn('updated_at', 'integer', (col) => col.notNull())
		.addColumn('updated_by_admin', 'text')
		.execute();

	await database
		.insertInto(TABLE_NAME_MAP.emailVerificationPolicy)
		.values({
			enabled: 0,
			key: EMAIL_VERIFICATION_POLICY_KEY,
			revision: 0,
			updated_at: Date.now(),
			updated_by_admin: null,
		})
		.onConflict((conflict) => conflict.column('key').doNothing())
		.execute();

	await database.schema
		.createIndex('email_verification_sends_user_requested_at_index')
		.ifNotExists()
		.on(TABLE_NAME_MAP.emailVerificationSend)
		.columns(['user_id', 'requested_at'])
		.execute();

	await database.schema
		.createIndex('email_verification_sends_email_requested_at_index')
		.ifNotExists()
		.on(TABLE_NAME_MAP.emailVerificationSend)
		.columns(['email_normalized', 'requested_at'])
		.execute();

	await database.schema
		.createIndex('email_verification_sends_status_requested_at_index')
		.ifNotExists()
		.on(TABLE_NAME_MAP.emailVerificationSend)
		.columns(['status', 'requested_at'])
		.execute();
}
