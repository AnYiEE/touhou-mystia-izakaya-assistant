import { type Kysely, sql } from 'kysely';
import { createHash } from 'node:crypto';

import type { TDatabase } from '@/infrastructure/database/schema';
import { addMissingSqliteColumn } from '@/infrastructure/database/sqlite/migrationColumns';
import { getTableColumns } from '@/infrastructure/database/sqlite/tableIntrospection';
import { TABLE_NAME_MAP } from '@/infrastructure/database/tableNames';

const CLIENT_TABLE = sql.raw(TABLE_NAME_MAP.oauthClient);
const CLIENT_SECRET_TABLE = sql.raw(TABLE_NAME_MAP.oauthClientSecret);
const GRANT_TABLE = sql.raw(TABLE_NAME_MAP.oauthUserClientGrant);
const GRANT_EVENT_TABLE = sql.raw(TABLE_NAME_MAP.oauthGrantEvent);
const FEATURE_ACCESS_GROUP_MODULE_TABLE = sql.raw(
	TABLE_NAME_MAP.featureAccessGroupModule
);
const FEATURE_MODULE_POLICY_TABLE = sql.raw(TABLE_NAME_MAP.featureModulePolicy);
const USER_FEATURE_ACCESS_OVERRIDE_TABLE = sql.raw(
	TABLE_NAME_MAP.userFeatureAccessOverride
);
const USER_TABLE = sql.raw(TABLE_NAME_MAP.user);
const ACCOUNT_AUDIT_LOG_TABLE = sql.raw(TABLE_NAME_MAP.accountAuditLog);

const LEGACY_TABLES = [
	'sso_callback_deliveries',
	'sso_callback_queue',
	'sso_tickets',
	'sso_grant_events',
	'sso_user_client_grants',
	'sso_client_secrets',
	'sso_clients',
] as const;

async function hasTable(database: Kysely<TDatabase>, tableName: string) {
	const result = await sql<{ name: string }>`
		select name
		from sqlite_master
		where type = 'table' and name = ${tableName}
	`.execute(database);

	return result.rows.length === 1;
}

