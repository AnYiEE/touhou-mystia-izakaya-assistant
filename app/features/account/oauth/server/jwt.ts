import {
	type KeyObject,
	createHash,
	createPrivateKey,
	createPublicKey,
	hkdfSync,
	randomUUID,
	sign,
	verify,
} from 'node:crypto';

import {
	OIDC_BACKCHANNEL_LOGOUT_EVENT,
	OIDC_ID_TOKEN_TTL_MS,
	OIDC_LOGOUT_TOKEN_TTL_MS,
} from '@/features/account/oauth/constants';

import {
	SERVER_MISCONFIGURED_MESSAGE,
	checkAppSecret,
} from '@/infrastructure/environment/serverValidation';
import { createMainSiteUrl } from '@/infrastructure/http/siteUrl';

import { checkIsRecord } from '@/shared/utilities/objects/checkIsRecord';

const ED25519_PKCS8_PREFIX = Buffer.from(
	'302e020100300506032b657004220420',
	'hex'
);
const OIDC_JWT_ALGORITHM = 'EdDSA';
const OIDC_SIGNING_CONTEXT = 'mystia-oidc-ed25519-signing-key:v1';

interface IOidcSigningMaterial {
	jwk: IOidcPublicJwk;
	keyId: string;
	privateKey: KeyObject;
	publicKey: KeyObject;
}

interface IOidcPublicJwk {
	crv: string;
	kty: string;
	x: string;
}

interface IOidcJwtHeader {
	alg: typeof OIDC_JWT_ALGORITHM;
	kid: string;
	typ: 'JWT' | 'logout+jwt';
}

export interface IOidcJwtClaims extends Record<string, unknown> {
	aud: string | string[];
	exp: number;
	iat: number;
	iss: string;
	sub: string;
}

let cachedSigningSecret: string | null = null;
let cachedSigningMaterial: IOidcSigningMaterial | null = null;

function base64UrlEncode(value: Buffer | string) {
	return Buffer.from(value).toString('base64url');
}

function base64UrlDecode(value: string) {
	return Buffer.from(value, 'base64url');
}

function getAppSecret() {
	const secret = process.env.APP_SECRET;
	if (!checkAppSecret(secret)) {
		throw new Error(SERVER_MISCONFIGURED_MESSAGE);
	}

	return secret;
}

function getSigningMaterial(): IOidcSigningMaterial {
	const secret = getAppSecret();
	if (cachedSigningMaterial !== null && cachedSigningSecret === secret) {
		return cachedSigningMaterial;
	}

	const seed = Buffer.from(
		hkdfSync(
			'sha256',
			Buffer.from(secret, 'utf8'),
			Buffer.alloc(0),
			OIDC_SIGNING_CONTEXT,
			32
		)
	);
	const privateKey = createPrivateKey({
		format: 'der',
		key: Buffer.concat([ED25519_PKCS8_PREFIX, seed]),
		type: 'pkcs8',
	});
	const publicKey = createPublicKey(privateKey);
	const exported = publicKey.export({ format: 'jwk' });
	if (
		!checkIsRecord(exported) ||
		exported['kty'] !== 'OKP' ||
		exported['crv'] !== 'Ed25519' ||
		typeof exported['x'] !== 'string'
	) {
		throw new Error(SERVER_MISCONFIGURED_MESSAGE);
	}

	const jwk = exported as unknown as IOidcPublicJwk;
	const keyId = createHash('sha256')
		.update(JSON.stringify({ crv: jwk.crv, kty: jwk.kty, x: jwk.x }))
		.digest('base64url')
		.slice(0, 22);
	cachedSigningSecret = secret;
	cachedSigningMaterial = { jwk, keyId, privateKey, publicKey };

	return cachedSigningMaterial;
}

function signOidcJwt(header: IOidcJwtHeader, claims: Record<string, unknown>) {
	const encodedHeader = base64UrlEncode(JSON.stringify(header));
	const encodedClaims = base64UrlEncode(JSON.stringify(claims));
	const signingInput = `${encodedHeader}.${encodedClaims}`;
	const signature = sign(
		null,
		Buffer.from(signingInput, 'utf8'),
		getSigningMaterial().privateKey
	);

	return `${signingInput}.${base64UrlEncode(signature)}`;
}

