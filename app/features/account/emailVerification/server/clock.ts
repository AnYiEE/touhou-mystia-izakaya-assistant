import { type IEmailVerificationClock } from '@/features/account/emailVerification/contracts';

export const systemEmailVerificationClock: IEmailVerificationClock = {
	now: () => Date.now(),
};
