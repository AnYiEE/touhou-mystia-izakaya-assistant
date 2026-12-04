import { type TUserStatus } from '@/domain/account/contracts';

import { checkAdminCredentialLoginEnabled } from '@/features/account/admin/server/auth';
import type { TAdminEmailVerificationStatus } from '@/features/account/contracts';
import type { IAdminPageInitialData } from '@/features/admin/contracts';
import { ADMIN_MESSAGE_MAP } from '@/features/admin/copy';
import {
	getAdminEmailVerificationStatusFromSearchValue,
	getAdminListPageFromSearchValue,
	getAdminListStatusFromSearchValue,
} from '@/features/admin/navigation';

import { readAdminAuthInitialData } from './auth';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE = 10_000;

interface IAdminUsersSearchParams {
	page?: string;
	query?: string;
	status?: string;
	verification_status?: string;
}

async function readInitialUsers({
	page,
	query,
	status,
	verificationStatus,
}: {
	verificationStatus: TAdminEmailVerificationStatus | '';
	page: number;
	query: string;
	status: TUserStatus | '';
}): Promise<IAdminPageInitialData['users']> {
	const [usersModule, userModule] = await Promise.all([
		import('@/features/account/server/persistence/repositories/users'),
		import('@/features/account/server/presentation/user'),
	]);
	const listUsersOptions: Parameters<typeof usersModule.listUsers>[0] = {
		limit: DEFAULT_PAGE_SIZE,
		offset: (page - 1) * DEFAULT_PAGE_SIZE,
		query: query.trim(),
	};

	if (status !== '') {
		listUsersOptions.status = status;
	}
	if (verificationStatus !== '') {
		listUsersOptions.verificationStatus = verificationStatus;
	}

	const { totalCount, users } = await usersModule.listUsers(listUsersOptions);

	return {
		page,
		page_size: DEFAULT_PAGE_SIZE,
		total_count: totalCount,
		total_pages: Math.ceil(totalCount / DEFAULT_PAGE_SIZE),
		users: users.map(userModule.createAccountUserProfile),
	};
}

export async function readAdminUsersInitialData(
	searchParams: Promise<IAdminUsersSearchParams>
): Promise<IAdminPageInitialData> {
	const resolvedSearchParams = await searchParams;
	const page = Math.min(
		getAdminListPageFromSearchValue(resolvedSearchParams.page ?? null),
		MAX_PAGE
	);
	const query = resolvedSearchParams.query ?? '';
	const status = getAdminListStatusFromSearchValue(
		resolvedSearchParams.status ?? null
	);
	const verificationStatus = getAdminEmailVerificationStatusFromSearchValue(
		resolvedSearchParams.verification_status ?? null
	);
	const initialData: IAdminPageInitialData = {
		admin: null,
		authStatus: 'unauthenticated',
		credentialLoginEnabled: checkAdminCredentialLoginEnabled(),
		emailVerificationStatus: verificationStatus,
		message: null,
		page,
		query,
		renderedAt: Date.now(),
		status,
		users: null,
	};
	const authResult = await readAdminAuthInitialData('/admin/users');

	if (authResult.error !== null) {
		const isUnauthenticated =
			authResult.error.source === 'authentication' &&
			authResult.error.httpStatus === 401;

		return {
			...initialData,
			authStatus: isUnauthenticated ? 'unauthenticated' : 'error',
			message: isUnauthenticated ? null : authResult.error.message,
		};
	}

	let users: IAdminPageInitialData['users'] = null;
	let message: string | null = null;
	try {
		users = await readInitialUsers({
			page,
			query,
			status,
			verificationStatus,
		});
	} catch (error) {
		message = Error.isError(error)
			? error.message
			: ADMIN_MESSAGE_MAP.userListReadFailed;
	}

	return {
		...initialData,
		admin: authResult.admin,
		authStatus: 'authenticated',
		message,
		users,
	};
}
