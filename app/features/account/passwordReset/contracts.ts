export const PASSWORD_RESET_TOKEN_MAX_AGE_MS = 30 * 60 * 1000;
export const PASSWORD_RESET_REQUEST_COOLDOWN_MS = 5 * 60 * 1000;
export const PASSWORD_RESET_TOKEN_MAX_LENGTH = 128;

export const PASSWORD_RESET_ERROR_CODE_MAP = {
	accountDisabled: 'password-reset-account-disabled',
	invalidPassword: 'invalid-password-rule',
	invalidToken: 'password-reset-invalid-token',
	passwordNotSet: 'password-not-set',
	samePassword: 'password-reset-same-password',
	tokenExpired: 'password-reset-token-expired',
	unavailable: 'password-reset-unavailable',
} as const;

export type TPasswordResetErrorCode =
	(typeof PASSWORD_RESET_ERROR_CODE_MAP)[keyof typeof PASSWORD_RESET_ERROR_CODE_MAP];

export type TPasswordResetLinkState =
	| { email: string; kind: 'confirm'; username: string }
	| { kind: 'account-disabled' }
	| { kind: 'expired' }
	| { kind: 'invalid' }
	| { kind: 'password-not-set' }
	| { kind: 'temporary' };

export type TPasswordResetConfirmResult =
	| { status: 'ok' }
	| { status: 'account-disabled' }
	| { status: 'expired' }
	| { status: 'invalid' }
	| { status: 'invalid-password' }
	| { status: 'password-not-set' }
	| { status: 'same-password' };

export interface IAccountPasswordResetRequest {
	identifier: string;
}

export interface IAccountPasswordResetConfirm {
	new_password: string;
	token: string;
}
