import { type Transaction, sql } from 'kysely';

import { createOAuthAppFeatureModuleKey } from '@/domain/featureAccess/contracts';

import type { TOAuthClientNameTranslations } from '@/features/account/contracts';
import { createOAuthClientSecret } from '@/features/account/oauth/server/crypto';
import { enqueueOidcLogoutForClientInTransaction } from '@/features/account/oauth/server/logout';
import { revokeOAuthTokensForClientInTransaction } from '@/features/account/oauth/server/tokens';
import { getAccountDatabase } from '@/features/account/server/persistence/database';
import { deleteFeatureAccessModuleReferencesInTransaction } from '@/features/featureAccess/server/moduleCleanup';

import { normalizeDatabaseCount } from '@/infrastructure/database/queryValues';
import type {
	TDatabase,
	TOAuthClient,
	TOAuthClientNew,
	TOAuthClientUpdate,
} from '@/infrastructure/database/schema';
import { escapeSqliteLikePattern } from '@/infrastructure/database/sqlite/queryValues';
import { TABLE_NAME_MAP } from '@/infrastructure/database/tableNames';

import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from '@/shared/i18n/locale';

import { syncOAuthClientSecretRecords } from './clientSecrets';
import {
	type IOAuthGrantActorInput,
	type IOAuthGrantListOptions,
	createOAuthGrantEventRecord,
} from './grants';

const CLIENT_TABLE_NAME = TABLE_NAME_MAP.oauthClient;

const CLIENT_SECRET_TABLE_NAME = TABLE_NAME_MAP.oauthClientSecret;

const GRANT_TABLE_NAME = TABLE_NAME_MAP.oauthUserClientGrant;

const GRANT_EVENT_TABLE_NAME = TABLE_NAME_MAP.oauthGrantEvent;

const USER_TABLE_NAME = TABLE_NAME_MAP.user;

export interface IOAuthClientInput {
	backchannel_logout_uri: string | null;
	custom_scheme_redirect_uris: string[];
	disabled_at: number | null;
	https_redirect_uris: string[];
	id: string;
	loopback_redirect_paths: string[];
	name: string;
	name_translations: TOAuthClientNameTranslations;
	secret_hashes: string[];
}

export interface IOAuthClientCreateInput extends Omit<
	IOAuthClientInput,
	'disabled_at' | 'secret_hashes'
> {}

export interface IOAuthClientConfigUpdateInput extends Omit<
	IOAuthClientInput,
	'secret_hashes'
> {}

export interface IOAuthClientConfigUpdateWithSessionInvalidationInput extends IOAuthClientConfigUpdateInput {
	shouldInvalidateSessions?: boolean;
}

export type TOAuthAdminClientLogoutFilter = 'configured' | 'missing';

export interface IAdminOAuthClientSummaryListOptions extends IOAuthGrantListOptions {
	hasGrants?: boolean;
	logout?: TOAuthAdminClientLogoutFilter;
	status?: TOAuthAdminClientStatusFilter;
}

export interface IOAuthClientCreateResult {
	client: TOAuthClient;
	client_secret: string;
}

export type TOAuthAdminClientStatusFilter = 'active' | 'disabled';

export interface IAdminOAuthClientSummaryRecord extends TOAuthClient {
	active_secret_count: number;
	grant_count: number;
	last_secret_used_at: number | null;
}

export interface IAdminOAuthClientSummaryMetrics {
	active_client_count: number;
	active_grant_count: number;
	disabled_client_count: number;
}

export interface IListAdminOAuthClientSummariesResult {
	clients: IAdminOAuthClientSummaryRecord[];
	metrics: IAdminOAuthClientSummaryMetrics;
	totalCount: number;
}

export interface IOAuthClientDeleteResult {
	revokedGrantCount: number;
}

export interface IOAuthClientDeleteOptions {
	actor?: IOAuthGrantActorInput;
}

function serializeNameTranslations(value: TOAuthClientNameTranslations) {
	const entries: Array<[string, string]> = [];
	for (const locale of SUPPORTED_LOCALES) {
		const translation = value[locale];
		if (locale !== DEFAULT_LOCALE && translation !== undefined) {
			entries.push([locale, translation]);
		}
	}

	return JSON.stringify(Object.fromEntries(entries));
}

function normalizeNullableTotalCount(value: number | string | bigint | null) {
	return value === null
		? 0
		: normalizeDatabaseCount(value, 'invalid-oauth-grant-count');
}

