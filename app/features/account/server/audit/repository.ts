import { type Transaction, sql } from 'kysely';

import { type TSsoActorType } from '@/domain/account/contracts';

import { getAccountDatabase } from '@/features/account/server/persistence/database';

import { normalizeDatabaseCount } from '@/infrastructure/database/queryValues';
import type {
	TAccountAuditLog,
	TAccountAuditLogNew,
	TDatabase,
} from '@/infrastructure/database/schema';
import { escapeSqliteLikePattern } from '@/infrastructure/database/sqlite/queryValues';
import { TABLE_NAME_MAP } from '@/infrastructure/database/tableNames';

import type { IAuditLogWriteInput } from './contracts';

const AUDIT_LOG_TABLE_NAME = TABLE_NAME_MAP.accountAuditLog;
const AUDIT_METADATA_MAX_KEYS = 24;
const AUDIT_METADATA_MAX_STRING_LENGTH = 256;
const AUDIT_METADATA_JSON_MAX_LENGTH = 8192;
const AUDIT_USER_AGENT_MAX_LENGTH = 1024;

interface IAuditMetadataPolicy {
	keys: ReadonlyArray<string>;
	prefixes?: ReadonlyArray<string>;
}

const USER_IDENTITY_METADATA_KEYS = [
	'auth_record_digest',
	'nickname',
	'username',
] as const;
const TARGET_USER_METADATA_KEYS = [
	'target_nickname',
	'target_user_id',
	'target_username',
] as const;

