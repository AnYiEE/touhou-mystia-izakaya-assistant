'use client';

import {
	faArrowRightFromBracket,
	faBars,
	faChevronDown,
	faChevronLeft,
	faChevronRight,
	faHouse,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { cn } from '@heroui/theme';
import { AnimatePresence, motion } from 'framer-motion';
import { usePathname } from 'next/navigation';
import { memo, useCallback, useEffect, useId, useState } from 'react';

import { useDesignPreferences } from '@/design/preferences/DesignPreferencesContext';
import Button from '@/design/ui/components/button';
import Card from '@/design/ui/components/card';
import ScrollShadow from '@/design/ui/components/scrollShadow';
import { useReducedMotion } from '@/design/ui/hooks/useReducedMotion';
import { MOTION_DURATION_S, MOTION_EASE } from '@/design/ui/motion';

import { accountStore } from '@/features/account/client/state/accountStore';
import type { IAdminMeData } from '@/features/account/contracts';
import { logoutAdmin } from '@/features/admin/client/api';
import { AdminConfirmButton } from '@/features/admin/client/components/confirmation';
import AdminLink from '@/features/admin/client/components/link';
import {
	ADMIN_NAVIGATION_ENTRIES,
	type IAdminNavigationItem,
	getAdminNavigationGroupForPathname,
	getAdminNavigationGroupItems,
	getAdminNavigationItemForPathname,
} from '@/features/admin/client/navigation/adminNavigation';
import {
	clearAdminSession,
	isAdminSessionInvalidResult,
} from '@/features/admin/client/session';
import { trackEvent } from '@/features/analytics/client/trackEvent';

const DEFAULT_OPEN_GROUP_IDS = ADMIN_NAVIGATION_ENTRIES.flatMap((entry) =>
	entry.type === 'group' ? [entry.group.id] : []
);

interface IAdminNavigationDisclosureProps {
	animateInitial?: boolean;
	children: ReactNodeWithoutBoolean;
	id: string;
	isOpen: boolean;
}

function AdminNavigationDisclosure({
	animateInitial = false,
	children,
	id,
	isOpen,
}: IAdminNavigationDisclosureProps) {
	const isReducedMotion = useReducedMotion();

	if (isReducedMotion) {
		return isOpen ? <div id={id}>{children}</div> : null;
	}

	return (
		<AnimatePresence initial={animateInitial}>
			{isOpen && (
				<motion.div
					key="content"
					id={id}
					animate={{ height: 'auto', opacity: 1 }}
					exit={{ height: 0, opacity: 0 }}
					initial={{ height: 0, opacity: 0 }}
					transition={{
						duration: MOTION_DURATION_S.base,
						ease: MOTION_EASE.standard,
					}}
					className="overflow-hidden"
				>
					{children}
				</motion.div>
			)}
		</AnimatePresence>
	);
}

interface IAdminNavigationContentProps {
	isCollapsed?: boolean;
	onExpandSidebar?: (() => void) | undefined;
}

interface IAdminNavigationLinkProps {
	isCollapsed?: boolean;
	isNested?: boolean;
	item: IAdminNavigationItem;
}

const AdminNavigationLink = memo<IAdminNavigationLinkProps>(
	function AdminNavigationLink({
		isCollapsed = false,
		isNested = false,
		item,
	}) {
		const pathname = usePathname();
		const isActive = item.isActive(pathname);

		const link = (
			<AdminLink
				animationUnderline={false}
				aria-current={isActive ? 'page' : undefined}
				className={cn(
					'flex min-h-10 w-full min-w-0 items-center gap-2 rounded-small py-2 text-left text-small transition-colors motion-reduce:transition-none',
					isCollapsed
						? 'justify-center px-0'
						: isNested
							? 'px-2.5'
							: 'px-3',
					isActive
						? 'bg-primary font-medium text-white'
						: 'text-foreground-600 hover:bg-default-100/70 dark:hover:bg-default-50/10'
				)}
				color="foreground"
				href={item.href}
				onPress={() => {
					trackEvent(
						trackEvent.category.click,
						'admin.navigation.open',
						item.id
					);
				}}
				{...(isCollapsed ? { 'aria-label': item.label } : {})}
			>
				<FontAwesomeIcon icon={item.icon} className="w-3.5 shrink-0" />
				{!isCollapsed && <span className="truncate">{item.label}</span>}
			</AdminLink>
		);

		return link;
	}
);

const AdminNavigationContent = memo<IAdminNavigationContentProps>(
	function AdminNavigationContent({ isCollapsed = false, onExpandSidebar }) {
		const pathname = usePathname();
		const navigationId = useId();
		const activeGroup = getAdminNavigationGroupForPathname(pathname);
		const [openGroupIds, setOpenGroupIds] = useState<ReadonlySet<string>>(
			() => new Set(DEFAULT_OPEN_GROUP_IDS)
		);

		useEffect(() => {
			if (activeGroup === undefined) {
				return;
			}

			setOpenGroupIds((current) => {
				if (current.has(activeGroup.id)) {
					return current;
				}

				return new Set(current).add(activeGroup.id);
			});
		}, [activeGroup]);

		return (
			<nav aria-label="管理后台导航" className="space-y-1">
				{ADMIN_NAVIGATION_ENTRIES.map((entry) => {
					if (entry.type === 'link') {
						return (
							<AdminNavigationLink
								key={entry.item.id}
								isCollapsed={isCollapsed}
								item={entry.item}
							/>
						);
					}

					const { group } = entry;
					const isOpen = openGroupIds.has(group.id);
					const hasActiveItem = getAdminNavigationGroupItems(
						group
					).some((item) => item.isActive(pathname));
					const panelId = `${navigationId}-${group.id}`;

					return (
						<section key={group.id} className="space-y-1">
							<Button
								fullWidth
								className={cn(
									'!h-auto !min-h-10 !min-w-0 py-2 !text-left',
									isCollapsed
										? '!justify-center !px-0'
										: '!justify-start !px-3'
								)}
								color={hasActiveItem ? 'primary' : 'default'}
								variant="flat"
								{...(isCollapsed
									? { 'aria-label': group.label }
									: {
											'aria-controls': panelId,
											'aria-expanded': isOpen,
										})}
								onPress={() => {
									trackEvent(
										trackEvent.category.click,
										'admin.navigation.toggleGroup',
										`${isOpen ? 'closed' : 'open'}:${group.id}`
									);
									if (isCollapsed) {
										setOpenGroupIds((current) => {
											if (current.has(group.id)) {
												return current;
											}

											return new Set(current).add(
												group.id
											);
										});
										onExpandSidebar?.();
										return;
									}

									setOpenGroupIds((current) => {
										const next = new Set(current);

										if (next.has(group.id)) {
											next.delete(group.id);
										} else {
											next.add(group.id);
										}

										return next;
									});
								}}
							>
								<span
									className={cn(
										'flex w-full min-w-0 items-center text-left',
										isCollapsed ? 'justify-center' : 'gap-2'
									)}
								>
									<FontAwesomeIcon
										icon={group.icon}
										className="w-3.5 shrink-0"
									/>
									{!isCollapsed && (
										<>
											<span className="min-w-0 flex-1 truncate text-left">
												{group.label}
											</span>
											<FontAwesomeIcon
												icon={faChevronDown}
												className={cn(
													'ml-auto w-3 shrink-0 transition-transform duration-200 motion-reduce:transition-none',
													isOpen && 'rotate-180'
												)}
											/>
										</>
									)}
								</span>
							</Button>
							{!isCollapsed && (
								<AdminNavigationDisclosure
									id={panelId}
									isOpen={isOpen}
								>
									<div className="ml-4 space-y-2 border-l border-default-200/70 py-1 pl-3">
										{group.sections.map((section) => (
											<div
												key={section.id}
												className="space-y-1"
											>
												{section.label !==
													undefined && (
													<p className="px-2.5 pt-1 text-[0.68rem] font-medium text-foreground-400">
														{section.label}
													</p>
												)}
												{section.items.map((item) => (
													<AdminNavigationLink
														key={item.id}
														isNested
														item={item}
													/>
												))}
											</div>
										))}
									</div>
								</AdminNavigationDisclosure>
							)}
						</section>
					);
				})}
			</nav>
		);
	}
);

interface IAdminNavigationSessionProps {
	admin: IAdminMeData | null | undefined;
	isCollapsed: boolean;
}

const AdminNavigationSession = memo<IAdminNavigationSessionProps>(
	function AdminNavigationSession({ admin, isCollapsed }) {
		const [isLoggingOut, setIsLoggingOut] = useState(false);
		const [message, setMessage] = useState<string | null>(null);
		const [openAction, setOpenAction] = useState<'logout' | null>(null);
		const canLogout = admin?.auth_source === 'credentials';

		const handleLogout = useCallback(() => {
			if (!canLogout || isLoggingOut) {
				return;
			}

			setOpenAction(null);
			trackEvent(trackEvent.category.click, 'admin.auth.logout');
			setIsLoggingOut(true);
			setMessage(null);

			void logoutAdmin(admin.csrf_token)
				.then((result) => {
					if (
						result.status === 'error' &&
						!isAdminSessionInvalidResult(result)
					) {
						accountStore.shared.adminSidebarCollapsed.set(false);
						setMessage(result.displayMessage);
						return;
					}

					clearAdminSession();
					globalThis.location.assign('/admin');
				})
				.catch(() => {
					accountStore.shared.adminSidebarCollapsed.set(false);
					setMessage('退出管理员失败');
				})
				.finally(() => {
					setIsLoggingOut(false);
				});
		}, [admin, canLogout, isLoggingOut]);

		if (!canLogout) {
			return null;
		}

		const button = (
			<AdminConfirmButton
				className={
					isCollapsed
						? 'h-10 w-10 min-w-10 px-0'
						: 'w-full justify-start'
				}
				color="danger"
				confirmAction="logout"
				confirmLabel="确认退出管理员"
				icon={faArrowRightFromBracket}
				isDisabled={isLoggingOut}
				isLoading={isLoggingOut}
				openAction={openAction}
				onConfirm={handleLogout}
				onOpenChange={setOpenAction}
			>
				{isCollapsed ? (
					<span className="sr-only">退出管理员</span>
				) : (
					<span className="text-left">退出管理员</span>
				)}
			</AdminConfirmButton>
		);

		return (
			<div className="border-t border-default-200/70 p-3">
				{button}
				{!isCollapsed && message !== null && (
					<p
						role="alert"
						className="mt-2 text-tiny leading-5 text-danger-600"
					>
						{message}
					</p>
				)}
			</div>
		);
	}
);

interface IAdminSidebarNavigationProps {
	admin: IAdminMeData | null | undefined;
	isCollapsed: boolean;
	onToggle: () => void;
}

export const AdminSidebarNavigation = memo<IAdminSidebarNavigationProps>(
	function AdminSidebarNavigation({ admin, isCollapsed, onToggle }) {
		const { isHighAppearance } = useDesignPreferences();
		const pathname = usePathname();
		const isDashboardActive = pathname === '/admin';
		const setScrollNode = useCallback((node: HTMLDivElement | null) => {
			if (node !== null) {
				node.scrollTop =
					accountStore.shared.adminNavigationScrollTop.get();
			}
		}, []);

		return (
			<aside className="-mb-16 hidden h-[calc(100%+4rem)] min-h-0 min-w-0 xl:block">
				<Card
					fullWidth
					shadow="sm"
					classNames={{
						base: cn(
							'sticky top-[calc(var(--navbar-height)_+_var(--announcement-bar-offset)_+_2rem)] flex h-[calc(var(--safe-h-dvh)-8rem-var(--announcement-bar-offset))] flex-col overflow-hidden p-0',
							isHighAppearance
								? 'bg-content1/40 backdrop-blur'
								: 'bg-content1/60 dark:bg-content1/50'
						),
					}}
				>
					<ScrollShadow
						ref={setScrollNode}
						className="min-h-0 flex-1 space-y-4 overflow-x-hidden overscroll-contain p-3"
						onScroll={(event) => {
							accountStore.shared.adminNavigationScrollTop.set(
								event.currentTarget.scrollTop
							);
						}}
					>
						<div
							className={cn(
								'flex items-center border-b border-default-200/70 pb-3',
								isCollapsed
									? 'flex-col justify-center gap-2'
									: 'justify-between pl-3'
							)}
						>
							{isCollapsed ? (
								<AdminLink
									animationUnderline={false}
									aria-label="后台总览"
									aria-current={
										isDashboardActive ? 'page' : undefined
									}
									className={cn(
										'flex h-8 w-8 items-center justify-center rounded-small hover:bg-default-100/70 dark:hover:bg-default-50/10',
										isDashboardActive
											? 'bg-primary/15 text-primary-700 dark:text-primary'
											: 'text-foreground-600'
									)}
									color="foreground"
									href="/admin"
									onPress={() => {
										trackEvent(
											trackEvent.category.click,
											'admin.navigation.dashboard',
											'collapsed'
										);
									}}
								>
									<FontAwesomeIcon
										icon={faHouse}
										className="w-3.5"
									/>
								</AdminLink>
							) : (
								<AdminLink
									animationUnderline={false}
									aria-current={
										isDashboardActive ? 'page' : undefined
									}
									className={cn(
										'inline-flex min-w-0 items-center gap-2 text-small font-semibold',
										isDashboardActive
											? 'text-primary-700 dark:text-primary'
											: 'text-foreground-800'
									)}
									color="foreground"
									href="/admin"
									onPress={() => {
										trackEvent(
											trackEvent.category.click,
											'admin.navigation.dashboard',
											'expanded'
										);
									}}
								>
									<FontAwesomeIcon
										icon={faHouse}
										className="w-3.5 shrink-0 text-primary"
									/>
									管理后台
								</AdminLink>
							)}
							<Button
								isIconOnly
								aria-label={
									isCollapsed
										? '展开后台导航'
										: '收起后台导航'
								}
								size="sm"
								variant="light"
								onPress={() => {
									trackEvent(
										trackEvent.category.click,
										'admin.navigation.toggleSidebar',
										isCollapsed ? 'expand' : 'collapse'
									);
									onToggle();
								}}
							>
								<FontAwesomeIcon
									icon={
										isCollapsed
											? faChevronRight
											: faChevronLeft
									}
									className={cn(
										'w-3',
										isCollapsed
											? '-translate-x-0.5'
											: 'translate-x-0.5'
									)}
								/>
							</Button>
						</div>
						<AdminNavigationContent
							isCollapsed={isCollapsed}
							onExpandSidebar={isCollapsed ? onToggle : undefined}
						/>
					</ScrollShadow>
					<AdminNavigationSession
						admin={admin}
						isCollapsed={isCollapsed}
					/>
				</Card>
			</aside>
		);
	}
);

interface IAdminMobileNavigationProps {
	admin: IAdminMeData | null | undefined;
}

export const AdminMobileNavigation = memo<IAdminMobileNavigationProps>(
	function AdminMobileNavigation({ admin }) {
		const pathname = usePathname();
		const { isHighAppearance } = useDesignPreferences();
		const navigationId = useId();
		const [isOpen, setIsOpen] = useState(false);
		const activeItem = getAdminNavigationItemForPathname(pathname);
		const isDashboardActive = pathname === '/admin';

		useEffect(() => {
			setIsOpen(false);
		}, [pathname]);

		return (
			<Card
				fullWidth
				shadow="sm"
				className="xl:hidden"
				classNames={{
					base: cn(
						'p-3',
						isHighAppearance
							? 'bg-content1/40 backdrop-blur'
							: 'bg-content1/60 dark:bg-content1/50'
					),
				}}
			>
				<div className="flex items-center gap-2">
					<AdminLink
						animationUnderline={false}
						aria-label="后台总览"
						aria-current={isDashboardActive ? 'page' : undefined}
						className={cn(
							'flex h-11 w-11 shrink-0 items-center justify-center rounded-small hover:bg-default-100/70 dark:hover:bg-default-50/10',
							isDashboardActive
								? 'bg-primary/15 text-primary-700 dark:text-primary'
								: 'text-foreground-600'
						)}
						color="foreground"
						href="/admin"
						onPress={() => {
							trackEvent(
								trackEvent.category.click,
								'admin.navigation.dashboard',
								'mobile'
							);
						}}
					>
						<FontAwesomeIcon icon={faHouse} className="w-3.5" />
					</AdminLink>
					<Button
						fullWidth
						aria-controls={navigationId}
						aria-expanded={isOpen}
						className="h-auto min-h-11 justify-between px-3 py-2"
						endContent={
							<FontAwesomeIcon
								icon={faChevronDown}
								className={cn(
									'w-3 transition-transform motion-reduce:transition-none',
									isOpen && 'rotate-180'
								)}
							/>
						}
						startContent={
							<FontAwesomeIcon icon={faBars} className="w-3.5" />
						}
						variant="flat"
						onPress={() => {
							trackEvent(
								trackEvent.category.click,
								'admin.navigation.toggleMobile',
								isOpen ? 'close' : 'open'
							);
							setIsOpen((current) => !current);
						}}
					>
						<span className="min-w-0 truncate text-left">
							{activeItem?.label ?? '管理后台导航'}
						</span>
					</Button>
				</div>
				<AdminNavigationDisclosure
					animateInitial
					id={navigationId}
					isOpen={isOpen}
				>
					<div className="mt-3 border-t border-default-200/70 pt-3">
						<AdminNavigationContent />
						<AdminNavigationSession
							admin={admin}
							isCollapsed={false}
						/>
					</div>
				</AdminNavigationDisclosure>
			</Card>
		);
	}
);
