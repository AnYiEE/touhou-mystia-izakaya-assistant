import {
	OIDC_FIXED_SCOPE,
	OIDC_REQUIRED_SCOPE_SET,
} from '@/features/account/oauth/constants';

export function normalizeOidcScope(value: string | null | undefined) {
	const parts =
		value
			?.trim()
			.split(/\s+/u)
			.filter((part) => part.length > 0) ?? [];
	if (parts.length !== OIDC_REQUIRED_SCOPE_SET.size) {
		return null;
	}

	const present = new Set(parts);
	if (
		present.size !== OIDC_REQUIRED_SCOPE_SET.size ||
		[...OIDC_REQUIRED_SCOPE_SET].some((scope) => !present.has(scope))
	) {
		return null;
	}

	return OIDC_FIXED_SCOPE;
}
