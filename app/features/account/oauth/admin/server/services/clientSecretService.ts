import type {
	IAdminOAuthClientProfile,
	IAdminOAuthClientSecretListData,
	IAdminOAuthClientSecretMutationData,
	IAdminOAuthClientSecretRecord,
} from '@/features/account/contracts';
import {
	type TOAuthClientSecretMutationError,
	createOAuthClientSecretForClient,
	listOAuthClientSecrets,
	revokeOAuthClientSecret,
	updateOAuthClientSecret,
} from '@/features/account/oauth/server/persistence/clientSecrets';
import { createOAuthClientPublicProfile } from '@/features/account/oauth/server/validation';

import type { TOAuthClientSecret } from '@/infrastructure/database/schema';

import {
	canIncrementNonNegativeSafeInteger,
	isNonNegativeSafeInteger,
	isNullableNonNegativeSafeInteger,
} from '@/shared/utilities/numbers/check';

export type TAdminOAuthClientSecretServiceError =
	| 'client-disabled'
	| 'invalid-object-structure'
	| 'last-active-secret'
	| 'oauth-client-not-found'
	| 'oauth-client-secret-invalid-state'
	| 'oauth-client-secret-not-found';

export type TAdminOAuthClientSecretServiceResult<TData> =
	| { data: TData; status: 'ok' }
	| { error: TAdminOAuthClientSecretServiceError; status: 'error' };

export const ADMIN_OAUTH_CLIENT_SECRET_SERVICE_ERROR_STATUS_MAP: Record<
	TAdminOAuthClientSecretServiceError,
	number
> = {
	'client-disabled': 403,
	'invalid-object-structure': 400,
	'last-active-secret': 409,
	'oauth-client-not-found': 404,
	'oauth-client-secret-invalid-state': 500,
	'oauth-client-secret-not-found': 404,
};

export interface IAdminOAuthClientSecretCreateInput {
	adminId?: string | null;
	label?: string;
}

export interface IAdminOAuthClientSecretUpdateInput {
	adminId?: string | null;
	disabled?: boolean;
	ipAddress?: string | null;
	label?: string | null;
	userAgent?: string | null;
}

interface IAdminOAuthClientSecretAuditInput {
	adminId?: string | null;
	ipAddress?: string | null;
	userAgent?: string | null;
}

function normalizeLabel(value: string | null | undefined) {
	const trimmedValue = value?.trim() ?? '';

	return trimmedValue === '' ? null : trimmedValue.slice(0, 80);
}

function createSecretRecord(
	secret: TOAuthClientSecret
): IAdminOAuthClientSecretRecord {
	if (
		!isNonNegativeSafeInteger(secret.created_at) ||
		!isNullableNonNegativeSafeInteger(secret.disabled_at) ||
		!isNullableNonNegativeSafeInteger(secret.last_used_at) ||
		!canIncrementNonNegativeSafeInteger(secret.position) ||
		!isNullableNonNegativeSafeInteger(secret.revoked_at)
	) {
		throw new Error('invalid-oauth-client-secret-record');
	}

	let status: IAdminOAuthClientSecretRecord['status'] = 'active';
	if (secret.revoked_at !== null) {
		status = 'revoked';
	} else if (secret.disabled_at !== null) {
		status = 'disabled';
	}

	return {
		client_id: secret.client_id,
		created_at: secret.created_at,
		created_by_admin: secret.created_by_admin,
		disabled_at: secret.disabled_at,
		id: secret.id,
		label: secret.label,
		last_used_at: secret.last_used_at,
		position: secret.position,
		revoked_at: secret.revoked_at,
		secret_hash_prefix: secret.secret_hash.slice(0, 12),
		status,
	};
}

async function readPublicClientProfile(
	clientId: string
): Promise<IAdminOAuthClientProfile | null> {
	const oauthModule = await import('@/features/account/oauth/server/clients');
	const client = await oauthModule.getOAuthClientById(clientId);

	return client === null ? null : createOAuthClientPublicProfile(client);
}

async function checkMutableClient(clientId: string) {
	const client = await readPublicClientProfile(clientId);
	if (client === null) {
		return {
			error: 'oauth-client-not-found' as const,
			status: 'error' as const,
		};
	}
	if (client.disabled_at !== null) {
		return { error: 'client-disabled' as const, status: 'error' as const };
	}

	return { client, status: 'ok' as const };
}

async function createMutationResult(
	clientId: string,
	secret: TOAuthClientSecret,
	message: string,
	clientSecret?: string
): Promise<
	TAdminOAuthClientSecretServiceResult<IAdminOAuthClientSecretMutationData>
> {
	const client = await readPublicClientProfile(clientId);
	if (client === null) {
		return { error: 'oauth-client-not-found', status: 'error' };
	}

	return {
		data: {
			client,
			message,
			secret: createSecretRecord(secret),
			...(clientSecret === undefined
				? {}
				: { client_secret: clientSecret }),
		},
		status: 'ok',
	};
}

function mapRepositoryError(error: TOAuthClientSecretMutationError) {
	return { error, status: 'error' as const };
}