async function createCoreTables(database: Kysely<TDatabase>) {
	await database.schema
		.createTable(TABLE_NAME_MAP.oauthClient)
		.ifNotExists()
		.addColumn('id', 'text', (col) => col.notNull().primaryKey())
		.addColumn('name', 'text', (col) => col.notNull())
		.addColumn('name_translations_json', 'text', (col) =>
			col.notNull().defaultTo('{}')
		)
		.addColumn('loopback_redirect_paths', 'text', (col) =>
			col.notNull().defaultTo('[]')
		)
		.addColumn('custom_scheme_redirect_uris', 'text', (col) =>
			col.notNull().defaultTo('[]')
		)
		.addColumn('https_redirect_uris', 'text', (col) =>
			col.notNull().defaultTo('[]')
		)
		.addColumn('backchannel_logout_uri', 'text')
		.addColumn('disabled_at', 'integer')
		.addColumn('deleted_at', 'integer')
		.addColumn('deleted_by_admin', 'text')
		.addColumn('created_at', 'integer', (col) => col.notNull())
		.addColumn('updated_at', 'integer', (col) => col.notNull())
		.execute();

	await database.schema
		.createTable(TABLE_NAME_MAP.oauthClientSecret)
		.ifNotExists()
		.addColumn('id', 'text', (col) => col.notNull().primaryKey())
		.addColumn('client_id', 'text', (col) =>
			col
				.notNull()
				.references(`${TABLE_NAME_MAP.oauthClient}.id`)
				.onDelete('cascade')
		)
		.addColumn('secret_hash', 'text', (col) => col.notNull())
		.addColumn('label', 'text')
		.addColumn('position', 'integer', (col) => col.notNull().defaultTo(0))
		.addColumn('created_at', 'integer', (col) => col.notNull())
		.addColumn('created_by_admin', 'text')
		.addColumn('last_used_at', 'integer')
		.addColumn('disabled_at', 'integer')
		.addColumn('revoked_at', 'integer')
		.execute();

	await database.schema
		.createTable(TABLE_NAME_MAP.oauthUserClientGrant)
		.ifNotExists()
		.addColumn('client_id', 'text', (col) =>
			col
				.notNull()
				.references(`${TABLE_NAME_MAP.oauthClient}.id`)
				.onDelete('cascade')
		)
		.addColumn('user_id', 'text', (col) =>
			col
				.notNull()
				.references(`${TABLE_NAME_MAP.user}.id`)
				.onDelete('cascade')
		)
		.addColumn('created_at', 'integer', (col) => col.notNull())
		.addColumn('updated_at', 'integer', (col) => col.notNull())
		.addPrimaryKeyConstraint('oauth_user_client_grants_pk', [
			'client_id',
			'user_id',
		])
		.execute();

	await database.schema
		.createTable(TABLE_NAME_MAP.oauthGrantEvent)
		.ifNotExists()
		.addColumn('id', 'integer', (col) =>
			col.notNull().primaryKey().autoIncrement()
		)
		.addColumn('client_id', 'text', (col) =>
			col
				.notNull()
				.references(`${TABLE_NAME_MAP.oauthClient}.id`)
				.onDelete('cascade')
		)
		.addColumn('user_id', 'text', (col) =>
			col
				.notNull()
				.references(`${TABLE_NAME_MAP.user}.id`)
				.onDelete('cascade')
		)
		.addColumn('event', 'text', (col) => col.notNull())
		.addColumn('actor_type', 'text', (col) => col.notNull())
		.addColumn('actor_id', 'text')
		.addColumn('reason', 'text')
		.addColumn('created_at', 'integer', (col) => col.notNull())
		.execute();

	await database.schema
		.createTable(TABLE_NAME_MAP.accountAuditLog)
		.ifNotExists()
		.addColumn('id', 'integer', (col) =>
			col.notNull().primaryKey().autoIncrement()
		)
		.addColumn('scope', 'text', (col) => col.notNull())
		.addColumn('action', 'text', (col) => col.notNull())
		.addColumn('actor_type', 'text', (col) => col.notNull())
		.addColumn('actor_id', 'text')
		.addColumn('target_type', 'text', (col) => col.notNull())
		.addColumn('target_id', 'text')
		.addColumn('metadata_json', 'text', (col) =>
			col.notNull().defaultTo('{}')
		)
		.addColumn('created_at', 'integer', (col) => col.notNull())
		.execute();
}

async function ensureClientColumns(database: Kysely<TDatabase>) {
	const columns = await getTableColumns(database, TABLE_NAME_MAP.oauthClient);
	if (!columns.includes('backchannel_logout_uri')) {
		await addMissingSqliteColumn(
			database,
			TABLE_NAME_MAP.oauthClient,
			'backchannel_logout_uri',
			{ dataType: 'text' }
		);
	}
}

