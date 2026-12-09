import type { TOAuthClientNameTranslations } from '@/features/account/contracts';

import { DEFAULT_LOCALE, type TLocale, isLocale } from '@/shared/i18n/locale';
import { checkIsRecord } from '@/shared/utilities/objects/checkIsRecord';
import { hasAsciiControlCharacter } from '@/shared/utilities/strings/check';

export const OAUTH_FIELD_MAX_LENGTH = 2048;
export const OAUTH_CLIENT_ID_MAX_LENGTH = 128;
export const OAUTH_STATE_MAX_LENGTH = 1024;
export const OAUTH_CODE_VERIFIER_MIN_LENGTH = 43;
export const OAUTH_CODE_VERIFIER_MAX_LENGTH = 128;
export const OAUTH_CODE_CHALLENGE_LENGTH = 43;

const DANGEROUS_CUSTOM_REDIRECT_SCHEME_SET = new Set([
	'about',
	'blob',
	'data',
	'file',
	'javascript',
	'vbscript',
]);

interface IOAuthClientStatusInput {
	disabled_at: number | null;
}

interface IOAuthClientPublicProfileInput extends IOAuthClientStatusInput {
	backchannel_logout_uri: string | null;
	created_at: number;
	custom_scheme_redirect_uris: string[];
	https_redirect_uris: string[];
	id: string;
	loopback_redirect_paths: string[];
	name: string;
	name_translations: TOAuthClientNameTranslations;
	secret_hashes: string[];
	updated_at: number;
}

export function normalizeNullableString(value: string | null) {
	const trimmed = value?.trim() ?? '';

	return trimmed === '' ? null : trimmed;
}

function checkBase64Url(value: string) {
	return /^[A-Za-z0-9_-]+$/u.test(value);
}

export function checkOAuthClientId(value: string) {
	return (
		value.length > 0 &&
		value.length <= OAUTH_CLIENT_ID_MAX_LENGTH &&
		/^[A-Za-z0-9._:-]+$/u.test(value)
	);
}

export function checkOAuthClientName(value: string) {
	return value.trim().length > 0 && value.length <= 80;
}

export function checkOAuthClientNameTranslations(
	value: unknown
): value is TOAuthClientNameTranslations {
	if (!checkIsRecord(value)) {
		return false;
	}

	for (const [key, entry] of Object.entries(value)) {
		if (
			!isLocale(key) ||
			key === DEFAULT_LOCALE ||
			typeof entry !== 'string' ||
			!checkOAuthClientName(entry)
		) {
			return false;
		}
	}

	return true;
}

export function readOAuthClientNameTranslations(
	value: string
): TOAuthClientNameTranslations {
	if (value === '') {
		return {};
	}

	try {
		const parsed: unknown = JSON.parse(value);

		return checkOAuthClientNameTranslations(parsed) ? parsed : {};
	} catch {
		return {};
	}
}

export function getLocalizedOAuthClientName(
	client: { name: string; name_translations: TOAuthClientNameTranslations },
	locale: TLocale
) {
	return client.name_translations[locale] ?? client.name;
}

export function checkOAuthSecretHash(value: string) {
	return /^[a-f0-9]{64}$/u.test(value);
}

export function checkOAuthClientSecret(value: string) {
	return value.length > 0 && value.length <= OAUTH_FIELD_MAX_LENGTH;
}

export function checkOAuthState(value: string) {
	return (
		value.length > 0 &&
		value.length <= OAUTH_STATE_MAX_LENGTH &&
		!hasAsciiControlCharacter(value)
	);
}

export function checkOAuthCodeChallenge(value: string) {
	return (
		value.length === OAUTH_CODE_CHALLENGE_LENGTH && checkBase64Url(value)
	);
}

export function checkOAuthCodeVerifier(value: string) {
	return (
		value.length >= OAUTH_CODE_VERIFIER_MIN_LENGTH &&
		value.length <= OAUTH_CODE_VERIFIER_MAX_LENGTH &&
		checkBase64Url(value)
	);
}

