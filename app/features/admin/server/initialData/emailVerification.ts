import { checkAdminCredentialLoginEnabled } from '@/features/account/admin/server/auth';
import type { TAdminEmailVerificationStatus } from '@/features/account/contracts';
import type { IAdminEmailVerificationPageInitialData } from '@/features/admin/contracts';
import {
	getAdminEmailVerificationStatusFromSearchValue,
	getAdminListPageFromSearchValue,
} from '@/features/admin/navigation';

import {
	getAdminAuthInitialDataMessage,
	readAdminAuthInitialData,
} from './auth';

interface ISearchParams {
	page?: string;
	query?: string;
	send_status?: string;
	verification_status?: string;
}

function getSendStatus(value: string | undefined) {
	return value === 'failed' || value === 'succeeded' ? value : '';
}

export async function readAdminEmailVerificationInitialData(
	searchParams: Promise<ISearchParams>
): Promise<IAdminEmailVerificationPageInitialData> {
	const resolvedSearchParams = await searchParams;
	const page = getAdminListPageFromSearchValue(
		resolvedSearchParams.page ?? null
	);
	const query = resolvedSearchParams.query ?? '';
	const verificationStatus: TAdminEmailVerificationStatus | '' =
		getAdminEmailVerificationStatusFromSearchValue(
			resolvedSearchParams.verification_status ?? null
		);
	const sendStatus = getSendStatus(resolvedSearchParams.send_status);
	const authResult = await readAdminAuthInitialData(
		'/admin/email-verification'
	);
	const credentialLoginEnabled = checkAdminCredentialLoginEnabled();
	if (authResult.admin === null) {
		const isUnauthenticated =
			authResult.error.source === 'authentication' &&
			authResult.error.httpStatus === 401;

		return {
			admin: null,
			authStatus: isUnauthenticated ? 'unauthenticated' : 'error',
			credentialLoginEnabled,
			emailVerificationList: null,
			emailVerificationStatus: verificationStatus,
			message: getAdminAuthInitialDataMessage(authResult),
			page,
			query,
			renderedAt: Date.now(),
			sendStatus,
		};
	}

	try {
		const serviceModule =
			await import('@/features/account/emailVerification/server/adminService');
		const list = await serviceModule.listAdminEmailVerifications({
			page,
			pageSize: 20,
			query,
			...(sendStatus === '' ? {} : { sendStatus }),
			...(verificationStatus === '' ? {} : { verificationStatus }),
		});

		return {
			admin: authResult.admin,
			authStatus: 'authenticated',
			credentialLoginEnabled,
			emailVerificationList: list,
			emailVerificationStatus: verificationStatus,
			message: null,
			page,
			query,
			renderedAt: Date.now(),
			sendStatus,
		};
	} catch (error) {
		return {
			admin: authResult.admin,
			authStatus: 'authenticated',
			credentialLoginEnabled,
			emailVerificationList: null,
			emailVerificationStatus: verificationStatus,
			message: Error.isError(error)
				? error.message
				: '读取邮箱验证数据失败',
			page,
			query,
			renderedAt: Date.now(),
			sendStatus,
		};
	}
}