function createOAuthClientRecord(
	input: IOAuthClientInput,
	now: number
): TOAuthClientNew {
	return {
		backchannel_logout_uri: input.backchannel_logout_uri,
		created_at: now,
		custom_scheme_redirect_uris: JSON.stringify(
			input.custom_scheme_redirect_uris
		),
		disabled_at: input.disabled_at,
		https_redirect_uris: JSON.stringify(input.https_redirect_uris),
		id: input.id,
		loopback_redirect_paths: JSON.stringify(input.loopback_redirect_paths),
		name: input.name,
		name_translations_json: serializeNameTranslations(
			input.name_translations
		),
		updated_at: now,
	};
}

function parseAdminOAuthClientSummaryRecord(
	record: Omit<
		IAdminOAuthClientSummaryRecord,
		'active_secret_count' | 'grant_count'
	> & {
		active_secret_count: number | string | bigint | null;
		grant_count: number | string | bigint | null;
	}
): IAdminOAuthClientSummaryRecord {
	return {
		...record,
		active_secret_count: normalizeNullableTotalCount(
			record.active_secret_count
		),
		grant_count: normalizeNullableTotalCount(record.grant_count),
	};
}

function createOAuthClientConfigUpdate(
	input: IOAuthClientConfigUpdateInput,
	now: number
) {
	return {
		backchannel_logout_uri: input.backchannel_logout_uri,
		custom_scheme_redirect_uris: JSON.stringify(
			input.custom_scheme_redirect_uris
		),
		disabled_at: input.disabled_at,
		https_redirect_uris: JSON.stringify(input.https_redirect_uris),
		loopback_redirect_paths: JSON.stringify(input.loopback_redirect_paths),
		name: input.name,
		name_translations_json: serializeNameTranslations(
			input.name_translations
		),
		updated_at: now,
	} satisfies TOAuthClientUpdate;
}

export async function createOAuthClient(
	input: IOAuthClientCreateInput,
	writeAuditLog?: (
		trx: Transaction<TDatabase>,
		now: number,
		result: IOAuthClientCreateResult
	) => Promise<void>
): Promise<IOAuthClientCreateResult> {
	const db = await getAccountDatabase();
	const now = Date.now();
	const secret = createOAuthClientSecret();
	const record = createOAuthClientRecord(
		{ ...input, disabled_at: null, secret_hashes: [secret.secret_hash] },
		now
	);

	return db.transaction().execute(async (trx) => {
		const createdClient = await trx
			.insertInto(CLIENT_TABLE_NAME)
			.values(record)
			.returningAll()
			.executeTakeFirstOrThrow();

		await syncOAuthClientSecretRecords(
			trx,
			createdClient.id,
			[secret.secret_hash],
			now
		);

		const result = {
			client: createdClient,
			client_secret: secret.client_secret,
		};
		await writeAuditLog?.(trx, now, result);

		return result;
	});
}

export async function updateOAuthClientConfig(
	input: IOAuthClientConfigUpdateInput,
	writeAuditLog?: (
		trx: Transaction<TDatabase>,
		now: number,
		client: TOAuthClient
	) => Promise<void>
) {
	const db = await getAccountDatabase();
	const now = Date.now();

	return db.transaction().execute(async (trx) => {
		const client = await trx
			.updateTable(CLIENT_TABLE_NAME)
			.set(createOAuthClientConfigUpdate(input, now))
			.where('id', '=', input.id)
			.where('deleted_at', 'is', null)
			.returningAll()
			.executeTakeFirst();
		if (client === undefined) {
			return null;
		}

		await writeAuditLog?.(trx, now, client);

		return client;
	});
}

export async function updateOAuthClientConfigWithSessionInvalidation(
	input: IOAuthClientConfigUpdateWithSessionInvalidationInput,
	writeAuditLog?: (
		trx: Transaction<TDatabase>,
		now: number,
		client: TOAuthClient
	) => Promise<void>
) {
	const db = await getAccountDatabase();
	const now = Date.now();

	return db.transaction().execute(async (trx) => {
		const client = await trx
			.updateTable(CLIENT_TABLE_NAME)
			.set(createOAuthClientConfigUpdate(input, now))
			.where('id', '=', input.id)
			.where('deleted_at', 'is', null)
			.returningAll()
			.executeTakeFirst();
		if (client === undefined) {
			return null;
		}

		if (input.shouldInvalidateSessions === true) {
			await revokeOAuthTokensForClientInTransaction(trx, client.id, now);
			await enqueueOidcLogoutForClientInTransaction(
				trx,
				client.id,
				'client-disabled',
				now
			);
		}
		await writeAuditLog?.(trx, now, client);

		return client;
	});
}

