import { getPathnameWithoutLocalePrefix } from '@/shared/i18n/routeLocales';

const TOKEN_PATH_PREFIXES = [
	'/account/email-verification',
	'/account/password-reset',
] as const;

export function createTrackedPageUrl(value: string) {
	const url = new URL(value);
	const pathname = getPathnameWithoutLocalePrefix(url.pathname);
	if (
		TOKEN_PATH_PREFIXES.some(
			(prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
		)
	) {
		url.searchParams.delete('token');
	}
	return url.toString();
}