function parseOidcJwt(token: string) {
	const [encodedHeader, encodedClaims, encodedSignature, extra] =
		token.split('.');
	if (
		extra !== undefined ||
		encodedHeader === undefined ||
		encodedClaims === undefined ||
		encodedSignature === undefined
	) {
		throw new Error('invalid-oidc-token');
	}

	let header: unknown;
	let claims: unknown;
	try {
		header = JSON.parse(base64UrlDecode(encodedHeader).toString('utf8'));
		claims = JSON.parse(base64UrlDecode(encodedClaims).toString('utf8'));
	} catch {
		throw new Error('invalid-oidc-token');
	}
	if (
		!checkIsRecord(header) ||
		header['alg'] !== OIDC_JWT_ALGORITHM ||
		typeof header['kid'] !== 'string' ||
		header['kid'] !== getSigningMaterial().keyId ||
		(header['typ'] !== 'JWT' && header['typ'] !== 'logout+jwt') ||
		!checkIsRecord(claims)
	) {
		throw new Error('invalid-oidc-token');
	}

	const signingInput = `${encodedHeader}.${encodedClaims}`;
	if (
		!verify(
			null,
			Buffer.from(signingInput, 'utf8'),
			getSigningMaterial().publicKey,
			base64UrlDecode(encodedSignature)
		)
	) {
		throw new Error('invalid-oidc-token');
	}

	return { claims, encodedClaims, encodedHeader };
}

export function getOidcIssuer() {
	return createMainSiteUrl('/').origin;
}

export function getOidcJwks() {
	const { jwk, keyId } = getSigningMaterial();

	return {
		keys: [
			{
				alg: OIDC_JWT_ALGORITHM,
				crv: jwk.crv,
				kid: keyId,
				kty: jwk.kty,
				use: 'sig',
				x: jwk.x,
			},
		],
	};
}

export function createOidcIdToken({
	audience,
	authTime,
	issuer = getOidcIssuer(),
	nickname,
	nonce,
	now = Date.now(),
	subject,
	username,
}: {
	audience: string;
	authTime: number;
	issuer?: string;
	nickname: string | null;
	nonce: string;
	now?: number;
	subject: string;
	username: string;
}) {
	const issuedAt = Math.floor(now / 1000);
	const { keyId } = getSigningMaterial();

	return signOidcJwt(
		{ alg: OIDC_JWT_ALGORITHM, kid: keyId, typ: 'JWT' },
		{
			aud: audience,
			auth_time: Math.floor(authTime / 1000),
			exp: issuedAt + Math.floor(OIDC_ID_TOKEN_TTL_MS / 1000),
			iat: issuedAt,
			iss: issuer,
			nickname,
			nonce,
			preferred_username: username,
			sub: subject,
		}
	);
}

export function createOidcLogoutToken({
	audience,
	issuer = getOidcIssuer(),
	jwtId = randomUUID(),
	now = Date.now(),
	subject,
}: {
	audience: string;
	issuer?: string;
	jwtId?: string;
	now?: number;
	subject: string;
}) {
	const issuedAt = Math.floor(now / 1000);
	const { keyId } = getSigningMaterial();

	return signOidcJwt(
		{ alg: OIDC_JWT_ALGORITHM, kid: keyId, typ: 'logout+jwt' },
		{
			aud: audience,
			events: { [OIDC_BACKCHANNEL_LOGOUT_EVENT]: {} },
			exp: issuedAt + Math.floor(OIDC_LOGOUT_TOKEN_TTL_MS / 1000),
			iat: issuedAt,
			iss: issuer,
			jti: jwtId,
			sub: subject,
		}
	);
}

export function verifyOidcJwt(
	token: string,
	{
		audience,
		issuer = getOidcIssuer(),
		now = Date.now(),
		requireLogoutEvent = false,
	}: {
		audience: string;
		issuer?: string;
		now?: number;
		requireLogoutEvent?: boolean;
	}
): IOidcJwtClaims {
	const { claims } = parseOidcJwt(token);
	const nowSeconds = Math.floor(now / 1000);
	const audiences = Array.isArray(claims['aud'])
		? claims['aud']
		: [claims['aud']];

	if (
		claims['iss'] !== issuer ||
		!audiences.includes(audience) ||
		typeof claims['sub'] !== 'string' ||
		typeof claims['iat'] !== 'number' ||
		typeof claims['exp'] !== 'number' ||
		claims['iat'] > nowSeconds + 60 ||
		claims['exp'] <= nowSeconds
	) {
		throw new Error('invalid-oidc-token');
	}
	if (
		requireLogoutEvent &&
		(!checkIsRecord(claims['events']) ||
			!checkIsRecord(claims['events'][OIDC_BACKCHANNEL_LOGOUT_EVENT]) ||
			'nonce' in claims)
	) {
		throw new Error('invalid-oidc-token');
	}

	return claims as IOidcJwtClaims;
}
