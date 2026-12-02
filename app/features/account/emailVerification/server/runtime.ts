import { type IEmailVerificationDependencies } from '@/features/account/emailVerification/contracts';
import { systemEmailVerificationClock } from '@/features/account/emailVerification/server/clock';
import { createMailDeliveryAdapter } from '@/features/account/emailVerification/server/createMailDeliveryAdapter';
import { nodeDnsResolver } from '@/features/account/emailVerification/server/dns';
let dependenciesOverride: IEmailVerificationDependencies | null = null;
let defaultDependencies: IEmailVerificationDependencies | null = null;

function createDefaultDependencies(): IEmailVerificationDependencies {
	return {
		clock: systemEmailVerificationClock,
		dnsResolver: nodeDnsResolver,
		mailAdapter: createMailDeliveryAdapter(),
	};
}

export function getEmailVerificationDependencies() {
	if (dependenciesOverride !== null) {
		return dependenciesOverride;
	}
	defaultDependencies ??= createDefaultDependencies();
	return defaultDependencies;
}

export function setEmailVerificationDependenciesForTesting(
	dependencies: Partial<IEmailVerificationDependencies>
) {
	if (process.env.NODE_ENV === 'production') {
		throw new Error('email-verification-test-dependencies-disabled');
	}

	dependenciesOverride = {
		...getEmailVerificationDependencies(),
		...dependencies,
	};
}

export function resetEmailVerificationDependenciesForTesting() {
	dependenciesOverride = null;
	defaultDependencies = null;
}
