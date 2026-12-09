import { type Transaction } from 'kysely';
import { randomBytes } from 'node:crypto';

import { createOAuthAppFeatureModuleKey } from '@/domain/featureAccess/contracts';

import { isEmailVerificationRequiredInTransaction } from '@/features/account/emailVerification/server/policy';
import {
	OIDC_ACCESS_TOKEN_TTL_MS,
	OIDC_AUTHORIZATION_CODE_TTL_MS,
	OIDC_REFRESH_TOKEN_TTL_MS,
	OIDC_TOKEN_BYTE_LENGTH,
} from '@/features/account/oauth/constants';
import type {
	IOAuthTokenResponse,
	IOAuthTokenResult,
	TOAuthTokenError,
} from '@/features/account/oauth/contracts';
import {
	type IOAuthClient,
	listActiveOAuthClientSecretHashesInTransaction,
	parseOAuthClient,
	verifyAndTouchOAuthClientSecretInTransaction,
} from '@/features/account/oauth/server/clients';
import { verifyPkce } from '@/features/account/oauth/server/crypto';
import { getOAuthUserStatusError } from '@/features/account/oauth/server/grants';
import {
	createOidcIdToken,
	getOidcIssuer,
} from '@/features/account/oauth/server/jwt';
import {
	checkOAuthClientEnabled,
	checkOAuthClientSecret,
} from '@/features/account/oauth/server/validation';
import { createAccountHmac } from '@/features/account/server/auth/crypto';
import type { TAuthenticatedSessionIdentity } from '@/features/account/server/persistence/contracts';
import { getAccountDatabase } from '@/features/account/server/persistence/database';
import { lockActiveUserSessionInTransaction } from '@/features/account/server/persistence/repositories/sessions';
import { evaluateFeatureAccessForUserInTransaction } from '@/features/featureAccess/server/accessService';

import type { TDatabase, TUser } from '@/infrastructure/database/schema';
import { TABLE_NAME_MAP } from '@/infrastructure/database/tableNames';

import { DEFAULT_LOCALE, type TLocale } from '@/shared/i18n/locale';

const CLIENT_TABLE_NAME = TABLE_NAME_MAP.oauthClient;
const CODE_TABLE_NAME = TABLE_NAME_MAP.oauthAuthorizationCode;
const ACCESS_TOKEN_TABLE_NAME = TABLE_NAME_MAP.oauthAccessToken;
const GRANT_EVENT_TABLE_NAME = TABLE_NAME_MAP.oauthGrantEvent;
const GRANT_TABLE_NAME = TABLE_NAME_MAP.oauthUserClientGrant;
const REFRESH_TOKEN_TABLE_NAME = TABLE_NAME_MAP.oauthRefreshToken;
const USER_CREDENTIAL_TABLE_NAME = TABLE_NAME_MAP.userCredential;
const USER_TABLE_NAME = TABLE_NAME_MAP.user;
const DEFAULT_TOKEN_CLEANUP_BATCH_SIZE = 1000;

export type TOAuthGrantValidationError = 'invalid_client' | 'invalid_grant';

type TClientAuthenticationResult =
	| { client: IOAuthClient; status: 'ok' }
	| { error: 'invalid_client'; status: 'error' };

type TOAuthUserValidationResult =
	| { user: TUser; status: 'ok' }
	| { error: TOAuthGrantValidationError; status: 'error' };

export interface ICreateOAuthAuthorizationCodeInput {
	authTime: number;
	clientId: string;
	codeChallenge: string;
	locale?: TLocale;
	nonce: string;
	redirectUri: string;
	scope: string;
	session: TAuthenticatedSessionIdentity;
	userId: string;
}

export interface IExchangeOAuthAuthorizationCodeInput {
	clientId: string;
	clientSecret: string;
	code: string;
	codeVerifier: string;
	locale?: TLocale;
	redirectUri: string;
}

export interface IRefreshOAuthTokenInput {
	clientId: string;
	clientSecret: string;
	locale?: TLocale;
	refreshToken: string;
}

