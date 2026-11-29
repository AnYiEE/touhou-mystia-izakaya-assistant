import { store } from '@davstack/store';

import type { ILoginGatePublicPolicy } from '@/domain/loginGate/contracts';

export const loginGatePolicyStore = store({
	policy: null as ILoginGatePublicPolicy | null,
});

export function setLoginGatePolicy(policy: ILoginGatePublicPolicy | null) {
	loginGatePolicyStore.policy.set(policy);
}

export function getLoginGatePolicySnapshot() {
	return loginGatePolicyStore.policy.get();
}
