import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import Placeholder from '@/design/ui/components/placeholder';
import { type IPopoverProps } from '@/design/ui/components/popover';
import { useReducedMotion } from '@/design/ui/hooks/useReducedMotion';
import { MOTION_DURATION_S, MOTION_EASE } from '@/design/ui/motion';

import { BeverageCatalog } from '@/domain/catalog/food/BeverageCatalog';
import { FoodCatalog } from '@/domain/catalog/food/FoodCatalog';
import { IngredientCatalog } from '@/domain/catalog/food/IngredientCatalog';
import { SpecialGuestCatalog } from '@/domain/catalog/guests/SpecialGuestCatalog';
import { CookerCatalog } from '@/domain/catalog/items/CookerCatalog';
import type { TBeverageId } from '@/domain/data/beverages/types';
import type { TCookerId } from '@/domain/data/cookers/types';
import type { TFoodId } from '@/domain/data/foods/types';
import type { TSpecialGuestId } from '@/domain/data/guests/special/types';
import type { TIngredientId } from '@/domain/data/ingredients/types';

import { trackEvent } from '@/features/analytics/client/trackEvent';
import { usePathname } from '@/features/appShell/client/navigation/usePathname';
import { specialGuestPlanCatalogPort } from '@/features/catalog/guests/special/client/state/specialGuestPlanCatalogPort';
import { trackSupportPlanDetail } from '@/features/donations/client/state/supportNudgeStore';
import { SUPPORT_PLAN_DETAIL_DWELL_MS } from '@/features/donations/client/supportNudgePolicy';
import { useViewInNewWindow } from '@/features/itemSharing/client/hooks/useViewInNewWindow';
import { recommendationPreferencesFacade } from '@/features/preferences/client/recommendationPreferencesFacade';
import { useVibrate } from '@/features/preferences/client/useVibrate';
import { specialGuestPlansMessages } from '@/features/specialGuestPlans/client/messages';
import { getDisplayedSpecialGuestPlan } from '@/features/specialGuestPlans/client/state/planState';
import { specialGuestPlansStore } from '@/features/specialGuestPlans/client/state/store';

import { useI18n } from '@/shared/i18n/useI18n';
import { useDocumentVisibility } from '@/shared/react/useDocumentVisibility';
import { checkLengthEmpty } from '@/shared/utilities/collections/check';

import GuestGroup from './GuestGroup';
import { getDrawerResultsClassName } from './drawerLayout';

const beverageCatalog = BeverageCatalog.getInstance();
const cookerCatalog = CookerCatalog.getInstance();
const foodCatalog = FoodCatalog.getInstance();
const ingredientCatalog = IngredientCatalog.getInstance();
const specialGuestCatalog = SpecialGuestCatalog.getInstance();
const RESULTS_MOTION_ANIMATE = { opacity: 1, y: 0 } as const;

