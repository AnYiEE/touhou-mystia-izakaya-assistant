'use client';

import { usePathname } from 'next/navigation';
import { memo, useCallback } from 'react';
import { useProgress } from 'react-transition-progress';

import Link, { type ILinkProps } from '@/design/ui/components/link';

import { showProgress } from '@/features/appShell/client/progress';

interface IAdminLinkProps extends Omit<ILinkProps, 'href'> {
	href: string;
}

export default memo<IAdminLinkProps>(function AdminLink({
	href,
	onPress,
	...props
}) {
	const pathname = usePathname();
	const startProgress = useProgress();
	const handlePress = useCallback<NonNullable<ILinkProps['onPress']>>(
		(event) => {
			const [targetPathname] = href.split(/[?#]/u, 1);

			if (targetPathname !== pathname) {
				showProgress(startProgress);
			}
			onPress?.(event);
		},
		[href, onPress, pathname, startProgress]
	);

	return <Link {...props} href={href} onPress={handlePress} />;
});

export type { IAdminLinkProps };
