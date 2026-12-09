import isObject from 'lodash/isObject.js';

import type {
	IAdminOAuthClientCreateBody,
	IAdminOAuthClientUpdateBody,
	TOAuthClientNameTranslations,
} from '@/features/account/contracts';
import {
	normalizeOAuthOptionalUri,
	validateOAuthClientConfig,
} from '@/features/account/oauth/server/validation';

import { DEFAULT_LOCALE, isLocale } from '@/shared/i18n/locale';
import { checkIsRecord } from '@/shared/utilities/objects/checkIsRecord';

const DUMMY_SECRET_HASH = '0'.repeat(64);
const MAX_OAUTH_CLIENT_ARRAY_ITEMS = 20;

function normalizeString(value: string) {
	return value.trim();
}

function normalizeStringArray(value: unknown) {
	if (!Array.isArray(value) || value.length > MAX_OAUTH_CLIENT_ARRAY_ITEMS) {
		return null;
	}

	const result: string[] = [];
	for (const item of value) {
		if (typeof item !== 'string') {
			return null;
		}
		const normalized = normalizeString(item);
		if (normalized !== '' && !result.includes(normalized)) {
			result.push(normalized);
		}
	}

	return result;
}

function normalizeOptionalUri(value: unknown) {
	if (value !== null && typeof value !== 'string') {
		return;
	}

	return normalizeOAuthOptionalUri(value);
}

function normalizeNameTranslations(value: unknown) {
	if (value === undefined) {
		return {};
	}
	if (!checkIsRecord(value)) {
		return null;
	}

	const result: TOAuthClientNameTranslations = {};
	for (const [key, entry] of Object.entries(value)) {
		if (
			!isLocale(key) ||
			key === DEFAULT_LOCALE ||
			typeof entry !== 'string'
		) {
			return null;
		}
		const normalized = normalizeString(entry);
		if (normalized !== '') {
			result[key] = normalized;
		}
	}

	return result;
}

function normalizeInputObject(value: unknown) {
	return isObject(value) ? (value as Record<string, unknown>) : null;
}

function parseBaseClientBody(data: unknown) {
	const input = normalizeInputObject(data);
	if (
		input === null ||
		typeof input['id'] !== 'string' ||
		typeof input['name'] !== 'string'
	) {
		return null;
	}

	const loopbackRedirectPaths = normalizeStringArray(
		input['loopback_redirect_paths']
	);
	const customSchemeRedirectUris = normalizeStringArray(
		input['custom_scheme_redirect_uris']
	);
	const httpsRedirectUris = normalizeStringArray(
		input['https_redirect_uris']
	);
	const backchannelLogoutUri = normalizeOptionalUri(
		input['backchannel_logout_uri']
	);
	const nameTranslations = normalizeNameTranslations(
		input['name_translations']
	);
	if (
		loopbackRedirectPaths === null ||
		customSchemeRedirectUris === null ||
		httpsRedirectUris === null ||
		backchannelLogoutUri === undefined ||
		nameTranslations === null
	) {
		return null;
	}

	return {
		backchannel_logout_uri: backchannelLogoutUri,
		custom_scheme_redirect_uris: customSchemeRedirectUris,
		https_redirect_uris: httpsRedirectUris,
		id: normalizeString(input['id']),
		loopback_redirect_paths: loopbackRedirectPaths,
		name: normalizeString(input['name']),
		name_translations: nameTranslations,
	} satisfies IAdminOAuthClientCreateBody;
}

export function parseAdminOAuthClientCreateBody(data: unknown) {
	const body = parseBaseClientBody(data);
	if (body === null) {
		return null;
	}

	return validateOAuthClientConfig({
		...body,
		secret_hashes: [DUMMY_SECRET_HASH],
	})
		? body
		: null;
}

export function parseAdminOAuthClientUpdateBody(data: unknown) {
	const body = parseBaseClientBody(data);
	const input = normalizeInputObject(data);
	const disabled = input?.['disabled'];
	if (body === null || typeof disabled !== 'boolean') {
		return null;
	}
	if (
		!validateOAuthClientConfig({
			...body,
			secret_hashes: [DUMMY_SECRET_HASH],
		})
	) {
		return null;
	}

	return { ...body, disabled } satisfies IAdminOAuthClientUpdateBody;
}
