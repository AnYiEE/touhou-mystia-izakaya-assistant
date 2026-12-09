export const OIDC_FIXED_SCOPE = 'openid profile offline_access' as const;
export type TOidcScope = typeof OIDC_FIXED_SCOPE;
export const OIDC_REQUIRED_SCOPE_SET = new Set([
	'offline_access',
	'openid',
	'profile',
]);

export const OIDC_BACKCHANNEL_LOGOUT_EVENT =
	// eslint-disable-next-line unicorn/prefer-https
	'http://schemas.openid.net/event/backchannel-logout';

export const OIDC_AUTHORIZATION_CODE_TTL_MS = 60 * 1000;
export const OIDC_ACCESS_TOKEN_TTL_MS = 10 * 60 * 1000;
export const OIDC_ID_TOKEN_TTL_MS = 10 * 60 * 1000;
export const OIDC_REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const OIDC_LOGOUT_TOKEN_TTL_MS = 2 * 60 * 1000;

export const OIDC_TOKEN_BYTE_LENGTH = 32;
export const OIDC_CODE_VERIFIER_MIN_LENGTH = 43;
export const OIDC_CODE_VERIFIER_MAX_LENGTH = 128;
export const OIDC_CODE_CHALLENGE_LENGTH = 43;

export const OIDC_TOKEN_TYPE_MAP = {
	access: 'access',
	refresh: 'refresh',
} as const;

export type TOidcTokenType =
	(typeof OIDC_TOKEN_TYPE_MAP)[keyof typeof OIDC_TOKEN_TYPE_MAP];
