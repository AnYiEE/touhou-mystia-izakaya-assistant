import { type TAccountBootstrapStatus } from '@/features/account/client/state/accountStore';
import { type TAccountWorkspacePhase } from '@/features/account/client/workspace/contracts';

interface IAccountSyncClientReadiness {
	bootstrapStatus: TAccountBootstrapStatus;
	isAuthReconciled: boolean;
	isBootstrapped: boolean;
	isEmailVerificationRequired: boolean;
	isWorkspaceReady: boolean;
	phase: TAccountWorkspacePhase;
}

export function checkAccountSyncClientReady({
	bootstrapStatus,
	isAuthReconciled,
	isBootstrapped,
	isEmailVerificationRequired,
	isWorkspaceReady,
	phase,
}: IAccountSyncClientReadiness) {
	return (
		isWorkspaceReady &&
		isAuthReconciled &&
		phase === 'ready' &&
		isBootstrapped &&
		!isEmailVerificationRequired &&
		(bootstrapStatus === 'anonymous' || bootstrapStatus === 'loggedIn')
	);
}
