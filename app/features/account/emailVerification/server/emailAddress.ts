import { randomBytes } from 'node:crypto';

import { createAccountHmac } from '@/features/account/server/auth/crypto';

export function createEmailVerificationToken() {
	return randomBytes(32).toString('base64url');
}

export function hashEmailVerificationToken(token: string) {
	return createAccountHmac('email-verification-token:v1', token);
}
