'use client';

import { cn } from '@heroui/theme';
import { useCallback } from 'react';

import Link, { type ILinkProps } from '@/design/ui/components/link';

import { trackEvent } from '@/features/analytics/client/trackEvent';
import { requestDonationModalOpen } from '@/features/donations/client/requestDonationModalOpen';
import { useVibrate } from '@/features/preferences/client/useVibrate';

interface IProps extends Pick<ILinkProps, 'classNames'> {
	children: ReactNodeWithoutBoolean;
	className?: string;
	eventLabel: string;
}

export default function SupportActionButton({
	children,
	className,
	classNames,
	eventLabel,
}: IProps) {
	const vibrate = useVibrate();

	const handlePress = useCallback(() => {
		vibrate();
		trackEvent(
			trackEvent.category.click,
			'donation.modal.request',
			eventLabel
		);
		void requestDonationModalOpen('manual');
	}, [eventLabel, vibrate]);

	return (
		<Link
			showAnchorIcon
			animationUnderline={false}
			href="#"
			aria-haspopup="dialog"
			role="button"
			onPress={handlePress}
			onClick={(event) => {
				event.preventDefault();
			}}
			className={cn(
				'inline-link-underline rounded-small indent-0',
				className
			)}
			{...(classNames === undefined ? {} : { classNames })}
		>
			{children}
		</Link>
	);
}
