import { cookies } from 'next/headers';
import { unstable_rethrow } from 'next/navigation';

import { USER_STATUS_MAP } from '@/domain/account/contracts';
import {
	type TFeatureModuleKey,
	createSsoAppFeatureModuleKey,
} from '@/domain/featureAccess/contracts';

import { accountMessages } from '@/features/account/client/messages';
import type {
	IAccountMeSuccessResponse,
	IAccountSsoGrantInitialData,
} from '@/features/account/contracts';
import { authenticateAccountFromRequest } from '@/features/account/server/auth/requestAuthentication';
import { createAccountMeInitialData } from '@/features/account/server/presentation/accountInitialData';
import {
	SSO_CONTEXT_COOKIE_NAME,
	getSsoContextCookieValue,
} from '@/features/account/sso/server/context';
import {
	checkSsoClientEnabled,
	getLocalizedSsoClientName,
} from '@/features/account/sso/server/validation';
import { getActiveUserStateSnapshotForSession } from '@/features/account/sync/server';
import { presentUserFeatureAccess } from '@/features/featureAccess/server/presentation';

import { createCurrentRequest } from '@/infrastructure/http/server/currentRequest';
import { getLogSafeErrorCode } from '@/infrastructure/logging/errorCode';

import { type TLocale } from '@/shared/i18n/locale';
import { translate } from '@/shared/i18n/messages';

interface IMessageInitialData {
	kind: 'message';
	status: string | null;
}

interface ILoginRequiredInitialData {
	kind: 'login-required';
}

interface IFeatureAccessRequiredInitialData {
	account: IAccountMeSuccessResponse;
	clientName: string;
	kind: 'feature-access-required';
	moduleKey: TFeatureModuleKey;
}

interface IPasswordChangeRequiredInitialData {
	account: IAccountMeSuccessResponse;
	kind: 'password-change-required';
}

interface IReadyInitialData {
	account: IAccountMeSuccessResponse;
	accountLabel: string;
	clientName: string;
	kind: 'ready';
	ssoGrants: IAccountSsoGrantInitialData;
	transactionId: string;
}

export type TSsoAuthorizeInitialData =
	| IFeatureAccessRequiredInitialData
	| ILoginRequiredInitialData
	| IMessageInitialData
	| IPasswordChangeRequiredInitialData
	| IReadyInitialData;

async function createAccountSsoGrantInitialDataForUser(
	userId: string,
	session: { id: string; token_hash: string },
	locale: TLocale
): Promise<IAccountSsoGrantInitialData | null> {
	const ssoModule = await import('@/features/account/sso/server/grants');
	const grants = await ssoModule.listSsoUserClientGrantsForActiveUserSession(
		userId,
		session,
		locale
	);
	if (grants.status === 'unauthorized') {
		return null;
	}

	return { grants: grants.grants, rendered_at: Date.now(), user_id: userId };
}

async function createAccountMeInitialDataForAuthenticatedRequest({
	locale,
	sessionId,
	sessionTokenHash,
	userId,
}: {
	locale: TLocale;
	sessionId: string;
	sessionTokenHash: string;
	userId: string;
}): Promise<IAccountMeSuccessResponse | null> {
	const [featureAccess, stateSnapshot] = await Promise.all([
		presentUserFeatureAccess(userId, locale),
		getActiveUserStateSnapshotForSession({
			namespaces: null,
			session: { id: sessionId, token_hash: sessionTokenHash },
			userId,
		}),
	]);
	if (stateSnapshot.status === 'unauthorized') {
		return null;
	}

	return createAccountMeInitialData({
		credential: stateSnapshot.credential,
		emailVerificationEnabled:
			await import('@/features/account/emailVerification/server/policy').then(
				(module) => module.isEmailVerificationEnabled()
			),
		featureAccess,
		records: stateSnapshot.records,
		sessionTokenHash,
		user: stateSnapshot.user,
	});
}

export async function readSsoAuthorizeInitialData(
	status: string | null,
	locale: TLocale
): Promise<TSsoAuthorizeInitialData> {
	const cookieStore = await cookies();
	const context = getSsoContextCookieValue(
		cookieStore.get(SSO_CONTEXT_COOKIE_NAME)?.value
	);
	if (context === null) {
		return { kind: 'message', status };
	}

	try {
		const request = await createCurrentRequest('/sso/authorize');
		const auth = await authenticateAccountFromRequest(request, {
			allowEmailVerificationRequired: true,
			allowPasswordMustChange: true,
		});
		if (auth.status === 'error') {
			return auth.message === 'unauthorized' ||
				auth.message === 'user-disabled'
				? { kind: 'login-required' }
				: { kind: 'message', status: 'invalid' };
		}

		const account = await createAccountMeInitialDataForAuthenticatedRequest(
			{
				locale,
				sessionId: auth.data.session.id,
				sessionTokenHash: auth.data.sessionTokenHash,
				userId: auth.data.user.id,
			}
		);
		if (account === null) {
			return { kind: 'message', status: 'invalid' };
		}
		if (account.password_must_change) {
			return { account, kind: 'password-change-required' };
		}
		if (auth.data.user.status !== USER_STATUS_MAP.active) {
			return { kind: 'message', status: 'invalid' };
		}

		const ssoModule = await import('@/features/account/sso/server');
		const client = await ssoModule.getSsoClientById(context.client_id);
		if (
			client === null ||
			!ssoModule.validateSsoRedirectUri(client, context.redirect_uri)
		) {
			return { kind: 'message', status: 'invalid' };
		}
		if (!checkSsoClientEnabled(client)) {
			return { kind: 'message', status: 'invalid' };
		}
		const clientName = getLocalizedSsoClientName(client, locale);
		const ssoUseAccess = account.feature_access.modules['sso.use'];
		if (!ssoUseAccess.allowed) {
			return {
				account,
				clientName,
				kind: 'feature-access-required',
				moduleKey: 'sso.use',
			};
		}
		const appModuleKey = createSsoAppFeatureModuleKey(client.id);
		const appAccess = account.feature_access.modules[appModuleKey];
		if (appAccess?.allowed !== true) {
			return {
				account,
				clientName,
				kind: 'feature-access-required',
				moduleKey: appModuleKey,
			};
		}

		const ssoGrants = await createAccountSsoGrantInitialDataForUser(
			auth.data.user.id,
			{
				id: auth.data.session.id,
				token_hash: auth.data.sessionTokenHash,
			},
			locale
		);
		if (ssoGrants === null) {
			return { kind: 'message', status: 'invalid' };
		}

		return {
			account,
			accountLabel:
				auth.data.user.nickname === null
					? translate(
							accountMessages,
							locale,
							'account.sso.accountLabel.user',
							{ username: auth.data.user.username }
						)
					: translate(
							accountMessages,
							locale,
							'account.sso.accountLabel.userNickname',
							{
								nickname: auth.data.user.nickname,
								username: auth.data.user.username,
							}
						),
			clientName,
			kind: 'ready',
			ssoGrants,
			transactionId: context.transaction_id,
		};
	} catch (error) {
		unstable_rethrow(error);
		console.warn('SSO authorize page failed.', {
			errorCode: getLogSafeErrorCode(error),
		});

		return { kind: 'message', status: 'invalid' };
	}
}