export type TOAuthTokenExchangeResult =
	| { result: IOAuthTokenResult; status: 'ok' }
	| { error: TOAuthTokenError; status: 'error' };

export type TOAuthAccessTokenValidationResult =
	{ status: 'active'; user: TUser } | { status: 'inactive' };

export interface IOAuthTokenCleanupResult {
	access_tokens: number;
	authorization_codes: number;
	refresh_tokens: number;
}

export interface IOAuthIntrospectionClaims {
	active: true;
	aud: string;
	client_id: string;
	exp: number;
	iat: number;
	iss: string;
	scope: string;
	sub: string;
	token_type: 'Bearer' | 'refresh_token';
	username: string;
}

export type TOAuthIntrospectionResult =
	| { error: 'invalid_client'; status: 'error' }
	| { introspection: IOAuthIntrospectionClaims | null; status: 'ok' };

function createOAuthToken() {
	return randomBytes(OIDC_TOKEN_BYTE_LENGTH).toString('base64url');
}

function hashOAuthAuthorizationCode(code: string) {
	return createAccountHmac('oauth-code:v1', code);
}

function hashOAuthToken(token: string) {
	return createAccountHmac('oauth-token:v1', token);
}

function createOAuthTokenFamilyId() {
	return randomBytes(18).toString('base64url');
}

async function readOAuthClientInTransaction(
	trx: Transaction<TDatabase>,
	clientId: string
) {
	const record =
		(await trx
			.selectFrom(CLIENT_TABLE_NAME)
			.selectAll()
			.where('id', '=', clientId)
			.where('deleted_at', 'is', null)
			.executeTakeFirst()) ?? null;
	if (record === null) {
		return null;
	}

	return parseOAuthClient(
		record,
		await listActiveOAuthClientSecretHashesInTransaction(trx, clientId)
	);
}

async function authenticateOAuthClientInTransaction(
	trx: Transaction<TDatabase>,
	clientId: string,
	clientSecret: string,
	now: number
): Promise<TClientAuthenticationResult> {
	if (!checkOAuthClientSecret(clientSecret)) {
		return { error: 'invalid_client', status: 'error' };
	}

	const client = await readOAuthClientInTransaction(trx, clientId);
	if (
		client === null ||
		!checkOAuthClientEnabled(client) ||
		!(await verifyAndTouchOAuthClientSecretInTransaction(
			trx,
			client,
			clientSecret,
			now
		))
	) {
		return { error: 'invalid_client', status: 'error' };
	}

	return { client, status: 'ok' };
}

async function validateOAuthUserForClientInTransaction(
	trx: Transaction<TDatabase>,
	clientId: string,
	userId: string,
	locale: TLocale
): Promise<TOAuthUserValidationResult> {
	const user =
		(await trx
			.selectFrom(USER_TABLE_NAME)
			.selectAll()
			.where('id', '=', userId)
			.executeTakeFirst()) ?? null;
	if (user === null || getOAuthUserStatusError(user) !== null) {
		return { error: 'invalid_grant', status: 'error' };
	}

	const credential = await trx
		.selectFrom(USER_CREDENTIAL_TABLE_NAME)
		.select('password_must_change')
		.where('user_id', '=', userId)
		.executeTakeFirst();
	if (credential?.password_must_change === 1) {
		return { error: 'invalid_grant', status: 'error' };
	}
	if (await isEmailVerificationRequiredInTransaction(user, trx)) {
		return { error: 'invalid_grant', status: 'error' };
	}

	const access = await evaluateFeatureAccessForUserInTransaction(
		trx,
		userId,
		locale
	);
	const oauthUseAccess = access['oauth.use'];
	const appAccess = (access as Partial<typeof access>)[
		createOAuthAppFeatureModuleKey(clientId)
	];
	const deniedAccess = oauthUseAccess.allowed ? appAccess : oauthUseAccess;
	if (deniedAccess?.allowed !== true) {
		return { error: 'invalid_grant', status: 'error' };
	}

	return { status: 'ok', user };
}

