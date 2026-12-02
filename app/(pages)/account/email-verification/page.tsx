import { type Metadata } from 'next';
import { unstable_rethrow } from 'next/navigation';

import type { TEmailVerificationLinkState } from '@/features/account/contracts';
import EmailVerificationPageClient from '@/features/account/emailVerification/client/EmailVerificationPageClient';
import { emailVerificationMessages } from '@/features/account/emailVerification/client/messages';
import { getAccountFeatureStatus } from '@/features/account/server/featureStatus';
import { readRequestLocale } from '@/features/preferences/server/requestLocale';

import { getLogSafeErrorCode } from '@/infrastructure/logging/errorCode';

import { translate } from '@/shared/i18n/messages';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface IProps {
	searchParams: Promise<{ token?: string | string[] }>;
}

export async function generateMetadata(): Promise<Metadata> {
	const locale = await readRequestLocale();

	return {
		referrer: 'same-origin',
		robots: { follow: false, index: false },
		title: translate(
			emailVerificationMessages,
			locale,
			'emailVerification.confirm.title'
		),
	};
}

export default async function EmailVerificationPage({ searchParams }: IProps) {
	const accountRuntime = await getAccountFeatureStatus();
	if (!accountRuntime.enabled) {
		return (
			<EmailVerificationPageClient
				initialState={{ kind: 'feature-unavailable' }}
				token=""
			/>
		);
	}

	const resolvedSearchParams = await searchParams;
	const tokenParameter = resolvedSearchParams.token;
	const token = typeof tokenParameter === 'string' ? tokenParameter : '';
	let state: TEmailVerificationLinkState = { kind: 'invalid' };
	if (token !== '') {
		try {
			const serviceModule =
				await import('@/features/account/emailVerification/server/service');
			state = await serviceModule.inspectEmailVerificationToken(token);
		} catch (error) {
			unstable_rethrow(error);
			console.warn('Failed to inspect email verification token.', {
				errorCode: getLogSafeErrorCode(error),
			});
			state = { kind: 'temporary' };
		}
	}

	return <EmailVerificationPageClient initialState={state} token={token} />;
}
