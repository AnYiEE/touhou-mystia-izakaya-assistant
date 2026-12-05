'use client';

import { cn } from '@heroui/theme';
import { usePathname } from 'next/navigation';
import { memo } from 'react';

import AdminLink from '@/features/admin/client/components/link';
import { trackEvent } from '@/features/analytics/client/trackEvent';

export interface IAdminContextNavItem {
	href: string;
	label: string;
}

interface IAdminContextNavProps {
	ariaLabel: string;
	items: ReadonlyArray<IAdminContextNavItem>;
}

export const AdminContextNav = memo<IAdminContextNavProps>(
	function AdminContextNav({ ariaLabel, items }) {
		const pathname = usePathname();

		return (
			<nav
				aria-label={ariaLabel}
				className="flex w-fit max-w-full flex-wrap gap-1 rounded-small border border-default-200/80 bg-default-50/50 p-1 dark:bg-default-100/10"
			>
				{items.map((item) => {
					const isActive = pathname === item.href;

					return (
						<AdminLink
							key={item.href}
							animationUnderline={false}
							aria-current={isActive ? 'page' : undefined}
							className={cn(
								'rounded-small px-3 py-2 text-small transition-colors motion-reduce:transition-none',
								isActive
									? 'bg-primary font-medium text-white'
									: 'text-foreground-600 hover:bg-default-100/70 dark:hover:bg-default-50/10'
							)}
							color="foreground"
							href={item.href}
							onPress={() => {
								trackEvent(
									trackEvent.category.click,
									'admin.navigation.openContext',
									item.href
								);
							}}
						>
							{item.label}
						</AdminLink>
					);
				})}
			</nav>
		);
	}
);
