import { getEmailVerificationDependencies } from '@/features/account/emailVerification/server/runtime';

import { getLogSafeErrorCode } from '@/infrastructure/logging/errorCode';

let passwordResetMailAvailabilityPromise: Promise<boolean> | null = null;

async function resolvePasswordResetMailAvailability() {
	try {
		const configuration =
			await getEmailVerificationDependencies().mailAdapter.checkConfiguration();
		if (configuration.status === 'ready') {
			return true;
		}
		console.warn('Password reset mail configuration is unavailable.', {
			errorCode: configuration.errorCode,
		});
		return false;
	} catch (error) {
		console.warn('Password reset mail configuration check failed.', {
			errorCode: getLogSafeErrorCode(error),
		});
		return false;
	}
}

export function checkPasswordResetMailAvailable() {
	passwordResetMailAvailabilityPromise ??=
		resolvePasswordResetMailAvailability();
	return passwordResetMailAvailabilityPromise;
}

export function resetPasswordResetMailAvailabilityCacheForTesting() {
	passwordResetMailAvailabilityPromise = null;
}
