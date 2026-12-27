import { ACCOUNT_API_RESPONSE_CODE_MAP } from '@/features/account/apiResponseCodes';
import {
	type TAccountMessageKey,
	type TAccountTranslate,
} from '@/features/account/client/messages';

export const ACCOUNT_MANAGER_MESSAGE_KEYS = {
	accountDeleteFailed: 'account.manager.accountDeleteFailed',
	authenticationCredentialsRequired:
		'account.manager.authenticationCredentialsRequired',
	authenticationFailed: 'account.manager.authenticationFailed',
	cloudDataChangedReconfirm: 'account.manager.cloudDataChangedReconfirm',
	cloudDataChangedRefreshing: 'account.manager.cloudDataChangedRefreshing',
	cloudDataCleared: 'account.manager.cloudDataCleared',
	cloudDataClearFailed: 'account.manager.cloudDataClearFailed',
	loginSuccess: 'account.manager.loginSuccess',
	logoutSyncFailed: 'account.manager.logoutSyncFailed',
	oauthGrantRefreshFailed: 'account.manager.oauthGrantRefreshFailed',
	oauthGrantRevoked: 'account.manager.oauthGrantRevoked',
	oauthGrantRevokeFailed: 'account.manager.oauthGrantRevokeFailed',
	passkeyAdded: 'account.manager.passkeyAdded',
	passkeyAddFailed: 'account.manager.passkeyAddFailed',
	passkeyDeleted: 'account.manager.passkeyDeleted',
	passkeyDeleteFailed: 'account.manager.passkeyDeleteFailed',
	passkeyRefreshFailed: 'account.manager.passkeyRefreshFailed',
	passkeyRenamed: 'account.manager.passkeyRenamed',
	passkeyRenameFailed: 'account.manager.passkeyRenameFailed',
	passwordSet: 'account.manager.passwordSet',
	passwordUpdated: 'account.manager.passwordUpdated',
	profileUpdated: 'account.manager.profileUpdated',
	profileUpdateFailed: 'account.manager.profileUpdateFailed',
	registrationFailed: 'account.manager.registrationFailed',
	registrationSuccess: 'account.manager.registrationSuccess',
	sessionRefreshFailed: 'account.manager.sessionRefreshFailed',
	sessionRevoked: 'account.manager.sessionRevoked',
	sessionRevokeFailed: 'account.manager.sessionRevokeFailed',
	syncPendingBeforeLogout: 'account.manager.syncPendingBeforeLogout',
	termsRequired: 'account.manager.termsRequired',
} as const satisfies Record<string, TAccountMessageKey>;

export const ACCOUNT_MANAGER_SUCCESS_MESSAGE_KEY_SET = new Set<string>([
	ACCOUNT_MANAGER_MESSAGE_KEYS.cloudDataCleared,
	ACCOUNT_MANAGER_MESSAGE_KEYS.loginSuccess,
	ACCOUNT_MANAGER_MESSAGE_KEYS.passkeyAdded,
	ACCOUNT_MANAGER_MESSAGE_KEYS.passkeyDeleted,
	ACCOUNT_MANAGER_MESSAGE_KEYS.passkeyRenamed,
	ACCOUNT_MANAGER_MESSAGE_KEYS.passwordSet,
	ACCOUNT_MANAGER_MESSAGE_KEYS.passwordUpdated,
	ACCOUNT_MANAGER_MESSAGE_KEYS.profileUpdated,
	ACCOUNT_MANAGER_MESSAGE_KEYS.registrationSuccess,
	ACCOUNT_MANAGER_MESSAGE_KEYS.sessionRevoked,
	ACCOUNT_MANAGER_MESSAGE_KEYS.oauthGrantRevoked,
]);

const ACCOUNT_LOGIN_SUPPORT_MESSAGE_PREFIX_KEY_MAP = new Map<
	string,
	TAccountMessageKey
>([
	[
		ACCOUNT_API_RESPONSE_CODE_MAP.invalidCredentials,
		'account.manager.loginSupport.invalidCredentials',
	],
	[
		ACCOUNT_API_RESPONSE_CODE_MAP.userDeleted,
		'account.manager.loginSupport.userDeleted',
	],
	[
		ACCOUNT_API_RESPONSE_CODE_MAP.userDisabled,
		'account.manager.loginSupport.userDisabled',
	],
]);
const ACCOUNT_LOGIN_CREDENTIAL_ERROR_SET = new Set<string>([
	ACCOUNT_API_RESPONSE_CODE_MAP.invalidCredentials,
	ACCOUNT_API_RESPONSE_CODE_MAP.passkeyRequired,
	ACCOUNT_API_RESPONSE_CODE_MAP.userDeleted,
	ACCOUNT_API_RESPONSE_CODE_MAP.userDisabled,
]);

export interface IAccountLoginSupportMessage {
	messagePrefix: string;
}

export function checkAccountLoginCredentialError(message: string | null) {
	return message !== null && ACCOUNT_LOGIN_CREDENTIAL_ERROR_SET.has(message);
}

export function getAccountLoginSupportMessage(
	message: string | null,
	t: TAccountTranslate,
	{ showInvalidCredentialsSupport = false } = {}
): IAccountLoginSupportMessage | null {
	if (
		message === ACCOUNT_API_RESPONSE_CODE_MAP.invalidCredentials &&
		!showInvalidCredentialsSupport
	) {
		return null;
	}
	const messagePrefixKey =
		message === null
			? undefined
			: ACCOUNT_LOGIN_SUPPORT_MESSAGE_PREFIX_KEY_MAP.get(message);
	return messagePrefixKey === undefined
		? null
		: { messagePrefix: t(messagePrefixKey) };
}

export const ACCOUNT_MANAGER_STATUS_LABEL_KEYS = {
	awaitingSystemVerification:
		'account.manager.status.awaitingSystemVerification',
	connected: 'account.manager.status.connected',
	noOAuthGrants: 'account.manager.status.noOAuthGrants',
	noPasskeys: 'account.manager.status.noPasskeys',
	noSessions: 'account.manager.status.noSessions',
	passkeyPrompt: 'account.manager.status.passkeyPrompt',
	passkeysUnsupported: 'account.manager.status.passkeysUnsupported',
	paused: 'account.manager.status.paused',
	readingOAuthGrants: 'account.manager.status.readingOAuthGrants',
	readingPasskeys: 'account.manager.status.readingPasskeys',
	readingSessions: 'account.manager.status.readingSessions',
} as const satisfies Record<string, TAccountMessageKey>;

const ACCOUNT_BOOTSTRAP_ERROR_MESSAGE_KEYS: Readonly<
	Record<string, TAccountMessageKey>
> = {
	'bootstrap-failed': 'account.manager.bootstrapFailed',
	'server-misconfigured': 'account.manager.bootstrapServerMisconfigured',
};

export function getAccountBootstrapErrorMessage(
	errorCode: string | null,
	t: TAccountTranslate
) {
	if (errorCode === null) {
		return t('account.manager.bootstrapUnavailable', {
			message: t('account.manager.bootstrapServerMisconfigured'),
		});
	}

	const messageKey = ACCOUNT_BOOTSTRAP_ERROR_MESSAGE_KEYS[errorCode];
	return t('account.manager.bootstrapUnavailable', {
		message: messageKey === undefined ? errorCode : t(messageKey),
	});
}
