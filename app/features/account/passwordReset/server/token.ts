import { randomBytes } from 'node:crypto';

import { createAccountHmac } from '@/features/account/server/auth/crypto';

export function createPasswordResetToken() {
	return randomBytes(32).toString('base64url');
}

export function hashPasswordResetToken(token: string) {
	return createAccountHmac('password-reset-token:v1', token);
}
