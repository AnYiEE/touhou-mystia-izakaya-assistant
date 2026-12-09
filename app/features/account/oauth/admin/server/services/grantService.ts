import { type TUserStatus } from '@/domain/account/contracts';

import type {
	IAdminOAuthClientUsersData,
	IAdminOAuthGrantListData,
	IAdminOAuthGrantMutationData,
	IAdminOAuthUserGrantsData,
} from '@/features/account/contracts';
import { type TOAuthAdminClientStatusFilter } from '@/features/account/oauth/server/persistence/clients';
import {
	type IAdminOAuthGrantListOptions as IRepositoryAdminOAuthGrantListOptions,
	type IOAuthGrantListOptions as IRepositoryOAuthGrantListOptions,
	deleteOAuthUserClientGrant,
	deleteOAuthUserClientGrantsByClient,
	deleteOAuthUserClientGrantsByUser,
	listAdminOAuthGrants,
	listOAuthClientGrantsForUserAsAdmin,
	listOAuthUserClientGrantsForClient,
} from '@/features/account/oauth/server/persistence/grants';
import { findUserById } from '@/features/account/server/persistence/repositories/users';
import {
	checkUserStatus,
	createAccountUserSummary,
} from '@/features/account/server/presentation/user';
import {
	checkAdminPagination,
	getReachableAdminTotalCount,
} from '@/features/admin/server/pagination';

export type TAdminOAuthGrantServiceError =
	| 'invalid-object-structure'
	| 'oauth-client-not-found'
	| 'oauth-grant-not-found'
	| 'user-not-found';

export type TAdminOAuthGrantServiceResult<TData> =
	| { data: TData; status: 'ok' }
	| { error: TAdminOAuthGrantServiceError; status: 'error' };

export const ADMIN_OAUTH_GRANT_SERVICE_ERROR_STATUS_MAP: Record<
	TAdminOAuthGrantServiceError,
	number
> = {
	'invalid-object-structure': 400,
	'oauth-client-not-found': 404,
	'oauth-grant-not-found': 404,
	'user-not-found': 404,
};

export interface IAdminOAuthGrantListOptions {
	page: number;
	pageSize: number;
	query?: string;
}

export interface IAdminOAuthGrantGlobalListOptions extends IAdminOAuthGrantListOptions {
	clientId?: string;
	clientStatus?: TOAuthAdminClientStatusFilter;
	userId?: string;
	userStatus?: TUserStatus;
}

export interface IAdminOAuthGrantRevokeInput {
	adminId: string | null;
	ipAddress?: string | null;
	reason?: string;
	userAgent?: string | null;
}

interface IWriteGrantRevokeAuditInput {
	action: string;
	adminId: string | null;
	clientId?: string | undefined;
	ipAddress?: string | null | undefined;
	reason: string;
	revokedCount?: number | undefined;
	targetId: string | null;
	targetType: string;
	userAgent?: string | null | undefined;
	userId?: string | undefined;
}

function normalizeReason(value: string | undefined) {
	const trimmedValue = value?.trim() ?? '';

	return trimmedValue === ''
		? 'admin-revoke-grant'
		: trimmedValue.slice(0, 160);
}

function createGrantRevokeAuditLogInput(
	auditModule: typeof import('@/features/account/admin/server/audit/service'),
	{
		action,
		adminId,
		clientId,
		ipAddress,
		reason,
		revokedCount,
		targetId,
		targetType,
		userAgent,
		userId,
	}: IWriteGrantRevokeAuditInput
) {
	return {
		action,
		actorId: adminId,
		actorType: 'admin',
		metadata: {
			...(clientId === undefined ? {} : { client_id: clientId }),
			...(revokedCount === undefined
				? {}
				: { revoked_count: revokedCount }),
			reason,
			...(userId === undefined ? {} : { user_id: userId }),
		},
		scope: 'oauth',
		targetId,
		targetType,
		...(ipAddress === undefined ? {} : { ipAddress }),
		...(userAgent === undefined ? {} : { userAgent }),
	} satisfies Parameters<typeof auditModule.writeAdminAuditLog>[0];
}

function createRepositoryListOptions({
	page,
	pageSize,
	query,
}: IAdminOAuthGrantListOptions): IRepositoryOAuthGrantListOptions {
	const options = {
		limit: pageSize,
		offset: (page - 1) * pageSize,
	} satisfies IRepositoryOAuthGrantListOptions;

	return query === undefined ? options : { ...options, query };
}

function checkClientStatusFilter(
	value: TOAuthAdminClientStatusFilter | undefined
) {
	return [undefined, 'active', 'disabled'].includes(value);
}

function checkGlobalGrantListOptions(
	options: IAdminOAuthGrantGlobalListOptions
) {
	return (
		checkAdminPagination(options) &&
		checkClientStatusFilter(options.clientStatus) &&
		(options.userStatus === undefined ||
			checkUserStatus(options.userStatus))
	);
}

