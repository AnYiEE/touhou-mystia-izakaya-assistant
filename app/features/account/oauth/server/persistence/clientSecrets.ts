import { type Transaction } from 'kysely';
import { createHash } from 'node:crypto';

import { createOAuthClientSecret } from '@/features/account/oauth/server/crypto';
import { getAccountDatabase } from '@/features/account/server/persistence/database';

import { normalizeDatabaseCount } from '@/infrastructure/database/queryValues';
import type {
	TDatabase,
	TOAuthClient,
	TOAuthClientSecret,
	TOAuthClientSecretNew,
} from '@/infrastructure/database/schema';
import { TABLE_NAME_MAP } from '@/infrastructure/database/tableNames';

import { canAddNonNegativeSafeIntegers } from '@/shared/utilities/numbers/check';

const CLIENT_TABLE_NAME = TABLE_NAME_MAP.oauthClient;

const CLIENT_SECRET_TABLE_NAME = TABLE_NAME_MAP.oauthClientSecret;

export type TOAuthClientSecretMutationError =
	| 'client-disabled'
	| 'last-active-secret'
	| 'oauth-client-not-found'
	| 'oauth-client-secret-invalid-state'
	| 'oauth-client-secret-not-found';

export type TOAuthClientSecretMutationResult =
	| { error: TOAuthClientSecretMutationError; status: 'error' }
	| { secret: TOAuthClientSecret; status: 'ok' };

export type TOAuthClientSecretCreateResult =
	| { error: TOAuthClientSecretMutationError; status: 'error' }
	| { client_secret: string; secret: TOAuthClientSecret; status: 'ok' };

export interface IOAuthClientSecretUpdateInput {
	disabled?: boolean;
	label?: string | null;
}

function createOAuthClientSecretRecord(
	clientId: TOAuthClient['id'],
	secretHash: string,
	position: number,
	now: number,
	options: { createdByAdmin?: string | null; label?: string | null } = {}
) {
	return {
		client_id: clientId,
		created_at: now,
		created_by_admin: options.createdByAdmin ?? null,
		disabled_at: null,
		id: createHash('sha256')
			.update(`${clientId}:${secretHash}`)
			.digest('hex')
			.slice(0, 32),
		label:
			options.label ??
			(position === 0 ? 'Primary secret' : `Secret #${position + 1}`),
		last_used_at: null,
		position,
		revoked_at: null,
		secret_hash: secretHash,
	} satisfies TOAuthClientSecretNew;
}

export async function syncOAuthClientSecretRecords(
	trx: Transaction<TDatabase>,
	clientId: TOAuthClient['id'],
	secretHashes: string[],
	now: number
) {
	if (secretHashes.length === 0) {
		return;
	}

	await trx
		.updateTable(CLIENT_SECRET_TABLE_NAME)
		.set({ revoked_at: now })
		.where('client_id', '=', clientId)
		.where('revoked_at', 'is', null)
		.where('secret_hash', 'not in', secretHashes)
		.execute();

	await trx
		.insertInto(CLIENT_SECRET_TABLE_NAME)
		.values(
			secretHashes.map((secretHash, index) =>
				createOAuthClientSecretRecord(clientId, secretHash, index, now)
			)
		)
		.onConflict((oc) =>
			oc
				.columns(['client_id', 'secret_hash'])
				.doUpdateSet((eb) => ({
					disabled_at: null,
					position: eb.ref('excluded.position'),
					revoked_at: null,
				}))
		)
		.execute();
}

async function countActiveOAuthClientSecretsInTransaction(
	trx: Transaction<TDatabase>,
	clientId: TOAuthClient['id']
) {
	const record = await trx
		.selectFrom(CLIENT_SECRET_TABLE_NAME)
		.select((eb) => eb.fn.countAll<number>().as('total_count'))
		.where('client_id', '=', clientId)
		.where('disabled_at', 'is', null)
		.where('revoked_at', 'is', null)
		.executeTakeFirstOrThrow();

	return normalizeDatabaseCount(
		record.total_count,
		'invalid-oauth-grant-count'
	);
}

async function readOAuthClientSecretInTransaction(
	trx: Transaction<TDatabase>,
	clientId: TOAuthClient['id'],
	secretId: TOAuthClientSecret['id']
) {
	return (
		(await trx
			.selectFrom(CLIENT_SECRET_TABLE_NAME)
			.selectAll()
			.where('client_id', '=', clientId)
			.where('id', '=', secretId)
			.executeTakeFirst()) ?? null
	);
}

async function readMutableOAuthClientErrorInTransaction(
	trx: Transaction<TDatabase>,
	clientId: TOAuthClient['id']
): Promise<TOAuthClientSecretMutationError | null> {
	const client = await trx
		.selectFrom(CLIENT_TABLE_NAME)
		.select('disabled_at')
		.where('id', '=', clientId)
		.where('deleted_at', 'is', null)
		.executeTakeFirst();

	if (client === undefined) {
		return 'oauth-client-not-found';
	}
	if (client.disabled_at !== null) {
		return 'client-disabled';
	}

	return null;
}

async function getNextOAuthClientSecretPositionInTransaction(
	trx: Transaction<TDatabase>,
	clientId: TOAuthClient['id']
) {
	const record = await trx
		.selectFrom(CLIENT_SECRET_TABLE_NAME)
		.select('position')
		.where('client_id', '=', clientId)
		.orderBy('position', 'desc')
		.limit(1)
		.executeTakeFirst();

	if (record === undefined) {
		return 0;
	}

	return canAddNonNegativeSafeIntegers(record.position, 2)
		? record.position + 1
		: null;
}

