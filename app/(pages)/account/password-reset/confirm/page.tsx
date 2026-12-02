import { type Metadata } from 'next';
import { unstable_rethrow } from 'next/navigation';

import PasswordResetConfirmPageClient from '@/features/account/passwordReset/client/PasswordResetConfirmPageClient';
import PasswordResetUnavailablePageContent from '@/features/account/passwordReset/client/PasswordResetUnavailablePageContent';
import { passwordResetMessages } from '@/features/account/passwordReset/client/messages';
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
		referrer: 'origin',
		robots: { follow: false, index: false },
		title: translate(
			passwordResetMessages,
			locale,
			'passwordReset.confirm.title'
		),
	};
}

export default async function PasswordResetConfirmPage({
	searchParams,
}: IProps) {
	const accountRuntime = await getAccountFeatureStatus();
	if (!accountRuntime.enabled) {
		return <PasswordResetUnavailablePageContent />;
	}

	const resolvedSearchParams = await searchParams;
	const tokenParameter = resolvedSearchParams.token;
	const token = typeof tokenParameter === 'string' ? tokenParameter : '';
	let state;
	try {
		const serviceModule =
			await import('@/features/account/passwordReset/server/service');
		state = await serviceModule.inspectPasswordResetToken(token);
	} catch (error) {
		unstable_rethrow(error);
		console.warn('Failed to inspect password reset token.', {
			errorCode: getLogSafeErrorCode(error),
		});
		state = { kind: 'temporary' as const };
	}

	return (
		<PasswordResetConfirmPageClient
			initialState={state}
			isAvailable
			token={token}
		/>
	);
}
