import {
	type PublicKeyCredentialCreationOptionsJSON,
	type PublicKeyCredentialRequestOptionsJSON,
	startAuthentication,
	startRegistration,
} from '@simplewebauthn/browser';

import { type TAccountSyncStatus } from '@/domain/account/contracts';

import { type ACCOUNT_API_RESPONSE_CODE_MAP } from '@/features/account/apiResponseCodes';
import type {
	IAccountEmailVerificationState,
	IAccountProfileUpdateBody,
	IAccountSessionListData,
	IAccountSsoGrantListData,
	IAuthChangePasswordBody,
	IAuthInitialPasswordBody,
	IAuthLoginBody,
	IAuthLoginSuccessResponse,
	IAuthRegisterBody,
	IEmailVerificationMutationData,
	IEmailVerificationSendBody,
	IWebauthnCredentialListData,
	TAccountMeResponse,
} from '@/features/account/contracts';
import {
	type IAccountPasswordResetConfirm,
	type IAccountPasswordResetRequest,
} from '@/features/account/passwordReset/contracts';
import {
	SYNC_PROTOCOL_VERSION,
	createSyncProtocolRequestBody,
} from '@/features/account/sync/protocol';
import type {
	ISyncProtocolRequest,
	ISyncStateGetResponse,
	ISyncStatePingBody,
	ISyncStatePutBody,
	ISyncStatePutResponse,
	ISyncStateRebuildBody,
	ISyncStateRebuildResponse,
} from '@/features/account/sync/types';

import { createJsonRequestInit } from '@/infrastructure/http/client/createJsonRequestInit';
import {
	createServiceApiUrl,
	fetchServiceApi,
} from '@/infrastructure/http/client/fetchServiceApi';
import {
	ServiceApiError,
	readServiceApiErrorData,
} from '@/infrastructure/http/client/serviceApiError';
import { FILE_TYPE_JSON } from '@/infrastructure/http/mediaTypes';

export type {
	IAccountSessionListData,
	IAccountSsoGrantListData,
	IAccountProfileUpdateBody,
	IAuthChangePasswordBody,
	IAuthInitialPasswordBody,
	IAuthLoginBody,
	IAuthLoginSuccessResponse,
	IAuthRegisterBody,
	IWebauthnCredentialListData,
	IWebauthnCredentialSummary,
	TAccountMeResponse,
} from '@/features/account/contracts';

export type TAccountApiResult<TData = Record<string, unknown>> =
	| { data: TData; status: 'ok' }
	| {
			data?: Record<string, unknown>;
			httpStatus: number;
			message: string;
			status: 'error';
	  };

export type TAuthLoginSuccessData = IAuthLoginSuccessResponse & {
	redirect_to?: string;
};

type TEmailVerificationStatusResult = TAccountApiResult<{
	email_verification: IAccountEmailVerificationState;
}>;

let activeEmailVerificationStatusRequest: {
	promise: Promise<TEmailVerificationStatusResult>;
	userId: string;
} | null = null;

export function invalidateEmailVerificationStatusRequest() {
	activeEmailVerificationStatusRequest = null;
}

export class AccountApiError extends Error {
	readonly data: Record<string, unknown> | undefined;
	readonly retryAfter: number | null;
	readonly status: number;

	constructor(
		message: string,
		status: number,
		retryAfter: number | null = null,
		data?: Record<string, unknown>
	) {
		super(message);
		this.name = 'AccountApiError';
		this.data = data;
		this.retryAfter = retryAfter;
		this.status = status;
	}
}

function mapServiceApiError(error: unknown): never {
	if (error instanceof ServiceApiError) {
		throw new AccountApiError(
			error.message,
			error.status,
			error.retryAfter,
			readServiceApiErrorData(error)
		);
	}

	throw error;
}