function createRepositoryGlobalListOptions({
	clientId,
	clientStatus,
	page,
	pageSize,
	query,
	userId,
	userStatus,
}: IAdminOAuthGrantGlobalListOptions): IRepositoryAdminOAuthGrantListOptions {
	return {
		limit: pageSize,
		offset: (page - 1) * pageSize,
		...(clientId === undefined ? {} : { clientId }),
		...(clientStatus === undefined ? {} : { clientStatus }),
		...(query === undefined ? {} : { query }),
		...(userId === undefined ? {} : { userId }),
		...(userStatus === undefined ? {} : { userStatus }),
	};
}

function createAdminOAuthGrantListData(
	grants: Awaited<ReturnType<typeof listAdminOAuthGrants>>['grants'],
	totalCount: number,
	page: number,
	pageSize: number
): IAdminOAuthGrantListData {
	const reachableTotalCount = getReachableAdminTotalCount(
		totalCount,
		pageSize
	);

	return {
		grants: grants.map((grant) => ({
			client: {
				disabled_at: grant.client_disabled_at,
				id: grant.client_id,
				name: grant.client_name,
				updated_at: grant.client_updated_at,
			},
			created_at: grant.grant_created_at,
			updated_at: grant.grant_updated_at,
			user: createAccountUserSummary({
				created_at: grant.user_created_at,
				id: grant.user_id,
				last_login_at: grant.user_last_login_at,
				nickname: grant.user_nickname,
				state_epoch: grant.user_state_epoch,
				status: grant.user_status,
				sync_generation: grant.user_sync_generation,
				sync_status: grant.user_sync_status,
				username: grant.username,
			}),
		})),
		page,
		page_size: pageSize,
		total_count: reachableTotalCount,
		total_pages: Math.ceil(reachableTotalCount / pageSize),
	};
}

export async function listAdminOAuthClientUsers(
	clientId: string,
	options: IAdminOAuthGrantListOptions
): Promise<TAdminOAuthGrantServiceResult<IAdminOAuthClientUsersData>> {
	if (!checkAdminPagination(options)) {
		return { error: 'invalid-object-structure', status: 'error' };
	}

	const oauthModule = await import('@/features/account/oauth/server/clients');
	const client = await oauthModule.getOAuthClientById(clientId);
	if (client === null) {
		return { error: 'oauth-client-not-found', status: 'error' };
	}

	const { page, pageSize } = options;
	const { grants, totalCount } = await listOAuthUserClientGrantsForClient(
		clientId,
		createRepositoryListOptions(options)
	);
	const reachableTotalCount = getReachableAdminTotalCount(
		totalCount,
		pageSize
	);

	return {
		data: {
			grants: grants.map((grant) => ({
				created_at: grant.grant_created_at,
				updated_at: grant.grant_updated_at,
				user: createAccountUserSummary({
					created_at: grant.user_created_at,
					id: grant.user_id,
					last_login_at: grant.user_last_login_at,
					nickname: grant.user_nickname,
					state_epoch: grant.user_state_epoch,
					status: grant.user_status,
					sync_generation: grant.user_sync_generation,
					sync_status: grant.user_sync_status,
					username: grant.username,
				}),
			})),
			page,
			page_size: pageSize,
			total_count: reachableTotalCount,
			total_pages: Math.ceil(reachableTotalCount / pageSize),
		},
		status: 'ok',
	};
}

export async function listAdminOAuthUserGrants(
	userId: string,
	options: IAdminOAuthGrantListOptions
): Promise<TAdminOAuthGrantServiceResult<IAdminOAuthUserGrantsData>> {
	if (!checkAdminPagination(options)) {
		return { error: 'invalid-object-structure', status: 'error' };
	}

	const user = await findUserById(userId);
	if (user === null) {
		return { error: 'user-not-found', status: 'error' };
	}

	const { page, pageSize } = options;
	const { grants, totalCount } = await listOAuthClientGrantsForUserAsAdmin(
		userId,
		createRepositoryListOptions(options)
	);
	const reachableTotalCount = getReachableAdminTotalCount(
		totalCount,
		pageSize
	);

	return {
		data: {
			grants: grants.map((grant) => ({
				client: {
					disabled_at: grant.client_disabled_at,
					id: grant.client_id,
					name: grant.client_name,
					updated_at: grant.client_updated_at,
				},
				created_at: grant.grant_created_at,
				updated_at: grant.grant_updated_at,
			})),
			page,
			page_size: pageSize,
			total_count: reachableTotalCount,
			total_pages: Math.ceil(reachableTotalCount / pageSize),
		},
		status: 'ok',
	};
}

