import { type NextRequest, type NextResponse } from 'next/server';

import { ACCOUNT_COOKIE_NAME_MAP } from '@/features/account/constants';
import { EMAIL_VERIFICATION_REAUTH_COOKIE_MAX_AGE_MS } from '@/features/account/emailVerification/contracts';
import { getAccountCookieSecureFlag } from '@/features/account/server/auth/cookiePolicy';
import {
	checkFixedLengthEqual,
	createAccountHmac,
} from '@/features/account/server/auth/crypto';
import { createAccountCookieDomainOptions } from '@/features/account/server/auth/session';

interface IEmailVerificationReauthPayload {
	expiresAt: number;
	sessionId: string;
	userId: string;
	version: 1;
}

function serializePayload(payload: IEmailVerificationReauthPayload) {
	return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

function signPayload(serializedPayload: string) {
	return createAccountHmac('email-verification-reauth:v1', serializedPayload);
}

export function createEmailVerificationReauthToken({
	now,
	sessionId,
	userId,
}: {
	now: number;
	sessionId: string;
	userId: string;
}) {
	const payload = {
		expiresAt: now + EMAIL_VERIFICATION_REAUTH_COOKIE_MAX_AGE_MS,
		sessionId,
		userId,
		version: 1,
	} satisfies IEmailVerificationReauthPayload;
	const serializedPayload = serializePayload(payload);

	return `${serializedPayload}.${signPayload(serializedPayload)}`;
}

function parseEmailVerificationReauthToken(
	token: string
): IEmailVerificationReauthPayload | null {
	const [serializedPayload, signature, ...rest] = token.split('.');
	if (
		serializedPayload === undefined ||
		signature === undefined ||
		rest.length > 0 ||
		!checkFixedLengthEqual(signature, signPayload(serializedPayload))
	) {
		return null;
	}

	try {
		const value = JSON.parse(
			Buffer.from(serializedPayload, 'base64url').toString('utf8')
		);
		if (typeof value !== 'object' || value === null) {
			return null;
		}
		const payload = value as Record<string, unknown>;
		return payload['version'] === 1 &&
			typeof payload['expiresAt'] === 'number' &&
			Number.isSafeInteger(payload['expiresAt']) &&
			typeof payload['sessionId'] === 'string' &&
			typeof payload['userId'] === 'string'
			? {
					expiresAt: payload['expiresAt'],
					sessionId: payload['sessionId'],
					userId: payload['userId'],
					version: 1,
				}
			: null;
	} catch {
		return null;
	}
}

export function verifyEmailVerificationReauthCookie({
	now,
	request,
	sessionId,
	userId,
}: {
	now: number;
	request: NextRequest;
	sessionId: string;
	userId: string;
}) {
	const token = request.cookies.get(
		ACCOUNT_COOKIE_NAME_MAP.emailVerificationReauth
	)?.value;
	if (token === undefined) {
		return false;
	}
	const payload = parseEmailVerificationReauthToken(token);

	return (
		payload !== null &&
		payload.expiresAt > now &&
		payload.sessionId === sessionId &&
		payload.userId === userId
	);
}

export function setEmailVerificationReauthCookie({
	now,
	request,
	response,
	sessionId,
	userId,
}: {
	now: number;
	request: NextRequest;
	response: NextResponse;
	sessionId: string;
	userId: string;
}) {
	response.cookies.set(
		ACCOUNT_COOKIE_NAME_MAP.emailVerificationReauth,
		createEmailVerificationReauthToken({ now, sessionId, userId }),
		{
			...createAccountCookieDomainOptions(),
			httpOnly: true,
			maxAge: Math.floor(
				EMAIL_VERIFICATION_REAUTH_COOKIE_MAX_AGE_MS / 1000
			),
			path: '/',
			sameSite: 'lax',
			secure: getAccountCookieSecureFlag(request),
		}
	);
}
