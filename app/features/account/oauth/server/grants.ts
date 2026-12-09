import { type Transaction } from 'kysely';

import { USER_STATUS_MAP } from '@/domain/account/contracts';

import type { TAuthenticatedSessionIdentity } from '@/features/account/server/persistence/contracts';
import { getAccountDatabase } from '@/features/account/server/persistence/database';
import { lockActiveUserSessionInTransaction } from '@/features/account/server/persistence/repositories/sessions';

import type { TDatabase, TUser } from '@/infrastructure/database/schema';
import { TABLE_NAME_MAP } from '@/infrastructure/database/tableNames';

import { type TLocale } from '@/shared/i18n/locale';

import {
	getLocalizedOAuthClientName,
	readOAuthClientNameTranslations,
} from './validation';

const CLIENT_TABLE_NAME = TABLE_NAME_MAP.oauthClient;
const GRANT_TABLE_NAME = TABLE_NAME_MAP.oauthUserClientGrant;

export function getOAuthUserStatusError(user: TUser) {
	if (user.status === USER_STATUS_MAP.disabled) {
		return 'user-disabled';
	}
	if (user.status === USER_STATUS_MAP.deleted) {
		return 'user-deleted';
	}

	return null;
}

export function createOAuthUserClientGrant(
	record: Awaited<
		ReturnType<typeof listOAuthUserClientGrantsForUserInTransaction>
	>[number],
	locale: TLocale
) {
	return {
		client: {
			id: record.client_id,
			name: getLocalizedOAuthClientName(
				{
					name: record.client_name,
					name_translations: readOAuthClientNameTranslations(
						record.client_name_translations
					),
				},
				locale
			),
		},
		created_at: record.created_at,
		updated_at: record.updated_at,
	};
}

export async function listOAuthUserClientGrantsForUserInTransaction(
	trx: Transaction<TDatabase>,
	userId: TUser['id']
) {
	return trx
		.selectFrom(GRANT_TABLE_NAME)
		.innerJoin(
			CLIENT_TABLE_NAME,
			`${GRANT_TABLE_NAME}.client_id`,
			`${CLIENT_TABLE_NAME}.id`
		)
		.select([
			`${CLIENT_TABLE_NAME}.id as client_id`,
			`${CLIENT_TABLE_NAME}.name as client_name`,
			`${CLIENT_TABLE_NAME}.name_translations_json as client_name_translations`,
			`${GRANT_TABLE_NAME}.created_at`,
			`${GRANT_TABLE_NAME}.updated_at`,
		])
		.where(`${GRANT_TABLE_NAME}.user_id`, '=', userId)
		.orderBy(`${GRANT_TABLE_NAME}.updated_at`, 'desc')
		.orderBy(`${CLIENT_TABLE_NAME}.id`, 'asc')
		.execute();
}

export async function listOAuthUserClientGrantsForActiveUserSession(
	userId: TUser['id'],
	session: TAuthenticatedSessionIdentity,
	locale: TLocale
) {
	const db = await getAccountDatabase();

	const result = await db.transaction().execute(async (trx) => {
		if (!(await lockActiveUserSessionInTransaction(trx, userId, session))) {
			return { status: 'unauthorized' as const };
		}

		return {
			records: await listOAuthUserClientGrantsForUserInTransaction(
				trx,
				userId
			),
			status: 'ok' as const,
		};
	});
	if (result.status === 'unauthorized') {
		return result;
	}

	return {
		grants: result.records.map((record) =>
			createOAuthUserClientGrant(record, locale)
		),
		status: 'ok' as const,
	};
}