export default function SpecialGuestPlanResults({
	isActiveTask,
	isHighAppearance,
	popoverPortalProps,
}: {
	isHighAppearance: boolean;
	isActiveTask: boolean;
	popoverPortalProps: Pick<IPopoverProps, 'portalContainer'>;
}) {
	const { t } = useI18n(specialGuestPlansMessages);
	const { pushState } = usePathname();
	const openWindow = useViewInNewWindow();
	const isReducedMotion = useReducedMotion();
	const isDocumentVisible = useDocumentVisibility();
	const vibrate = useVibrate();
	const groups = specialGuestPlansStore.resolvedGroups.use();
	const plans = specialGuestPlansStore.persistence.plans.use();
	const displayedPlan = getDisplayedSpecialGuestPlan(plans);
	const recommendationSessionKey = displayedPlan.id;
	const [
		specialGuestsWithVisibleResults,
		setSpecialGuestsWithVisibleResults,
	] = useState<ReadonlySet<TSpecialGuestId>>(new Set());
	const recommendationSortProfileOverride =
		specialGuestPlansStore.shared.drawer.sortProfileOverride.use();
	const permanentRecommendationSortProfile =
		recommendationPreferencesFacade.sortProfile.use();
	const recommendationSortProfile =
		recommendationSortProfileOverride ?? permanentRecommendationSortProfile;
	const expandedSpecialGuests =
		specialGuestPlansStore.shared.drawer.expandedSpecialGuests.use();
	const scrollContainerRef = useRef<HTMLDivElement>(null);
	const guestGroupNodesRef = useRef(
		new Map<TSpecialGuestId, HTMLDivElement>()
	);
	const emptyExit = useMemo(
		() => ({ opacity: 0, y: isReducedMotion ? 0 : -6 }),
		[isReducedMotion]
	);
	const emptyInitial = useMemo(
		() => ({ opacity: 0, y: isReducedMotion ? 0 : 6 }),
		[isReducedMotion]
	);
	const emptyTransition = useMemo(
		() => ({ duration: isReducedMotion ? 0 : MOTION_DURATION_S.base }),
		[isReducedMotion]
	);
	const groupExit = useMemo(
		() => ({ opacity: 0, y: isReducedMotion ? 0 : -4 }),
		[isReducedMotion]
	);
	const groupInitial = useMemo(
		() => ({ opacity: 0, y: isReducedMotion ? 0 : 6 }),
		[isReducedMotion]
	);
	const groupTransition = useMemo(
		() => ({
			duration: isReducedMotion ? 0 : MOTION_DURATION_S.base,
			ease: MOTION_EASE.enter,
		}),
		[isReducedMotion]
	);
	const hasVisibleResults = specialGuestsWithVisibleResults.size > 0;
	const hasPersistedDisplayedPlan = plans.items.some(
		(plan) => plan.id === displayedPlan.id
	);

	const handleVisibleResultsChange = useCallback(
		(specialGuest: TSpecialGuestId, hasVisibleResults: boolean) => {
			setSpecialGuestsWithVisibleResults((previous) => {
				const hadVisibleResults = previous.has(specialGuest);
				if (hadVisibleResults === hasVisibleResults) {
					return previous;
				}

				const next = new Set(previous);
				if (hasVisibleResults) {
					next.add(specialGuest);
				} else {
					next.delete(specialGuest);
				}
				return next;
			});
		},
		[]
	);

	useEffect(() => {
		if (
			!isActiveTask ||
			!isDocumentVisible ||
			!hasPersistedDisplayedPlan ||
			!hasVisibleResults
		) {
			return;
		}

		const timeoutId = setTimeout(() => {
			if (document.visibilityState === 'visible') {
				trackSupportPlanDetail(displayedPlan.id);
			}
		}, SUPPORT_PLAN_DETAIL_DWELL_MS);

		return () => {
			clearTimeout(timeoutId);
		};
	}, [
		displayedPlan.id,
		hasPersistedDisplayedPlan,
		hasVisibleResults,
		isActiveTask,
		isDocumentVisible,
	]);

	const handleOpenBeverage = useCallback(
		(id: TBeverageId) => {
			openWindow(
				'beverages',
				id,
				beverageCatalog.getDisplayPropsById(id, 'name')
			);
		},
		[openWindow]
	);
	const handleOpenCooker = useCallback(
		(id: TCookerId) => {
			openWindow(
				'cookers',
				id,
				cookerCatalog.getDisplayPropsById(id, 'name')
			);
		},
		[openWindow]
	);
	const handleOpenIngredient = useCallback(
		(id: TIngredientId) => {
			openWindow(
				'ingredients',
				id,
				ingredientCatalog.getDisplayPropsById(id, 'name')
			);
		},
		[openWindow]
	);
	const handleOpenFood = useCallback(
		(id: TFoodId) => {
			openWindow(
				'foods',
				id,
				foodCatalog.getDisplayPropsById(id, 'name')
			);
		},
		[openWindow]
	);

	const handleOpenGuest = useCallback(
		(specialGuest: TSpecialGuestId) => {
			vibrate();
			trackEvent(
				trackEvent.category.click,
				'specialGuestPlans.navigation.open',
				`Open Customer:${specialGuestCatalog.getPropsById(specialGuest, 'name')}`
			);
			specialGuestPlanCatalogPort.openGuest(specialGuest);
			specialGuestPlansStore.closeDrawerForNavigation();
			pushState('/special-guests', specialGuest.toString());
		},
		[pushState, vibrate]
	);

	const handleCreateMeal = useCallback(
		(specialGuest: TSpecialGuestId) => {
			vibrate();
			trackEvent(
				trackEvent.category.click,
				'specialGuestPlans.navigation.open',
				`Create Meal:${specialGuestCatalog.getPropsById(specialGuest, 'name')}`
			);
			specialGuestPlanCatalogPort.openGuest(specialGuest);
			specialGuestPlansStore.closeDrawerForNavigation();
			pushState('/special-guests', specialGuest.toString());
		},
		[pushState, vibrate]
	);

	const handleToggleSpecialGuestExpanded = useCallback(
		(specialGuest: TSpecialGuestId) => {
			const scrollContainer = scrollContainerRef.current;
			const guestGroupNode = guestGroupNodesRef.current.get(specialGuest);
			const scrollTargetTop =
				expandedSpecialGuests.has(specialGuest) &&
				scrollContainer !== null &&
				guestGroupNode !== undefined
					? (() => {
							const scrollContainerRect =
								scrollContainer.getBoundingClientRect();
							const guestGroupRect =
								guestGroupNode.getBoundingClientRect();

							if (
								guestGroupRect.top >=
								scrollContainerRect.top + 8
							) {
								return null;
							}

							return Math.max(
								0,
								scrollContainer.scrollTop +
									guestGroupRect.top -
									scrollContainerRect.top -
									16
							);
						})()
					: null;

			vibrate();
			const wasExpanded = expandedSpecialGuests.has(specialGuest);
			trackEvent(
				trackEvent.category.click,
				'specialGuestPlans.group.toggle',
				`${wasExpanded ? 'collapse' : 'expand'}:${specialGuestCatalog.getPropsById(specialGuest, 'name')}`
			);
			specialGuestPlansStore.toggleSpecialGuestExpanded(specialGuest);

			if (scrollTargetTop !== null) {
				requestAnimationFrame(() => {
					scrollContainer?.scrollTo({
						behavior: isReducedMotion ? 'auto' : 'smooth',
						top: scrollTargetTop,
					});
				});
			}
		},
		[expandedSpecialGuests, isReducedMotion, vibrate]
	);

	return (
		<main className={getDrawerResultsClassName(isHighAppearance)}>
			<div className="relative min-h-0 flex-1 pr-2">
				<div
					ref={scrollContainerRef}
					className="-mr-2 h-full min-h-0 overflow-y-auto py-4 pl-4 pr-2 [scrollbar-gutter:auto] md:py-5 md:pl-5 md:pr-3"
				>
					<div className="relative min-h-full">
						<AnimatePresence initial={false}>
							{checkLengthEmpty(groups) && (
								<motion.div
									key="empty"
									animate={RESULTS_MOTION_ANIMATE}
									className="absolute inset-0"
									exit={emptyExit}
									initial={emptyInitial}
									transition={emptyTransition}
								>
									<Placeholder className="min-h-full rounded-small border border-dashed border-default-200/80 bg-content1/35 p-6 text-small dark:bg-content1/15">
										{t('plans.results.empty')}
									</Placeholder>
								</motion.div>
							)}
						</AnimatePresence>
						<div className="space-y-3 md:space-y-4">
							<AnimatePresence initial={false}>
								{groups.map((group) => (
									<motion.div
										key={group.specialGuest}
										ref={(node) => {
											if (node === null) {
												guestGroupNodesRef.current.delete(
													group.specialGuest
												);
												return;
											}

											guestGroupNodesRef.current.set(
												group.specialGuest,
												node
											);
										}}
										animate={RESULTS_MOTION_ANIMATE}
										className="will-change-transform"
										exit={groupExit}
										initial={groupInitial}
										transition={groupTransition}
									>
										<GuestGroup
											isExpanded={expandedSpecialGuests.has(
												group.specialGuest
											)}
											group={group}
											onCreateMeal={handleCreateMeal}
											onOpenBeverage={handleOpenBeverage}
											onOpenCooker={handleOpenCooker}
											onOpenGuest={handleOpenGuest}
											onOpenIngredient={
												handleOpenIngredient
											}
											onOpenFood={handleOpenFood}
											onToggleExpanded={
												handleToggleSpecialGuestExpanded
											}
											onVisibleResultsChange={
												handleVisibleResultsChange
											}
											popoverPortalProps={
												popoverPortalProps
											}
											recommendationSessionKey={
												recommendationSessionKey
											}
											recommendationSortProfile={
												recommendationSortProfile
											}
										/>
									</motion.div>
								))}
							</AnimatePresence>
						</div>
					</div>
				</div>
			</div>
		</main>
	);
}
