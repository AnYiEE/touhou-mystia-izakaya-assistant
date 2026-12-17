'use client';

import { type PropsWithChildren, useEffect, useMemo, useState } from 'react';

import {
	AnimationEnabledContext,
	DesignPreferencesProvider,
} from '@/design/preferences/DesignPreferencesContext';
import { useSystemReducedMotion } from '@/design/ui/hooks/useReducedMotion';
import { MOTION_DURATION_MS } from '@/design/ui/motion';

import { useHydrated } from '@/shared/react/useHydrated';

import { globalStore } from './state/globalPersistenceStore';

export default function DesignPreferencesConnector({
	children,
}: PropsWithChildren) {
	const isHydrated = useHydrated();
	const isSystemReducedMotion = useSystemReducedMotion();
	const persistedIsAnimationEnabled =
		globalStore.persistence.isAnimationEnabled.use();
	const isAnimationEnabled = !isHydrated || persistedIsAnimationEnabled;
	const isReducedMotion = isSystemReducedMotion || !isAnimationEnabled;
	const persistedIsHighAppearance =
		globalStore.persistence.highAppearance.use();
	const [appliedIsHighAppearance, setAppliedIsHighAppearance] = useState<
		boolean | null
	>(null);
	const isHighAppearance =
		!isHydrated ||
		(isReducedMotion
			? persistedIsHighAppearance
			: (appliedIsHighAppearance ?? persistedIsHighAppearance));

	useEffect(() => {
		if (
			!isHydrated ||
			appliedIsHighAppearance === persistedIsHighAppearance
		) {
			return;
		}
		if (appliedIsHighAppearance === null || isReducedMotion) {
			setAppliedIsHighAppearance(persistedIsHighAppearance);
			return;
		}
		// Let the switch animate before repainting the page's background and blur.
		const timer = setTimeout(() => {
			setAppliedIsHighAppearance(persistedIsHighAppearance);
		}, MOTION_DURATION_MS.slow);
		return () => {
			clearTimeout(timer);
		};
	}, [
		appliedIsHighAppearance,
		isHydrated,
		isReducedMotion,
		persistedIsHighAppearance,
	]);

	useEffect(() => {
		if (isHydrated) {
			document.body.classList.toggle(
				'bg-blend-mystia-pseudo',
				isHighAppearance
			);
		}
	}, [isHydrated, isHighAppearance]);

	const designPreferences = useMemo(
		() => ({ isHighAppearance }),
		[isHighAppearance]
	);

	return (
		<DesignPreferencesProvider value={designPreferences}>
			<AnimationEnabledContext value={isAnimationEnabled}>
				{children}
			</AnimationEnabledContext>
		</DesignPreferencesProvider>
	);
}
