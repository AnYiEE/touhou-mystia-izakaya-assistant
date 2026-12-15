'use client';

import { cn } from '@heroui/theme';

import { appShellMessages } from '@/features/appShell/client/messages';
import InstallEntry from '@/features/pwa/client/components/InstallEntry';

import { isChineseLocale } from '@/shared/i18n/locale';
import { useI18n } from '@/shared/i18n/useI18n';
import { siteMessages } from '@/shared/site/messages';

import HomeCommunityLinks from './HomeCommunityLinks';

export default function LegacyHome() {
	const { locale, t } = useI18n(appShellMessages);
	const { t: tSite } = useI18n(siteMessages);

	const isChinese = isChineseLocale(locale);

	const welcomePrefix = t('appShell.home.welcomePrefix');
	const welcomeSuffix = t('appShell.home.welcomeSuffix');
	const isMultilineWelcome =
		welcomePrefix.includes('\n') || welcomeSuffix.includes('\n');

	return (
		<div className="row-start-1 grid min-h-main-content grid-cols-1 md:hidden">
			<div className="flex items-center justify-center">
				<div className="flex flex-col gap-6">
					<div
						className={cn('-mt-4 mb-8', {
							'whitespace-nowrap': isChinese,
						})}
					>
						<p
							className={cn('tracking-wider md:text-5xl', {
								'!leading-tight': isMultilineWelcome,
								'text-4xl': isChinese,
								'whitespace-pre-line text-3xl sm:text-4xl':
									!isChinese,
							})}
						>
							{welcomePrefix}
							<strong>{tSite('site.shortName')}</strong>
							{welcomeSuffix}
						</p>
						<p className="hidden text-large md:inline-block">
							{t('appShell.home.hintTop')}
						</p>
						<p
							className={cn('md:hidden', {
								'inline-flex items-center': isChinese,
							})}
						>
							{t('appShell.home.hintMenuPrefix')}
							<span
								aria-label={t('appShell.home.menuIconLabel')}
								role="img"
								className={cn(
									'mx-0.5 h-4 rounded bg-content2',
									{
										block: isChinese,
										'inline-block align-middle': !isChinese,
									}
								)}
							>
								<span className="flex h-full flex-col justify-center p-1 before:h-px before:w-4 before:-translate-y-1 before:bg-current after:h-px after:w-4 after:translate-y-1 after:bg-current" />
							</span>
							{t('appShell.home.hintMenuSuffix')}
						</p>
						<p
							className={cn('text-small text-foreground-500', {
								hidden: isChinese,
							})}
						>
							{tSite('site.tagline')}
						</p>
						{isChinese && <InstallEntry />}
					</div>
					<div className="mt-2 flex flex-wrap items-center gap-4">
						<HomeCommunityLinks />
					</div>
				</div>
			</div>
		</div>
	);
}
