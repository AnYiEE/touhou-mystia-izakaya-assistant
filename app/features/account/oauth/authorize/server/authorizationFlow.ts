import { type NextRequest } from 'next/server';

import { USER_STATUS_MAP } from '@/domain/account/contracts';

import type { IOAuthAuthorizationRequest } from '@/features/account/oauth/contracts';
import {
	createOAuthCancelRedirectUrl,
	createOAuthCodeRedirectUrl,
} from '@/features/account/oauth/server/redirects';
import { checkOAuthClientEnabled } from '@/features/account/oauth/server/validation';
import { readContentLocale } from '@/features/preferences/server/requestLocale';

import { getLogSafeErrorCode } from '@/infrastructure/logging/errorCode';

export type TOAuthAuthorizationSubmitIntent = 'agree' | 'cancel';

export type TOAuthAuthorizationSubmitResult =
	| { status: 'cancelled' | 'feature-access-denied' | 'invalid' | 'resume' }
	| { redirectUrl: string; status: 'redirect' };

async function validateOAuthAuthorizationTarget({
	clientId,
	redirectUri,
}: Pick<IOAuthAuthorizationRequest, 'clientId' | 'redirectUri'>) {
	const oauthClientModule =
		await import('@/features/account/oauth/server/clients');
	const client = await oauthClientModule.getOAuthClientById(clientId);
	if (
		client === null ||
		!checkOAuthClientEnabled(client) ||
		!oauthClientModule.validateOAuthRedirectUri(client, redirectUri)
	) {
		return null;
	}

	return client;
}

async function submitOAuthAuthorizationAgree(
	request: NextRequest,
	authorizationRequest: IOAuthAuthorizationRequest,
	expectedUserId: string | null
): Promise<TOAuthAuthorizationSubmitResult> {
	try {
		const [authModule, oauthTokenModule, accountAuditModule] =
			await Promise.all([
				import('@/features/account/server/auth/requestAuthentication'),
				import('@/features/account/oauth/server/tokens'),
				import('@/features/account/server/audit/service'),
			]);
		const [auth, client] = await Promise.all([
			authModule.authenticateAccountFromRequest(request, {
				allowPasswordMustChange: true,
			}),
			validateOAuthAuthorizationTarget(authorizationRequest),
		]);
		if (auth.status === 'error') {
			return { status: 'resume' };
		}
		if (
			expectedUserId === null ||
			auth.data.user.id !== expectedUserId ||
			auth.data.credential.password_must_change === 1
		) {
			return { status: 'resume' };
		}
		if (
			client === null ||
			auth.data.user.status !== USER_STATUS_MAP.active
		) {
			return { status: 'invalid' };
		}

		const codeResult = await oauthTokenModule.createOAuthAuthorizationCode(
			{
				authTime: auth.data.session.created_at,
				clientId: authorizationRequest.clientId,
				codeChallenge: authorizationRequest.codeChallenge,
				locale: readContentLocale(request),
				nonce: authorizationRequest.nonce,
				redirectUri: authorizationRequest.redirectUri,
				scope: authorizationRequest.scope,
				session: {
					id: auth.data.session.id,
					token_hash: auth.data.sessionTokenHash,
				},
				userId: auth.data.user.id,
			},
			(trx, auditNow) =>
				accountAuditModule.writeAccountAuditLogInTransaction(
					trx,
					accountAuditModule.createAccountUserAuditLogInput({
						action: accountAuditModule.ACCOUNT_AUDIT_ACTION_MAP
							.authorizeOAuthClient,
						metadata: {
							client_id: authorizationRequest.clientId,
							nickname: auth.data.user.nickname,
							redirect_uri_digest:
								accountAuditModule.createAccountAuditValueDigest(
									authorizationRequest.redirectUri
								),
							username: auth.data.user.username,
						},
						request,
						userId: auth.data.user.id,
					}),
					auditNow
				)
		);
		if (codeResult.status === 'unauthorized') {
			return { status: 'resume' };
		}
		if (codeResult.status === 'feature-access-denied') {
			return { status: 'feature-access-denied' };
		}
		if (codeResult.status === 'invalid-client') {
			return { status: 'invalid' };
		}

		return {
			redirectUrl: createOAuthCodeRedirectUrl(
				authorizationRequest.redirectUri,
				codeResult.code,
				authorizationRequest.state
			),
			status: 'redirect',
		};
	} catch (error) {
		console.warn('OAuth authorize confirmation failed.', {
			errorCode: getLogSafeErrorCode(error),
		});

		return { status: 'invalid' };
	}
}

async function submitOAuthAuthorizationCancel(
	authorizationRequest: IOAuthAuthorizationRequest
): Promise<TOAuthAuthorizationSubmitResult> {
	try {
		const client =
			await validateOAuthAuthorizationTarget(authorizationRequest);
		if (client !== null) {
			return {
				redirectUrl: createOAuthCancelRedirectUrl(
					authorizationRequest.redirectUri,
					authorizationRequest.state
				),
				status: 'redirect',
			};
		}
	} catch (error) {
		console.warn('OAuth authorize cancellation failed.', {
			errorCode: getLogSafeErrorCode(error),
		});
	}

	return { status: 'cancelled' };
}

export async function submitOAuthAuthorization(
	request: NextRequest,
	{
		authorizationRequest,
		expectedUserId,
		intent,
	}: {
		authorizationRequest: IOAuthAuthorizationRequest;
		expectedUserId: string | null;
		intent: TOAuthAuthorizationSubmitIntent;
	}
): Promise<TOAuthAuthorizationSubmitResult> {
	return intent === 'agree'
		? submitOAuthAuthorizationAgree(
				request,
				authorizationRequest,
				expectedUserId
			)
		: submitOAuthAuthorizationCancel(authorizationRequest);
}
