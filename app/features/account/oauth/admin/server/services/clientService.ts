import type {
	IAdminOAuthClientCreateBody,
	IAdminOAuthClientDetailData,
	IAdminOAuthClientListData,
	IAdminOAuthClientListRecord,
	IAdminOAuthClientMutationData,
	IAdminOAuthClientUpdateBody,
} from '@/features/account/contracts';
import {
	createOAuthClient,
	deleteOAuthClient,
	listAdminOAuthClientSummaries,
	updateOAuthClientConfig,
	updateOAuthClientConfigWithSessionInvalidation,
} from '@/features/account/oauth/server/persistence/clients';
import {
	createOAuthClientPublicProfile,
	readOAuthClientNameTranslations,
	validateOAuthClientConfig,
} from '@/features/account/oauth/server/validation';
import {
	checkAdminPagination,
	getReachableAdminTotalCount,
} from '@/features/admin/server/pagination';

import { checkSqlitePrimaryKeyOrUniqueConstraintError } from '@/infrastructure/database/sqlite/constraintErrors';

const DUMMY_SECRET_HASH = '0'.repeat(64);

export type TAdminOAuthClientServiceError =
	| 'client-disabled'
	| 'invalid-object-structure'
	| 'oauth-client-conflict'
	| 'oauth-client-not-found';

export type TAdminOAuthClientServiceResult<TData> =
	| { data: TData; status: 'ok' }
	| { error: TAdminOAuthClientServiceError; status: 'error' };

export type TAdminOAuthClientStatusFilter = 'active' | 'disabled';
export type TAdminOAuthClientLogoutFilter = 'configured' | 'missing';

export interface IAdminOAuthClientListOptions {
	hasGrants?: boolean;
	logout?: TAdminOAuthClientLogoutFilter;
	page: number;
	pageSize: number;
	query?: string;
	status?: TAdminOAuthClientStatusFilter;
}

export interface IAdminOAuthClientMutationInput {
	adminId?: string | null;
	ipAddress?: string | null;
	userAgent?: string | null;
}

type TAdminOAuthClientListInputOptions = Omit<
	IAdminOAuthClientListOptions,
	'page' | 'pageSize'
> &
	Partial<Pick<IAdminOAuthClientListOptions, 'page' | 'pageSize'>>;

export const ADMIN_OAUTH_CLIENT_SERVICE_ERROR_STATUS_MAP: Record<
	TAdminOAuthClientServiceError,
	number
> = {
	'client-disabled': 403,
	'invalid-object-structure': 400,
	'oauth-client-conflict': 409,
	'oauth-client-not-found': 404,
};

function checkListOptions(options: IAdminOAuthClientListOptions) {
	return (
		checkAdminPagination(options) &&
		[undefined, 'active', 'disabled'].includes(options.status) &&
		[undefined, 'configured', 'missing'].includes(options.logout)
	);
}

async function readPublicClientProfile(id: string) {
	const oauthModule = await import('@/features/account/oauth/server/clients');
	const client = await oauthModule.getOAuthClientById(id);

	return client === null ? null : createOAuthClientPublicProfile(client);
}

