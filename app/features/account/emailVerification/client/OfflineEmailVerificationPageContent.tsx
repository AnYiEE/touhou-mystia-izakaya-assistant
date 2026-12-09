'use client';

import Button from '@/design/ui/components/button';
import Link from '@/design/ui/components/link';

import { emailVerificationMessages } from '@/features/account/emailVerification/client/messages';
import { OAuthAuthorizePanel } from '@/features/account/oauth/authorize/client';
import { trackEvent } from '@/features/analytics/client/trackEvent';

import { useI18n } from '@/shared/i18n/useI18n';

export default function OfflineEmailVerificationPageContent() {
	const { t } = useI18n(emailVerificationMessages);

	return (
		<div className="min-h-main-content text-foreground">
			<OAuthAuthorizePanel
				subtitle={t('emailVerification.offline.body')}
				tone="warning"
				title={t('emailVerification.offline.title')}
			>
				<div className="flex flex-col-reverse gap-2 border-t border-default-200/80 pt-4 sm:flex-row sm:justify-end">
					<Button
						animationUnderline={false}
						as={Link}
						className="sm:min-w-32"
						color="primary"
						href="/"
						role="link"
						variant="flat"
						onPress={() => {
							trackEvent(
								trackEvent.category.click,
								'account.emailVerification.returnHome',
								'offline'
							);
						}}
					>
						{t('emailVerification.offline.back')}
					</Button>
				</div>
			</OAuthAuthorizePanel>
		</div>
	);
}
