'use client';

import AccountSupportLink from '@/features/account/client/components/AccountSupportLink';
import { passwordResetMessages } from '@/features/account/passwordReset/client/messages';

import { useI18n } from '@/shared/i18n/useI18n';

export default function PasswordResetSupport() {
	const { t } = useI18n(passwordResetMessages);

	return (
		<p className="text-small leading-6 text-foreground-500">
			{t('passwordReset.support.prefix')}
			<AccountSupportLink
				className="text-small leading-6"
				eventContext="password-reset"
			/>
		</p>
	);
}