export async function listAdminOAuthClients(
	options: TAdminOAuthClientListInputOptions = {}
): Promise<TAdminOAuthClientServiceResult<IAdminOAuthClientListData>> {
	const resolvedOptions: IAdminOAuthClientListOptions = {
		...options,
		page: options.page ?? 1,
		pageSize: options.pageSize ?? 20,
	};
	if (!checkListOptions(resolvedOptions)) {
		return { error: 'invalid-object-structure', status: 'error' };
	}

	const { hasGrants, logout, page, pageSize, query, status } =
		resolvedOptions;
	const result = await listAdminOAuthClientSummaries({
		limit: pageSize,
		offset: (page - 1) * pageSize,
		...(hasGrants === undefined ? {} : { hasGrants }),
		...(logout === undefined ? {} : { logout }),
		...(query === undefined ? {} : { query }),
		...(status === undefined ? {} : { status }),
	});
	const records: IAdminOAuthClientListRecord[] = result.clients.map(
		(client) => ({
			active_secret_count: client.active_secret_count,
			backchannel_logout_uri: client.backchannel_logout_uri,
			created_at: client.created_at,
			custom_scheme_redirect_uris: JSON.parse(
				client.custom_scheme_redirect_uris
			) as string[],
			disabled_at: client.disabled_at,
			grant_count: client.grant_count,
			https_redirect_uris: JSON.parse(
				client.https_redirect_uris
			) as string[],
			id: client.id,
			last_secret_used_at: client.last_secret_used_at,
			loopback_redirect_paths: JSON.parse(
				client.loopback_redirect_paths
			) as string[],
			name: client.name,
			name_translations: readOAuthClientNameTranslations(
				client.name_translations_json
			),
			updated_at: client.updated_at,
		})
	);
	const reachableTotalCount = getReachableAdminTotalCount(
		result.totalCount,
		pageSize
	);

	return {
		data: {
			clients: records,
			metrics: result.metrics,
			page,
			page_size: pageSize,
			total_count: reachableTotalCount,
			total_pages: Math.ceil(reachableTotalCount / pageSize),
		},
		status: 'ok',
	};
}

export async function getAdminOAuthClient(
	id: string
): Promise<TAdminOAuthClientServiceResult<IAdminOAuthClientDetailData>> {
	const client = await readPublicClientProfile(id);
	if (client === null) {
		return { error: 'oauth-client-not-found', status: 'error' };
	}

	return { data: { client }, status: 'ok' };
}

async function createMutationSuccessResult(
	id: string,
	clientSecret?: string
): Promise<TAdminOAuthClientServiceResult<IAdminOAuthClientMutationData>> {
	const client = await readPublicClientProfile(id);
	if (client === null) {
		return { error: 'oauth-client-not-found', status: 'error' };
	}

	return {
		data: {
			client,
			...(clientSecret === undefined
				? {}
				: { client_secret: clientSecret }),
		},
		status: 'ok',
	};
}

function createClientAuditLogInput(
	auditModule: typeof import('@/features/account/admin/server/audit/service'),
	action: string,
	targetId: string,
	input: IAdminOAuthClientMutationInput | undefined,
	metadata: Record<string, unknown> = {}
) {
	return {
		action,
		actorId: input?.adminId ?? null,
		actorType: 'admin',
		metadata,
		scope: 'oauth',
		targetId,
		targetType: 'oauth_client',
		...(input?.ipAddress === undefined
			? {}
			: { ipAddress: input.ipAddress }),
		...(input?.userAgent === undefined
			? {}
			: { userAgent: input.userAgent }),
	} satisfies Parameters<typeof auditModule.writeAdminAuditLog>[0];
}

export async function createAdminOAuthClient(
	body: IAdminOAuthClientCreateBody,
	input: IAdminOAuthClientMutationInput = {}
): Promise<TAdminOAuthClientServiceResult<IAdminOAuthClientMutationData>> {
	try {
		const auditModule =
			await import('@/features/account/admin/server/audit/service');
		const result = await createOAuthClient(
			body,
			(trx, auditNow, createdResult) =>
				auditModule.writeAdminAuditLogInTransaction(
					trx,
					createClientAuditLogInput(
						auditModule,
						'admin-create-oauth-client',
						createdResult.client.id,
						input,
						{
							backchannel_logout_configured:
								body.backchannel_logout_uri !== null,
							client_id: createdResult.client.id,
							client_name: body.name,
						}
					),
					auditNow
				)
		);

		return await createMutationSuccessResult(
			result.client.id,
			result.client_secret
		);
	} catch (error) {
		if (checkSqlitePrimaryKeyOrUniqueConstraintError(error)) {
			return { error: 'oauth-client-conflict', status: 'error' };
		}

		throw error;
	}
}

