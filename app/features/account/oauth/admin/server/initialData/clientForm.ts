import { createAdminOAuthClientListHrefFromSearchParams } from '@/features/account/oauth/admin/client/navigation';
import type { IAdminOAuthClientFormInitialData } from '@/features/account/oauth/admin/contracts';
import { ADMIN_OAUTH_MESSAGE_MAP } from '@/features/account/oauth/admin/copy';
import { type IAdminOAuthSearchParams } from '@/features/account/oauth/admin/searchParams';
import { ADMIN_CLIENT_ERROR_MESSAGE_MAP } from '@/features/admin/copy';
import { getAdminSingleSearchValue } from '@/features/admin/searchParams';
import {
	getAdminAuthInitialDataMessage,
	readAdminAuthInitialData,
} from '@/features/admin/server/initialData/auth';

function createInitialData(
	admin: IAdminOAuthClientFormInitialData['admin'],
	message: string | null
): IAdminOAuthClientFormInitialData {
	return {
		admin,
		client: null,
		clientUsers: null,
		isAuthLoading: false,
		isClientServerLoaded: false,
		loadError: null,
		message,
	};
}

export async function readAdminOAuthClientCreateInitialData(): Promise<IAdminOAuthClientFormInitialData> {
	const authResult = await readAdminAuthInitialData('/admin/oauth/new');

	return createInitialData(
		authResult.admin,
		getAdminAuthInitialDataMessage(authResult)
	);
}

export async function readAdminOAuthClientEditInitialData(
	id: string,
	searchParams: Promise<IAdminOAuthSearchParams>
) {
	const resolvedSearchParams = await searchParams;
	const clientListSearchParams = new URLSearchParams();
	Object.entries(resolvedSearchParams).forEach(([key, value]) => {
		const searchValue = getAdminSingleSearchValue(value);
		if (searchValue !== undefined) {
			clientListSearchParams.set(key, searchValue);
		}
	});
	const listHref = createAdminOAuthClientListHrefFromSearchParams(
		clientListSearchParams
	);
	const authResult = await readAdminAuthInitialData(
		`/admin/oauth/${encodeURIComponent(id)}`
	);
	const initialData = createInitialData(
		authResult.admin,
		getAdminAuthInitialDataMessage(authResult)
	);

	if (authResult.admin === null) {
		return { initialData, listHref };
	}

	try {
		const clientService =
			await import('@/features/account/oauth/admin/server/services/clientService');
		const clientResult = await clientService.getAdminOAuthClient(id);
		const { client = null } =
			clientResult.status === 'error' ? {} : clientResult.data;
		let clientUsers: IAdminOAuthClientFormInitialData['clientUsers'] = null;
		let { message } = initialData;
		if (client !== null) {
			try {
				const grantService =
					await import('@/features/account/oauth/admin/server/services/grantService');
				const usersResult =
					await grantService.listAdminOAuthClientUsers(id, {
						page: 1,
						pageSize: 20,
					});
				if (usersResult.status === 'error') {
					throw new Error(
						ADMIN_OAUTH_MESSAGE_MAP.grantUsersReadFailed
					);
				}
				clientUsers = usersResult.data;
			} catch (error) {
				message = Error.isError(error)
					? error.message
					: ADMIN_OAUTH_MESSAGE_MAP.grantUsersReadFailed;
			}
		}

		return {
			initialData: {
				...initialData,
				client,
				clientUsers,
				isClientServerLoaded: true,
				loadError:
					client === null
						? (ADMIN_CLIENT_ERROR_MESSAGE_MAP[
								'oauth-client-not-found'
							] ?? ADMIN_OAUTH_MESSAGE_MAP.clientReadFailed)
						: null,
				message,
			},
			listHref,
		};
	} catch (error) {
		return {
			initialData: {
				...initialData,
				loadError: Error.isError(error)
					? error.message
					: ADMIN_OAUTH_MESSAGE_MAP.clientReadFailed,
			},
			listHref,
		};
	}
}