function createSecretAuditLogInput(
	auditModule: typeof import('@/features/account/admin/server/audit/service'),
	action: string,
	clientId: string,
	secret: TOAuthClientSecret,
	input: IAdminOAuthClientSecretAuditInput,
	metadata: Record<string, unknown> = {}
) {
	return {
		action,
		actorId: input.adminId ?? null,
		actorType: 'admin',
		metadata: {
			client_id: clientId,
			target_record_status:
				secret.revoked_at === null
					? secret.disabled_at === null
						? 'active'
						: 'disabled'
					: 'revoked',
			...metadata,
		},
		scope: 'oauth',
		targetId: secret.id,
		targetType: 'oauth_client_secret',
		...(input.ipAddress === undefined
			? {}
			: { ipAddress: input.ipAddress }),
		...(input.userAgent === undefined
			? {}
			: { userAgent: input.userAgent }),
	} satisfies Parameters<typeof auditModule.writeAdminAuditLog>[0];
}

export async function listAdminOAuthClientSecrets(
	clientId: string
): Promise<
	TAdminOAuthClientSecretServiceResult<IAdminOAuthClientSecretListData>
> {
	const client = await readPublicClientProfile(clientId);
	if (client === null) {
		return { error: 'oauth-client-not-found', status: 'error' };
	}

	const secrets = await listOAuthClientSecrets(clientId);

	return {
		data: { client, secrets: secrets.map(createSecretRecord) },
		status: 'ok',
	};
}

export async function createAdminOAuthClientSecret(
	clientId: string,
	input: IAdminOAuthClientSecretCreateInput = {}
): Promise<
	TAdminOAuthClientSecretServiceResult<IAdminOAuthClientSecretMutationData>
> {
	const clientResult = await checkMutableClient(clientId);
	if (clientResult.status === 'error') {
		return clientResult;
	}

	const auditModule =
		await import('@/features/account/admin/server/audit/service');
	const result = await createOAuthClientSecretForClient(
		clientId,
		{
			createdByAdmin: input.adminId ?? null,
			label: normalizeLabel(input.label),
		},
		(trx, auditNow, createResult) =>
			auditModule.writeAdminAuditLogInTransaction(
				trx,
				createSecretAuditLogInput(
					auditModule,
					'admin-create-oauth-client-secret',
					clientId,
					createResult.secret,
					input,
					{ label_configured: normalizeLabel(input.label) !== null }
				),
				auditNow
			)
	);
	if (result.status === 'error') {
		return mapRepositoryError(result.error);
	}

	return createMutationResult(
		clientId,
		result.secret,
		'oauth-client-secret-created',
		result.client_secret
	);
}

export async function updateAdminOAuthClientSecret(
	clientId: string,
	secretId: string,
	input: IAdminOAuthClientSecretUpdateInput
): Promise<
	TAdminOAuthClientSecretServiceResult<IAdminOAuthClientSecretMutationData>
> {
	const clientResult = await checkMutableClient(clientId);
	if (clientResult.status === 'error') {
		return clientResult;
	}
	if (input.disabled === undefined && input.label === undefined) {
		return { error: 'invalid-object-structure', status: 'error' };
	}

	const auditModule =
		await import('@/features/account/admin/server/audit/service');
	const result = await updateOAuthClientSecret(
		clientId,
		secretId,
		{
			...(input.disabled === undefined
				? {}
				: { disabled: input.disabled }),
			...(input.label === undefined
				? {}
				: { label: normalizeLabel(input.label) }),
		},
		(trx, auditNow, secret) =>
			auditModule.writeAdminAuditLogInTransaction(
				trx,
				createSecretAuditLogInput(
					auditModule,
					'admin-update-oauth-client-secret',
					clientId,
					secret,
					input,
					{
						disabled_changed: input.disabled !== undefined,
						label_changed: input.label !== undefined,
					}
				),
				auditNow
			)
	);
	if (result.status === 'error') {
		return mapRepositoryError(result.error);
	}

	return createMutationResult(
		clientId,
		result.secret,
		'oauth-client-secret-updated'
	);
}

export async function revokeAdminOAuthClientSecret(
	clientId: string,
	secretId: string,
	input: IAdminOAuthClientSecretAuditInput = {}
): Promise<
	TAdminOAuthClientSecretServiceResult<IAdminOAuthClientSecretMutationData>
> {
	const clientResult = await checkMutableClient(clientId);
	if (clientResult.status === 'error') {
		return clientResult;
	}

	const auditModule =
		await import('@/features/account/admin/server/audit/service');
	const result = await revokeOAuthClientSecret(
		clientId,
		secretId,
		(trx, auditNow, secret) =>
			auditModule.writeAdminAuditLogInTransaction(
				trx,
				createSecretAuditLogInput(
					auditModule,
					'admin-revoke-oauth-client-secret',
					clientId,
					secret,
					input
				),
				auditNow
			)
	);
	if (result.status === 'error') {
		return mapRepositoryError(result.error);
	}

	return createMutationResult(
		clientId,
		result.secret,
		'oauth-client-secret-revoked'
	);
}
