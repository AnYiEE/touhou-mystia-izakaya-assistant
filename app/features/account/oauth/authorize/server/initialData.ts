import { unstable_rethrow } from 'next/navigation';

import { USER_STATUS_MAP } from '@/domain/account/contracts';
import {
	type TFeatureModuleKey,
	createOAuthAppFeatureModuleKey,
} from '@/domain/featureAccess/contracts';

import type {
	IAccountMeSuccessResponse,
	IAccountOAuthGrantInitialData,
} from '@/features/account/contracts';
import { OIDC_FIXED_SCOPE } from '@/features/account/oauth/constants';
import type { IOAuthAuthorizationRequest } from '@/features/account/oauth/contracts';
import { normalizeOidcScope } from '@/features/account/oauth/server/scope';
import {
	OIDC_CODE_CHALLENGE_METHOD,
	OIDC_RESPONSE_TYPE,
	checkOAuthClientEnabled,
	checkOAuthCodeChallenge,
	checkOAuthRedirectUriFormat,
	checkOAuthState,
	checkOidcAuthorizationRequest,
	checkOidcNonce,
	getLocalizedOAuthClientName,
} from '@/features/account/oauth/server/validation';
import { authenticateAccountFromRequest } from '@/features/account/server/auth/requestAuthentication';
import {
	checkAccountCookieSecurityGuard,
	checkAccountFeatureGuard,
	checkAccountRateLimitGuard,
} from '@/features/account/server/http/guards';
import { createAccountMeInitialData } from '@/features/account/server/presentation/accountInitialData';
import { getActiveUserStateSnapshotForSession } from '@/features/account/sync/server';
import { presentUserFeatureAccess } from '@/features/featureAccess/server/presentation';

import { createCurrentRequest } from '@/infrastructure/http/server/currentRequest';
import { getLogSafeErrorCode } from '@/infrastructure/logging/errorCode';

import { type TLocale } from '@/shared/i18n/locale';

export type TOAuthAuthorizeSearchParams = Record<
	string,
	string | string[] | undefined
>;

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
	accountNickname: string | null;
	accountUsername: string;
	authorizationRequest: IOAuthAuthorizationRequest;
	clientName: string;
	kind: 'ready';
	oauthGrants: IAccountOAuthGrantInitialData;
}

export type TOAuthAuthorizeInitialData =
	| IFeatureAccessRequiredInitialData
	| ILoginRequiredInitialData
	| IMessageInitialData
	| IPasswordChangeRequiredInitialData
	| IReadyInitialData;

function readSingleSearchParam(
	searchParams: TOAuthAuthorizeSearchParams,
	name: string
) {
	const value = searchParams[name];

	return typeof value === 'string' ? value : '';
}

function readAuthorizationRequest(
	searchParams: TOAuthAuthorizeSearchParams
): IOAuthAuthorizationRequest | null {
	const clientId = readSingleSearchParam(searchParams, 'client_id');
	const codeChallenge = readSingleSearchParam(searchParams, 'code_challenge');
	const codeChallengeMethod = readSingleSearchParam(
		searchParams,
		'code_challenge_method'
	);
	const nonce = readSingleSearchParam(searchParams, 'nonce');
	const redirectUri = readSingleSearchParam(searchParams, 'redirect_uri');
	const responseType = readSingleSearchParam(searchParams, 'response_type');
	const scope = normalizeOidcScope(
		readSingleSearchParam(searchParams, 'scope')
	);
	const state = readSingleSearchParam(searchParams, 'state');
	if (
		!checkOidcAuthorizationRequest({
			clientId,
			codeChallenge,
			codeChallengeMethod,
			nonce,
			responseType,
			scope,
			state,
		}) ||
		responseType !== OIDC_RESPONSE_TYPE ||
		codeChallengeMethod !== OIDC_CODE_CHALLENGE_METHOD ||
		!checkOAuthCodeChallenge(codeChallenge) ||
		!checkOAuthRedirectUriFormat(redirectUri) ||
		!checkOAuthState(state) ||
		!checkOidcNonce(nonce) ||
		scope !== OIDC_FIXED_SCOPE
	) {
		return null;
	}

	return { clientId, codeChallenge, nonce, redirectUri, scope, state };
}

