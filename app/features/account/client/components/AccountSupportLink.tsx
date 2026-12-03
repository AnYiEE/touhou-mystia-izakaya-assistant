'use client';

import { cn } from '@heroui/theme';
import { memo } from 'react';

import Link from '@/design/ui/components/link';

import { accountMessages } from '@/features/account/client/messages';
import { SITE_LINKS } from '@/features/appShell/links';

import { useI18n } from '@/shared/i18n/useI18n';
import { isChinaSurfaceLocale } from '@/shared/site/chinaSurfaces';

interface IProps {
	className?: string;
}

export default memo<IProps>(function AccountSupportLink({ className }) {
	const { locale, t } = useI18n(accountMessages);
	const href = isChinaSurfaceLocale(locale)
		? SITE_LINKS.qqGroup1.href
		: SITE_LINKS.githubIssues.href;
	const label = t('account.manager.loginSupportLink');

	return (
		<Link
			isExternal
			showAnchorIcon
			animationUnderline={false}
			href={href}
			title={label}
			className={cn('inline-link-underline', className)}
		>
			{label}
		</Link>
	);
});