const AUDIT_METADATA_POLICY_MAP: Record<string, IAuditMetadataPolicy> = {
	'account-sync-rebuilt': {
		keys: [
			'namespace_count',
			'state_epoch',
			'sync_generation',
			'total_bytes',
		],
	},
	'admin-archive-announcement': {
		keys: ['announcement_revision', 'changed_fields'],
	},
	'admin-cleanup-expired-sso-tickets': {
		keys: ['deleted_count', 'expired_at'],
	},
	'admin-cleanup-sso-callback-deliveries': {
		keys: [
			'before',
			'deleted_by_age',
			'deleted_by_cap',
			'deleted_count',
			'max_rows',
		],
	},
	'admin-clear-user-data': {
		keys: [
			'state_epoch',
			'sync_generation',
			'sync_status',
			...TARGET_USER_METADATA_KEYS,
		],
	},
	'admin-create-announcement': {
		keys: ['announcement_revision', 'changed_fields'],
	},
	'admin-create-sso-client': {
		keys: ['callback_configured', 'client_id', 'client_name'],
	},
	'admin-create-sso-client-secret': {
		keys: ['client_id', 'label_configured', 'target_record_status'],
	},
	'admin-delete-sso-client': {
		keys: ['client_id', 'revoked_grant_count', 'revoked_ticket_count'],
	},
	'admin-delete-user-sessions': {
		keys: ['deleted_record_count', ...TARGET_USER_METADATA_KEYS],
	},
	'admin-disable-announcement': {
		keys: ['announcement_revision', 'changed_fields'],
	},
	'admin-disable-user': {
		keys: ['next_status', 'previous_status', ...TARGET_USER_METADATA_KEYS],
	},
	'admin-discard-sso-callback': {
		keys: ['callback_id', 'client_id', 'event', 'user_id'],
	},
	'admin-dispatch-sso-callbacks': {
		keys: [
			'deleted_expired_tickets',
			'deleted_final_failed_callbacks',
			'failed',
			'final_failed',
			'succeeded',
		],
	},
	'admin-email-verification-bypass': { keys: ['enabled'] },
	'admin-email-verification-enabled': { keys: ['enabled'] },
	'admin-email-verification-resend': {
		keys: ['locale', 'pending_email', 'purpose', 'source'],
	},
	'admin-email-verification-revoke': { keys: ['enabled'] },
	'admin-email-verification-revoke-email': {
		keys: ['invalidated_pending_email', 'pending_email', 'revoked_email'],
	},
	'admin-email-verification-validate': { keys: ['email'] },
	'admin-enable-announcement': {
		keys: ['announcement_revision', 'changed_fields'],
	},
	'admin-enable-user': {
		keys: ['next_status', 'previous_status', ...TARGET_USER_METADATA_KEYS],
	},
	'admin-feature-group-created': {
		keys: ['group_id', 'member_count', 'module_keys'],
	},
	'admin-feature-group-deleted': { keys: ['group_id', 'group_name'] },
	'admin-feature-group-updated': { keys: ['group_id', 'next', 'previous'] },
	'admin-feature-policy-updated': {
		keys: ['access_level', 'module_key', 'previous_access_level'],
	},
	'admin-login-gate-reset': {
		keys: ['gate_keys'],
		prefixes: ['next_revision_'],
	},
	'admin-login-gate-updated': {
		keys: [
			'next_enabled',
			'next_force_login',
			'previous_enabled',
			'previous_force_login',
		],
		prefixes: ['next_module_', 'previous_module_'],
	},
	'admin-reset-user-password': {
		keys: [
			'must_change_on_next_login',
			'revoked_passkeys',
			...TARGET_USER_METADATA_KEYS,
		],
	},
	'admin-restore-announcement': {
		keys: ['announcement_revision', 'changed_fields'],
	},
	'admin-restore-user': {
		keys: ['next_status', 'previous_status', ...TARGET_USER_METADATA_KEYS],
	},
	'admin-retry-sso-callback': {
		keys: ['callback_id', 'client_id', 'event', 'user_id'],
	},
	'admin-revoke-sso-client-grants': {
		keys: ['client_id', 'reason', 'revoked_count', 'user_id'],
	},
	'admin-revoke-sso-client-secret': {
		keys: ['client_id', 'target_record_status'],
	},
	'admin-revoke-sso-client-tickets': { keys: ['client_id', 'revoked_count'] },
	'admin-revoke-sso-grant': { keys: ['client_id', 'reason', 'user_id'] },
	'admin-revoke-user-sso-grants': {
		keys: ['client_id', 'reason', 'revoked_count', 'user_id'],
	},
	'admin-revoke-user-sso-tickets': { keys: ['revoked_count', 'user_id'] },
	'admin-update-announcement': {
		keys: ['announcement_revision', 'changed_fields'],
	},
	'admin-update-sso-client': {
		keys: ['callback_configured', 'client_id', 'client_name', 'disabled'],
	},
	'admin-update-sso-client-secret': {
		keys: [
			'client_id',
			'disabled_changed',
			'label_changed',
			'target_record_status',
		],
	},
	'admin-user-feature-access-updated': {
		keys: ['next', 'previous', 'user_id'],
	},
	'email-verification-failed': { keys: ['reason'] },
	'email-verification-send-failed': {
		keys: [
			'email',
			'error_code',
			'locale',
			'provider',
			'provider_event_id',
			'request_id',
			'status',
		],
	},
	'email-verification-sent': {
		keys: [
			'email',
			'error_code',
			'locale',
			'provider',
			'provider_event_id',
			'request_id',
			'status',
		],
	},
	'email-verification-succeeded': { keys: ['email'] },
	'user-authorize-sso-client': {
		keys: ['client_id', 'nickname', 'redirect_uri_digest', 'username'],
	},
	'user-change-nickname': {
		keys: ['new_nickname', 'nickname', 'nickname_normalized', 'result'],
	},
	'user-change-password': { keys: ['nickname', 'result', 'username'] },
	'user-change-username': {
		keys: [
			'new_username',
			'new_username_normalized',
			'nickname',
			'old_username',
			'old_username_normalized',
			'result',
			'username',
		],
	},
	'user-clear-account-data': {
		keys: [
			'nickname',
			'state_epoch',
			'sync_generation',
			'sync_status',
			'username',
		],
	},
	'user-delete-account': { keys: [...USER_IDENTITY_METADATA_KEYS] },
	'user-delete-passkey': {
		keys: ['nickname', 'target_record_digest', 'username'],
	},
	'user-email-verification-email-changed': {
		keys: [
			'cancelled_pending_email',
			'locale',
			'pending_email',
			'purpose',
			'source',
		],
	},
	'user-email-verification-removed': { keys: ['email'] },
	'user-import-account-data': { keys: [] },
	'user-login-failed': {
		keys: [
			'identifier',
			'identifier_digest',
			'identifier_type',
			'method',
			'reason',
		],
	},
	'user-login-succeeded': {
		keys: ['method', 'must_change_on_next_login', 'nickname', 'username'],
	},
	'user-logout-all-sessions': {
		keys: [
			'auth_record_digest',
			'deleted_record_count',
			'nickname',
			'username',
		],
	},
	'user-logout-session': { keys: [...USER_IDENTITY_METADATA_KEYS] },
	'user-password-reset-failed': {
		keys: [
			'email',
			'error_code',
			'provider',
			'provider_event_id',
			'request_id',
		],
	},
	'user-password-reset-send-failed': {
		keys: [
			'email',
			'error_code',
			'provider',
			'provider_event_id',
			'request_id',
		],
	},
	'user-password-reset-sent': {
		keys: ['email', 'provider', 'provider_event_id', 'request_id'],
	},
	'user-password-reset-succeeded': { keys: [] },
	'user-register-account': { keys: [...USER_IDENTITY_METADATA_KEYS] },
	'user-register-account-with-passkey': {
		keys: [
			'auth_record_digest',
			'auto_username',
			'backed_up',
			'credential_name',
			'device_type',
			'method',
			'nickname',
			'username',
		],
	},
	'user-register-passkey': {
		keys: ['backed_up', 'device_type', 'nickname', 'username'],
	},
	'user-revoke-session': {
		keys: ['nickname', 'target_record_digest', 'username'],
	},
	'user-revoke-sso-grant': {
		keys: ['client_id', 'nickname', 'reason', 'user_id', 'username'],
	},
	'user-set-initial-password': {
		keys: ['method', 'nickname', 'result', 'username'],
	},
};

