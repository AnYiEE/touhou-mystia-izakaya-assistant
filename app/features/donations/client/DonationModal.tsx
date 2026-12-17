'use client';

import { faGithub, faQq } from '@fortawesome/free-brands-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useCallback, useEffect, useMemo } from 'react';

import { useDesignPreferences } from '@/design/preferences/DesignPreferencesContext';
import Button from '@/design/ui/components/button';
import Heading from '@/design/ui/components/heading';
import Link from '@/design/ui/components/link';
import { getModalFooterSurfaceClassName } from '@/design/ui/components/modalFooterStyles';
import Popover, {
	PopoverContent,
	PopoverTrigger,
} from '@/design/ui/components/popover';
import QRCode from '@/design/ui/components/qrCode';

import { useTrackedInteractionCount } from '@/features/analytics/client/interactionCount';
import { trackEvent } from '@/features/analytics/client/trackEvent';
import { appShellMessages } from '@/features/appShell/client/messages';
import { SITE_LINKS } from '@/features/appShell/links';
import { CoordinatedModal } from '@/features/overlays/client';
import { useVibrate } from '@/features/preferences/client/useVibrate';

import { DEFAULT_LOCALE } from '@/shared/i18n/locale';
import { useI18n } from '@/shared/i18n/useI18n';
import { useHydrated } from '@/shared/react/useHydrated';
import { isChinaSurfaceLocale } from '@/shared/site/chinaSurfaces';
import { siteMessages } from '@/shared/site/messages';
import { SITE_METADATA } from '@/shared/site/metadata';

import { donationMessages } from './messages';
import {
	DONATION_REMIND_LATER_DAYS,
	checkDonationModalRequestValid,
	getCurrentDonationMilestone,
} from './milestones';
import {
	closeActiveDonationModal,
	donationModalStore,
} from './state/donationModalStore';
import {
	closeDonationModal,
	remindDonationModalLater,
	useDonationLastMilestoneShown,
	useDonationLastShown,
} from './state/donationPreferences';
import { useDonationModalTrigger } from './useDonationModalTrigger';

const links = SITE_LINKS;
const JOB_REFERRAL_EMAIL = SITE_METADATA.author.email;
const QQ_GROUP_LINK_CLASS_NAMES = {
	base: 'text-tiny text-foreground',
	underline: 'bottom-0',
} as const;
const QQ_GROUP_POPOVER_CLASS_NAMES = { content: 'px-0 pb-1' } as const;
const DONATION_EXPENSE_GROUPS = [
	{
		expenses: [{ amount: 8040, label: 'donation.expense.ai' }],
		label: 'donation.expense.category.ai',
	},
	{
		expenses: [
			{ amount: 1816, label: 'donation.expense.ecs' },
			{ amount: 280, label: 'donation.expense.networkAcceleration' },
			{ amount: 123, label: 'donation.expense.esaTraffic' },
			{ amount: 60, label: 'donation.expense.esaBasic' },
		],
		label: 'donation.expense.category.computeNetwork',
	},
	{
		expenses: [
			{ amount: 80, label: 'donation.expense.domainMain' },
			{ amount: 105, label: 'donation.expense.domainSupport1' },
			{ amount: 40, label: 'donation.expense.domainSupport2' },
			{ amount: 48, label: 'donation.expense.dns' },
		],
		label: 'donation.expense.category.domains',
	},
	{
		expenses: [
			{ amount: 99, label: 'donation.expense.storage' },
			{ amount: 40, label: 'donation.expense.mailPush' },
		],
		label: 'donation.expense.category.storageMail',
	},
] as const;
const DONATION_TOTAL_EXPENSE = DONATION_EXPENSE_GROUPS.reduce(
	(total, group) =>
		total +
		group.expenses.reduce(
			(groupTotal, expense) => groupTotal + expense.amount,
			0
		),
	0
);