export function checkOAuthLoopbackRedirectPath(value: string) {
	return (
		value.length > 0 &&
		value.length <= 256 &&
		value.startsWith('/') &&
		!value.startsWith('//') &&
		!hasAsciiControlCharacter(value) &&
		!/[?#]/u.test(value)
	);
}

export function checkOAuthCustomSchemeRedirectUri(value: string) {
	if (value.length === 0 || value.length > OAUTH_FIELD_MAX_LENGTH) {
		return false;
	}

	const url = URL.parse(value);
	if (url === null) {
		return false;
	}
	const scheme = url.protocol.slice(0, -1).toLowerCase();
	const protocolPrefix = `${url.protocol}//`;

	return (
		/^[a-z][a-z0-9+.-]{1,63}$/u.test(scheme) &&
		!DANGEROUS_CUSTOM_REDIRECT_SCHEME_SET.has(scheme) &&
		url.protocol !== 'http:' &&
		url.protocol !== 'https:' &&
		value.toLowerCase().startsWith(protocolPrefix) &&
		url.hostname !== '' &&
		url.username === '' &&
		url.password === '' &&
		url.hash === ''
	);
}

export function checkOAuthBackchannelLogoutUri(value: string | null) {
	if (value === null) {
		return true;
	}

	const url = URL.parse(value);
	return (
		url !== null &&
		value.length <= OAUTH_FIELD_MAX_LENGTH &&
		url.protocol === 'https:' &&
		url.username === '' &&
		url.password === '' &&
		url.hash === ''
	);
}

export function checkOAuthHttpsRedirectUri(value: string) {
	if (value.length === 0 || value.length > OAUTH_FIELD_MAX_LENGTH) {
		return false;
	}

	const url = URL.parse(value);
	return (
		url !== null &&
		url.protocol === 'https:' &&
		url.hostname !== '' &&
		url.username === '' &&
		url.password === '' &&
		url.hash === ''
	);
}

export function checkOAuthRedirectUriFormat(value: string) {
	if (value.length === 0 || value.length > OAUTH_FIELD_MAX_LENGTH) {
		return false;
	}

	const url = URL.parse(value);
	if (url === null) {
		return false;
	}
	if (url.protocol === 'http:') {
		return (
			['localhost', '127.0.0.1', '[::1]', '::1'].includes(url.hostname) &&
			url.username === '' &&
			url.password === '' &&
			url.hash === '' &&
			checkOAuthLoopbackRedirectPath(url.pathname)
		);
	}
	if (url.protocol === 'https:') {
		return checkOAuthHttpsRedirectUri(value);
	}

	return checkOAuthCustomSchemeRedirectUri(value);
}

export function normalizeOAuthOptionalUri(value: string | null | undefined) {
	return normalizeNullableString(value ?? null);
}

export function validateOAuthClientConfig(input: {
	backchannel_logout_uri: string | null;
	custom_scheme_redirect_uris: string[];
	https_redirect_uris: string[];
	id: string;
	loopback_redirect_paths: string[];
	name: string;
	name_translations: unknown;
	secret_hashes: string[];
}) {
	if (
		!checkOAuthClientId(input.id) ||
		!checkOAuthClientName(input.name) ||
		!checkOAuthClientNameTranslations(input.name_translations)
	) {
		return false;
	}
	if (
		input.secret_hashes.length === 0 ||
		input.secret_hashes.some(
			(secretHash) => !checkOAuthSecretHash(secretHash)
		)
	) {
		return false;
	}
	if (
		input.loopback_redirect_paths.some(
			(path) => !checkOAuthLoopbackRedirectPath(path)
		) ||
		input.custom_scheme_redirect_uris.some(
			(uri) => !checkOAuthCustomSchemeRedirectUri(uri)
		) ||
		input.https_redirect_uris.some(
			(uri) => !checkOAuthHttpsRedirectUri(uri)
		)
	) {
		return false;
	}
	if (
		input.loopback_redirect_paths.length === 0 &&
		input.custom_scheme_redirect_uris.length === 0 &&
		input.https_redirect_uris.length === 0
	) {
		return false;
	}
	if (!checkOAuthBackchannelLogoutUri(input.backchannel_logout_uri)) {
		return false;
	}

	return true;
}

export function checkOAuthClientEnabled(client: IOAuthClientStatusInput) {
	return client.disabled_at === null;
}

export function createOAuthClientPublicProfile(
	client: IOAuthClientPublicProfileInput
) {
	return {
		active_secret_count: client.secret_hashes.length,
		backchannel_logout_uri: client.backchannel_logout_uri,
		created_at: client.created_at,
		custom_scheme_redirect_uris: client.custom_scheme_redirect_uris,
		disabled_at: client.disabled_at,
		https_redirect_uris: client.https_redirect_uris,
		id: client.id,
		loopback_redirect_paths: client.loopback_redirect_paths,
		name: client.name,
		name_translations: client.name_translations,
		updated_at: client.updated_at,
	};
}
