import { type TUserStatus } from '@/domain/account/contracts';

import {
	type IAdminSearchParams,
	type TAdminSearchParamValue,
	getAdminSingleSearchValue,
} from '@/features/admin/searchParams';

export interface IAdminOAuthSearchParams extends IAdminSearchParams {
	client_id?: TAdminSearchParamValue;
	client_status?: TAdminSearchParamValue;
	has_grants?: TAdminSearchParamValue;
	logout?: TAdminSearchParamValue;
	user_id?: TAdminSearchParamValue;
	user_status?: TAdminSearchParamValue;
}

export type TAdminOAuthLogoutConfig = 'configured' | 'missing';
export type TAdminOAuthClientStatus = 'active' | 'disabled';
export type TAdminOAuthGrantPresence = 'has' | 'none';

export function getAdminOAuthClientStatusFromSearchValue(
	value: TAdminSearchParamValue
): TAdminOAuthClientStatus | undefined {
	const searchValue = getAdminSingleSearchValue(value);
	switch (searchValue) {
		case 'active':
		case 'disabled':
			return searchValue;
		default:
			return undefined;
	}
}

export function getAdminOAuthLogoutConfigFromSearchValue(
	value: TAdminSearchParamValue
): TAdminOAuthLogoutConfig | undefined {
	const searchValue = getAdminSingleSearchValue(value);
	switch (searchValue) {
		case 'configured':
		case 'missing':
			return searchValue;
		default:
			return undefined;
	}
}

export function getAdminOAuthGrantPresenceFromSearchValue(
	value: TAdminSearchParamValue
): TAdminOAuthGrantPresence | undefined {
	switch (getAdminSingleSearchValue(value)) {
		case '1':
		case 'true':
		case 'has':
			return 'has';
		case '0':
		case 'false':
		case 'none':
			return 'none';
		default:
			return undefined;
	}
}

export function getAdminOAuthUserStatusFromSearchValue(
	value: TAdminSearchParamValue
): TUserStatus | undefined {
	const searchValue = getAdminSingleSearchValue(value);
	switch (searchValue) {
		case 'active':
		case 'deleted':
		case 'disabled':
			return searchValue;
		default:
			return undefined;
	}
}
