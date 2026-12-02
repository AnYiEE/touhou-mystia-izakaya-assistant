import { type Metadata } from 'next';

import PasswordResetPageClient from '@/features/account/passwordReset/client/PasswordResetPageClient';
import { passwordResetMessages } from '@/features/account/passwordReset/client/messages';
import { checkPasswordResetMailAvailable } from '@/features/account/passwordReset/server/availability';
import { getAccountFeatureStatus } from '@/features/account/server/featureStatus';
import { readRequestLocale } from '@/features/preferences/server/requestLocale';

import { translate } from '@/shared/i18n/messages';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
	const locale = await readRequestLocale();
	return {
		referrer: 'origin',
		robots: { follow: false, index: false },
		title: translate(
			passwordResetMessages,
			locale,
			'passwordReset.request.title'
		),
	};
}

export default async function PasswordResetPage() {
	const accountRuntime = await getAccountFeatureStatus();
	const isAvailable =
		accountRuntime.enabled && (await checkPasswordResetMailAvailable());
	return <PasswordResetPageClient isAvailable={isAvailable} />;
}
