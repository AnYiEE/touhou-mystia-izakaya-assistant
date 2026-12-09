import type { IAdminOAuthClientsInitialData } from '@/features/account/oauth/admin/contracts';
import { ADMIN_OAUTH_MESSAGE_MAP } from '@/features/account/oauth/admin/copy';
import {
	type IAdminOAuthSearchParams,
	getAdminOAuthClientStatusFromSearchValue,
	getAdminOAuthGrantPresenceFromSearchValue,
	getAdminOAuthLogoutConfigFromSearchValue,
} from '@/features/account/oauth/admin/searchParams';
import {
	getAdminPageFromSearchValue,
	getAdminTrimmedSearchValue,
} from '@/features/admin/searchParams';
import {
	getAdminAuthInitialDataMessage,
	readAdminAuthInitialData,
} from '@/features/admin/server/initialData/auth';

export async function readAdminOAuthClientsInitialData(
	searchParams: Promise<IAdminOAuthSearchParams>
): Promise<IAdminOAuthClientsInitialData> {
	const resolvedSearchParams = await searchParams;
	const page = getAdminPageFromSearchValue(resolvedSearchParams.page);
	const query = getAdminTrimmedSearchValue(resolvedSearchParams.query);
	const status = getAdminOAuthClientStatusFromSearchValue(
		resolvedSearchParams.status
	);
	const logout = getAdminOAuthLogoutConfigFromSearchValue(
		resolvedSearchParams.logout
	);
	const grant = getAdminOAuthGrantPresenceFromSearchValue(
		resolvedSearchParams.has_grants
	);
	const authResult = await readAdminAuthInitialData('/admin/oauth');
	const initialData: IAdminOAuthClientsInitialData = {
		admin: authResult.admin,
		clients: null,
		grant: grant ?? '',
		isAuthLoading: false,
		logout: logout ?? '',
		message: getAdminAuthInitialDataMessage(authResult),
		query: query ?? '',
		renderedAt: Date.now(),
		status: status ?? '',
	};

	if (authResult.admin === null) {
		return initialData;
	}

	try {
		const serviceModule =
			await import('@/features/account/oauth/admin/server/services/clientService');
		const result = await serviceModule.listAdminOAuthClients({
			page,
			pageSize: 20,
			...(logout === undefined ? {} : { logout }),
			...(grant === undefined ? {} : { hasGrants: grant === 'has' }),
			...(query === undefined ? {} : { query }),
			...(status === undefined ? {} : { status }),
		});
		if (result.status === 'error') {
			throw new Error(result.error);
		}

		return { ...initialData, clients: result.data };
	} catch (error) {
		return {
			...initialData,
			message: Error.isError(error)
				? error.message
				: ADMIN_OAUTH_MESSAGE_MAP.clientReadFailed,
		};
	}
}