async function ensureOAuthGrantInTransaction(
	trx: Transaction<TDatabase>,
	clientId: string,
	userId: string,
	now: number
) {
	const existingGrant = await trx
		.selectFrom(GRANT_TABLE_NAME)
		.select('client_id')
		.where('client_id', '=', clientId)
		.where('user_id', '=', userId)
		.executeTakeFirst();
	await trx
		.insertInto(GRANT_TABLE_NAME)
		.values({
			client_id: clientId,
			created_at: now,
			updated_at: now,
			user_id: userId,
		})
		.onConflict((oc) =>
			oc
				.columns(['client_id', 'user_id'])
				.doUpdateSet({ updated_at: now })
		)
		.execute();
	await trx
		.insertInto(GRANT_EVENT_TABLE_NAME)
		.values({
			actor_id: clientId,
			actor_type: 'client',
			client_id: clientId,
			created_at: now,
			event: existingGrant ? 'grant_refreshed' : 'grant_created',
			reason: null,
			user_id: userId,
		})
		.execute();
}

async function hasOAuthGrantInTransaction(
	trx: Transaction<TDatabase>,
	clientId: string,
	userId: string
) {
	const grant = await trx
		.selectFrom(GRANT_TABLE_NAME)
		.select('client_id')
		.where('client_id', '=', clientId)
		.where('user_id', '=', userId)
		.executeTakeFirst();

	return grant !== undefined;
}

async function issueOAuthTokenPairInTransaction({
	authTime,
	clientId,
	familyId,
	includeIdToken,
	nonce,
	scope,
	trx,
	user,
}: {
	authTime: number;
	clientId: string;
	familyId: string;
	includeIdToken: boolean;
	nonce: string;
	scope: string;
	trx: Transaction<TDatabase>;
	user: TUser;
}) {
	const accessToken = createOAuthToken();
	const refreshToken = createOAuthToken();
	const now = Date.now();
	const accessExpiresAt = now + OIDC_ACCESS_TOKEN_TTL_MS;
	const refreshExpiresAt = now + OIDC_REFRESH_TOKEN_TTL_MS;

	await trx
		.insertInto(ACCESS_TOKEN_TABLE_NAME)
		.values({
			client_id: clientId,
			created_at: now,
			expires_at: accessExpiresAt,
			family_id: familyId,
			revoked_at: null,
			scope,
			token_hash: hashOAuthToken(accessToken),
			user_id: user.id,
		})
		.execute();
	await trx
		.insertInto(REFRESH_TOKEN_TABLE_NAME)
		.values({
			client_id: clientId,
			created_at: now,
			expires_at: refreshExpiresAt,
			family_id: familyId,
			replaced_by_hash: null,
			revoked_at: null,
			scope,
			token_hash: hashOAuthToken(refreshToken),
			used_at: null,
			user_id: user.id,
		})
		.execute();

	const response: IOAuthTokenResponse = {
		access_token: accessToken,
		expires_in: Math.floor(OIDC_ACCESS_TOKEN_TTL_MS / 1000),
		...(includeIdToken
			? {
					id_token: createOidcIdToken({
						audience: clientId,
						authTime,
						nickname: user.nickname,
						nonce,
						now,
						subject: user.id,
						username: user.username,
					}),
				}
			: {}),
		refresh_token: refreshToken,
		scope,
		token_type: 'Bearer',
	};

	return response;
}

async function revokeOAuthTokenFamilyInTransaction(
	trx: Transaction<TDatabase>,
	familyId: string,
	now: number
) {
	await trx
		.updateTable(ACCESS_TOKEN_TABLE_NAME)
		.set({ revoked_at: now })
		.where('family_id', '=', familyId)
		.where('revoked_at', 'is', null)
		.execute();
	await trx
		.updateTable(REFRESH_TOKEN_TABLE_NAME)
		.set({ revoked_at: now })
		.where('family_id', '=', familyId)
		.where('revoked_at', 'is', null)
		.execute();
}

