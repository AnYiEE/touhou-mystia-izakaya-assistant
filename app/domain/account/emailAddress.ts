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

export function isValidEmailAddress(value: string) {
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

export const GMAIL_EMAIL_DOMAIN = 'gmail.com';
export const GMAIL_EMAIL_DOMAINS: ReadonlyArray<string> = [
	GMAIL_EMAIL_DOMAIN,
	'googlemail.com',
];
// Microsoft consumer mailbox domains from Thunderbird ISPDB and Microsoft Support.
export const MICROSOFT_EMAIL_DOMAINS: ReadonlyArray<string> = [
	'hotmail.be',
	'hotmail.ca',
	'hotmail.cl',
	'hotmail.co.id',
	'hotmail.co.il',
	'hotmail.co.in',
	'hotmail.co.jp',
	'hotmail.co.kr',
	'hotmail.co.th',
	'hotmail.co.uk',
	'hotmail.co.za',
	'hotmail.com',
	'hotmail.com.ar',
	'hotmail.com.au',
	'hotmail.com.br',
	'hotmail.com.hk',
	'hotmail.com.tr',
	'hotmail.com.tw',
	'hotmail.com.vn',
	'hotmail.cz',
	'hotmail.de',
	'hotmail.dk',
	'hotmail.es',
	'hotmail.fi',
	'hotmail.fr',
	'hotmail.gr',
	'hotmail.hu',
	'hotmail.it',
	'hotmail.lt',
	'hotmail.lv',
	'hotmail.my',
	'hotmail.nl',
	'hotmail.no',
	'hotmail.ph',
	'hotmail.rs',
	'hotmail.se',
	'hotmail.sg',
	'hotmail.sk',
	'live.at',
	'live.be',
	'live.ca',
	'live.cl',
	'live.cn',
	'live.co.jp',
	'live.co.kr',
	'live.co.uk',
	'live.co.za',
	'live.com',
	'live.com.ar',
	'live.com.au',
	'live.com.mx',
	'live.com.my',
	'live.com.ph',
	'live.com.pt',
	'live.com.sg',
	'live.de',
	'live.dk',
	'live.fi',
	'live.fr',
	'live.hk',
	'live.ie',
	'live.in',
	'live.it',
	'live.jp',
	'live.nl',
	'live.no',
	'live.ru',
	'live.se',
	'livemail.tw',
	'msn.com',
	'outlook.at',
	'outlook.be',
	'outlook.cl',
	'outlook.co.id',
	'outlook.co.il',
	'outlook.co.nz',
	'outlook.co.th',
	'outlook.co.uk',
	'outlook.com',
	'outlook.com.ar',
	'outlook.com.au',
	'outlook.com.br',
	'outlook.com.gr',
	'outlook.com.pe',
	'outlook.com.tr',
	'outlook.com.vn',
	'outlook.cz',
	'outlook.de',
	'outlook.dk',
	'outlook.es',
	'outlook.fr',
	'outlook.hu',
	'outlook.ie',
	'outlook.in',
	'outlook.it',
	'outlook.jp',
	'outlook.kr',
	'outlook.lv',
	'outlook.my',
	'outlook.ph',
	'outlook.pt',
	'outlook.sa',
	'outlook.sg',
	'outlook.sk',
	'windowslive.com',
];

export function getEmailDomainIdentity(domain: string) {
	return GMAIL_EMAIL_DOMAINS.includes(domain) ? GMAIL_EMAIL_DOMAIN : domain;
}

export function getEquivalentEmailDomains(
	domain: string
): ReadonlyArray<string> {
	return GMAIL_EMAIL_DOMAINS.includes(domain)
		? GMAIL_EMAIL_DOMAINS
		: [domain];
}

export function normalizeEmail(
	value: string | null | undefined
): INormalizedEmail | null {
	const trimmedValue = value?.trim() ?? '';
	if (!isValidEmailAddress(trimmedValue)) {
		return null;
	}

	const atIndex = trimmedValue.lastIndexOf('@');
	const localPart = trimmedValue.slice(0, atIndex);
	const domain = trimmedValue.slice(atIndex + 1).toLowerCase();
	const isGmail = GMAIL_EMAIL_DOMAINS.includes(domain);
	const usesPlusTags = isGmail || MICROSOFT_EMAIL_DOMAINS.includes(domain);
	const [baseLocalPart = ''] = usesPlusTags
		? localPart.split('+', 1)
		: [localPart];
	const deliveryLocalPart = isGmail
		? baseLocalPart.replaceAll('.', '')
		: baseLocalPart;
	const deliveryDomain = isGmail ? GMAIL_EMAIL_DOMAIN : domain;
	const deliveryAddress = `${deliveryLocalPart}@${deliveryDomain}`;

	if (!isValidEmailAddress(deliveryAddress)) {
		return null;
	}

	const normalized = deliveryAddress.toLowerCase();
	return {
		domain: deliveryDomain,
		normalized,
		value: usesPlusTags ? normalized : deliveryAddress,
	};
}

export function getEmailIdentity(value: string | null | undefined) {
	return (
		normalizeEmail(value)?.normalized ?? value?.trim().toLowerCase() ?? null
	);
}
