import { UAParser } from 'ua-parser-js';

import { accountMessages } from '@/features/account/client/messages';

import { type TLocale } from '@/shared/i18n/locale';
import { translate } from '@/shared/i18n/messages';

export function createAccountSessionIpSummary(value: string) {
	if (value === 'direct') {
		return { kind: 'direct' as const };
	}
	if (/^\d{1,3}(?:\.\d{1,3}){3}$/u.test(value)) {
		const parts = value.split('.');

		return {
			kind: 'masked' as const,
			value: `${parts.slice(0, 2).join('.')}.*.*`,
		};
	}
	if (value.includes(':')) {
		return {
			kind: 'masked' as const,
			value: `${value.split(':').slice(0, 3).join(':')}:*`,
		};
	}

	return value === ''
		? ({ kind: 'unknown' } as const)
		: ({ kind: 'recorded' } as const);
}

function readUserAgentSummary(value: string) {
	const userAgent = value.trim();
	if (userAgent === '') {
		return { browser: null, isDeviceUnknown: true, platform: null };
	}

	const {
		browser: { name: browserName },
		os: { name: osName },
	} = UAParser(userAgent);
	const normalizedBrowserName = browserName?.trim() ?? '';
	const normalizedOsName = osName?.trim() ?? '';
	return {
		browser: normalizedBrowserName === '' ? null : normalizedBrowserName,
		isDeviceUnknown: false,
		platform: normalizedOsName === '' ? null : normalizedOsName,
	};
}

export function createIpSummary(value: string, locale: TLocale) {
	const summary = createAccountSessionIpSummary(value);
	switch (summary.kind) {
		case 'direct':
			return translate(
				accountMessages,
				locale,
				'account.sessions.summary.direct'
			);
		case 'masked':
			return summary.value;
		case 'recorded':
			return translate(
				accountMessages,
				locale,
				'account.sessions.summary.recorded'
			);
		case 'unknown':
			return translate(
				accountMessages,
				locale,
				'account.sessions.summary.unknownSource'
			);
	}
}

export function createAccountSessionUserAgentSummary(value: string) {
	return readUserAgentSummary(value);
}

export function createUserAgentSummary(value: string, locale: TLocale) {
	const summary = readUserAgentSummary(value);
	const browser =
		summary.browser ??
		translate(
			accountMessages,
			locale,
			summary.isDeviceUnknown
				? 'account.sessions.summary.unknownDevice'
				: 'account.sessions.summary.browser'
		);

	return summary.platform === null
		? browser
		: `${browser} ⦁ ${summary.platform}`;
}