async function fetchAccountApiResult<TData>(
	path: string,
	init: RequestInit = {}
): Promise<TAccountApiResult<TData>> {
	try {
		return { data: await fetchServiceApi<TData>(path, init), status: 'ok' };
	} catch (error) {
		if (error instanceof ServiceApiError) {
			if (error.message === 'email-verification-required') {
				void import('@/features/account/client/session')
					.then((module) =>
						module.refreshAccountStateFromInvalidation()
					)
					.catch(() => {});
			}
			const data = readServiceApiErrorData(error);
			if (data === undefined) {
				return {
					httpStatus: error.status,
					message: error.message,
					status: 'error',
				};
			}

			return {
				data,
				httpStatus: error.status,
				message: error.message,
				status: 'error',
			};
		}

		throw error;
	}
}

function createCsrfRequestInit(method: string, csrfToken: string): RequestInit {
	return { headers: { 'X-CSRF-Token': csrfToken }, method };
}

export function loginAccount(body: IAuthLoginBody) {
	return fetchAccountApiResult<TAuthLoginSuccessData>(
		'/api/v1/auth/login',
		createJsonRequestInit('POST', body)
	);
}

export function registerAccount(body: IAuthRegisterBody) {
	return fetchAccountApiResult<TAuthLoginSuccessData>(
		'/api/v1/auth/register',
		createJsonRequestInit('POST', body)
	);
}

export function fetchAccountMe() {
	return fetchAccountApiResult<TAccountMeResponse>('/api/v1/account/me');
}

export function fetchEmailVerificationStatus(userId: string) {
	if (activeEmailVerificationStatusRequest?.userId === userId) {
		return activeEmailVerificationStatusRequest.promise;
	}

	const promise = fetchAccountApiResult<{
		email_verification: IAccountEmailVerificationState;
	}>('/api/v1/account/email-verification/status');
	const activeRequest = { promise, userId };
	activeEmailVerificationStatusRequest = activeRequest;
	void promise.then(
		() => {
			if (activeEmailVerificationStatusRequest === activeRequest) {
				activeEmailVerificationStatusRequest = null;
			}
		},
		() => {
			if (activeEmailVerificationStatusRequest === activeRequest) {
				activeEmailVerificationStatusRequest = null;
			}
		}
	);

	return promise;
}

export function sendEmailVerification(
	body: IEmailVerificationSendBody,
	csrfToken: string
) {
	invalidateEmailVerificationStatusRequest();
	return fetchAccountApiResult<IEmailVerificationMutationData>(
		'/api/v1/account/email-verification/send',
		createJsonRequestInit('POST', body, csrfToken)
	);
}

export function cancelEmailVerification(csrfToken: string) {
	invalidateEmailVerificationStatusRequest();
	return fetchAccountApiResult<IEmailVerificationMutationData>(
		'/api/v1/account/email-verification/cancel',
		createCsrfRequestInit('POST', csrfToken)
	);
}

export function removeEmailVerification(
	csrfToken: string,
	currentPassword?: string
) {
	invalidateEmailVerificationStatusRequest();
	return fetchAccountApiResult<IEmailVerificationMutationData>(
		'/api/v1/account/email-verification',
		createJsonRequestInit(
			'DELETE',
			currentPassword === undefined
				? {}
				: { current_password: currentPassword },
			csrfToken
		)
	);
}

export function confirmEmailVerification(token: string) {
	invalidateEmailVerificationStatusRequest();
	return fetchAccountApiResult<{
		message: string;
		state_epoch: number;
		user_id: string;
		username: string;
	}>(
		'/api/v1/account/email-verification/confirm',
		createJsonRequestInit('POST', { token })
	);
}

export function requestAccountPasswordReset(
	body: IAccountPasswordResetRequest
) {
	return fetchAccountApiResult<{ message: string }>(
		'/api/v1/auth/password-reset/request',
		createJsonRequestInit('POST', body)
	);
}

export function confirmAccountPasswordReset(
	body: IAccountPasswordResetConfirm
) {
	return fetchAccountApiResult<{ message: string }>(
		'/api/v1/auth/password-reset/confirm',
		createJsonRequestInit('POST', body)
	);
}

