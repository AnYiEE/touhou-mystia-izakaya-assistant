import { type StoreApi } from '@davstack/store';

import { createNormalGuestBeverageTableActions } from './actions/beverageTableActions';
import { createNormalGuestFoodTableActions } from './actions/foodTableActions';
import { createNormalGuestGuestActions } from './actions/guestActions';
import { createNormalGuestMealActions } from './actions/mealActions';
import {
	type TNormalGuestComputedMethods,
	type TNormalGuestComputedStore,
} from './createComputedState';
import { type normalGuestInitialState } from './initialState';

export const createNormalGuestStoreActions = (
	currentStore: TNormalGuestComputedStore
) => ({
	...createNormalGuestGuestActions(currentStore),
	...createNormalGuestBeverageTableActions(currentStore),
	...createNormalGuestFoodTableActions(currentStore),
	...createNormalGuestMealActions(currentStore),
});

export type TNormalGuestStoreActions = ReturnType<
	typeof createNormalGuestStoreActions
>;

export type TNormalGuestStore = StoreApi<
	typeof normalGuestInitialState,
	TNormalGuestComputedMethods & TNormalGuestStoreActions
>;
