import type { TSpecialGuestId } from '@/domain/data/guests/special/types';
import { type TRecommendationSortProfile } from '@/domain/recommendations/sortProfiles';

import { specialGuestPlansShape } from '@/features/account/sync/shapes/specialGuestPlans';
import { resolveSpecialGuestPlan } from '@/features/specialGuestPlans/client/mealPlanning/resolveSpecialGuestPlan';

import { createComputedAccessor } from '@/shared/utilities/state/createComputedAccessor';

import type { ISpecialGuestPlansStoreContext } from './actionContext';
import { createSpecialGuestPlansDrawerActions } from './actions/drawerActions';
import { createSpecialGuestPlansConfigurationActions } from './actions/planConfigurationActions';
import { createSpecialGuestPlansLifecycleActions } from './actions/planLifecycleActions';
import { getDisplayedSpecialGuestPlan } from './planState';

export const specialGuestPlansStateDefinition = {
	persistence: { plans: specialGuestPlansShape.createDefault() },
	shared: {
		drawer: {
			expandedSpecialGuests: new Set<TSpecialGuestId>(),
			isControlsCollapsed: false,
			isOpen: false,
			sortProfileOverride: null as TRecommendationSortProfile | null,
		},
	},
};

export function createSpecialGuestPlansComputedDefinition(
	currentStore: ISpecialGuestPlansStoreContext
) {
	const resolvedGroups = createComputedAccessor((getOrUse) => {
		const shouldGet = getOrUse === 'get';
		if (shouldGet) {
			currentStore.shared.catalogLocalizationRevision.get();
		} else {
			currentStore.shared.catalogLocalizationRevision.use();
		}
		const plans = shouldGet
			? currentStore.persistence.plans.get()
			: currentStore.persistence.plans.use();
		const activePlan = getDisplayedSpecialGuestPlan(plans);

		return resolveSpecialGuestPlan({
			hiddenBeverages: shouldGet
				? currentStore.shared.beverage.table.hiddenBeverages.get()
				: currentStore.shared.beverage.table.hiddenBeverages.use(),
			hiddenDlcs: shouldGet
				? currentStore.shared.hiddenItems.dlcs.get()
				: currentStore.shared.hiddenItems.dlcs.use(),
			hiddenFoods: shouldGet
				? currentStore.shared.recipe.table.hiddenFoods.get()
				: currentStore.shared.recipe.table.hiddenFoods.use(),
			hiddenIngredients: shouldGet
				? currentStore.shared.recipe.table.hiddenIngredients.get()
				: currentStore.shared.recipe.table.hiddenIngredients.use(),
			isFamousShop: shouldGet
				? currentStore.shared.guest.famousShop.get()
				: currentStore.shared.guest.famousShop.use(),
			meals: shouldGet
				? currentStore.persistence.meals.get()
				: currentStore.persistence.meals.use(),
			plan: activePlan,
			popularTrend: shouldGet
				? currentStore.shared.guest.popularTrend.get()
				: currentStore.shared.guest.popularTrend.use(),
		});
	});

	const summary = createComputedAccessor((getOrUse) => {
		const groups =
			getOrUse === 'get' ? resolvedGroups.get() : resolvedGroups.use();

		return {
			guestCount: groups.length,
			mealCount: groups.reduce(
				(total, group) => total + group.visibleMealCount,
				0
			),
		};
	});

	return {
		resolvedGroups: () => resolvedGroups.use(),
		summary: () => summary.use(),
	};
}

export function createSpecialGuestPlansActionsDefinition(
	currentStore: ISpecialGuestPlansStoreContext
) {
	return {
		...createSpecialGuestPlansDrawerActions(currentStore),
		...createSpecialGuestPlansLifecycleActions(currentStore),
		...createSpecialGuestPlansConfigurationActions(currentStore),
	};
}