async function migrateLegacyClientTables(database: Kysely<TDatabase>) {
	if (!(await hasTable(database, 'sso_clients'))) {
		return;
	}

	await sql`
		insert into ${CLIENT_TABLE} (
			id,
			name,
			name_translations_json,
			loopback_redirect_paths,
			custom_scheme_redirect_uris,
			https_redirect_uris,
			backchannel_logout_uri,
			disabled_at,
			deleted_at,
			deleted_by_admin,
			created_at,
			updated_at
		)
		select
			id,
			name,
			name_translations_json,
			replace(
				loopback_redirect_paths,
				'/sso/callback',
				'/oauth/callback'
			),
			replace(
				replace(
					custom_scheme_redirect_uris,
					'://sso/callback',
					'://oauth/callback'
				),
				'/_gateway/sso/callback',
				'/_gateway/oauth/callback'
			),
			replace(
				https_redirect_uris,
				'/_gateway/sso/callback',
				'/_gateway/oauth/callback'
			),
			replace(
				status_callback_url,
				'/_gateway/sso/status-callback',
				'/_gateway/oidc/backchannel-logout'
			),
			disabled_at,
			deleted_at,
			deleted_by_admin,
			created_at,
			updated_at
		from sso_clients
		where id not in (select id from ${CLIENT_TABLE})
	`.execute(database);

	if (await hasTable(database, 'sso_client_secrets')) {
		await sql`
			insert into ${CLIENT_SECRET_TABLE} (
				id,
				client_id,
				secret_hash,
				label,
				position,
				created_at,
				created_by_admin,
				last_used_at,
				disabled_at,
				revoked_at
			)
			select
				id,
				client_id,
				secret_hash,
				label,
				position,
				created_at,
				created_by_admin,
				last_used_at,
				disabled_at,
				revoked_at
			from sso_client_secrets
			where exists (
				select 1 from ${CLIENT_TABLE}
				where ${CLIENT_TABLE}.id = sso_client_secrets.client_id
			)
			and not exists (
				select 1 from ${CLIENT_SECRET_TABLE}
				where ${CLIENT_SECRET_TABLE}.id = sso_client_secrets.id
			)
		`.execute(database);
	}

	const legacyClients = await sql<{
		created_at: number;
		id: string;
		secret_hashes: string;
	}>`
		select created_at, id, secret_hashes
		from sso_clients
	`.execute(database);
	for (const client of legacyClients.rows) {
		let secretHashes: unknown;
		try {
			secretHashes = JSON.parse(client.secret_hashes);
		} catch {
			continue;
		}
		if (!Array.isArray(secretHashes)) {
			continue;
		}
		for (const [position, secretHash] of secretHashes.entries()) {
			if (
				typeof secretHash !== 'string' ||
				!/^[a-f0-9]{64}$/u.test(secretHash)
			) {
				continue;
			}
			await database
				.insertInto(TABLE_NAME_MAP.oauthClientSecret)
				.values({
					client_id: client.id,
					created_at: client.created_at,
					created_by_admin: null,
					disabled_at: null,
					id: createHash('sha256')
						.update(`${client.id}:${secretHash}`)
						.digest('hex')
						.slice(0, 32),
					label: `Legacy secret #${position + 1}`,
					last_used_at: null,
					position,
					revoked_at: null,
					secret_hash: secretHash,
				})
				.onConflict((oc) =>
					oc.columns(['client_id', 'secret_hash']).doNothing()
				)
				.execute();
		}
	}

	if (await hasTable(database, 'sso_user_client_grants')) {
		await sql`
			insert into ${GRANT_TABLE} (
				client_id,
				user_id,
				created_at,
				updated_at
			)
			select
				grant_row.client_id,
				grant_row.user_id,
				grant_row.created_at,
				grant_row.updated_at
			from sso_user_client_grants as grant_row
			where exists (
				select 1 from ${CLIENT_TABLE}
				where ${CLIENT_TABLE}.id = grant_row.client_id
			)
			and exists (
				select 1 from ${USER_TABLE}
				where ${USER_TABLE}.id = grant_row.user_id
			)
			on conflict (client_id, user_id) do update set
				created_at = excluded.created_at,
				updated_at = excluded.updated_at
		`.execute(database);
	}

	if (await hasTable(database, 'sso_grant_events')) {
		await sql`
			insert into ${GRANT_EVENT_TABLE} (
				id,
				client_id,
				user_id,
				event,
				actor_type,
				actor_id,
				reason,
				created_at
			)
			select
				event_row.id,
				event_row.client_id,
				event_row.user_id,
				event_row.event,
				event_row.actor_type,
				event_row.actor_id,
				event_row.reason,
				event_row.created_at
			from sso_grant_events as event_row
			where exists (
				select 1 from ${CLIENT_TABLE}
				where ${CLIENT_TABLE}.id = event_row.client_id
			)
			and exists (
				select 1 from ${USER_TABLE}
				where ${USER_TABLE}.id = event_row.user_id
			)
			and not exists (
				select 1 from ${GRANT_EVENT_TABLE}
				where ${GRANT_EVENT_TABLE}.id = event_row.id
			)
		`.execute(database);
	}
}

