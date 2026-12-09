'use client';

import Heading from '@/design/ui/components/heading';
import Link from '@/design/ui/components/link';

import { aboutMessages } from '@/features/about/client/messages';
import { trackEvent } from '@/features/analytics/client/trackEvent';
import { appShellMessages } from '@/features/appShell/client/messages';
import { SITE_LINKS } from '@/features/appShell/links';
import SupportActionButton from '@/features/donations/client/components/SupportActionButton';

import { PUBLIC_RUNTIME_CONFIG } from '@/infrastructure/environment/publicRuntimeConfig';

import { useI18n } from '@/shared/i18n/useI18n';
import { siteMessages } from '@/shared/site/messages';
import { SITE_METADATA } from '@/shared/site/metadata';

const links = SITE_LINKS;
const { baseOrigin } = PUBLIC_RUNTIME_CONFIG;
const { enName } = SITE_METADATA;

export default function Introduction() {
	const { locale, t } = useI18n(aboutMessages);
	const { t: tAppShell } = useI18n(appShellMessages);
	const { t: tSite } = useI18n(siteMessages);
	const siteShortName = tSite('site.shortName');
	const params = {
		name: tSite('site.name'),
		shortName: siteShortName,
		// The English template already uses the English name as the site name,
		// so it intentionally omits the redundant parenthesis.
		...(locale === 'en' ? {} : { enName }),
	};

	return (
		<section>
			<Heading isFirst>{t('about.introduction.title')}</Heading>
			<div className="text-cjk-flow space-y-2 indent-8">
				<p>
					{t('about.introduction.p1.prefix', params)}
					<Link
						isExternal
						showAnchorIcon
						href={links.github.href}
						title={tAppShell('appShell.links.github')}
						onPress={() => {
							trackEvent(
								trackEvent.category.click,
								'global.link.open',
								'about:github'
							);
						}}
						className="rounded-small indent-0"
					>
						{t('about.introduction.githubLink')}
					</Link>
					{t('about.introduction.p1.suffix')}
				</p>
				<p>
					{t('about.introduction.p2', {
						shortName: siteShortName,
						url: baseOrigin,
					})}
				</p>
				<p>
					{t('about.introduction.p3', { shortName: siteShortName })}
				</p>
				<p>
					{t('about.introduction.p4', { shortName: siteShortName })}
				</p>
				<p>
					{t('about.introduction.p5', { shortName: siteShortName })}
				</p>
				<p>
					{t('about.introduction.p6.prefix', {
						shortName: siteShortName,
					})}
					<SupportActionButton eventLabel="about:donate">
						{t('about.introduction.donateLink')}
					</SupportActionButton>
					{t('about.introduction.p6.suffix', {
						shortName: siteShortName,
					})}
				</p>
			</div>
		</section>
	);
}
