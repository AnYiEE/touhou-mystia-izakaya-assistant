import { OIDC_FIXED_SCOPE } from '@/features/account/oauth/constants';

import { PUBLIC_RUNTIME_CONFIG } from '@/infrastructure/environment/publicRuntimeConfig';
import { createMainSiteUrl } from '@/infrastructure/http/siteUrl';

import { getOidcIssuer } from './jwt';

let hasWarnedInvalidServiceApiOrigin = false;

function getProtocolApiOrigin() {
	const configuredOrigin = PUBLIC_RUNTIME_CONFIG.serviceApiOrigin.trim();
	if (configuredOrigin === '') {
		return PUBLIC_RUNTIME_CONFIG.baseOrigin;
	}

	try {
		const url = new URL(configuredOrigin);
		if (
			url.protocol !== 'https:' ||
			url.username !== '' ||
			url.password !== '' ||
			url.pathname !== '/' ||
			url.search !== '' ||
			url.hash !== ''
		) {
			throw new Error('invalid-service-api-origin');
		}

		return url.origin;
	} catch {
		if (!hasWarnedInvalidServiceApiOrigin) {
			hasWarnedInvalidServiceApiOrigin = true;
			console.warn(
				'Invalid SERVICE_API_ORIGIN; OIDC machine endpoints fall back to the main site.'
			);
		}

		return PUBLIC_RUNTIME_CONFIG.baseOrigin;
	}
}

function createProtocolApiUrl(path: string) {
	return new URL(path, getProtocolApiOrigin()).toString();
}

export function createOAuthDiscoveryDocument() {
	return {
		authorization_endpoint:
			createMainSiteUrl('/oauth/authorize').toString(),
		backchannel_logout_session_supported: false,
		backchannel_logout_supported: true,
		code_challenge_methods_supported: ['S256'],
		grant_types_supported: ['authorization_code', 'refresh_token'],
		id_token_signing_alg_values_supported: ['EdDSA'],
		introspection_endpoint: createProtocolApiUrl('/oauth/introspect'),
		introspection_endpoint_auth_methods_supported: ['client_secret_basic'],
		issuer: getOidcIssuer(),
		jwks_uri: createProtocolApiUrl('/.well-known/jwks.json'),
		response_types_supported: ['code'],
		revocation_endpoint: createProtocolApiUrl('/oauth/revoke'),
		revocation_endpoint_auth_methods_supported: ['client_secret_basic'],
		scopes_supported: OIDC_FIXED_SCOPE.split(' '),
		subject_types_supported: ['public'],
		token_endpoint: createProtocolApiUrl('/oauth/token'),
		token_endpoint_auth_methods_supported: ['client_secret_basic'],
		userinfo_endpoint: createProtocolApiUrl('/oauth/userinfo'),
	} as const;
}