async function migrateLegacyFeatureAccessKeys(database: Kysely<TDatabase>) {
	await database.transaction().execute(async (transaction) => {
		await sql`
			insert into ${FEATURE_MODULE_POLICY_TABLE} (
				module_key,
				access_level,
				updated_at,
				updated_by_admin
			)
			select
				case
					when module_key = 'sso.use' then 'oauth.use'
					else 'oauth.app:' || substr(module_key, 9)
				end,
				access_level,
				updated_at,
				updated_by_admin
			from ${FEATURE_MODULE_POLICY_TABLE}
			where module_key = 'sso.use' or module_key like 'sso.app:%'
			on conflict (module_key) do update set
				access_level = case
					when excluded.updated_at >
						${FEATURE_MODULE_POLICY_TABLE}.updated_at
					then excluded.access_level
					else ${FEATURE_MODULE_POLICY_TABLE}.access_level
				end,
				updated_at = max(
					${FEATURE_MODULE_POLICY_TABLE}.updated_at,
					excluded.updated_at
				),
				updated_by_admin = case
					when excluded.updated_at >
						${FEATURE_MODULE_POLICY_TABLE}.updated_at
					then excluded.updated_by_admin
					else ${FEATURE_MODULE_POLICY_TABLE}.updated_by_admin
				end
		`.execute(transaction);

		await sql`
			insert into ${FEATURE_ACCESS_GROUP_MODULE_TABLE} (
				group_id,
				module_key
			)
			select
				group_id,
				case
					when module_key = 'sso.use' then 'oauth.use'
					else 'oauth.app:' || substr(module_key, 9)
				end
			from ${FEATURE_ACCESS_GROUP_MODULE_TABLE}
			where module_key = 'sso.use' or module_key like 'sso.app:%'
			on conflict (group_id, module_key) do nothing
		`.execute(transaction);

		await sql`
			insert into ${USER_FEATURE_ACCESS_OVERRIDE_TABLE} (
				user_id,
				module_key,
				effect,
				created_at,
				updated_at,
				created_by_admin,
				updated_by_admin
			)
			select
				user_id,
				case
					when module_key = 'sso.use' then 'oauth.use'
					else 'oauth.app:' || substr(module_key, 9)
				end,
				effect,
				created_at,
				updated_at,
				created_by_admin,
				updated_by_admin
			from ${USER_FEATURE_ACCESS_OVERRIDE_TABLE}
			where module_key = 'sso.use' or module_key like 'sso.app:%'
			on conflict (user_id, module_key) do update set
				effect = case
					when excluded.updated_at >
						${USER_FEATURE_ACCESS_OVERRIDE_TABLE}.updated_at
					then excluded.effect
					else ${USER_FEATURE_ACCESS_OVERRIDE_TABLE}.effect
				end,
				created_at = case
					when excluded.updated_at >
						${USER_FEATURE_ACCESS_OVERRIDE_TABLE}.updated_at
					then excluded.created_at
					else ${USER_FEATURE_ACCESS_OVERRIDE_TABLE}.created_at
				end,
				updated_at = max(
					${USER_FEATURE_ACCESS_OVERRIDE_TABLE}.updated_at,
					excluded.updated_at
				),
				created_by_admin = case
					when excluded.updated_at >
						${USER_FEATURE_ACCESS_OVERRIDE_TABLE}.updated_at
					then excluded.created_by_admin
					else ${USER_FEATURE_ACCESS_OVERRIDE_TABLE}.created_by_admin
				end,
				updated_by_admin = case
					when excluded.updated_at >
						${USER_FEATURE_ACCESS_OVERRIDE_TABLE}.updated_at
					then excluded.updated_by_admin
					else ${USER_FEATURE_ACCESS_OVERRIDE_TABLE}.updated_by_admin
				end
		`.execute(transaction);

		await sql`
			delete from ${FEATURE_MODULE_POLICY_TABLE}
			where module_key = 'sso.use' or module_key like 'sso.app:%'
		`.execute(transaction);
		await sql`
			delete from ${FEATURE_ACCESS_GROUP_MODULE_TABLE}
			where module_key = 'sso.use' or module_key like 'sso.app:%'
		`.execute(transaction);
		await sql`
			delete from ${USER_FEATURE_ACCESS_OVERRIDE_TABLE}
			where module_key = 'sso.use' or module_key like 'sso.app:%'
		`.execute(transaction);
	});
}

