import { createHash, randomBytes } from 'node:crypto';

import { checkFixedLengthEqual } from '@/features/account/server/auth/crypto';

import { checkOAuthCodeChallenge, checkOAuthCodeVerifier } from './validation';

export const OAUTH_CLIENT_SECRET_BYTE_LENGTH = 32;

export function createOAuthClientSecretHash(secret: string) {
	return createHash('sha256').update(secret).digest('hex');
}

export function createOAuthClientSecret() {
	const clientSecret = randomBytes(OAUTH_CLIENT_SECRET_BYTE_LENGTH).toString(
		'base64url'
	);

	return {
		client_secret: clientSecret,
		secret_hash: createOAuthClientSecretHash(clientSecret),
	};
}

export function createOAuthSha256Hex(value: string) {
	return createHash('sha256').update(value).digest('hex');
}

export function verifyPkce(codeChallenge: string, codeVerifier: string) {
	if (
		!checkOAuthCodeChallenge(codeChallenge) ||
		!checkOAuthCodeVerifier(codeVerifier)
	) {
		return false;
	}

	const verifierChallenge = createHash('sha256')
		.update(codeVerifier)
		.digest('base64url');

	return checkFixedLengthEqual(codeChallenge, verifierChallenge);
}
