import { OAUTH_AUTHORIZE_REDIRECT_ERROR_MAP } from '@/features/account/oauth/apiResponseCodes';

export function createOAuthCancelRedirectUrl(
	redirectUri: string,
	state: string
) {
	const url = new URL(redirectUri);
	url.searchParams.set(
		'error',
		OAUTH_AUTHORIZE_REDIRECT_ERROR_MAP.accessDenied
	);
	url.searchParams.set('state', state);

	return url.toString();
}

export function createOAuthCodeRedirectUrl(
	redirectUri: string,
	code: string,
	state: string
) {
	const url = new URL(redirectUri);
	url.searchParams.set('code', code);
	url.searchParams.set('state', state);

	return url.toString();
}