function createAuthorizationPath(searchParams: TOAuthAuthorizeSearchParams) {
	const query = new URLSearchParams();
	for (const [name, value] of Object.entries(searchParams)) {
		if (typeof value === 'string') {
			query.set(name, value);
		}
	}

	return `/oauth/authorize?${query.toString()}`;
}

async function createAccountOAuthGrantInitialDataForUser(
	userId: string,
	session: { id: string; token_hash: string },
	locale: TLocale
): Promise<IAccountOAuthGrantInitialData | null> {
	const oauthModule = await import('@/features/account/oauth/server/grants');
	const grants =
		await oauthModule.listOAuthUserClientGrantsForActiveUserSession(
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

export async function readOAuthAuthorizeInitialData(
	searchParams: TOAuthAuthorizeSearchParams,
	status: string | null,
	locale: TLocale
): Promise<TOAuthAuthorizeInitialData> {
	const authorizationRequest = readAuthorizationRequest(searchParams);
	if (authorizationRequest === null) {
		return { kind: 'message', status };
	}

	try {
		const request = await createCurrentRequest(
			createAuthorizationPath(searchParams)
		);
		const featureGuard = await checkAccountFeatureGuard();
		if (featureGuard.status === 'error') {
			return { kind: 'message', status: 'invalid' };
		}
		const cookieSecurityGuard = checkAccountCookieSecurityGuard(request);
		if (cookieSecurityGuard.status === 'error') {
			return { kind: 'message', status: 'invalid' };
		}
		const rateLimitGuard = checkAccountRateLimitGuard(
			request,
			'oauth-authorize',
			'',
			{
				parts: [
					{ name: 'client', value: authorizationRequest.clientId },
				],
			}
		);
		if (rateLimitGuard.status === 'error') {
			return { kind: 'message', status: 'rate-limited' };
		}

		const oauthModule = await import('@/features/account/oauth/server');
		const client = await oauthModule.getOAuthClientById(
			authorizationRequest.clientId
		);
		if (
			client === null ||
			!checkOAuthClientEnabled(client) ||
			!oauthModule.validateOAuthRedirectUri(
				client,
				authorizationRequest.redirectUri
			)
		) {
			return { kind: 'message', status: 'invalid' };
		}

		const auth = await authenticateAccountFromRequest(request, {
			allowEmailVerificationRequired: true,
			allowPasswordMustChange: true,
		});
		if (auth.status === 'error') {
			return ['unauthorized', 'user-deleted', 'user-disabled'].includes(
				auth.message
			)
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

		const clientName = getLocalizedOAuthClientName(client, locale);
		const oauthUseAccess = account.feature_access.modules['oauth.use'];
		if (!oauthUseAccess.allowed) {
			return {
				account,
				clientName,
				kind: 'feature-access-required',
				moduleKey: 'oauth.use',
			};
		}
		const appModuleKey = createOAuthAppFeatureModuleKey(client.id);
		const appAccess = account.feature_access.modules[appModuleKey];
		if (appAccess?.allowed !== true) {
			return {
				account,
				clientName,
				kind: 'feature-access-required',
				moduleKey: appModuleKey,
			};
		}

		const oauthGrants = await createAccountOAuthGrantInitialDataForUser(
			auth.data.user.id,
			{
				id: auth.data.session.id,
				token_hash: auth.data.sessionTokenHash,
			},
			locale
		);
		if (oauthGrants === null) {
			return { kind: 'message', status: 'invalid' };
		}

		return {
			account,
			accountNickname: auth.data.user.nickname,
			accountUsername: auth.data.user.username,
			authorizationRequest,
			clientName,
			kind: 'ready',
			oauthGrants,
		};
	} catch (error) {
		unstable_rethrow(error);
		console.warn('OAuth authorize page failed.', {
			errorCode: getLogSafeErrorCode(error),
		});

		return { kind: 'message', status: 'invalid' };
	}
}
