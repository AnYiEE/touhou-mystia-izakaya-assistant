'use client';

import { type IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { faArrowRight } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { memo, useCallback } from 'react';

import AdminLink from '@/features/admin/client/components/link';
import { trackEvent } from '@/features/analytics/client/trackEvent';

interface IAdminEntryLinkProps {
	description?: string;
	href: string;
	icon: IconDefinition;
	label: string;
}

export const AdminEntryLink = memo<IAdminEntryLinkProps>(
	function AdminEntryLink({ description, href, icon, label }) {
		const handlePress = useCallback(() => {
			trackEvent(
				trackEvent.category.click,
				'admin.navigation.openEntry',
				href
			);
		}, [href]);

		return (
			<AdminLink
				animationUnderline={false}
				className="flex min-w-0 items-center gap-3 rounded-small border border-default-200/80 p-3 text-small text-foreground-600 transition-colors hover:bg-default-100/70 motion-reduce:transition-none dark:hover:bg-default-50/10"
				color="foreground"
				href={href}
				onPress={handlePress}
			>
				<FontAwesomeIcon
					icon={icon}
					className="w-4 shrink-0 text-primary"
				/>
				<span className="min-w-0 flex-1">
					<span className="block truncate font-medium">{label}</span>
					{description !== undefined && (
						<span className="mt-1 block text-tiny text-foreground-500">
							{description}
						</span>
					)}
				</span>
				<FontAwesomeIcon
					icon={faArrowRight}
					className="w-3 shrink-0 text-foreground-400"
				/>
			</AdminLink>
		);
	}
);
