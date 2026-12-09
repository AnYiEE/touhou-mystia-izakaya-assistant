'use client';

import { accountMessages } from '@/features/account/client/messages';

import { useI18n } from '@/shared/i18n/useI18n';

import OAuthAuthorizePanel, {
	OAuthAuthorizeNotice,
	authorizePanelIcons,
} from './AuthorizePanel';

export default function OfflineOAuthAuthorizePageContent() {
	const { t } = useI18n(accountMessages);

	return (
		<div className="min-h-main-content text-foreground">
			<OAuthAuthorizePanel
				icon={authorizePanelIcons.error}
				subtitle={t('account.oauth.offlineSubtitle')}
				tone="warning"
			>
				<OAuthAuthorizeNotice
					icon={authorizePanelIcons.error}
					tone="warning"
				>
					{t('account.oauth.offlineNotice')}
				</OAuthAuthorizeNotice>
			</OAuthAuthorizePanel>
		</div>
	);
}
