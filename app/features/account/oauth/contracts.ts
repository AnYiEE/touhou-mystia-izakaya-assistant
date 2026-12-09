import type { IAccountUserSummary } from '@/features/account/contracts';
import { type TOidcScope } from '@/features/account/oauth/constants';

export interface IOAuthAuthorizationRequest {
	clientId: string;
	codeChallenge: string;
	nonce: string;
	redirectUri: string;
	scope: TOidcScope;
	state: string;
}

export interface IOAuthTokenResponse {
	access_token: string;
	expires_in: number;
	id_token?: string;
	refresh_token: string;
	scope: string;
	token_type: 'Bearer';
}

export interface IOAuthTokenResult {
	response: IOAuthTokenResponse;
	user: IAccountUserSummary;
}

export type TOAuthTokenError =
	| 'access_denied'
	| 'invalid_client'
	| 'invalid_grant'
	| 'invalid_request'
	| 'invalid_scope';
