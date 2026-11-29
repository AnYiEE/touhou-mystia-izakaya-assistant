import { cn } from '@heroui/theme';

const BOTTOM_NUDGE_SURFACE_CLASS_NAMES =
	'pointer-events-auto flex w-full max-w-2xl flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-large border border-default/60 px-4 py-3 shadow-large dark:border-default/30';

const BOTTOM_NUDGE_HIGH_APPEARANCE_CLASS_NAMES =
	'backdrop-saturate-125 bg-content1/55 backdrop-blur-lg dark:bg-content1/60';

const BOTTOM_NUDGE_SOLID_CLASS_NAMES = 'bg-content1';

export function getBottomNudgeSurfaceClassName(isHighAppearance: boolean) {
	return cn(
		BOTTOM_NUDGE_SURFACE_CLASS_NAMES,
		isHighAppearance
			? BOTTOM_NUDGE_HIGH_APPEARANCE_CLASS_NAMES
			: BOTTOM_NUDGE_SOLID_CLASS_NAMES
	);
}
