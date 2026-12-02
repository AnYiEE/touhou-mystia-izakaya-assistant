'use client';

import Link from '@/design/ui/components/link';

import { passwordResetMessages } from '@/features/account/passwordReset/client/messages';
import { SITE_LINKS } from '@/features/appShell/links';

import { useI18n } from '@/shared/i18n/useI18n';
import { isChinaSurfaceLocale } from '@/shared/site/chinaSurfaces';

export default function PasswordResetSupport() {
	const { locale, t } = useI18n(passwordResetMessages);
	const supportHref = isChinaSurfaceLocale(locale)
		? SITE_LINKS.qqGroup1.href
		: SITE_LINKS.githubIssues.href;

	return (
		<p className="text-small leading-6 text-foreground-500">
			{t('passwordReset.support.prefix')}
			<Link
				isExternal
				showAnchorIcon
				animationUnderline={false}
				href={supportHref}
				title={t('passwordReset.support.link')}
				className="inline-link-underline text-small leading-6 [&>svg]:mx-0 [&>svg]:ml-0.5 [&>svg]:inline-block"
			>
				{t('passwordReset.support.link')}
			</Link>
		</p>
	);
}