async function migrateLegacyAuditRecords(database: Kysely<TDatabase>) {
	await database.transaction().execute(async (transaction) => {
		await sql`
			update ${ACCOUNT_AUDIT_LOG_TABLE}
			set scope = 'oauth'
			where scope = 'sso'
		`.execute(transaction);
		await sql`
			update ${ACCOUNT_AUDIT_LOG_TABLE}
			set target_type = case target_type
				when 'sso_client' then 'oauth_client'
				when 'sso_client_secret' then 'oauth_client_secret'
				when 'sso_grant' then 'oauth_grant'
				else target_type
			end
			where target_type in ('sso_client', 'sso_client_secret', 'sso_grant')
		`.execute(transaction);
		await sql`
			update ${ACCOUNT_AUDIT_LOG_TABLE}
			set action = case action
				when 'admin-create-sso-client' then 'admin-create-oauth-client'
				when 'admin-create-sso-client-secret' then 'admin-create-oauth-client-secret'
				when 'admin-delete-sso-client' then 'admin-delete-oauth-client'
				when 'admin-revoke-sso-client-grants' then 'admin-revoke-oauth-client-grants'
				when 'admin-revoke-sso-client-secret' then 'admin-revoke-oauth-client-secret'
				when 'admin-revoke-sso-grant' then 'admin-revoke-oauth-grant'
				when 'admin-revoke-user-sso-grants' then 'admin-revoke-user-oauth-grants'
				when 'admin-update-sso-client' then 'admin-update-oauth-client'
				when 'admin-update-sso-client-secret' then 'admin-update-oauth-client-secret'
				when 'user-authorize-sso-client' then 'user-authorize-oauth-client'
				when 'user-revoke-sso-grant' then 'user-revoke-oauth-grant'
				else action
			end
			where action in (
				'admin-create-sso-client',
				'admin-create-sso-client-secret',
				'admin-delete-sso-client',
				'admin-revoke-sso-client-grants',
				'admin-revoke-sso-client-secret',
				'admin-revoke-sso-grant',
				'admin-revoke-user-sso-grants',
				'admin-update-sso-client',
				'admin-update-sso-client-secret',
				'user-authorize-sso-client',
				'user-revoke-sso-grant'
			)
		`.execute(transaction);
	});
}

