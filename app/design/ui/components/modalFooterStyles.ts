import { cn } from '@heroui/theme';

import { getBottomNudgeSurfaceClassName } from './bottomNudgeStyles';

export function getModalFooterSurfaceClassName(isHighAppearance: boolean) {
	return cn(
		getBottomNudgeSurfaceClassName(isHighAppearance),
		isHighAppearance && '!bg-content1/90 dark:!bg-content1/95',
		'!max-w-none !flex-col !items-stretch !gap-3'
	);
}
