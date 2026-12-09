import { hasAsciiControlCharacter } from '@/shared/utilities/strings/check';

import { checkOAuthClientId, checkOAuthState } from './clientValidation';

export * from './clientValidation';

export const OIDC_RESPONSE_TYPE = 'code';
export const OIDC_CODE_CHALLENGE_METHOD = 'S256';
export const OIDC_NONCE_MAX_LENGTH = 1024;

export function checkOidcNonce(value: string) {
	return (
		value.length > 0 &&
		value.length <= OIDC_NONCE_MAX_LENGTH &&
		!hasAsciiControlCharacter(value)
	);
}

export function checkOidcAuthorizationRequest(input: {
	clientId: string;
	codeChallenge: string;
	codeChallengeMethod: string;
	nonce: string;
	responseType: string;
	scope: string | null;
	state: string;
}) {
	return (
		input.responseType === OIDC_RESPONSE_TYPE &&
		input.codeChallengeMethod === OIDC_CODE_CHALLENGE_METHOD &&
		checkOAuthClientId(input.clientId) &&
		checkOAuthState(input.state) &&
		checkOidcNonce(input.nonce)
	);
}
