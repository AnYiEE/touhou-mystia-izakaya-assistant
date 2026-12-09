import { type Kysely, type Transaction } from 'kysely';
import { randomBytes } from 'node:crypto';

import { createOidcLogoutToken } from '@/features/account/oauth/server/jwt';
import { getAccountDatabase } from '@/features/account/server/persistence/database';

import { normalizeDatabaseCount } from '@/infrastructure/database/queryValues';
import type {
	TDatabase,
	TOAuthClient,
	TOidcLogoutDelivery,
	TUser,
} from '@/infrastructure/database/schema';
import { TABLE_NAME_MAP } from '@/infrastructure/database/tableNames';
import { getLogSafeErrorCode } from '@/infrastructure/logging/errorCode';

const CLIENT_TABLE_NAME = TABLE_NAME_MAP.oauthClient;
const DELIVERY_TABLE_NAME = TABLE_NAME_MAP.oidcLogoutDelivery;
const GRANT_TABLE_NAME = TABLE_NAME_MAP.oauthUserClientGrant;

const DISPATCH_BATCH_SIZE = 20;
const DISPATCH_CONCURRENCY = 4;
const DISPATCH_LEASE_MS = 60 * 1000;
const DELIVERY_TIMEOUT_MS = 5 * 1000;
const FINAL_FAILURE_NEXT_RETRY_AT = Number.MAX_SAFE_INTEGER;

export interface IOidcLogoutDispatchResult {
	failed: number;
	final_failed: number;
	succeeded: number;
}

type TDeliveryAttempt =
	| { status: 'deleted' }
	| { error: string; status: 'failed' }
	| { error: string; status: 'final_failed' }
	| { status: 'succeeded' };

function createLeaseToken() {
	return randomBytes(18).toString('base64url');
}

function getRetryDelayMs(attempts: number) {
	switch (attempts) {
		case 1:
			return 1000;
		case 2:
			return 5000;
		case 3:
			return 25_000;
		default:
			return 60_000;
	}
}

async function enqueueInTransaction(
	trx: Transaction<TDatabase>,
	clientId: TOAuthClient['id'],
	userId: TUser['id'],
	reason: string,
	timestamp: number
) {
	await trx
		.insertInto(DELIVERY_TABLE_NAME)
		.values({
			attempts: 0,
			client_id: clientId,
			completed_at: null,
			created_at: timestamp,
			last_error: null,
			lease_expires_at: null,
			lease_token: null,
			next_retry_at: timestamp,
			reason,
			timestamp,
			user_id: userId,
		})
		.onConflict((oc) =>
			oc
				.columns(['client_id', 'user_id'])
				.where('completed_at', 'is', null)
				.doUpdateSet({
					attempts: 0,
					created_at: timestamp,
					last_error: null,
					lease_expires_at: null,
					lease_token: null,
					next_retry_at: timestamp,
					reason,
					timestamp,
				})
		)
		.execute();
}

export async function enqueueOidcLogoutForGrantInTransaction(
	trx: Transaction<TDatabase>,
	clientId: TOAuthClient['id'],
	userId: TUser['id'],
	reason: string,
	timestamp: number
) {
	await enqueueInTransaction(trx, clientId, userId, reason, timestamp);
}

export async function enqueueOidcLogoutForUserInTransaction(
	trx: Transaction<TDatabase>,
	userId: TUser['id'],
	reason: string,
	timestamp: number
) {
	const grants = await trx
		.selectFrom(GRANT_TABLE_NAME)
		.select('client_id')
		.where('user_id', '=', userId)
		.execute();
	for (const grant of grants) {
		await enqueueInTransaction(
			trx,
			grant.client_id,
			userId,
			reason,
			timestamp
		);
	}
}

export async function enqueueOidcLogoutForClientInTransaction(
	trx: Transaction<TDatabase>,
	clientId: TOAuthClient['id'],
	reason: string,
	timestamp: number
) {
	const grants = await trx
		.selectFrom(GRANT_TABLE_NAME)
		.select('user_id')
		.where('client_id', '=', clientId)
		.execute();
	for (const grant of grants) {
		await enqueueInTransaction(
			trx,
			clientId,
			grant.user_id,
			reason,
			timestamp
		);
	}
}

async function claimLogoutDeliveries(database: Kysely<TDatabase>, now: number) {
	const leaseToken = createLeaseToken();
	const candidates = await database
		.selectFrom(DELIVERY_TABLE_NAME)
		.selectAll()
		.where('completed_at', 'is', null)
		.where('next_retry_at', '<=', now)
		.where((eb) =>
			eb.or([
				eb('lease_expires_at', 'is', null),
				eb('lease_expires_at', '<=', now),
			])
		)
		.orderBy('next_retry_at', 'asc')
		.orderBy('id', 'asc')
		.limit(DISPATCH_BATCH_SIZE)
		.execute();
	if (candidates.length === 0) {
		return [];
	}

	const claimed: TOidcLogoutDelivery[] = [];
	for (const candidate of candidates) {
		const updated = await database
			.updateTable(DELIVERY_TABLE_NAME)
			.set({
				lease_expires_at: now + DISPATCH_LEASE_MS,
				lease_token: leaseToken,
			})
			.where('id', '=', candidate.id)
			.where('completed_at', 'is', null)
			.where((eb) =>
				eb.or([
					eb('lease_expires_at', 'is', null),
					eb('lease_expires_at', '<=', now),
				])
			)
			.returningAll()
			.executeTakeFirst();
		if (updated !== undefined) {
			claimed.push(updated);
		}
	}

	return claimed;
}

