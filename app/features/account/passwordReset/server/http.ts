import {
	PASSWORD_RESET_ERROR_CODE_MAP,
	type TPasswordResetConfirmResult,
} from '@/features/account/passwordReset/contracts';

import { createNoStoreErrorResponse } from '@/infrastructure/http/server/responses';

export function createPasswordResetConfirmErrorResponse(
	result: Exclude<TPasswordResetConfirmResult, { status: 'ok' }>
) {
	switch (result.status) {
		case 'account-disabled':
			return createNoStoreErrorResponse(
				PASSWORD_RESET_ERROR_CODE_MAP.accountDisabled,
				403
			);
		case 'expired':
			return createNoStoreErrorResponse(
				PASSWORD_RESET_ERROR_CODE_MAP.tokenExpired,
				409
			);
		case 'invalid':
			return createNoStoreErrorResponse(
				PASSWORD_RESET_ERROR_CODE_MAP.invalidToken,
				409
			);
		case 'invalid-password':
			return createNoStoreErrorResponse(
				PASSWORD_RESET_ERROR_CODE_MAP.invalidPassword,
				400
			);
		case 'password-not-set':
			return createNoStoreErrorResponse(
				PASSWORD_RESET_ERROR_CODE_MAP.passwordNotSet,
				409
			);
		case 'same-password':
			return createNoStoreErrorResponse(
				PASSWORD_RESET_ERROR_CODE_MAP.samePassword,
				400
			);
	}
}
