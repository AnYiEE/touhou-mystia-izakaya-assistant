import { type Transaction } from 'kysely';

import type { TOAuthClientNameTranslations } from '@/features/account/contracts';
import { checkFixedLengthEqual } from '@/features/account/server/auth/crypto';
import { getAccountDatabase } from '@/features/account/server/persistence/database';

import type { TDatabase, TOAuthClient } from '@/infrastructure/database/schema';
import { TABLE_NAME_MAP } from '@/infrastructure/database/tableNames';

import { createOAuthSha256Hex } from './crypto';
import {
	checkOAuthClientSecret,
	checkOAuthRedirectUriFormat,
	normalizeNullableString,
	readOAuthClientNameTranslations,
	validateOAuthClientConfig,
} from './validation';

export interface IOAuthClient extends Omit<
	TOAuthClient,
	| 'custom_scheme_redirect_uris'
	| 'https_redirect_uris'
	| 'loopback_redirect_paths'
	| 'name_translations_json'
> {
	custom_scheme_redirect_uris: string[];
	https_redirect_uris: string[];
	loopback_redirect_paths: string[];
	name_translations: TOAuthClientNameTranslations;
	secret_hashes: string[];
}

const CLIENT_TABLE_NAME = TABLE_NAME_MAP.oauthClient;
const CLIENT_SECRET_TABLE_NAME = TABLE_NAME_MAP.oauthClientSecret;

function parseJsonStringArray(value: string, fieldName: string): string[] {
	let parsed: unknown;
	try {
		parsed = JSON.parse(value);
	} catch {
		throw new Error(`server-misconfigured: invalid ${fieldName}`);
	}

	if (
		!Array.isArray(parsed) ||
		parsed.some((item) => typeof item !== 'string')
	) {
		throw new Error(`server-misconfigured: invalid ${fieldName}`);
	}

	return parsed as string[];
}

export function parseOAuthClient(
	record: TOAuthClient,
	secretHashes: string[]
): IOAuthClient {
	const loopbackRedirectPaths = parseJsonStringArray(
		record.loopback_redirect_paths,
		'loopback_redirect_paths'
	);
	const customSchemeRedirectUris = parseJsonStringArray(
		record.custom_scheme_redirect_uris,
		'custom_scheme_redirect_uris'
	);
	const httpsRedirectUris = parseJsonStringArray(
		record.https_redirect_uris,
		'https_redirect_uris'
	);
	const client = {
		...record,
		backchannel_logout_uri: normalizeNullableString(
			record.backchannel_logout_uri
		),
		custom_scheme_redirect_uris: customSchemeRedirectUris,
		https_redirect_uris: httpsRedirectUris,
		loopback_redirect_paths: loopbackRedirectPaths,
		name_translations: readOAuthClientNameTranslations(
			record.name_translations_json
		),
		secret_hashes: secretHashes,
	} satisfies IOAuthClient;

	if (!validateOAuthClientConfig(client)) {
		throw new Error('server-misconfigured: invalid oauth client config');
	}

	return client;
}

async function listActiveOAuthClientSecretHashes(clientId: TOAuthClient['id']) {
	const db = await getAccountDatabase();
	const records = await db
		.selectFrom(CLIENT_SECRET_TABLE_NAME)
		.select(['disabled_at', 'revoked_at', 'secret_hash'])
		.where('client_id', '=', clientId)
		.orderBy('position', 'asc')
		.orderBy('created_at', 'asc')
		.orderBy('id', 'asc')
		.execute();

	return records
		.filter(
			(record) =>
				record.disabled_at === null && record.revoked_at === null
		)
		.map((record) => record.secret_hash);
}

export async function listActiveOAuthClientSecretHashesInTransaction(
	trx: Transaction<TDatabase>,
	clientId: TOAuthClient['id']
) {
	const records = await trx
		.selectFrom(CLIENT_SECRET_TABLE_NAME)
		.select(['disabled_at', 'revoked_at', 'secret_hash'])
		.where('client_id', '=', clientId)
		.orderBy('position', 'asc')
		.orderBy('created_at', 'asc')
		.orderBy('id', 'asc')
		.execute();

	return records
		.filter(
			(record) =>
				record.disabled_at === null && record.revoked_at === null
		)
		.map((record) => record.secret_hash);
}

export async function getOAuthClientById(id: string) {
	const db = await getAccountDatabase();
	const record =
		(await db
			.selectFrom(CLIENT_TABLE_NAME)
			.selectAll()
			.where('id', '=', id)
			.where('deleted_at', 'is', null)
			.executeTakeFirst()) ?? null;

	return record === null
		? null
		: parseOAuthClient(
				record,
				await listActiveOAuthClientSecretHashes(record.id)
			);
}

export async function verifyAndTouchOAuthClientSecretInTransaction(
	trx: Transaction<TDatabase>,
	client: IOAuthClient,
	secret: string,
	now: number
) {
	if (!checkOAuthClientSecret(secret)) {
		return false;
	}

	const secretHash = createOAuthSha256Hex(secret);
	const matched = client.secret_hashes.some((activeSecretHash) =>
		checkFixedLengthEqual(activeSecretHash, secretHash)
	);
	if (!matched) {
		return false;
	}

	const result = await trx
		.updateTable(CLIENT_SECRET_TABLE_NAME)
		.set({ last_used_at: now })
		.where('client_id', '=', client.id)
		.where('secret_hash', '=', secretHash)
		.where('disabled_at', 'is', null)
		.where('revoked_at', 'is', null)
		.executeTakeFirst();

	return result.numUpdatedRows === 1n;
}

export function validateOAuthRedirectUri(
	client: IOAuthClient,
	redirectUri: string
) {
	if (!checkOAuthRedirectUriFormat(redirectUri)) {
		return false;
	}

	const url = new URL(redirectUri);
	if (url.protocol === 'http:') {
		const isLoopbackHost = [
			'localhost',
			'127.0.0.1',
			'[::1]',
			'::1',
		].includes(url.hostname);

		return (
			isLoopbackHost &&
			client.loopback_redirect_paths.includes(url.pathname)
		);
	}
	if (url.protocol === 'https:') {
		return client.https_redirect_uris.includes(redirectUri);
	}

	return client.custom_scheme_redirect_uris.includes(redirectUri);
}