function createWebAuthnCanceledResult(
	error: unknown
): Extract<TAccountApiResult, { status: 'error' }> {
	const errorName = Error.isError(error) ? error.name : null;
	const message =
		errorName === 'AbortError' || errorName === 'NotAllowedError'
			? 'webauthn-canceled'
			: 'webauthn-failed';

	return { httpStatus: 0, message, status: 'error' };
}

export async function startEmailVerificationReauthentication(
	csrfToken: string
): Promise<
	TAccountApiResult<{ message: string; reauthenticated_until: number }>
> {
	const optionsResult = await fetchAccountApiResult<{
		options: PublicKeyCredentialRequestOptionsJSON;
	}>(
		'/api/v1/account/email-verification/reauthentication/options',
		createCsrfRequestInit('POST', csrfToken)
	);
	if (optionsResult.status === 'error') {
		return optionsResult;
	}

	let assertionResponse;
	try {
		assertionResponse = await startAuthentication({
			optionsJSON: optionsResult.data.options,
		});
	} catch (error) {
		return createWebAuthnCanceledResult(error);
	}

	return fetchAccountApiResult<{
		message: string;
		reauthenticated_until: number;
	}>(
		'/api/v1/account/email-verification/reauthentication/verify',
		createJsonRequestInit(
			'POST',
			{ response: assertionResponse },
			csrfToken
		)
	);
}

export function changeAccountPassword(
	body: IAuthChangePasswordBody,
	csrfToken: string
) {
	return fetchAccountApiResult<IAuthLoginSuccessResponse>(
		'/api/v1/auth/change-password',
		createJsonRequestInit('POST', body, csrfToken)
	);
}

export function setInitialAccountPassword(
	body: IAuthInitialPasswordBody,
	csrfToken: string
) {
	return fetchAccountApiResult<IAuthLoginSuccessResponse>(
		'/api/v1/account/password/initial',
		createJsonRequestInit('POST', body, csrfToken)
	);
}

export function changeAccountProfile(
	body: IAccountProfileUpdateBody,
	csrfToken: string
) {
	return fetchAccountApiResult<IAuthLoginSuccessResponse>(
		'/api/v1/account/profile',
		createJsonRequestInit('POST', body, csrfToken)
	);
}

export function logoutAccount(csrfToken: string) {
	return fetchAccountApiResult<{
		message: typeof ACCOUNT_API_RESPONSE_CODE_MAP.loggedOut;
	}>('/api/v1/auth/logout', createCsrfRequestInit('POST', csrfToken));
}

export function logoutAllAccount(csrfToken: string) {
	return fetchAccountApiResult<{
		deleted_current_session: boolean;
		message: typeof ACCOUNT_API_RESPONSE_CODE_MAP.loggedOutAll;
	}>('/api/v1/auth/logout-all', createCsrfRequestInit('POST', csrfToken));
}

export async function clearDisabledAccountSession() {
	const result = await fetchAccountApiResult<unknown>('/api/v1/auth/logout', {
		method: 'POST',
	});
	if (result.status === 'ok') {
		return true;
	}
	return (
		result.httpStatus === 401 ||
		(result.httpStatus === 403 &&
			(result.message === 'user-disabled' ||
				result.message === 'user-deleted'))
	);
}

export function refreshAccountSessions() {
	return fetchAccountApiResult<IAccountSessionListData>(
		'/api/v1/account/sessions'
	);
}

export async function revokeAccountSession(
	sessionId: string,
	csrfToken: string
) {
	const result = await fetchAccountApiResult<{
		message: typeof ACCOUNT_API_RESPONSE_CODE_MAP.sessionRevoked;
	}>(
		`/api/v1/account/sessions/${encodeURIComponent(sessionId)}`,
		createCsrfRequestInit('DELETE', csrfToken)
	);
	if (result.status === 'error') {
		return result;
	}

	return {
		data: { message: result.data.message, session_id: sessionId },
		status: 'ok' as const,
	};
}

