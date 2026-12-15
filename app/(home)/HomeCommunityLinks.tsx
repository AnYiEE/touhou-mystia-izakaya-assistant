'use client';

import { faGithub, faQq } from '@fortawesome/free-brands-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useMemo, useState } from 'react';

import Button from '@/design/ui/components/button';
import Link from '@/design/ui/components/link';
import Popover, {
	PopoverContent,
	PopoverTrigger,
} from '@/design/ui/components/popover';
import QRCode from '@/design/ui/components/qrCode';
import Tooltip from '@/design/ui/components/tooltip';

import { trackEvent } from '@/features/analytics/client/trackEvent';
import { appShellMessages } from '@/features/appShell/client/messages';
import { SITE_LINKS } from '@/features/appShell/links';

import { useI18n } from '@/shared/i18n/useI18n';
import { isChinaSurfaceLocale } from '@/shared/site/chinaSurfaces';
import { siteMessages } from '@/shared/site/messages';

const links = SITE_LINKS;
const QQ_OVERLAY_CLASS_NAMES = { content: 'px-0 pb-1' } as const;
const QQ_GROUP_LINK_CLASS_NAMES = {
	base: 'text-tiny text-foreground',
	underline: 'bottom-0',
} as const;

interface IProps {
	isCompact?: boolean;
}

export default function HomeCommunityLinks({ isCompact = false }: IProps) {
	const [isQqPopoverOpen, setIsQqPopoverOpen] = useState(false);
	const [isQqTooltipOpen, setIsQqTooltipOpen] = useState(false);
	const { locale, t } = useI18n(appShellMessages);
	const { t: tSite } = useI18n(siteMessages);
	const shouldShowChinaSurfaces = isChinaSurfaceLocale(locale);
	const buttonClassName = isCompact
		? 'h-8 w-auto min-w-8 gap-1.5 rounded-small px-2 text-small text-foreground-500 data-[hover=true]:bg-default/30 data-[hover=true]:text-foreground'
		: 'h-auto w-auto min-w-0 gap-1 px-0 text-small text-foreground-500 data-[hover=true]:bg-transparent data-[pressed=true]:bg-transparent data-[hover=true]:opacity-hover data-[pressed=true]:opacity-hover';
	const qqCodeContent = useMemo(
		() => (
			<div className="flex flex-col items-center">
				<p className="pt-1 text-tiny leading-none">
					{t('appShell.home.qqHint')}
				</p>
				<div className="flex">
					<QRCode text={links.qqGroup1.href}>
						<Link
							isExternal
							showAnchorIcon
							href={links.qqGroup1.href}
							title={t('appShell.links.qqGroup1')}
							onPress={() => {
								trackEvent(
									trackEvent.category.click,
									'global.link.open',
									'index:qqGroup1'
								);
							}}
							classNames={QQ_GROUP_LINK_CLASS_NAMES}
						>
							{t('appShell.home.joinGroup', {
								label: t('appShell.links.qqGroup1'),
							})}
						</Link>
					</QRCode>
					<QRCode text={links.qqGroup2.href}>
						<Link
							isExternal
							showAnchorIcon
							href={links.qqGroup2.href}
							title={t('appShell.links.qqGroup2')}
							onPress={() => {
								trackEvent(
									trackEvent.category.click,
									'global.link.open',
									'index:qqGroup2'
								);
							}}
							classNames={QQ_GROUP_LINK_CLASS_NAMES}
						>
							{t('appShell.home.joinGroup', {
								label: t('appShell.links.qqGroup2'),
							})}
						</Link>
					</QRCode>
				</div>
			</div>
		),
		[t]
	);
	const qqLabel = t('appShell.home.qqIconLabel', {
		name: tSite('site.shortName'),
	});
	const qqTrigger = (
		<PopoverTrigger>
			<Button
				variant="light"
				aria-label={qqLabel}
				startContent={
					<FontAwesomeIcon
						icon={faQq}
						className={isCompact ? undefined : 'text-qq-blue'}
						size="lg"
					/>
				}
				className={buttonClassName}
			>
				{t('appShell.home.qqGroup')}
			</Button>
		</PopoverTrigger>
	);
	const githubLink = (
		<Button
			as={Link}
			isExternal
			animationUnderline={false}
			variant="light"
			href={links.github.href}
			aria-label={t('appShell.home.githubStar')}
			title={t('appShell.home.githubStar')}
			role="link"
			startContent={<FontAwesomeIcon icon={faGithub} size="lg" />}
			onPress={() => {
				trackEvent(
					trackEvent.category.click,
					'global.link.open',
					'index:github'
				);
			}}
			className={buttonClassName}
		>
			{isCompact ? 'GitHub' : t('appShell.home.githubStar')}
		</Button>
	);

	return (
		<>
			{shouldShowChinaSurfaces && (
				<Popover
					showArrow
					onOpenChange={(isOpen) => {
						setIsQqPopoverOpen(isOpen);
						if (isOpen) {
							setIsQqTooltipOpen(false);
							trackEvent.withoutInteractionCount(
								trackEvent.category.show,
								'global.qqGroups.shown'
							);
						}
					}}
					classNames={QQ_OVERLAY_CLASS_NAMES}
				>
					{isCompact ? (
						qqTrigger
					) : (
						<Tooltip
							showArrow
							content={qqCodeContent}
							isDisabled={isQqPopoverOpen}
							isOpen={isQqTooltipOpen && !isQqPopoverOpen}
							onOpenChange={(isOpen) => {
								setIsQqTooltipOpen(isOpen);
								if (isOpen) {
									trackEvent.withoutInteractionCount(
										trackEvent.category.show,
										'global.qqGroups.tooltipShown'
									);
								}
							}}
							classNames={QQ_OVERLAY_CLASS_NAMES}
						>
							<span className="inline-flex">{qqTrigger}</span>
						</Tooltip>
					)}
					<PopoverContent aria-label={qqLabel}>
						{qqCodeContent}
					</PopoverContent>
				</Popover>
			)}
			{githubLink}
		</>
	);
}
