import { type IAccountRuntimeSignalRecord } from '@/features/account/client/accountRuntimeInvalidation';
import { refreshAccountStateFromInvalidation } from '@/features/account/client/session';
import { accountStore } from '@/features/account/client/state/accountStore';

export async function applyAccountRuntimeInvalidationSignal(
	signal: IAccountRuntimeSignalRecord
) {
	if (
		signal.reason === 'email-verification-acknowledged' &&
		signal.email_verification_revision !== null
	) {
		await refreshAccountStateFromInvalidation();
		const user = accountStore.shared.user.get();
		if (
			user?.id === signal.userId &&
			user.email_verification.status === 'verified' &&
			user.email_verification.revision >=
				signal.email_verification_revision
		) {
			accountStore.acknowledgeEmailVerificationGate({
				revision: signal.email_verification_revision,
				userId: signal.userId,
			});
		}
		return;
	}

	await refreshAccountStateFromInvalidation();
}
