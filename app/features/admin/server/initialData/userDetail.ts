import type { IAdminOAuthUserGrantsData } from '@/features/account/contracts';
import type { IAdminUserDetailInitialData } from '@/features/admin/contracts';
import { ADMIN_MESSAGE_MAP } from '@/features/admin/copy';
import {
	createAdminHref,
	getAdminEmailVerificationStatusFromSearchValue,
	getAdminListHref,
	getAdminListPageFromSearchValue,
	getAdminListStatusFromSearchValue,
} from '@/features/admin/navigation';

import {
	getAdminAuthInitialDataMessage,
	readAdminAuthInitialData,
} from './auth';

interface IAdminUserDetailParams {
	id: string;
}

interface IAdminUserDetailSearchParams {
	page?: string;
	query?: string;
	return_to?: string;
	send_status?: string;
	status?: string;
	verification_status?: string;
}

async function readInitialDetail(
	id: string
): Promise<IAdminUserDetailInitialData['detail']> {
	const [
		usersModule,
		credentialsModule,
		sessionsModule,
		userStateModule,
		webauthnCredentialsModule,
		emailVerificationModule,
		presentationModule,
		userModule,
	] = await Promise.all([
		import('@/features/account/server/persistence/repositories/users'),
		import('@/features/account/server/persistence/repositories/credentials'),
		import('@/features/account/server/persistence/repositories/sessions'),
		import('@/features/account/sync/server'),
		import('@/features/account/webauthn/server/persistence/credentials'),
		import('@/features/account/emailVerification/server/adminService'),
		import('@/features/account/webauthn/server/presentation'),
		import('@/features/account/server/presentation/user'),
	]);
	const user = await usersModule.findUserById(id);
	if (user === null) {
		return null;
	}

	const [credential, sessions, namespaces, passkeys, emailVerification] =
		await Promise.all([
			credentialsModule.getCredentialByUserId(user.id),
			sessionsModule.listSessionsByUserId(user.id),
			userStateModule.listUserNamespaces(user.id),
			webauthnCredentialsModule.listCredentialsByUserId(user.id),
			emailVerificationModule.getAdminUserEmailVerificationDetail(user),
		]);

	return {
		email_verification: emailVerification,
		has_password: credential?.password_set === 1,
		namespaces,
		passkeys: passkeys.map((passkey) =>
			presentationModule.createWebauthnCredentialSummary(passkey)
		),
		session_count: sessions.length,
		user: userModule.createAccountUserProfile(user),
	};
}

async function readInitialOAuthGrants(
	id: string
): Promise<IAdminOAuthUserGrantsData> {
	const serviceModule =
		await import('@/features/account/oauth/admin/server/services/grantService');
	const result = await serviceModule.listAdminOAuthUserGrants(id, {
		page: 1,
		pageSize: 20,
	});
	if (result.status === 'error') {
		throw new Error(result.error);
	}

	return result.data;
}

export async function readAdminUserDetailInitialData(
	params: Promise<IAdminUserDetailParams>,
	searchParams: Promise<IAdminUserDetailSearchParams>
): Promise<IAdminUserDetailInitialData> {
	const [{ id }, resolvedSearchParams] = await Promise.all([
		params,
		searchParams,
	]);
	const emailVerificationStatus =
		getAdminEmailVerificationStatusFromSearchValue(
			resolvedSearchParams.verification_status ?? null
		);
	const page = getAdminListPageFromSearchValue(
		resolvedSearchParams.page ?? null
	);
	const query = resolvedSearchParams.query ?? '';
	const sendStatus =
		resolvedSearchParams.send_status === 'failed' ||
		resolvedSearchParams.send_status === 'succeeded'
			? resolvedSearchParams.send_status
			: '';
	const isEmailVerificationReturn =
		resolvedSearchParams.return_to === 'email-verification';
	const listHref = isEmailVerificationReturn
		? createAdminHref('/admin/email-verification', {
				emailVerificationStatus,
				page,
				query,
				sendStatus,
			})
		: getAdminListHref({
				emailVerificationStatus,
				page,
				query,
				status: getAdminListStatusFromSearchValue(
					resolvedSearchParams.status ?? null
				),
			});
	const initialData: IAdminUserDetailInitialData = {
		admin: null,
		detail: null,
		isAuthLoading: false,
		isDetailServerLoaded: false,
		listHref,
		listLabel: isEmailVerificationReturn ? '邮箱验证' : '用户管理',
		message: null,
		oauthGrants: null,
		renderedAt: Date.now(),
		userId: id,
	};
	const authResult = await readAdminAuthInitialData(
		`/admin/users/${encodeURIComponent(id)}`
	);

	if (authResult.admin === null) {
		return {
			...initialData,
			message: getAdminAuthInitialDataMessage(authResult),
		};
	}

	try {
		const detail = await readInitialDetail(id);
		let oauthGrants: IAdminUserDetailInitialData['oauthGrants'] = null;
		let message = detail === null ? 'target-user-not-found' : null;
		if (detail !== null) {
			try {
				oauthGrants = await readInitialOAuthGrants(id);
			} catch (error) {
				message = Error.isError(error)
					? error.message
					: ADMIN_MESSAGE_MAP.oauthGrantReadFailed;
			}
		}

		return {
			...initialData,
			admin: authResult.admin,
			detail,
			isDetailServerLoaded: true,
			message,
			oauthGrants,
		};
	} catch (error) {
		return {
			...initialData,
			admin: authResult.admin,
			message: Error.isError(error)
				? error.message
				: ADMIN_MESSAGE_MAP.userDetailReadFailed,
		};
	}
}