async function createTokenTables(database: Kysely<TDatabase>) {
	await sql`
		create table if not exists ${sql.raw(TABLE_NAME_MAP.oauthAuthorizationCode)} (
			code_hash text not null primary key,
			client_id text not null references ${CLIENT_TABLE}(id) on delete cascade,
			user_id text not null references ${USER_TABLE}(id) on delete cascade,
			redirect_uri text not null,
			code_challenge text not null,
			nonce text not null,
			scope text not null,
			auth_time integer not null,
			created_at integer not null,
			expires_at integer not null,
			used_at integer,
			revoked_at integer,
			family_id text
		)
	`.execute(database);
	await sql`
		create table if not exists ${sql.raw(TABLE_NAME_MAP.oauthAccessToken)} (
			token_hash text not null primary key,
			client_id text not null references ${CLIENT_TABLE}(id) on delete cascade,
			user_id text not null references ${USER_TABLE}(id) on delete cascade,
			scope text not null,
			family_id text not null,
			created_at integer not null,
			expires_at integer not null,
			revoked_at integer
		)
	`.execute(database);
	await sql`
		create table if not exists ${sql.raw(TABLE_NAME_MAP.oauthRefreshToken)} (
			token_hash text not null primary key,
			family_id text not null,
			client_id text not null references ${CLIENT_TABLE}(id) on delete cascade,
			user_id text not null references ${USER_TABLE}(id) on delete cascade,
			scope text not null,
			created_at integer not null,
			expires_at integer not null,
			used_at integer,
			replaced_by_hash text,
			revoked_at integer
		)
	`.execute(database);
	await sql`
		create table if not exists ${sql.raw(TABLE_NAME_MAP.oidcLogoutDelivery)} (
			id integer not null primary key autoincrement,
			client_id text not null references ${CLIENT_TABLE}(id) on delete cascade,
			user_id text not null references ${USER_TABLE}(id) on delete cascade,
			reason text not null,
			timestamp integer not null,
			attempts integer not null default 0,
			next_retry_at integer not null,
			lease_token text,
			lease_expires_at integer,
			last_error text,
			created_at integer not null,
			completed_at integer
		)
	`.execute(database);
}