export async function deleteOAuthClient(
	id: TOAuthClient['id'],
	options: IOAuthClientDeleteOptions = {},
	writeAuditLog?: (
		trx: Transaction<TDatabase>,
		now: number,
		result: IOAuthClientDeleteResult
	) => Promise<void>
): Promise<IOAuthClientDeleteResult | null> {
	const db = await getAccountDatabase();

	return db.transaction().execute(async (trx) => {
		const now = Date.now();
		const actor =
			options.actor ??
			({
				actorId: null,
				actorType: 'admin',
				reason: 'admin-delete-client',
			} satisfies IOAuthGrantActorInput);
		const result = await trx
			.updateTable(CLIENT_TABLE_NAME)
			.set({
				deleted_at: now,
				deleted_by_admin:
					actor.actorType === 'admin' ? actor.actorId : null,
				updated_at: now,
			})
			.where('id', '=', id)
			.where('deleted_at', 'is', null)
			.executeTakeFirst();

		if (result.numUpdatedRows !== 1n) {
			return null;
		}

		await deleteFeatureAccessModuleReferencesInTransaction(trx, [
			createOAuthAppFeatureModuleKey(id),
		]);
		await revokeOAuthTokensForClientInTransaction(trx, id, now);
		await enqueueOidcLogoutForClientInTransaction(
			trx,
			id,
			'client-deleted',
			now
		);
		const deletedGrants = await trx
			.deleteFrom(GRANT_TABLE_NAME)
			.returning(['client_id', 'user_id'])
			.where('client_id', '=', id)
			.execute();
		for (const grant of deletedGrants) {
			await trx
				.insertInto(GRANT_EVENT_TABLE_NAME)
				.values(
					createOAuthGrantEventRecord(
						grant.client_id,
						grant.user_id,
						'client_deleted',
						actor,
						now
					)
				)
				.execute();
		}

		const deleteResult = { revokedGrantCount: deletedGrants.length };
		await writeAuditLog?.(trx, now, deleteResult);

		return deleteResult;
	});
}

