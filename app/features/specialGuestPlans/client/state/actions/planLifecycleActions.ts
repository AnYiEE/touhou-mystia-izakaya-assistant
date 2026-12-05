import { trackSupportPlanSave } from '@/features/donations/client/state/supportNudgeStore';
import type { ISpecialGuestPlansStoreContext } from '@/features/specialGuestPlans/client/state/actionContext';
import {
	checkSpecialGuestPlansStateVirtual,
	copySpecialGuestPlan,
	createSpecialGuestPlan,
	getDisplayedSpecialGuestPlan,
	materializeActiveSpecialGuestPlan,
	normalizeSpecialGuestPlanName,
	removeSpecialGuestPlanFromState,
} from '@/features/specialGuestPlans/client/state/planState';
import type { ISpecialGuestPlansState } from '@/features/specialGuestPlans/contracts';

export function createSpecialGuestPlansLifecycleActions(
	currentStore: ISpecialGuestPlansStoreContext
) {
	return {
		copyPlan(planId: string) {
			const plans = currentStore.persistence.plans.get();
			if (checkSpecialGuestPlansStateVirtual(plans)) {
				return;
			}
			const sourcePlan = plans.items.find(({ id }) => id === planId);
			if (sourcePlan === undefined) {
				return;
			}
			currentStore.persistence.plans.set((prev) => {
				const copiedPlan = copySpecialGuestPlan(sourcePlan);
				prev.items.push(copiedPlan);
				prev.activeId = copiedPlan.id;
			});
		},
		createPlan() {
			const plan = createSpecialGuestPlan();
			currentStore.persistence.plans.set((prev) => {
				prev.items.push(plan);
				prev.activeId = plan.id;
			});
			trackSupportPlanSave(plan.id);
			return plan.id;
		},
		deletePlan(planId: string) {
			const plans = currentStore.persistence.plans.get();
			if (
				checkSpecialGuestPlansStateVirtual(plans) ||
				!plans.items.some(({ id }) => id === planId)
			) {
				return;
			}
			currentStore.persistence.plans.set((prev) => {
				removeSpecialGuestPlanFromState(prev, planId);
			});
		},
		renamePlan(planId: string, name: string) {
			const nextName = normalizeSpecialGuestPlanName(name);
			const plans = currentStore.persistence.plans.get();
			const displayedPlan = getDisplayedSpecialGuestPlan(plans);
			if (
				displayedPlan.id !== planId ||
				displayedPlan.name === nextName
			) {
				return;
			}
			currentStore.persistence.plans.set((prev) => {
				const plan = materializeActiveSpecialGuestPlan(prev);
				plan.name = nextName;
				plan.updatedAt = Date.now();
			});
			trackSupportPlanSave(planId);
		},
		replaceAllPlans(plans: ISpecialGuestPlansState) {
			currentStore.persistence.plans.set(plans);
		},
		setActivePlan(planId: string) {
			const plans = currentStore.persistence.plans.get();
			if (
				checkSpecialGuestPlansStateVirtual(plans) ||
				plans.activeId === planId ||
				!plans.items.some(({ id }) => id === planId)
			) {
				return;
			}
			currentStore.persistence.plans.set((prev) => {
				prev.activeId = planId;
			});
		},
	};
}
