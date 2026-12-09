'use client';

import { faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';

import Button from '@/design/ui/components/button';
import Link from '@/design/ui/components/link';

import { OAuthAuthorizePanel } from '@/features/account/oauth/authorize/client';
import { passwordResetMessages } from '@/features/account/passwordReset/client/messages';
import { trackEvent } from '@/features/analytics/client/trackEvent';

import { useI18n } from '@/shared/i18n/useI18n';

export default function PasswordResetUnavailablePageContent({
	isOffline = false,
}: {
	isOffline?: boolean;
}) {
	const { t } = useI18n(passwordResetMessages);

	return (
		<div className="min-h-main-content text-foreground">
			<OAuthAuthorizePanel
				icon={faTriangleExclamation}
				subtitle={
					isOffline
						? t('passwordReset.unavailable.offlineBody')
						: t('passwordReset.unavailable.onlineBody')
				}
				tone="warning"
				title={t('passwordReset.unavailable.title')}
			>
				<div className="flex flex-col-reverse gap-2 border-t border-default-200/80 pt-4 sm:flex-row sm:justify-end">
					<Button
						animationUnderline={false}
						as={Link}
						className="sm:w-auto sm:min-w-32"
						color="primary"
						fullWidth
						href="/"
						role="link"
						variant="flat"
						onPress={() => {
							trackEvent(
								trackEvent.category.click,
								'account.passwordReset.returnHome',
								isOffline ? 'offline' : 'unavailable'
							);
						}}
					>
						{t('passwordReset.unavailable.back')}
					</Button>
				</div>
			</OAuthAuthorizePanel>
		</div>
	);
}
