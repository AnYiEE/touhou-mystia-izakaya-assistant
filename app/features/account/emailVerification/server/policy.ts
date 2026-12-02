import { isEmailVerificationVerified } from '@/features/account/emailVerification/server/presentation';
import { getEmailVerificationPolicyInTransaction } from '@/features/account/emailVerification/server/repository';
import { getAccountDatabase } from '@/features/account/server/persistence/database';

import type { TUser } from '@/infrastructure/database/schema';

export async function isEmailVerificationRequiredForUser(
	user: Pick<TUser, 'email_admin_bypass_at' | 'email_verified_at'>
) {
	if (isEmailVerificationVerified(user)) {
		return false;
	}

	const db = await getAccountDatabase();
	const policy = await getEmailVerificationPolicyInTransaction(db);

	return policy.enabled === 1;
}

export async function isEmailVerificationEnabled() {
	const db = await getAccountDatabase();
	const policy = await getEmailVerificationPolicyInTransaction(db);
	return policy.enabled === 1;
}

export async function isEmailVerificationRequiredInTransaction(
	user: Pick<TUser, 'email_admin_bypass_at' | 'email_verified_at'>,
	trx: Parameters<typeof getEmailVerificationPolicyInTransaction>[0]
) {
	if (isEmailVerificationVerified(user)) {
		return false;
	}

	const policy = await getEmailVerificationPolicyInTransaction(trx);
	return policy.enabled === 1;
}
