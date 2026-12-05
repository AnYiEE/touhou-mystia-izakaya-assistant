'use client';

import { faArrowDownAZ, faArrowUpAZ } from '@fortawesome/free-solid-svg-icons';
import { cn } from '@heroui/theme';
import { memo, useCallback } from 'react';

import FontAwesomeIconButton, {
	type IFontAwesomeIconButtonProps,
} from '@/design/ui/components/fontAwesomeIconButton';
import Tooltip from '@/design/ui/components/tooltip';

import { trackEvent } from '@/features/analytics/client/trackEvent';
import { usePathname } from '@/features/appShell/client/navigation/usePathname';
import { catalogSharedMessages } from '@/features/catalog/shared/client/messages';
import {
	type IPinyinSortConfig,
	PINYIN_SORT_STATE_MAP,
	type TPinyinSortState,
} from '@/features/catalog/shared/state/pinyinSort';
import { useVibrate } from '@/features/preferences/client/useVibrate';

import { useI18n } from '@/shared/i18n/useI18n';

interface IProps extends Omit<
	IFontAwesomeIconButtonProps,
	'aria-label' | 'color' | 'icon' | 'variant' | 'onPress'
> {
	pinyinSortConfig: IPinyinSortConfig;
}

function getNextPinyinSortState(currentState: TPinyinSortState) {
	return ((currentState + 1) % 3) as TPinyinSortState;
}

export default memo<IProps>(function SidePinyinSortIconButton({
	className,
	pinyinSortConfig: { pinyinSortState, setPinyinSortState },
	...props
}) {
	const { t } = useI18n(catalogSharedMessages);
	const vibrate = useVibrate();
	const { pathname } = usePathname();

	const handlePress = useCallback(() => {
		const nextState = getNextPinyinSortState(pinyinSortState);
		vibrate();
		trackEvent(
			trackEvent.category.click,
			'catalog.sort.change',
			`${pathname}:${nextState}`
		);
		setPinyinSortState(nextState);
	}, [pathname, pinyinSortState, setPinyinSortState, vibrate]);

	const label = t(
		pinyinSortState === PINYIN_SORT_STATE_MAP.none
			? 'catalog.pinyinSort.none'
			: pinyinSortState === PINYIN_SORT_STATE_MAP.ascending
				? 'catalog.pinyinSort.ascending'
				: 'catalog.pinyinSort.descending'
	);

	return (
		<Tooltip showArrow content={label} placement="left">
			<FontAwesomeIconButton
				color={
					pinyinSortState === PINYIN_SORT_STATE_MAP.none
						? 'primary'
						: 'warning'
				}
				icon={
					pinyinSortState === PINYIN_SORT_STATE_MAP.descending
						? faArrowUpAZ
						: faArrowDownAZ
				}
				variant="shadow"
				onPress={handlePress}
				aria-label={label}
				className={cn(
					pinyinSortState === PINYIN_SORT_STATE_MAP.none
						? 'bg-primary-600'
						: 'bg-warning-600',
					className
				)}
				{...props}
			/>
		</Tooltip>
	);
});
