'use client';

import { usePathname } from 'next/navigation';
import {
	useCallback,
	useEffect,
	useRef,
	useState,
	useSyncExternalStore,
} from 'react';

import { useDesignPreferences } from '@/design/preferences/DesignPreferencesContext';
import {
	claimBottomNudge,
	getBottomNudgeOwner,
	releaseBottomNudge,
	subscribeToBottomNudgeOwner,
} from '@/design/ui/bottomNudgeCoordinator';
import BottomNudge from '@/design/ui/components/bottomNudge';
import Button from '@/design/ui/components/button';

import {
	useIsTutorialActive,
	useOverlayIdleForTutorial,
} from '@/features/overlays/client';
import { preferencesMessages } from '@/features/preferences/client/messages';
import { openPreferencesModal } from '@/features/preferences/client/overlayCommands';
import { globalStore } from '@/features/preferences/client/state/globalPersistenceStore';
import { useVibrate } from '@/features/preferences/client/useVibrate';

import { withCrossTabLock } from '@/infrastructure/browser/crossTab/withCrossTabLock';

import { useI18n } from '@/shared/i18n/useI18n';
import { useDocumentVisibility } from '@/shared/react/useDocumentVisibility';

import { scrollPerformanceMessages } from './messages';
import { observeScrollPerformance } from './observeScrollPerformance';
import {
	hasOpenTransientSurface,
	observeSurfaceOpening,
} from './observeSurfaceOpening';

const OBSERVE_AFTER_NAVIGATION_MS = 1200;
const PENDING_NUDGE_TTL_MS = 25_000;
const TRANSIENT_SURFACE_CHECK_MS = 250;
const NUDGE_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

function isInCooldown(lastDismissed: number | null) {
	return (
		lastDismissed !== null && Date.now() - lastDismissed < NUDGE_COOLDOWN_MS
	);
}

