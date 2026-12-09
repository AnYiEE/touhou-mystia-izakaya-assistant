import type {
	IAdminOAuthClientCreateBody,
	IAdminOAuthClientDetailData,
	IAdminOAuthClientListData,
	IAdminOAuthClientMutationData,
	IAdminOAuthClientSecretCreateBody,
	IAdminOAuthClientSecretListData,
	IAdminOAuthClientSecretMutationData,
	IAdminOAuthClientSecretUpdateBody,
	IAdminOAuthClientUpdateBody,
} from '@/features/account/contracts';
import {
	createAdminCsrfRequestInit,
	fetchAdminApiResult,
} from '@/features/admin/client/api';
import {
	appendAdminNumberSearchParam,
	appendAdminStringSearchParam,
	createAdminSearchSuffix,
} from '@/features/admin/client/searchParams';

import { createJsonRequestInit } from '@/infrastructure/http/client/createJsonRequestInit';

export function listAdminOAuthClients(
	options: {
		logout?: 'configured' | 'missing';
		hasGrants?: boolean;
		page?: number;
		pageSize?: number;
		query?: string;
		status?: 'active' | 'disabled';
	} = {}
) {
	const searchParams = new URLSearchParams();
	appendAdminNumberSearchParam(searchParams, 'page', options.page);
	appendAdminNumberSearchParam(searchParams, 'page_size', options.pageSize);
	appendAdminStringSearchParam(searchParams, 'query', options.query);
	appendAdminStringSearchParam(searchParams, 'status', options.status);
	appendAdminStringSearchParam(searchParams, 'logout', options.logout);
	if (typeof options.hasGrants === 'boolean') {
		searchParams.set('has_grants', options.hasGrants ? '1' : '0');
	}

	return fetchAdminApiResult<IAdminOAuthClientListData>(
		`/api/v1/admin/oauth/clients${createAdminSearchSuffix(searchParams)}`
	);
}

export function fetchAdminOAuthClient(id: string) {
	return fetchAdminApiResult<IAdminOAuthClientDetailData>(
		`/api/v1/admin/oauth/clients/${encodeURIComponent(id)}`
	);
}

export function createAdminOAuthClient(
	body: IAdminOAuthClientCreateBody,
	csrfToken: string
) {
	return fetchAdminApiResult<IAdminOAuthClientMutationData>(
		'/api/v1/admin/oauth/clients',
		createJsonRequestInit('POST', body, csrfToken)
	);
}

export function updateAdminOAuthClient(
	id: string,
	body: IAdminOAuthClientUpdateBody,
	csrfToken: string
) {
	return fetchAdminApiResult<IAdminOAuthClientMutationData>(
		`/api/v1/admin/oauth/clients/${encodeURIComponent(id)}`,
		createJsonRequestInit('PUT', body, csrfToken)
	);
}

export function toggleAdminOAuthClientDisabled(
	id: string,
	body: IAdminOAuthClientUpdateBody,
	disabled: boolean,
	csrfToken: string
) {
	return updateAdminOAuthClient(id, { ...body, disabled }, csrfToken);
}

export function listAdminOAuthClientSecrets(clientId: string) {
	return fetchAdminApiResult<IAdminOAuthClientSecretListData>(
		`/api/v1/admin/oauth/clients/${encodeURIComponent(clientId)}/secrets`
	);
}

export function createAdminOAuthClientSecret(
	clientId: string,
	body: IAdminOAuthClientSecretCreateBody,
	csrfToken: string
) {
	return fetchAdminApiResult<IAdminOAuthClientSecretMutationData>(
		`/api/v1/admin/oauth/clients/${encodeURIComponent(clientId)}/secrets`,
		createJsonRequestInit('POST', body, csrfToken)
	);
}

export function updateAdminOAuthClientSecret(
	clientId: string,
	secretId: string,
	body: IAdminOAuthClientSecretUpdateBody,
	csrfToken: string
) {
	return fetchAdminApiResult<IAdminOAuthClientSecretMutationData>(
		`/api/v1/admin/oauth/clients/${encodeURIComponent(
			clientId
		)}/secrets/${encodeURIComponent(secretId)}`,
		createJsonRequestInit('PATCH', body, csrfToken)
	);
}

export function revokeAdminOAuthClientSecret(
	clientId: string,
	secretId: string,
	csrfToken: string
) {
	return fetchAdminApiResult<IAdminOAuthClientSecretMutationData>(
		`/api/v1/admin/oauth/clients/${encodeURIComponent(
			clientId
		)}/secrets/${encodeURIComponent(secretId)}`,
		createAdminCsrfRequestInit('DELETE', csrfToken)
	);
}

export function deleteAdminOAuthClient(id: string, csrfToken: string) {
	return fetchAdminApiResult<{ message: 'oauth-client-deleted' }>(
		`/api/v1/admin/oauth/clients/${encodeURIComponent(id)}`,
		createAdminCsrfRequestInit('DELETE', csrfToken)
	);
}