export async function updateAdminOAuthClient(
	id: string,
	body: IAdminOAuthClientUpdateBody,
	input: IAdminOAuthClientMutationInput = {}
): Promise<TAdminOAuthClientServiceResult<IAdminOAuthClientMutationData>> {
	if (body.id !== id) {
		return { error: 'invalid-object-structure', status: 'error' };
	}

	const oauthModule = await import('@/features/account/oauth/server/clients');
	const currentClient = await oauthModule.getOAuthClientById(id);
	if (currentClient === null) {
		return { error: 'oauth-client-not-found', status: 'error' };
	}

	const nextDisabledAt = body.disabled
		? (currentClient.disabled_at ?? Date.now())
		: null;
	if (
		!validateOAuthClientConfig({
			backchannel_logout_uri: body.backchannel_logout_uri,
			custom_scheme_redirect_uris: body.custom_scheme_redirect_uris,
			https_redirect_uris: body.https_redirect_uris,
			id: body.id,
			loopback_redirect_paths: body.loopback_redirect_paths,
			name: body.name,
			name_translations: body.name_translations,
			secret_hashes: [DUMMY_SECRET_HASH],
		})
	) {
		return { error: 'invalid-object-structure', status: 'error' };
	}

	const updateInput = {
		backchannel_logout_uri: body.backchannel_logout_uri,
		custom_scheme_redirect_uris: body.custom_scheme_redirect_uris,
		disabled_at: nextDisabledAt,
		https_redirect_uris: body.https_redirect_uris,
		id: body.id,
		loopback_redirect_paths: body.loopback_redirect_paths,
		name: body.name,
		name_translations: body.name_translations,
	};
	const auditModule =
		await import('@/features/account/admin/server/audit/service');
	const writeUpdateAuditLog = (
		trx: Parameters<typeof auditModule.writeAdminAuditLogInTransaction>[0],
		auditNow: number,
		updatedClient: NonNullable<
			Awaited<ReturnType<typeof updateOAuthClientConfig>>
		>
	) =>
		auditModule.writeAdminAuditLogInTransaction(
			trx,
			createClientAuditLogInput(
				auditModule,
				'admin-update-oauth-client',
				id,
				input,
				{
					backchannel_logout_configured:
						body.backchannel_logout_uri !== null,
					client_id: id,
					client_name: body.name,
					disabled: updatedClient.disabled_at !== null,
				}
			),
			auditNow
		);
	const updated =
		currentClient.disabled_at === null && nextDisabledAt !== null
			? await updateOAuthClientConfigWithSessionInvalidation(
					{ ...updateInput, shouldInvalidateSessions: true },
					writeUpdateAuditLog
				)
			: await updateOAuthClientConfig(updateInput, writeUpdateAuditLog);
	if (updated === null) {
		return { error: 'oauth-client-not-found', status: 'error' };
	}

	return createMutationSuccessResult(id);
}

export async function deleteAdminOAuthClient(
	id: string,
	input: IAdminOAuthClientMutationInput = {}
) {
	const auditModule =
		await import('@/features/account/admin/server/audit/service');
	const result = await deleteOAuthClient(
		id,
		{
			actor: {
				actorId: input.adminId ?? null,
				actorType: 'admin',
				reason: 'admin-delete-client',
			},
		},
		(trx, auditNow, deleteResult) =>
			auditModule.writeAdminAuditLogInTransaction(
				trx,
				createClientAuditLogInput(
					auditModule,
					'admin-delete-oauth-client',
					id,
					input,
					{
						client_id: id,
						revoked_grant_count: deleteResult.revokedGrantCount,
					}
				),
				auditNow
			)
	);

	return result === null
		? ({ error: 'oauth-client-not-found', status: 'error' } as const)
		: ({
				data: { message: 'oauth-client-deleted' },
				status: 'ok',
			} as const);
}