export async function listOAuthClientSecrets(clientId: TOAuthClient['id']) {
	const db = await getAccountDatabase();

	return db
		.selectFrom(CLIENT_SECRET_TABLE_NAME)
		.selectAll()
		.where('client_id', '=', clientId)
		.orderBy('position', 'asc')
		.orderBy('created_at', 'asc')
		.orderBy('id', 'asc')
		.execute();
}

export async function createOAuthClientSecretForClient(
	clientId: TOAuthClient['id'],
	input: { createdByAdmin?: string | null; label?: string | null } = {},
	writeAuditLog?: (
		trx: Transaction<TDatabase>,
		now: number,
		result: Extract<TOAuthClientSecretCreateResult, { status: 'ok' }>
	) => Promise<void>
): Promise<TOAuthClientSecretCreateResult> {
	const db = await getAccountDatabase();
	const now = Date.now();
	const secret = createOAuthClientSecret();

	return db.transaction().execute(async (trx) => {
		const clientError = await readMutableOAuthClientErrorInTransaction(
			trx,
			clientId
		);
		if (clientError !== null) {
			return { error: clientError, status: 'error' };
		}

		const position = await getNextOAuthClientSecretPositionInTransaction(
			trx,
			clientId
		);
		if (position === null) {
			return {
				error: 'oauth-client-secret-invalid-state',
				status: 'error',
			};
		}
		const record = createOAuthClientSecretRecord(
			clientId,
			secret.secret_hash,
			position,
			now,
			input
		);
		const createdSecret = await trx
			.insertInto(CLIENT_SECRET_TABLE_NAME)
			.values(record)
			.returningAll()
			.executeTakeFirstOrThrow();

		const result = {
			client_secret: secret.client_secret,
			secret: createdSecret,
			status: 'ok' as const,
		};
		await writeAuditLog?.(trx, now, result);

		return result;
	});
}

export async function updateOAuthClientSecret(
	clientId: TOAuthClient['id'],
	secretId: TOAuthClientSecret['id'],
	input: IOAuthClientSecretUpdateInput,
	writeAuditLog?: (
		trx: Transaction<TDatabase>,
		now: number,
		secret: TOAuthClientSecret
	) => Promise<void>
): Promise<TOAuthClientSecretMutationResult> {
	const db = await getAccountDatabase();
	const now = Date.now();

	return db.transaction().execute(async (trx) => {
		const clientError = await readMutableOAuthClientErrorInTransaction(
			trx,
			clientId
		);
		if (clientError !== null) {
			return { error: clientError, status: 'error' };
		}

		const currentSecret = await readOAuthClientSecretInTransaction(
			trx,
			clientId,
			secretId
		);
		if (currentSecret?.revoked_at !== null) {
			return { error: 'oauth-client-secret-not-found', status: 'error' };
		}

		if (
			input.disabled === true &&
			currentSecret.disabled_at === null &&
			(await countActiveOAuthClientSecretsInTransaction(trx, clientId)) <=
				1
		) {
			return { error: 'last-active-secret', status: 'error' };
		}

		const nextDisabledAt =
			input.disabled === undefined
				? currentSecret.disabled_at
				: input.disabled
					? (currentSecret.disabled_at ?? now)
					: null;
		const secret = await trx
			.updateTable(CLIENT_SECRET_TABLE_NAME)
			.set({
				...(input.label === undefined ? {} : { label: input.label }),
				disabled_at: nextDisabledAt,
			})
			.where('client_id', '=', clientId)
			.where('id', '=', secretId)
			.where('revoked_at', 'is', null)
			.returningAll()
			.executeTakeFirstOrThrow();

		await writeAuditLog?.(trx, now, secret);

		return { secret, status: 'ok' };
	});
}

export async function revokeOAuthClientSecret(
	clientId: TOAuthClient['id'],
	secretId: TOAuthClientSecret['id'],
	writeAuditLog?: (
		trx: Transaction<TDatabase>,
		now: number,
		secret: TOAuthClientSecret
	) => Promise<void>
): Promise<TOAuthClientSecretMutationResult> {
	const db = await getAccountDatabase();
	const now = Date.now();

	return db.transaction().execute(async (trx) => {
		const clientError = await readMutableOAuthClientErrorInTransaction(
			trx,
			clientId
		);
		if (clientError !== null) {
			return { error: clientError, status: 'error' };
		}

		const currentSecret = await readOAuthClientSecretInTransaction(
			trx,
			clientId,
			secretId
		);
		if (currentSecret?.revoked_at !== null) {
			return { error: 'oauth-client-secret-not-found', status: 'error' };
		}

		if (currentSecret.disabled_at === null) {
			const activeCount =
				await countActiveOAuthClientSecretsInTransaction(trx, clientId);
			if (activeCount <= 1) {
				return { error: 'last-active-secret', status: 'error' };
			}
		}

		const secret = await trx
			.updateTable(CLIENT_SECRET_TABLE_NAME)
			.set({ revoked_at: now })
			.where('client_id', '=', clientId)
			.where('id', '=', secretId)
			.where('revoked_at', 'is', null)
			.returningAll()
			.executeTakeFirstOrThrow();

		await writeAuditLog?.(trx, now, secret);

		return { secret, status: 'ok' };
	});
}