export default function ScrollPerformanceNudge() {
	const { t } = useI18n(scrollPerformanceMessages);
	const { t: tPreferences } = useI18n(preferencesMessages);
	const { isHighAppearance } = useDesignPreferences();
	const vibrate = useVibrate();
	const isDocumentVisible = useDocumentVisibility();
	const isTutorialActive = useIsTutorialActive();
	const isOverlayIdle = useOverlayIdleForTutorial();
	const pathname = usePathname();
	const owner = useSyncExternalStore(
		subscribeToBottomNudgeOwner,
		getBottomNudgeOwner,
		() => null
	);
	const [pending, setPending] = useState<null | {
		expiresAt: number;
		pathname: string;
	}>(null);
	const [hasShown, setHasShown] = useState(false);
	const lastDismissed =
		globalStore.persistence.scrollPerformanceNudgeLastDismissedAt.use();
	const idleFrameIntervalRef = useRef<number | undefined>(undefined);
	const releaseCrossTabLockRef = useRef<(() => void) | null>(null);
	const releaseNudge = useCallback(() => {
		releaseBottomNudge('scroll-performance');
		releaseCrossTabLockRef.current?.();
		releaseCrossTabLockRef.current = null;
	}, []);
	const hasActiveCooldown = isInCooldown(lastDismissed);
	const canObserve =
		isDocumentVisible &&
		isHighAppearance &&
		!isTutorialActive &&
		!hasActiveCooldown;
	const canShow = canObserve && isOverlayIdle;
	const isVisible =
		canShow &&
		owner === 'scroll-performance' &&
		pending !== null &&
		(hasShown || pending.pathname === pathname);

	useEffect(() => {
		if (!canShow || hasShown) {
			return;
		}
		let stopObserving: (() => void) | undefined;
		const timer = setTimeout(() => {
			stopObserving = observeScrollPerformance(
				() => {
					setPending({
						expiresAt: Date.now() + PENDING_NUDGE_TTL_MS,
						pathname,
					});
				},
				(intervalMs) => {
					idleFrameIntervalRef.current = intervalMs;
				}
			);
		}, OBSERVE_AFTER_NAVIGATION_MS);

		return () => {
			clearTimeout(timer);
			stopObserving?.();
		};
	}, [canShow, hasShown, pathname]);

	useEffect(() => {
		if (!canObserve || hasShown) {
			return;
		}

		return observeSurfaceOpening(
			() => idleFrameIntervalRef.current,
			() => {
				setPending({
					expiresAt: Date.now() + PENDING_NUDGE_TTL_MS,
					pathname,
				});
			}
		);
	}, [canObserve, hasShown, pathname]);

	useEffect(() => {
		if (hasActiveCooldown) {
			setPending(null);
			setHasShown(false);
		}
	}, [hasActiveCooldown]);

	useEffect(() => {
		if (!isVisible) {
			releaseNudge();
		}
	}, [isVisible, releaseNudge]);

	useEffect(() => releaseNudge, [releaseNudge]);

	useEffect(() => {
		if (
			!canShow ||
			owner !== null ||
			pending === null ||
			(!hasShown &&
				(pending.pathname !== pathname ||
					pending.expiresAt <= Date.now()))
		) {
			return;
		}
		let isCancelled = false;
		let timer: ReturnType<typeof setTimeout> | undefined;
		const requestWhenClear = () => {
			if (!hasShown && pending.expiresAt <= Date.now()) {
				return;
			}
			if (hasOpenTransientSurface()) {
				timer = setTimeout(
					requestWhenClear,
					TRANSIENT_SURFACE_CHECK_MS
				);
				return;
			}
			void withCrossTabLock(
				'scroll-performance-nudge',
				() => {
					if (
						isCancelled ||
						document.visibilityState !== 'visible' ||
						hasOpenTransientSurface() ||
						(!hasShown && pending.expiresAt <= Date.now()) ||
						isInCooldown(
							globalStore.persistence.scrollPerformanceNudgeLastDismissedAt.get()
						) ||
						!claimBottomNudge('scroll-performance')
					) {
						return;
					}
					setHasShown(true);
					return new Promise<void>((resolve) => {
						releaseCrossTabLockRef.current = resolve;
					});
				},
				{
					ifAvailable: true,
					onFallbackLeaseLost: releaseNudge,
					renewFallbackLease: true,
				}
			).catch(() => {
				// The prompt is optional if browsers deny access to cross-tab coordination.
			});
		};
		requestWhenClear();

		return () => {
			isCancelled = true;
			clearTimeout(timer);
		};
	}, [canShow, hasShown, owner, pathname, pending, releaseNudge]);

	const handleDismiss = useCallback(() => {
		if (!isVisible || getBottomNudgeOwner() !== 'scroll-performance') {
			return false;
		}
		vibrate();
		globalStore.persistence.scrollPerformanceNudgeLastDismissedAt.set(
			Date.now()
		);
		setPending(null);
		setHasShown(false);
		releaseNudge();
		return true;
	}, [isVisible, releaseNudge, vibrate]);

	const handleOpenSettings = useCallback(() => {
		if (handleDismiss()) {
			openPreferencesModal({ targetKey: 'appearance-high-appearance' });
		}
	}, [handleDismiss]);

	return (
		<BottomNudge
			isVisible={isVisible}
			nudgeKey="scroll-performance-nudge"
			onSwipeDismiss={handleDismiss}
		>
			<div className="flex min-w-0 flex-1 flex-col gap-0.5">
				<p className="text-small font-medium">
					{t('preferences.scrollPerformance.title')}
				</p>
				<p className="text-tiny text-foreground-500">
					{t('preferences.scrollPerformance.body', {
						setting: tPreferences(
							'preferences.appearance.highAppearance'
						),
					})}
				</p>
			</div>
			<div className="flex shrink-0 items-center gap-2">
				<Button size="sm" variant="light" onPress={handleDismiss}>
					{t('preferences.scrollPerformance.dismiss')}
				</Button>
				<Button
					color="primary"
					size="sm"
					variant="solid"
					onPress={handleOpenSettings}
				>
					{t('preferences.scrollPerformance.openSettings')}
				</Button>
			</div>
		</BottomNudge>
	);
}
