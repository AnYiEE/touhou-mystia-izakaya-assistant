import { type IFeatureAccessResponse } from '@/domain/featureAccess/contracts';

import type {
	IAccountEmailVerificationRecentSend,
	IAccountMeSuccessResponse,
} from '@/features/account/contracts';
import { createCsrfToken } from '@/features/account/server/auth/csrf';

import type {
	TUser,
	TUserCredential,
	TUserState,
} from '@/infrastructure/database/schema';

import { createAccountUserProfile } from './user';

export function createAccountMeInitialData({
	credential,
	emailVerificationEnabled,
	emailVerificationRecentSend = null,
	featureAccess,
	records,
	sessionTokenHash,
	user,
}: {
	credential: TUserCredential;
	emailVerificationRecentSend?: IAccountEmailVerificationRecentSend | null;
	emailVerificationEnabled: boolean;
	featureAccess: IFeatureAccessResponse;
	records: TUserState[];
	sessionTokenHash: string;
	user: TUser;
}): IAccountMeSuccessResponse {
	const revisions = records.reduce<Record<string, number>>(
		(result, namespace) => {
			result[namespace.namespace] = namespace.revision;
			return result;
		},
		{}
	);

	return {
		csrf_token: createCsrfToken(sessionTokenHash),
		email_verification_enabled: emailVerificationEnabled,
		feature_access: featureAccess,
		featureEnabled: true,
		has_password: credential.password_set === 1,
		isLoggedIn: true,
		password_must_change: credential.password_must_change === 1,
		state_epoch: user.state_epoch,
		syncMeta: {
			lastAppliedRemoteHash: {},
			revisions,
			state_epoch: user.state_epoch,
			sync_generation: user.sync_generation,
			sync_status: user.sync_status,
		},
		user: createAccountUserProfile({
			...user,
			email_verification_recent_send: emailVerificationRecentSend,
		}),
	};
}