export async function listAdminOAuthClientSummaries({
	hasGrants,
	limit,
	logout,
	offset,
	query: searchQuery,
	status,
}: IAdminOAuthClientSummaryListOptions): Promise<IListAdminOAuthClientSummariesResult> {
	const db = await getAccountDatabase();
	const normalizedSearchQuery = searchQuery?.trim().toLowerCase();
	let clientsQuery = db
		.selectFrom(CLIENT_TABLE_NAME)
		.selectAll(CLIENT_TABLE_NAME)
		.select((eb) => [
			eb
				.selectFrom(GRANT_TABLE_NAME)
				.select((subEb) => subEb.fn.countAll<number>().as('count'))
				.whereRef(
					`${GRANT_TABLE_NAME}.client_id`,
					'=',
					`${CLIENT_TABLE_NAME}.id`
				)
				.as('grant_count'),
			eb
				.selectFrom(CLIENT_SECRET_TABLE_NAME)
				.select((subEb) => subEb.fn.countAll<number>().as('count'))
				.whereRef(
					`${CLIENT_SECRET_TABLE_NAME}.client_id`,
					'=',
					`${CLIENT_TABLE_NAME}.id`
				)
				.where('disabled_at', 'is', null)
				.where('revoked_at', 'is', null)
				.as('active_secret_count'),
			eb
				.selectFrom(CLIENT_SECRET_TABLE_NAME)
				.select((subEb) =>
					subEb.fn.max('last_used_at').as('last_used_at')
				)
				.whereRef(
					`${CLIENT_SECRET_TABLE_NAME}.client_id`,
					'=',
					`${CLIENT_TABLE_NAME}.id`
				)
				.as('last_secret_used_at'),
		])
		.where(`${CLIENT_TABLE_NAME}.deleted_at`, 'is', null);
	let totalCountQuery = db
		.selectFrom(CLIENT_TABLE_NAME)
		.select((eb) => eb.fn.countAll<number>().as('total_count'))
		.where(`${CLIENT_TABLE_NAME}.deleted_at`, 'is', null);

	if (status === 'active') {
		clientsQuery = clientsQuery.where(
			`${CLIENT_TABLE_NAME}.disabled_at`,
			'is',
			null
		);
		totalCountQuery = totalCountQuery.where(
			`${CLIENT_TABLE_NAME}.disabled_at`,
			'is',
			null
		);
	} else if (status === 'disabled') {
		clientsQuery = clientsQuery.where(
			`${CLIENT_TABLE_NAME}.disabled_at`,
			'is not',
			null
		);
		totalCountQuery = totalCountQuery.where(
			`${CLIENT_TABLE_NAME}.disabled_at`,
			'is not',
			null
		);
	}
	if (logout === 'configured') {
		clientsQuery = clientsQuery.where(
			`${CLIENT_TABLE_NAME}.backchannel_logout_uri`,
			'is not',
			null
		);
		totalCountQuery = totalCountQuery.where(
			`${CLIENT_TABLE_NAME}.backchannel_logout_uri`,
			'is not',
			null
		);
	} else if (logout === 'missing') {
		clientsQuery = clientsQuery.where(
			`${CLIENT_TABLE_NAME}.backchannel_logout_uri`,
			'is',
			null
		);
		totalCountQuery = totalCountQuery.where(
			`${CLIENT_TABLE_NAME}.backchannel_logout_uri`,
			'is',
			null
		);
	}
	if (hasGrants !== undefined) {
		const grantExists = (clientIdRef: string) => sql<boolean>`exists (
			select 1 from ${sql.raw(GRANT_TABLE_NAME)}
			where ${sql.ref(`${GRANT_TABLE_NAME}.client_id`)} = ${sql.ref(clientIdRef)}
		)`;
		clientsQuery = clientsQuery.where((eb) =>
			hasGrants
				? eb(grantExists(`${CLIENT_TABLE_NAME}.id`), '=', true)
				: eb.not(grantExists(`${CLIENT_TABLE_NAME}.id`))
		);
		totalCountQuery = totalCountQuery.where((eb) =>
			hasGrants
				? eb(grantExists(`${CLIENT_TABLE_NAME}.id`), '=', true)
				: eb.not(grantExists(`${CLIENT_TABLE_NAME}.id`))
		);
	}
	if (normalizedSearchQuery !== undefined && normalizedSearchQuery !== '') {
		const likePattern = `%${escapeSqliteLikePattern(normalizedSearchQuery)}%`;
		clientsQuery = clientsQuery.where((eb) =>
			eb.or([
				sql<boolean>`${sql.ref(`${CLIENT_TABLE_NAME}.id`)} like ${likePattern} escape '\\'`,
				sql<boolean>`${sql.ref(`${CLIENT_TABLE_NAME}.name`)} like ${likePattern} escape '\\'`,
			])
		);
		totalCountQuery = totalCountQuery.where((eb) =>
			eb.or([
				sql<boolean>`${sql.ref(`${CLIENT_TABLE_NAME}.id`)} like ${likePattern} escape '\\'`,
				sql<boolean>`${sql.ref(`${CLIENT_TABLE_NAME}.name`)} like ${likePattern} escape '\\'`,
			])
		);
	}

	const [clients, totalCountRecord, metricsRecord] = await Promise.all([
		clientsQuery
			.orderBy(`${CLIENT_TABLE_NAME}.updated_at`, 'desc')
			.orderBy(`${CLIENT_TABLE_NAME}.id`, 'asc')
			.limit(limit)
			.offset(offset)
			.execute(),
		totalCountQuery.executeTakeFirstOrThrow(),
		db
			.selectFrom(CLIENT_TABLE_NAME)
			.select((eb) => [
				eb.fn
					.count<number>(
						sql`case when ${sql.ref(`${CLIENT_TABLE_NAME}.disabled_at`)} is null then 1 end`
					)
					.as('active_client_count'),
				eb.fn
					.count<number>(
						sql`case when ${sql.ref(`${CLIENT_TABLE_NAME}.disabled_at`)} is not null then 1 end`
					)
					.as('disabled_client_count'),
				eb
					.selectFrom(GRANT_TABLE_NAME)
					.select((subEb) => subEb.fn.countAll<number>().as('count'))
					.where((subEb) =>
						subEb.exists(
							subEb
								.selectFrom(CLIENT_TABLE_NAME)
								.select('id')
								.whereRef(
									`${CLIENT_TABLE_NAME}.id`,
									'=',
									`${GRANT_TABLE_NAME}.client_id`
								)
								.where('deleted_at', 'is', null)
								.where('disabled_at', 'is', null)
						)
					)
					.where((subEb) =>
						subEb.exists(
							subEb
								.selectFrom(USER_TABLE_NAME)
								.select('id')
								.whereRef(
									`${USER_TABLE_NAME}.id`,
									'=',
									`${GRANT_TABLE_NAME}.user_id`
								)
								.where('status', '=', 'active')
						)
					)
					.as('active_grant_count'),
			])
			.where(`${CLIENT_TABLE_NAME}.deleted_at`, 'is', null)
			.executeTakeFirstOrThrow(),
	]);

	return {
		clients: clients.map(parseAdminOAuthClientSummaryRecord),
		metrics: {
			active_client_count: normalizeNullableTotalCount(
				metricsRecord.active_client_count
			),
			active_grant_count: normalizeNullableTotalCount(
				metricsRecord.active_grant_count
			),
			disabled_client_count: normalizeNullableTotalCount(
				metricsRecord.disabled_client_count
			),
		},
		totalCount: normalizeDatabaseCount(
			totalCountRecord.total_count,
			'invalid-oauth-grant-count'
		),
	};
}