export async function revokeOAuthTokensForGrantInTransaction(
	trx: Transaction<TDatabase>,
	clientId: string,
	userId: string,
	now = Date.now()
) {
	await trx
		.updateTable(CODE_TABLE_NAME)
		.set({ revoked_at: now })
		.where('client_id', '=', clientId)
		.where('user_id', '=', userId)
		.where('used_at', 'is', null)
		.where('revoked_at', 'is', null)
		.execute();
	await trx
		.updateTable(ACCESS_TOKEN_TABLE_NAME)
		.set({ revoked_at: now })
		.where('client_id', '=', clientId)
		.where('user_id', '=', userId)
		.where('revoked_at', 'is', null)
		.execute();
	await trx
		.updateTable(REFRESH_TOKEN_TABLE_NAME)
		.set({ revoked_at: now })
		.where('client_id', '=', clientId)
		.where('user_id', '=', userId)
		.where('revoked_at', 'is', null)
		.execute();
}

export async function revokeOAuthTokensForUserInTransaction(
	trx: Transaction<TDatabase>,
	userId: string,
	now = Date.now()
) {
	await trx
		.updateTable(CODE_TABLE_NAME)
		.set({ revoked_at: now })
		.where('user_id', '=', userId)
		.where('used_at', 'is', null)
		.where('revoked_at', 'is', null)
		.execute();
	await trx
		.updateTable(ACCESS_TOKEN_TABLE_NAME)
		.set({ revoked_at: now })
		.where('user_id', '=', userId)
		.where('revoked_at', 'is', null)
		.execute();
	await trx
		.updateTable(REFRESH_TOKEN_TABLE_NAME)
		.set({ revoked_at: now })
		.where('user_id', '=', userId)
		.where('revoked_at', 'is', null)
		.execute();
}

export async function revokeOAuthTokensForClientInTransaction(
	trx: Transaction<TDatabase>,
	clientId: string,
	now = Date.now()
) {
	await trx
		.updateTable(CODE_TABLE_NAME)
		.set({ revoked_at: now })
		.where('client_id', '=', clientId)
		.where('used_at', 'is', null)
		.where('revoked_at', 'is', null)
		.execute();
	await trx
		.updateTable(ACCESS_TOKEN_TABLE_NAME)
		.set({ revoked_at: now })
		.where('client_id', '=', clientId)
		.where('revoked_at', 'is', null)
		.execute();
	await trx
		.updateTable(REFRESH_TOKEN_TABLE_NAME)
		.set({ revoked_at: now })
		.where('client_id', '=', clientId)
		.where('revoked_at', 'is', null)
		.execute();
}

export async function createOAuthAuthorizationCode(
	{
		authTime,
		clientId,
		codeChallenge,
		locale = DEFAULT_LOCALE,
		nonce,
		redirectUri,
		scope,
		session,
		userId,
	}: ICreateOAuthAuthorizationCodeInput,
	writeAuditLog?: (trx: Transaction<TDatabase>, now: number) => Promise<void>
) {
	const db = await getAccountDatabase();
	const now = Date.now();
	const code = createOAuthToken();
	const codeHash = hashOAuthAuthorizationCode(code);

	const result = await db.transaction().execute(async (trx) => {
		if (!(await lockActiveUserSessionInTransaction(trx, userId, session))) {
			return { status: 'unauthorized' as const };
		}
		const client = await readOAuthClientInTransaction(trx, clientId);
		if (client === null || !checkOAuthClientEnabled(client)) {
			return { status: 'invalid-client' as const };
		}
		const userValidation = await validateOAuthUserForClientInTransaction(
			trx,
			clientId,
			userId,
			locale
		);
		if (userValidation.status === 'error') {
			return {
				error: userValidation.error,
				status: 'feature-access-denied' as const,
			};
		}

		await trx
			.insertInto(CODE_TABLE_NAME)
			.values({
				auth_time: authTime,
				client_id: clientId,
				code_challenge: codeChallenge,
				code_hash: codeHash,
				created_at: now,
				expires_at: now + OIDC_AUTHORIZATION_CODE_TTL_MS,
				family_id: null,
				nonce,
				redirect_uri: redirectUri,
				revoked_at: null,
				scope,
				used_at: null,
				user_id: userId,
			})
			.execute();
		await writeAuditLog?.(trx, now);

		return { status: 'ok' as const };
	});

	return result.status === 'ok' ? { code, status: 'ok' as const } : result;
}

