import { type NextRequest, NextResponse } from 'next/server';

import { MAX_ACCOUNT_JSON_BODY_BYTES } from '@/features/account/requestLimits';

import { NO_STORE_HEADERS } from '@/infrastructure/http/server/responses';

export type TOAuthProtocolError =
	| 'access_denied'
	| 'invalid_client'
	| 'invalid_grant'
	| 'invalid_request'
	| 'invalid_scope'
	| 'invalid_token'
	| 'server_error'
	| 'temporarily_unavailable'
	| 'unsupported_grant_type';

export interface IOAuthFormResult {
	form: URLSearchParams;
	status: 'ok';
}

export function createOAuthJsonResponse<T>(data: T, status = 200) {
	return NextResponse.json(data, { headers: NO_STORE_HEADERS, status });
}

export function createOAuthErrorResponse(
	error: TOAuthProtocolError,
	status: number,
	description?: string
) {
	const response = createOAuthJsonResponse(
		{
			error,
			...(description === undefined
				? {}
				: { error_description: description }),
		},
		status
	);
	if (error === 'invalid_client') {
		response.headers.set('WWW-Authenticate', 'Basic realm="oauth"');
	} else if (error === 'invalid_token') {
		response.headers.set('WWW-Authenticate', 'Bearer');
	}

	return response;
}

export async function readOAuthForm(
	request: NextRequest
): Promise<IOAuthFormResult | null> {
	const contentType = request.headers.get('content-type') ?? '';
	if (
		!contentType
			.toLowerCase()
			.startsWith('application/x-www-form-urlencoded')
	) {
		return null;
	}

	const body = await request.text();
	if (Buffer.byteLength(body, 'utf8') > MAX_ACCOUNT_JSON_BODY_BYTES) {
		return null;
	}

	return { form: new URLSearchParams(body), status: 'ok' };
}

function decodeBasicCredential(value: string) {
	try {
		return decodeURIComponent(value.replaceAll('+', ' '));
	} catch {
		return null;
	}
}

export function parseOAuthClientBasicAuthentication(request: NextRequest) {
	const authorization = request.headers.get('authorization') ?? '';
	if (!authorization.toLowerCase().startsWith('basic ')) {
		return null;
	}

	let decoded: string;
	try {
		decoded = Buffer.from(
			authorization.slice('Basic '.length).trim(),
			'base64'
		).toString('utf8');
	} catch {
		return null;
	}
	const separatorIndex = decoded.indexOf(':');
	if (separatorIndex <= 0) {
		return null;
	}

	const clientId = decodeBasicCredential(decoded.slice(0, separatorIndex));
	const clientSecret = decodeBasicCredential(
		decoded.slice(separatorIndex + 1)
	);

	return clientId === null || clientSecret === null
		? null
		: { clientId, clientSecret };
}
