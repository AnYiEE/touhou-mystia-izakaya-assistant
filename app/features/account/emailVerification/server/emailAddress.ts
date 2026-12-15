import { randomBytes } from 'node:crypto';

import { createAccountHmac } from '@/features/account/server/auth/crypto';

import { hasAsciiControlCharacter } from '@/shared/utilities/strings/check';

const EMAIL_MAX_LENGTH = 254;
const EMAIL_LOCAL_MAX_LENGTH = 64;
const EMAIL_DOMAIN_MAX_LENGTH = 253;
const EMAIL_LOCAL_REGEXP = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/u;
const EMAIL_DOMAIN_LABEL_REGEXP =
	/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/u;

export interface INormalizedEmail {
	domain: string;
	normalized: string;
	value: string;
}

export function isValidEmailDomain(domain: string) {
	if (domain.length === 0 || domain.length > EMAIL_DOMAIN_MAX_LENGTH) {
		return false;
	}
	const labels = domain.split('.');
	return (
		labels.length >= 2 &&
		labels.every(
			(label) => label.length > 0 && EMAIL_DOMAIN_LABEL_REGEXP.test(label)
		)
	);
}

function checkEmailAddressParts(value: string) {
	if (
		value.length === 0 ||
		value.length > EMAIL_MAX_LENGTH ||
		hasAsciiControlCharacter(value)
	) {
		return false;
	}

	const atIndex = value.lastIndexOf('@');
	if (atIndex <= 0 || atIndex !== value.indexOf('@')) {
		return false;
	}

	const localPart = value.slice(0, atIndex);
	const domain = value.slice(atIndex + 1);
	if (
		localPart.length === 0 ||
		localPart.length > EMAIL_LOCAL_MAX_LENGTH ||
		!EMAIL_LOCAL_REGEXP.test(localPart) ||
		localPart.startsWith('.') ||
		localPart.endsWith('.') ||
		localPart.includes('..')
	) {
		return false;
	}

	return isValidEmailDomain(domain);
}

export function normalizeEmail(value: string): INormalizedEmail | null {
	const trimmedValue = value.trim();
	if (!checkEmailAddressParts(trimmedValue)) {
		return null;
	}

	const atIndex = trimmedValue.lastIndexOf('@');
	const localPart = trimmedValue.slice(0, atIndex);
	const domain = trimmedValue.slice(atIndex + 1).toLowerCase();

	return {
		domain,
		normalized: `${localPart}@${domain}`.toLowerCase(),
		value: `${localPart}@${domain}`,
	};
}

export function createEmailVerificationToken() {
	return randomBytes(32).toString('base64url');
}

export function hashEmailVerificationToken(token: string) {
	return createAccountHmac('email-verification-token:v1', token);
}