async function deliverLogoutToken(
	database: Kysely<TDatabase>,
	delivery: TOidcLogoutDelivery
): Promise<TDeliveryAttempt> {
	const client = await database
		.selectFrom(CLIENT_TABLE_NAME)
		.select(['backchannel_logout_uri', 'id'])
		.where('id', '=', delivery.client_id)
		.executeTakeFirst();
	if (client === undefined || client.backchannel_logout_uri === null) {
		return { status: 'deleted' };
	}

	const abortController = new AbortController();
	const timeout = setTimeout(() => {
		abortController.abort();
	}, DELIVERY_TIMEOUT_MS);
	try {
		const logoutToken = createOidcLogoutToken({
			audience: client.id,
			subject: delivery.user_id,
		});
		const response = await fetch(client.backchannel_logout_uri, {
			body: new URLSearchParams({ logout_token: logoutToken }),
			headers: {
				'Content-Type': 'application/x-www-form-urlencoded',
				'User-Agent': 'Mystia-OIDC/1.0',
			},
			method: 'POST',
			redirect: 'manual',
			signal: abortController.signal,
		});
		await response.body?.cancel().catch(() => null);

		if (response.ok) {
			return { status: 'succeeded' };
		}

		const error = `http-${response.status}`;
		return response.status >= 400 &&
			response.status < 500 &&
			![408, 425, 429].includes(response.status)
			? { error, status: 'final_failed' }
			: { error, status: 'failed' };
	} catch (error) {
		return { error: getLogSafeErrorCode(error), status: 'failed' };
	} finally {
		clearTimeout(timeout);
	}
}

async function completeDelivery(
	database: Kysely<TDatabase>,
	delivery: TOidcLogoutDelivery,
	attempt: TDeliveryAttempt,
	now: number
) {
	const attempts = delivery.attempts + 1;
	if (attempt.status === 'deleted') {
		await database
			.deleteFrom(DELIVERY_TABLE_NAME)
			.where('id', '=', delivery.id)
			.where('lease_token', '=', delivery.lease_token)
			.execute();
		return 'deleted' as const;
	}
	if (attempt.status === 'succeeded') {
		await database
			.updateTable(DELIVERY_TABLE_NAME)
			.set({
				attempts,
				completed_at: now,
				last_error: null,
				lease_expires_at: null,
				lease_token: null,
			})
			.where('id', '=', delivery.id)
			.where('lease_token', '=', delivery.lease_token)
			.execute();
		return 'succeeded' as const;
	}

	const finalFailure = attempt.status === 'final_failed' || attempts >= 100;
	await database
		.updateTable(DELIVERY_TABLE_NAME)
		.set({
			attempts,
			completed_at: finalFailure ? now : null,
			last_error: attempt.error.slice(0, 160),
			lease_expires_at: null,
			lease_token: null,
			next_retry_at: finalFailure
				? FINAL_FAILURE_NEXT_RETRY_AT
				: now + getRetryDelayMs(attempts),
		})
		.where('id', '=', delivery.id)
		.where('lease_token', '=', delivery.lease_token)
		.execute();

	return finalFailure ? ('final_failed' as const) : ('failed' as const);
}

export async function dispatchOidcLogoutDeliveries(): Promise<IOidcLogoutDispatchResult> {
	const database = await getAccountDatabase();
	const now = Date.now();
	const deliveries = await claimLogoutDeliveries(database, now);
	const result: IOidcLogoutDispatchResult = {
		failed: 0,
		final_failed: 0,
		succeeded: 0,
	};

	for (
		let index = 0;
		index < deliveries.length;
		index += DISPATCH_CONCURRENCY
	) {
		const statuses = await Promise.all(
			deliveries
				.slice(index, index + DISPATCH_CONCURRENCY)
				.map(async (delivery) => {
					const attempt = await deliverLogoutToken(
						database,
						delivery
					);

					return completeDelivery(database, delivery, attempt, now);
				})
		);
		for (const status of statuses) {
			switch (status) {
				case 'failed':
					result.failed += 1;

					break;

				case 'final_failed':
					result.final_failed += 1;

					break;

				case 'succeeded':
					result.succeeded += 1;

					break;

				// No default
			}
		}
	}

	return result;
}

export async function cleanupOidcLogoutDeliveries(
	before: number,
	maxRows: number
) {
	const database = await getAccountDatabase();
	const deletedByAge = await database
		.deleteFrom(DELIVERY_TABLE_NAME)
		.where('completed_at', 'is not', null)
		.where('created_at', '<', before)
		.executeTakeFirst();
	let deletedByCap = 0;
	const completedCount = await database
		.selectFrom(DELIVERY_TABLE_NAME)
		.select((eb) => eb.fn.countAll<number>().as('total_count'))
		.where('completed_at', 'is not', null)
		.executeTakeFirstOrThrow()
		.then((record) =>
			normalizeDatabaseCount(
				record.total_count,
				'invalid-oidc-logout-delivery-count'
			)
		);
	if (completedCount > maxRows) {
		const records = await database
			.selectFrom(DELIVERY_TABLE_NAME)
			.select('id')
			.where('completed_at', 'is not', null)
			.orderBy('created_at', 'asc')
			.orderBy('id', 'asc')
			.limit(completedCount - maxRows)
			.execute();
		if (records.length > 0) {
			const deleted = await database
				.deleteFrom(DELIVERY_TABLE_NAME)
				.where(
					'id',
					'in',
					records.map((record) => record.id)
				)
				.executeTakeFirst();
			deletedByCap = Number(deleted.numDeletedRows);
		}
	}

	return { deletedByAge: Number(deletedByAge.numDeletedRows), deletedByCap };
}
