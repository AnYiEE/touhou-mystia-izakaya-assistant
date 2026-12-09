export const ACCOUNT_OAUTH_API_RESPONSE_CODE_MAP = {
	clientDisabled: 'client-disabled',
	grantNotFound: 'oauth-grant-not-found',
	invalidClient: 'invalid-client',
	invalidRedirectUri: 'invalid-redirect-uri',
	invalidSecret: 'invalid-secret',
	userNotFound: 'user-not-found',
} as const;

export const OAUTH_AUTHORIZE_REDIRECT_ERROR_MAP = {
	accessDenied: 'access_denied',
} as const;