export async function exchangeOAuthAuthorizationCode({
	clientId,
	clientSecret,
	code,
	codeVerifier,
	locale = DEFAULT_LOCALE,
	redirectUri,
}: IExchangeOAuthAuthorizationCodeInput): Promise<TOAuthTokenExchangeResult> {
	const db = await getAccountDatabase();
	const now = Date.now();
	const codeHash = hashOAuthAuthorizationCode(code);

	return db.transaction().execute(async (trx) => {
		const clientAuthentication = await authenticateOAuthClientInTransaction(
			trx,
			clientId,
			clientSecret,
			now
		);
		if (clientAuthentication.status === 'error') {
			return clientAuthentication;
		}

		const authorizationCode =
			(await trx
				.selectFrom(CODE_TABLE_NAME)
				.selectAll()
				.where('code_hash', '=', codeHash)
				.executeTakeFirst()) ?? null;
		if (authorizationCode?.client_id !== clientId) {
			return { error: 'invalid_grant', status: 'error' };
		}
		if (authorizationCode.used_at !== null) {
			if (authorizationCode.family_id !== null) {
				await revokeOAuthTokenFamilyInTransaction(
					trx,
					authorizationCode.family_id,
					now
				);
			}
			return { error: 'invalid_grant', status: 'error' };
		}
		if (
			authorizationCode.revoked_at !== null ||
			authorizationCode.expires_at <= now ||
			authorizationCode.redirect_uri !== redirectUri ||
			!verifyPkce(authorizationCode.code_challenge, codeVerifier)
		) {
			return { error: 'invalid_grant', status: 'error' };
		}

		const userValidation = await validateOAuthUserForClientInTransaction(
			trx,
			clientId,
			authorizationCode.user_id,
			locale
		);
		if (userValidation.status === 'error') {
			return userValidation;
		}

		const familyId = createOAuthTokenFamilyId();
		const consumeResult = await trx
			.updateTable(CODE_TABLE_NAME)
			.set({ family_id: familyId, used_at: now })
			.where('code_hash', '=', codeHash)
			.where('used_at', 'is', null)
			.where('revoked_at', 'is', null)
			.where('expires_at', '>', now)
			.executeTakeFirst();
		if (consumeResult.numUpdatedRows !== 1n) {
			return { error: 'invalid_grant', status: 'error' };
		}

		await ensureOAuthGrantInTransaction(
			trx,
			clientId,
			authorizationCode.user_id,
			now
		);
		const response = await issueOAuthTokenPairInTransaction({
			authTime: authorizationCode.auth_time,
			clientId,
			familyId,
			includeIdToken: true,
			nonce: authorizationCode.nonce,
			scope: authorizationCode.scope,
			trx,
			user: userValidation.user,
		});

		return {
			result: {
				response,
				user: {
					created_at: userValidation.user.created_at,
					id: userValidation.user.id,
					last_login_at: userValidation.user.last_login_at,
					nickname: userValidation.user.nickname,
					state_epoch: userValidation.user.state_epoch,
					status: userValidation.user.status,
					sync_generation: userValidation.user.sync_generation,
					sync_status: userValidation.user.sync_status,
					username: userValidation.user.username,
				},
			},
			status: 'ok',
		};
	});
}