export interface IAuditLogListOptions {
	action?: string;
	actorId?: string;
	actorType?: TSsoActorType;
	endTime?: number;
	limit: number;
	offset: number;
	query?: string;
	scope?: string;
	startTime?: number;
	targetId?: string;
	targetType?: string;
}

export interface IAuditLogCleanupOptions {
	before?: number;
	maxRows?: number;
	scope?: string;
}

export interface IAuditLogCleanupResult {
	deletedByAge: number;
	deletedByCap: number;
}

export interface IListAuditLogsResult {
	logs: TAccountAuditLog[];
	totalCount: number;
}

function sanitizeAuditMetadataValue(
	key: string,
	value: unknown
): boolean | null | number | string | undefined {
	if (value === null || typeof value === 'boolean') {
		return value;
	}
	if (typeof value === 'number') {
		return Number.isFinite(value) ? value : String(value);
	}
	if (typeof value === 'string') {
		const maxLength =
			key === 'user_agent'
				? AUDIT_USER_AGENT_MAX_LENGTH
				: AUDIT_METADATA_MAX_STRING_LENGTH;
		return value.trim().slice(0, maxLength);
	}

	return undefined;
}

function serializeAuditMetadata(
	action: string,
	metadata: Record<string, unknown>,
	input: IAuditLogWriteInput
) {
	const policy = AUDIT_METADATA_POLICY_MAP[action];
	const allowedKeys = new Set<string>(policy?.keys);
	const allowedPrefixes = policy?.prefixes ?? [];
	const sanitizedMetadata: Record<string, boolean | null | number | string> =
		{};
	for (const [key, value] of Object.entries(metadata).slice(
		0,
		AUDIT_METADATA_MAX_KEYS
	)) {
		if (
			!allowedKeys.has(key) &&
			!allowedPrefixes.some((prefix) => key.startsWith(prefix))
		) {
			continue;
		}

		const sanitizedValue = sanitizeAuditMetadataValue(key, value);
		if (sanitizedValue !== undefined) {
			sanitizedMetadata[key.slice(0, 64)] = sanitizedValue;
		}
	}

	const ipAddress = input.ipAddress?.trim() ?? '';
	if (ipAddress !== '') {
		sanitizedMetadata['ip_address'] = ipAddress.slice(0, 64);
	}
	const userAgent = input.userAgent?.trim() ?? '';
	if (userAgent !== '') {
		sanitizedMetadata['user_agent'] = userAgent.slice(
			0,
			AUDIT_USER_AGENT_MAX_LENGTH
		);
	}

	const serializedValue = JSON.stringify(sanitizedMetadata);
	if (serializedValue.length > AUDIT_METADATA_JSON_MAX_LENGTH) {
		throw new Error('invalid-audit-log-metadata');
	}

	return serializedValue;
}

