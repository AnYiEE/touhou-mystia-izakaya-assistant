import { type TUserStatus } from '@/domain/account/contracts';

import type {
	IAdminOAuthClientUsersData,
	IAdminOAuthGrantListData,
	IAdminOAuthGrantMutationData,
	IAdminOAuthUserGrantsData,
} from '@/features/account/contracts';
import { fetchAdminApiResult } from '@/features/admin/client/api';
import {
	appendAdminNumberSearchParam,
	appendAdminStringSearchParam,
	createAdminSearchSuffix,
} from '@/features/admin/client/searchParams';

import { createJsonRequestInit } from '@/infrastructure/http/client/createJsonRequestInit';

function createAdminPaginationSearchParams(
	options: { page?: number; pageSize?: number; query?: string } = {}
) {
	const searchParams = new URLSearchParams();
	appendAdminNumberSearchParam(searchParams, 'page', options.page);
	appendAdminNumberSearchParam(searchParams, 'page_size', options.pageSize);
	appendAdminStringSearchParam(searchParams, 'query', options.query);

	return createAdminSearchSuffix(searchParams);
}

export function listAdminOAuthGrants(
	options: {
		clientId?: string;
		clientStatus?: 'active' | 'disabled';
		page?: number;
		pageSize?: number;
		query?: string;
		userId?: string;
		userStatus?: TUserStatus;
	} = {}
) {
	const searchParams = new URLSearchParams();
	appendAdminNumberSearchParam(searchParams, 'page', options.page);
	appendAdminNumberSearchParam(searchParams, 'page_size', options.pageSize);
	appendAdminStringSearchParam(searchParams, 'query', options.query);
	appendAdminStringSearchParam(searchParams, 'client_id', options.clientId);
	appendAdminStringSearchParam(
		searchParams,
		'client_status',
		options.clientStatus
	);
	appendAdminStringSearchParam(searchParams, 'user_id', options.userId);
	appendAdminStringSearchParam(
		searchParams,
		'user_status',
		options.userStatus
	);

	return fetchAdminApiResult<IAdminOAuthGrantListData>(
		`/api/v1/admin/oauth/grants${createAdminSearchSuffix(searchParams)}`
	);
}

export function revokeAdminOAuthGrant(
	clientId: string,
	userId: string,
	csrfToken: string,
	reason?: string
) {
	return fetchAdminApiResult<IAdminOAuthGrantMutationData>(
		`/api/v1/admin/oauth/grants/${encodeURIComponent(
			clientId
		)}/${encodeURIComponent(userId)}`,
		createJsonRequestInit(
			'DELETE',
			reason === undefined ? {} : { reason },
			csrfToken
		)
	);
}

export function revokeAdminOAuthClientGrants(
	clientId: string,
	csrfToken: string,
	reason?: string
) {
	return fetchAdminApiResult<IAdminOAuthGrantMutationData>(
		`/api/v1/admin/oauth/clients/${encodeURIComponent(clientId)}/grants`,
		createJsonRequestInit(
			'DELETE',
			reason === undefined ? {} : { reason },
			csrfToken
		)
	);
}

export function revokeAdminUserOAuthGrants(
	userId: string,
	csrfToken: string,
	reason?: string
) {
	return fetchAdminApiResult<IAdminOAuthGrantMutationData>(
		`/api/v1/admin/users/${encodeURIComponent(userId)}/oauth/grants`,
		createJsonRequestInit(
			'DELETE',
			reason === undefined ? {} : { reason },
			csrfToken
		)
	);
}

export function listAdminOAuthClientUsers(
	clientId: string,
	options: { page?: number; pageSize?: number; query?: string } = {}
) {
	return fetchAdminApiResult<IAdminOAuthClientUsersData>(
		`/api/v1/admin/oauth/clients/${encodeURIComponent(
			clientId
		)}/users${createAdminPaginationSearchParams(options)}`
	);
}

export function revokeAdminOAuthClientUserGrant(
	clientId: string,
	userId: string,
	csrfToken: string,
	reason?: string
) {
	return fetchAdminApiResult<IAdminOAuthGrantMutationData>(
		`/api/v1/admin/oauth/clients/${encodeURIComponent(
			clientId
		)}/users/${encodeURIComponent(userId)}`,
		createJsonRequestInit(
			'DELETE',
			reason === undefined ? {} : { reason },
			csrfToken
		)
	);
}

export function listAdminUserOAuthGrants(
	userId: string,
	options: { page?: number; pageSize?: number; query?: string } = {}
) {
	return fetchAdminApiResult<IAdminOAuthUserGrantsData>(
		`/api/v1/admin/users/${encodeURIComponent(
			userId
		)}/oauth/grants${createAdminPaginationSearchParams(options)}`
	);
}

export function revokeAdminUserOAuthGrant(
	userId: string,
	clientId: string,
	csrfToken: string,
	reason?: string
) {
	return fetchAdminApiResult<IAdminOAuthGrantMutationData>(
		`/api/v1/admin/users/${encodeURIComponent(
			userId
		)}/oauth/grants/${encodeURIComponent(clientId)}`,
		createJsonRequestInit(
			'DELETE',
			reason === undefined ? {} : { reason },
			csrfToken
		)
	);
}