export async function refreshOAuthTokens({
	clientId,
	clientSecret,
	locale = DEFAULT_LOCALE,
	refreshToken,
}: IRefreshOAuthTokenInput): Promise<TOAuthTokenExchangeResult> {
	const db = await getAccountDatabase();
	const now = Date.now();
	const refreshTokenHash = hashOAuthToken(refreshToken);

	return db.transaction().execute(async (trx) => {
		const clientAuthentication = await authenticateOAuthClientInTransaction(
			trx,
			clientId,
			clientSecret,
			now
		);
		if (clientAuthentication.status === 'error') {
			return clientAuthentication;
		}

		const storedToken =
			(await trx
				.selectFrom(REFRESH_TOKEN_TABLE_NAME)
				.selectAll()
				.where('token_hash', '=', refreshTokenHash)
				.executeTakeFirst()) ?? null;
		if (
			storedToken?.client_id !== clientId ||
			storedToken.revoked_at !== null ||
			storedToken.expires_at <= now
		) {
			return { error: 'invalid_grant', status: 'error' };
		}
		if (storedToken.used_at !== null) {
			await revokeOAuthTokenFamilyInTransaction(
				trx,
				storedToken.family_id,
				now
			);
			return { error: 'invalid_grant', status: 'error' };
		}
		if (
			!(await hasOAuthGrantInTransaction(
				trx,
				clientId,
				storedToken.user_id
			))
		) {
			await revokeOAuthTokenFamilyInTransaction(
				trx,
				storedToken.family_id,
				now
			);
			return { error: 'invalid_grant', status: 'error' };
		}

		const userValidation = await validateOAuthUserForClientInTransaction(
			trx,
			clientId,
			storedToken.user_id,
			locale
		);
		if (userValidation.status === 'error') {
			await revokeOAuthTokenFamilyInTransaction(
				trx,
				storedToken.family_id,
				now
			);
			return userValidation;
		}

		const accessToken = createOAuthToken();
		const nextRefreshToken = createOAuthToken();
		const nextRefreshTokenHash = hashOAuthToken(nextRefreshToken);
		const consumeResult = await trx
			.updateTable(REFRESH_TOKEN_TABLE_NAME)
			.set({ replaced_by_hash: nextRefreshTokenHash, used_at: now })
			.where('token_hash', '=', refreshTokenHash)
			.where('used_at', 'is', null)
			.where('revoked_at', 'is', null)
			.where('expires_at', '>', now)
			.executeTakeFirst();
		if (consumeResult.numUpdatedRows !== 1n) {
			await revokeOAuthTokenFamilyInTransaction(
				trx,
				storedToken.family_id,
				now
			);
			return { error: 'invalid_grant', status: 'error' };
		}

		await ensureOAuthGrantInTransaction(
			trx,
			clientId,
			storedToken.user_id,
			now
		);
		await trx
			.insertInto(ACCESS_TOKEN_TABLE_NAME)
			.values({
				client_id: clientId,
				created_at: now,
				expires_at: now + OIDC_ACCESS_TOKEN_TTL_MS,
				family_id: storedToken.family_id,
				revoked_at: null,
				scope: storedToken.scope,
				token_hash: hashOAuthToken(accessToken),
				user_id: storedToken.user_id,
			})
			.execute();
		await trx
			.insertInto(REFRESH_TOKEN_TABLE_NAME)
			.values({
				client_id: clientId,
				created_at: now,
				expires_at: now + OIDC_REFRESH_TOKEN_TTL_MS,
				family_id: storedToken.family_id,
				replaced_by_hash: null,
				revoked_at: null,
				scope: storedToken.scope,
				token_hash: nextRefreshTokenHash,
				used_at: null,
				user_id: storedToken.user_id,
			})
			.execute();

		return {
			result: {
				response: {
					access_token: accessToken,
					expires_in: Math.floor(OIDC_ACCESS_TOKEN_TTL_MS / 1000),
					refresh_token: nextRefreshToken,
					scope: storedToken.scope,
					token_type: 'Bearer',
				},
				user: {
					created_at: userValidation.user.created_at,
					id: userValidation.user.id,
					last_login_at: userValidation.user.last_login_at,
					nickname: userValidation.user.nickname,
					state_epoch: userValidation.user.state_epoch,
					status: userValidation.user.status,
					sync_generation: userValidation.user.sync_generation,
					sync_status: userValidation.user.sync_status,
					username: userValidation.user.username,
				},
			},
			status: 'ok',
		};
	});
}

