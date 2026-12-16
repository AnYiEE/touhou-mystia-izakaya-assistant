'use client';

import { faArrowLeft } from '@fortawesome/free-solid-svg-icons';
import {
	FontAwesomeIcon,
	type FontAwesomeIconProps,
} from '@fortawesome/react-fontawesome';
import { cn } from '@heroui/theme';
import {
	type ComponentProps,
	type PropsWithChildren,
	memo,
	useMemo,
} from 'react';

import { useDesignPreferences } from '@/design/preferences/DesignPreferencesContext';
import Button, { type IButtonProps } from '@/design/ui/components/button';
import Card from '@/design/ui/components/card';

import { accountStore } from '@/features/account/client/state/accountStore';
import type { IAdminMeData } from '@/features/account/contracts';
import AdminLink from '@/features/admin/client/components/link';

import { AdminMobileNavigation, AdminSidebarNavigation } from './navigation';

interface IAdminShellProps extends PropsWithChildren<
	Pick<HTMLDivElementAttributes, 'className'>
> {
	admin?: IAdminMeData | null;
	isNavigationVisible?: boolean;
}

export const AdminShell = memo<IAdminShellProps>(function AdminShell({
	admin,
	children,
	className,
	isNavigationVisible = false,
}) {
	const isSidebarCollapsed = accountStore.shared.adminSidebarCollapsed.use();

	if (isNavigationVisible) {
		return (
			<div
				className={cn(
					'min-h-main-content min-w-0 text-foreground',
					className
				)}
			>
				<div
					className={cn(
						'grid min-w-0 items-stretch gap-5 transition-[grid-template-columns] duration-200 ease-out motion-reduce:transition-none',
						isSidebarCollapsed
							? 'xl:grid-cols-[4.5rem_minmax(0,1fr)]'
							: 'xl:grid-cols-[15rem_minmax(0,1fr)]'
					)}
				>
					<AdminSidebarNavigation
						admin={admin}
						isCollapsed={isSidebarCollapsed}
						onToggle={() => {
							accountStore.shared.adminSidebarCollapsed.set(
								!isSidebarCollapsed
							);
						}}
					/>
					<div className="flex min-w-0 flex-col gap-5 xl:min-h-[calc(var(--safe-h-dvh)-8rem)]">
						<AdminMobileNavigation admin={admin} />
						{children}
					</div>
				</div>
			</div>
		);
	}

	return (
		<div
			className={cn(
				'flex min-h-main-content min-w-0 flex-col gap-5 text-foreground',
				className
			)}
		>
			{children}
		</div>
	);
});

export interface IAdminBreadcrumb {
	href?: string;
	label: string;
}

export interface IAdminBackLink {
	href: string;
	label: string;
	onPress?: ComponentProps<typeof AdminLink>['onPress'] | undefined;
}

interface IAdminIconProps
	extends
		Pick<HTMLSpanElementAttributes, 'className'>,
		Pick<FontAwesomeIconProps, 'icon'> {}

export const AdminIcon = memo<IAdminIconProps>(function AdminIcon({
	className,
	icon,
}) {
	return (
		<span
			className={cn(
				'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-small border border-primary/20 bg-primary/15 text-primary-700 dark:text-primary',
				className
			)}
		>
			<FontAwesomeIcon icon={icon} className="w-4" />
		</span>
	);
});

interface IAdminHeaderProps {
	actions?: ReactNodeWithoutBoolean;
	backLink?: IAdminBackLink;
	breadcrumbs?: ReadonlyArray<IAdminBreadcrumb>;
	icon: FontAwesomeIconProps['icon'];
	status?: ReactNodeWithoutBoolean;
	subtitle?: ReactNodeWithoutBoolean;
	title: ReactNodeWithoutBoolean;
}

