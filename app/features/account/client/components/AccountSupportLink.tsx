'use client';

import { cn } from '@heroui/theme';
import { memo, useCallback } from 'react';

import Link from '@/design/ui/components/link';

import { accountMessages } from '@/features/account/client/messages';
import { trackEvent } from '@/features/analytics/client/trackEvent';
import { SITE_LINKS } from '@/features/appShell/links';

import { useI18n } from '@/shared/i18n/useI18n';
import { isChinaSurfaceLocale } from '@/shared/site/chinaSurfaces';

interface IProps {
	className?: string;
	eventContext?: string;
}

export default memo<IProps>(function AccountSupportLink({
	className,
	eventContext = 'account',
}) {
	const { locale, t } = useI18n(accountMessages);
	const href = isChinaSurfaceLocale(locale)
		? SITE_LINKS.qqGroup1.href
		: SITE_LINKS.githubIssues.href;
	const label = t('account.manager.loginSupportLink');

	const handlePress = useCallback(() => {
		trackEvent(
			trackEvent.category.click,
			'account.support.open',
			eventContext
		);
	}, [eventContext]);

	return (
		<Link
			isExternal
			showAnchorIcon
			animationUnderline={false}
			href={href}
			title={label}
			className={cn('inline-link-underline', className)}
			onPress={handlePress}
		>
			{label}
		</Link>
	);
});