export async function listAdminOAuthGrantRelations(
	options: IAdminOAuthGrantGlobalListOptions
): Promise<TAdminOAuthGrantServiceResult<IAdminOAuthGrantListData>> {
	if (!checkGlobalGrantListOptions(options)) {
		return { error: 'invalid-object-structure', status: 'error' };
	}

	const { page, pageSize } = options;
	const { grants, totalCount } = await listAdminOAuthGrants(
		createRepositoryGlobalListOptions(options)
	);

	return {
		data: createAdminOAuthGrantListData(grants, totalCount, page, pageSize),
		status: 'ok',
	};
}

export async function revokeAdminOAuthGrant(
	clientId: string,
	userId: string,
	input: IAdminOAuthGrantRevokeInput
): Promise<TAdminOAuthGrantServiceResult<IAdminOAuthGrantMutationData>> {
	const oauthModule = await import('@/features/account/oauth/server/clients');
	const [client, user] = await Promise.all([
		oauthModule.getOAuthClientById(clientId),
		findUserById(userId),
	]);
	if (client === null) {
		return { error: 'oauth-client-not-found', status: 'error' };
	}
	if (user === null) {
		return { error: 'user-not-found', status: 'error' };
	}

	const reason = normalizeReason(input.reason);
	const auditModule =
		await import('@/features/account/admin/server/audit/service');
	const revoked = await deleteOAuthUserClientGrant(
		userId,
		clientId,
		{ actorId: input.adminId, actorType: 'admin', reason },
		(trx, auditNow) =>
			auditModule.writeAdminAuditLogInTransaction(
				trx,
				createGrantRevokeAuditLogInput(auditModule, {
					action: 'admin-revoke-oauth-grant',
					adminId: input.adminId,
					clientId,
					reason,
					targetId: `${clientId}:${userId}`,
					targetType: 'oauth_grant',
					userId,
					...(input.ipAddress === undefined
						? {}
						: { ipAddress: input.ipAddress }),
					...(input.userAgent === undefined
						? {}
						: { userAgent: input.userAgent }),
				}),
				auditNow
			)
	);
	if (!revoked) {
		return { error: 'oauth-grant-not-found', status: 'error' };
	}

	return { data: { message: 'oauth-grant-revoked' }, status: 'ok' };
}

export async function revokeAdminOAuthGrantsForClient(
	clientId: string,
	input: IAdminOAuthGrantRevokeInput
): Promise<TAdminOAuthGrantServiceResult<IAdminOAuthGrantMutationData>> {
	const oauthModule = await import('@/features/account/oauth/server/clients');
	const client = await oauthModule.getOAuthClientById(clientId);
	if (client === null) {
		return { error: 'oauth-client-not-found', status: 'error' };
	}

	const reason = normalizeReason(input.reason);
	const auditModule =
		await import('@/features/account/admin/server/audit/service');
	const revokedCount = await deleteOAuthUserClientGrantsByClient(
		clientId,
		{ actorId: input.adminId, actorType: 'admin', reason },
		(trx, auditNow, deletedCount) =>
			auditModule.writeAdminAuditLogInTransaction(
				trx,
				createGrantRevokeAuditLogInput(auditModule, {
					action: 'admin-revoke-oauth-client-grants',
					adminId: input.adminId,
					clientId,
					reason,
					revokedCount: deletedCount,
					targetId: clientId,
					targetType: 'oauth_client',
					...(input.ipAddress === undefined
						? {}
						: { ipAddress: input.ipAddress }),
					...(input.userAgent === undefined
						? {}
						: { userAgent: input.userAgent }),
				}),
				auditNow
			)
	);
	return {
		data: { message: 'oauth-grants-revoked', revoked_count: revokedCount },
		status: 'ok',
	};
}

export async function revokeAdminOAuthGrantsForUser(
	userId: string,
	input: IAdminOAuthGrantRevokeInput
): Promise<TAdminOAuthGrantServiceResult<IAdminOAuthGrantMutationData>> {
	const user = await findUserById(userId);
	if (user === null) {
		return { error: 'user-not-found', status: 'error' };
	}

	const reason = normalizeReason(input.reason);
	const auditModule =
		await import('@/features/account/admin/server/audit/service');
	const revokedCount = await deleteOAuthUserClientGrantsByUser(
		userId,
		{ actorId: input.adminId, actorType: 'admin', reason },
		(trx, auditNow, deletedCount) =>
			auditModule.writeAdminAuditLogInTransaction(
				trx,
				createGrantRevokeAuditLogInput(auditModule, {
					action: 'admin-revoke-user-oauth-grants',
					adminId: input.adminId,
					reason,
					revokedCount: deletedCount,
					targetId: userId,
					targetType: 'user',
					userId,
					...(input.ipAddress === undefined
						? {}
						: { ipAddress: input.ipAddress }),
					...(input.userAgent === undefined
						? {}
						: { userAgent: input.userAgent }),
				}),
				auditNow
			)
	);
	return {
		data: { message: 'oauth-grants-revoked', revoked_count: revokedCount },
		status: 'ok',
	};
}