function createAuditLogRecord(
	input: IAuditLogWriteInput,
	now: number
): TAccountAuditLogNew {
	return {
		action: input.action,
		actor_id: input.actorId,
		actor_type: input.actorType,
		created_at: now,
		metadata_json: serializeAuditMetadata(
			input.action,
			input.metadata ?? {},
			input
		),
		scope: input.scope,
		target_id: input.targetId,
		target_type: input.targetType,
	};
}

export async function writeAuditLog(
	input: IAuditLogWriteInput,
	now = Date.now()
) {
	const db = await getAccountDatabase();

	await db
		.insertInto(AUDIT_LOG_TABLE_NAME)
		.values(createAuditLogRecord(input, now))
		.execute();
}

export async function writeAuditLogInTransaction(
	trx: Transaction<TDatabase>,
	input: IAuditLogWriteInput,
	now = Date.now()
) {
	await trx
		.insertInto(AUDIT_LOG_TABLE_NAME)
		.values(createAuditLogRecord(input, now))
		.execute();
}

export async function listAuditLogs({
	action,
	actorId,
	actorType,
	endTime,
	limit,
	offset,
	query: searchQuery,
	scope,
	startTime,
	targetId,
	targetType,
}: IAuditLogListOptions): Promise<IListAuditLogsResult> {
	const db = await getAccountDatabase();
	const normalizedSearchQuery = searchQuery?.trim().toLowerCase();
	let logsQuery = db.selectFrom(AUDIT_LOG_TABLE_NAME).selectAll();
	let totalCountQuery = db
		.selectFrom(AUDIT_LOG_TABLE_NAME)
		.select((eb) => eb.fn.countAll<number>().as('total_count'));

	if (scope !== undefined) {
		logsQuery = logsQuery.where('scope', '=', scope);
		totalCountQuery = totalCountQuery.where('scope', '=', scope);
	}
	if (action !== undefined) {
		logsQuery = logsQuery.where('action', '=', action);
		totalCountQuery = totalCountQuery.where('action', '=', action);
	}
	if (actorId !== undefined) {
		logsQuery = logsQuery.where('actor_id', '=', actorId);
		totalCountQuery = totalCountQuery.where('actor_id', '=', actorId);
	}
	if (actorType !== undefined) {
		logsQuery = logsQuery.where('actor_type', '=', actorType);
		totalCountQuery = totalCountQuery.where('actor_type', '=', actorType);
	}
	if (targetId !== undefined) {
		logsQuery = logsQuery.where('target_id', '=', targetId);
		totalCountQuery = totalCountQuery.where('target_id', '=', targetId);
	}
	if (targetType !== undefined) {
		logsQuery = logsQuery.where('target_type', '=', targetType);
		totalCountQuery = totalCountQuery.where('target_type', '=', targetType);
	}
	if (startTime !== undefined) {
		logsQuery = logsQuery.where('created_at', '>=', startTime);
		totalCountQuery = totalCountQuery.where('created_at', '>=', startTime);
	}
	if (endTime !== undefined) {
		logsQuery = logsQuery.where('created_at', '<=', endTime);
		totalCountQuery = totalCountQuery.where('created_at', '<=', endTime);
	}
	if (normalizedSearchQuery !== undefined && normalizedSearchQuery !== '') {
		const likePattern = `%${escapeSqliteLikePattern(normalizedSearchQuery)}%`;
		logsQuery = logsQuery.where((eb) =>
			eb.or([
				sql<boolean>`${sql.ref('scope')} like ${likePattern} escape '\\'`,
				sql<boolean>`${sql.ref('action')} like ${likePattern} escape '\\'`,
				sql<boolean>`${sql.ref('actor_id')} like ${likePattern} escape '\\'`,
				sql<boolean>`${sql.ref('target_type')} like ${likePattern} escape '\\'`,
				sql<boolean>`${sql.ref('target_id')} like ${likePattern} escape '\\'`,
			])
		);
		totalCountQuery = totalCountQuery.where((eb) =>
			eb.or([
				sql<boolean>`${sql.ref('scope')} like ${likePattern} escape '\\'`,
				sql<boolean>`${sql.ref('action')} like ${likePattern} escape '\\'`,
				sql<boolean>`${sql.ref('actor_id')} like ${likePattern} escape '\\'`,
				sql<boolean>`${sql.ref('target_type')} like ${likePattern} escape '\\'`,
				sql<boolean>`${sql.ref('target_id')} like ${likePattern} escape '\\'`,
			])
		);
	}

	const [logs, totalCountRecord] = await Promise.all([
		logsQuery
			.orderBy('created_at', 'desc')
			.orderBy('id', 'desc')
			.limit(limit)
			.offset(offset)
			.execute(),
		totalCountQuery.executeTakeFirstOrThrow(),
	]);

	return {
		logs,
		totalCount: normalizeDatabaseCount(
			totalCountRecord.total_count,
			'invalid-audit-log-count'
		),
	};
}

