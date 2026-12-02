import { checkCurrentAccountAuthContext } from '@/features/account/client/session';
import { accountStore } from '@/features/account/client/state/accountStore';

export function checkCurrentAccountEmailVerificationAction({
	csrfToken,
	revision,
	userId,
}: {
	csrfToken: string;
	revision: number;
	userId: string;
}) {
	return (
		checkCurrentAccountAuthContext({
			expectedCsrfToken: csrfToken,
			expectedUserId: userId,
		}) &&
		accountStore.shared.user.get()?.email_verification.revision === revision
	);
}
