'use client';

import Heading from '@/design/ui/components/heading';
import Link from '@/design/ui/components/link';

import { aboutMessages } from '@/features/about/client/messages';
import { trackEvent } from '@/features/analytics/client/trackEvent';
import { appShellMessages } from '@/features/appShell/client/messages';
import { SITE_LINKS } from '@/features/appShell/links';
import { derivativeProjectsMessages } from '@/features/derivativeProjects/client/messages';
import { DERIVATIVE_PROJECTS_PAGE_PATH } from '@/features/derivativeProjects/links';

import { useI18n } from '@/shared/i18n/useI18n';
import { siteMessages } from '@/shared/site/messages';

const links = SITE_LINKS;

export default function LegalStatement() {
	const { t } = useI18n(aboutMessages);
	const { t: tAppShell } = useI18n(appShellMessages);
	const { t: tDerivativeProjects } = useI18n(derivativeProjectsMessages);
	const { t: tSite } = useI18n(siteMessages);

	const shortName = tSite('site.shortName');

	return (
		<section>
			<Heading isFirst>{t('about.legal.title')}</Heading>
			<div className="text-cjk-flow space-y-4">
				<Heading as="h2" isFirst>
					{t('about.legal.general.title')}
				</Heading>
				<p className="indent-8">
					{t('about.legal.general.p1', { shortName })}
				</p>
				<p className="indent-8">
					{t('about.legal.general.p2', { shortName })}
				</p>

				<Heading as="h2">{t('about.legal.account.title')}</Heading>
				<Heading as="h3" isFirst>
					{t('about.legal.account.register.title')}
				</Heading>
				<p className="indent-8">
					{t('about.legal.account.register.p1', { shortName })}
				</p>
				<p className="indent-8">
					{t('about.legal.account.register.p2')}
				</p>

				<Heading as="h3">
					{t('about.legal.account.security.title')}
				</Heading>
				<p className="indent-8">
					{t('about.legal.account.security.p1.prefix')}
					<Link
						isExternal
						showAnchorIcon
						href={links.github.href}
						title={tAppShell('appShell.links.github')}
						onPress={() => {
							trackEvent(
								trackEvent.category.click,
								'global.link.open',
								'legal:github'
							);
						}}
						className="rounded-small indent-0"
					>
						{t('about.legal.securityLink')}
					</Link>
					{t('about.legal.account.security.p1.suffix')}
				</p>

				<Heading as="h3">
					{t('about.legal.account.oauth.title')}
				</Heading>
				<p className="indent-8">
					{t('about.legal.account.oauth.p1', { shortName })}
				</p>

				<Heading as="h3">
					{t('about.legal.account.deletion.title')}
				</Heading>
				<p className="indent-8">
					{t('about.legal.account.deletion.p1')}
				</p>
				<p className="indent-8">
					{t('about.legal.account.deletion.p2')}
				</p>

				<Heading as="h3">
					{t('about.legal.account.cookie.title')}
				</Heading>
				<p className="indent-8">
					{t('about.legal.account.cookie.p1', { shortName })}
				</p>

				<Heading as="h3">
					{t('about.legal.account.minor.title')}
				</Heading>
				<p className="indent-8">
					{t('about.legal.account.minor.p1', { shortName })}
				</p>

				<Heading as="h2">{t('about.legal.network.title')}</Heading>
				<p className="indent-8">{t('about.legal.network.p1')}</p>

				<Heading as="h2">{t('about.legal.liability.title')}</Heading>
				<p className="indent-8">
					{t('about.legal.liability.p1', { shortName })}
				</p>
				<p className="indent-8">
					{t('about.legal.liability.p2', { shortName })}
				</p>
				<p className="indent-8">{t('about.legal.liability.p3')}</p>

				<Heading as="h2">{t('about.legal.license.title')}</Heading>
				<p className="indent-8">
					{t('about.legal.license.p1', { shortName })}
				</p>
				<p className="indent-8">
					{t('about.legal.license.p2', { shortName })}
					<Link
						isExternal
						showAnchorIcon
						href={links.steam.href}
						title={tAppShell('appShell.links.steam')}
						onPress={() => {
							trackEvent(
								trackEvent.category.click,
								'global.link.open',
								'legal:steam'
							);
						}}
						className="rounded-small indent-0"
					>
						{t('about.legal.license.p4.link')}
					</Link>
					{t('about.legal.license.p2.suffix', { shortName })}
				</p>
				<p className="indent-8">
					{t('about.legal.license.p3', { shortName })}
				</p>
				<p className="indent-8">
					{t('about.legal.license.p5.prefix', {
						license: links.gnuLicense.label,
						shortName,
					})}
					<Link
						isExternal
						showAnchorIcon
						href={links.gnuLicense.href}
						title={links.gnuLicense.label}
						onPress={() => {
							trackEvent(
								trackEvent.category.click,
								'global.link.open',
								'legal:license'
							);
						}}
						className="rounded-small indent-0"
					>
						{t('about.legal.license.p5.licenseLink')}
					</Link>
					{t('about.legal.license.p5.middle')}
					<Link
						isExternal
						showAnchorIcon
						href={links.github.href}
						title={tAppShell('appShell.links.github')}
						onPress={() => {
							trackEvent(
								trackEvent.category.click,
								'global.link.open',
								'legal:source:github'
							);
						}}
						className="rounded-small indent-0"
					>
						{t('about.legal.securityLink')}
					</Link>
					{t('about.legal.license.p5.suffix')}
				</p>
				<p className="indent-8">
					{t('about.legal.license.derivative.prefix')}
					<Link
						showAnchorIcon
						href={DERIVATIVE_PROJECTS_PAGE_PATH}
						target="_blank"
						title={tDerivativeProjects('derivativeProjects.title')}
						onPress={() => {
							trackEvent(
								trackEvent.category.click,
								'global.link.open',
								'legal:derivativeProjects'
							);
						}}
						className="rounded-small indent-0"
					>
						{tDerivativeProjects('derivativeProjects.title')}
					</Link>
					{t('about.legal.license.derivative.suffix')}
				</p>
			</div>
		</section>
	);
}