export const AdminHeader = memo<IAdminHeaderProps>(function AdminHeader({
	actions,
	backLink,
	breadcrumbs,
	icon,
	status,
	subtitle,
	title,
}) {
	const hasSubtitle = subtitle !== undefined;
	const { isHighAppearance } = useDesignPreferences();

	const classNames = useMemo(
		() => ({
			base: cn(
				'flex flex-col gap-3 space-y-0 p-4',
				isHighAppearance
					? 'bg-content1/40 backdrop-blur'
					: 'bg-content1/60 dark:bg-content1/50'
			),
		}),
		[isHighAppearance]
	);

	return (
		<Card as="header" fullWidth shadow="sm" classNames={classNames}>
			{(backLink !== undefined ||
				(breadcrumbs !== undefined && breadcrumbs.length > 0)) && (
				<div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-default-200/70 pb-3">
					{backLink !== undefined && (
						<AdminLink
							animationUnderline={false}
							className="inline-flex h-8 min-h-8 items-center gap-2 rounded-small bg-default/40 px-2.5 text-small text-foreground-600 transition-colors hover:bg-default/60 motion-reduce:transition-none"
							color="foreground"
							href={backLink.href}
							{...(backLink.onPress === undefined
								? {}
								: { onPress: backLink.onPress })}
						>
							<FontAwesomeIcon
								icon={faArrowLeft}
								className="w-3"
							/>
							{backLink.label}
						</AdminLink>
					)}
					{breadcrumbs !== undefined && breadcrumbs.length > 0 && (
						<nav
							aria-label="面包屑"
							className="min-w-0 text-small text-foreground-500"
						>
							<ol className="flex min-w-0 flex-wrap items-center gap-1">
								{breadcrumbs.map((breadcrumb, index) => {
									const isLast =
										index === breadcrumbs.length - 1;

									return (
										<li
											key={`${breadcrumb.label}-${index}`}
											className="inline-flex min-w-0 items-center gap-1"
										>
											{index > 0 && (
												<span
													aria-hidden
													className="text-foreground-300"
												>
													/
												</span>
											)}
											{breadcrumb.href === undefined ||
											isLast ? (
												<span
													aria-current={
														isLast
															? 'page'
															: undefined
													}
													className={cn(
														'min-w-0 break-words',
														isLast &&
															'font-medium text-foreground-700'
													)}
												>
													{breadcrumb.label}
												</span>
											) : (
												<AdminLink
													animationUnderline={false}
													className="min-w-0 break-words text-small text-foreground-500 hover:text-primary"
													href={breadcrumb.href}
												>
													{breadcrumb.label}
												</AdminLink>
											)}
										</li>
									);
								})}
							</ol>
						</nav>
					)}
				</div>
			)}
			<div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
				<div className="flex min-w-0 flex-1 items-center gap-3">
					<AdminIcon
						icon={icon}
						className={cn(hasSubtitle && 'mt-0.5')}
					/>
					<div className="min-w-0">
						<div className="flex min-w-0 flex-wrap items-center gap-2">
							<h1 className="break-words text-xl font-semibold leading-7 text-foreground-900">
								{title}
							</h1>
							{status}
						</div>
						{subtitle !== undefined && (
							<p className="break-words text-small leading-5 text-foreground-500">
								{subtitle}
							</p>
						)}
					</div>
				</div>
				{actions !== undefined && (
					<div className="grid w-full min-w-0 grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:justify-end [&>*:last-child:nth-child(odd)]:col-span-2 [&>*]:w-full sm:[&>*]:w-auto">
						{actions}
					</div>
				)}
			</div>
		</Card>
	);
});

interface IAdminHeaderActionLinkProps extends PropsWithChildren<object> {
	color?: IButtonProps['color'];
	href: string;
	icon?: FontAwesomeIconProps['icon'];
	onPress?: ComponentProps<typeof AdminLink>['onPress'] | undefined;
}

export const AdminHeaderActionLink = memo<IAdminHeaderActionLinkProps>(
	function AdminHeaderActionLink({ children, color, href, icon, onPress }) {
		return (
			<AdminLink
				animationUnderline={false}
				className={cn(
					'inline-flex h-10 min-h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-medium px-2.5 text-small font-medium transition-colors motion-reduce:transition-none sm:px-4',
					color === 'primary'
						? 'bg-primary/40 text-primary-700 dark:text-primary'
						: 'bg-default/40 text-default-700 hover:bg-default/60 dark:text-default-600'
				)}
				color="foreground"
				href={href}
				{...(onPress === undefined ? {} : { onPress })}
			>
				{icon !== undefined && (
					<FontAwesomeIcon icon={icon} className="w-3.5 shrink-0" />
				)}
				{children}
			</AdminLink>
		);
	}
);

interface IAdminHeaderActionButtonProps extends PropsWithChildren<object> {
	className?: IButtonProps['className'];
	color?: IButtonProps['color'];
	icon?: FontAwesomeIconProps['icon'];
	isDisabled?: boolean;
	isLoading?: boolean;
	onPress: NonNullable<IButtonProps['onPress']>;
}

export const AdminHeaderActionButton = memo<IAdminHeaderActionButtonProps>(
	function AdminHeaderActionButton({
		children,
		className,
		color,
		icon,
		isDisabled = false,
		isLoading = false,
		onPress,
	}) {
		const startContent =
			isLoading || icon === undefined ? undefined : (
				<FontAwesomeIcon icon={icon} className="w-3.5" />
			);

		return (
			<Button
				className={cn(
					'h-10 min-h-10 shrink-0 whitespace-nowrap',
					className
				)}
				isDisabled={isDisabled}
				isLoading={isLoading}
				variant="flat"
				onPress={onPress}
				{...(color === undefined ? {} : { color })}
				{...(startContent === undefined ? {} : { startContent })}
			>
				{children}
			</Button>
		);
	}
);