async function createIndexes(database: Kysely<TDatabase>) {
	const indexDefinitions: Array<{
		columns: string[];
		name: string;
		table: keyof typeof TABLE_NAME_MAP;
		unique?: boolean;
	}> = [
		{
			columns: ['client_id', 'secret_hash'],
			name: 'oauth_client_secrets_client_hash_unique_index',
			table: 'oauthClientSecret',
			unique: true,
		},
		{
			columns: ['client_id', 'position', 'created_at', 'id'],
			name: 'oauth_client_secrets_client_position_created_id_index',
			table: 'oauthClientSecret',
		},
		{
			columns: ['client_id', 'revoked_at', 'disabled_at'],
			name: 'oauth_client_secrets_client_status_index',
			table: 'oauthClientSecret',
		},
		{
			columns: ['deleted_at', 'updated_at', 'id'],
			name: 'oauth_clients_deleted_updated_id_index',
			table: 'oauthClient',
		},
		{
			columns: ['deleted_at', 'disabled_at', 'updated_at', 'id'],
			name: 'oauth_clients_deleted_disabled_updated_id_index',
			table: 'oauthClient',
		},
		{
			columns: [
				'deleted_at',
				'backchannel_logout_uri',
				'updated_at',
				'id',
			],
			name: 'oauth_clients_deleted_logout_updated_id_index',
			table: 'oauthClient',
		},
		{
			columns: ['client_id', 'created_at'],
			name: 'oauth_authorization_codes_client_created_index',
			table: 'oauthAuthorizationCode',
		},
		{
			columns: ['expires_at'],
			name: 'oauth_authorization_codes_expires_at_index',
			table: 'oauthAuthorizationCode',
		},
		{
			columns: ['client_id', 'user_id'],
			name: 'oauth_access_tokens_client_user_index',
			table: 'oauthAccessToken',
		},
		{
			columns: ['family_id'],
			name: 'oauth_access_tokens_family_id_index',
			table: 'oauthAccessToken',
		},
		{
			columns: ['expires_at'],
			name: 'oauth_access_tokens_expires_at_index',
			table: 'oauthAccessToken',
		},
		{
			columns: ['family_id'],
			name: 'oauth_refresh_tokens_family_id_index',
			table: 'oauthRefreshToken',
		},
		{
			columns: ['client_id', 'user_id'],
			name: 'oauth_refresh_tokens_client_user_index',
			table: 'oauthRefreshToken',
		},
		{
			columns: ['expires_at'],
			name: 'oauth_refresh_tokens_expires_at_index',
			table: 'oauthRefreshToken',
		},
		{
			columns: ['next_retry_at', 'id'],
			name: 'oidc_logout_deliveries_next_retry_id_index',
			table: 'oidcLogoutDelivery',
		},
		{
			columns: ['client_id', 'updated_at'],
			name: 'oauth_grants_client_updated_index',
			table: 'oauthUserClientGrant',
		},
		{
			columns: ['user_id'],
			name: 'oauth_grants_user_id_index',
			table: 'oauthUserClientGrant',
		},
		{
			columns: ['user_id', 'updated_at'],
			name: 'oauth_grants_user_updated_index',
			table: 'oauthUserClientGrant',
		},
		{
			columns: ['updated_at', 'client_id', 'user_id'],
			name: 'oauth_grants_updated_index',
			table: 'oauthUserClientGrant',
		},
		{
			columns: ['client_id', 'created_at'],
			name: 'oauth_grant_events_client_created_index',
			table: 'oauthGrantEvent',
		},
		{
			columns: ['user_id', 'created_at'],
			name: 'oauth_grant_events_user_created_index',
			table: 'oauthGrantEvent',
		},
		{
			columns: ['created_at', 'id'],
			name: 'oauth_grant_events_created_id_index',
			table: 'oauthGrantEvent',
		},
		{
			columns: ['event', 'created_at', 'id'],
			name: 'oauth_grant_events_event_created_id_index',
			table: 'oauthGrantEvent',
		},
		{
			columns: ['actor_type', 'actor_id', 'created_at', 'id'],
			name: 'oauth_grant_events_actor_created_id_index',
			table: 'oauthGrantEvent',
		},
		{
			columns: ['scope', 'created_at'],
			name: 'account_audit_logs_scope_created_index',
			table: 'accountAuditLog',
		},
		{
			columns: ['target_type', 'target_id', 'created_at'],
			name: 'account_audit_logs_target_created_index',
			table: 'accountAuditLog',
		},
		{
			columns: ['created_at', 'id'],
			name: 'account_audit_logs_created_id_index',
			table: 'accountAuditLog',
		},
		{
			columns: ['action', 'created_at', 'id'],
			name: 'account_audit_logs_action_created_id_index',
			table: 'accountAuditLog',
		},
		{
			columns: ['actor_type', 'actor_id', 'created_at', 'id'],
			name: 'account_audit_logs_actor_created_id_index',
			table: 'accountAuditLog',
		},
		{
			columns: ['target_id', 'created_at', 'id'],
			name: 'account_audit_logs_target_id_created_id_index',
			table: 'accountAuditLog',
		},
		{
			columns: ['scope', 'action', 'created_at', 'id'],
			name: 'account_audit_logs_scope_action_created_id_index',
			table: 'accountAuditLog',
		},
		{
			columns: ['target_type', 'created_at', 'id'],
			name: 'account_audit_logs_target_type_created_id_index',
			table: 'accountAuditLog',
		},
	];

	for (const definition of indexDefinitions) {
		let builder = database.schema
			.createIndex(definition.name)
			.ifNotExists()
			.on(TABLE_NAME_MAP[definition.table])
			.columns(definition.columns);
		if (definition.unique === true) {
			builder = builder.unique();
		}
		await builder.execute();
	}

	await sql`
		create unique index if not exists
			oidc_logout_deliveries_client_user_pending_unique_index
		on ${sql.raw(TABLE_NAME_MAP.oidcLogoutDelivery)}(client_id, user_id)
		where completed_at is null
	`.execute(database);
}

export async function migrateOAuthTables(database: Kysely<TDatabase>) {
	await createCoreTables(database);
	await ensureClientColumns(database);
	await createTokenTables(database);
	await createIndexes(database);
	await migrateLegacyFeatureAccessKeys(database);
	await migrateLegacyClientTables(database);
	await migrateLegacyAuditRecords(database);

	for (const tableName of LEGACY_TABLES) {
		if (await hasTable(database, tableName)) {
			await sql`drop table ${sql.raw(tableName)}`.execute(database);
		}
	}
}
