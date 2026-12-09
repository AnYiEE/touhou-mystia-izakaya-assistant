import type { IAdminOAuthGrantsInitialData } from '@/features/account/oauth/admin/contracts';
import { ADMIN_OAUTH_MESSAGE_MAP } from '@/features/account/oauth/admin/copy';
import {
	type IAdminOAuthSearchParams,
	getAdminOAuthClientStatusFromSearchValue,
	getAdminOAuthUserStatusFromSearchValue,
} from '@/features/account/oauth/admin/searchParams';
import {
	getAdminPageFromSearchValue,
	getAdminTrimmedSearchValue,
} from '@/features/admin/searchParams';
import {
	getAdminAuthInitialDataMessage,
	readAdminAuthInitialData,
} from '@/features/admin/server/initialData/auth';

export async function readAdminOAuthGrantsInitialData(
	searchParams: Promise<IAdminOAuthSearchParams>
): Promise<IAdminOAuthGrantsInitialData> {
	const resolvedSearchParams = await searchParams;
	const page = getAdminPageFromSearchValue(resolvedSearchParams.page);
	const clientId = getAdminTrimmedSearchValue(resolvedSearchParams.client_id);
	const userId = getAdminTrimmedSearchValue(resolvedSearchParams.user_id);
	const query = getAdminTrimmedSearchValue(resolvedSearchParams.query);
	const clientStatus = getAdminOAuthClientStatusFromSearchValue(
		resolvedSearchParams.client_status
	);
	const userStatus = getAdminOAuthUserStatusFromSearchValue(
		resolvedSearchParams.user_status
	);
	const authResult = await readAdminAuthInitialData('/admin/oauth/grants');
	const initialData: IAdminOAuthGrantsInitialData = {
		admin: authResult.admin,
		clientId: clientId ?? '',
		clientStatus: clientStatus ?? '',
		grants: null,
		isAuthLoading: false,
		message: getAdminAuthInitialDataMessage(authResult),
		query: query ?? '',
		renderedAt: Date.now(),
		userId: userId ?? '',
		userStatus: userStatus ?? '',
	};

	if (authResult.admin === null) {
		return initialData;
	}

	try {
		const serviceModule =
			await import('@/features/account/oauth/admin/server/services/grantService');
		const result = await serviceModule.listAdminOAuthGrantRelations({
			page,
			pageSize: 20,
			...(clientId === undefined ? {} : { clientId }),
			...(clientStatus === undefined ? {} : { clientStatus }),
			...(query === undefined ? {} : { query }),
			...(userId === undefined ? {} : { userId }),
			...(userStatus === undefined ? {} : { userStatus }),
		});
		if (result.status === 'error') {
			throw new Error(result.error);
		}

		return { ...initialData, grants: result.data };
	} catch (error) {
		return {
			...initialData,
			message: Error.isError(error)
				? error.message
				: ADMIN_OAUTH_MESSAGE_MAP.grantReadFailed,
		};
	}
}
