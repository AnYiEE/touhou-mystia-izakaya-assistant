'use client';

import { cn } from '@heroui/theme';
import { Fragment, type ReactNode } from 'react';

import { useLoginGateDisplayMode } from '@/features/loginGate/client/LoginGateContext';
import LoginGateProtectedContent from '@/features/loginGate/client/components/LoginGateProtectedContent';
import { loginGateMessages } from '@/features/loginGate/client/messages';
import type { TLoginGateCountKind } from '@/features/loginGate/contracts';

import { useI18n } from '@/shared/i18n/useI18n';

const MAX_HEIGHT_CLASS_NAMES = {
	lg: 'max-h-64',
	md: 'max-h-40',
	none: undefined,
	sm: 'max-h-24',
} as const;

type TLoginGateListHeight = keyof typeof MAX_HEIGHT_CLASS_NAMES;

interface IProps<T> {
	countKind: TLoginGateCountKind;
	items: ReadonlyArray<T>;
	maxBlurredItems?: number;
	maxHeight?: TLoginGateListHeight | undefined;
	overlay?: ReactNode;
	/**
	 * Wraps a run of rendered items, e.g. `(rows) => <Ol>{rows}</Ol>`. In
	 * preview mode the clear and blurred runs each get their own wrapper, so
	 * list markup stays valid.
	 */
	renderContainer?: (children: ReactNode) => ReactNode;
	/** Must return a keyed element, as in the host's original `map`. */
	renderItem: (
		item: T,
		index: number,
		context: { isLast: boolean }
	) => ReactNode;
	blurClassName?: string;
	blurContentClassName?: string;
	/** Items kept clear in preview mode. */
	visibleCount?: number;
}

function renderChildren(children: ReactNode) {
	return children;
}

/**
 * Drop-in replacement for `items.map(renderItem)` in a gated host. Renders
 * the plain map in full mode and when nothing would be hidden; otherwise the
 * first `visibleCount` items stay clear and the rest are blurred. The blurred
 * items are the real, complete output.
 */
export default function LoginGateList<T>({
	blurClassName,
	blurContentClassName,
	countKind,
	items,
	maxBlurredItems,
	maxHeight = 'md',
	overlay,
	renderContainer = renderChildren,
	renderItem,
	visibleCount = 1,
}: IProps<T>) {
	const displayMode = useLoginGateDisplayMode();
	const { t } = useI18n(loginGateMessages);

	if (displayMode === 'full' || items.length <= visibleCount) {
		return (
			<Fragment>
				{renderContainer(
					items.map((item, index) =>
						renderItem(item, index, {
							isLast: index === items.length - 1,
						})
					)
				)}
			</Fragment>
		);
	}

	const hiddenItems = items.slice(visibleCount);
	const hiddenItemsCount = hiddenItems.length;
	const visibleHiddenItems =
		maxBlurredItems === undefined
			? hiddenItems
			: hiddenItems.slice(0, maxBlurredItems);
	const hiddenItemElements = renderContainer(
		visibleHiddenItems.map((item, index) =>
			renderItem(item, index + visibleCount, {
				isLast: index === visibleHiddenItems.length - 1,
			})
		)
	);
	const isRevealing = displayMode === 'revealing';
	const isHeightConstrained = maxHeight !== 'none';

	return (
		<Fragment>
			{renderContainer(
				items
					.slice(0, visibleCount)
					.map((item, index) =>
						renderItem(item, index, { isLast: false })
					)
			)}
			<div
				className={cn(
					'relative',
					isHeightConstrained && 'overflow-hidden',
					MAX_HEIGHT_CLASS_NAMES[maxHeight],
					blurClassName
				)}
			>
				<LoginGateProtectedContent className={blurContentClassName}>
					{hiddenItemElements}
				</LoginGateProtectedContent>
				<div
					className={cn(
						'pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-3',
						isRevealing &&
							'opacity-0 transition-opacity duration-200 motion-reduce:transition-none'
					)}
				>
					<div className="pointer-events-auto max-w-full">
						{overlay ?? (
							<p className="login-gate-count-tag">
								{t(
									hiddenItemsCount === 1
										? `loginGate.count.${countKind}.one`
										: `loginGate.count.${countKind}.other`,
									{ count: hiddenItemsCount }
								)}
							</p>
						)}
					</div>
				</div>
			</div>
		</Fragment>
	);
}
