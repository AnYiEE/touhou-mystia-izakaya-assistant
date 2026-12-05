import type { TSpecialGuestId } from '@/domain/data/guests/special/types';
import type { TMapLabel } from '@/domain/data/places/types';

import type { ISpecialGuestPlansStoreContext } from '@/features/specialGuestPlans/client/state/actionContext';
import {
	dedupeSpecialGuestPlanValues,
	getDisplayedSpecialGuestPlan,
	materializeActiveSpecialGuestPlan,
	updateActiveSpecialGuestPlan,
} from '@/features/specialGuestPlans/client/state/planState';
import type {
	TSpecialGuestPlanGuestSort,
	TSpecialGuestPlanMealSource,
	TSpecialGuestPlanMode,
} from '@/features/specialGuestPlans/contracts';

import { checkArrayEqualOf } from '@/shared/utilities/collections/check';

export function createSpecialGuestPlansConfigurationActions(
	currentStore: ISpecialGuestPlansStoreContext
) {
	return {
		setExcludes(values: ReadonlyArray<TSpecialGuestId>) {
			const nextValues = dedupeSpecialGuestPlanValues(values);
			const activePlan = getDisplayedSpecialGuestPlan(
				currentStore.persistence.plans.get()
			);
			if (checkArrayEqualOf(activePlan.excludes, nextValues)) {
				return;
			}
			currentStore.persistence.plans.set((prev) => {
				materializeActiveSpecialGuestPlan(prev);
				updateActiveSpecialGuestPlan(prev, (plan) => {
					plan.excludes = nextValues;
					return true;
				});
			});
		},
		setGuestSort(guestSort: TSpecialGuestPlanGuestSort) {
			const activePlan = getDisplayedSpecialGuestPlan(
				currentStore.persistence.plans.get()
			);
			if (activePlan.guestSort === guestSort) {
				return;
			}
			currentStore.persistence.plans.set((prev) => {
				materializeActiveSpecialGuestPlan(prev);
				updateActiveSpecialGuestPlan(prev, (plan) => {
					plan.guestSort = guestSort;
					return true;
				});
			});
		},
		setIncludes(values: ReadonlyArray<TSpecialGuestId>) {
			const nextValues = dedupeSpecialGuestPlanValues(values);
			const activePlan = getDisplayedSpecialGuestPlan(
				currentStore.persistence.plans.get()
			);
			if (checkArrayEqualOf(activePlan.includes, nextValues)) {
				return;
			}
			currentStore.persistence.plans.set((prev) => {
				materializeActiveSpecialGuestPlan(prev);
				updateActiveSpecialGuestPlan(prev, (plan) => {
					plan.includes = nextValues;
					return true;
				});
			});
		},
		setManualGuests(values: ReadonlyArray<TSpecialGuestId>) {
			const nextValues = dedupeSpecialGuestPlanValues(values);
			const activePlan = getDisplayedSpecialGuestPlan(
				currentStore.persistence.plans.get()
			);
			if (checkArrayEqualOf(activePlan.manualGuests, nextValues)) {
				return;
			}
			currentStore.persistence.plans.set((prev) => {
				materializeActiveSpecialGuestPlan(prev);
				updateActiveSpecialGuestPlan(prev, (plan) => {
					plan.manualGuests = nextValues;
					return true;
				});
			});
		},
		setMaps(values: ReadonlyArray<TMapLabel>) {
			const nextValues = dedupeSpecialGuestPlanValues(values);
			const activePlan = getDisplayedSpecialGuestPlan(
				currentStore.persistence.plans.get()
			);
			if (checkArrayEqualOf(activePlan.maps, nextValues)) {
				return;
			}
			currentStore.persistence.plans.set((prev) => {
				materializeActiveSpecialGuestPlan(prev);
				updateActiveSpecialGuestPlan(prev, (plan) => {
					plan.maps = nextValues;
					return true;
				});
			});
		},
		setMealSource(source: TSpecialGuestPlanMealSource) {
			const activePlan = getDisplayedSpecialGuestPlan(
				currentStore.persistence.plans.get()
			);
			if (activePlan.mealSource === source) {
				return;
			}
			currentStore.persistence.plans.set((prev) => {
				materializeActiveSpecialGuestPlan(prev);
				updateActiveSpecialGuestPlan(prev, (plan) => {
					plan.mealSource = source;
					return true;
				});
			});
		},
		setMode(mode: TSpecialGuestPlanMode) {
			const activePlan = getDisplayedSpecialGuestPlan(
				currentStore.persistence.plans.get()
			);
			if (activePlan.mode === mode) {
				return;
			}
			currentStore.persistence.plans.set((prev) => {
				materializeActiveSpecialGuestPlan(prev);
				updateActiveSpecialGuestPlan(prev, (plan) => {
					plan.mode = mode;
					return true;
				});
			});
		},
	};
}
