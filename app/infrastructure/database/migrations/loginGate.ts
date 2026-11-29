import { type Kysely, sql } from 'kysely';

import {
	LOGIN_GATE_DEFAULT_WINDOW_SECONDS,
	LOGIN_GATE_LIMIT_MAX,
	LOGIN_GATE_MODULE_KEYS,
	LOGIN_GATE_WINDOW_SECONDS_MAX,
	LOGIN_GATE_WINDOW_SECONDS_MIN,
} from '@/domain/loginGate/registry';

import type { TDatabase } from '@/infrastructure/database/schema';
import { TABLE_NAME_MAP } from '@/infrastructure/database/tableNames';

export async function migrateLoginGateTables(database: Kysely<TDatabase>) {
	await database.transaction().execute(async (transaction) => {
		await transaction.schema
			.createTable(TABLE_NAME_MAP.loginGateSetting)
			.ifNotExists()
			.addColumn('key', 'text', (column) => column.notNull().primaryKey())
			.addColumn('enabled', 'integer', (column) =>
				column.notNull().check(sql`enabled in (0, 1)`)
			)
			.addColumn('force_login', 'integer', (column) =>
				column
					.notNull()
					.defaultTo(0)
					.check(sql`force_login in (0, 1)`)
			)
			.addColumn('updated_at', 'integer', (column) => column.notNull())
			.addColumn('updated_by_admin', 'text')
			.execute();

		await transaction.schema
			.createTable(TABLE_NAME_MAP.loginGateModule)
			.ifNotExists()
			.addColumn('gate_key', 'text', (column) =>
				column.notNull().primaryKey()
			)
			.addColumn('enabled', 'integer', (column) =>
				column.notNull().check(sql`enabled in (0, 1)`)
			)
			.addColumn('force_login', 'integer', (column) =>
				column
					.notNull()
					.defaultTo(0)
					.check(sql`force_login in (0, 1)`)
			)
			.addColumn('limit_count', 'integer', (column) =>
				column
					.notNull()
					.check(
						sql`limit_count between 0 and ${sql.lit(LOGIN_GATE_LIMIT_MAX)}`
					)
			)
			.addColumn('window_seconds', 'integer', (column) =>
				column
					.notNull()
					.check(
						sql`window_seconds between ${sql.lit(LOGIN_GATE_WINDOW_SECONDS_MIN)} and ${sql.lit(LOGIN_GATE_WINDOW_SECONDS_MAX)}`
					)
			)
			.addColumn('revision', 'integer', (column) =>
				column.notNull().check(sql`revision >= 0`)
			)
			.addColumn('updated_at', 'integer', (column) => column.notNull())
			.addColumn('updated_by_admin', 'text')
			.execute();
	});

	await database.transaction().execute(async (transaction) => {
		const now = Date.now();
		await transaction
			.insertInto(TABLE_NAME_MAP.loginGateSetting)
			.values({
				enabled: 0,
				force_login: 0,
				key: 'default',
				updated_at: now,
				updated_by_admin: null,
			})
			.onConflict((conflict) => conflict.column('key').doNothing())
			.execute();

		for (const gateKey of LOGIN_GATE_MODULE_KEYS) {
			await transaction
				.insertInto(TABLE_NAME_MAP.loginGateModule)
				.values({
					enabled: 0,
					force_login: 0,
					gate_key: gateKey,
					limit_count: 0,
					revision: 0,
					updated_at: now,
					updated_by_admin: null,
					window_seconds: LOGIN_GATE_DEFAULT_WINDOW_SECONDS,
				})
				.onConflict((conflict) =>
					conflict.column('gate_key').doNothing()
				)
				.execute();
		}
	});
}