export async function cleanupAuditLogs({
	before,
	maxRows,
	scope,
}: IAuditLogCleanupOptions): Promise<IAuditLogCleanupResult> {
	const db = await getAccountDatabase();
	let deletedByAge = 0;
	let deletedByCap = 0;

	if (before !== undefined) {
		let deleteQuery = db
			.deleteFrom(AUDIT_LOG_TABLE_NAME)
			.where('created_at', '<', before);
		if (scope !== undefined) {
			deleteQuery = deleteQuery.where('scope', '=', scope);
		}

		const result = await deleteQuery.executeTakeFirst();
		deletedByAge = Number(result.numDeletedRows);
	}

	if (maxRows !== undefined && maxRows >= 0) {
		let cutoffQuery = db.selectFrom(AUDIT_LOG_TABLE_NAME);
		if (scope !== undefined) {
			cutoffQuery = cutoffQuery.where('scope', '=', scope);
		}
		const cutoff = await cutoffQuery
			.select(['created_at', 'id'])
			.orderBy('created_at', 'desc')
			.orderBy('id', 'desc')
			.offset(maxRows)
			.limit(1)
			.executeTakeFirst();

		if (cutoff !== undefined) {
			let deleteQuery = db
				.deleteFrom(AUDIT_LOG_TABLE_NAME)
				.where((eb) =>
					eb.or([
						eb('created_at', '<', cutoff.created_at),
						eb.and([
							eb('created_at', '=', cutoff.created_at),
							eb('id', '<=', cutoff.id),
						]),
					])
				);
			if (scope !== undefined) {
				deleteQuery = deleteQuery.where('scope', '=', scope);
			}

			const result = await deleteQuery.executeTakeFirst();
			deletedByCap = Number(result.numDeletedRows);
		}
	}

	return { deletedByAge, deletedByCap };
}
