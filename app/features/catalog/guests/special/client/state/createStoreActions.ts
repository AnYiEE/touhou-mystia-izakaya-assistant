import { createSpecialGuestPlansActionsDefinition } from '@/features/specialGuestPlans/client/state/planStoreDefinition';

import type { TSpecialGuestStoreActionContext } from './actionContext';
import { createSpecialGuestBeverageTableActions } from './actions/beverageTableActions';
import { createSpecialGuestFoodTableActions } from './actions/foodTableActions';
import { createSpecialGuestGuestActions } from './actions/guestActions';
import { createSpecialGuestMealActions } from './actions/mealActions';

export const createSpecialGuestStoreActions = (
	currentStore: TSpecialGuestStoreActionContext
) => ({
	...createSpecialGuestPlansActionsDefinition(currentStore),
	...createSpecialGuestGuestActions(currentStore),
	...createSpecialGuestBeverageTableActions(currentStore),
	...createSpecialGuestFoodTableActions(currentStore),
	...createSpecialGuestMealActions(currentStore),
});