export async function startWebAuthnRegistration(
	name: string,
	csrfToken: string
): Promise<TAccountApiResult<IWebauthnCredentialListData>> {
	const optionsResult = await fetchAccountApiResult<{
		options: PublicKeyCredentialCreationOptionsJSON;
	}>(
		'/api/v1/account/webauthn/registration/options',
		createJsonRequestInit('POST', undefined, csrfToken)
	);
	if (optionsResult.status === 'error') {
		return optionsResult;
	}

	let attestationResponse;
	try {
		attestationResponse = await startRegistration({
			optionsJSON: optionsResult.data.options,
		});
	} catch (error) {
		return createWebAuthnCanceledResult(error);
	}

	return fetchAccountApiResult<IWebauthnCredentialListData>(
		'/api/v1/account/webauthn/registration/verify',
		createJsonRequestInit(
			'POST',
			{ name, response: attestationResponse },
			csrfToken
		)
	);
}

export async function startWebAuthnAccountRegistration(
	name = ''
): Promise<TAccountApiResult<TAuthLoginSuccessData>> {
	const optionsResult = await fetchAccountApiResult<{
		options: PublicKeyCredentialCreationOptionsJSON;
	}>(
		'/api/v1/auth/webauthn/registration/options',
		createJsonRequestInit('POST')
	);
	if (optionsResult.status === 'error') {
		return optionsResult;
	}

	let attestationResponse;
	try {
		attestationResponse = await startRegistration({
			optionsJSON: optionsResult.data.options,
		});
	} catch (error) {
		return createWebAuthnCanceledResult(error);
	}

	return fetchAccountApiResult<TAuthLoginSuccessData>(
		'/api/v1/auth/webauthn/registration/verify',
		createJsonRequestInit('POST', { name, response: attestationResponse })
	);
}

export function listWebAuthnCredentials() {
	return fetchAccountApiResult<IWebauthnCredentialListData>(
		'/api/v1/account/webauthn/credentials'
	);
}

export async function deleteWebAuthnCredential(id: string, csrfToken: string) {
	const result = await fetchAccountApiResult<{
		message: typeof ACCOUNT_API_RESPONSE_CODE_MAP.passkeyDeleted;
	}>(
		`/api/v1/account/webauthn/credentials/${encodeURIComponent(id)}`,
		createCsrfRequestInit('DELETE', csrfToken)
	);
	if (result.status === 'error') {
		return result;
	}

	return {
		data: { id, message: result.data.message },
		status: 'ok' as const,
	};
}

export function renameWebAuthnCredential(
	id: string,
	name: string,
	csrfToken: string
) {
	return fetchAccountApiResult<IWebauthnCredentialListData>(
		`/api/v1/account/webauthn/credentials/${encodeURIComponent(id)}`,
		createJsonRequestInit('PATCH', { name }, csrfToken)
	);
}

interface IStartWebAuthnLoginOptions {
	useBrowserAutofill?: boolean;
}

export async function startWebAuthnLogin({
	useBrowserAutofill = false,
}: IStartWebAuthnLoginOptions = {}): Promise<
	TAccountApiResult<TAuthLoginSuccessData>
> {
	const optionsResult = await fetchAccountApiResult<{
		options: PublicKeyCredentialRequestOptionsJSON;
	}>(
		'/api/v1/auth/webauthn/authentication/options',
		createJsonRequestInit('POST')
	);
	if (optionsResult.status === 'error') {
		return optionsResult;
	}

	let assertionResponse;
	try {
		assertionResponse = await startAuthentication({
			optionsJSON: optionsResult.data.options,
			useBrowserAutofill,
		});
	} catch (error) {
		return createWebAuthnCanceledResult(error);
	}

	return fetchAccountApiResult<TAuthLoginSuccessData>(
		'/api/v1/auth/webauthn/authentication/verify',
		createJsonRequestInit('POST', { response: assertionResponse })
	);
}