export async function validateOAuthAccessToken(
	token: string,
	locale: TLocale = DEFAULT_LOCALE
): Promise<TOAuthAccessTokenValidationResult> {
	const db = await getAccountDatabase();
	const now = Date.now();
	const tokenHash = hashOAuthToken(token);

	return db.transaction().execute(async (trx) => {
		const storedToken =
			(await trx
				.selectFrom(ACCESS_TOKEN_TABLE_NAME)
				.selectAll()
				.where('token_hash', '=', tokenHash)
				.executeTakeFirst()) ?? null;
		if (storedToken?.revoked_at !== null || storedToken.expires_at <= now) {
			return { status: 'inactive' };
		}

		const client = await readOAuthClientInTransaction(
			trx,
			storedToken.client_id
		);
		if (client === null || !checkOAuthClientEnabled(client)) {
			return { status: 'inactive' };
		}
		if (
			!(await hasOAuthGrantInTransaction(
				trx,
				storedToken.client_id,
				storedToken.user_id
			))
		) {
			return { status: 'inactive' };
		}
		const userValidation = await validateOAuthUserForClientInTransaction(
			trx,
			storedToken.client_id,
			storedToken.user_id,
			locale
		);

		return userValidation.status === 'ok'
			? { status: 'active', user: userValidation.user }
			: { status: 'inactive' };
	});
}

export async function revokeOAuthToken(
	clientId: string,
	clientSecret: string,
	token: string
): Promise<TOAuthTokenError | null> {
	const db = await getAccountDatabase();
	const now = Date.now();
	const tokenHash = hashOAuthToken(token);

	return db.transaction().execute(async (trx) => {
		const clientAuthentication = await authenticateOAuthClientInTransaction(
			trx,
			clientId,
			clientSecret,
			now
		);
		if (clientAuthentication.status === 'error') {
			return 'invalid_client' as const;
		}

		const refreshToken = await trx
			.selectFrom(REFRESH_TOKEN_TABLE_NAME)
			.select('family_id')
			.where('token_hash', '=', tokenHash)
			.where('client_id', '=', clientId)
			.executeTakeFirst();
		if (refreshToken !== undefined) {
			await revokeOAuthTokenFamilyInTransaction(
				trx,
				refreshToken.family_id,
				now
			);
			return null;
		}

		await trx
			.updateTable(ACCESS_TOKEN_TABLE_NAME)
			.set({ revoked_at: now })
			.where('token_hash', '=', tokenHash)
			.where('client_id', '=', clientId)
			.where('revoked_at', 'is', null)
			.execute();

		return null;
	});
}