export default function DonationModal() {
	useDonationModalTrigger();
	const isMounted = useHydrated();
	const { t: tAppShell } = useI18n(appShellMessages);
	const { locale, t } = useI18n(donationMessages);
	const { t: tSite } = useI18n(siteMessages);
	const interactionCount = useTrackedInteractionCount();
	const vibrate = useVibrate();
	const { isHighAppearance } = useDesignPreferences();

	const isOpen = donationModalStore.isOpen.use();
	const source = donationModalStore.source.use();

	const lastMilestoneShown = useDonationLastMilestoneShown();
	const lastShown = useDonationLastShown();
	const isMilestoneRequestValid = checkDonationModalRequestValid({
		interactionCount,
		lastMilestoneShown,
		lastShown,
	});
	const milestone = getCurrentDonationMilestone(interactionCount);
	const displayedInteractionCount =
		milestone > 0 ? milestone : interactionCount;

	const canActivate = useCallback(
		() => source !== 'milestone' || isMilestoneRequestValid,
		[isMilestoneRequestValid, source]
	);

	const coordination = useMemo(
		() => ({ canActivate, id: 'donation' as const }),
		[canActivate]
	);

	useEffect(() => {
		if (isOpen && source === 'milestone' && !isMilestoneRequestValid) {
			closeActiveDonationModal();
		}
	}, [isMilestoneRequestValid, isOpen, source]);

	const handleClose = useCallback(() => {
		vibrate();
		trackEvent(
			trackEvent.category.click,
			'donation.modal.close',
			source ?? 'unknown'
		);
		closeDonationModal();
	}, [source, vibrate]);

	const handleRemindLater = useCallback(() => {
		vibrate();
		trackEvent(
			trackEvent.category.click,
			'donation.modal.remindLater',
			source ?? 'unknown'
		);
		remindDonationModalLater();
	}, [source, vibrate]);

	if (!isMounted) {
		return null;
	}

	const shouldShowChinaSurfaces = isChinaSurfaceLocale(locale);
	const shouldShowJobReferral = locale === DEFAULT_LOCALE;
	const shouldShowMilestoneLayout = source === 'milestone';
	const mainlandNote = t('donation.mainlandNote');
	const introMessageKey =
		milestone > 0 ? 'donation.introMilestone' : 'donation.introEarly';
	const [jobReferralBeforeEmail = '', jobReferralAfterEmail = ''] = t(
		'donation.expense.jobReferral',
		{ email: JOB_REFERRAL_EMAIL }
	).split(JOB_REFERRAL_EMAIL);
	const supportLinks = (
		<div className="flex flex-wrap justify-center gap-x-6 gap-y-1">
			<div className="flex w-32 shrink-0 justify-center">
				<Button
					as={Link}
					isExternal
					animationUnderline={false}
					href={links.github.href}
					size="sm"
					startContent={
						<FontAwesomeIcon
							icon={faGithub}
							className="text-foreground"
						/>
					}
					variant="light"
					onPress={() => {
						trackEvent(
							trackEvent.category.click,
							'donation.modal.openGitHub'
						);
					}}
					role="link"
					title={t('donation.other.githubStar')}
					className="h-auto min-h-0 shrink-0 gap-1 bg-transparent px-1 py-0 text-small font-normal text-foreground transition-opacity data-[hover=true]:bg-transparent data-[pressed=true]:bg-transparent data-[hover=true]:opacity-hover data-[pressed=true]:opacity-hover"
				>
					{t('donation.other.githubStar')}
				</Button>
			</div>
			{shouldShowChinaSurfaces && (
				<div className="flex w-32 shrink-0 justify-center">
					<Popover
						showArrow
						classNames={QQ_GROUP_POPOVER_CLASS_NAMES}
					>
						<PopoverTrigger>
							<Button
								size="sm"
								startContent={
									<FontAwesomeIcon
										icon={faQq}
										className="text-qq-blue"
									/>
								}
								variant="light"
								className="h-auto min-h-0 gap-1 bg-transparent px-1 py-0 text-small font-normal text-foreground transition-opacity data-[hover=true]:bg-transparent data-[pressed=true]:bg-transparent data-[hover=true]:opacity-hover data-[pressed=true]:opacity-hover"
							>
								{t('donation.other.qqGroup')}
							</Button>
						</PopoverTrigger>
						<PopoverContent>
							<div className="flex flex-col items-center">
								<p className="pt-1 text-tiny leading-none">
									{tAppShell('appShell.home.qqHint')}
								</p>
								<div className="flex">
									<QRCode text={links.qqGroup1.href}>
										<Link
											isExternal
											showAnchorIcon
											href={links.qqGroup1.href}
											title={tAppShell(
												'appShell.links.qqGroup1'
											)}
											onPress={() => {
												trackEvent(
													trackEvent.category.click,
													'donation.modal.openQqGroup',
													'1'
												);
											}}
											classNames={
												QQ_GROUP_LINK_CLASS_NAMES
											}
										>
											{tAppShell(
												'appShell.home.joinGroup',
												{
													label: tAppShell(
														'appShell.links.qqGroup1'
													),
												}
											)}
										</Link>
									</QRCode>
									<QRCode text={links.qqGroup2.href}>
										<Link
											isExternal
											showAnchorIcon
											href={links.qqGroup2.href}
											title={tAppShell(
												'appShell.links.qqGroup2'
											)}
											onPress={() => {
												trackEvent(
													trackEvent.category.click,
													'donation.modal.openQqGroup',
													'2'
												);
											}}
											classNames={
												QQ_GROUP_LINK_CLASS_NAMES
											}
										>
											{tAppShell(
												'appShell.home.joinGroup',
												{
													label: tAppShell(
														'appShell.links.qqGroup2'
													),
												}
											)}
										</Link>
									</QRCode>
								</div>
							</div>
						</PopoverContent>
					</Popover>
				</div>
			)}
		</div>
	);

	return (
		<CoordinatedModal
			coordination={coordination}
			footer={
				shouldShowMilestoneLayout ? (
					<div
						className={getModalFooterSurfaceClassName(
							isHighAppearance
						)}
					>
						<p className="text-cjk-flow text-tiny leading-5 text-foreground-500">
							{t('donation.apology')}
						</p>
						<div className="flex flex-wrap-reverse items-center gap-2 self-end">
							<Button
								size="sm"
								variant="light"
								onPress={handleRemindLater}
								className="whitespace-nowrap tabular-nums"
							>
								{t('donation.remindLater', {
									days: DONATION_REMIND_LATER_DAYS,
								})}
							</Button>
							<Button
								color="primary"
								size="sm"
								variant="flat"
								onPress={handleClose}
							>
								{t('donation.close')}
							</Button>
						</div>
					</div>
				) : undefined
			}
			isOpen={isOpen}
			onClose={handleClose}
		>
			<div className="space-y-4">
				<Heading as="h2" isFirst>
					{t('donation.heading', { name: tSite('site.name') })}
				</Heading>
				<div className="text-cjk-flow space-y-2 indent-8">
					<p>
						{t(introMessageKey, {
							count: displayedInteractionCount,
							shortName: tSite('site.shortName'),
						})}
					</p>
					<p>
						{t('donation.cost', {
							shortName: tSite('site.shortName'),
						})}
					</p>
					<p>
						{t('donation.expense.aiRoleBefore')}
						<Link
							href="/maps"
							target="_blank"
							rel="noopener"
							animationUnderline={false}
							className="inline-link-underline rounded-small indent-0"
						>
							{t('donation.expense.worldMap')}
						</Link>
						{t('donation.expense.aiRoleAfter')}
					</p>
					<p>{t('donation.expense.aiCost')}</p>
					<p>{t('donation.expense.funding')}</p>
					<p>
						{t('donation.appeal', {
							shortName: tSite('site.shortName'),
						})}
					</p>
					{shouldShowJobReferral && (
						<p>
							{jobReferralBeforeEmail}
							<Link
								href={`mailto:${JOB_REFERRAL_EMAIL}`}
								animationUnderline={false}
								className="inline-link-underline rounded-small indent-0"
							>
								{JOB_REFERRAL_EMAIL}
							</Link>
							{jobReferralAfterEmail}
						</p>
					)}
				</div>
				<div className="space-y-3">
					<div className="flex flex-wrap items-start justify-center gap-x-6 gap-y-3">
						<div className="w-32">
							<QRCode text={links.alipay.href} className="w-28">
								{tAppShell('appShell.links.alipayQrCode')}
								{mainlandNote !== '' && (
									<>
										<br />
										<span className="text-foreground-500">
											{mainlandNote}
										</span>
									</>
								)}
							</QRCode>
						</div>
						<div className="w-32">
							<QRCode text={links.wechat.href} className="w-28">
								{tAppShell('appShell.links.wechatQrCode')}
							</QRCode>
						</div>
					</div>
					{supportLinks}
				</div>
				<div className="space-y-2">
					<p className="text-small leading-6 text-foreground-500">
						{t('donation.expense.tableIntro')}
					</p>
					<div className="max-w-full overflow-x-auto rounded-medium border border-default-200/60 bg-content1/35 dark:border-white/10 dark:bg-white/[0.04]">
						<table className="w-full border-collapse text-small tabular-nums">
							<thead className="bg-default-100/60 text-tiny font-medium text-foreground-500 dark:bg-white/[0.06]">
								<tr>
									<th
										scope="col"
										className="whitespace-nowrap px-4 py-2.5 text-left"
									>
										{t('donation.expense.item')}
									</th>
									<th
										scope="col"
										className="whitespace-nowrap px-4 py-2.5 text-right"
									>
										{t('donation.expense.amount')}
									</th>
								</tr>
							</thead>
							{DONATION_EXPENSE_GROUPS.map((group) => (
								<tbody
									key={group.label}
									className="divide-y divide-default-200/60 border-t border-default-200/60"
								>
									<tr className="bg-default-50/45 text-tiny text-foreground-500 dark:bg-white/[0.05]">
										<th
											scope="colgroup"
											colSpan={2}
											className="px-4 py-2 text-left font-semibold"
										>
											{t(group.label)}
										</th>
									</tr>
									{group.expenses.map(({ amount, label }) => (
										<tr key={label}>
											<td className="px-4 py-2.5 text-foreground-600 [overflow-wrap:anywhere]">
												{t(label)}
											</td>
											<td className="whitespace-nowrap px-4 py-2.5 text-right font-medium text-foreground-600">
												{amount.toLocaleString(locale)}
											</td>
										</tr>
									))}
								</tbody>
							))}
							<tfoot className="border-t border-default-200/70 bg-default-100/50 font-semibold dark:bg-white/[0.06]">
								<tr>
									<td className="px-4 py-2.5">
										{t('donation.expense.total')}
									</td>
									<td className="whitespace-nowrap px-4 py-2.5 text-right">
										{DONATION_TOTAL_EXPENSE.toLocaleString(
											locale
										)}
									</td>
								</tr>
							</tfoot>
						</table>
					</div>
				</div>
			</div>
		</CoordinatedModal>
	);
}