export function deleteAccountData(
	csrfToken: string,
	stateEpoch: number,
	syncGeneration: number
) {
	return fetchAccountApiResult<{
		state_epoch: number;
		sync_generation: number;
		sync_status: TAccountSyncStatus;
	}>(
		'/api/v1/account/delete-data',
		createJsonRequestInit(
			'DELETE',
			{ state_epoch: stateEpoch, sync_generation: syncGeneration },
			csrfToken
		)
	);
}

export function deleteAccount(csrfToken: string) {
	return fetchAccountApiResult<{
		message: typeof ACCOUNT_API_RESPONSE_CODE_MAP.userDeleted;
	}>('/api/v1/account/delete', createCsrfRequestInit('DELETE', csrfToken));
}

export function refreshAccountSsoGrants() {
	return fetchAccountApiResult<IAccountSsoGrantListData>(
		'/api/v1/account/sso/grants'
	);
}

export async function revokeAccountSsoGrant(
	clientId: string,
	csrfToken: string
) {
	const result = await fetchAccountApiResult<{
		message: typeof ACCOUNT_API_RESPONSE_CODE_MAP.ssoGrantRevoked;
	}>(
		`/api/v1/account/sso/grants/${encodeURIComponent(clientId)}`,
		createCsrfRequestInit('DELETE', csrfToken)
	);
	if (result.status === 'error') {
		return result;
	}

	return {
		data: { client_id: clientId, message: result.data.message },
		status: 'ok' as const,
	};
}

export async function fetchSyncState(namespaces: string[] = []) {
	const searchParams = new URLSearchParams();
	searchParams.set('protocol_version', `${SYNC_PROTOCOL_VERSION}`);
	namespaces.forEach((namespace) => {
		searchParams.append('namespace', namespace);
	});
	const query = searchParams.toString();

	try {
		return await fetchServiceApi<ISyncStateGetResponse>(
			`/api/v1/sync/state${query === '' ? '' : `?${query}`}`
		);
	} catch (error) {
		mapServiceApiError(error);
	}
}

export async function putSyncState(body: ISyncStatePutBody, csrfToken: string) {
	const requestBody = createSyncProtocolRequestBody(
		body
	) satisfies ISyncProtocolRequest & ISyncStatePutBody;
	try {
		return await fetchServiceApi<ISyncStatePutResponse>(
			'/api/v1/sync/state',
			{
				body: JSON.stringify(requestBody),
				headers: {
					'Content-Type': FILE_TYPE_JSON,
					'X-CSRF-Token': csrfToken,
				},
				method: 'PUT',
			}
		);
	} catch (error) {
		mapServiceApiError(error);
	}
}

export async function rebuildSyncState(
	body: ISyncStateRebuildBody,
	csrfToken: string
) {
	const requestBody = createSyncProtocolRequestBody(
		body
	) satisfies ISyncProtocolRequest & ISyncStateRebuildBody;
	try {
		return await fetchServiceApi<ISyncStateRebuildResponse>(
			'/api/v1/sync/rebuild',
			{
				body: JSON.stringify(requestBody),
				headers: {
					'Content-Type': FILE_TYPE_JSON,
					'X-CSRF-Token': csrfToken,
				},
				method: 'POST',
			}
		);
	} catch (error) {
		mapServiceApiError(error);
	}
}

export function sendSyncPing(body: ISyncStatePingBody) {
	if (typeof fetch !== 'function') {
		return false;
	}

	try {
		const requestBody = createSyncProtocolRequestBody(
			body
		) satisfies ISyncProtocolRequest & ISyncStatePingBody;
		void fetch(createServiceApiUrl('/api/v1/sync/ping'), {
			body: JSON.stringify(requestBody),
			cache: 'no-store',
			credentials: 'include',
			headers: { 'Content-Type': FILE_TYPE_JSON },
			keepalive: true,
			method: 'POST',
		}).catch(() => {});

		return true;
	} catch {
		return false;
	}
}
