import { unstable_rethrow } from 'next/navigation';

import type {
	IAccountOAuthGrantInitialData,
	IAccountSessionInitialData,
	IAccountWebauthnInitialData,
	TAccountFeatureViewer,
	TAccountMeResponse,
} from '@/features/account/contracts';
import { getUserStateSnapshotInTransaction } from '@/features/account/sync/server';
import {
	presentAnonymousFeatureAccess,
	presentUserFeatureAccessInTransaction,
} from '@/features/featureAccess/server/presentation';
import { readContentLocale } from '@/features/preferences/server/requestLocale';

import { createCurrentRequest } from '@/infrastructure/http/server/currentRequest';
import { getLogSafeErrorCode } from '@/infrastructure/logging/errorCode';

import { type TLocale } from '@/shared/i18n/locale';

import { authenticateAccountFromRequestWithTransaction } from './auth/requestAuthentication';
import {
	checkAccountCookieSecurityGuard,
	checkAccountFeatureGuard,
} from './http/guards';
import { createAccountMeInitialData } from './presentation/accountInitialData';
import { createAccountSessionRecord } from './presentation/session';

interface IAccountFeatureInitialData {
	account: TAccountMeResponse;
	oauthGrants: IAccountOAuthGrantInitialData | null;
	sessions: IAccountSessionInitialData | null;
	viewer: TAccountFeatureViewer;
	webauthn: IAccountWebauthnInitialData | null;
}

async function createAccountAnonymousInitialData(
	locale: TLocale
): Promise<TAccountMeResponse> {
	return {
		csrf_token: null,
		email_verification_enabled: false,
		feature_access: await presentAnonymousFeatureAccess(locale),
		featureEnabled: true,
		has_password: false,
		isLoggedIn: false,
		password_must_change: false,
		state_epoch: null,
		syncMeta: null,
		user: null,
	};
}

export async function readAccountFeatureInitialData(
	pathname = '/account/initial'
): Promise<IAccountFeatureInitialData | null> {
	try {
		const request = await createCurrentRequest(pathname);
		const contentLocale = readContentLocale(request);

		const accountFeatureResult = await checkAccountFeatureGuard();
		if (accountFeatureResult.status === 'error') {
			return null;
		}

		const cookieSecurityResult = checkAccountCookieSecurityGuard(request);
		if (cookieSecurityResult.status === 'error') {
			return null;
		}

		const [
			credentialsModule,
			emailVerificationPresentationModule,
			emailVerificationRepositoryModule,
			sessionsModule,
			oauthModule,
		] = await Promise.all([
			import('@/features/account/webauthn/server/persistence/credentials'),
			import('@/features/account/emailVerification/server/presentation'),
			import('@/features/account/emailVerification/server/repository'),
			import('./persistence/repositories/sessions'),
			import('@/features/account/oauth/server/grants'),
		]);
		const auth = await authenticateAccountFromRequestWithTransaction(
			request,
			async (trx, authenticatedAccount) => {
				const stateSnapshot = await getUserStateSnapshotInTransaction(
					trx,
					{
						credential: authenticatedAccount.credential,
						namespaces: null,
						user: authenticatedAccount.user,
					}
				);
				const featureAccess =
					await presentUserFeatureAccessInTransaction(
						trx,
						authenticatedAccount.user.id,
						contentLocale
					);
				const emailVerificationRecentSend =
					await emailVerificationRepositoryModule.getLatestUserEmailVerificationSendForUserInTransaction(
						trx,
						authenticatedAccount.user.id
					);
				const emailVerificationPolicy =
					await emailVerificationRepositoryModule.getEmailVerificationPolicyInTransaction(
						trx
					);
				if (
					authenticatedAccount.credential.password_must_change === 1
				) {
					return {
						credentials: null,
						emailVerificationPolicy,
						emailVerificationRecentSend,
						featureAccess,
						grantRecords: null,
						sessionRecords: null,
						stateSnapshot,
					};
				}

				const sessionRecords =
					await sessionsModule.listSessionsByUserIdInTransaction(
						trx,
						authenticatedAccount.user.id
					);
				const grantRecords =
					await oauthModule.listOAuthUserClientGrantsForUserInTransaction(
						trx,
						authenticatedAccount.user.id
					);
				const credentials =
					await credentialsModule.listCredentialsByUserIdInTransaction(
						trx,
						authenticatedAccount.user.id
					);

				return {
					credentials,
					emailVerificationPolicy,
					emailVerificationRecentSend,
					featureAccess,
					grantRecords,
					sessionRecords,
					stateSnapshot,
				};
			},
			{
				allowEmailVerificationRequired: true,
				allowPasswordMustChange: true,
			}
		);
		if (auth.status === 'error') {
			return auth.message === 'unauthorized'
				? {
						account:
							await createAccountAnonymousInitialData(
								contentLocale
							),
						oauthGrants: null,
						sessions: null,
						viewer: { isAuthenticated: false },
						webauthn: null,
					}
				: null;
		}

		const {
			credentials,
			emailVerificationPolicy,
			emailVerificationRecentSend,
			featureAccess,
			grantRecords,
			sessionRecords,
			stateSnapshot,
		} = auth.result;
		const account = createAccountMeInitialData({
			credential: stateSnapshot.credential,
			emailVerificationEnabled: emailVerificationPolicy.enabled === 1,
			emailVerificationRecentSend:
				emailVerificationPresentationModule.createAccountEmailVerificationRecentSend(
					emailVerificationRecentSend
				),
			featureAccess,
			records: stateSnapshot.records,
			sessionTokenHash: auth.data.sessionTokenHash,
			user: stateSnapshot.user,
		});
		const viewer = {
			isAuthenticated: true,
			nickname: stateSnapshot.user.nickname,
			userId: stateSnapshot.user.id,
			username: stateSnapshot.user.username,
		} satisfies TAccountFeatureViewer;
		if (credentials === null) {
			return {
				account,
				oauthGrants: null,
				sessions: null,
				viewer,
				webauthn: null,
			};
		}

		const sessions = {
			rendered_at: Date.now(),
			sessions: sessionRecords.map((session) =>
				createAccountSessionRecord(session, auth.data.session.id)
			),
			user_id: auth.data.user.id,
		} satisfies IAccountSessionInitialData;
		const oauthGrants = {
			grants: grantRecords.map((record) =>
				oauthModule.createOAuthUserClientGrant(record, contentLocale)
			),
			rendered_at: Date.now(),
			user_id: auth.data.user.id,
		} satisfies IAccountOAuthGrantInitialData;
		const [presentationModule, webauthnModule] = await Promise.all([
			import('@/features/account/webauthn/server/presentation'),
			import('@/features/account/webauthn/server/service'),
		]);
		const { rpID } = webauthnModule.getWebAuthnRelyingParty();
		const webauthn = {
			credentials: credentials.map((credential) =>
				presentationModule.createWebauthnCredentialSummary(credential)
			),
			rendered_at: Date.now(),
			rp_id: rpID,
			user_id: auth.data.user.id,
		} satisfies IAccountWebauthnInitialData;

		return { account, oauthGrants, sessions, viewer, webauthn };
	} catch (error) {
		unstable_rethrow(error);

		console.warn('Account feature initial data read failed.', {
			errorCode: getLogSafeErrorCode(error),
		});

		return null;
	}
}