export async function introspectOAuthToken(
	clientId: string,
	clientSecret: string,
	token: string
): Promise<TOAuthIntrospectionResult> {
	const db = await getAccountDatabase();
	const now = Date.now();
	const tokenHash = hashOAuthToken(token);

	return db.transaction().execute(async (trx) => {
		const clientAuthentication = await authenticateOAuthClientInTransaction(
			trx,
			clientId,
			clientSecret,
			now
		);
		if (clientAuthentication.status === 'error') {
			return clientAuthentication;
		}

		const accessToken = await trx
			.selectFrom(ACCESS_TOKEN_TABLE_NAME)
			.selectAll()
			.where('token_hash', '=', tokenHash)
			.where('client_id', '=', clientId)
			.where('revoked_at', 'is', null)
			.where('expires_at', '>', now)
			.executeTakeFirst();
		if (accessToken !== undefined) {
			const userValidation =
				await validateOAuthUserForClientInTransaction(
					trx,
					clientId,
					accessToken.user_id,
					DEFAULT_LOCALE
				);
			if (
				userValidation.status === 'error' ||
				!(await hasOAuthGrantInTransaction(
					trx,
					clientId,
					accessToken.user_id
				))
			) {
				return { introspection: null, status: 'ok' };
			}

			return {
				introspection: {
					active: true,
					aud: clientId,
					client_id: clientId,
					exp: Math.floor(accessToken.expires_at / 1000),
					iat: Math.floor(accessToken.created_at / 1000),
					iss: getOidcIssuer(),
					scope: accessToken.scope,
					sub: accessToken.user_id,
					token_type: 'Bearer',
					username: userValidation.user.username,
				},
				status: 'ok',
			};
		}

		const refreshToken = await trx
			.selectFrom(REFRESH_TOKEN_TABLE_NAME)
			.selectAll()
			.where('token_hash', '=', tokenHash)
			.where('client_id', '=', clientId)
			.where('used_at', 'is', null)
			.where('revoked_at', 'is', null)
			.where('expires_at', '>', now)
			.executeTakeFirst();
		if (refreshToken === undefined) {
			return { introspection: null, status: 'ok' };
		}
		const refreshUserValidation =
			await validateOAuthUserForClientInTransaction(
				trx,
				clientId,
				refreshToken.user_id,
				DEFAULT_LOCALE
			);
		if (
			refreshUserValidation.status === 'error' ||
			!(await hasOAuthGrantInTransaction(
				trx,
				clientId,
				refreshToken.user_id
			))
		) {
			return { introspection: null, status: 'ok' };
		}

		return {
			introspection: {
				active: true,
				aud: clientId,
				client_id: clientId,
				exp: Math.floor(refreshToken.expires_at / 1000),
				iat: Math.floor(refreshToken.created_at / 1000),
				iss: getOidcIssuer(),
				scope: refreshToken.scope,
				sub: refreshToken.user_id,
				token_type: 'refresh_token',
				username: refreshUserValidation.user.username,
			},
			status: 'ok',
		};
	});
}

export async function cleanupExpiredOAuthTokens({
	before = Date.now(),
	maxRows = DEFAULT_TOKEN_CLEANUP_BATCH_SIZE,
}: {
	before?: number;
	maxRows?: number;
} = {}): Promise<IOAuthTokenCleanupResult> {
	const db = await getAccountDatabase();

	return db.transaction().execute(async (trx) => {
		const codes = await trx
			.selectFrom(CODE_TABLE_NAME)
			.select('code_hash')
			.where('expires_at', '<=', before)
			.limit(maxRows)
			.execute();
		if (codes.length > 0) {
			await trx
				.deleteFrom(CODE_TABLE_NAME)
				.where(
					'code_hash',
					'in',
					codes.map((record) => record.code_hash)
				)
				.execute();
		}

		const accessTokens = await trx
			.selectFrom(ACCESS_TOKEN_TABLE_NAME)
			.select('token_hash')
			.where('expires_at', '<=', before)
			.limit(maxRows)
			.execute();
		if (accessTokens.length > 0) {
			await trx
				.deleteFrom(ACCESS_TOKEN_TABLE_NAME)
				.where(
					'token_hash',
					'in',
					accessTokens.map((record) => record.token_hash)
				)
				.execute();
		}

		const refreshTokens = await trx
			.selectFrom(REFRESH_TOKEN_TABLE_NAME)
			.select('token_hash')
			.where('expires_at', '<=', before)
			.limit(maxRows)
			.execute();
		if (refreshTokens.length > 0) {
			await trx
				.deleteFrom(REFRESH_TOKEN_TABLE_NAME)
				.where(
					'token_hash',
					'in',
					refreshTokens.map((record) => record.token_hash)
				)
				.execute();
		}

		return {
			access_tokens: accessTokens.length,
			authorization_codes: codes.length,
			refresh_tokens: refreshTokens.length,
		};
	});
}
