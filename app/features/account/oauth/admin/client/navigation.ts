import {
	type IAdminLocationState,
	createAdminHref,
	createAdminHrefFromSearchParams,
} from '@/features/admin/navigation';

export type TAdminOAuthClientStatusLocationFilter = '' | 'active' | 'disabled';
export type TAdminOAuthLogoutConfigLocationFilter =
	'' | 'configured' | 'missing';
export type TAdminOAuthGrantPresenceLocationFilter = '' | 'has' | 'none';

export interface IAdminOAuthLocationState extends IAdminLocationState {
	grant?: TAdminOAuthGrantPresenceLocationFilter;
	logout?: TAdminOAuthLogoutConfigLocationFilter;
}

interface ISearchParamSource {
	toString: () => string;
}

export function createAdminOAuthClientDetailHref(
	clientId: string,
	state: IAdminOAuthLocationState
) {
	return createAdminHref(
		`/admin/oauth/${encodeURIComponent(clientId)}`,
		state
	);
}

export function createAdminOAuthClientListHrefFromSearchParams(
	searchParams: ISearchParamSource
) {
	return createAdminHrefFromSearchParams('/admin/oauth', searchParams);
}
